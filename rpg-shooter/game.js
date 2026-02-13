const canvas = document.getElementById('arena');
const ctx = canvas.getContext('2d');
const floatingText = document.getElementById('floatingText');

const ui = {
  hp: document.getElementById('hp'),
  maxHp: document.getElementById('maxHp'),
  level: document.getElementById('level'),
  xp: document.getElementById('xp'),
  xpNeed: document.getElementById('xpNeed'),
  skillPoints: document.getElementById('skillPoints'),
  credits: document.getElementById('credits'),
  weaponName: document.getElementById('weaponName'),
  damage: document.getElementById('damage'),
  fireRate: document.getElementById('fireRate'),
  critChance: document.getElementById('critChance'),
  wave: document.getElementById('wave'),
};

const weapons = [
  { name: 'Viper SMG', damage: 11, fireRate: 8.2, spread: 0.06 },
  { name: 'Tempest AR', damage: 17, fireRate: 5.4, spread: 0.032 },
  { name: 'Railshot', damage: 40, fireRate: 2, spread: 0.015 },
  { name: 'Nova Blaster', damage: 25, fireRate: 3.2, spread: 0.05 },
];

const MAP = [
  '1111111111111111',
  '1000000000100001',
  '1011111110101101',
  '1010000010000101',
  '1010111011110101',
  '1000101000010101',
  '1110101011010101',
  '1000001001000001',
  '1011111001011101',
  '1000000000000001',
  '1111111111111111',
];

const state = {
  keys: new Set(),
  player: {
    x: 2.5,
    y: 2.5,
    dir: 0,
    hp: 130,
    maxHp: 130,
    speed: 2.8,
    dashCd: 0,
    dashPower: 0,
    xp: 0,
    xpNeed: 120,
    level: 1,
    skillPoints: 0,
    credits: 120,
    critChance: 0.08,
  },
  weapon: structuredClone(weapons[1]),
  weaponLevel: 1,
  enemies: [],
  shootTimer: 0,
  wave: 1,
  gameOver: false,
  mouseLocked: false,
};

function cellAt(x, y) {
  if (x < 0 || y < 0 || y >= MAP.length || x >= MAP[0].length) return '1';
  return MAP[Math.floor(y)][Math.floor(x)];
}

