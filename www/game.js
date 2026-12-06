const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const bgMountains = new Image();
bgMountains.src = './assets/images/mountains.png';
const bgGrass = new Image();
bgGrass.src = './assets/images/grass.png';

// Load All Council Sprites
const sprites = {
    prism: new Image(),
    solon: new Image(),
    lumen: new Image(),
    vertex: new Image(),
    ripple: new Image()
};
sprites.prism.src = './assets/images/prism.png';
sprites.solon.src = './assets/images/solon_body.png';
sprites.lumen.src = './assets/images/lumen.png';
sprites.vertex.src = './assets/images/vertex.png';
sprites.ripple.src = './assets/images/ripple.png';

// Web Audio API Setup
let audioCtx = null;
let bgMusicBuffer = null;
let stingBuffer = null;
let councilStingBuffer = null;
let bgMusicSource = null;

async function loadAudio() {
    try {
        const bgResponse = await fetch('./assets/audio/music/zen_music_relaxing.mp3');
        bgMusicBuffer = await audioCtx.decodeAudioData(await bgResponse.arrayBuffer());

        const stingResponse = await fetch('./assets/audio/stings/lumen_sting.mp3');
        stingBuffer = await audioCtx.decodeAudioData(await stingResponse.arrayBuffer());

        const councilResponse = await fetch('./assets/audio/stings/prism_sting.mp3');
        councilStingBuffer = await audioCtx.decodeAudioData(await councilResponse.arrayBuffer());
    } catch (e) {
        console.error("Audio failed to load:", e);
    }
}

function playBgMusic() {
    if (!audioCtx || !bgMusicBuffer) return;
    if (bgMusicSource) { bgMusicSource.stop(); bgMusicSource.disconnect(); }
    bgMusicSource = audioCtx.createBufferSource();
    bgMusicSource.buffer = bgMusicBuffer;
    bgMusicSource.loop = true; 
    const musicGainNode = audioCtx.createGain();
    musicGainNode.gain.value = 0.3; 
    bgMusicSource.connect(musicGainNode);
    musicGainNode.connect(audioCtx.destination);
    bgMusicSource.start(0);
}

function playSting(type = 'lumen') {
    if (!audioCtx) return;
    if (bgMusicSource && type === 'lumen') bgMusicSource.stop();
    
    const buffer = type === 'council' ? councilStingBuffer : stingBuffer;
    if (!buffer) return;

    const stingSource = audioCtx.createBufferSource();
    stingSource.buffer = buffer;
    const stingGain = audioCtx.createGain();
    stingGain.gain.value = 0.6;
    stingSource.connect(stingGain);
    stingGain.connect(audioCtx.destination);
    stingSource.start(0);
}

function resizeCanvas() {
    const w = Math.min(window.innerWidth, window.innerHeight * 1.778);
    const h = w / 1.778;
    canvas.width = w;
    canvas.height = h;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

let gameRunning = false;
let score = 0;
let highScore = parseInt(localStorage.getItem('heronHighScore') || '0', 10);
let time = 0;
let tiltX = 0, tiltY = 0;
let lastTouchTime = 0;
let trailTimer = 0;

const fish = {
    x: 0, y: 0, w: 36, h: 24,
    targetX: 0, targetY: 0,
    angle: 0,
    tailAngle: 0
};

const heron = {
    x: 0, y: -100,
    bodyX: 0,
    active: false,
    diving: false,
    diveSpeed: 0,
    cooldown: 2000
};

const pike = {
    x: 0, y: 0,
    active: false,
    direction: 1,
    speed: 2.5,
    cooldown: 15000,
    baseY: 0,
    phase: 0
};

// The Council Manager
const council = {
    active: null,
    cooldown: 45000, // First appearance at 45s
    roster: [
        { id: 'prism', speed: 0.4, depth: 0.6, dialogue: 'DIALOGUE_AMBIENT', size: 80 },
        { id: 'solon', speed: 0.15, depth: 0.8, dialogue: 'DIALOGUE_FACTS', size: 100 },
        { id: 'lumen', speed: 0.25, depth: 0.7, dialogue: 'DIALOGUE_WISDOM', size: 70 },
        { id: 'vertex', speed: 0.3, depth: 0.85, dialogue: 'DIALOGUE_JOKES', size: 60 },
        { id: 'ripple', speed: 0.35, depth: 0.5, dialogue: 'DIALOGUE_AMBIENT', size: 70 }
    ],
    currentMember: null,
    lifespan: 0,
    phase: 0,
    dialogueTimer: 0,
    isTalking: false
};

let activeBubbles = [];
let lilies = [];
let ripples = [];
let reeds = [];
let bubbles = [];

// Helper to get random dialogue line based on member's mapping
function getRandomDialogueLine(memberData) {
    const dialogueArray = window[memberData.dialogue];
    if (!dialogueArray || dialogueArray.length === 0) return ["Council", "..."];
    
    const chosenConvo = dialogueArray[Math.floor(Math.random() * dialogueArray.length)];
    const chosenLine = chosenConvo[Math.floor(Math.random() * chosenConvo.length)];
    return chosenLine;
}

function requestTiltPermission() {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission()
            .then(permissionState => {
                if (permissionState === 'granted') {
                    window.addEventListener('deviceorientation', handleOrientation);
                }
            })
            .catch(console.error);
    } else {
        window.addEventListener('deviceorientation', handleOrientation);
    }
}

