const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const speedEl = document.getElementById('speed-val');
const rescuedEl = document.getElementById('rescued-count');
const overlay = document.getElementById('overlay');
const summaryOverlay = document.getElementById('summary-overlay');

const HORIZON_Y = 0.38;
const LANES = [-0.85, 0, 0.85]; 
let gameState = 'START';
let distance = 0;
let rescuedCount = 0;
let gameSpeed = 0.12; 
let frame = 0;
let shake = 0;
const PLAYER_Z_BASE = 1.8; 

const player = { 
    laneIdx: 1, currentX: 0, y: 0, z: PLAYER_Z_BASE, 
    dy: 0, isJumping: false, jumpPower: 0.25, 
    gravity: 0.01, rotation: 0, opacity: 1, deathType: null 
};

let obstacles = []; let scenery = []; let clouds = []; let collectibles = []; let winds = [];

function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
window.addEventListener('resize', resize);
resize();

function project(x, y, z) {
    const factor = 1 / (z || 0.1);
    const sx = canvas.width / 2 + x * 350 * factor;
    const sy = canvas.height * HORIZON_Y + (1.6 - y) * 320 * factor;
    return { x: sx, y: sy, scale: factor };
}

class Cloud {
    constructor() { this.reset(true); }
    reset(randomZ = false) {
        this.x = (Math.random() - 0.5) * 70; this.y = 3.5 + Math.random() * 4;
        this.z = randomZ ? Math.random() * 130 : 130; this.w = 20 + Math.random() * 25;
        this.color = `rgba(255, ${230 + Math.random()*25}, ${180 + Math.random()*50}, ${0.25})`;
    }
    update() { this.z -= gameSpeed * 0.15; if (this.z < 0.1) this.reset(); }
    draw() {
        const p = project(this.x, this.y, this.z);
        if (p.scale < 0.005 || p.scale > 5) return;
        ctx.save(); ctx.globalAlpha = 0.6; ctx.fillStyle = this.color;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, this.w * 80 * p.scale, this.w * 28 * p.scale, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
}

class Tree {
    constructor(isLeft) { this.z = 80; this.side = isLeft ? -1 : 1; this.x = this.side * (1.8 + Math.random() * 5); this.h = 160 + Math.random() * 200;
        const hue = Math.random() > 0.6 ? (5 + Math.random()*15) : (30 + Math.random()*15);
        this.color = `hsl(${hue}, 75%, 35%)`;
    }
    update() { this.z -= gameSpeed; }
    draw() {
        const p = project(this.x, 0, this.z); if (p.scale < 0.01 || p.scale > 6) return;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.scale, p.scale);
        ctx.fillStyle = '#3f2c1e'; ctx.fillRect(-15, -this.h * 0.4, 30, this.h * 0.4);
        ctx.fillStyle = this.color; ctx.beginPath(); ctx.ellipse(0, -this.h * 0.8, 100, 70, 0, 0, Math.PI*2); ctx.fill(); ctx.restore();
    }
}

class Wind {
    constructor(laneIdx) { this.z = 85; this.laneIdx = laneIdx; this.x = LANES[laneIdx]; this.length = 40; this.speedFactor = 3.0; this.pulse = 0; }
    update() { this.z -= gameSpeed * this.speedFactor; this.pulse += 0.35; }
    draw() {
        ctx.save();
        for(let step = this.length; step >= 0; step -= 4) {
            const curZ = this.z + step; const p = project(this.x, 1.2, curZ);
            if (p.scale < 0.01 || p.scale > 8) continue;
            const alpha = (1 - step / this.length) * (0.7 + Math.sin(this.pulse + step)*0.3);
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
            ctx.beginPath(); ctx.ellipse(p.x, p.y, 90 * p.scale, 60 * p.scale, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = `rgba(100, 210, 255, ${alpha * 0.5})`; ctx.lineWidth = 15 * p.scale; ctx.stroke();
        }
        ctx.restore();
    }
}

class Obstacle {
    constructor(laneIdx) { this.z = 75; this.laneIdx = laneIdx; this.x = LANES[laneIdx]; this.type = Math.random() > 0.5 ? 'rock' : 'log'; }
    update() { this.z -= gameSpeed; }
    draw() {
        const p = project(this.x, 0, this.z); if (p.scale < 0.03 || p.scale > 8) return;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.scale, p.scale);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 190); g.addColorStop(0, 'rgba(239, 68, 68, 0.7)'); g.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 190, 70, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1c1917'; ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 10;
        if(this.type === 'rock') { ctx.beginPath(); ctx.moveTo(-70,0); ctx.lineTo(-50,-80); ctx.lineTo(50,-70); ctx.lineTo(70,0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        else { ctx.beginPath(); ctx.rect(-120, -45, 240, 45); ctx.fill(); ctx.stroke(); }
        ctx.restore();
    }
}

class Companion {
    constructor(laneIdx) { this.z = 75; this.laneIdx = laneIdx; this.x = LANES[laneIdx]; this.pulse = 0; }
    update() { this.z -= gameSpeed; this.pulse += 0.1; }
    draw() {
        const p = project(this.x, 0, this.z); if (p.scale < 0.04 || p.scale > 8) return;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.scale, p.scale);
        ctx.fillStyle = `rgba(251, 191, 36, ${0.4 + Math.sin(this.pulse)*0.2})`;
        ctx.beginPath(); ctx.arc(0, -70, 100, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(0,-10); ctx.lineTo(0,-60); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0,-65,28,38,0,0,Math.PI*2); ctx.fill();
        ctx.restore();
    }
}

