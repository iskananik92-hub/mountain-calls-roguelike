// Keyboard turns: arrows and WASD move, X acts, 1-6 choose in an encounter, R restarts
// after a run ends, N rolls a new seed. One key, one turn; a bump against the mountain
// costs no turn. This file owns the key map only — the engine owns what a key does.

import { chooseEncounter, interact, move, startRun } from './engine.js';

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

/**
 * Handle one key. Returns 'changed' when the screen must be redrawn, 'restart' when the
 * caller should build a fresh run, or null when the key did nothing.
 */
export function keyAction(game, code, key) {
  if (game.phase === 'title') {
    if (key === 'Enter' || key === ' ') {
      startRun(game);
      return 'changed';
    }
    return null;
  }
  if (game.phase === 'end') {
    if (code === 'KeyR') return 'restart';
    if (code === 'KeyN') return 'new-seed';
    return null;
  }
  if (game.phase === 'encounter') {
    const n = Number(key);
    if (Number.isInteger(n) && n >= 1 && n <= 9) {
      const opt = game.encounter.options[n - 1];
      if (opt) {
        chooseEncounter(game, opt.id);
        return 'changed';
      }
    }
    return null;
  }
  if (game.phase === 'play') {
    if (MOVES[code]) {
      move(game, MOVES[code][0], MOVES[code][1]);
      return 'changed';
    }
    if (code === 'KeyX') {
      interact(game);
      return 'changed';
    }
  }
  return null;
}
