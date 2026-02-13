/**
 * CONSTANTS & SETUP
 */
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const uiScore = document.getElementById('score-display');
const uiLevel = document.getElementById('level-display');
const uiIntegrity = document.getElementById('integrity-display');
const dialogueOverlay = document.getElementById('dialogue-overlay');
const speakerNameEl = document.getElementById('speaker-name');
const dialogueTextEl = document.getElementById('dialogue-text');
const dialogueOptionsEl = document.getElementById('dialogue-options');
const avatarCanvas = document.getElementById('avatar-canvas');
const avatarCtx = avatarCanvas.getContext('2d');
const gameOverScreen = document.getElementById('game-over-screen');
const finalScoreEl = document.getElementById('final-score');
const restartBtn = document.getElementById('restart-btn');

// Game State
let gameState = 'START'; // START, PLAYING, DIALOGUE, GAMEOVER
let width, height;
let score = 0;
let level = 1;
let hull = 100;
let particles = [];
let asteroids = [];
let bullets = [];
let stars = [];

// Resize handling
function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;
    generateStars();
}
window.addEventListener('resize', resize);

/**
 * INPUT HANDLING
 */
const keys = {
    ArrowUp: false,
    ArrowLeft: false,
    ArrowRight: false,
    Space: false,
    w: false,
    a: false,
    d: false
};

window.addEventListener('keydown', (e) => {
    if(e.key === ' ' || e.code === 'Space') keys.Space = true;
    if(e.key === 'ArrowUp' || e.key === 'w') keys.ArrowUp = true;
    if(e.key === 'ArrowLeft' || e.key === 'a') keys.ArrowLeft = true;
    if(e.key === 'ArrowRight' || e.key === 'd') keys.ArrowRight = true;
});

window.addEventListener('keyup', (e) => {
    if(e.key === ' ' || e.code === 'Space') keys.Space = false;
    if(e.key === 'ArrowUp' || e.key === 'w') keys.ArrowUp = false;
    if(e.key === 'ArrowLeft' || e.key === 'a') keys.ArrowLeft = false;
    if(e.key === 'ArrowRight' || e.key === 'd') keys.ArrowRight = false;
});

/**
 * CLASSES
 */

class Ship {
    constructor() {
        this.x = width / 2;
        this.y = height / 2;
        this.r = 15; // Radius
        this.a = -Math.PI / 2; // Angle (facing up)
        this.rot = 0;
        this.thrusting = false;
        this.vel = { x: 0, y: 0 };
        this.friction = 0.98; // Space drag
        this.shootCooldown = 0;
    }

    update() {
        // Rotation
        if (keys.ArrowLeft) this.rot = -0.07;
        else if (keys.ArrowRight) this.rot = 0.07;
        else this.rot = 0;
        this.a += this.rot;

        // Thrust
        this.thrusting = keys.ArrowUp;
        if (this.thrusting) {
            this.vel.x += Math.cos(this.a) * 0.15;
            this.vel.y += Math.sin(this.a) * 0.15;
            
            // Add thrust particles
            for(let i=0; i<2; i++) {
                particles.push(new Particle(
                    this.x - Math.cos(this.a) * this.r, 
                    this.y - Math.sin(this.a) * this.r, 
                    (Math.random() - 0.5) * 2, 
                    (Math.random() - 0.5) * 2, 
                    '#0aff00'
                ));
            }
        }

        // Physics
        this.x += this.vel.x;
        this.y += this.vel.y;
        this.vel.x *= this.friction;
        this.vel.y *= this.friction;

        // Screen Wrap
        if (this.x < 0 - this.r) this.x = width + this.r;
        else if (this.x > width + this.r) this.x = 0 - this.r;
        if (this.y < 0 - this.r) this.y = height + this.r;
        else if (this.y > height + this.r) this.y = 0 - this.r;

        // Shooting
        if (this.shootCooldown > 0) this.shootCooldown--;
        if (keys.Space && this.shootCooldown <= 0) {
            bullets.push(new Bullet(this.x + Math.cos(this.a)*this.r, this.y + Math.sin(this.a)*this.r, this.a));
            this.shootCooldown = 15;
        }
    }

