// Procedural maze generation: a recursive-backtracker labyrinth, lightly
// braided with loops so a wrong turn is a detour rather than a dead stop,
// then dressed with keys, locked doors, stars, spike runes and sentries.
// Placement is solvability-checked with breadth-first search: every key is
// reachable before the door it opens, and the exit is always reachable.
import { makeRng, shuffleWith } from './random.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east',  dx: 1, dy: 0,  wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1,  wall: 's', opposite: 'n' },
  { name: 'west',  dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function cellKey(x, y) { return `${x},${y}`; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function cellAt(maze, x, y) { return maze.cells[y * maze.cols + x]; }

// Neighbours reachable through an open passage. `blocked` is an optional
// Set of "x,y" cells treated as impassable (locked doors, for planning).
export function openNeighbours(maze, x, y, blocked = null) {
  const cell = cellAt(maze, x, y);
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (blocked && blocked.has(cellKey(nx, ny))) continue;
    out.push({ x: nx, y: ny, dir });
  }
  return out;
}

// Breadth-first distances from a start cell; -1 means unreachable.
export function bfsDistances(maze, start, blocked = null) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[start.y * maze.cols + start.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const next of openNeighbours(maze, cur.x, cur.y, blocked)) {
      const i = next.y * maze.cols + next.x;
      if (dist[i] !== -1) continue;
      dist[i] = dist[cur.y * maze.cols + cur.x] + 1;
      queue.push(next);
    }
  }
  return dist;
}

// Shortest cell path from start to goal (inclusive), or null.
export function findPath(maze, start, goal, blocked = null) {
  if (start.x === goal.x && start.y === goal.y) return [{ ...start }];
  const prev = new Map([[cellKey(start.x, start.y), null]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const next of openNeighbours(maze, cur.x, cur.y, blocked)) {
      const k = cellKey(next.x, next.y);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      if (next.x === goal.x && next.y === goal.y) {
        const path = [next];
        let step = cur;
        while (step) { path.push(step); step = prev.get(cellKey(step.x, step.y)); }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}

function carvePassages(maze, rng) {
  const visited = new Set([cellKey(0, 0)]);
  const stack = [{ x: 0, y: 0 }];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return inBounds(maze, nx, ny) && !visited.has(cellKey(nx, ny));
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[Math.floor(rng() * options.length)];
    const nx = cur.x + dir.dx, ny = cur.y + dir.dy;
    cellAt(maze, cur.x, cur.y).walls[dir.wall] = false;
    cellAt(maze, nx, ny).walls[dir.opposite] = false;
    visited.add(cellKey(nx, ny));
    stack.push({ x: nx, y: ny });
  }
}

// Knock out a few extra walls so the maze has loops: chases and shortcuts
// become possible, and a sentry can come at you from behind.
function braidLoops(maze, rng, count) {
  let knocked = 0, guard = 0;
  while (knocked < count && guard++ < count * 40) {
    const x = Math.floor(rng() * maze.cols), y = Math.floor(rng() * maze.rows);
    const dir = DIRS[Math.floor(rng() * 4)];
    const nx = x + dir.dx, ny = y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    const cell = cellAt(maze, x, y);
    if (!cell.walls[dir.wall]) continue;
    cell.walls[dir.wall] = false;
    cellAt(maze, nx, ny).walls[dir.opposite] = false;
    knocked++;
  }
}

function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const open = DIRS.filter((d) => !cellAt(maze, x, y).walls[d.wall]).length;
    if (open === 1) out.push({ x, y });
  }
  return out;
}

