const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startScreen = document.getElementById("startScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const finalStats = document.getElementById("finalStats");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const WORLD_WIDTH = 3400;
const keys = {};

let playing = false;
let won = false;
let levelComplete = false;
let lastTime = 0;
let camera = 0;
let level = 1;
const TOTAL_LEVELS = 50;
let score = 0;
let kills = 0;
let elapsed = 0;
let shake = 0;
let projectiles = [];
let particles = [];
let potions = [];

const player = {
  x: 100,
  y: 330,
  w: 44,
  h: 82,
  vx: 0,
  vy: 0,
  speed: 260,
  jumpPower: 610,
  hp: 20,
  maxHp: 20,
  facing: 1,
  grounded: false,
  attackTime: 0,
  attackCooldown: 0,
  hurtTime: 0,
};

const platforms = [
  { x: 0, y: 420, w: WORLD_WIDTH, h: 120 },
  { x: 430, y: 330, w: 220, h: 24 },
  { x: 760, y: 280, w: 180, h: 24 },
  { x: 1080, y: 350, w: 220, h: 24 },
  { x: 1450, y: 270, w: 220, h: 24 },
  { x: 1780, y: 340, w: 250, h: 24 },
  { x: 2200, y: 290, w: 220, h: 24 },
  { x: 2530, y: 350, w: 190, h: 24 },
];

let enemies = [];

function makeEnemy(x, y, type) {
  const levelBoost = Math.floor((level - 1) / 5);
  return {
    x,
    y,
    w: type === "boss" ? 82 : type === "iceGolem" ? 84 : type === "wizard" ? 52 : 58,
    h: type === "boss" ? 110 : type === "iceGolem" ? 92 : type === "wizard" ? 76 : 64,
    type,
    hp: type === "iceGolem" ? 10 : type === "boss" ? 12 + levelBoost * 2 : type === "wizard" ? 3 + levelBoost : 2 + levelBoost,
    maxHp: type === "iceGolem" ? 10 : type === "boss" ? 12 + levelBoost * 2 : type === "wizard" ? 3 + levelBoost : 2 + levelBoost,
    vx: type === "boss" ? -75 : type === "iceGolem" ? -38 : type === "wizard" ? 42 : -70,
    homeLeft: Math.max(0, x - 120),
    homeRight: Math.min(WORLD_WIDTH - 100, x + 120),
    shootTime: 1.2,
    alive: true,
  };
}

function resetGame() {
  level = 1;
  score = 0;
  kills = 0;
  elapsed = 0;
  levelComplete = false;
  resetLevel();
}

function resetLevel() {
  levelComplete = false;
  player.x = 100;
  player.y = 338;
  player.vx = 0;
  player.vy = 0;
  player.hp = player.maxHp;
  player.facing = 1;
  player.attackTime = 0;
  player.attackCooldown = 0;
  player.hurtTime = 0;
  camera = 0;
  shake = 0;
  won = false;
  projectiles = [];
  particles = [];
  potions = [
    { x: 820, y: 238, taken: false },
    { x: 1820, y: 298, taken: false },
    { x: 2550, y: 308, taken: false },
  ];
  const enemyCount = Math.min(12, 4 + Math.floor(level / 5));
  enemies = [];
  for (let i = 0; i < enemyCount; i++) {
    const x = 350 + i * (2600 / enemyCount);
    const type = i % 3 === 1 ? "wizard" : "monster";
    const y = type === "wizard" ? 256 : i % 2 === 0 ? 356 : 196;
    enemies.push(makeEnemy(x, y, type));
  }
  enemies.push(makeEnemy(2100, 328, "iceGolem"));
  if (level % 10 === 0) {
    enemies.push(makeEnemy(3140, 310, "boss"));
  }
}

function startGame() {
  resetGame();
  playing = true;
  startScreen.classList.add("hidden");
  gameOverScreen.classList.add("hidden");
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function endGame(result) {
  playing = false;
  won = result;
  levelComplete = false;
  const eye = gameOverScreen.querySelector(".eyebrow");
  const title = gameOverScreen.querySelector("h2");
  eye.textContent = won ? "ციხე გათავისუფლდა" : "გმირი დამარცხდა";
  title.textContent = won ? "დიდება გმირს!" : "სცადე თავიდან";
  finalStats.textContent = `${kills} მტერი • ${Math.floor(score)} ქულა • ${Math.floor(elapsed)} წმ`;
  document.getElementById("restartButton").textContent = "თავიდან დაიწყე";
  gameOverScreen.classList.remove("hidden");
}

function completeLevel() {
  playing = false;
  levelComplete = true;
  if (level >= TOTAL_LEVELS) {
    endGame(true);
    return;
  }

  const nextLevel = level + 1;
  won = false;
  const eye = gameOverScreen.querySelector(".eyebrow");
  const title = gameOverScreen.querySelector("h2");
  eye.textContent = `დონე ${level} დასრულდა`;
  title.textContent = "შესანიშნავი ბრძოლა!";
  finalStats.textContent = `${kills} მტერი • დონე ${level}/${TOTAL_LEVELS}`;
  document.getElementById("restartButton").textContent = `დონე ${nextLevel}`;
  gameOverScreen.classList.remove("hidden");
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
    a.y < b.y + b.h && a.y + a.h > b.y;
}

function attack() {
  if (!playing || player.attackCooldown > 0) return;
  player.attackTime = 0.18;
  player.attackCooldown = 0.34;

  const hit = {
    x: player.facing > 0 ? player.x + player.w - 4 : player.x - 66,
    y: player.y + 20,
    w: 66,
    h: 58,
  };

  for (const enemy of enemies) {
    if (!enemy.alive || !overlap(hit, enemy)) continue;
    enemy.hp -= 1;
    enemy.vx += player.facing * 180;
    shake = 5;
    burst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, "#f1d28a", 7);

    if (enemy.hp <= 0) {
      enemy.alive = false;
      kills += 1;
      score += enemy.type === "boss" ? 1000 : enemy.type === "iceGolem" ? 600 : enemy.type === "wizard" ? 180 : 100;
      burst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2,
        enemy.type === "iceGolem" ? "#98e7ff" : enemy.type === "boss" ? "#b66cff" : "#93b85c", 18);
    }
  }
}

