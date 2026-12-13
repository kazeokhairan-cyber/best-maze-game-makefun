// Screenshot scenes (?shot=cover|title|deep|win). Each one sets up a real
// mid-run state through the game's own systems — explored map, collected
// stars, a held key, sentries on patrol — so the screenshots show the game
// exactly as it plays, just at its most legible moment.
import { cellKey, findPath } from './maze-generator.js';

function exploreAlong(game, cells, radius) {
  for (const cell of cells) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const x = cell.x + dx, y = cell.y + dy;
        if (x >= 0 && y >= 0 && x < game.maze.cols && y < game.maze.rows) {
          if (Math.hypot(dx, dy) <= radius + 0.4) game.explored.add(cellKey(x, y));
        }
      }
    }
  }
}

function placePlayerAt(game, cell) {
  game.player.x = cell.x + 0.5;
  game.player.y = cell.y + 0.5;
  game.player.cellX = cell.x;
  game.player.cellY = cell.y;
  game.player.facing = 'east';
}

// Walk the solution part-way, detouring for the first key, collecting the
// stars passed, so HUD counters and the filled map tell a true story.
function stageRun(game, fraction, { openFirstDoor = false } = {}) {
  const solution = game.solution;
  const upto = Math.max(4, Math.floor(solution.length * fraction));
  const walked = solution.slice(0, upto);
  exploreAlong(game, walked, 2);
  // A few wrong turns explored too — the map shows real exploration.
  const rngCells = [];
  for (let i = 3; i < walked.length; i += 5) rngCells.push(walked[i]);
  exploreAlong(game, rngCells, 3);

  for (const key of game.keys) {
    const keyPath = findPath(game.maze, game.start, key);
    if (keyPath) exploreAlong(game, keyPath, 2);
  }
  if (game.keys.length) {
    game.keys[0].taken = true;
    game.keysHeld = 1;
  }
  if (openFirstDoor && game.doors.length) {
    game.doors[0].open = true;
    game.keysHeld = Math.max(0, game.keysHeld - 1);
    if (game.keys[1]) { game.keys[1].taken = true; game.keysHeld = 1; }
  }
  let collected = 0;
  for (const star of game.stars) {
    if (game.explored.has(cellKey(star.x, star.y)) && collected < Math.ceil(game.stars.length * 0.55)) {
      star.taken = true; collected++;
    }
  }
  game.starsCollected = collected;
  game.steps = Math.round(upto * 2.35);
  game.elapsed = game.level.par * fraction * 1.18;
  game.score = collected * 150 + game.steps * 2 + 400;
  placePlayerAt(game, walked[walked.length - 1]);
  // Breadcrumb footprints along the walked route, and the click-to-walk
  // dotted path ahead toward the exit — both exactly as in real play.
  game.trail = walked.map((cell) => ({ x: cell.x, y: cell.y }));
  exploreAlong(game, solution.slice(upto, upto + 9), 1);
  game.player.path = solution.slice(upto, upto + 9).map((cell) => ({ x: cell.x, y: cell.y }));
  game.player.pathTarget = solution[Math.min(solution.length - 1, upto + 8)];
  // Make sure the exit reads as the goal: explored and glowing.
  exploreAlong(game, [game.exit], 2);
  exploreAlong(game, solution.slice(-6), 1);
  game.refreshObjective();
}

export function applyShotScene(game, shot) {
  if (shot === 'title') {
    game.loadLevel(2);
    stageRun(game, 0.45);
    game.state = 'title';
  } else if (shot === 'cover') {
    game.loadLevel(2); // The Gilded Deep: two doors, three sentries
    stageRun(game, 0.58, { openFirstDoor: true });
    game.player.hearts = 3;
    game.flaresLeft = 2;
    game.state = 'playing';
    game.toast = 'Key found — one locked door still bars the EXIT!';
    game.toastFor = 99;
  } else if (shot === 'deep') {
    game.loadLevel(4); // Sentinel Spiral: bigger, darker, more sentries
    stageRun(game, 0.42, { openFirstDoor: true });
    game.player.hearts = 4;
    game.state = 'playing';
    game.toast = 'A sentry is hunting — break line of sight!';
    game.toastFor = 99;
  } else if (shot === 'win') {
    game.loadLevel(2);
    stageRun(game, 0.97, { openFirstDoor: true });
    game.starsCollected = game.stars.length - 1;
    game.elapsed = 102;
    game.steps = 214;
    game.score = 2840;
    game.totalScore = 5120;
    game.lastRating = 3;
    game.state = 'level-complete';
  }
}
