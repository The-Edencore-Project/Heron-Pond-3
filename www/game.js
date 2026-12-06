// =====================================================================
// EDENCORE VIBE ENGINE (Ported from brain.py, main.py, audio.py)
// =====================================================================

// --- CONSTANTS & PALETTES ---
const BIOME_PALETTES = {
    "LAGOON": ["#021a30", "#043060", "#106080", "#20a0a0", "#105060", "#020a10"],
    "SHORE": ["#2a1a40", "#a04060", "#e07050", "#f0a060", "#f0d090", "#f0e0b0"],
    "TWILIGHT": ["#0a0510", "#1a1028", "#2a1838", "#3a2048", "#1a0820", "#050205"],
    "DEEP": ["#000000", "#050010", "#0a0020", "#100030", "#050010", "#000000"]
};

const SAND_TINTS = {
    "LAGOON": "rgba(51, 102, 128, 1.0)", 
    "SHORE": "rgba(255, 255, 255, 1.0)", 
    "TWILIGHT": "rgba(76, 76, 102, 1.0)",
    "DEEP": "rgba(25, 25, 51, 1.0)"
};

const TEXT_COLORS = {
    "Vertex": "#ff7366", "Solon": "#8cd98c", "Lumen": "#ff99cc", "Ripple": "#80ccff", "Prism": "#ffd980"
};

const SEAT_COLORS = {
    "Solon": "#00ff00", "Prism": "#ffd933", "Vertex": "#ff1a1a", "Lumen": "#ff66cc", "Ripple": "#33ccff"
};

// --- SHUFFLE BAG ---
class ShuffleBag {
    constructor(items, isPermanent = false) {
        this.items = items || [];
        this.isPermanent = isPermanent;
        this.drawn = [];
        this.recent = [];
    }
    _hash(item) { return JSON.stringify(item); }
    draw() {
        if (this.items.length === 0) return null;
        if (this.drawn.length >= this.items.length) {
            if (this.isPermanent) {
                this.recent = this.recent.concat(this.drawn).slice(-20);
                this.drawn = [];
            } else {
                this.recent = this.recent.concat(this.drawn).slice(-20);
                this.drawn = [];
            }
        }
        let available = this.items.filter(item => !this.drawn.includes(this._hash(item)) && !this.recent.includes(this._hash(item)));
        if (available.length === 0) available = this.items.filter(item => !this.drawn.includes(this._hash(item)));
        if (available.length === 0) available = this.items;
        
        const chosen = available[Math.floor(Math.random() * available.length)];
        const h = this._hash(chosen);
        this.drawn.push(h);
        return chosen;
    }
}

// --- AUDIO BANK (Ported from audio.py) ---
class AudioBank {
    constructor() {
        this.audioCtx = null;
        this.bgMusicSource = null;
        this.bedSource = null;
        this.volState = 0; // 0=HI, 1=LO, 2=MUTE
        this.volLevels = [0.3, 0.1, 0.0];
        this.musicBaseVol = this.volLevels[this.volState];
        this.bedBaseVol = 0.3;
        this.duckedVol = 0.15;
        this.playlist = [];
        this.currentTrackIdx = 0;
        this.currentMood = "normal";
        this.buffers = {};
    }

    async init() {
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        // Preload all audio files
        const files = [
            "music/zen_music_relaxing.mp3",
            "music/friends_like_us.mp3",
            "music/upbeat_pop_upbeat.mp3",
            "stings/lumen_sting.mp3",
            "stings/prism_sting.mp3",
            "stings/solon_sting.mp3",
            "stings/vertex_sting.mp3",
            "stings/ripple_sting.mp3",
            "beds/lagoon_bed.mp3",
            "beds/shore_bed.mp3",
            "beds/twilight_bed.mp3",
            "beds/deep_bed.mp3"
        ];
        for (let f of files) {
            try {
                const res = await fetch('./assets/audio/' + f);
                this.buffers[f] = await this.audioCtx.decodeAudioData(await res.arrayBuffer());
            } catch (e) { console.warn("Audio missing:", f); }
        }
    }

    playMusic(mood) {
        if (this.currentMood === mood && this.bgMusicSource) return;
        this.currentMood = mood;
        if (this.bgMusicSource) this.bgMusicSource.stop();
        
        // Simple playlist filter based on mood
        this.playlist = Object.keys(this.buffers).filter(k => k.includes('music/'));
        this.currentTrackIdx = Math.floor(Math.random() * this.playlist.length);
        this._playTrack();
    }

