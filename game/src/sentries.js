// Sentry wardens patrol the labyrinth. Each one wanders between far cells;
// if it comes within sight of the keeper (and roughly down a corridor) it
// gives chase. A touch costs a heart and 8 seconds — the price of a wrong
// turn taken at the wrong moment.
import { SENTRY_CHASE_SPEED, SENTRY_SIGHT, SENTRY_SPEED } from './config.js';
import { cellKey, findPath } from './maze-generator.js';
import { makeRng } from './random.js';

export function makeSentries(spawns, seed) {
  const rng = makeRng(seed * 7 + 13);
  return spawns.map((spawn, i) => ({
    x: spawn.x + 0.5, y: spawn.y + 0.5,
    cellX: spawn.x, cellY: spawn.y,
    path: [], replanIn: i * 0.4, chasing: false, alarmed: false,
    bobPhase: rng() * Math.PI * 2, hue: i % 3,
  }));
}

function lockedDoorCells(game) {
  return new Set(game.doors.filter((d) => !d.open).map((d) => cellKey(d.x, d.y)));
}

function planPatrol(game, sentry, rng) {
  const { maze } = game;
  for (let tries = 0; tries < 12; tries++) {
    const goal = { x: Math.floor(rng() * maze.cols), y: Math.floor(rng() * maze.rows) };
    if (Math.abs(goal.x - sentry.cellX) + Math.abs(goal.y - sentry.cellY) < 7) continue;
    const path = findPath(maze, { x: sentry.cellX, y: sentry.cellY }, goal, lockedDoorCells(game));
    if (path && path.length > 4) { sentry.path = path.slice(1); return; }
  }
  sentry.path = [];
}

export function updateSentries(game, dt, onCatch) {
  const player = game.player;
  for (const sentry of game.sentries) {
    sentry.bobPhase += dt * 3.2;
    const distToPlayer = Math.hypot(player.x - sentry.x, player.y - sentry.y);
    const seesPlayer = distToPlayer < SENTRY_SIGHT;
    if (seesPlayer && !sentry.alarmed) { sentry.alarmed = true; game.audio?.sentryAlarm(); }
    if (!seesPlayer) sentry.alarmed = false;
    sentry.chasing = seesPlayer;

    sentry.replanIn -= dt;
    if (sentry.chasing && sentry.replanIn <= 0) {
      const path = findPath(game.maze,
        { x: Math.floor(sentry.x), y: Math.floor(sentry.y) },
        { x: player.cellX, y: player.cellY }, lockedDoorCells(game));
      if (path) sentry.path = path.slice(1);
      sentry.replanIn = 0.45;
    } else if (!sentry.chasing && (!sentry.path.length || sentry.replanIn <= -6)) {
      planPatrol(game, sentry, game.rng);
      sentry.replanIn = 0;
    }

    const speed = sentry.chasing ? SENTRY_CHASE_SPEED : SENTRY_SPEED;
    let remaining = speed * dt;
    while (remaining > 0 && sentry.path.length) {
      const target = sentry.path[0];
      const tx = target.x + 0.5, ty = target.y + 0.5;
      const dx = tx - sentry.x, dy = ty - sentry.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= remaining) {
        sentry.x = tx; sentry.y = ty;
        sentry.cellX = target.x; sentry.cellY = target.y;
        sentry.path.shift();
        remaining -= dist;
      } else {
        sentry.x += (dx / dist) * remaining;
        sentry.y += (dy / dist) * remaining;
        remaining = 0;
      }
    }
    sentry.cellX = Math.floor(sentry.x);
    sentry.cellY = Math.floor(sentry.y);

    if (distToPlayer < 0.52 && player.invulnerableFor <= 0) onCatch(sentry);
  }
}
