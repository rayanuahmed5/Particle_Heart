const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

let width, height, centerX, centerY;
let particles = [];
let comets = [];

// Pointer tracking for manual interaction
const pointer = { x: -9999, y: -9999, active: false };

function resize() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
  centerX = width / 2;
  centerY = height / 2 - 20;
  initHeartParticles();
}

// Parametric heart equation
function getHeartPoint(t) {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = -(
    13 * Math.cos(t) -
    5 * Math.cos(2 * t) -
    2 * Math.cos(3 * t) -
    Math.cos(4 * t)
  );
  return { x, y };
}

class Particle {
  constructor(homeX, homeY, isSeam = false) {
    this.homeX = homeX;
    this.homeY = homeY;
    this.x = homeX;
    this.y = homeY;
    this.vx = 0;
    this.vy = 0;
    this.size = isSeam ? Math.random() * 1.4 + 0.8 : Math.random() * 1.2 + 0.4;
    this.alpha = isSeam ? Math.random() * 0.5 + 0.5 : Math.random() * 0.55 + 0.15;
    this.friction = 0.86;
    this.spring = 0.045;
  }

  applyRepulsion(rx, ry, radius, forceMultiplier) {
    const dx = this.x - rx;
    const dy = this.y - ry;
    const dist = Math.hypot(dx, dy);

    if (dist < radius && dist > 0.01) {
      const force = (1 - dist / radius) * forceMultiplier;
      this.vx += (dx / dist) * force;
      this.vy += (dy / dist) * force;
    }
  }

  update() {
    // 1. Repel from automated "problem" comets
    for (let i = 0; i < comets.length; i++) {
      this.applyRepulsion(comets[i].x, comets[i].y, 65, 5.5);
    }

    // 2. Repel from mouse/touch cursor
    if (pointer.active) {
      this.applyRepulsion(pointer.x, pointer.y, 75, 6.0);
    }

    // 3. Spring force back to original heart position
    const dxHome = this.homeX - this.x;
    const dyHome = this.homeY - this.y;
    this.vx += dxHome * this.spring;
    this.vy += dyHome * this.spring;

    // 4. Apply damping/friction
    this.vx *= this.friction;
    this.vy *= this.friction;

    this.x += this.vx;
    this.y += this.vy;
  }

  draw() {
    ctx.fillStyle = `rgba(240, 235, 255, ${this.alpha})`;
    ctx.fillRect(this.x, this.y, this.size, this.size);
  }
}

class ProblemComet {
  constructor(startX, startY, endX, endY, speed = 7) {
    this.x = startX;
    this.y = startY;
    const angle = Math.atan2(endY - startY, endX - startX);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.trail = [];
    this.maxTrail = 22;
    this.done = false;
  }

  update() {
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > this.maxTrail) {
      this.trail.shift();
    }

    this.x += this.vx;
    this.y += this.vy;

    // Remove when far off-screen
    if (
      this.x < -150 ||
      this.x > width + 150 ||
      this.y < -150 ||
      this.y > height + 150
    ) {
      this.done = true;
    }
  }

  draw() {
    // Dotted tail
    for (let i = 0; i < this.trail.length; i++) {
      const ratio = i / this.trail.length;
      ctx.beginPath();
      ctx.arc(this.trail[i].x, this.trail[i].y, 1.3 * ratio, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${ratio * 0.7})`;
      ctx.fill();
    }

    // Glowing head
    ctx.beginPath();
    ctx.arc(this.x, this.y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function initHeartParticles() {
  particles = [];
  const scale = Math.min(width, height) * 0.023;
  const totalParticles = 4500;

  // Fill interior of the heart
  for (let i = 0; i < totalParticles; i++) {
    const t = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random());
    const pt = getHeartPoint(t);

    const px = centerX + pt.x * scale * r;
    const py = centerY + pt.y * scale * r;
    particles.push(new Particle(px, py, false));
  }

  // Add extra bright particles along the center vertical seam
  const topY = centerY + getHeartPoint(0).y * scale;
  const bottomY = centerY + getHeartPoint(Math.PI).y * scale;
  for (let i = 0; i < 450; i++) {
    const sy = topY + Math.random() * (bottomY - topY);
    const sx = centerX + (Math.random() - 0.5) * 3;
    particles.push(new Particle(sx, sy, true));
  }
}

// Spawn waves of "problems" passing through the heart
function spawnProblemWave() {
  const waveType = Math.floor(Math.random() * 3);
  const heartRadius = Math.min(width, height) * 0.22;

  if (waveType === 0) {
    // Horizontal slice straight across the middle
    const yOffset = centerY + (Math.random() - 0.5) * heartRadius;
    comets.push(new ProblemComet(-50, yOffset, width + 50, yOffset, 7.5));
  } else if (waveType === 1) {
    // Diagonal cross-cut (2 comets)
    comets.push(
      new ProblemComet(
        centerX - 250,
        centerY - 250,
        centerX + 250,
        centerY + 250,
        7
      )
    );
    comets.push(
      new ProblemComet(
        centerX + 250,
        centerY - 250,
        centerX - 250,
        centerY + 250,
        7
      )
    );
  } else {
    // Multi-comet burst from random angles
    const count = 4;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const dist = Math.max(width, height) * 0.6;
      const sx = centerX + Math.cos(angle) * dist;
      const sy = centerY + Math.sin(angle) * dist;
      const ex = centerX - Math.cos(angle) * dist + (Math.random() - 0.5) * 120;
      const ey = centerY - Math.sin(angle) * dist + (Math.random() - 0.5) * 120;
      comets.push(new ProblemComet(sx, sy, ex, ey, 6.5 + Math.random() * 2));
    }
  }
}

// Main animation loop
function animate() {
  ctx.clearRect(0, 0, width, height);

  for (let i = comets.length - 1; i >= 0; i--) {
    comets[i].update();
    comets[i].draw();
    if (comets[i].done) {
      comets.splice(i, 1);
    }
  }

  for (let i = 0; i < particles.length; i++) {
    particles[i].update();
    particles[i].draw();
  }

  requestAnimationFrame(animate);
}

// Event Listeners
window.addEventListener('resize', resize);

window.addEventListener('mousemove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.active = true;
});

window.addEventListener('mouseleave', () => {
  pointer.active = false;
});

window.addEventListener('touchmove', (e) => {
  if (e.touches.length > 0) {
    pointer.x = e.touches[0].clientX;
    pointer.y = e.touches[0].clientY;
    pointer.active = true;
  }
});

window.addEventListener('touchend', () => {
  pointer.active = false;
});

// Initialize and trigger waves every 3.5 seconds
resize();
animate();
setTimeout(spawnProblemWave, 1000);
setInterval(spawnProblemWave, 3500);