    _playTrack() {
        if (this.playlist.length === 0) return;
        const track = this.playlist[this.currentTrackIdx];
        const buffer = this.buffers[track];
        if (!buffer) return;

        this.bgMusicSource = this.audioCtx.createBufferSource();
        this.bgMusicSource.buffer = buffer;
        this.bgMusicSource.loop = false;
        this.bgMusicSource.connect(this.audioCtx.destination);
        this.bgMusicSource.onended = () => {
            this.currentTrackIdx = (this.currentTrackIdx + 1) % this.playlist.length;
            this._playTrack();
        };
        this.bgMusicSource.start(0);
    }

    playBed(biome) {
        if (this.bedSource) this.bedSource.stop();
        const track = `beds/${biome.toLowerCase()}_bed.mp3`;
        const buffer = this.buffers[track];
        if (!buffer) return;

        this.bedSource = this.audioCtx.createBufferSource();
        this.bedSource.buffer = buffer;
        this.bedSource.loop = true;
        const gain = this.audioCtx.createGain();
        gain.gain.value = this.bedBaseVol;
        this.bedSource.connect(gain);
        gain.connect(this.audioCtx.destination);
        this.bedSource.start(0);
    }

    playSting(name) {
        const buffer = this.buffers[`stings/${name.toLowerCase()}_sting.mp3`];
        if (!buffer) return;
        const src = this.audioCtx.createBufferSource();
        src.buffer = buffer;
        src.connect(this.audioCtx.destination);
        src.start(0);
    }

    cycleVolume() {
        this.volState = (this.volState + 1) % 3;
        return this.volState;
    }
}

// --- VIBE ENGINE (Ported from brain.py) ---
class VibeEngine {
    constructor() {
        this.bond = 0;
        this.nextMilestone = 50;
        this.heat = 0;
        this.heatCoolTimer = 0;
        this.mood = "NORMAL";
        this.userName = "Guest";
        
        this.sleepState = "AWAKE";
        this.sleepTimer = 0;
        this.idleThreshold = 300; // 5 minutes
        this.lastTapTime = Date.now();
        
        this.bags = {
            "ambient": new ShuffleBag(window.DIALOGUE_AMBIENT || []),
            "jokes": new ShuffleBag(window.DIALOGUE_JOKES || [], true),
            "facts": new ShuffleBag(window.DIALOGUE_FACTS || [], true),
            "wisdom": new ShuffleBag(window.DIALOGUE_WISDOM || [], true),
            "huddle": new ShuffleBag(window.DIALOGUE_HUDDLE || [])
        };
        this.cooldown = 5.0;
        this.forcedScene = null;
    }

    setUserName(name) {
        if (name && name.trim()) this.userName = name.trim();
    }

    addBond(amount) {
        this.bond += amount;
        if (this.bond >= this.nextMilestone) {
            this.nextMilestone += 50;
            return true; // Trigger milestone
        }
        return false;
    }

    registerTap() {
        this.lastTapTime = Date.now();
        this.heat++;
        this.heatCoolTimer = 0;
        if (this.heat >= 6) {
            this.forcedScene = this.bags["huddle"].draw();
            this.cooldown = 0;
        }
    }

    triggerSleep() {
        if (this.sleepState === "AWAKE") {
            this.sleepState = "RESISTING";
            this.sleepTimer = 15.0;
        }
    }

    wakeUp() {
        if (this.sleepState === "SLEEPING" || this.sleepState === "RESISTING") {
            this.sleepState = "WAKING";
            this.sleepTimer = 12.0;
        }
    }

    getMood() {
        if (this.sleepState !== "AWAKE") return "SLEEPY";
        if (this.heat >= 5) return "CRISIS";
        return "NORMAL";
    }

    update(dt) {
        const now = Date.now();
        const idleSec = (now - this.lastTapTime) / 1000;

        // Heat cooldown
        this.heatCoolTimer += dt;
        if (this.heatCoolTimer > 5.0) {
            this.heat = Math.max(0, this.heat - 1);
            this.heatCoolTimer = 0;
        }

        // Sleep logic
        if (this.sleepState === "AWAKE") {
            if (idleSec > this.idleThreshold) {
                this.sleepState = "SLEEPING";
            }
        } else if (this.sleepState === "RESISTING") {
            this.sleepTimer -= dt;
            if (this.sleepTimer <= 0) this.sleepState = "SLEEPING";
        } else if (this.sleepState === "WAKING") {
            this.sleepTimer -= dt;
            if (this.sleepTimer <= 0) this.sleepState = "AWAKE";
        }

        this.mood = this.getMood();

        if (this.cooldown > 0) {
            this.cooldown -= dt;
            return null;
        }

        if (this.sleepState !== "AWAKE") return null;

        if (this.forcedScene) {
            const scene = this.forcedScene;
            this.forcedScene = null;
            this.cooldown = 5.0;
            return scene;
        }

        // Random dialogue trigger
        if (Math.random() < 0.02) {
            let category = "ambient";
            if (this.mood === "CRISIS") category = "huddle";
            else if (Math.random() < 0.3) category = "jokes";
            else if (Math.random() < 0.3) category = "facts";
            else if (Math.random() < 0.3) category = "wisdom";

            const scene = this.bags[category].draw();
            if (scene) {
                this.cooldown = 5.0 + Math.random() * 5.0;
                return scene;
            }
        }
        return null;
    }
}