function handleOrientation(e) {
    if (!gameRunning) return;
    if (performance.now() - lastTouchTime < 1500) return;
    if (e.gamma === null || e.beta === null) return;
    
    tiltX = e.gamma / 45;
    tiltY = e.beta / 45;
    tiltX = Math.max(-1, Math.min(1, tiltX));
    tiltY = Math.max(-1, Math.min(1, tiltY));
}

if (window.DeviceOrientationEvent) {
    if (typeof DeviceOrientationEvent.requestPermission !== 'function') {
        window.addEventListener('deviceorientation', handleOrientation);
    }
}

function updateTouchTarget(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    fish.targetX = (e.touches[0].clientX - rect.left) * scaleX;
    fish.targetY = (e.touches[0].clientY - rect.top) * scaleY;
}

canvas.addEventListener('touchstart', e => {
    if (!gameRunning) return;
    e.preventDefault();
    lastTouchTime = performance.now();
    tiltX = 0; tiltY = 0;
    updateTouchTarget(e);
}, { passive: false });

canvas.addEventListener('touchmove', e => {
    if (!gameRunning) return;
    e.preventDefault();
    lastTouchTime = performance.now();
    tiltX = 0; tiltY = 0;
    updateTouchTarget(e);
}, { passive: false });

canvas.addEventListener('mousemove', e => {
    if (!gameRunning) return;
    tiltX = 0; tiltY = 0;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    fish.targetX = (e.clientX - rect.left) * scaleX;
    fish.targetY = (e.clientY - rect.top) * scaleY;
});

function initGame() {
    fish.x = canvas.width / 2;
    fish.y = canvas.height * 0.7;
    fish.targetX = fish.x;
    fish.targetY = fish.y;
    fish.angle = 0;
    fish.tailAngle = 0;
    
    heron.active = false;
    heron.diving = false;
    heron.diveSpeed = 0;
    heron.cooldown = 2000;

    pike.active = false;
    pike.cooldown = 15000;

    council.active = null;
    council.currentMember = null;
    council.cooldown = 45000; // Reset timer
    activeBubbles = [];

    lilies = [];
    ripples = [];
    bubbles = [];
    reeds = [];
    score = 0;
    time = 0;
    tiltX = 0;
    tiltY = 0;
    trailTimer = 0;
    initBubbles();
    initReeds();
    updateScoreUI();
    
    const goScreen = document.getElementById('gameOver');
    goScreen.classList.remove('active');
    goScreen.style.display = 'none';
}

function initBubbles() {
    bubbles = [];
    for (let i = 0; i < 25; i++) {
        bubbles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            r: Math.random() * 3 + 1,
            speed: 0.3 + Math.random() * 0.4
        });
    }
}

function initReeds() {
    reeds = [];
    for (let i = 0; i < 12; i++) {
        reeds.push({
            x: i * (canvas.width / 11),
            h: 60 + Math.random() * 80,
            sway: Math.random() * Math.PI * 2
        });
    }
}

function spawnLily() {
    lilies.push({
        x: Math.random() * (canvas.width - 60) + 30,
        y: -40,
        size: 28,
        sway: Math.random() * Math.PI * 2
    });
}

function updateScoreUI() {
    document.getElementById('score').textContent = score;
    document.getElementById('highscore').textContent = highScore;
}

