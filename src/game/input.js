// One-button input: hold Space / W / Up, the mouse or a finger to thrust.
const THRUST_KEYS = new Set(['Space', 'KeyW', 'ArrowUp']);
const BLOCK = new Set([...THRUST_KEYS, 'ArrowDown', 'Enter', 'KeyP', 'Escape']);

export class Input {
  constructor(target) {
    this.keys = new Set();
    this.pressed = new Set();
    this.pointer = false;
    this.onKeyDown = (e) => {
      if (BLOCK.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed.add(e.code);
    };
    this.onKeyUp = (e) => this.keys.delete(e.code);
    this.onDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      this.pointer = true;
    };
    this.onUp = () => { this.pointer = false; };
    this.onBlur = () => { this.keys.clear(); this.pointer = false; };
    this.target = target;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    target.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
  }

  get thrust() {
    if (this.pointer) return true;
    for (const k of THRUST_KEYS) if (this.keys.has(k)) return true;
    return false;
  }

  wasPressed(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }

  endFrame() {
    this.pressed.clear();
  }

  destroy() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.target.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
  }
}