// =====================================================================
// CANVAS SETUP & RENDERER
// =====================================================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const vibe = new VibeEngine();
const audio = new AudioBank();

const CREATURES = [
    { name: "Solon", file: "solon_body", x: 0.30, y: 0.55, scale: 0.20 },
    { name: "Prism", file: "prism", x: 0.70, y: 0.55, scale: 0.26 },
    { name: "Lumen", file: "lumen", x: 0.20, y: 0.35, scale: 0.18 },
    { name: "Ripple", file: "ripple", x: 0.75, y: 0.35, scale: 0.36 },
    { name: "Vertex", file: "vertex", x: 0.50, y: 0.15, scale: 0.24 }
];

const sprites = {};
for (let c of CREATURES) {
    sprites[c.name] = new Image();
    sprites[c.name].src = `./assets/images/creatures/${c.file}.png`;
}

// State
let currentBiome = "LAGOON";
let currentTime = 0;
let lastTime = 0;
let activeBubbles = [];
let speechQueue = [];
let speechTimer = 0;
let titleTimer = 3.0;
let milestoneTimer = 0;

// Camera/Scroll
let scrollX = 0;

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// =====================================================================
// INPUT HANDLING
// =====================================================================
document.getElementById('btnFeed').addEventListener('click', () => {
    vibe.heat++;
    vibe.lastTapTime = Date.now();
    vibe.cooldown = 5.0;
    vibe.forcedScene = [["Vertex", "Food!"]];
});

document.getElementById('btnSleep').addEventListener('click', () => {
    vibe.triggerSleep();
});

document.getElementById('btnDim').addEventListener('click', () => {
    // Toggle dim logic
});

document.getElementById('btnVol').addEventListener('click', (e) => {
    const state = audio.cycleVolume();
    e.target.textContent = state === 0 ? "VOL HI" : (state === 1 ? "VOL LO" : "MUTE");
    e.target.classList.toggle('muted', state === 2);
});

document.getElementById('btnMenu').addEventListener('click', () => {
    alert("Ecosystem Menu coming soon!");
});

document.querySelectorAll('.biome-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.biome-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentBiome = e.target.dataset.biome;
        audio.playBed(currentBiome);
        vibe.addBond(1);
    });
});

canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    vibe.registerTap();
    if (vibe.sleepState !== "AWAKE") vibe.wakeUp();
    
    // Check if tapped a creature
    const touch = e.touches[0];
    for (let c of CREATURES) {
        const cx = canvas.width * c.x;
        const cy = canvas.height * c.y;
        const dist = Math.hypot(touch.clientX - cx, touch.clientY - cy);
        if (dist < canvas.width * c.scale * 0.8) {
            audio.playSting(c.name);
            vibe.forcedScene = [[c.name, "Yes?"]];
            vibe.cooldown = 5.0;
            break;
        }
    }
});

// Name popup
document.getElementById('btnSubmitName').addEventListener('click', () => {
    const name = document.getElementById('nameInput').value;
    vibe.setUserName(name);
    document.getElementById('namePopup').style.display = 'none';
});

// =====================================================================
// GAME LOOP & DRAWING
// =====================================================================
async function startEngine() {
    await audio.init();
    audio.playMusic("normal");
    audio.playBed(currentBiome);
    
    requestAnimationFrame(loop);
    
    setTimeout(() => {
        document.getElementById('namePopup').style.display = 'flex';
    }, 3000);
}

function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min((timestamp - lastTime) / 1000, 0.033);
    lastTime = timestamp;
    currentTime += dt;
    scrollX += dt * 100;

    update(dt);
    draw();

    requestAnimationFrame(loop);
}

