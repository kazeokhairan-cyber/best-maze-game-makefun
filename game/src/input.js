// Keyboard and mouse input. Movement keys are held state; one-shot actions
// (flare, break, pause, restart, mute) fire callbacks. Mouse clicks are
// reported in logical 1280x800 coordinates for click-to-move and buttons.
export class Input {
  constructor(canvas, view, handlers) {
    this.canvas = canvas;
    this.view = view;
    this.handlers = handlers;
    this.held = new Set();
    this.mouse = { x: 0, y: 0, down: false };

    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
      if (event.repeat) return;
      this.held.add(key);
      handlers.onAnyKey?.(key);
      if (key === 'f') handlers.onFlare?.();
      if (key === ' ' || key === 'b') handlers.onBreakWall?.();
      if (key === 'p' || key === 'escape') handlers.onPause?.();
      if (key === 'r') handlers.onRestart?.();
      if (key === 'm') handlers.onMute?.();
      if (key === 'enter') handlers.onConfirm?.();
    });
    window.addEventListener('keyup', (event) => this.held.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => this.held.clear());

    const toLogical = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) / rect.width * view.width,
        y: (event.clientY - rect.top) / rect.height * view.height,
      };
    };
    canvas.addEventListener('pointermove', (event) => { this.mouse = { ...toLogical(event), down: this.mouse.down }; });
    canvas.addEventListener('pointerdown', (event) => {
      this.mouse = { ...toLogical(event), down: true };
      handlers.onPointerDown?.(this.mouse.x, this.mouse.y);
    });
    window.addEventListener('pointerup', () => { this.mouse.down = false; });
  }

  // Current movement direction from held keys, normalised (or zero).
  moveVector() {
    let dx = 0, dy = 0;
    if (this.held.has('a') || this.held.has('arrowleft')) dx -= 1;
    if (this.held.has('d') || this.held.has('arrowright')) dx += 1;
    if (this.held.has('w') || this.held.has('arrowup')) dy -= 1;
    if (this.held.has('s') || this.held.has('arrowdown')) dy += 1;
    const len = Math.hypot(dx, dy);
    return len ? { x: dx / len, y: dy / len } : { x: 0, y: 0 };
  }

  facingFromVector(vec, fallback) {
    if (Math.abs(vec.x) > Math.abs(vec.y)) return vec.x > 0 ? 'east' : 'west';
    if (vec.y !== 0) return vec.y > 0 ? 'south' : 'north';
    return fallback;
  }
}
