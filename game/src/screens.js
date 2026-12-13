// Full-screen states drawn over the maze: the title screen with level
// select, pause, level-complete, game-over and the final victory screen.
// Buttons are registered on game.screenButtons for click handling.
import { LEVELS } from './levels.js';
import { PALETTE, VIEW, formatClock } from './config.js';
import { drawStarShape, drawKeyShape } from './render.js';
import { drawHeart, wrapText } from './hud.js';
import { roundRect } from './minimap.js';

function dimBoard(ctx, alpha = 0.72) {
  ctx.save();
  ctx.fillStyle = `rgba(6,8,28,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#1b2352');
  grad.addColorStop(1, '#10163c');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = '#46539e'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
}

function bigButton(ctx, game, id, x, y, w, h, label, primary = false) {
  game.screenButtons.push({ id, x, y, width: w, height: h });
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (primary) { grad.addColorStop(0, '#ffd34d'); grad.addColorStop(1, '#f5a623'); }
  else { grad.addColorStop(0, '#2b3670'); grad.addColorStop(1, '#1a2250'); }
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 15); ctx.fill();
  ctx.strokeStyle = primary ? '#fff0b8' : PALETTE.panelEdge;
  ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = primary ? '#4a2f00' : PALETTE.ink;
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

export function drawTitleScreen(ctx, game) {
  dimBoard(ctx, 0.55);
  panel(ctx, 290, 66, 700, 668);
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // Lantern emblem.
  const ex = VIEW.width / 2, ey = 142;
  const glow = ctx.createRadialGradient(ex, ey, 4, ex, ey, 86);
  glow.addColorStop(0, 'rgba(255,214,110,0.9)'); glow.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(ex, ey, 86, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4a1f';
  roundRect(ctx, ex - 21, ey - 30, 42, 60, 10); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, ex - 14, ey - 20, 28, 40, 8); ctx.fill();
  ctx.fillStyle = '#fff8e0';
  ctx.beginPath(); ctx.arc(ex, ey, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(ex, ey - 34, 13, Math.PI, 0); ctx.stroke();

  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 58px Georgia, serif';
  ctx.fillText('Lantern Labyrinth', ex, 226);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'italic 700 20px Georgia, serif';
  ctx.fillText('Six mazes. One lantern. Every wrong turn costs you.', ex, 264);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 18.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const lines = [
    ['🗝', 'Find keys to open the locked doors barring the way out.'],
    ['★', 'Grab stars in the dead ends — detours pay, if you survive them.'],
    ['✦', 'Flares (F) reveal a whole wing. Breaks (SPACE) cut through a wall.'],
    ['♥', 'Sentry wardens and spike runes cost hearts and precious seconds.'],
    ['◎', 'Your map fills in as you explore. Reach the glowing EXIT portal.'],
  ];
  lines.forEach(([icon, text], i) => {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.fillText(icon, 372, 308 + i * 34);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(text, 408, 308 + i * 34);
  });
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Move: WASD / arrow keys, or click a corridor · P pause · R restart · M mute', ex, 492);

  bigButton(ctx, game, 'start', ex - 170, 518, 340, 62, '▶  ENTER THE MAZE', true);
  ctx.fillStyle = PALETTE.faint;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('OR START AT A DEEPER LABYRINTH', ex, 606);
  LEVELS.forEach((level, i) => {
    const bx = ex - 318 + i * 108;
    game.screenButtons.push({ id: `level-${i}`, x: bx, y: 624, width: 96, height: 62 });
    ctx.fillStyle = i === game.levelIndex ? '#3a2f10' : '#1a2250';
    roundRect(ctx, bx, 624, 96, 62, 12); ctx.fill();
    ctx.strokeStyle = i === game.levelIndex ? PALETTE.gold : PALETTE.panelEdge;
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText(String(i + 1), bx + 48, 646);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '600 11.5px system-ui, sans-serif';
    ctx.fillText(['Ember','Mossbound','Gilded','Violet','Sentinel','Heart'][i], bx + 48, 668);
  });
  ctx.restore();
}

function statRows(ctx, game, rows, cx, startY) {
  ctx.save();
  ctx.textBaseline = 'middle';
  rows.forEach(([label, value, colour], i) => {
    const y = startY + i * 44;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    roundRect(ctx, cx - 240, y - 19, 480, 38, 10); ctx.fill();
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, cx - 218, y);
    ctx.fillStyle = colour || PALETTE.ink;
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, cx + 218, y);
  });
  ctx.restore();
}

export function drawLevelComplete(ctx, game) {
  dimBoard(ctx, 0.62);
  panel(ctx, 340, 120, 600, 560);
  const cx = VIEW.width / 2;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  drawStarShape(ctx, cx, 196, 42, PALETTE.gold);
  drawStarShape(ctx, cx, 196, 25, '#fff3c4');
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 44px Georgia, serif';
  ctx.fillText(`${game.level.name} — Escaped!`, cx, 262);
  // Star rating: one for escaping, one for par time, one for all stars.
  for (let i = 0; i < 3; i++) {
    drawStarShape(ctx, cx - 56 + i * 56, 312, 24, i < game.lastRating ? PALETTE.gold : 'rgba(255,211,77,0.22)');
  }
  ctx.restore();
  statRows(ctx, game, [
    ['Time', `${formatClock(game.elapsed)}  (par ${formatClock(game.level.par)})`, game.elapsed <= game.level.par ? PALETTE.mint : PALETTE.ink],
    ['Steps counted', String(game.steps)],
    ['Stars found', `${game.starsCollected} / ${game.stars.length}`, PALETTE.gold],
    ['Hearts left', '♥'.repeat(game.player.hearts) || '—', PALETTE.rose],
    ['Score', String(game.score), PALETTE.gold],
  ], cx, 368);
  const last = game.levelIndex >= LEVELS.length - 1;
  bigButton(ctx, game, last ? 'finish' : 'next', cx - 250, 592, 240, 58, last ? '★ FINAL SCORE' : 'NEXT MAZE ▶', true);
  bigButton(ctx, game, 'replay', cx + 10, 592, 240, 58, 'REPLAY LEVEL');
}

export function drawGameOver(ctx, game) {
  dimBoard(ctx, 0.68);
  panel(ctx, 360, 150, 560, 500);
  const cx = VIEW.width / 2;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  drawHeart(ctx, cx, 232, 34, false);
  ctx.fillStyle = PALETTE.rose;
  ctx.font = '900 46px Georgia, serif';
  ctx.fillText('The Lantern Went Out', cx, 300);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 18px system-ui, sans-serif';
  wrapText(ctx, `The sentries of ${game.level.name} caught you with the exit still hidden. The map you filled stays in your memory — run it again, faster.`, cx - 230, 344, 460, 26);
  ctx.restore();
  statRows(ctx, game, [
    ['Survived', formatClock(game.elapsed)],
    ['Steps counted', String(game.steps)],
    ['Stars found', `${game.starsCollected} / ${game.stars.length}`, PALETTE.gold],
    ['Score', String(game.score), PALETTE.gold],
  ], cx, 424);
  bigButton(ctx, game, 'retry', cx - 250, 566, 240, 58, '↻ TRY AGAIN', true);
  bigButton(ctx, game, 'title', cx + 10, 566, 240, 58, 'TITLE SCREEN');
}

export function drawVictory(ctx, game) {
  dimBoard(ctx, 0.6);
  panel(ctx, 320, 104, 640, 592);
  const cx = VIEW.width / 2;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < 5; i++) {
    drawStarShape(ctx, cx - 120 + i * 60, 178 + (i % 2) * 14, 26, PALETTE.gold);
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 48px Georgia, serif';
  ctx.fillText('Master of the Labyrinth!', cx, 244);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'italic 700 20px Georgia, serif';
  ctx.fillText('All six mazes escaped. The lantern burns bright.', cx, 284);
  ctx.restore();
  statRows(ctx, game, [
    ['Final level time', formatClock(game.elapsed)],
    ['Final level steps', String(game.steps)],
    ['Stars in the Heart', `${game.starsCollected} / ${game.stars.length}`, PALETTE.gold],
    ['TOTAL SCORE', String(game.totalScore), PALETTE.gold],
  ], cx, 348);
  bigButton(ctx, game, 'again', cx - 250, 556, 240, 58, '▶ PLAY AGAIN', true);
  bigButton(ctx, game, 'title', cx + 10, 556, 240, 58, 'TITLE SCREEN');
}

export function drawPause(ctx, game) {
  dimBoard(ctx, 0.6);
  panel(ctx, 440, 220, 400, 360);
  const cx = VIEW.width / 2;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 42px Georgia, serif';
  ctx.fillText('Paused', cx, 292);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(`${game.level.name} · ${formatClock(game.elapsed)} · ${game.steps} steps`, cx, 336);
  ctx.restore();
  bigButton(ctx, game, 'resume', cx - 150, 372, 300, 56, '▶ RESUME', true);
  bigButton(ctx, game, 'retry', cx - 150, 442, 300, 56, '↻ RESTART LEVEL');
  bigButton(ctx, game, 'title', cx - 150, 512, 300, 56, 'TITLE SCREEN');
}