function updateHeron(deltaTime) {
    heron.cooldown -= deltaTime;

    if (!heron.active && heron.cooldown <= 0) {
        heron.x = Math.random() * canvas.width;
        heron.y = -60;
        heron.bodyX = heron.x;
        heron.active = true;
        heron.diving = false;
    }

    if (heron.active && !heron.diving) {
        heron.x += (fish.x - heron.x) * 0.02;
        heron.y = -40 + Math.sin(time / 500) * 10;
        heron.bodyX += (heron.x - heron.bodyX) * 0.01;

        if (fish.y < canvas.height * 0.4 && Math.random() < (0.008 * deltaTime) / 16) {
            heron.diving = true;
            heron.diveSpeed = 1.5;
        }
    }

    if (heron.diving) {
        heron.diveSpeed += 0.008 * (deltaTime / 16);
        const angle = Math.atan2(fish.y - heron.y, fish.x - heron.x);
        heron.x += Math.cos(angle) * heron.diveSpeed * (deltaTime / 16);
        heron.y += Math.sin(angle) * heron.diveSpeed * (deltaTime / 16);

        const dist = Math.hypot(fish.x - heron.x, fish.y - heron.y);
        if (dist < 35) {
            gameOver();
            return;
        }

        if (heron.y > canvas.height + 50 || heron.diveSpeed > 15) {
            heron.active = false;
            heron.diving = false;
            heron.cooldown = 4000 + Math.random() * 3000;
        }
    }
}

function updatePike(deltaTime) {
    if (!pike.active) {
        pike.cooldown -= deltaTime;
        if (pike.cooldown <= 0) {
            pike.direction = Math.random() > 0.5 ? 1 : -1;
            pike.x = pike.direction === 1 ? -100 : canvas.width + 100;
            pike.baseY = canvas.height * 0.5 + Math.random() * (canvas.height * 0.35);
            pike.y = pike.baseY;
            pike.active = true;
            pike.phase = 0;
        }
    } else {
        pike.x += pike.speed * pike.direction;
        pike.phase += 0.05;
        pike.y = pike.baseY + Math.sin(pike.phase) * 15;

        if (Math.hypot(fish.x - pike.x, fish.y - pike.y) < 45) {
            gameOver();
            return;
        }

        if ((pike.direction === 1 && pike.x > canvas.width + 100) ||
            (pike.direction === -1 && pike.x < -100)) {
            pike.active = false;
            pike.cooldown = 15000 + Math.random() * 10000;
        }
    }
}

function updateCouncil(deltaTime) {
    if (!council.active) {
        council.cooldown -= deltaTime;
        if (council.cooldown <= 0) {
            // Pick a random member from the roster
            council.currentMember = council.roster[Math.floor(Math.random() * council.roster.length)];
            
            // Setup their position and state
            council.direction = Math.random() > 0.5 ? 1 : -1;
            council.x = council.direction === 1 ? canvas.width * 0.1 : canvas.width * 0.9;
            council.y = canvas.height * council.currentMember.depth;
            
            council.active = true;
            council.phase = 0;
            council.lifespan = 90000; // 90 seconds
            council.dialogueTimer = 2000; 
            council.isTalking = false;
            
            playSting('council');
        }
        return;
    }

    council.phase += deltaTime / 1000;
    council.lifespan -= deltaTime;

    // Drift movement
    council.x += council.direction * council.currentMember.speed;
    council.y += Math.sin(council.phase * 2) * 0.2;

    // Dialogue logic
    council.dialogueTimer -= deltaTime;
    if (council.dialogueTimer <= 0 && activeBubbles.length === 0) {
        const line = getRandomDialogueLine(council.currentMember);
        activeBubbles.push({
            speaker: line[0],
            text: line[1],
            x: council.x,
            y: council.y - 40,
            alpha: 1.0,
            vy: -0.3
        });
        council.isTalking = true;
        council.dialogueTimer = 8000 + Math.random() * 5000;
    }

    if (activeBubbles.length === 0) {
        council.isTalking = false;
    }

    // Despawn
    if (council.lifespan <= 0 || 
        (council.direction === 1 && council.x > canvas.width + 100) ||
        (council.direction === -1 && council.x < -100)) {
        council.active = false;
        council.currentMember = null;
        council.cooldown = 60000 + Math.random() * 30000; 
    }
}

function updateBubbles(deltaTime) {
    for (let i = activeBubbles.length - 1; i >= 0; i--) {
        const b = activeBubbles[i];
        b.y += b.vy;
        b.alpha -= 0.002;
        
        if (council.active) {
            b.x += (council.x - b.x) * 0.05;
        }

        if (b.alpha <= 0) {
            activeBubbles.splice(i, 1);
        }
    }
}

