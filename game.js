'use strict';

// ── Constants ──────────────────────────────────────────────────────────────
const COLS = 10;
const ROWS = 20;
const CELL = 30;
const COLORS = [
  null,
  '#00e5ff', // I – cyan
  '#ffd600', // O – yellow
  '#aa00ff', // T – purple
  '#00c853', // S – green
  '#ff1744', // Z – red
  '#2979ff', // J – blue
  '#ff6d00', // L – orange
];

// Tetromino shapes (each rotation as flat array, 4×4 grid)
const PIECES = [
  null,
  // I
  [
    [0,0,0,0, 1,1,1,1, 0,0,0,0, 0,0,0,0],
    [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    [0,0,0,0, 0,0,0,0, 1,1,1,1, 0,0,0,0],
    [0,1,0,0, 0,1,0,0, 0,1,0,0, 0,1,0,0],
  ],
  // O
  [
    [0,0,0,0, 0,1,1,0, 0,1,1,0, 0,0,0,0],
    [0,0,0,0, 0,1,1,0, 0,1,1,0, 0,0,0,0],
    [0,0,0,0, 0,1,1,0, 0,1,1,0, 0,0,0,0],
    [0,0,0,0, 0,1,1,0, 0,1,1,0, 0,0,0,0],
  ],
  // T
  [
    [0,0,0,0, 0,1,1,1, 0,0,1,0, 0,0,0,0],
    [0,0,1,0, 0,1,1,0, 0,0,1,0, 0,0,0,0],
    [0,0,1,0, 0,1,1,1, 0,0,0,0, 0,0,0,0],
    [0,0,1,0, 0,0,1,1, 0,0,1,0, 0,0,0,0],
  ],
  // S
  [
    [0,0,0,0, 0,0,1,1, 0,1,1,0, 0,0,0,0],
    [0,0,1,0, 0,0,1,1, 0,0,0,1, 0,0,0,0],
    [0,0,0,0, 0,0,1,1, 0,1,1,0, 0,0,0,0],
    [0,0,1,0, 0,0,1,1, 0,0,0,1, 0,0,0,0],
  ],
  // Z
  [
    [0,0,0,0, 0,1,1,0, 0,0,1,1, 0,0,0,0],
    [0,0,0,1, 0,0,1,1, 0,0,1,0, 0,0,0,0],
    [0,0,0,0, 0,1,1,0, 0,0,1,1, 0,0,0,0],
    [0,0,0,1, 0,0,1,1, 0,0,1,0, 0,0,0,0],
  ],
  // J
  [
    [0,0,0,0, 0,1,1,1, 0,0,0,1, 0,0,0,0],
    [0,0,1,1, 0,0,1,0, 0,0,1,0, 0,0,0,0],
    [0,1,0,0, 0,1,1,1, 0,0,0,0, 0,0,0,0],
    [0,0,1,0, 0,0,1,0, 0,1,1,0, 0,0,0,0],
  ],
  // L
  [
    [0,0,0,0, 0,1,1,1, 0,1,0,0, 0,0,0,0],
    [0,0,1,0, 0,0,1,0, 0,0,1,1, 0,0,0,0],
    [0,0,0,1, 0,1,1,1, 0,0,0,0, 0,0,0,0],
    [0,1,1,0, 0,0,1,0, 0,0,1,0, 0,0,0,0],
  ],
];

const LINE_SCORES = [0, 100, 300, 500, 800];
const LOCK_DELAY = 500;
const DROP_INTERVAL = (level) => Math.max(50, 1000 - (level - 1) * 90);

// ── State ──────────────────────────────────────────────────────────────────
let board, score, lines, level, current, next, ghostY;
let dropTimer, lockTimer, lastTime, animFrame;
let paused = false, gameOver = false;

// ── Canvas setup ───────────────────────────────────────────────────────────
const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next');
const nctx = nextCanvas.getContext('2d');

const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const overlay = document.getElementById('overlay');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');

// ── Init ───────────────────────────────────────────────────────────────────
function newBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.ceil(Math.random() * 7);
  return { type, rot: 0, x: 3, y: 0 };
}

function getCells(piece) {
  const grid = PIECES[piece.type][piece.rot];
  const cells = [];
  for (let i = 0; i < 16; i++) {
    if (grid[i]) {
      cells.push({ x: piece.x + (i % 4), y: piece.y + Math.floor(i / 4) });
    }
  }
  return cells;
}

function calcGhost() {
  let gy = current.y;
  while (valid({ ...current, y: gy + 1 })) gy++;
  return gy;
}

function valid(piece) {
  return getCells(piece).every(
    ({ x, y }) => x >= 0 && x < COLS && y < ROWS && (y < 0 || board[y][x] === 0)
  );
}

// ── Game logic ─────────────────────────────────────────────────────────────
function startGame() {
  board = newBoard();
  score = 0; lines = 0; level = 1;
  paused = false; gameOver = false;
  updateHUD();
  overlay.classList.add('hidden');

  current = randomPiece();
  next = randomPiece();
  ghostY = calcGhost();
  dropTimer = 0;
  lockTimer = null;
  lastTime = null;

  if (animFrame) cancelAnimationFrame(animFrame);
  animFrame = requestAnimationFrame(loop);
}

