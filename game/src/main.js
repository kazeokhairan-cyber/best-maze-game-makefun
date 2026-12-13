// Lantern Labyrinth — game state and the main loop. You are the keeper of
// a lantern in six procedural labyrinths: the map fills in as your light
// explores, keys open the doors barring the exit portal, stars reward
// detours, and sentry wardens plus spike runes make every wrong turn cost
// hearts and seconds. Flares reveal a wing; wall-breaks cut a shortcut.
import { BOARD, HURT_PENALTY_SECONDS, PANEL, TRAP_PENALTY_SECONDS, VIEW, clamp } from './config.js';
import { LEVELS } from './levels.js';
import { cellAt, cellKey, generateMaze } from './maze-generator.js';
import { makePlayer, planPathTo, updatePlayer } from './player.js';
import { makeSentries, updateSentries } from './sentries.js';
import { MazeAudio } from './audio.js';
import { Input } from './input.js';
import { boardGeometry, drawMazeBoard } from './render.js';
import { drawMinimap } from './minimap.js';
import { BUTTONS, drawSidePanel, drawToast, drawTopHud } from './hud.js';
import { drawGameOver, drawLevelComplete, drawPause, drawTitleScreen, drawVictory } from './screens.js';
import { applyShotScene } from './screenshot-scenes.js';
import { makeRng } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * (window.devicePixelRatio || 1));
  canvas.height = Math.round(VIEW.height * scale * (window.devicePixelRatio || 1));
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

class LanternLabyrinth {
  constructor() {
    this.audio = new MazeAudio();
    this.state = 'title';
    this.levelIndex = 0;
    this.totalScore = 0;
    this.time = 0;
    this.screenButtons = [];
    this.particles = [];
    this.toast = '';
    this.toastFor = 0;
    this.loadLevel(0);
    this.input = new Input(canvas, VIEW, {
      onAnyKey: () => this.audio.ensureStarted(),
      onFlare: () => this.useFlare(),
      onBreakWall: () => this.breakWallAhead(),
      onPause: () => this.togglePause(),
      onRestart: () => { if (this.state === 'playing' || this.state === 'paused') this.loadLevel(this.levelIndex, true); },
      onMute: () => this.toggleMute(),
      onConfirm: () => this.confirm(),
      onPointerDown: (x, y) => this.handlePointer(x, y),
    });
    const shot = new URLSearchParams(location.search).get('shot');
    if (shot) applyShotScene(this, shot);
    this.announce('Lantern Labyrinth. Press Enter or click Enter the Maze to play.');
  }

  loadLevel(index, keepPlaying = false) {
    this.levelIndex = clamp(index, 0, LEVELS.length - 1);
    this.level = LEVELS[this.levelIndex];
    const built = generateMaze(this.level);
    this.maze = built.maze;
    this.start = built.start;
    this.exit = built.exit;
    this.solution = built.solution;
    this.doors = built.doors;
    this.doorByCell = new Map(this.doors.map((d) => [cellKey(d.x, d.y), d]));
    this.keys = built.keys;
    this.stars = built.stars;
    this.traps = built.traps;
    this.sentries = makeSentries(built.sentrySpawns, this.level.seed);
    this.player = makePlayer(this.start, this.level.hearts);
    this.rng = makeRng(this.level.seed * 31 + 7);
    this.explored = new Set();
    this.elapsed = 0;
    this.steps = 0;
    this.score = 0;
    this.keysHeld = 0;
    this.starsCollected = 0;
    this.flaresLeft = this.level.flares;
    this.breaksLeft = this.level.breaks;
    this.flareGlow = 0;
    this.trail = [{ x: this.start.x, y: this.start.y }]; // breadcrumb footprints
    this.slowFor = 0;
    this.bumpCooldown = 0;
    this.doorHintCooldown = 0;
    this.particles = [];
    this.revealAround(this.player.x, this.player.y, this.level.lantern);
    this.refreshObjective();
    if (keepPlaying) this.state = 'playing';
  }

  objectiveText() { return this.objective || ''; }