// Build one level's maze and everything placed inside it.
export function generateMaze(level) {
  const rng = makeRng(level.seed);
  const maze = { cols: level.cols, rows: level.rows, cells: [] };
  for (let y = 0; y < level.rows; y++) for (let x = 0; x < level.cols; x++) {
    maze.cells.push({ x, y, walls: { n: true, e: true, s: true, w: true } });
  }
  carvePassages(maze, rng);
  braidLoops(maze, rng, Math.round(level.cols * level.rows * 0.055));

  const start = { x: 0, y: level.rows - 1 };
  const distFromStart = bfsDistances(maze, start);
  // The exit is the farthest reachable cell from the entrance.
  let exit = start, best = -1;
  for (let y = 0; y < level.rows; y++) for (let x = 0; x < level.cols; x++) {
    const d = distFromStart[y * level.cols + x];
    if (d > best) { best = d; exit = { x, y }; }
  }
  const solution = findPath(maze, start, exit) || [start, exit];
  const onSolution = new Set(solution.map((c) => cellKey(c.x, c.y)));
  const taken = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);
  const claim = (cell) => { taken.add(cellKey(cell.x, cell.y)); return cell; };

  // Locked doors sit ON the solution path, spaced along it, so the direct
  // route is barred and the key hunt is a real detour. Each key is placed
  // in a dead end reachable without passing any still-locked door.
  const doors = [], keys = [];
  const doorCells = new Set();
  for (let i = 0; i < level.keys; i++) {
    const at = Math.floor(solution.length * (0.38 + 0.55 * (level.keys === 1 ? 0.35 : i / (level.keys - 1 || 1))));
    let idx = Math.min(solution.length - 2, Math.max(3, at));
    while (idx < solution.length - 1 && taken.has(cellKey(solution[idx].x, solution[idx].y))) idx++;
    if (idx >= solution.length - 1) break;
    const door = claim({ ...solution[idx] });
    doors.push({ ...door, open: false });
    doorCells.add(cellKey(door.x, door.y));
  }
  const ends = shuffleWith(rng, deadEnds(maze));
  for (let i = 0; i < doors.length; i++) {
    // Key i must be reachable with doors i..end still locked.
    const stillLocked = new Set(doors.slice(i).map((d) => cellKey(d.x, d.y)));
    const reach = bfsDistances(maze, start, stillLocked);
    const candidates = ends.filter((c) =>
      !taken.has(cellKey(c.x, c.y)) && reach[c.y * level.cols + c.x] > 4);
    const fallback = [];
    for (let y = 0; y < level.rows; y++) for (let x = 0; x < level.cols; x++) {
      if (!taken.has(cellKey(x, y)) && reach[y * level.cols + x] > 4) fallback.push({ x, y });
    }
    const pool = candidates.length ? candidates : shuffleWith(rng, fallback);
    if (pool.length) keys.push({ ...claim(pool[0]), taken: false });
  }

  // Stars reward the detours: dead ends first, then quiet corners.
  const stars = [];
  const starPool = shuffleWith(rng, [
    ...ends.filter((c) => !taken.has(cellKey(c.x, c.y))),
    ...solution.filter((c) => !taken.has(cellKey(c.x, c.y))),
  ]);
  for (const cell of starPool) {
    if (stars.length >= level.stars) break;
    if (taken.has(cellKey(cell.x, cell.y))) continue;
    if (stars.some((s) => Math.abs(s.x - cell.x) + Math.abs(s.y - cell.y) < 3)) continue;
    stars.push({ ...claim(cell), taken: false });
  }

  // Spike runes guard corridors on or near the solution path.
  const traps = [];
  const trapPool = shuffleWith(rng, solution.slice(4, -3));
  for (const cell of trapPool) {
    if (traps.length >= level.traps) break;
    if (taken.has(cellKey(cell.x, cell.y))) continue;
    if (traps.some((t) => Math.abs(t.x - cell.x) + Math.abs(t.y - cell.y) < 4)) continue;
    traps.push({ ...claim(cell), sprung: false });
  }

  // Sentries start far from the entrance, spread across the maze.
  const sentrySpawns = [];
  const farCells = [];
  for (let y = 0; y < level.rows; y++) for (let x = 0; x < level.cols; x++) {
    if (distFromStart[y * level.cols + x] > level.cols * 0.7 && !doorCells.has(cellKey(x, y))) {
      farCells.push({ x, y, d: distFromStart[y * level.cols + x] });
    }
  }
  for (const cell of shuffleWith(rng, farCells)) {
    if (sentrySpawns.length >= level.sentries) break;
    if (sentrySpawns.some((s) => Math.abs(s.x - cell.x) + Math.abs(s.y - cell.y) < 6)) continue;
    sentrySpawns.push({ x: cell.x, y: cell.y });
  }

  return { maze, start, exit, solution, doors, keys, stars, traps, sentrySpawns, onSolution };
}