function lock() {
  getCells(current).forEach(({ x, y }) => {
    if (y >= 0) board[y][x] = current.type;
  });
  clearLines();
  current = next;
  next = randomPiece();
  ghostY = calcGhost();

  if (!valid(current)) {
    endGame();
    return;
  }
  lockTimer = null;
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared > 0) {
    lines += cleared;
    score += LINE_SCORES[cleared] * level;
    level = Math.floor(lines / 10) + 1;
    updateHUD();
  }
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  levelEl.textContent = level;
  linesEl.textContent = lines;
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animFrame);
  overlayScore.textContent = `SCORE  ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
}

// ── Drop / move ────────────────────────────────────────────────────────────
function tryMove(dx, dy, newRot) {
  const rot = newRot !== undefined ? newRot : current.rot;
  const moved = { ...current, x: current.x + dx, y: current.y + dy, rot };
  if (valid(moved)) {
    current = moved;
    ghostY = calcGhost();
    if (dy && lockTimer !== null) { clearTimeout(lockTimer); lockTimer = null; }
    return true;
  }
  return false;
}

function hardDrop() {
  let dropped = 0;
  while (tryMove(0, 1)) dropped++;
  score += dropped * 2;
  updateHUD();
  lock();
}

function softDrop() {
  if (tryMove(0, 1)) {
    score += 1;
    updateHUD();
    dropTimer = 0;
  }
}

function rotate() {
  const newRot = (current.rot + 1) % 4;
  if (!tryMove(0, 0, newRot)) {
    // wall kick: try ±1, ±2
    for (const kick of [1, -1, 2, -2]) {
      if (tryMove(kick, 0, newRot)) return;
    }
  }
}

// ── Main loop ──────────────────────────────────────────────────────────────
function loop(ts) {
  if (gameOver) return;
  if (!lastTime) lastTime = ts;
  const dt = ts - lastTime;
  lastTime = ts;

  if (!paused) {
    dropTimer += dt;
    if (dropTimer >= DROP_INTERVAL(level)) {
      dropTimer = 0;
      if (!tryMove(0, 1)) {
        if (lockTimer === null) {
          lockTimer = setTimeout(lock, LOCK_DELAY);
        }
      } else {
        if (lockTimer !== null) { clearTimeout(lockTimer); lockTimer = null; }
      }
    }
    draw();
  }
  animFrame = requestAnimationFrame(loop);
}

// ── Drawing ────────────────────────────────────────────────────────────────
function drawCell(c, x, y, alpha = 1) {
  if (!c) return;
  const color = COLORS[c];
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);

  // Highlight
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, 5);
  ctx.globalAlpha = 1;
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Grid lines
  ctx.strokeStyle = '#1a1a2e';
  ctx.lineWidth = 0.5;
  for (let c = 0; c < COLS; c++) {
    ctx.beginPath(); ctx.moveTo(c * CELL, 0); ctx.lineTo(c * CELL, ROWS * CELL); ctx.stroke();
  }
  for (let r = 0; r < ROWS; r++) {
    ctx.beginPath(); ctx.moveTo(0, r * CELL); ctx.lineTo(COLS * CELL, r * CELL); ctx.stroke();
  }

  // Locked cells
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c]) drawCell(board[r][c], c, r);
    }
  }

  // Ghost
  getCells({ ...current, y: ghostY }).forEach(({ x, y }) => {
    if (y >= 0) {
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = COLORS[current.type];
      ctx.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
      ctx.globalAlpha = 1;
    }
  });

  // Current piece
  getCells(current).forEach(({ x, y }) => {
    if (y >= 0) drawCell(current.type, x, y);
  });

  // Next piece preview
  nctx.clearRect(0, 0, 120, 120);
  const preview = { ...next, x: 0, y: 0 };
  const cells = getCells(preview);
  const minX = Math.min(...cells.map(c => c.x));
  const minY = Math.min(...cells.map(c => c.y));
  const maxX = Math.max(...cells.map(c => c.x));
  const maxY = Math.max(...cells.map(c => c.y));
  const pw = (maxX - minX + 1) * CELL;
  const ph = (maxY - minY + 1) * CELL;
  const ox = Math.floor((120 - pw) / 2) / CELL - minX;
  const oy = Math.floor((120 - ph) / 2) / CELL - minY;

  cells.forEach(({ x, y }) => {
    const color = COLORS[next.type];
    nctx.fillStyle = color;
    nctx.fillRect((x + ox) * CELL + 1, (y + oy) * CELL + 1, CELL - 2, CELL - 2);
    nctx.fillStyle = 'rgba(255,255,255,0.18)';
    nctx.fillRect((x + ox) * CELL + 1, (y + oy) * CELL + 1, CELL - 2, 5);
  });
}

// ── Input ──────────────────────────────────────────────────────────────────
document.addEventListener('keydown', (e) => {
  if (gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':  e.preventDefault(); if (!paused) tryMove(-1, 0); break;
    case 'ArrowRight': e.preventDefault(); if (!paused) tryMove(1, 0);  break;
    case 'ArrowDown':  e.preventDefault(); if (!paused) softDrop();     break;
    case 'ArrowUp':    e.preventDefault(); if (!paused) rotate();       break;
    case 'Space':      e.preventDefault(); if (!paused) hardDrop();     break;
    case 'KeyP':
      paused = !paused;
      if (!paused) { lastTime = null; }
      break;
  }
});

restartBtn.addEventListener('click', startGame);

// ── Boot ───────────────────────────────────────────────────────────────────
startGame();