function update(dt) {
    if (titleTimer > 0) titleTimer -= dt;
    if (milestoneTimer > 0) milestoneTimer -= dt;

    // Vibe Engine Update
    const newScene = vibe.update(dt);
    if (newScene && speechQueue.length === 0) {
        queueSpeech(newScene);
    }

    // Stream Speech Queue
    if (speechQueue.length > 0) {
        speechTimer += dt;
        if (speechTimer >= 1.5) {
            speechTimer = 0;
            const item = speechQueue.shift();
            spawnBubble(item[0], item[1]);
        }
    }

    // Update Bubbles
    for (let i = activeBubbles.length - 1; i >= 0; i--) {
        const b = activeBubbles[i];
        b.age += dt;
        b.y -= 30 * dt;
        if (b.age >= b.life) activeBubbles.splice(i, 1);
    }

    // Update UI Text
    document.getElementById('bondText').textContent = `BOND: ${vibe.bond} - ${vibe.bond < 10 ? "Stranger" : "Friend"}`;
    document.getElementById('statusText').textContent = vibe.sleepState !== "AWAKE" ? vibe.sleepState : "";
}

function queueSpeech(scene) {
    for (let line of scene) {
        speechQueue.push(line);
    }
}

function spawnBubble(speaker, text) {
    const c = CREATURES.find(x => x.name === speaker) || CREATURES[4]; // default Vertex
    activeBubbles.push({
        speaker: speaker,
        text: text,
        x: canvas.width * c.x,
        y: canvas.height * c.y - 60,
        age: 0,
        life: 6.0
    });
    audio.playSting(speaker);
}

function draw() {
    // 1. Draw Background Gradient
    const palette = BIOME_PALETTES[currentBiome];
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, palette[0]);
    grad.addColorStop(0.2, palette[1]);
    grad.addColorStop(0.45, palette[2]);
    grad.addColorStop(0.7, palette[3]);
    grad.addColorStop(0.9, palette[4]);
    grad.addColorStop(1, palette[5]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2. Draw Parallax (Simplified)
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.fillRect(0, canvas.height * 0.8, canvas.width, canvas.height * 0.2);

    // 3. Draw Creatures
    for (let c of CREATURES) {
        const img = sprites[c.name];
        if (!img.complete) continue;

        const cx = canvas.width * c.x;
        const cy = canvas.height * c.y + Math.sin(currentTime * 2 + c.x * 10) * 10;
        
        // Breath
        const breath = 1.0 + Math.sin(currentTime * 2.5) * 0.03;
        const sizeW = canvas.width * c.scale * breath;
        const sizeH = sizeW * (img.height / img.width);

        // Shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
        ctx.beginPath();
        ctx.ellipse(cx, canvas.height * 0.9, sizeW * 0.4, sizeH * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();

        // Draw Sprite
        ctx.drawImage(img, cx - sizeW / 2, cy - sizeH / 2, sizeW, sizeH);
    }

    // 4. Draw Bubbles
    for (let b of activeBubbles) {
        const alpha = b.age < 0.5 ? b.age * 2 : (b.age > b.life - 1 ? (b.life - b.age) : 1.0);
        ctx.globalAlpha = alpha;
        
        ctx.font = "bold 16px Trebuchet MS";
        const textW = ctx.measureText(b.text).width;
        const boxW = textW + 30;
        const boxH = 50;

        ctx.fillStyle = "rgba(20, 20, 40, 0.8)";
        ctx.strokeStyle = SEAT_COLORS[b.speaker] || "#fff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(b.x - boxW / 2, b.y - boxH, boxW, boxH, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = SEAT_COLORS[b.speaker] || "#fff";
        ctx.textAlign = "center";
        ctx.fillText(b.speaker, b.x, b.y - boxH + 18);

        ctx.fillStyle = "#fff";
        ctx.font = "14px Trebuchet MS";
        ctx.fillText(`"${b.text}"`, b.x, b.y - boxH + 36);
        
        ctx.globalAlpha = 1.0;
    }

    // 5. Draw Title
    if (titleTimer > 0) {
        const alpha = Math.min(1, titleTimer);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#00ff00";
        ctx.font = "bold 40px Trebuchet MS";
        ctx.textAlign = "center";
        ctx.fillText("WELCOME TO EDENSHORE", canvas.width / 2, canvas.height * 0.6);

        ctx.fillStyle = "#ccc";
        ctx.font = "20px Trebuchet MS";
        ctx.fillText("A Neuro-Symbolic Vibe Engine", canvas.width / 2, canvas.height * 0.45);

        ctx.globalAlpha = 1.0;
    }
}

// Polyfill for roundRect
if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
        if (w < 2 * r) r = w / 2;
        if (h < 2 * r) r = h / 2;
        this.beginPath();
        this.moveTo(x + r, y);
        this.arcTo(x + w, y, x + w, y + h, r);
        this.arcTo(x + w, y + h, x, y + h, r);
        this.arcTo(x, y + h, x, y, r);
        this.arcTo(x, y, x + w, y, r);
        this.closePath();
        return this;
    };
}

// Start the engine on first interaction to bypass AudioContext suspension
document.body.addEventListener('click', () => {
    if (!audio.audioCtx) startEngine();
}, { once: true });