function isColliding(a, b, r1, r2) {
    return Math.hypot(a.x - b.x, a.y - b.y) < r1 + r2;
}

function update(deltaTime) {
    if (!gameRunning) return;
    time += deltaTime;

    if (tiltX !== 0 || tiltY !== 0) {
        fish.targetX = canvas.width / 2 + tiltX * canvas.width * 0.35;
        fish.targetY = canvas.height * 0.55 + tiltY * canvas.height * 0.25;
    }
    fish.targetY = Math.max(canvas.height * 0.25, Math.min(canvas.height * 0.92, fish.targetY));
    fish.targetX = Math.max(20, Math.min(canvas.width - 20, fish.targetX));

    const dx = fish.targetX - fish.x;
    const dy = fish.targetY - fish.y;
    
    fish.x += dx * 0.08;
    fish.y += dy * 0.08;
    fish.angle = Math.atan2(dy, dx);

    const speed = Math.hypot(dx, dy);
    if (speed > 1) {
        fish.tailAngle = Math.sin(time / 100) * 0.5;
    } else {
        fish.tailAngle = Math.sin(time / 300) * 0.1;
    }

    trailTimer += deltaTime;
    if (speed > 0.5 && trailTimer > 200) {
        ripples.push({ x: fish.x, y: fish.y, r: 5, alpha: 0.4 });
        trailTimer = 0;
    }

    const hungerBar = document.getElementById('hungerBar');
    const strainBar = document.getElementById('strainBar');
    const focusBar = document.getElementById('focusBar');
    if (hungerBar && strainBar && focusBar) {
        let hungerValue = Math.max(10, 100 - (time / 1000) + (score * 5));
        hungerBar.style.width = `${Math.min(100, hungerValue)}%`;
        
        let strainValue = 15;
        if (heron.active) strainValue = heron.diving ? 90 : 40;
        if (pike.active) strainValue = Math.max(strainValue, 60);
        if (council.active) strainValue = Math.max(strainValue, 20); 
        
        strainBar.style.width = `${strainValue}%`;

        let focusValue = 100 - ((fish.y / canvas.height) * 100);
        focusBar.style.width = `${Math.max(10, focusValue)}%`;
    }

    if (Math.random() < 0.015) spawnLily();

    for (let i = lilies.length - 1; i >= 0; i--) {
        const lily = lilies[i];
        lily.y += 0.6;
        lily.sway += 0.02;
        lily.x += Math.sin(lily.sway) * 0.3;

        if (isColliding(fish, lily, 18, lily.size / 2)) {
            score += 1;
            lilies.splice(i, 1);
            ripples.push({ x: lily.x, y: lily.y, r: 5, alpha: 0.8 });
            updateScoreUI();
            continue;
        }

        if (lily.y > canvas.height + 30) lilies.splice(i, 1);
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].r += 1.2;
        ripples[i].alpha -= 0.015;
        if (ripples[i].alpha <= 0) ripples.splice(i, 1);
    }

    bubbles.forEach(b => {
        b.y -= b.speed;
        b.x += Math.sin(time / 800 + b.r * 3) * 0.15;
        if (b.y < -b.r) {
            b.y = canvas.height + b.r;
            b.x = Math.random() * canvas.width;
        }
    });

    updateHeron(deltaTime);
    updatePike(deltaTime);
    updateCouncil(deltaTime);
    updateBubbles(deltaTime);
}

