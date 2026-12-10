// Boot: read ?seed= and ?shot=, build the run, stage a screenshot scene when asked, and
// redraw after every key. No animation loop — the game is turn-based, so the screen only
// changes when the player acts, which is also what makes the screenshots deterministic.

import { DEFAULT_SEED } from './config.js';
import { createGame, restart } from './engine.js';
import { keyAction } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : DEFAULT_SEED;
const shot = params.get('shot');

let game = createGame(seed);
if (shot) {
  game = stageShot(shot, game);
  // A staged end shot that died on the way is still a real outcome; keep it as the end screen.
  if (game.phase === 'end' || shot === 'start') {
    // Nothing more to do: the staged state is the screenshot.
  }
}
render(game);

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
    event.preventDefault();
  }
  const result = keyAction(game, event.code, event.key);
  if (result === 'restart') {
    game = restart(game);
    render(game);
  } else if (result === 'new-seed') {
    game = restart(game, (Date.now() % 90000) + 1);
    render(game);
  } else if (result === 'changed') {
    render(game);
  }
});

document.getElementById('choices').addEventListener('click', (event) => {
  const button = event.target.closest('[data-choice]');
  if (!button || game.phase !== 'encounter') return;
  const n = game.encounter.options.findIndex((opt) => opt.id === button.dataset.choice) + 1;
  if (n > 0) {
    keyAction(game, '', String(n));
    render(game);
  }
});

document.getElementById('overlay-title').addEventListener('click', () => {
  if (game.phase === 'title') {
    keyAction(game, '', 'Enter');
    render(game);
  }
});
document.getElementById('overlay-end').addEventListener('click', (event) => {
  if (event.target.closest('[data-restart]')) {
    game = restart(game);
    render(game);
  }
});

// For the playthrough test and for debugging: the live run, reachable from the console.
window.__game = game;
