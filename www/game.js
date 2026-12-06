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

// Original Diving Heron
const heron = {
    x: 0, y: -100,
    active: false,
    diving: false,
    diveSpeed: 0,
    cooldown: 2000
};

// New Stalking Heron (Phase 2)
const stalkerHeron = {
    side: 'left',
    x: 0,
    y: 0,
    active: false,
    state: 'stalking', // 'stalking', 'warning', 'striking', 'recovering'
    stateTimer: 0,
    strikesLeft: 0,
    cooldown: 8000,
    headX: 0,
    headY: 0,
    targetHeadY: 0,
    strikeSpeed: 0,
    strikeAngle: 0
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
    
    heron.active = false;
    heron.diving = false;
    heron.diveSpeed = 0;
    heron.cooldown = 2000;

    stalkerHeron.active = false;
    stalkerHeron.state = 'stalking';
    stalkerHeron.strikesLeft = 0;
    stalkerHeron.cooldown = 8000;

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
    // --- Original Diving Heron ---
    heron.cooldown -= deltaTime;

    if (!heron.active && heron.cooldown <= 0) {
        heron.x = Math.random() * canvas.width;
        heron.y = -60;
        heron.active = true;
        heron.diving = false;
    }

    if (heron.active && !heron.diving) {
        heron.x += (fish.x - heron.x) * 0.02;
        heron.y = -40 + Math.sin(time / 500) * 10;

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

    // --- Stalking Heron (Phase 2) ---
    if (!stalkerHeron.active) {
        stalkerHeron.cooldown -= deltaTime;
        if (stalkerHeron.cooldown <= 0) {
            stalkerHeron.active = true;
            stalkerHeron.side = Math.random() > 0.5 ? 'left' : 'right';
            stalkerHeron.x = stalkerHeron.side === 'left' ? canvas.width * 0.15 : canvas.width * 0.85;
            stalkerHeron.y = canvas.height * 0.28; // Waterline
            stalkerHeron.state = 'stalking';
            stalkerHeron.stateTimer = 6000 + Math.random() * 3000; // Stalk for 6-9 seconds
            stalkerHeron.strikesLeft = 3;
            stalkerHeron.headX = stalkerHeron.x;
            stalkerHeron.headY = stalkerHeron.y - 60;
        }
        return;
    }

    stalkerHeron.stateTimer -= deltaTime;

    if (stalkerHeron.state === 'stalking') {
        // Slow tracking
        stalkerHeron.headX += (fish.x - stalkerHeron.headX) * 0.02;
        stalkerHeron.targetHeadY = stalkerHeron.y - 60 + Math.sin(time / 600) * 5;
        
        if (stalkerHeron.stateTimer <= 0) {
            stalkerHeron.state = 'warning';
            stalkerHeron.stateTimer = 600; // 600ms warning
        }
    } 
    else if (stalkerHeron.state === 'warning') {
        // LOCK ON: Head stops tracking. It freezes here.
        stalkerHeron.targetHeadY = stalkerHeron.y - 40; // Lean down slightly
        
        if (stalkerHeron.stateTimer <= 0) {
            stalkerHeron.state = 'striking';
            stalkerHeron.stateTimer = 0;
            stalkerHeron.strikeSpeed = 2.0; // Initial dive speed
            
            // Calculate angle ONCE at the moment of strike, just like the arrow heron
            stalkerHeron.strikeAngle = Math.atan2(fish.y - stalkerHeron.headY, fish.x - stalkerHeron.headX);
        }
    }
    else if (stalkerHeron.state === 'striking') {
        // Arrow Heron Math applied to the Stalker
        stalkerHeron.strikeSpeed += 0.008 * (deltaTime / 16);
        stalkerHeron.headX += Math.cos(stalkerHeron.strikeAngle) * stalkerHeron.strikeSpeed * (deltaTime / 16);
        stalkerHeron.headY += Math.sin(stalkerHeron.strikeAngle) * stalkerHeron.strikeSpeed * (deltaTime / 16);

        // Exact same collision check as the arrow heron
        const dist = Math.hypot(fish.x - stalkerHeron.headX, fish.y - stalkerHeron.headY);
        if (dist < 35) {
            gameOver();
            return;
        }

        // Stop striking when it goes off screen
        if (stalkerHeron.headY > canvas.height + 50 || stalkerHeron.strikeSpeed > 15) {
            stalkerHeron.state = 'recovering';
            stalkerHeron.stateTimer = 1000; // 1 second to pull back up
            stalkerHeron.strikesLeft--;
        }
    }
    else if (stalkerHeron.state === 'recovering') {
        // Pull head back to base
        const baseX = stalkerHeron.x;
        const baseY = stalkerHeron.y - 60;
        
        // Smoothly lerp back to base
        stalkerHeron.headX += (baseX - stalkerHeron.headX) * 0.05;
        stalkerHeron.headY += (baseY - stalkerHeron.headY) * 0.05;

        if (stalkerHeron.stateTimer <= 0) {
            if (stalkerHeron.strikesLeft > 0) {
                stalkerHeron.state = 'stalking';
                stalkerHeron.stateTimer = 4000 + Math.random() * 2000; 
            } else {
                stalkerHeron.active = false;
                stalkerHeron.cooldown = 15000 + Math.random() * 5000; 
            }
        }
    }

    // Smoothly interpolate head for stalking/warning phases
    if (stalkerHeron.state === 'stalking' || stalkerHeron.state === 'warning') {
        stalkerHeron.headY += (stalkerHeron.targetHeadY - stalkerHeron.headY) * 0.1;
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
        if (stalkerHeron.active) strainValue = stalkerHeron.state === 'striking' ? 95 : 65;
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

    // Danger Shadow
    if (stalkerHeron.active && (stalkerHeron.state === 'stalking' || stalkerHeron.state === 'warning')) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.beginPath();
        ctx.ellipse(stalkerHeron.headX, canvas.height * 0.4, 45, 25, 0, 0, Math.PI * 2);
        ctx.fill();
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

    // --- ORIGINAL DIVING HERON ---
    if (heron.active) {
        ctx.save();
        ctx.translate(heron.x, heron.y);
        if (heron.diving) {
            const diveAngle = Math.atan2(fish.y - heron.y, fish.x - heron.x);
            ctx.rotate(diveAngle + Math.PI / 2);
            ctx.fillStyle = '#f8f9fa';
            ctx.beginPath();
            ctx.moveTo(0, -25);
            ctx.lineTo(-10, 15);
            ctx.lineTo(10, 15);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#e07a5f';
            ctx.beginPath();
            ctx.moveTo(0, -30);
            ctx.lineTo(-4, -22);
            ctx.lineTo(4, -22);
            ctx.closePath();
            ctx.fill();
        } else {
            ctx.fillStyle = '#e9ecef';
            ctx.beginPath();
            ctx.ellipse(0, 15, 22, 12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#dee2e6';
            ctx.lineWidth = 6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(15, 10);
            ctx.quadraticCurveTo(25, -15, 10, -30);
            ctx.stroke();
            ctx.fillStyle = '#f8f9fa';
            ctx.beginPath();
            ctx.arc(10, -33, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#e07a5f';
            ctx.beginPath();
            ctx.moveTo(18, -33);
            ctx.lineTo(30, -30);
            ctx.lineTo(18, -27);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#212529';
            ctx.beginPath();
            ctx.arc(6, -35, 2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // --- STALKING HERON (Great Blue Heron Style) ---
    if (stalkerHeron.active) {
        ctx.save();
        
        // We don't translate to stalkerHeron.x/y for the head drawing anymore, 
        // because the head moves independently.
        
        // Draw Legs (Fixed to the base position)
        ctx.strokeStyle = '#1a1a24';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(stalkerHeron.x - 10, stalkerHeron.y);
        ctx.lineTo(stalkerHeron.x - 5, stalkerHeron.y - 40);
        ctx.moveTo(stalkerHeron.x + 10, stalkerHeron.y);
        ctx.lineTo(stalkerHeron.x + 5, stalkerHeron.y - 40);
        ctx.stroke();

        // Draw Body (Fixed to base position)
        ctx.fillStyle = '#4a5568'; // Dark moody grey
        ctx.beginPath();
        ctx.ellipse(stalkerHeron.x, stalkerHeron.y - 55, 35, 22, stalkerHeron.side === 'left' ? 0.2 : -0.2, 0, Math.PI * 2);
        ctx.fill();
        
        // Wing detail
        ctx.fillStyle = '#2d3748';
        ctx.beginPath();
        ctx.ellipse(stalkerHeron.x, stalkerHeron.y - 50, 25, 15, stalkerHeron.side === 'left' ? 0.2 : -0.2, 0, Math.PI * 2);
        ctx.fill();

        // Draw Neck (From body to head)
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(stalkerHeron.x, stalkerHeron.y - 70); // Neck base
        
        if (stalkerHeron.state === 'striking') {
            // Straight line down
            ctx.lineTo(stalkerHeron.headX, stalkerHeron.headY);
        } else {
            // S-Curve
            const midX = stalkerHeron.x + (stalkerHeron.headX - stalkerHeron.x) * 0.5;
            const midY = stalkerHeron.y - 70 + (stalkerHeron.headY - (stalkerHeron.y - 70)) * 0.5;
            ctx.quadraticCurveTo(midX + 20, midY - 20, stalkerHeron.headX, stalkerHeron.headY);
        }
        ctx.stroke();

        // Draw Head & Beak
        ctx.save();
        ctx.translate(stalkerHeron.headX, stalkerHeron.headY);
        
        // Rotate head towards strike angle if striking
        let headAngle = 0;
        if (stalkerHeron.state === 'striking') {
            headAngle = stalkerHeron.strikeAngle;
        } else {
            // Look slightly down when stalking
            headAngle = stalkerHeron.side === 'left' ? 0.5 : Math.PI - 0.5;
            // Adjust to face the fish
            headAngle = Math.atan2(fish.y - stalkerHeron.headY, fish.x - stalkerHeron.headX);
        }
        
        // Only rotate if we are actually tracking or striking, otherwise keep it natural
        if (stalkerHeron.state === 'striking' || stalkerHeron.state === 'warning') {
             ctx.rotate(headAngle);
        } else {
             // Gentle idle look
             ctx.rotate(Math.sin(time/1000) * 0.2);
        }

        // Head
        ctx.fillStyle = '#f8f9fa';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        
        // Dark crest
        ctx.fillStyle = '#1a1a24';
        ctx.beginPath();
        ctx.arc(-2, -6, 5, 0, Math.PI);
        ctx.fill();

        // Spear Beak
        ctx.fillStyle = '#e9c46a';
        ctx.beginPath();
        ctx.moveTo(5, -3);
        ctx.lineTo(8, 3);
        ctx.lineTo(40, 0); // Long sharp point
        ctx.closePath();
        ctx.fill();
        
        // Beak highlight
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(38, 0);
        ctx.lineTo(8, 2);
        ctx.closePath();
        ctx.fill();

        // Eye
        ctx.fillStyle = '#facc15'; // Yellow eye
        ctx.beginPath();
        ctx.arc(2, -2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(3, -2, 1, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Splash effect if striking
        if (stalkerHeron.state === 'striking' && stalkerHeron.headY > canvas.height * 0.28) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.beginPath();
            ctx.arc(stalkerHeron.headX, canvas.height * 0.28, 15, 0, Math.PI * 2);
            ctx.fill();
        }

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