function spawnText(x, y, text, cls = '') {
  const el = document.createElement('span');
  el.className = `float ${cls}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  floatingText.appendChild(el);
  setTimeout(() => el.remove(), 700);
}

function randomFloorSpot() {
  for (let i = 0; i < 40; i += 1) {
    const x = 1 + Math.random() * (MAP[0].length - 2);
    const y = 1 + Math.random() * (MAP.length - 2);
    if (cellAt(x, y) === '0' && Math.hypot(x - state.player.x, y - state.player.y) > 3) return { x, y };
  }
  return { x: 4, y: 4 };
}

function spawnWave() {
  const count = 4 + state.wave * 2;
  for (let i = 0; i < count; i += 1) {
    const elite = Math.random() < 0.14;
    const pos = randomFloorSpot();
    state.enemies.push({
      x: pos.x,
      y: pos.y,
      hp: (42 + state.wave * 10) * (elite ? 1.7 : 1),
      speed: (1.1 + state.wave * 0.05) / (elite ? 1.15 : 1),
      damage: elite ? 16 : 10,
      xp: elite ? 50 : 20,
      credits: elite ? 35 : 15,
      elite,
    });
  }
}

function addXp(value) {
  const p = state.player;
  p.xp += value;
  while (p.xp >= p.xpNeed) {
    p.xp -= p.xpNeed;
    p.level += 1;
    p.skillPoints += 2;
    p.xpNeed = Math.floor(p.xpNeed * 1.3);
    spawnText(canvas.width / 2, 90, `Уровень ${p.level}`, 'crit');
  }
}

function tryMove(nx, ny) {
  if (cellAt(nx, ny) === '0') {
    state.player.x = nx;
    state.player.y = ny;
  }
}

function shoot(dt) {
  state.shootTimer -= dt;
  if (!state.mouseLocked || !state.shooting || state.shootTimer > 0 || state.gameOver) return;

  state.shootTimer = 1 / state.weapon.fireRate;
  const spread = (Math.random() - 0.5) * state.weapon.spread;
  const rayDir = state.player.dir + spread;

  let bestEnemy = null;
  let bestDistance = Infinity;

  for (const e of state.enemies) {
    const dx = e.x - state.player.x;
    const dy = e.y - state.player.y;
    const dist = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const delta = Math.atan2(Math.sin(ang - rayDir), Math.cos(ang - rayDir));

    if (Math.abs(delta) < 0.09 && dist < bestDistance && hasLineOfSight(e.x, e.y)) {
      bestDistance = dist;
      bestEnemy = e;
    }
  }

  if (!bestEnemy) return;

  const crit = Math.random() < state.player.critChance;
  const damage = state.weapon.damage * (crit ? 2 : 1);
  bestEnemy.hp -= damage;
  spawnText(canvas.width / 2 + (Math.random() * 80 - 40), canvas.height / 2 - 30, `${Math.round(damage)}`, crit ? 'crit' : '');
}

function hasLineOfSight(x, y) {
  const dx = x - state.player.x;
  const dy = y - state.player.y;
  const steps = Math.ceil(Math.hypot(dx, dy) * 9);
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    if (cellAt(state.player.x + dx * t, state.player.y + dy * t) === '1') return false;
  }
  return true;
}

function upgradeWeapon() {
  if (state.player.credits < 100) return;
  state.player.credits -= 100;
  state.weaponLevel += 1;
  state.weapon.damage += 3;
  state.weapon.fireRate += 0.2;
}

function rerollWeapon() {
  if (state.player.credits < 70) return;
  state.player.credits -= 70;
  const base = weapons[Math.floor(Math.random() * weapons.length)];
  state.weapon = {
    ...structuredClone(base),
    damage: base.damage + state.weaponLevel * 2,
    fireRate: base.fireRate + state.weaponLevel * 0.15,
  };
}

function applyUpgrade(type) {
  const p = state.player;
  if (p.skillPoints <= 0) return;
  p.skillPoints -= 1;

  if (type === 'vitality') {
    p.maxHp += 24;
    p.hp = Math.min(p.maxHp, p.hp + 24);
  }
  if (type === 'damage') state.weapon.damage += 2;
  if (type === 'agility') p.speed += 0.25;
  if (type === 'critical') p.critChance = Math.min(0.55, p.critChance + 0.03);
}

for (const btn of document.querySelectorAll('[data-upgrade]')) {
  btn.addEventListener('click', () => applyUpgrade(btn.dataset.upgrade));
}

document.getElementById('upgradeWeapon').addEventListener('click', upgradeWeapon);
document.getElementById('rerollWeapon').addEventListener('click', rerollWeapon);

document.getElementById('lockMouse').addEventListener('click', () => {
  canvas.requestPointerLock();
});

document.addEventListener('pointerlockchange', () => {
  state.mouseLocked = document.pointerLockElement === canvas;
});

document.addEventListener('mousemove', (e) => {
  if (!state.mouseLocked || state.gameOver) return;
  state.player.dir += e.movementX * 0.0026;
});

window.addEventListener('keydown', (e) => {
  state.keys.add(e.key.toLowerCase());
  if (e.key === 'Shift' && state.player.dashCd <= 0) {
    state.player.dashPower = 0.12;
    state.player.dashCd = 1.8;
  }
});
window.addEventListener('keyup', (e) => state.keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousedown', () => {
  state.shooting = true;
  if (!state.mouseLocked) canvas.requestPointerLock();
});
window.addEventListener('mouseup', () => {
  state.shooting = false;
});

function update(dt) {
  if (state.gameOver) return;

  const p = state.player;
  p.dashCd = Math.max(0, p.dashCd - dt);

  const speed = p.speed * (p.dashPower > 0 ? 2.8 : 1) * dt;
  p.dashPower = Math.max(0, p.dashPower - dt);

  const forwardX = Math.cos(p.dir);
  const forwardY = Math.sin(p.dir);
  const rightX = Math.cos(p.dir + Math.PI / 2);
  const rightY = Math.sin(p.dir + Math.PI / 2);

  let mx = 0;
  let my = 0;

  if (state.keys.has('w')) {
    mx += forwardX;
    my += forwardY;
  }
  if (state.keys.has('s')) {
    mx -= forwardX;
    my -= forwardY;
  }
  if (state.keys.has('a')) {
    mx -= rightX;
    my -= rightY;
  }
  if (state.keys.has('d')) {
    mx += rightX;
    my += rightY;
  }

  const len = Math.hypot(mx, my) || 1;
  tryMove(p.x + (mx / len) * speed, p.y);
  tryMove(p.x, p.y + (my / len) * speed);

  shoot(dt);

  for (const e of state.enemies) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy);

    if (d > 0.5) {
      const nx = e.x + (dx / d) * e.speed * dt;
      const ny = e.y + (dy / d) * e.speed * dt;
      if (cellAt(nx, ny) === '0') {
        e.x = nx;
        e.y = ny;
      }
    } else {
      p.hp -= e.damage * dt;
      spawnText(canvas.width / 2, canvas.height - 60, `-${Math.ceil(e.damage * dt)}`, 'damage');
    }
  }

  state.enemies = state.enemies.filter((e) => {
    if (e.hp > 0) return true;
    addXp(e.xp);
    p.credits += e.credits;
    return false;
  });

  if (state.enemies.length === 0) {
    state.wave += 1;
    spawnWave();
  }

  if (p.hp <= 0) state.gameOver = true;
}

function rayCast(angle) {
  const p = state.player;
  const rayX = Math.cos(angle);
  const rayY = Math.sin(angle);

  for (let depth = 0.02; depth < 20; depth += 0.02) {
    const tx = p.x + rayX * depth;
    const ty = p.y + rayY * depth;
    if (cellAt(tx, ty) === '1') return depth;
  }
  return 20;
}

function render3D() {
  const w = canvas.width;
  const h = canvas.height;
  const fov = Math.PI / 3;

  ctx.fillStyle = '#0a1327';
  ctx.fillRect(0, 0, w, h / 2);
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, h / 2, w, h / 2);

  for (let x = 0; x < w; x += 2) {
    const rayAngle = state.player.dir - fov / 2 + (x / w) * fov;
    const distRaw = rayCast(rayAngle);
    const dist = distRaw * Math.cos(rayAngle - state.player.dir);
    const wallHeight = Math.min(h, (h * 0.8) / Math.max(0.2, dist));
    const shade = Math.max(20, 210 - dist * 28);
    ctx.fillStyle = `rgb(${shade * 0.3}, ${shade * 0.6}, ${shade})`;
    ctx.fillRect(x, h / 2 - wallHeight / 2, 2, wallHeight);
  }

  const projectedEnemies = [];
  for (const e of state.enemies) {
    const dx = e.x - state.player.x;
    const dy = e.y - state.player.y;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx) - state.player.dir;
    const normalized = Math.atan2(Math.sin(angle), Math.cos(angle));
    if (Math.abs(normalized) < fov / 1.8 && hasLineOfSight(e.x, e.y)) {
      projectedEnemies.push({ e, dist, normalized });
    }
  }

  projectedEnemies.sort((a, b) => b.dist - a.dist);
  for (const { e, dist, normalized } of projectedEnemies) {
    const size = Math.min(180, 320 / dist);
    const x = canvas.width / 2 + (normalized / (fov / 2)) * (canvas.width / 2);
    const y = canvas.height / 2;
    ctx.fillStyle = e.elite ? '#fb7185' : '#ef4444';
    ctx.beginPath();
    ctx.arc(x, y, size / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWeapon();
  drawCrosshair();
}

function drawWeapon() {
  ctx.fillStyle = '#334155';
  ctx.fillRect(canvas.width / 2 - 90, canvas.height - 100, 180, 85);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(canvas.width / 2 - 16, canvas.height - 115, 32, 40);
}

function drawCrosshair() {
  const x = canvas.width / 2;
  const y = canvas.height / 2;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 10, y);
  ctx.lineTo(x + 10, y);
  ctx.moveTo(x, y - 10);
  ctx.lineTo(x, y + 10);
  ctx.stroke();
}

function renderGameOver() {
  if (!state.gameOver) return;
  ctx.fillStyle = '#000000bb';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 48px sans-serif';
  ctx.fillText('ВЫ ПОГИБЛИ', canvas.width / 2 - 160, canvas.height / 2 - 20);
  ctx.font = '22px sans-serif';
  ctx.fillText('Нажмите F5 для рестарта', canvas.width / 2 - 120, canvas.height / 2 + 20);
}

function updateUI() {
  const p = state.player;
  ui.hp.textContent = Math.max(0, Math.round(p.hp));
  ui.maxHp.textContent = Math.round(p.maxHp);
  ui.level.textContent = p.level;
  ui.xp.textContent = Math.floor(p.xp);
  ui.xpNeed.textContent = p.xpNeed;
  ui.skillPoints.textContent = p.skillPoints;
  ui.credits.textContent = p.credits;
  ui.weaponName.textContent = `${state.weapon.name} Lv.${state.weaponLevel}`;
  ui.damage.textContent = Math.round(state.weapon.damage);
  ui.fireRate.textContent = state.weapon.fireRate.toFixed(1);
  ui.critChance.textContent = Math.round(p.critChance * 100);
  ui.wave.textContent = state.wave;
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  render3D();
  renderGameOver();
  updateUI();
  requestAnimationFrame(loop);
}

spawnWave();
requestAnimationFrame(loop);
