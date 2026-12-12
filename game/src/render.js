// Drawing the labyrinth itself: stone floors that brighten inside the
// lantern's radius and stay remembered once explored, violet brick walls,
// the glowing exit portal, keys, doors, stars, spike runes, sentry wisps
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
  // Board backdrop and frame.
  ctx.fillStyle = '#0d1233';
  roundRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.width + 12, BOARD.height + 12, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();

  // Floors: lit near the lantern, remembered where explored, dark beyond.
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const seen = game.explored.has(cellKey(x, y));
      const light = lightAt(game, x, y);
      const checker = (x + y) % 2 === 0;
      let colour;
      if (!seen) colour = checker ? '#161d4a' : '#131a42';
      else {
        const base = checker ? PALETTE.floorSeen : '#232c57';
        colour = mixColour(base, checker ? '#5465b8' : '#4859a8', Math.pow(light, 1.4));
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
  const thick = Math.max(3.5, geo.cell * 0.22);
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
  ctx.fillStyle = 'rgba(4,40,30,0.88)';
  const labelW = geo.cell * 1.06, labelH = Math.max(15, geo.cell * 0.42);
  roundRect(ctx, -labelW / 2, geo.cell * 0.48, labelW, labelH, labelH / 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.mint; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#a9ffe0';
  ctx.font = `900 ${Math.max(10, geo.cell * 0.32)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', 0, geo.cell * 0.48 + labelH / 2 + 0.5);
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

function drawPathHint(ctx, game, geo) {
  const path = game.player.path;
  if (!path.length) return;
  ctx.save();
  ctx.fillStyle = 'rgba(255,211,77,0.75)';
  for (let i = 0; i < path.length; i += 1) {
    const px = geo.ox + (path[i].x + 0.5) * geo.cell;
    const py = geo.oy + (path[i].y + 0.5) * geo.cell;
    ctx.beginPath(); ctx.arc(px, py, Math.max(2, geo.cell * 0.09), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

const SENTRY_COLOURS = ['#ff5d7a', '#ff8a5d', '#e05dff'];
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
  // Wisp body with a wavy tail.
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(px, py - r * 0.15, r, Math.PI, 0);
  for (let i = 0; i <= 4; i++) {
    const fx = px + r - (i / 4) * r * 2;
    const fy = py + r * 0.85 + Math.sin(sentry.bobPhase * 2 + i * 1.7) * r * 0.22;
    ctx.lineTo(fx, fy);
  }
  ctx.closePath(); ctx.fill();
  // Eyes: angry when chasing, sleepy on patrol.
  const lookX = clamp((game.player.x - sentry.x) * 0.12, -0.14, 0.14) * geo.cell;
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(px + side * r * 0.38, py - r * 0.28, r * 0.30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a0a18';
    ctx.beginPath(); ctx.arc(px + side * r * 0.38 + lookX, py - r * 0.28, r * 0.15, 0, Math.PI * 2); ctx.fill();
    if (sentry.chasing) {
      ctx.strokeStyle = '#2a0a18'; ctx.lineWidth = Math.max(2, r * 0.14); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px + side * r * 0.62, py - r * 0.78);
      ctx.lineTo(px + side * r * 0.14, py - r * 0.52);
      ctx.stroke();
    }
  }
  if (sentry.chasing) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(13, geo.cell * 0.5)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', px, py - r * 1.75);
  }
  ctx.restore();
}

function drawKeeper(ctx, game, geo) {
  const player = game.player;
  const px = geo.ox + player.x * geo.cell;
  const py = geo.oy + player.y * geo.cell;
  const r = geo.cell * 0.38;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * geo.cell * 0.07 : Math.sin(game.time * 2) * geo.cell * 0.02;
  const blink = player.invulnerableFor > 0 && Math.floor(game.time * 12) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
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
  glow.addColorStop(0, 'rgba(255,205,105,0.20)');
  glow.addColorStop(0.65, 'rgba(255,190,90,0.07)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
  if (game.flareGlow > 0) {
    ctx.fillStyle = `rgba(255,240,200,${0.16 * game.flareGlow})`;
    ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
  }
}
