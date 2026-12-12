// The lantern keeper: smooth pixel movement with wall collision, plus
// click-to-move path following. Position is in cell units (cell centres
// are at x+0.5); steps are counted each time a new cell is entered, so a
// run is counted as well as timed.
import { PLAYER_RADIUS, PLAYER_SPEED } from './config.js';
import { cellAt, cellKey, findPath } from './maze-generator.js';

export function makePlayer(start, hearts) {
  return {
    x: start.x + 0.5, y: start.y + 0.5,
    cellX: start.x, cellY: start.y,
    facing: 'east', moving: false, walkPhase: 0,
    hearts, maxHearts: hearts, invulnerableFor: 0, hurtFlash: 0,
    path: [], pathTarget: null,
  };
}

// Can a circle at (x,y) stand here? Walls are the cell edges; a closed
// door cell is solid until opened.
export function isWalkablePoint(game, x, y) {
  const { maze } = game;
  const r = PLAYER_RADIUS;
  const minCx = Math.floor(x - r), maxCx = Math.floor(x + r);
  const minCy = Math.floor(y - r), maxCy = Math.floor(y + r);
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) return false;
      const door = game.doorByCell.get(cellKey(cx, cy));
      if (door && !door.open) {
        // Solid block: reject if the circle overlaps the door cell.
        const nearX = Math.max(cx, Math.min(x, cx + 1));
        const nearY = Math.max(cy, Math.min(y, cy + 1));
        if (Math.hypot(x - nearX, y - nearY) < r) return false;
        continue;
      }
      const cell = cellAt(maze, cx, cy);
      // Distance to each walled edge of this cell.
      if (cell.walls.w && x - r < cx && y > cy - r && y < cy + 1 + r && x > cx - r) {
        if (x - r < cx && Math.abs(x - cx) < r && y > cy && y < cy + 1) return false;
      }
      if (cell.walls.e && Math.abs(x - (cx + 1)) < r && y > cy && y < cy + 1) return false;
      if (cell.walls.n && Math.abs(y - cy) < r && x > cx && x < cx + 1) return false;
      if (cell.walls.s && Math.abs(y - (cy + 1)) < r && x > cx && x < cx + 1) return false;
      // Corners: keep the circle out of wall corners it would clip.
      for (const [cornerX, cornerY, walls] of [
        [cx, cy, cell.walls.n || cell.walls.w],
        [cx + 1, cy, cell.walls.n || cell.walls.e],
        [cx, cy + 1, cell.walls.s || cell.walls.w],
        [cx + 1, cy + 1, cell.walls.s || cell.walls.e],
      ]) {
        if (walls && Math.hypot(x - cornerX, y - cornerY) < r * 0.92) {
          // Only block when actually crossing toward that corner's cell.
          const ownCell = Math.floor(x) === cx && Math.floor(y) === cy;
          if (!ownCell) return false;
        }
      }
    }
  }
  return true;
}

function tryMove(game, player, dx, dy) {
  let moved = false;
  if (dx !== 0 && isWalkablePoint(game, player.x + dx, player.y)) { player.x += dx; moved = true; }
  if (dy !== 0 && isWalkablePoint(game, player.x, player.y + dy)) { player.y += dy; moved = true; }
  return moved;
}

// Plan a click-to-move route to a cell, honouring locked doors.
export function planPathTo(game, goalCell) {
  const blocked = new Set(game.doors.filter((d) => !d.open).map((d) => cellKey(d.x, d.y)));
  const path = findPath(game.maze, { x: game.player.cellX, y: game.player.cellY }, goalCell, blocked);
  if (path && path.length > 1) {
    game.player.path = path.slice(1);
    game.player.pathTarget = goalCell;
    return true;
  }
  return false;
}

export function updatePlayer(game, dt, moveVector, onEnterCell) {
  const player = game.player;
  player.invulnerableFor = Math.max(0, player.invulnerableFor - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt * 2.2);
  let vx = moveVector.x, vy = moveVector.y;

  if (vx !== 0 || vy !== 0) {
    player.path = []; // manual control always wins
    player.facing = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'east' : 'west') : (vy > 0 ? 'south' : 'north');
  } else if (player.path.length) {
    const target = player.path[0];
    const tx = target.x + 0.5, ty = target.y + 0.5;
    const dx = tx - player.x, dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.06) player.path.shift();
    else {
      vx = dx / dist; vy = dy / dist;
      player.facing = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'east' : 'west') : (vy > 0 ? 'south' : 'north');
    }
  }

  const slow = game.slowFor > 0 ? 0.45 : 1;
  const step = PLAYER_SPEED * slow * dt;
  const wasMoving = player.moving;
  player.moving = (vx !== 0 || vy !== 0) && tryMove(game, player, vx * step, vy * step);
  if (player.moving) {
    player.walkPhase += dt * 11;
    if (!wasMoving) game.audio?.footstep();
  } else if ((vx !== 0 || vy !== 0) && !game.bumpCooldown) {
    game.audio?.bumpWall();
    game.bumpCooldown = 0.35;
  }
  game.bumpCooldown = Math.max(0, (game.bumpCooldown || 0) - dt);
  game.slowFor = Math.max(0, game.slowFor - dt);

  const cx = Math.floor(player.x), cy = Math.floor(player.y);
  if (cx !== player.cellX || cy !== player.cellY) {
    player.cellX = cx; player.cellY = cy;
    game.steps++;
    onEnterCell(cx, cy);
  }
}
