const KEY = 'fizzfrog-save-v1';

// monkey fur / face+belly / bandana colour
export const SKINS = [
  { id: 'classic', name: 'Cocoa', fur: '#9a5f34', face: '#f3cf9c', band: '#ff4f5e', price: 0 },
  { id: 'golden', name: 'Golden', fur: '#e8a63a', face: '#ffe7b8', band: '#2e9e54', price: 150 },
  { id: 'snow', name: 'Snow', fur: '#e6e1d6', face: '#ff9ea0', band: '#3d8bff', price: 300 },
  { id: 'king', name: 'King Kong', fur: '#3a302c', face: '#bfae98', band: '#ffd23f', price: 1000 },
];

const DEFAULT = { best: 0, coins: 0, owned: ['classic'], skin: 'classic' };

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT, ...JSON.parse(raw) };
  } catch {
    /* storage unavailable */
  }
  return { ...DEFAULT };
}

export function writeSave(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
}

export const skinById = (id) => SKINS.find((s) => s.id === id) || SKINS[0];
