// The filling map: every cell the lantern has ever lit stays drawn here,
// so the minimap grows corridor by corridor as the run goes on. The exit
// portal, keys and doors appear once explored; the keeper is the gold dot.
import { PALETTE } from './config.js';
import { cellAt, cellKey } from './maze-generator.js';

export function drawMinimap(ctx, game, box) {
  const { maze } = game;
  const pad = 12;
  const scale = Math.min((box.width - pad * 2) / maze.cols, (box.height - 44) / maze.rows);
  const w = maze.cols * scale, h = maze.rows * scale;
  const ox = box.x + (box.width - w) / 2;
  const oy = box.y + 34 + (box.height - 44 - h) / 2;

  ctx.save();
  ctx.fillStyle = '#0d1233';
  roundRect(ctx, box.x, box.y, box.width, box.height, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('MAP — fills as you explore', box.x + 14, box.y + 19);
  const exploredPct = Math.round(100 * game.explored.size / (maze.cols * maze.rows));
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(`${exploredPct}%`, box.x + box.width - 14, box.y + 19);

  // Explored floor cells: bright against the near-black unexplored, so the
  // map visibly fills in corridor by corridor.
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const seen = game.explored.has(cellKey(x, y));
      ctx.fillStyle = seen ? '#4a5cb4' : '#10163a';
      ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
    }
  }
  // Walls of explored cells, so corridors read as a real map.
  ctx.strokeStyle = '#c4b0ff';
  ctx.lineWidth = Math.max(1.4, scale * 0.16);
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!game.explored.has(cellKey(x, y))) continue;
      const cell = cellAt(maze, x, y);
      const px = ox + x * scale, py = oy + y * scale;
      if (cell.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + scale, py); }
      if (cell.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + scale); }
      if (cell.walls.s) { ctx.moveTo(px, py + scale); ctx.lineTo(px + scale, py + scale); }
      if (cell.walls.e) { ctx.moveTo(px + scale, py); ctx.lineTo(px + scale, py + scale); }
    }
  }
  ctx.stroke();

  const dot = (cx, cy, r, colour) => {
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * scale, oy + (cy + 0.5) * scale, r, 0, Math.PI * 2);
    ctx.fillStyle = colour; ctx.fill();
  };
  for (const star of game.stars) {
    if (!star.taken && game.explored.has(cellKey(star.x, star.y))) dot(star.x, star.y, scale * 0.20, PALETTE.gold);
  }
  for (const key of game.keys) {
    if (!key.taken && game.explored.has(cellKey(key.x, key.y))) dot(key.x, key.y, scale * 0.30, '#ffe27a');
  }
  for (const door of game.doors) {
    if (!door.open && game.explored.has(cellKey(door.x, door.y))) {
      ctx.fillStyle = '#c98a3d';
      ctx.fillRect(ox + door.x * scale + 1, oy + door.y * scale + 1, scale - 2, scale - 2);
    }
  }
  if (game.explored.has(cellKey(game.exit.x, game.exit.y))) {
    const pulse = 0.34 + 0.10 * Math.sin(game.time * 4);
    dot(game.exit.x, game.exit.y, scale * (pulse + 0.22), 'rgba(77,255,195,0.35)');
    dot(game.exit.x, game.exit.y, scale * pulse, PALETTE.mint);
    ctx.fillStyle = '#06281c';
    ctx.font = `900 ${Math.max(9, scale * 0.55)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', ox + (game.exit.x + 0.5) * scale, oy + (game.exit.y + 0.5) * scale + 0.5);
  }
  // Sentry wardens the lantern has revealed, as rose dots.
  for (const sentry of game.sentries) {
    if (!game.explored.has(cellKey(Math.floor(sentry.x), Math.floor(sentry.y)))) continue;
    ctx.beginPath();
    ctx.arc(ox + sentry.x * scale, oy + sentry.y * scale, Math.max(3.5, scale * 0.30), 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.rose; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  // Keeper: gold dot with a white core and a pulsing ring.
  const px = ox + game.player.x * scale, py = oy + game.player.y * scale;
  const ringPulse = 1 + 0.18 * Math.sin(game.time * 4.2);
  ctx.beginPath(); ctx.arc(px, py, Math.max(7, scale * 0.62) * ringPulse, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,211,77,0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(px, py, Math.max(5, scale * 0.40), 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.gold; ctx.fill();
  ctx.beginPath(); ctx.arc(px, py, Math.max(2.4, scale * 0.19), 0, Math.PI * 2);
  ctx.fillStyle = '#fff7dd'; ctx.fill();
  drawMapLegend(ctx, box);
  ctx.restore();
}

// One-line legend so every marker on the filling map explains itself.
function drawMapLegend(ctx, box) {
  const y = box.y + box.height - 17;
  const items = [
    [PALETTE.gold, 'you'],
    [PALETTE.mint, 'EXIT'],
    ['#ffe27a', 'key'],
    ['#c98a3d', 'door'],
    [PALETTE.rose, 'sentry'],
  ];
  ctx.font = '700 12.5px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  let x = box.x + 16;
  for (const [colour, label] of items) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(x + 5, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.dim;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 14, y + 0.5);
    x += 14 + ctx.measureText(label).width + 10;
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