function init() {
    distance = 0; rescuedCount = 0; gameSpeed = 0.12; frame = 0; shake = 0;
    obstacles = []; scenery = []; collectibles = []; winds = [];
    clouds = Array.from({length: 15}, () => new Cloud());
    player.laneIdx = 1; player.currentX = 0; player.y = 0; player.z = PLAYER_Z_BASE;
    player.dy = 0; player.isJumping = false; player.opacity = 1;
    rescuedEl.innerText = "0"; scoreEl.innerText = "0";
    canvas.classList.remove('game-over-blur'); summaryOverlay.style.display = 'none';
}

function spawnLogic() {
    if (frame % 5 === 0) scenery.push(new Tree(Math.random() > 0.5));
    
    if (frame % 55 === 0) {
        let availableLanes = [0, 1, 2];
        if (Math.random() > 0.45) {
            let windCount = Math.random() > 0.7 ? 2 : 1; 
            windCount = Math.min(windCount, 2); 
            
            for(let i=0; i<windCount; i++) {
                let idx = Math.floor(Math.random() * availableLanes.length);
                winds.push(new Wind(availableLanes[idx]));
                availableLanes.splice(idx, 1);
            }
        } else {
            let obsCount = Math.random() > 0.75 ? 2 : 1;
            for(let i=0; i<obsCount; i++) {
                let idx = Math.floor(Math.random() * availableLanes.length);
                obstacles.push(new Obstacle(availableLanes[idx]));
                availableLanes.splice(idx, 1);
            }
        }
        if (availableLanes.length > 0 && Math.random() > 0.6) {
            collectibles.push(new Companion(availableLanes[Math.floor(Math.random()*availableLanes.length)]));
        }
    }
}

function update() {
    if (gameState === 'PLAYING') {
        frame++; distance += gameSpeed * 8;
        gameSpeed = 0.12 + (distance * 0.00008);
        scoreEl.innerText = Math.floor(distance);
        speedEl.innerText = gameSpeed > 0.28 ? "霜降" : (gameSpeed > 0.2 ? "寒露" : "秋分");

        player.currentX += (LANES[player.laneIdx] - player.currentX) * 0.25;
        
        if (player.isJumping) { 
            player.dy -= player.gravity; 
            player.y += player.dy; 
            if (player.y <= 0) { player.y = 0; player.isJumping = false; player.dy = 0; } 
        }

        spawnLogic();
        clouds.forEach(c => c.update());
        scenery.forEach((s, i) => { s.update(); if(s.z < 0.1) scenery.splice(i, 1); });
        
        for(let i=winds.length-1; i>=0; i--) {
            const w = winds[i]; w.update();
            if (player.z >= w.z && player.z <= w.z + w.length) { if (player.laneIdx === w.laneIdx && player.y < 1.4) triggerGameOver('WIND'); }
            if (w.z < -20) winds.splice(i, 1);
        }
        for(let i=obstacles.length-1; i>=0; i--) {
            const ob = obstacles[i]; ob.update();
            if (ob.z < player.z + 0.5 && ob.z > player.z - 0.2) { if (player.laneIdx === ob.laneIdx && player.y < 0.7) triggerGameOver('CRASH'); }
            if (ob.z < 0.1) obstacles.splice(i, 1);
        }
        for(let i=collectibles.length-1; i>=0; i--) {
            const c = collectibles[i]; c.update();
            if (c.z < player.z + 0.6 && c.z > player.z - 0.6) {
                if (player.laneIdx === c.laneIdx) { rescuedCount++; rescuedEl.innerText = rescuedCount; collectibles.splice(i, 1); }
            }
            if (c.z < 0.1) collectibles.splice(i, 1);
        }
    } else if (gameState === 'GAMEOVER') {
        if (player.deathType === 'WIND') { player.z += 2.0; player.rotation += 0.6; player.opacity *= 0.94; player.y += 0.1; }
        else { player.z -= 0.08; player.rotation = Math.PI / 2; player.opacity *= 0.97; }
        if (shake > 0) shake *= 0.92;
    }
}