    draw() {
        ctx.strokeStyle = '#00f3ff';
        ctx.lineWidth = 2;
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#00f3ff';
        
        ctx.beginPath();
        // Nose
        ctx.moveTo(
            this.x + 4/3 * this.r * Math.cos(this.a),
            this.y + 4/3 * this.r * Math.sin(this.a)
        );
        // Rear Left
        ctx.lineTo(
            this.x - this.r * (2/3 * Math.cos(this.a) + Math.sin(this.a)),
            this.y - this.r * (2/3 * Math.sin(this.a) - Math.cos(this.a))
        );
        // Rear Right
        ctx.lineTo(
            this.x - this.r * (2/3 * Math.cos(this.a) - Math.sin(this.a)),
            this.y - this.r * (2/3 * Math.sin(this.a) + Math.cos(this.a))
        );
        ctx.closePath();
        ctx.stroke();

        // Cockpit dot
        ctx.fillStyle = '#ff00ff';
        ctx.beginPath();
        ctx.arc(this.x, this.y, 2, 0, Math.PI*2);
        ctx.fill();

        ctx.shadowBlur = 0; // Reset
    }
}

class Bullet {
    constructor(x, y, a) {
        this.x = x;
        this.y = y;
        this.velX = Math.cos(a) * 7;
        this.velY = Math.sin(a) * 7;
        this.life = 60; // Frames to live
    }

    update() {
        this.x += this.velX;
        this.y += this.velY;
        this.life--;
    }

    draw() {
        ctx.fillStyle = '#ff00ff';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#ff00ff';
        ctx.beginPath();
        ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}

class Asteroid {
    constructor(x, y, r) {
        this.x = x || Math.random() * width;
        this.y = y || Math.random() * height;
        
        // If random position, ensure not on top of ship
        if (!x && !y) {
             if (Math.abs(this.x - width/2) < 100 && Math.abs(this.y - height/2) < 100) {
                 this.x += 200;
             }
        }

        this.r = r || Math.floor(Math.random() * 30 + 20);
        this.velX = (Math.random() - 0.5) * (Math.random() * 3 + 1);
        this.velY = (Math.random() - 0.5) * (Math.random() * 3 + 1);
        this.vert = Math.floor(Math.random() * 5 + 5); // Vertices
        this.offs = []; // Offsets for jagged shape
        for(let i=0; i<this.vert; i++) {
            this.offs.push(Math.random() * 0.4 + 0.8);
        }
        this.angle = 0;
        this.rotSpeed = (Math.random() - 0.5) * 0.05;
    }

    update() {
        this.x += this.velX;
        this.y += this.velY;
        this.angle += this.rotSpeed;

        // Wrap
        if (this.x < -this.r) this.x = width + this.r;
        if (this.x > width + this.r) this.x = -this.r;
        if (this.y < -this.r) this.y = height + this.r;
        if (this.y > height + this.r) this.y = -this.r;
    }

