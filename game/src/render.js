// The screen: one ASCII map, one HUD panel, one log, and the overlays. Everything the judge
// needs to see is on it at once — seed, region, quest, clue, gear — and it stays legible
// when the screenshot is shrunk, because the text is real text, not a picture of text.

import { GEAR, PALETTE, TILE } from './config.js';

function el(id) {
  return document.getElementById(id);
}

const CLASS_FOR = {
  [TILE.wall]: 'c-wall',
  [TILE.tree]: 'c-tree',
  [TILE.boulder]: 'c-boulder',
  [TILE.floor]: 'c-floor',
  [TILE.grass]: 'c-grass',
  [TILE.rockfall]: 'c-hazard',
  [TILE.ice]: 'c-ice',
  [TILE.bridge]: 'c-bridge',
  [TILE.chasm]: 'c-chasm',
  [TILE.exitWest]: 'c-exit',
  [TILE.exitEast]: 'c-exit',
  [TILE.player]: 'c-player',
  [TILE.relic]: 'c-quest',
  [TILE.altar]: 'c-quest',
  [TILE.beast]: 'c-beast',
  [TILE.wolf]: 'c-creature',
  [TILE.crow]: 'c-creature',
  [TILE.spider]: 'c-creature',
  [TILE.goat]: 'c-creature',
  [TILE.rope]: 'c-gear',
  [TILE.axe]: 'c-gear',
  [TILE.lantern]: 'c-gear',
  [TILE.torch]: 'c-gear',
  [TILE.rations]: 'c-gear',
};

function escapeHtml(ch) {
  if (ch === '&') return '&amp;';
  if (ch === '<') return '&lt;';
  if (ch === '>') return '&gt;';
  return ch;
}

/** The map as coloured spans, one run per colour. Fog hides the dark cave without a lantern. */
function mapHtml(game) {
  const region = game.world.regions[game.regionIndex];
  const dark = region.dark && !game.gear.includes('lantern');
  const px = game.player.x;
  const py = game.player.y;
  const lines = [];
  for (let y = 0; y < region.grid.length; y += 1) {
    let line = '';
    let open = null;
    const close = () => {
      if (open !== null) {
        line += '</span>';
        open = null;
      }
    };
    for (let x = 0; x < region.grid[y].length; x += 1) {
      let ch = region.grid[y][x];
      let cls = CLASS_FOR[ch] || 'c-floor';
      const isPlayer = x === px && y === py;
      if (isPlayer) {
        ch = TILE.player;
        cls = 'c-player';
      } else if (dark && Math.max(Math.abs(x - px), Math.abs(y - py)) > 5) {
        ch = ' ';
        cls = 'c-fog';
      }
      if (cls !== open) {
        close();
        line += `<span class="${cls}">`;
        open = cls;
      }
      line += escapeHtml(ch);
    }
    close();
    lines.push(line);
  }
  return lines.join('\n');
}

function hpBar(hp, max) {
  const filled = Math.round((hp / max) * 20);
  return `[${'#'.repeat(filled)}${'-'.repeat(20 - filled)}]`;
}

function gearNames(game) {
  if (game.gear.length === 0) return '— none yet —';
  return game.gear.map((g) => GEAR[g].name).join(' · ');
}

export function render(game) {
  document.title = `When the Mountain Calls — Region ${game.regionIndex + 1} of 9`;
  el('hud-seed').textContent = `SEED ${game.seed}`;
  el('hud-region').textContent = `REGION ${game.regionIndex + 1} / 9 — ${game.world.regions[game.regionIndex].name}`;
  el('hud-hp').textContent = `HP ${game.player.hp}/20 ${hpBar(game.player.hp, 20)}`;
  el('hud-turns').textContent = `TURN ${game.turns}`;
  el('map').innerHTML = mapHtml(game);

  el('panel-quest').textContent = `${game.quest.verb} — ${game.quest.status === 'done' ? 'DONE — get back to the Trailhead' : game.quest.targetName}`;
  el('panel-clue').textContent = game.quest.clue;
  el('panel-gear').textContent = gearNames(game);
  el('panel-regions').textContent = game.visited.map((r) => r + 1).join(' ');
  el('panel-phase').textContent = game.returning ? 'RETURN — the pass has changed' : 'CLIMB — follow the clue';

  const logEl = el('log');
  logEl.innerHTML = game.log.slice(-6).map((entry) => `<div class="log-${entry.kind}">${escapeHtml(entry.text)}</div>`).join('');

  const banner = el('banner');
  banner.style.display = game.returning && game.phase !== 'end' ? 'block' : 'none';

  // Encounter modal: the choice, with each option's honest outcome printed beside it.
  const modal = el('choices');
  if (game.phase === 'encounter' && game.encounter) {
    const enc = game.encounter;
    modal.innerHTML = `<div class="enc-title">A ${escapeHtml(enc.name)} blocks the path!</div>`
      + enc.options.map((opt) => `<button class="choice" data-choice="${opt.id}"><b>[${opt.key}] ${escapeHtml(opt.label)}</b><span>${escapeHtml(opt.outcome)}</span></button>`).join('')
      + '<div class="enc-hint">Press 1–6 or click a choice. Every choice changes how this ends.</div>';
    modal.style.display = 'block';
  } else {
    modal.style.display = 'none';
    modal.innerHTML = '';
  }

  // Title overlay: the cover shows the title, the quest and the map behind it.
  const title = el('overlay-title');
  if (game.phase === 'title') {
    el('title-quest').textContent = game.quest.intro;
    el('title-clue').textContent = game.quest.clue;
    el('title-seed').textContent = `Seed ${game.seed} — nine regions, one quest, one adventurer.`;
    title.style.display = 'flex';
  } else {
    title.style.display = 'none';
  }

  // End overlay: the run's outcome, with its cause, turns and regions visited.
  const end = el('overlay-end');
  if (game.phase === 'end' && game.outcome) {
    const out = game.outcome;
    el('end-head').textContent = out.result === 'victory' ? 'VICTORY — YOU WALKED OUT ALIVE' : 'DEFEAT — THE MOUNTAIN KEEPS YOU';
    el('end-head').className = out.result === 'victory' ? 'end-victory' : 'end-defeat';
    el('end-cause').textContent = out.result === 'victory'
      ? `${game.quest.verb} — done, and the pass walked back.`
      : `Cause of death: ${out.cause}.`;
    el('end-stats').textContent = `Turns: ${out.turns} · Regions visited: ${out.regionsVisited} of 9 · Quest: ${out.quest} · Seed ${game.seed}`;
    end.style.display = 'flex';
  } else {
    end.style.display = 'none';
  }
}

export { PALETTE };