function draw() {
    ctx.save();
    if (shake > 0) ctx.translate((Math.random()-0.5)*shake, (Math.random()-0.5)*shake);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    clouds.sort((a,b) => b.z - a.z).forEach(c => c.draw());

    // 地面
    const gGrad = ctx.createLinearGradient(0, canvas.height * HORIZON_Y, 0, canvas.height);
    gGrad.addColorStop(0, '#a16207'); gGrad.addColorStop(1, '#1c1917');
    ctx.fillStyle = gGrad; ctx.fillRect(0, canvas.height * HORIZON_Y, canvas.width, canvas.height);

    drawMeadow();

    const all = [
        ...scenery.map(o => ({o, z: o.z})),
        ...obstacles.map(o => ({o, z: o.z})),
        ...collectibles.map(o => ({o, z: o.z})),
        ...winds.map(o => ({o, z: o.z}))
    ].sort((a,b) => b.z - a.z);
    all.forEach(item => item.o.draw());

    if (player.opacity > 0.01) {
        const pp = project(player.currentX, player.y, player.z);
        ctx.save(); ctx.translate(pp.x, pp.y); ctx.rotate(player.rotation); ctx.scale(pp.scale * 2.4, pp.scale * 2.4); ctx.globalAlpha = player.opacity;
        ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(Math.sin(frame*0.2)*5, -20, 0, -40); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0,-45,18,28,Math.sin(frame*0.2)*0.1,0,Math.PI*2); ctx.fill(); ctx.restore();
    }
    ctx.restore();
}

function drawMeadow() {
    ctx.strokeStyle = 'rgba(255, 255, 200, 0.15)'; ctx.lineWidth = 2;
    for(let z=60; z>1; z-=10) {
        const pL = project(-5, 0, z); const pR = project(5, 0, z);
        ctx.beginPath(); ctx.moveTo(pL.x, pL.y); ctx.quadraticCurveTo(canvas.width/2, pL.y - 20 * (1/z), pR.x, pR.y); ctx.stroke();
    }
}

function triggerGameOver(type) {
    if (gameState === 'GAMEOVER') return; 
    gameState = 'GAMEOVER'; 
    player.deathType = type; 
    shake = 50; 
    canvas.classList.add('game-over-blur');
    
    setTimeout(() => {
        const finalDistance = Math.floor(distance);
        const totalScore = finalDistance + (rescuedCount * 100);
        
        let rankName = "";
        let rankColor = "";
        
        if (totalScore >= 5000) {
            rankName = "🍁 楓紅神使 🍁";
            rankColor = "#ef4444";
        } else if (totalScore >= 3000) {
            rankName = "🌾 白芒行者 🌾";
            rankColor = "#fef08a";
        } else if (totalScore >= 1500) {
            rankName = "🏹 金風獵手 🏹";
            rankColor = "#f59e0b";
        } else if (totalScore >= 500) {
            rankName = "🎒 山徑旅人 🎒";
            rankColor = "#fb923c";
        } else {
            rankName = "🌱 初秋萌芽 🌱";
            rankColor = "#a3e635";
        }
        
        document.getElementById('final-dist').innerText = finalDistance + " m";
        document.getElementById('final-rescued').innerText = rescuedCount;
        
        const rankEl = document.getElementById('rank-display');
        rankEl.innerText = rankName;
        rankEl.style.color = rankColor;
        
        summaryOverlay.style.display = 'flex';
    }, 1600);
}

function move(dir) {
    if (gameState !== 'PLAYING') return;
    if (dir === 'left') player.laneIdx = Math.max(0, player.laneIdx - 1);
    if (dir === 'right') player.laneIdx = Math.min(2, player.laneIdx + 1);
    if (dir === 'up' && !player.isJumping) { 
        player.isJumping = true; 
        player.dy = player.jumpPower; 
    }
    if (dir === 'down' && player.isJumping) {
        player.dy = -0.35;
    }
}

window.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'a') move('left');
    if (e.key === 'ArrowRight' || e.key === 'd') move('right');
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === ' ') move('up');
    if (e.key === 'ArrowDown' || e.key === 's') move('down');
    if (gameState === 'START' && e.key === 'Enter') startGame();
});

const btnMap = { 'btn-left': 'left', 'btn-right': 'right', 'btn-up': 'up', 'btn-down': 'down' };
Object.keys(btnMap).forEach(id => {
    const el = document.getElementById(id);
    if(el) {
        el.onmousedown = () => move(btnMap[id]);
        el.ontouchstart = (e) => { e.preventDefault(); move(btnMap[id]); };
    }
});

function startGame() { init(); gameState = 'PLAYING'; overlay.style.display = 'none'; summaryOverlay.style.display = 'none'; }
document.getElementById('start-btn').onclick = startGame;
document.getElementById('restart-btn').onclick = startGame;

function gameLoop() { update(); draw(); requestAnimationFrame(gameLoop); }
gameLoop();