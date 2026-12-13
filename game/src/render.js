// Drawing the labyrinth itself: stone floors that brighten inside the
// lantern's radius and stay remembered once explored, violet brick walls,
// the glowing exit portal, keys, doors, stars, spike runes, sentry wardens
// and the keeper with her lantern. Pure canvas, no image assets.
import { BOARD, PALETTE, clamp } from './config.js';
import { cellAt, cellKey } from './maze-generator.js';
import { cellHash } from './random.js';
import { roundRect } from './minimap.js';

export function boardGeometry(game) {
  const { maze } = game;
  const cell = Math.min(BOARD.width / maze.cols, BOARD.height / maze.rows);
  return {
    cell,
    ox: BOARD.x + (BOARD.width - cell * maze.cols) / 2,
    oy: BOARD.y + (BOARD.height - cell * maze.rows) / 2,
    width: cell * maze.cols,
    height: cell * maze.rows,
  };
}

function lightAt(game, cx, cy) {
  const d = Math.hypot(cx + 0.5 - game.player.x, cy + 0.5 - game.player.y);
  const lantern = game.level.lantern + (game.flareGlow > 0 ? 4.5 * game.flareGlow : 0);
  return clamp(1 - d / (lantern + 0.6), 0, 1);
}

function mixColour(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const mixed = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

export function drawMazeBoard(ctx, game) {
  const geo = boardGeometry(game);
  const { maze } = game;
  ctx.save();
  // Board backdrop and frame, hugging the maze itself so no dead strips
  // of empty panel surround it whatever the level's aspect ratio.
  ctx.fillStyle = '#0d1233';
  roundRect(ctx, geo.ox - 10, geo.oy - 10, geo.width + 20, geo.height + 20, 16);
  ctx.fill();
  ctx.strokeStyle = '#46539e'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(141,107,255,0.35)'; ctx.lineWidth = 6;
  roundRect(ctx, geo.ox - 13, geo.oy - 13, geo.width + 26, geo.height + 26, 19);
  ctx.stroke();

  // Floors: lit near the lantern, remembered where explored, dark beyond.
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const seen = game.explored.has(cellKey(x, y));
      const light = lightAt(game, x, y);
      const checker = (x + y) % 2 === 0;
      let colour;
      if (!seen) colour = checker ? '#141b45' : '#11173c';
      else {
        // Explored floor is markedly brighter than the dark beyond, so the
        // filled-in map reads at a glance even shrunk to a thumbnail.
        const base = checker ? '#33418a' : '#2b377c';
        colour = mixColour(base, checker ? '#6d80d8' : '#5d70c8', Math.pow(light, 1.4));
      }
      ctx.fillStyle = colour;
      ctx.fillRect(geo.ox + x * geo.cell, geo.oy + y * geo.cell, geo.cell + 0.5, geo.cell + 0.5);
      // Sparse floor detail: pebbles and faint runes in explored cells.
      if (seen && cellHash(x, y, 3) > 0.72) {
        ctx.fillStyle = 'rgba(190,205,255,0.20)';
        const px = geo.ox + (x + 0.2 + cellHash(x, y, 4) * 0.6) * geo.cell;
        const py = geo.oy + (y + 0.2 + cellHash(x, y, 5) * 0.6) * geo.cell;
        ctx.beginPath(); ctx.arc(px, py, Math.max(1.2, geo.cell * 0.045), 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  drawTraps(ctx, game, geo);
  drawStarsAndKeys(ctx, game, geo);
  drawDoors(ctx, game, geo);
  drawWalls(ctx, game, geo);
  drawStartAndExit(ctx, game, geo);
  drawBreadcrumbTrail(ctx, game, geo);
  drawPathHint(ctx, game, geo);
  for (const sentry of game.sentries) drawSentry(ctx, game, geo, sentry);
  drawKeeper(ctx, game, geo);
  drawParticles(ctx, game, geo);
  drawLanternGlow(ctx, game, geo);
  ctx.restore();
  return geo;
}

function drawWalls(ctx, game, geo) {
  const { maze } = game;
  const thick = Math.max(4, geo.cell * 0.26);
  ctx.lineCap = 'round';
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const seen = game.explored.has(cellKey(x, y));
      const light = lightAt(game, x, y);
      const cell = cellAt(maze, x, y);
      const px = geo.ox + x * geo.cell, py = geo.oy + y * geo.cell;
      const segments = [];
      if (cell.walls.n) segments.push([px, py, px + geo.cell, py]);
      if (cell.walls.w) segments.push([px, py, px, py + geo.cell]);
      if (y === maze.rows - 1 && cell.walls.s) segments.push([px, py + geo.cell, px + geo.cell, py + geo.cell]);
      if (x === maze.cols - 1 && cell.walls.e) segments.push([px + geo.cell, py, px + geo.cell, py + geo.cell]);
      for (const [x1, y1, x2, y2] of segments) {
        ctx.strokeStyle = seen
          ? mixColour(PALETTE.wallSeen, '#b79cff', Math.pow(light, 1.3))
          : '#2e3775';
        ctx.lineWidth = thick;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        // Bright top edge so walls read instantly against the floor.
        ctx.strokeStyle = seen ? `rgba(226,214,255,${0.25 + light * 0.55})` : 'rgba(120,130,200,0.18)';
        ctx.lineWidth = Math.max(1.2, thick * 0.34);
        ctx.beginPath(); ctx.moveTo(x1, y1 - thick * 0.22); ctx.lineTo(x2, y2 - thick * 0.22); ctx.stroke();
      }
      // Crystals sprouting at some explored wall corners.
      if (seen && cellHash(x, y, 9) > 0.86) {
        const cxp = px + geo.cell * (0.15 + cellHash(x, y, 10) * 0.7);
        const cyp = py + geo.cell * 0.16;
        ctx.fillStyle = `rgba(83,224,255,${0.35 + light * 0.6})`;
        ctx.beginPath();
        ctx.moveTo(cxp, cyp - geo.cell * 0.16);
        ctx.lineTo(cxp + geo.cell * 0.07, cyp + geo.cell * 0.08);
        ctx.lineTo(cxp - geo.cell * 0.07, cyp + geo.cell * 0.08);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

function drawStartAndExit(ctx, game, geo) {
  // Entrance rune.
  const sx = geo.ox + (game.start.x + 0.5) * geo.cell;
  const sy = geo.oy + (game.start.y + 0.5) * geo.cell;
  ctx.save();
  ctx.strokeStyle = 'rgba(167,180,232,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx, sy, geo.cell * 0.34, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `800 ${Math.max(9, geo.cell * 0.30)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('IN', sx, sy);
  ctx.restore();

  // Exit portal: always worth finding — a swirling mint gate with a label,
  // visible in full once explored, a faint beacon shimmer before that.
  const ex = geo.ox + (game.exit.x + 0.5) * geo.cell;
  const ey = geo.oy + (game.exit.y + 0.5) * geo.cell;
  const explored = game.explored.has(cellKey(game.exit.x, game.exit.y));
  const pulse = 1 + 0.10 * Math.sin(game.time * 3.6);
  ctx.save();
  // A beacon beam rises from the portal: the way out is findable from
  // anywhere on the board, explored or not.
  const beam = ctx.createLinearGradient(ex, ey - geo.cell * 2.6, ex, ey);
  beam.addColorStop(0, 'rgba(77,255,195,0)');
  beam.addColorStop(1, explored ? 'rgba(77,255,195,0.42)' : 'rgba(77,255,195,0.20)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(ex - geo.cell * 0.30, ey);
  ctx.lineTo(ex - geo.cell * 0.07, ey - geo.cell * 2.6);
  ctx.lineTo(ex + geo.cell * 0.07, ey - geo.cell * 2.6);
  ctx.lineTo(ex + geo.cell * 0.30, ey);
  ctx.closePath(); ctx.fill();
  const halo = ctx.createRadialGradient(ex, ey, 2, ex, ey, geo.cell * 1.5 * pulse);
  halo.addColorStop(0, explored ? 'rgba(77,255,195,0.75)' : 'rgba(77,255,195,0.28)');
  halo.addColorStop(1, 'rgba(77,255,195,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(ex, ey, geo.cell * 1.5 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.translate(ex, ey);
  ctx.rotate(game.time * 0.9);
  ctx.strokeStyle = explored ? PALETTE.mint : 'rgba(77,255,195,0.55)';
  ctx.lineWidth = Math.max(2.4, geo.cell * 0.09);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, geo.cell * 0.36 * pulse, i * 2.1, i * 2.1 + 1.35);
    ctx.stroke();
  }
  ctx.rotate(-game.time * 0.9);
  ctx.fillStyle = explored ? '#d8fff1' : 'rgba(216,255,241,0.6)';
  ctx.beginPath(); ctx.arc(0, 0, geo.cell * 0.17 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(4,40,30,0.92)';
  const labelW = Math.max(52, geo.cell * 1.35), labelH = Math.max(19, geo.cell * 0.50);
  roundRect(ctx, -labelW / 2, geo.cell * 0.50, labelW, labelH, labelH / 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.mint; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#c8ffec';
  ctx.font = `900 ${Math.max(13, geo.cell * 0.38)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 0, geo.cell * 0.50 + labelH / 2 + 0.5);
  ctx.restore();
}

function drawTraps(ctx, game, geo) {
  for (const trap of game.traps) {
    if (!game.explored.has(cellKey(trap.x, trap.y))) continue;
    const px = geo.ox + (trap.x + 0.5) * geo.cell;
    const py = geo.oy + (trap.y + 0.5) * geo.cell;
    const r = geo.cell * 0.34;
    ctx.save();
    ctx.fillStyle = trap.sprung ? 'rgba(255,93,122,0.16)' : 'rgba(255,93,122,0.30)';
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = trap.sprung ? '#8a4a5c' : PALETTE.rose;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const bx = px + Math.cos(a) * r * 0.62, by = py + Math.sin(a) * r * 0.62;
      ctx.beginPath();
      ctx.moveTo(bx, by - geo.cell * 0.17);
      ctx.lineTo(bx + geo.cell * 0.08, by + geo.cell * 0.10);
      ctx.lineTo(bx - geo.cell * 0.08, by + geo.cell * 0.10);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

export function drawStarShape(ctx, x, y, r, colour) {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.46;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawStarsAndKeys(ctx, game, geo) {
  for (const star of game.stars) {
    if (star.taken || !game.explored.has(cellKey(star.x, star.y))) continue;
    const px = geo.ox + (star.x + 0.5) * geo.cell;
    const py = geo.oy + (star.y + 0.5) * geo.cell + Math.sin(game.time * 2.6 + star.x) * geo.cell * 0.05;
    const glow = ctx.createRadialGradient(px, py, 1, px, py, geo.cell * 0.55);
    glow.addColorStop(0, 'rgba(255,211,77,0.55)'); glow.addColorStop(1, 'rgba(255,211,77,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(px, py, geo.cell * 0.55, 0, Math.PI * 2); ctx.fill();
    drawStarShape(ctx, px, py, geo.cell * 0.30, PALETTE.gold);
    drawStarShape(ctx, px, py, geo.cell * 0.18, '#fff3c4');
  }
  for (const key of game.keys) {
    if (key.taken || !game.explored.has(cellKey(key.x, key.y))) continue;
    const px = geo.ox + (key.x + 0.5) * geo.cell;
    const py = geo.oy + (key.y + 0.5) * geo.cell + Math.sin(game.time * 2.2 + key.y * 2) * geo.cell * 0.05;
    const glow = ctx.createRadialGradient(px, py, 1, px, py, geo.cell * 0.62);
    glow.addColorStop(0, 'rgba(255,226,122,0.65)'); glow.addColorStop(1, 'rgba(255,226,122,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(px, py, geo.cell * 0.62, 0, Math.PI * 2); ctx.fill();
    drawKeyShape(ctx, px, py, geo.cell * 0.34, '#ffe27a');
  }
}

export function drawKeyShape(ctx, x, y, r, colour) {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2.4, r * 0.30);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x - r * 0.45, y, r * 0.52, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + r * 0.02, y);
  ctx.lineTo(x + r * 1.05, y);
  ctx.moveTo(x + r * 0.72, y);
  ctx.lineTo(x + r * 0.72, y + r * 0.48);
  ctx.moveTo(x + r * 1.05, y);
  ctx.lineTo(x + r * 1.05, y + r * 0.62);
  ctx.stroke();
  ctx.restore();
}

function drawDoors(ctx, game, geo) {
  for (const door of game.doors) {
    const px = geo.ox + door.x * geo.cell, py = geo.oy + door.y * geo.cell;
    const seen = game.explored.has(cellKey(door.x, door.y));
    ctx.save();
    if (door.open) {
      ctx.fillStyle = 'rgba(201,138,61,0.35)';
      ctx.fillRect(px + 2, py + geo.cell * 0.78, geo.cell - 4, geo.cell * 0.18);
    } else {
      const grad = ctx.createLinearGradient(px, py, px, py + geo.cell);
      grad.addColorStop(0, seen ? '#e0a458' : '#5c4a33');
      grad.addColorStop(1, seen ? '#9c6224' : '#40331f');
      ctx.fillStyle = grad;
      roundRect(ctx, px + geo.cell * 0.06, py + geo.cell * 0.04, geo.cell * 0.88, geo.cell * 0.92, geo.cell * 0.10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,36,8,0.85)';
      ctx.lineWidth = Math.max(1.6, geo.cell * 0.05);
      for (const fx of [0.30, 0.52, 0.74]) {
        ctx.beginPath();
        ctx.moveTo(px + geo.cell * fx, py + geo.cell * 0.08);
        ctx.lineTo(px + geo.cell * fx, py + geo.cell * 0.92);
        ctx.stroke();
      }
      // Padlock.
      const lx = px + geo.cell / 2, ly = py + geo.cell / 2;
      ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = Math.max(2, geo.cell * 0.07);
      ctx.beginPath(); ctx.arc(lx, ly - geo.cell * 0.10, geo.cell * 0.13, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#ffd34d';
      roundRect(ctx, lx - geo.cell * 0.17, ly - geo.cell * 0.10, geo.cell * 0.34, geo.cell * 0.30, geo.cell * 0.06);
      ctx.fill();
      ctx.fillStyle = '#6b4a00';
      ctx.beginPath(); ctx.arc(lx, ly + geo.cell * 0.04, geo.cell * 0.055, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

// The keeper's own footprints: a fading dotted trail through every cell
// she has walked, so backtracking — and a wrong turn — is visible.
function drawBreadcrumbTrail(ctx, game, geo) {
  const trail = game.trail || [];
  if (trail.length < 2) return;
  ctx.save();
  const from = Math.max(0, trail.length - 90);
  for (let i = from; i < trail.length; i++) {
    const age = (i - from) / Math.max(1, trail.length - from);
    const px = geo.ox + (trail[i].x + 0.5) * geo.cell;
    const py = geo.oy + (trail[i].y + 0.5) * geo.cell;
    ctx.fillStyle = `rgba(255,226,160,${0.10 + age * 0.42})`;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.6, geo.cell * (0.05 + age * 0.06)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPathHint(ctx, game, geo) {
  const path = game.player.path;
  if (!path.length) return;
  ctx.save();
  for (let i = 0; i < path.length; i += 1) {
    const px = geo.ox + (path[i].x + 0.5) * geo.cell;
    const py = geo.oy + (path[i].y + 0.5) * geo.cell;
    const pulse = 1 + 0.25 * Math.sin(game.time * 6 - i * 0.7);
    ctx.fillStyle = 'rgba(255,211,77,0.28)';
    ctx.beginPath(); ctx.arc(px, py, Math.max(3.5, geo.cell * 0.17) * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,230,160,0.95)';
    ctx.beginPath(); ctx.arc(px, py, Math.max(2.2, geo.cell * 0.10) * pulse, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

const SENTRY_COLOURS = ['#ff5d7a', '#ff8a5d', '#e05dff'];

// A hunting sentry projects a translucent cone of sight toward the keeper.
function drawSentryVisionCone(ctx, game, geo, sentry, px, py, colour) {
  const angle = Math.atan2(game.player.y - sentry.y, game.player.x - sentry.x);
  const reach = geo.cell * 3.4;
  const cone = ctx.createRadialGradient(px, py, geo.cell * 0.3, px, py, reach);
  cone.addColorStop(0, colour + '55');
  cone.addColorStop(1, colour + '00');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.arc(px, py, reach, angle - 0.42, angle + 0.42);
  ctx.closePath(); ctx.fill();
}

// The sentry warden: a pointed hood and tattered cloak around a dark face
// void with one great glowing eye that tracks the keeper.
function drawHoodedWarden(ctx, game, geo, sentry, px, py, r, colour) {
  const sway = Math.sin(sentry.bobPhase * 1.6) * r * 0.10;
  // Tattered cloak: pointed hood peak, flared shoulders, jagged hem.
  const cloak = ctx.createLinearGradient(px, py - r * 1.5, px, py + r * 1.2);
  cloak.addColorStop(0, colour);
  cloak.addColorStop(1, '#3a1030');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(px + sway, py - r * 1.55);
  ctx.quadraticCurveTo(px + r * 0.95, py - r * 0.75, px + r * 1.02, py + r * 0.35);
  for (let i = 0; i <= 4; i++) {
    const fx = px + r * 1.02 - (i / 4) * r * 2.04;
    const fy = py + r * (i % 2 === 0 ? 1.18 : 0.78) + Math.sin(sentry.bobPhase * 2 + i * 1.9) * r * 0.10;
    ctx.lineTo(fx, fy);
  }
  ctx.quadraticCurveTo(px - r * 0.95, py - r * 0.75, px + sway, py - r * 1.55);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,4,24,0.55)';
  ctx.lineWidth = Math.max(1.4, r * 0.10);
  ctx.stroke();
  // Hood opening: a dark void.
  ctx.fillStyle = '#160818';
  ctx.beginPath();
  ctx.ellipse(px + sway * 0.5, py - r * 0.42, r * 0.58, r * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();
  // One great eye, pupil tracking the keeper; it flares while chasing.
  const lookX = clamp((game.player.x - sentry.x) * 0.10, -0.16, 0.16) * geo.cell;
  const lookY = clamp((game.player.y - sentry.y) * 0.08, -0.12, 0.12) * geo.cell;
  const eyeR = r * (sentry.chasing ? 0.40 : 0.32);
  const eyeGlow = ctx.createRadialGradient(px + lookX, py - r * 0.42 + lookY, 1, px + lookX, py - r * 0.42 + lookY, eyeR * 2.2);
  eyeGlow.addColorStop(0, 'rgba(255,240,200,0.9)');
  eyeGlow.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = eyeGlow;
  ctx.beginPath(); ctx.arc(px + lookX, py - r * 0.42 + lookY, eyeR * 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = sentry.chasing ? '#fff3c4' : '#ffe9b0';
  ctx.beginPath(); ctx.arc(px + lookX, py - r * 0.42 + lookY, eyeR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a0a18';
  ctx.beginPath(); ctx.arc(px + lookX * 1.5, py - r * 0.42 + lookY * 1.5, eyeR * 0.42, 0, Math.PI * 2); ctx.fill();
  if (sentry.chasing) {
    // Angry brow slash over the eye.
    ctx.strokeStyle = '#2a0a18'; ctx.lineWidth = Math.max(2.2, r * 0.16); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px - r * 0.52, py - r * 1.02);
    ctx.lineTo(px + r * 0.52, py - r * 0.78);
    ctx.stroke();
  }
  // Clasp: a small dark gem at the throat.
  ctx.fillStyle = '#160818';
  ctx.beginPath(); ctx.arc(px, py + r * 0.38, r * 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(px, py + r * 0.38, r * 0.09, 0, Math.PI * 2); ctx.fill();
}

function drawSentry(ctx, game, geo, sentry) {
  const seen = game.explored.has(cellKey(Math.floor(sentry.x), Math.floor(sentry.y)));
  if (!seen && Math.hypot(sentry.x - game.player.x, sentry.y - game.player.y) > game.level.lantern + 1) return;
  const px = geo.ox + sentry.x * geo.cell;
  const py = geo.oy + sentry.y * geo.cell + Math.sin(sentry.bobPhase) * geo.cell * 0.06;
  const r = geo.cell * 0.34;
  const colour = SENTRY_COLOURS[sentry.hue];
  ctx.save();
  const glow = ctx.createRadialGradient(px, py, 1, px, py, r * 2.1);
  glow.addColorStop(0, colour + 'aa'); glow.addColorStop(1, colour + '00');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, r * 2.1, 0, Math.PI * 2); ctx.fill();
  // Vision cone while hunting: break line of sight and it fades.
  if (sentry.chasing) drawSentryVisionCone(ctx, game, geo, sentry, px, py, colour);
  drawHoodedWarden(ctx, game, geo, sentry, px, py, r, colour);
  if (sentry.chasing) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(13, geo.cell * 0.5)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', px, py - r * 1.75);
  }
  ctx.restore();
}

// A pulsing gold ring at the keeper's feet and a bobbing chevron overhead:
// the player is findable in a single glance, even in a shrunk screenshot.
function drawKeeperMarker(ctx, game, geo, px, py, r) {
  const pulse = 1 + 0.14 * Math.sin(game.time * 4.2);
  ctx.strokeStyle = 'rgba(255,211,77,0.30)';
  ctx.lineWidth = Math.max(3, geo.cell * 0.10);
  ctx.beginPath();
  ctx.ellipse(px, py + r * 0.92, r * 1.35 * pulse, r * 0.48 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,160,0.95)';
  ctx.lineWidth = Math.max(2, geo.cell * 0.055);
  ctx.beginPath();
  ctx.ellipse(px, py + r * 0.92, r * 1.18 * pulse, r * 0.42 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  const cy = py - r * 1.95 + Math.sin(game.time * 4.2) * r * 0.16;
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(px - r * 0.42, cy - r * 0.34);
  ctx.lineTo(px + r * 0.42, cy - r * 0.34);
  ctx.lineTo(px, cy + r * 0.30);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,58,0,0.8)';
  ctx.lineWidth = Math.max(1.2, r * 0.08);
  ctx.stroke();
}

function drawKeeper(ctx, game, geo) {
  const player = game.player;
  const px = geo.ox + player.x * geo.cell;
  const py = geo.oy + player.y * geo.cell;
  const r = geo.cell * 0.44;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * geo.cell * 0.07 : Math.sin(game.time * 2) * geo.cell * 0.02;
  const blink = player.invulnerableFor > 0 && Math.floor(game.time * 12) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  drawKeeperMarker(ctx, game, geo, px, py, r);
  // Shadow.
  ctx.fillStyle = 'rgba(4,6,24,0.45)';
  ctx.beginPath(); ctx.ellipse(px, py + r * 0.95, r * 0.85, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(px, py - r, px, py + r);
  cloak.addColorStop(0, player.hurtFlash > 0.3 ? '#ff8fa5' : '#2fd4c4');
  cloak.addColorStop(1, player.hurtFlash > 0.3 ? '#d64560' : '#128a94');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.arc(px, py - bob - r * 0.25, r * 0.92, Math.PI, 0);
  ctx.lineTo(px + r * 0.98, py + r * 0.95 - bob);
  ctx.quadraticCurveTo(px, py + r * 0.68 - bob, px - r * 0.98, py + r * 0.95 - bob);
  ctx.closePath(); ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#0b5f6b';
  ctx.beginPath(); ctx.arc(px, py - bob - r * 0.42, r * 0.66, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe3c2';
  ctx.beginPath(); ctx.arc(px, py - bob - r * 0.34, r * 0.50, 0, Math.PI * 2); ctx.fill();
  const look = { east: [0.16, 0], west: [-0.16, 0], north: [0, -0.10], south: [0, 0.08] }[player.facing];
  ctx.fillStyle = '#33200f';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(px + side * r * 0.20 + look[0] * r, py - bob - r * 0.38 + look[1] * r, r * 0.085, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#b06a35'; ctx.lineWidth = Math.max(1.4, r * 0.09); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(px + look[0] * r, py - bob - r * 0.24, r * 0.18, 0.25, Math.PI - 0.25); ctx.stroke();
  // Lantern held out toward the facing side.
  const lx = px + (player.facing === 'west' ? -r * 1.25 : r * 1.25);
  const ly = py - bob + r * 0.18 + Math.sin(game.time * 3.1) * r * 0.08;
  ctx.strokeStyle = '#5c3a10'; ctx.lineWidth = Math.max(2, r * 0.14);
  ctx.beginPath(); ctx.moveTo(px + (player.facing === 'west' ? -r * 0.7 : r * 0.7), py - bob); ctx.lineTo(lx, ly - r * 0.42); ctx.stroke();
  const lampGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, r * 2.4);
  lampGlow.addColorStop(0, 'rgba(255,214,110,0.85)'); lampGlow.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath(); ctx.arc(lx, ly, r * 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4a1f';
  roundRect(ctx, lx - r * 0.34, ly - r * 0.44, r * 0.68, r * 0.88, r * 0.16); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, lx - r * 0.22, ly - r * 0.30, r * 0.44, r * 0.60, r * 0.12); ctx.fill();
  ctx.fillStyle = '#fff8e0';
  ctx.beginPath(); ctx.arc(lx, ly, r * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, game, geo) {
  ctx.save();
  for (const p of game.particles) {
    const px = geo.ox + p.x * geo.cell, py = geo.oy + p.y * geo.cell;
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(px, py, Math.max(1.4, geo.cell * p.size), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawLanternGlow(ctx, game, geo) {
  const px = geo.ox + game.player.x * geo.cell;
  const py = geo.oy + game.player.y * geo.cell;
  const radius = (game.level.lantern + 0.8 + (game.flareGlow > 0 ? 4.5 * game.flareGlow : 0)) * geo.cell;
  const glow = ctx.createRadialGradient(px, py, geo.cell * 0.4, px, py, radius);
  glow.addColorStop(0, 'rgba(255,205,105,0.34)');
  glow.addColorStop(0.55, 'rgba(255,190,90,0.14)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
  if (game.flareGlow > 0) {
    ctx.fillStyle = `rgba(255,240,200,${0.16 * game.flareGlow})`;
    ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
  }
}
