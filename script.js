const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const overlayEl = document.getElementById("overlay");
const messageEl = document.getElementById("message");
const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const lightModeBtn = document.getElementById("lightModeBtn");
const darkModeBtn = document.getElementById("darkModeBtn");
const controlButtons = document.querySelectorAll("[data-dir]");

const gridSize = 18;
const tileCount = canvas.width / gridSize;
const savedBest = Number(localStorage.getItem("snake-best")) || 0;
const savedTheme = localStorage.getItem("snake-theme") || "light";
const fruitPalette = [
  { name: "cherry", color: "#ef4444", icon: "🍒" },
  { name: "orange", color: "#f97316", icon: "🍊" },
  { name: "banana", color: "#facc15", icon: "🍌" },
  { name: "grape", color: "#a855f7", icon: "🍇" },
  { name: "blueberry", color: "#3b82f6", icon: "🫐" },
  { name: "apple", color: "#22c55e", icon: "🍏" },
];

let snake;
let direction;
let queuedDirection;
let food;
let score;
let best = savedBest;
let gameLoop;
let speed;
let isRunning = false;
let touchStart = null;
let tickCount = 0;
let snakeBodyColor = "#ef4444";
let snakeHeadColor = "#f87171";
let isPaused = false;
let boostFrames = 0;
let boostOrigin = null;

bestEl.textContent = String(best);
applyTheme(savedTheme);

function randomCell() {
  return {
    x: Math.floor(Math.random() * tileCount),
    y: Math.floor(Math.random() * tileCount),
  };
}

function spawnFood() {
  let nextFood = randomCell();
  const fruit = fruitPalette[Math.floor(Math.random() * fruitPalette.length)];
  while (snake.some((part) => part.x === nextFood.x && part.y === nextFood.y)) {
    nextFood = randomCell();
  }
  food = {
    ...nextFood,
    name: fruit.name,
    color: fruit.color,
    icon: fruit.icon,
  };
}

function resetGame() {
  snake = [
    { x: 9, y: 9 },
    { x: 8, y: 9 },
    { x: 7, y: 9 },
  ];
  direction = { x: 1, y: 0 };
  queuedDirection = { ...direction };
  score = 0;
  speed = 130;
  isPaused = false;
  snakeBodyColor = "#ef4444";
  snakeHeadColor = "#f87171";
  boostFrames = 0;
  boostOrigin = null;
  scoreEl.textContent = "0";
  pauseBtn.textContent = "Pause";
  spawnFood();
}

function setDirection(next) {
  if (!isRunning || isPaused) return;
  if (next.x === -direction.x && next.y === -direction.y) return;
  queuedDirection = next;
}

function update() {
  direction = queuedDirection;
  const nextHead = {
    x: snake[0].x + direction.x,
    y: snake[0].y + direction.y,
  };

  const head = {
    x: (nextHead.x + tileCount) % tileCount,
    y: (nextHead.y + tileCount) % tileCount,
  };

  const hitSelf = snake.some((part) => part.x === head.x && part.y === head.y);
  if (hitSelf) {
    endGame();
    return;
  }

  snake.unshift(head);
  if (head.x === food.x && head.y === food.y) {
    boostOrigin = { x: head.x, y: head.y, color: food.color };
    boostFrames = 8;
    snakeBodyColor = food.color;
    snakeHeadColor = brightenColor(food.color, 28);
    score += 1;
    scoreEl.textContent = String(score);
    spawnFood();
    if (score % 5 === 0) {
      speed = Math.max(70, speed - 8);
      restartLoop();
    }
  } else {
    snake.pop();
  }
}

function brightenColor(hex, amount) {
  const clean = hex.replace("#", "");
  const [r, g, b] = [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
  const next = [r, g, b]
    .map((value) => Math.min(255, value + amount))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
  return `#${next}`;
}

function drawCell(x, y, color) {
  const px = x * gridSize + 1;
  const py = y * gridSize + 1;
  const size = gridSize - 2;
  const radius = 4;
  ctx.fillStyle = color;
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(px, py, size, size, radius);
    ctx.fill();
  } else {
    ctx.fillRect(px, py, size, size);
  }
}

function drawSnakeHead(head, neck) {
  const px = head.x * gridSize + 1;
  const py = head.y * gridSize + 1;
  const size = gridSize - 2;
  const centerX = px + size / 2;
  const centerY = py + size / 2;
  const pulse = 0.75 + Math.abs(Math.sin(tickCount * 0.2)) * 1.2;

  let facing = { x: direction.x, y: direction.y };
  if (neck) {
    facing = { x: head.x - neck.x, y: head.y - neck.y };
  }

  // Head base
  ctx.fillStyle = snakeHeadColor;
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(px, py, size, size, 5);
    ctx.fill();
  } else {
    ctx.fillRect(px, py, size, size);
  }

  // Eye placement relative to movement direction
  const eyeOffsetFront = 3.8;
  const eyeOffsetSide = 3.2;
  const perp = { x: -facing.y, y: facing.x };
  const frontX = centerX + facing.x * eyeOffsetFront;
  const frontY = centerY + facing.y * eyeOffsetFront;

  ctx.fillStyle = "#052e16";
  ctx.beginPath();
  ctx.arc(frontX + perp.x * eyeOffsetSide, frontY + perp.y * eyeOffsetSide, 1.4, 0, Math.PI * 2);
  ctx.arc(frontX - perp.x * eyeOffsetSide, frontY - perp.y * eyeOffsetSide, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Tiny animated tongue flick
  const tongueLen = pulse;
  ctx.strokeStyle = "#f43f5e";
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(centerX + facing.x * (size / 2 - 1), centerY + facing.y * (size / 2 - 1));
  ctx.lineTo(
    centerX + facing.x * (size / 2 + tongueLen),
    centerY + facing.y * (size / 2 + tongueLen)
  );
  ctx.stroke();
}