  refreshObjective() {
    const locked = this.doors.filter((d) => !d.open).length;
    const keysLeft = this.keys.filter((k) => !k.taken).length;
    if (locked > 0 && this.keysHeld === 0) {
      this.objective = `Find a key (${keysLeft} hidden) — ${locked} locked door${locked > 1 ? 's bar' : ' bars'} the EXIT portal.`;
    } else if (locked > 0) {
      this.objective = `You hold a key. Open the locked door${locked > 1 ? 's' : ''} and reach the EXIT portal.`;
    } else {
      this.objective = 'The way is open — reach the glowing EXIT portal!';
    }
  }

  announce(text) { if (statusEl) statusEl.textContent = text; }
  showToast(text) { this.toast = text; this.toastFor = 2.6; this.announce(text); }

  revealAround(px, py, radius) {
    const minX = Math.max(0, Math.floor(px - radius - 1));
    const maxX = Math.min(this.maze.cols - 1, Math.ceil(px + radius));
    const minY = Math.max(0, Math.floor(py - radius - 1));
    const maxY = Math.min(this.maze.rows - 1, Math.ceil(py + radius));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (Math.hypot(x + 0.5 - px, y + 0.5 - py) <= radius + 0.35) {
          this.explored.add(cellKey(x, y));
        }
      }
    }
  }

  burst(x, y, colour, count = 16, speed = 2.2) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7,
        life: 0.55 + Math.random() * 0.5, maxLife: 1.05,
        colour, size: 0.045 + Math.random() * 0.05,
      });
    }
  }

  // ---- tools ------------------------------------------------------------
  useFlare() {
    if (this.state !== 'playing') return;
    this.audio.ensureStarted();
    if (this.flaresLeft <= 0) { this.showToast('No flares left — trust the lantern.'); return; }
    this.flaresLeft--;
    this.flareGlow = 1;
    this.revealAround(this.player.x, this.player.y, 7.5);
    this.burst(this.player.x, this.player.y, '#ffe9a8', 34, 4.2);
    this.audio.flare();
    this.showToast(`Flare lit — a whole wing revealed! (${this.flaresLeft} left)`);
  }

  breakWallAhead() {
    if (this.state !== 'playing') return;
    this.audio.ensureStarted();
    if (this.breaksLeft <= 0) { this.showToast('No wall-breaks left.'); return; }
    const dirs = { north: [0, -1, 'n', 's'], south: [0, 1, 's', 'n'], west: [-1, 0, 'w', 'e'], east: [1, 0, 'e', 'w'] };
    const [dx, dy, wall, opposite] = dirs[this.player.facing];
    const cx = this.player.cellX, cy = this.player.cellY;
    const nx = cx + dx, ny = cy + dy;
    if (nx < 0 || ny < 0 || nx >= this.maze.cols || ny >= this.maze.rows) {
      this.showToast('The outer wall will not break.'); return;
    }
    const cell = cellAt(this.maze, cx, cy);
    if (!cell.walls[wall]) { this.showToast('No wall ahead — face a wall to break it.'); return; }
    cell.walls[wall] = false;
    cellAt(this.maze, nx, ny).walls[opposite] = false;
    this.breaksLeft--;
    this.explored.add(cellKey(nx, ny));
    this.burst(cx + 0.5 + dx * 0.5, cy + 0.5 + dy * 0.5, '#b79cff', 26, 3);
    this.audio.breakWall();
    this.showToast(`Wall broken — a shortcut of your own making! (${this.breaksLeft} left)`);
  }

  toggleMute() {
    this.audio.ensureStarted();
    const muted = this.audio.toggleMute();
    this.showToast(muted ? 'Sound off.' : 'Sound on.');
  }

  togglePause() {
    if (this.state === 'playing') this.state = 'paused';
    else if (this.state === 'paused') this.state = 'playing';
  }

  confirm() {
    this.audio.ensureStarted();
    if (this.state === 'title') this.startRun(this.levelIndex);
    else if (this.state === 'level-complete') this.nextLevel();
    else if (this.state === 'game-over') this.loadLevel(this.levelIndex, true);
    else if (this.state === 'victory') this.startRun(0);
    else if (this.state === 'paused') this.state = 'playing';
  }

  startRun(levelIndex) {
    this.totalScore = 0;
    this.loadLevel(levelIndex, true);
    this.showToast(`${this.level.name} — find the EXIT portal!`);
  }

  nextLevel() {
    if (this.levelIndex >= LEVELS.length - 1) { this.state = 'victory'; return; }
    this.loadLevel(this.levelIndex + 1, true);
    this.showToast(`${this.level.name} — ${this.level.lesson}`);
  }

  // ---- events -----------------------------------------------------------
  onEnterCell(cx, cy) {
    this.score += 2;
    this.trail.push({ x: cx, y: cy });
    if (this.trail.length > 400) this.trail.splice(0, this.trail.length - 400);
    for (const star of this.stars) {
      if (!star.taken && star.x === cx && star.y === cy) {
        star.taken = true;
        this.starsCollected++;
        this.score += 150;
        this.burst(cx + 0.5, cy + 0.5, '#ffd34d', 18);
        this.audio.collectStar(this.starsCollected);
        this.showToast(`Star collected! ${this.starsCollected}/${this.stars.length} · +150`);
      }
    }
    for (const key of this.keys) {
      if (!key.taken && key.x === cx && key.y === cy) {
        key.taken = true;
        this.keysHeld++;
        this.score += 200;
        this.burst(cx + 0.5, cy + 0.5, '#ffe27a', 22);
        this.audio.collectKey();
        this.showToast('Key found! Now open the locked door.');
        this.refreshObjective();
      }
    }
    for (const trap of this.traps) {
      if (!trap.sprung && trap.x === cx && trap.y === cy) {
        trap.sprung = true;
        this.slowFor = 1.4;
        this.audio.trapSprung();
        this.hurt(TRAP_PENALTY_SECONDS, `Spike rune! −1 heart, +${TRAP_PENALTY_SECONDS}s, slowed.`);
      }
    }
    if (cx === this.exit.x && cy === this.exit.y) this.completeLevel();
  }

  hurt(penaltySeconds, message) {
    if (this.player.invulnerableFor > 0 && penaltySeconds === HURT_PENALTY_SECONDS) return;
    this.player.hearts--;
    this.player.hurtFlash = 1;
    this.player.invulnerableFor = 1.6;
    this.elapsed += penaltySeconds;
    this.burst(this.player.x, this.player.y, '#ff5d7a', 20);
    this.audio.hurt();
    if (this.player.hearts <= 0) {
      this.state = 'game-over';
      this.audio.gameOver();
      this.announce('Game over. The lantern went out.');
    } else {
      this.showToast(message);
    }
  }

  onSentryCatch() {
    this.hurt(HURT_PENALTY_SECONDS, `Sentry caught you! −1 heart, +${HURT_PENALTY_SECONDS} seconds.`);
    // Knock the keeper back toward the entrance side of the corridor.
    this.player.path = [];
  }

  completeLevel() {
    const timeBonus = Math.max(0, Math.round((this.level.par - this.elapsed) * 10));
    const heartBonus = this.player.hearts * 100;
    this.score += 500 + timeBonus + heartBonus;
    this.totalScore += this.score;
    this.lastRating = 1
      + (this.elapsed <= this.level.par ? 1 : 0)
      + (this.starsCollected >= this.stars.length ? 1 : 0);
    this.state = 'level-complete';
    this.burst(this.exit.x + 0.5, this.exit.y + 0.5, '#4dffc3', 46, 3.6);
    this.audio.winLevel();
    this.announce(`${this.level.name} escaped in ${Math.floor(this.elapsed)} seconds and ${this.steps} steps.`);
  }

  // Doors open by walking into them with a key; without one they rattle.
  checkDoorContact() {
    this.doorHintCooldown = Math.max(0, this.doorHintCooldown - 1 / 60);
    for (const door of this.doors) {
      if (door.open) continue;
      const dist = Math.hypot(this.player.x - (door.x + 0.5), this.player.y - (door.y + 0.5));
      if (dist > 1.05) continue;
      this.explored.add(cellKey(door.x, door.y));
      if (this.keysHeld > 0) {
        door.open = true;
        this.keysHeld--;
        this.score += 250;
        this.burst(door.x + 0.5, door.y + 0.5, '#e0a458', 26);
        this.audio.openDoor();
        this.showToast('Door unlocked! The way to the EXIT opens.');
        this.refreshObjective();
      } else if (this.doorHintCooldown <= 0) {
        this.doorHintCooldown = 2.4;
        this.audio.lockedDoor();
        this.showToast('Locked. Somewhere in a dead end, a key is waiting…');
      }
    }
  }

  // ---- pointer ----------------------------------------------------------
  handlePointer(x, y) {
    this.audio.ensureStarted();
    const hit = (b) => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height;
    for (const button of this.screenButtons) {
      if (!hit(button)) continue;
      this.audio.click();
      const id = button.id;
      if (id === 'start') this.startRun(this.levelIndex);
      else if (id.startsWith('level-')) this.startRun(Number(id.slice(6)));
      else if (id === 'next' || id === 'finish') this.nextLevel();
      else if (id === 'replay' || id === 'retry') this.loadLevel(this.levelIndex, true);
      else if (id === 'resume') this.state = 'playing';
      else if (id === 'again') this.startRun(0);
      else if (id === 'title') { this.loadLevel(this.levelIndex); this.state = 'title'; }
      return;
    }
    if (hit(BUTTONS.pause)) { this.togglePause(); return; }
    if (hit(BUTTONS.mute)) { this.toggleMute(); return; }
    if (this.state !== 'playing') return;
    if (hit(BUTTONS.flare)) { this.useFlare(); return; }
    if (hit(BUTTONS.breakWall)) { this.breakWallAhead(); return; }
    // Click a corridor to walk there along the shortest known route.
    const geo = boardGeometry(this);
    const cx = Math.floor((x - geo.ox) / geo.cell);
    const cy = Math.floor((y - geo.oy) / geo.cell);
    if (cx >= 0 && cy >= 0 && cx < this.maze.cols && cy < this.maze.rows) {
      if (!planPathTo(this, { x: cx, y: cy })) {
        const door = this.doorByCell.get(cellKey(cx, cy));
        this.showToast(door && !door.open
          ? 'That door is locked — find its key first.'
          : 'No route there yet — explore closer first.');
      }
    }
  }

  // ---- loop -------------------------------------------------------------
  update(dt) {
    this.time += dt;
    this.toastFor = Math.max(0, this.toastFor - dt);
    this.flareGlow = Math.max(0, this.flareGlow - dt * 0.55);
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 2.4 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.state !== 'playing') return;
    this.elapsed += dt;
    updatePlayer(this, dt, this.input.moveVector(), (cx, cy) => this.onEnterCell(cx, cy));
    this.revealAround(this.player.x, this.player.y, this.level.lantern);
    this.checkDoorContact();
    if (this.state === 'playing') updateSentries(this, dt, () => this.onSentryCatch());
  }

  draw() {
    const scaleX = canvas.width / VIEW.width;
    const scaleY = canvas.height / VIEW.height;
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    bg.addColorStop(0, '#11173e');
    bg.addColorStop(1, '#080c26');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Faint stars in the night sky behind the panels.
    ctx.fillStyle = 'rgba(220,228,255,0.5)';
    for (let i = 0; i < 70; i++) {
      const sx = (i * 173) % VIEW.width, sy = (i * 97) % 96;
      ctx.fillRect(sx, sy, 2, 2);
    }
    this.screenButtons = [];
    drawTopHud(ctx, this);
    drawMazeBoard(ctx, this);
    drawMinimap(ctx, this, { x: PANEL.x, y: PANEL.y, width: PANEL.width, height: 348 });
    drawSidePanel(ctx, this);
    drawToast(ctx, this);
    if (this.state === 'title') drawTitleScreen(ctx, this);
    else if (this.state === 'paused') drawPause(ctx, this);
    else if (this.state === 'level-complete') drawLevelComplete(ctx, this);
    else if (this.state === 'game-over') drawGameOver(ctx, this);
    else if (this.state === 'victory') drawVictory(ctx, this);
  }
}

const game = new LanternLabyrinth();
let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  game.update(dt);
  game.draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