function jump() {
  if (playing && player.grounded) {
    player.vy = -player.jumpPower;
    player.grounded = false;
  }
}

function burst(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 260,
      vy: (Math.random() - 0.8) * 220,
      life: 0.35 + Math.random() * 0.45,
      color,
    });
  }
}

function damagePlayer(amount) {
  if (player.hurtTime > 0) return;
  player.hp -= amount;
  player.hurtTime = 1.1;
  shake = 10;
  burst(player.x + player.w / 2, player.y + player.h / 2, "#df5a68", 10);
  if (player.hp <= 0) {
    player.hp = 0;
    endGame(false);
  }
}

function update(dt) {
  elapsed += dt;
  shake = Math.max(0, shake - dt * 30);
  player.attackTime -= dt;
  player.attackCooldown -= dt;
  player.hurtTime -= dt;
  if (player.attackTime < 0) player.attackTime = 0;
  if (player.attackCooldown < 0) player.attackCooldown = 0;
  if (player.hurtTime < 0) player.hurtTime = 0;

  if (keys.ArrowLeft || keys.KeyA) {
    player.vx = -player.speed;
    player.facing = -1;
  } else if (keys.ArrowRight || keys.KeyD) {
    player.vx = player.speed;
    player.facing = 1;
  } else {
    player.vx *= Math.pow(0.002, dt);
  }

  player.vy += 1450 * dt;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.max(0, Math.min(WORLD_WIDTH - player.w, player.x));

  player.grounded = false;
  for (const platform of platforms) {
    if (
      player.vy >= 0 &&
      player.x + player.w > platform.x &&
      player.x < platform.x + platform.w &&
      player.y + player.h >= platform.y &&
      player.y + player.h - player.vy * dt <= platform.y
    ) {
      player.y = platform.y - player.h;
      player.vy = 0;
      player.grounded = true;
    }
  }

  if (player.y > HEIGHT + 100) {
    damagePlayer(2);
    player.x = Math.max(100, player.x - 180);
    player.y = 330;
    player.vy = 0;
  }

  for (const potion of potions) {
    if (!potion.taken &&
      player.x < potion.x + 26 &&
      player.x + player.w > potion.x &&
      player.y < potion.y + 30 &&
      player.y + player.h > potion.y) {
      potion.taken = true;
      player.hp = Math.min(player.maxHp, player.hp + 1);
      score += 75;
      burst(potion.x, potion.y, "#79df9d", 10);
    }
  }

  for (const enemy of enemies) {
    if (!enemy.alive) continue;

    enemy.x += enemy.vx * dt;

    if (enemy.type === "monster") {
      if (enemy.x < enemy.homeLeft || enemy.x > enemy.homeRight) enemy.vx *= -1;
    } else if (enemy.type === "iceGolem") {
      if (enemy.x < enemy.homeLeft || enemy.x > enemy.homeRight) enemy.vx *= -1;
      enemy.shootTime -= dt;
      if (enemy.shootTime <= 0 && Math.abs(player.x - enemy.x) < 520) {
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const length = Math.hypot(dx, dy) || 1;
        projectiles.push({
          x: enemy.x + enemy.w / 2,
          y: enemy.y + 35,
          vx: dx / length * 150,
          vy: dy / length * 150,
          r: 11,
          ice: true,
        });
        enemy.shootTime = 2;
      }
    } else if (enemy.type === "wizard") {
      enemy.shootTime -= dt;
      if (enemy.shootTime <= 0) {
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const length = Math.hypot(dx, dy) || 1;
        projectiles.push({
          x: enemy.x + enemy.w / 2,
          y: enemy.y + 24,
          vx: dx / length * 230,
          vy: dy / length * 230,
          r: 8,
        });
        enemy.shootTime = 1.5;
      }
      if (Math.abs(player.x - enemy.x) < 500) {
        enemy.vx = player.x < enemy.x ? -45 : 45;
      }
    } else {
      enemy.shootTime -= dt;
      if (enemy.shootTime <= 0) {
        for (let angle = -0.7; angle <= 0.71; angle += 0.7) {
          const dx = player.x - enemy.x;
          const dy = player.y - enemy.y;
          const base = Math.atan2(dy, dx);
          projectiles.push({
            x: enemy.x + enemy.w / 2,
            y: enemy.y + 35,
            vx: Math.cos(base + angle) * 210,
            vy: Math.sin(base + angle) * 210,
            r: 10,
          });
        }
        enemy.shootTime = 1.8;
      }
      enemy.vx = player.x < enemy.x ? -75 : 75;
    }

    if (overlap(player, enemy)) {
      damagePlayer(enemy.type === "boss" || enemy.type === "iceGolem" ? 2 : 1);
      enemy.vx *= -1;
    }
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const bolt = projectiles[i];
    bolt.x += bolt.vx * dt;
    bolt.y += bolt.vy * dt;
    if (overlap(player, { x: bolt.x - bolt.r, y: bolt.y - bolt.r, w: bolt.r * 2, h: bolt.r * 2 })) {
      projectiles.splice(i, 1);
      damagePlayer(bolt.ice ? 2 : 1);
    } else if (bolt.x < 0 || bolt.x > WORLD_WIDTH || bolt.y > HEIGHT) {
      projectiles.splice(i, 1);
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.vy += 500 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  score += dt * 5;
  const targetCamera = Math.max(0, Math.min(WORLD_WIDTH - WIDTH, player.x - WIDTH * 0.35));
  camera += (targetCamera - camera) * Math.min(1, dt * 5);

  if (player.x > 3250 && enemies.every((enemy) => !enemy.alive)) {
    completeLevel();
  }
}

function draw() {
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

  drawBackground();
  ctx.save();
  ctx.translate(-camera, 0);
  drawWorld();
  ctx.restore();
  drawHud();
  ctx.restore();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  gradient.addColorStop(0, "#17182d");
  gradient.addColorStop(0.7, "#3d3a50");
  gradient.addColorStop(1, "#a47a66");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = "rgba(222, 204, 150, 0.7)";
  ctx.beginPath();
  ctx.arc(760 - camera * 0.08, 95, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#24243a";
  ctx.beginPath();
  ctx.moveTo(0, 350);
  for (let x = -200; x < WIDTH + 300; x += 260) {
    ctx.lineTo(x - camera * 0.18, 290);
    ctx.lineTo(x + 130 - camera * 0.18, 350);
  }
  ctx.lineTo(WIDTH, HEIGHT);
  ctx.lineTo(0, HEIGHT);
  ctx.fill();

  ctx.fillStyle = "#111322";
  for (let i = 0; i < 14; i++) {
    const x = i * 300 - (camera * 0.32) % 300;
    ctx.fillRect(x, 225 - (i % 3) * 28, 170, 200);
    ctx.fillRect(x + 28, 195 - (i % 3) * 28, 32, 230);
  }
}

function drawWorld() {
  for (const platform of platforms) {
    ctx.fillStyle = platform.y === 420 ? "#252638" : "#3a3950";
    ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
    ctx.fillStyle = "#626078";
    ctx.fillRect(platform.x, platform.y, platform.w, 7);
  }

  drawGate();

  for (const potion of potions) {
    if (potion.taken) continue;
    ctx.fillStyle = "#74d89a";
    ctx.beginPath();
    ctx.arc(potion.x + 13, potion.y + 16, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e7f5e9";
    ctx.fillRect(potion.x + 10, potion.y + 8, 6, 16);
    ctx.fillRect(potion.x + 5, potion.y + 13, 16, 6);
  }

  for (const enemy of enemies) {
    if (enemy.alive) drawEnemy(enemy);
  }

  for (const bolt of projectiles) {
    ctx.shadowColor = bolt.ice ? "#77dfff" : "#bd70ff";
    ctx.shadowBlur = 16;
    ctx.fillStyle = bolt.ice ? "#b8efff" : "#ddaaff";
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, bolt.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  drawPlayer();

  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life * 2);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 6, 6);
  }
  ctx.globalAlpha = 1;
}

function drawGate() {
  const x = 3220;
  ctx.fillStyle = "#171727";
  ctx.fillRect(x, 250, 180, 170);
  ctx.beginPath();
  ctx.arc(x + 90, 250, 90, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = "#090911";
  ctx.beginPath();
  ctx.arc(x + 90, 300, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#77748a";
  ctx.lineWidth = 8;
  ctx.strokeRect(x - 10, 240, 200, 180);
}

function drawPlayer() {
  if (player.hurtTime > 0 && Math.floor(player.hurtTime * 12) % 2 === 0) return;
  ctx.save();
  ctx.translate(player.x + player.w / 2, player.y);
  ctx.scale(player.facing, 1);

  ctx.fillStyle = "#7e2028";
  ctx.beginPath();
  ctx.moveTo(-19, 24);
  ctx.lineTo(-30, 74);
  ctx.lineTo(-5, 68);
  ctx.lineTo(0, 28);
  ctx.fill();
  ctx.fillStyle = "#c7b99c";
  ctx.fillRect(-15, 24, 30, 44);
  ctx.fillStyle = "#d8cdae";
  ctx.beginPath();
  ctx.arc(0, 12, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#403027";
  ctx.fillRect(-13, 5, 26, 6);
  ctx.fillStyle = "#34344a";
  ctx.fillRect(-13, 66, 11, 16);
  ctx.fillRect(4, 66, 11, 16);

  ctx.strokeStyle = "#e7eced";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(15, 34);
  ctx.lineTo(player.attackTime > 0 ? 70 : 44, player.attackTime > 0 ? 12 : 58);
  ctx.stroke();
  ctx.restore();
}

function drawEnemy(enemy) {
  ctx.save();
  ctx.translate(enemy.x + enemy.w / 2, enemy.y);
  ctx.scale(enemy.vx < 0 ? -1 : 1, 1);

  if (enemy.type === "wizard") {
    ctx.fillStyle = "#68428a";
    ctx.beginPath();
    ctx.moveTo(-24, enemy.h);
    ctx.lineTo(-18, 20);
    ctx.lineTo(18, 20);
    ctx.lineTo(24, enemy.h);
    ctx.fill();
    ctx.fillStyle = "#d7c8ce";
    ctx.beginPath();
    ctx.arc(0, 16, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#30213f";
    ctx.beginPath();
    ctx.moveTo(-18, 10);
    ctx.lineTo(0, -20);
    ctx.lineTo(18, 10);
    ctx.fill();
  } else if (enemy.type === "iceGolem") {
    ctx.fillStyle = "#74aebe";
    ctx.beginPath();
    ctx.moveTo(-34, enemy.h);
    ctx.lineTo(-38, 35);
    ctx.lineTo(-24, 10);
    ctx.lineTo(24, 10);
    ctx.lineTo(38, 35);
    ctx.lineTo(34, enemy.h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#bceeff";
    ctx.beginPath();
    ctx.arc(0, 18, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1d5c70";
    ctx.fillRect(-14, 15, 8, 7);
    ctx.fillRect(7, 15, 8, 7);
    ctx.strokeStyle = "#d8f7ff";
    ctx.lineWidth = 5;
    ctx.strokeRect(-38, 35, 76, 50);
  } else if (enemy.type === "boss") {
    ctx.fillStyle = "#39214e";
    ctx.fillRect(-38, 20, 76, 90);
    ctx.fillStyle = "#a76cc7";
    ctx.beginPath();
    ctx.arc(0, 18, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e4d58c";
    ctx.fillRect(-16, 12, 8, 7);
    ctx.fillRect(9, 12, 8, 7);
  } else {
    ctx.fillStyle = "#668947";
    ctx.fillRect(-28, 12, 56, 52);
    ctx.fillStyle = "#8aa85c";
    ctx.fillRect(-22, 0, 44, 28);
    ctx.fillStyle = "#e4e0b5";
    ctx.fillRect(-13, 10, 7, 5);
    ctx.fillRect(7, 10, 7, 5);
  }
  ctx.restore();

  if (enemy.hp < enemy.maxHp) {
    ctx.fillStyle = "#40242a";
    ctx.fillRect(enemy.x, enemy.y - 12, enemy.w, 6);
    ctx.fillStyle = "#ce5260";
    ctx.fillRect(enemy.x, enemy.y - 12, enemy.w * (enemy.hp / enemy.maxHp), 6);
  }
}

function drawHud() {
  ctx.fillStyle = "rgba(8, 9, 18, 0.78)";
  ctx.fillRect(18, 16, 225, 74);
  ctx.strokeStyle = "rgba(220,182,106,0.45)";
  ctx.strokeRect(18.5, 16.5, 224, 73);
  ctx.fillStyle = "#efddb2";
  ctx.font = "700 15px Arial";
  ctx.fillText("გმირის სიცოცხლე", 34, 42);
  ctx.fillStyle = "#efddb2";
  ctx.font = "700 13px Arial";
  ctx.fillText(`${player.hp}/${player.maxHp}`, 170, 42);
  for (let i = 0; i < player.maxHp; i++) {
    ctx.fillStyle = i < player.hp ? "#cf5260" : "#454353";
    ctx.fillRect(34 + i * 9.5, 62, 7, 10);
  }

  ctx.fillStyle = "rgba(8, 9, 18, 0.78)";
  ctx.fillRect(WIDTH - 205, 16, 187, 74);
  ctx.strokeStyle = "rgba(220,182,106,0.45)";
  ctx.strokeRect(WIDTH - 204.5, 16.5, 186, 73);
  ctx.fillStyle = "#dcb66a";
  ctx.fillText("ქულა", WIDTH - 185, 42);
  ctx.fillStyle = "#f6edd8";
  ctx.font = "800 23px Arial";
  ctx.fillText(Math.floor(score).toString().padStart(4, "0"), WIDTH - 185, 70);

  ctx.fillStyle = "#dcb66a";
  ctx.font = "700 16px Arial";
  ctx.fillText(`დონე ${level}/${TOTAL_LEVELS}`, WIDTH / 2 - 160, 18);

  ctx.fillStyle = "rgba(8, 9, 18, 0.72)";
  ctx.fillRect(WIDTH / 2 - 160, 28, 320, 12);
  const progress = Math.min(1, player.x / 3260);
  ctx.fillStyle = "#dcb66a";
  ctx.fillRect(WIDTH / 2 - 160, 28, 320 * progress, 12);
  ctx.strokeStyle = "rgba(220,182,106,0.5)";
  ctx.strokeRect(WIDTH / 2 - 160, 28, 320, 12);
}

function loop(time) {
  if (!playing) return;
  const dt = Math.min(0.033, (time - lastTime) / 1000);
  lastTime = time;
  update(dt);
  draw();
  if (playing) requestAnimationFrame(loop);
}

window.addEventListener("keydown", (event) => {
  keys[event.code] = true;
  if (["ArrowUp", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
    event.preventDefault();
  }
  if (event.code === "ArrowUp" || event.code === "KeyW") jump();
  if (event.code === "Space" || event.code === "KeyJ") attack();
});

window.addEventListener("keyup", (event) => {
  keys[event.code] = false;
});

function holdButton(id, key) {
  const button = document.getElementById(id);
  const down = (event) => {
    event.preventDefault();
    keys[key] = true;
  };
  const up = (event) => {
    event.preventDefault();
    keys[key] = false;
  };
  button.addEventListener("pointerdown", down);
  button.addEventListener("pointerup", up);
  button.addEventListener("pointerleave", up);
  button.addEventListener("pointercancel", up);
}

holdButton("leftButton", "ArrowLeft");
holdButton("rightButton", "ArrowRight");
document.getElementById("jumpButton").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  jump();
});
document.getElementById("attackButton").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  attack();
});
document.getElementById("startButton").addEventListener("click", startGame);
document.getElementById("restartButton").addEventListener("click", () => {
  if (levelComplete) {
    level += 1;
    resetLevel();
    playing = true;
    gameOverScreen.classList.add("hidden");
    lastTime = performance.now();
    requestAnimationFrame(loop);
  } else {
    startGame();
  }
});

resetGame();
draw();
