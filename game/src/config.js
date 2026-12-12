// Lantern Labyrinth — shared constants: board geometry, palette and tuning.
export const VIEW = { width: 1280, height: 800 };
export const BOARD = { x: 28, y: 104, width: 884, height: 648 };
export const PANEL = { x: 932, y: 104, width: 320, height: 648 };
export const PLAYER_SPEED = 4.6;        // maze cells per second
export const PLAYER_RADIUS = 0.30;      // in cell units
export const LANTERN_RADIUS = 3.4;      // cells lit around the keeper
export const FLARE_RADIUS = 7.5;        // cells a flare reveals at once
export const SENTRY_SPEED = 2.15;       // cells per second while patrolling
export const SENTRY_CHASE_SPEED = 3.05; // cells per second when it sees you
export const SENTRY_SIGHT = 4.2;        // cells at which a sentry gives chase
export const HURT_PENALTY_SECONDS = 8;  // a wrong turn into danger costs time
export const TRAP_PENALTY_SECONDS = 5;

export const PALETTE = {
  ink: '#eef2ff', dim: '#a7b4e8', faint: '#6f7fc0',
  night: '#0a0e24', panel: '#141a3d', panelEdge: '#2c3770',
  floorLit: '#3d4a8f', floorSeen: '#27315f', floorDark: '#10163a',
  wallLit: '#8d6bff', wallSeen: '#4c3f8f', wallDark: '#1b2150',
  gold: '#ffd34d', amber: '#ffb02e', mint: '#4dffc3', rose: '#ff5d7a',
  cyan: '#53e0ff', violet: '#b388ff',
};

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function clamp(value, lo, hi) { return Math.max(lo, Math.min(hi, value)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
