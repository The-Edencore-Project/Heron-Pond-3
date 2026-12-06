const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const bgMountains = new Image();
bgMountains.src = 'assets/images/parallax/mountains.png';
const bgGrass = new Image();
bgGrass.src = 'assets/images/parallax/grass.png';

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

// The New Pike (Replaces the diving dart heron)
const pike = {
    x: 0, y: 0,
    active: false,
    diving: false,
    diveSpeed: 0,
    cooldown: 2000,
    angle: 0
};

// The Passive Stalking Heron
const stalkerHeron = {
    side: 'left',
    x: 0,
    y: 0,
    active: false,
    headX: 0,
    headY: 0
};

let lilies = [];
let ripples = [];
let reeds = [];
let bubbles = [];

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
    
    pike.active = false;
    pike.diving = false;
    pike.diveSpeed = 0;
    pike.cooldown = 2000;
    pike.angle = 0;

    stalkerHeron.active = false;
    stalkerHeron.cooldown = 4000; // Spawns after 4 seconds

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

function updatePredators(deltaTime) {
    // --- The Pike (Replaces Top Heron) ---
    pike.cooldown -= deltaTime;

    if (!pike.active && pike.cooldown <= 0) {
        // Spawn from left or right
        const fromLeft = Math.random() > 0.5;
        pike.x = fromLeft ? -80 : canvas.width + 80;
        pike.y = canvas.height * 0.4 + Math.random() * (canvas.height * 0.5); // Random depth
        pike.active = true;
        pike.diving = false;
        pike.diveSpeed = 1.5;
    }

    if (pike.active && !pike.diving) {
        // Swim horizontally slowly
        const dir = pike.x < 0 ? 1 : -1;
        pike.x += dir * 1.5;
        
        // Check if it's time to dive
        if (Math.random() < (0.008 * deltaTime) / 16) {
            pike.diving = true;
        }
    }

    if (pike.diving) {
        pike.diveSpeed += 0.008 * (deltaTime / 16);
        // The exact same math as the arrow heron
        const angle = Math.atan2(fish.y - pike.y, fish.x - pike.x);
        pike.angle = angle;
        
        pike.x += Math.cos(angle) * pike.diveSpeed * (deltaTime / 16);
        pike.y += Math.sin(angle) * pike.diveSpeed * (deltaTime / 16);

        const dist = Math.hypot(fish.x - pike.x, fish.y - pike.y);
        if (dist < 35) { // Same hitbox
            gameOver();
            return;
        }

        // Despawn if it goes off screen
        if (pike.x < -100 || pike.x > canvas.width + 100 || pike.diveSpeed > 15) {
            pike.active = false;
            pike.diving = false;
            pike.cooldown = 4000 + Math.random() * 3000;
        }
    }

    // --- Passive Stalking Heron ---
    if (!stalkerHeron.active) {
        stalkerHeron.cooldown -= deltaTime;
        if (stalkerHeron.cooldown <= 0) {
            stalkerHeron.active = true;
            stalkerHeron.side = Math.random() > 0.5 ? 'left' : 'right';
            stalkerHeron.x = stalkerHeron.side === 'left' ? canvas.width * 0.15 : canvas.width * 0.85;
            stalkerHeron.y = canvas.height * 0.28; 
            stalkerHeron.headX = stalkerHeron.x;
            stalkerHeron.headY = stalkerHeron.y - 60;
        }
    } else {
        // Just passive watching
        stalkerHeron.headX += (fish.x - stalkerHeron.headX) * 0.01;
        stalkerHeron.headY = stalkerHeron.y - 60 + Math.sin(time / 800) * 5;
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
        if (pike.active) strainValue = pike.diving ? 95 : 50;
        if (stalkerHeron.active) strainValue = Math.max(strainValue, 35); // Slight background tension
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

    updatePredators(deltaTime);
}

function draw() {
    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height * 0.35);
    sky.addColorStop(0, '#2a1b38');
    sky.addColorStop(1, '#6c3b59');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height * 0.35);

    ctx.fillStyle = '#fdf0d5';
    ctx.shadowColor = '#fdf0d5';
    ctx.shadowBlur = 40;
    ctx.beginPath();
    ctx.arc(canvas.width * 0.8, canvas.height * 0.15, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (bgMountains.complete && bgMountains.naturalWidth > 0) {
        ctx.globalAlpha = 0.4;
        ctx.drawImage(bgMountains, 0, canvas.height * 0.15, canvas.width, canvas.height * 0.2);
        ctx.globalAlpha = 1.0;
    }

    const water = ctx.createLinearGradient(0, canvas.height * 0.28, 0, canvas.height);
    water.addColorStop(0, '#232c4a');
    water.addColorStop(0.5, '#141a2e');
    water.addColorStop(1, '#0a0d17');
    ctx.fillStyle = water;
    ctx.fillRect(0, canvas.height * 0.28, canvas.width, canvas.height * 0.72);

    if (bgGrass.complete && bgGrass.naturalWidth > 0) {
        ctx.globalAlpha = 0.5;
        ctx.drawImage(bgGrass, 0, canvas.height * 0.25, canvas.width, canvas.height * 0.1);
        ctx.globalAlpha = 1.0;
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
    for (let i = 0; i < 8; i++) {
        const y = canvas.height * 0.3 + Math.sin(time / 600 + i) * 3;
        ctx.fillRect(0, y, canvas.width, 2);
    }

    reeds.forEach(reed => {
        const sway = Math.sin(time / 900 + reed.sway) * 4;
        ctx.strokeStyle = '#1b3b2b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(reed.x, canvas.height);
        ctx.quadraticCurveTo(reed.x + sway, canvas.height - reed.h / 2, reed.x + sway * 1.5, canvas.height - reed.h);
        ctx.stroke();
    });

    bubbles.forEach(b => {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.fill();
    });

    lilies.forEach(lily => {
        const floatY = lily.y + Math.sin(lily.sway * 2) * 2;
        ctx.fillStyle = '#2d6a4f';
        ctx.beginPath();
        ctx.ellipse(lily.x, floatY, lily.size, lily.size * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e9c46a';
        ctx.beginPath();
        ctx.arc(lily.x, floatY - 5, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f4a261';
        ctx.beginPath();
        ctx.arc(lily.x, floatY - 5, 3, 0, Math.PI * 2);
        ctx.fill();
    });

    ripples.forEach(r => {
        ctx.strokeStyle = `rgba(255, 255, 255, ${r.alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
    });

    // --- FISH RENDERING ---
    ctx.save();
    ctx.translate(fish.x, fish.y);
    ctx.rotate(fish.angle);
    
    ctx.save();
    ctx.translate(-16, 0); 
    ctx.rotate(fish.tailAngle);
    ctx.fillStyle = '#ffa902';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-10, -9, -6, 0);
    ctx.quadraticCurveTo(-10, 9, 0, 0);
    ctx.fill();
    ctx.restore();

    const bodyGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
    bodyGrad.addColorStop(0, '#ffd700');
    bodyGrad.addColorStop(1, '#f77f00');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(11, -2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(12, -3, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // --- PIKE RENDERING ---
    if (pike.active) {
        ctx.save();
        ctx.translate(pike.x, pike.y);
        
        // Point the pike towards the fish
        if (pike.diving) {
            ctx.rotate(pike.angle);
        } else {
            // Point towards center of screen while idle
            ctx.rotate(pike.x < 0 ? 0 : Math.PI);
        }

        // Pike Body (Long, green/grey)
        ctx.fillStyle = '#4a5d23'; // Dark olive green
        ctx.beginPath();
        ctx.ellipse(0, 0, 40, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pike belly
        ctx.fillStyle = '#8a9a5b';
        ctx.beginPath();
        ctx.ellipse(0, 4, 35, 6, 0, 0, Math.PI);
        ctx.fill();

        // Tail fin
        ctx.fillStyle = '#2b3813';
        ctx.beginPath();
        ctx.moveTo(-35, 0);
        ctx.lineTo(-50, -15);
        ctx.lineTo(-50, 15);
        ctx.closePath();
        ctx.fill();

        // Dorsal fin (top)
        ctx.beginPath();
        ctx.moveTo(-10, -10);
        ctx.lineTo(5, -10);
        ctx.lineTo(-5, -20);
        ctx.closePath();
        ctx.fill();

        // Head / Snout
        ctx.fillStyle = '#4a5d23';
        ctx.beginPath();
        ctx.moveTo(30, -8);
        ctx.lineTo(50, 0); // Pointed snout
        ctx.lineTo(30, 8);
        ctx.closePath();
        ctx.fill();

        // Teeth (White triangles)
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.moveTo(35, -2); ctx.lineTo(38, 2); ctx.lineTo(32, 2); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(40, -1); ctx.lineTo(43, 2); ctx.lineTo(37, 2); ctx.fill();

        // Eye
        ctx.fillStyle = '#facc15'; // Yellow eye
        ctx.beginPath();
        ctx.arc(25, -3, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(26, -3, 1.5, 0, Math.PI * 2);
        ctx.fill();

        // Motion lines (if diving)
        if (pike.diving) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-45, -5); ctx.lineTo(-70, -5);
            ctx.moveTo(-45, 5); ctx.lineTo(-70, 5);
            ctx.stroke();
        }

        ctx.restore();
    }

    // --- PASSIVE STALKING HERON (Background) ---
    if (stalkerHeron.active) {
        ctx.save();
        
        // Draw Legs
        ctx.strokeStyle = '#1a1a24';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(stalkerHeron.x - 10, stalkerHeron.y);
        ctx.lineTo(stalkerHeron.x - 5, stalkerHeron.y - 40);
        ctx.moveTo(stalkerHeron.x + 10, stalkerHeron.y);
        ctx.lineTo(stalkerHeron.x + 5, stalkerHeron.y - 40);
        ctx.stroke();

        // Draw Body
        ctx.fillStyle = '#4a5568';
        ctx.beginPath();
        ctx.ellipse(stalkerHeron.x, stalkerHeron.y - 55, 35, 22, stalkerHeron.side === 'left' ? 0.2 : -0.2, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw Neck (S-Curve)
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(stalkerHeron.x, stalkerHeron.y - 70);
        
        const midX = stalkerHeron.x + (stalkerHeron.headX - stalkerHeron.x) * 0.5;
        const midY = stalkerHeron.y - 70 + (stalkerHeron.headY - (stalkerHeron.y - 70)) * 0.5;
        ctx.quadraticCurveTo(midX + 20, midY - 20, stalkerHeron.headX, stalkerHeron.headY);
        ctx.stroke();

        // Draw Head
        ctx.save();
        ctx.translate(stalkerHeron.headX, stalkerHeron.headY);
        
        // Look at the fish
        const lookAngle = Math.atan2(fish.y - stalkerHeron.headY, fish.x - stalkerHeron.headX);
        ctx.rotate(lookAngle);

        // Head
        ctx.fillStyle = '#f8f9fa';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        
        // Crest
        ctx.fillStyle = '#1a1a24';
        ctx.beginPath();
        ctx.arc(-2, -6, 5, 0, Math.PI);
        ctx.fill();

        // Beak
        ctx.fillStyle = '#e9c46a';
        ctx.beginPath();
        ctx.moveTo(5, -3);
        ctx.lineTo(8, 3);
        ctx.lineTo(40, 0);
        ctx.closePath();
        ctx.fill();

        // Eye
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(2, -2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(3, -2, 1, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
        ctx.restore();
    }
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

function startGame() {
    requestTiltPermission();

    document.getElementById('startScreen').style.opacity = '0';
    document.getElementById('startScreen').style.pointerEvents = 'none';
    document.getElementById('gameUI').style.display = 'flex';
    gameRunning = true;
    initGame();
}

function gameOver() {
    gameRunning = false;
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