    draw() {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.shadowBlur = 5;
        ctx.shadowColor = '#fff';
        
        ctx.beginPath();
        for(let i=0; i<this.vert; i++) {
            let a = this.angle + ((Math.PI * 2) / this.vert) * i;
            let r = this.r * this.offs[i];
            let x = this.x + Math.cos(a) * r;
            let y = this.y + Math.sin(a) * r;
            if(i===0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
}

class Particle {
    constructor(x, y, vx, vy, color) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.life = 30;
        this.color = color || '#fff';
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life--;
    }
    draw() {
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.life / 30;
        ctx.fillRect(this.x, this.y, 2, 2);
        ctx.globalAlpha = 1;
    }
}

let ship = new Ship();

/**
 * VISUALS & EFFECTS
 */
function generateStars() {
    stars = [];
    for(let i=0; i<150; i++) {
        stars.push({
            x: Math.random() * width,
            y: Math.random() * height,
            size: Math.random() * 2
        });
    }
}

function drawStars() {
    ctx.fillStyle = '#fff';
    stars.forEach(s => {
        // Parallax effect based on ship velocity
        s.x -= ship.vel.x * 0.1;
        s.y -= ship.vel.y * 0.1;
        
        if(s.x < 0) s.x = width;
        if(s.x > width) s.x = 0;
        if(s.y < 0) s.y = height;
        if(s.y > height) s.y = 0;

        ctx.globalAlpha = Math.random() * 0.5 + 0.3;
        ctx.fillRect(s.x, s.y, s.size, s.size);
    });
    ctx.globalAlpha = 1;
}

function drawRain() {
    ctx.strokeStyle = 'rgba(100, 100, 255, 0.15)';
    ctx.lineWidth = 1;
    for(let i=0; i<20; i++) {
        let x = Math.random() * width;
        let y = Math.random() * height;
        let len = Math.random() * 30 + 10;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 5, y + len);
        ctx.stroke();
    }
}

/**
 * DIALOGUE SYSTEM
 */

// Simple avatar renderer (Procedural generation to avoid external images)
function drawAvatar(type) {
    avatarCtx.clearRect(0, 0, 100, 100);
    avatarCtx.fillStyle = '#000';
    avatarCtx.fillRect(0,0,100,100);
    
    if (type === 'PLAYER') {
        avatarCtx.strokeStyle = '#00f3ff'; // Blue
        avatarCtx.lineWidth = 3;
        // Helmet
        avatarCtx.beginPath();
        avatarCtx.arc(50, 50, 30, 0, Math.PI*2);
        avatarCtx.stroke();
        // Visor
        avatarCtx.fillStyle = 'rgba(0, 243, 255, 0.3)';
        avatarCtx.beginPath();
        avatarCtx.rect(30, 45, 40, 15);
        avatarCtx.fill();
        avatarCtx.stroke();
    } else if (type === 'BOSS') {
        avatarCtx.strokeStyle = '#ff00ff'; // Pink
        avatarCtx.lineWidth = 3;
        // Robot head
        avatarCtx.strokeRect(25, 25, 50, 50);
        // Eyes
        avatarCtx.fillStyle = '#ff00ff';
        avatarCtx.fillRect(35, 40, 10, 5);
        avatarCtx.fillRect(55, 40, 10, 5);
    } else {
        // Static
         for(let i=0; i<500; i++) {
             avatarCtx.fillStyle = Math.random() > 0.5 ? '#fff' : '#000';
             avatarCtx.fillRect(Math.random()*100, Math.random()*100, 2, 2);
         }
    }
}

const script = {
    'intro': {
        speaker: 'DISPATCH',
        avatar: 'BOSS',
        text: "Unit 734, you've drifted into a restricted debris field. Blade Runner protocols are in effect.",
        options: [
            { text: "Just clearing the trash, Dispatch.", next: 'intro_1' },
            { text: "I didn't see any warning beacons.", next: 'intro_2' }
        ]
    },
    'intro_1': {
        speaker: 'DISPATCH',
        avatar: 'BOSS',
        text: "Trash? That's Tyrell Corp property. Don't touch the purple ones. Just clear the rocks.",
        options: [
            { text: "Understood. Initiating clear sequence.", action: 'start_level' }
        ]
    },
    'intro_2': {
        speaker: 'DISPATCH',
        avatar: 'BOSS',
        text: "Your optics need calibration. Clear the sector immediately or we decommission your license.",
        options: [
            { text: "Alright, alright. Engines hot.", action: 'start_level' }
        ]
    },
    'level_2_intro': {
         speaker: 'UNKNOWN',
         avatar: 'STATIC',
         text: "...kzzzt... help... stuck in the belt... kzzzt...",
         options: [
             { text: "Dispatch, did you hear that?", next: 'l2_1' },
             { text: "Ignore signal. Keep working.", action: 'start_level_2' }
         ]
    },
    'l2_1': {
        speaker: 'DISPATCH',
        avatar: 'BOSS',
        text: "Atmospheric interference. Focus on your job, Unit 734. More density incoming.",
        options: [
            { text: "Roger that.", action: 'start_level_2' }
        ]
    }
};

function startDialogue(id) {
    gameState = 'DIALOGUE';
    dialogueOverlay.style.display = 'flex';
    keys.ArrowUp = false; // Stop thrust
    ship.thrusting = false;
    
    loadDialogueNode(script[id]);
}

function loadDialogueNode(node) {
    speakerNameEl.innerText = node.speaker;
    dialogueTextEl.innerText = node.text;
    drawAvatar(node.avatar);
    
    dialogueOptionsEl.innerHTML = '';
    node.options.forEach(opt => {
        let btn = document.createElement('button');
        btn.className = 'dialogue-btn';
        btn.innerText = `> ${opt.text}`;
        btn.onclick = () => {
            if (opt.next) {
                loadDialogueNode(script[opt.next]);
            } else if (opt.action) {
                executeAction(opt.action);
            }
        };
        dialogueOptionsEl.appendChild(btn);
    });
}

function executeAction(action) {
    dialogueOverlay.style.display = 'none';
    if (action === 'start_level') {
        gameState = 'PLAYING';
        spawnAsteroids(5);
    } else if (action === 'start_level_2') {
        gameState = 'PLAYING';
        level = 2;
        uiLevel.innerText = "SECTOR: " + level;
        spawnAsteroids(8);
    }
}

/**
 * GAMEPLAY LOGIC
 */

function spawnAsteroids(count) {
    asteroids = [];
    for(let i=0; i<count; i++) {
        asteroids.push(new Asteroid());
    }
}

function checkCollisions() {
    // Bullets hit Asteroids
    for (let i = bullets.length - 1; i >= 0; i--) {
        for (let j = asteroids.length - 1; j >= 0; j--) {
            let b = bullets[i];
            let a = asteroids[j];
            let dist = Math.hypot(b.x - a.x, b.y - a.y);
            
            if (dist < a.r) {
                // Explosion particles
                for(let k=0; k<10; k++) {
                    particles.push(new Particle(a.x, a.y, (Math.random()-0.5)*5, (Math.random()-0.5)*5, '#fff'));
                }
                
                // Split asteroid
                if (a.r > 20) {
                    asteroids.push(new Asteroid(a.x, a.y, a.r / 2));
                    asteroids.push(new Asteroid(a.x, a.y, a.r / 2));
                }

                asteroids.splice(j, 1);
                bullets.splice(i, 1);
                score += 100;
                uiScore.innerText = `CREDITS: ${score}`;
                
                // Level clear check
                if (asteroids.length === 0) {
                    if (level === 1) setTimeout(() => startDialogue('level_2_intro'), 1000);
                    else {
                        spawnAsteroids(level * 5 + 5);
                        level++;
                        uiLevel.innerText = "SECTOR: " + level;
                    }
                }
                break; 
            }
        }
    }

    // Ship hits Asteroids
    if (gameState === 'PLAYING') {
        for (let a of asteroids) {
            let dist = Math.hypot(ship.x - a.x, ship.y - a.y);
            if (dist < ship.r + a.r) {
                hull -= 10; // Damage
                uiIntegrity.innerText = `HULL INTEGRITY: ${hull}%`;
                uiIntegrity.style.color = '#ff0000';
                setTimeout(() => uiIntegrity.style.color = '#00f3ff', 200);

                // Push back
                let angle = Math.atan2(ship.y - a.y, ship.x - a.x);
                ship.vel.x += Math.cos(angle) * 5;
                ship.vel.y += Math.sin(angle) * 5;

                if (hull <= 0) {
                    triggerGameOver();
                }
            }
        }
    }
}

function triggerGameOver() {
    gameState = 'GAMEOVER';
    finalScoreEl.innerText = `CREDITS EARNED: ${score}`;
    gameOverScreen.style.display = 'flex';
    // Explosion
    for(let i=0; i<50; i++) {
         particles.push(new Particle(ship.x, ship.y, (Math.random()-0.5)*10, (Math.random()-0.5)*10, '#ff00ff'));
    }
}

restartBtn.addEventListener('click', () => {
    gameOverScreen.style.display = 'none';
    resetGame();
});

function resetGame() {
    ship = new Ship();
    score = 0;
    hull = 100;
    level = 1;
    bullets = [];
    particles = [];
    asteroids = [];
    uiScore.innerText = "CREDITS: 0";
    uiLevel.innerText = "SECTOR: 1";
    uiIntegrity.innerText = "HULL INTEGRITY: 100%";
    startDialogue('intro');
}

/**
 * MAIN LOOP
 */
function loop() {
    // Clear background
    ctx.fillStyle = '#050510';
    ctx.fillRect(0, 0, width, height);

    drawStars();
    drawRain();

    // Update & Draw Entities
    if (gameState === 'PLAYING' || gameState === 'DIALOGUE') {
        ship.update();
        ship.draw();
    }

    bullets.forEach((b, i) => {
        b.update();
        b.draw();
        if(b.life <= 0) bullets.splice(i, 1);
    });

    asteroids.forEach(a => {
        a.update();
        a.draw();
    });

    particles.forEach((p, i) => {
        p.update();
        p.draw();
        if(p.life <= 0) particles.splice(i, 1);
    });

    // Collision logic
    if (gameState === 'PLAYING') {
        checkCollisions();
    }

    requestAnimationFrame(loop);
}

// Ensure the game starts only after the DOM is fully loaded
window.addEventListener('load', () => {
    resize();
    resetGame();
    loop();
});