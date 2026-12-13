// Heads-up display: the timed, counted run at a glance — level, clock,
// steps, keys, stars, hearts, tools and score — plus the side panel with
// the objective, tool buttons and controls reminder.
import { PALETTE, PANEL, VIEW, formatClock } from './config.js';
import { drawKeyShape, drawStarShape } from './render.js';
import { roundRect } from './minimap.js';

export const BUTTONS = {
  flare: { x: PANEL.x + 18, y: 612, width: 138, height: 52, label: 'FLARE' },
  breakWall: { x: PANEL.x + 164, y: 612, width: 138, height: 52, label: 'BREAK' },
  pause: { x: VIEW.width - 212, y: 22, width: 96, height: 52, label: 'PAUSE' },
  mute: { x: VIEW.width - 108, y: 22, width: 92, height: 52, label: 'SOUND' },
};

function pill(ctx, x, y, width, label, value, colour) {
  ctx.save();
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, width, 58, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PALETTE.faint;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 14, y + 16);
  ctx.fillStyle = colour;
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(value, x + 14, y + 40);
  ctx.restore();
}

export function drawHeart(ctx, x, y, r, filled) {
  ctx.save();
  ctx.fillStyle = filled ? PALETTE.rose : 'rgba(255,93,122,0.22)';
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.85);
  ctx.bezierCurveTo(x - r * 1.25, y, x - r * 0.72, y - r * 1.05, x, y - r * 0.35);
  ctx.bezierCurveTo(x + r * 0.72, y - r * 1.05, x + r * 1.25, y, x, y + r * 0.85);
  ctx.fill();
  ctx.restore();
}

export function drawTopHud(ctx, game) {
  ctx.save();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('Lantern Labyrinth', 28, 34);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '800 19px system-ui, sans-serif';
  const levelLabel = `Level ${game.levelIndex + 1}/6 · ${game.level.name}`;
  ctx.fillText(levelLabel, 28, 66);
  const levelLabelWidth = ctx.measureText(levelLabel).width;

  const overPar = game.elapsed > game.level.par;
  pill(ctx, 434, 18, 138, `TIME · PAR ${formatClock(game.level.par)}`, formatClock(game.elapsed), overPar ? PALETTE.rose : PALETTE.ink);
  pill(ctx, 584, 18, 112, 'STEPS', String(game.steps), PALETTE.ink);
  pill(ctx, 708, 18, 138, 'SCORE', String(game.score), PALETTE.gold);

  // Keys and stars as an icon row.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 858, 18, 202, 58, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  drawKeyShape(ctx, 886, 47, 15, game.keysHeld > 0 ? '#ffe27a' : 'rgba(255,226,122,0.30)');
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`×${game.keysHeld}`, 910, 48);
  drawStarShape(ctx, 966, 47, 16, PALETTE.gold);
  ctx.fillText(`${game.starsCollected}/${game.stars.length}`, 988, 48);
  ctx.restore();

  // Hearts follow the level name, large and countable, never overlapping it.
  ctx.save();
  const heartsX = 28 + levelLabelWidth + 26;
  for (let i = 0; i < game.player.maxHearts; i++) {
    drawHeart(ctx, heartsX + i * 28, 66, 11, i < game.player.hearts);
  }
  ctx.restore();
  drawButton(ctx, BUTTONS.pause, game.state === 'paused' ? 'RESUME' : '❚❚ PAUSE', false);
  drawButton(ctx, BUTTONS.mute, game.audio.muted ? 'MUTED' : '♪ SOUND', game.audio.muted);
}

export function drawButton(ctx, button, label, active) {
  ctx.save();
  const grad = ctx.createLinearGradient(button.x, button.y, button.x, button.y + button.height);
  grad.addColorStop(0, active ? '#5a4a18' : '#232c63');
  grad.addColorStop(1, active ? '#3d320e' : '#171f4a');
  ctx.fillStyle = grad;
  roundRect(ctx, button.x, button.y, button.width, button.height, 13); ctx.fill();
  ctx.strokeStyle = active ? PALETTE.gold : PALETTE.panelEdge;
  ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, button.x + button.width / 2, button.y + button.height / 2 + 1);
  ctx.restore();
}

export function drawSidePanel(ctx, game) {
  ctx.save();
  const x = PANEL.x, width = PANEL.width;
  // Objective card under the minimap (minimap occupies y 104..452).
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, 464, width, 136, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.mint;
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.fillText('OBJECTIVE', x + 18, 488);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 17px system-ui, sans-serif';
  wrapText(ctx, game.objectiveText(), x + 18, 514, width - 36, 23);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 14.5px system-ui, sans-serif';
  wrapText(ctx, game.level.lesson, x + 18, 562, width - 36, 20);

  // Tool buttons with remaining charges.
  drawButton(ctx, BUTTONS.flare, `✦ FLARE ×${game.flaresLeft}`, game.flaresLeft === 0);
  drawButton(ctx, BUTTONS.breakWall, `⛏ BREAK ×${game.breaksLeft}`, game.breaksLeft === 0);
  ctx.fillStyle = PALETTE.faint;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('F: reveal a wing', BUTTONS.flare.x + BUTTONS.flare.width / 2, 682);
  ctx.fillText('SPACE: break wall', BUTTONS.breakWall.x + BUTTONS.breakWall.width / 2, 682);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillText('WASD/arrows or click a corridor to walk', x + width / 2, 716);
  ctx.fillText('P pause · R restart · M mute', x + width / 2, 740);
  ctx.restore();
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word; cy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}

export function drawToast(ctx, game) {
  if (!game.toast || game.toastFor <= 0) return;
  ctx.save();
  ctx.font = '800 21px system-ui, sans-serif';
  const width = ctx.measureText(game.toast).width + 44;
  const x = (VIEW.width - width) / 2, y = 86;
  ctx.globalAlpha = Math.min(1, game.toastFor);
  ctx.fillStyle = 'rgba(13,18,51,0.92)';
  roundRect(ctx, x, y, width, 44, 22); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(game.toast, VIEW.width / 2, y + 23);
  ctx.restore();
}