function draw() {
    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height * 0.35);
    sky.addColorStop(0, '#1e1530');
    sky.addColorStop(1, '#5b2e4b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height * 0.35);

    const houseX = canvas.width * 0.35;
    const houseY = canvas.height * 0.22;
    const houseW = 70;
    const houseH = 45;

    ctx.fillStyle = '#120c1a'; 
    ctx.fillRect(houseX, houseY, houseW, houseH);

    ctx.beginPath();
    ctx.moveTo(houseX - 10, houseY);
    ctx.lineTo(houseX + houseW / 2, houseY - 35);
    ctx.lineTo(houseX + houseW + 10, houseY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffd166';
    ctx.fillRect(houseX + houseW * 0.65, houseY + houseH * 0.25, 14, 14);
    
    ctx.fillStyle = 'rgba(255, 209, 102, 0.2)';
    ctx.fillRect(houseX + houseW * 0.65 - 4, houseY + houseH * 0.25 - 4, 22, 22);

    ctx.fillStyle = '#fff3d4';
    ctx.beginPath();
    ctx.arc(canvas.width * 0.8, canvas.height * 0.15, 35, 0, Math.PI * 2);
    ctx.fill();

    if (bgMountains.complete && bgMountains.naturalWidth > 0) {
        ctx.globalAlpha = 0.6;
        ctx.drawImage(bgMountains, 0, canvas.height * 0.15, canvas.width, canvas.height * 0.2);
        ctx.globalAlpha = 1.0;
    }

    const water = ctx.createLinearGradient(0, canvas.height * 0.28, 0, canvas.height);
    water.addColorStop(0, '#1a2238');
    water.addColorStop(1, '#080c14');
    ctx.fillStyle = water;
    ctx.fillRect(0, canvas.height * 0.28, canvas.width, canvas.height * 0.72);

    if (bgGrass.complete && bgGrass.naturalWidth > 0) {
        ctx.globalAlpha = 0.8;
        ctx.drawImage(bgGrass, 0, canvas.height * 0.25, canvas.width, canvas.height * 0.1);
        ctx.globalAlpha = 1.0;
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let i = 0; i < 8; i++) {
        const y = canvas.height * 0.3 + Math.sin(time / 600 + i) * 3;
        ctx.fillRect(0, y, canvas.width, 2);
    }

    if (council.active) {
        const beamGrad = ctx.createLinearGradient(council.x, canvas.height * 0.28, council.x, council.y);
        beamGrad.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
        beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(council.x - 30, canvas.height * 0.28);
        ctx.lineTo(council.x + 30, canvas.height * 0.28);
        ctx.lineTo(council.x + 100, council.y + 50);
        ctx.lineTo(council.x - 100, council.y + 50);
        ctx.closePath();
        ctx.fill();
    }

    reeds.forEach(reed => {
        const sway = Math.sin(time / 900 + reed.sway) * 4;
        ctx.strokeStyle = '#121c14'; 
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(reed.x, canvas.height);
        ctx.quadraticCurveTo(reed.x + sway, canvas.height - reed.h / 2, reed.x + sway * 1.5, canvas.height - reed.h);
        ctx.stroke();
    });

    bubbles.forEach(b => {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.fill();
    });

    lilies.forEach(lily => {
        const floatY = lily.y + Math.sin(lily.sway * 2) * 2;
        ctx.fillStyle = '#1e3d2a'; 
        ctx.beginPath();
        ctx.ellipse(lily.x, floatY, lily.size, lily.size * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff9a3c';
        ctx.beginPath();
        ctx.arc(lily.x, floatY - 5, 6, 0, Math.PI * 2);
        ctx.fill();
    });

    ripples.forEach(r => {
        ctx.strokeStyle = `rgba(255, 255, 255, ${r.alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
    });

    // Fish
    ctx.save();
    ctx.translate(fish.x, fish.y);
    ctx.rotate(fish.angle);
    
    ctx.save();
    ctx.translate(-16, 0); 
    ctx.rotate(fish.tailAngle);
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-10, -9, -6, 0);
    ctx.quadraticCurveTo(-10, 9, 0, 0);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ffd166'; 
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#1c1530'; 
    ctx.beginPath();
    ctx.arc(11, -2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Council Member
    if (council.active && council.currentMember) {
        ctx.save();
        ctx.translate(council.x, council.y);
        
        if (council.direction === -1) {
            ctx.scale(-1, 1);
        }

        // Squish and Stretch (breathing/talking)
        const scaleX = 1 + Math.sin(council.phase * 3) * 0.05;
        const scaleY = 1 + Math.cos(council.phase * 3) * 0.05;
        ctx.scale(scaleX, scaleY);

        ctx.shadowColor = '#a8b8d0';
        ctx.shadowBlur = 20;

        const sprite = sprites[council.currentMember.id];
        if (sprite.complete && sprite.naturalWidth > 0) {
            const s = council.currentMember.size;
            ctx.drawImage(sprite, -s/2, -s/2, s, s);
        } else {
            ctx.fillStyle = '#a8b8d0';
            ctx.beginPath();
            ctx.ellipse(0, 0, 25, 35, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.restore();
    }

    // Pike
    if (pike.active) {
        ctx.save();
        ctx.translate(pike.x, pike.y);
        
        if (pike.direction === -1) {
            ctx.scale(-1, 1);
        }

        ctx.fillStyle = '#1e3d2a'; 
        ctx.beginPath();
        ctx.ellipse(0, 0, 50, 14, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#121c14';
        ctx.beginPath();
        ctx.moveTo(-45, 0);
        ctx.lineTo(-65, -15);
        ctx.lineTo(-65, 15);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-10, -12);
        ctx.lineTo(10, -12);
        ctx.lineTo(0, -25);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#1e3d2a';
        ctx.beginPath();
        ctx.moveTo(30, -10);
        ctx.lineTo(60, 0);
        ctx.lineTo(30, 10);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(25, -4, 3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#1c1530';
        ctx.beginPath();
        ctx.arc(26, -4, 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // Heron
    if (heron.active) {
        const bodyY = canvas.height * 0.28;
        
        ctx.save();
        ctx.translate(heron.bodyX, bodyY);

        ctx.strokeStyle = '#120c1a';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-8, 0); ctx.lineTo(-12, -40);
        ctx.moveTo(8, 0); ctx.lineTo(12, -40);
        ctx.stroke();

        ctx.fillStyle = '#2a3b52';
        ctx.beginPath();
        ctx.ellipse(0, -55, 35, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#1c2838';
        ctx.beginPath();
        ctx.ellipse(-5, -50, 25, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        const bodyX = heron.bodyX;
        const bodyBaseY = bodyY - 65;
        
        ctx.strokeStyle = '#e0e1dd'; 
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bodyX, bodyBaseY);
        
        const midX = bodyX + (heron.x - bodyX) * 0.5;
        const midY = bodyBaseY + (heron.y - bodyBaseY) * 0.5;
        ctx.quadraticCurveTo(midX + 20, midY, heron.x, heron.y);
        ctx.stroke();

        ctx.save();
        ctx.translate(heron.x, heron.y);
        
        const headAngle = Math.atan2(fish.y - heron.y, fish.x - heron.x);
        ctx.rotate(headAngle);

        ctx.fillStyle = '#e0e1dd';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#120c1a';
        ctx.beginPath();
        ctx.arc(-2, -5, 5, 0, Math.PI);
        ctx.fill();

        ctx.fillStyle = '#ff9a3c';
        ctx.beginPath();
        ctx.moveTo(5, -4);
        ctx.lineTo(8, 4);
        ctx.lineTo(38, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(2, -2, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // Dialogue Bubbles
    activeBubbles.forEach(b => {
        ctx.save();
        ctx.globalAlpha = b.alpha;
        
        ctx.font = 'bold 14px Trebuchet MS';
        const textWidth = ctx.measureText(`"${b.text}"`).width;
        const bubbleW = textWidth + 40;
        const bubbleH = 50;
        
        const bx = b.x - bubbleW / 2;
        const by = b.y - bubbleH;

        // Bubble background
        ctx.fillStyle = '#1c1530';
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        
        ctx.beginPath();
        ctx.roundRect(bx, by, bubbleW, bubbleH, 10);
        ctx.fill();
        ctx.stroke();

        // Text
        ctx.fillStyle = '#ffd166';
        ctx.textAlign = 'center';
        ctx.fillText(b.speaker, b.x, by + 18);
        
        ctx.fillStyle = '#e0e1dd';
        ctx.font = '12px Trebuchet MS';
        ctx.fillText(`"${b.text}"`, b.x, by + 36);

        ctx.restore();
    });
}

// Polyfill for roundRect if not supported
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

function gameLoop(timestamp) {
    const deltaTime = timestamp - (gameLoop.lastTime || timestamp);
    gameLoop.lastTime = timestamp;
    
    if (gameRunning) {
        update(deltaTime);
        draw();
    }
    
    requestAnimationFrame(gameLoop);
}

async function startGame() {
    requestTiltPermission();
    
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        await loadAudio();
    }
    
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    
    playBgMusic();

    document.getElementById('startScreen').style.opacity = '0';
    document.getElementById('startScreen').style.pointerEvents = 'none';
    document.getElementById('gameUI').style.display = 'flex';
    gameRunning = true;
    initGame();
}

function gameOver() {
    gameRunning = false;
    
    playSting('lumen');

    if (score > highScore) {
        highScore = score;
        localStorage.setItem('heronHighScore', highScore.toString());
    }
    document.getElementById('finalScore').textContent = score;
    updateScoreUI();
    
    const goScreen = document.getElementById('gameOver');
    goScreen.style.display = 'flex';
    setTimeout(() => {
        goScreen.classList.add('active');
    }, 50);
}

document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', startGame);

requestAnimationFrame(gameLoop);