function drawFruit() {
  const centerX = food.x * gridSize + gridSize / 2;
  const centerY = food.y * gridSize + gridSize / 2;
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";
  ctx.font = "16px system-ui, Apple Color Emoji, Segoe UI Emoji";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(food.icon, centerX, centerY + 0.3);
}

function drawBoostEffect() {
  if (!boostOrigin || boostFrames <= 0) return;
  const progress = 1 - boostFrames / 8;
  const maxRadius = gridSize * 1.8;
  const radius = 4 + maxRadius * progress;
  const alpha = 0.45 * (1 - progress);
  const x = boostOrigin.x * gridSize + gridSize / 2;
  const y = boostOrigin.y * gridSize + gridSize / 2;
  const color = boostOrigin.color;
  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);

  ctx.lineWidth = 2;
  ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  boostFrames -= 1;
}

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.body.classList.toggle("dark-theme", isDark);
  lightModeBtn.classList.toggle("active", !isDark);
  darkModeBtn.classList.toggle("active", isDark);
  localStorage.setItem("snake-theme", theme);
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  tickCount += 1;
  drawFruit();
  ctx.shadowBlur = 8;
  ctx.shadowColor = snakeBodyColor;
  if (boostFrames > 0) {
    ctx.shadowBlur = 14;
  }
  snake.forEach((part, index, arr) => {
    if (index === 0) {
      drawSnakeHead(part, arr[1]);
      return;
    }
    drawCell(part.x, part.y, snakeBodyColor);
  });
  drawBoostEffect();
  ctx.shadowBlur = 0;
}

function tick() {
  update();
  draw();
}

function restartLoop() {
  clearInterval(gameLoop);
  gameLoop = setInterval(tick, speed);
}

function startGame() {
  resetGame();
  isRunning = true;
  pauseBtn.disabled = false;
  overlayEl.classList.add("hidden");
  restartLoop();
}

function pauseGame() {
  if (!isRunning || isPaused) return;
  isPaused = true;
  clearInterval(gameLoop);
  pauseBtn.textContent = "Resume";
}

function resumeGame() {
  if (!isRunning || !isPaused) return;
  isPaused = false;
  pauseBtn.textContent = "Pause";
  restartLoop();
}

function togglePause() {
  if (!isRunning) return;
  if (isPaused) {
    resumeGame();
  } else {
    pauseGame();
  }
}

function endGame() {
  isRunning = false;
  isPaused = false;
  clearInterval(gameLoop);
  pauseBtn.disabled = true;
  pauseBtn.textContent = "Pause";
  if (score > best) {
    best = score;
    localStorage.setItem("snake-best", String(best));
    bestEl.textContent = String(best);
  }
  messageEl.textContent = `Game Over! Score: ${score}`;
  startBtn.textContent = "Play Again";
  overlayEl.classList.remove("hidden");
}

window.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    togglePause();
    return;
  }
  const map = {
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    w: { x: 0, y: -1 },
    s: { x: 0, y: 1 },
    a: { x: -1, y: 0 },
    d: { x: 1, y: 0 },
  };
  const next = map[event.key];
  if (next) {
    event.preventDefault();
    setDirection(next);
  }
});

controlButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const dir = btn.dataset.dir;
    const map = {
      up: { x: 0, y: -1 },
      down: { x: 0, y: 1 },
      left: { x: -1, y: 0 },
      right: { x: 1, y: 0 },
    };
    setDirection(map[dir]);
  });
});

canvas.addEventListener("touchstart", (event) => {
  const touch = event.changedTouches[0];
  touchStart = { x: touch.clientX, y: touch.clientY };
});

canvas.addEventListener("touchend", (event) => {
  if (!touchStart) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStart.x;
  const dy = touch.clientY - touchStart.y;
  const threshold = 20;
  if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > threshold) {
    setDirection(dx > 0 ? { x: 1, y: 0 } : { x: -1, y: 0 });
  } else if (Math.abs(dy) > threshold) {
    setDirection(dy > 0 ? { x: 0, y: 1 } : { x: 0, y: -1 });
  }
  touchStart = null;
});

startBtn.addEventListener("click", startGame);
pauseBtn.addEventListener("click", togglePause);
lightModeBtn.addEventListener("click", () => applyTheme("light"));
darkModeBtn.addEventListener("click", () => applyTheme("dark"));
draw();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // Ignore registration failure in unsupported contexts.
    });
  });
}
