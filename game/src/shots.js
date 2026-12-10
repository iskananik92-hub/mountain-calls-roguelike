// The screenshot scenes behind ?shot=start|play|return|end. Each one plays the real rules
// forward from a fresh run for a fixed script, steered by a simple autopilot (pathfind to
// the gear, then to the exit, then to the quest's target), so every frame is what a real
// game looks like and the same seed always gives the same frame. Nothing here is staged
// by hand: the scenes are reached by playing.

import { GRID, TILE } from './config.js';
import { chooseEncounter, createGame, interact, move, startRun } from './engine.js';
import { findPath, isCreature, isWalkable, tileAt } from './world.js';

const GEAR_GLYPHS = new Set([TILE.rope, TILE.axe, TILE.lantern, TILE.torch, TILE.rations]);
const MAX_STEPS = 4000;

/** The first step of a path from the player to a tile, or null when there is none. */
function stepToward(game, to, throughCreatures) {
  const region = game.world.regions[game.regionIndex];
  const path = findPath(region, game.player, to, throughCreatures);
  if (!path || path.length < 2) return null;
  return { dx: path[1].x - game.player.x, dy: path[1].y - game.player.y };
}

function scanFor(game, glyphs) {
  const region = game.world.regions[game.regionIndex];
  const found = [];
  for (let y = 0; y < GRID.rows; y += 1) {
    for (let x = 0; x < GRID.cols; x += 1) {
      if (glyphs.has(region.grid[y][x])) found.push({ x, y });
    }
  }
  return found;
}

/** Resolve an open encounter the safe way: gear first, then the axe, then a retreat. */
function settleEncounter(game) {
  const enc = game.encounter;
  if (!enc) return;
  const pick = ['torch', 'lantern', 'rope', 'lure', 'terrain', 'fight', 'flee']
    .map((id) => enc.options.find((o) => o.id === id))
    .find(Boolean);
  chooseEncounter(game, pick ? pick.id : enc.options[0].id);
}

/** Walk until the player stands on `to` (same region), or the run ends. With
 * `stopOnEncounter`, an opened encounter is left open instead of settled — that is how
 * the play screenshot keeps its choice modal on screen. */
function walkTo(game, to, throughCreatures, stopOnEncounter) {
  for (let i = 0; i < MAX_STEPS; i += 1) {
    if (game.phase === 'end') return false;
    if (game.phase === 'encounter') {
      if (stopOnEncounter) return false;
      settleEncounter(game);
      continue;
    }
    if (game.player.x === to.x && game.player.y === to.y) return true;
    const step = stepToward(game, to, throughCreatures);
    if (!step) return false;
    move(game, step.dx, step.dy);
  }
  return game.player.x === to.x && game.player.y === to.y;
}

/** Walk to the region's east exit (or west exit) and cross it. */
function crossTo(game, toEast) {
  const region = game.world.regions[game.regionIndex];
  const edge = toEast ? { x: GRID.cols - 1, y: region.exitRow } : { x: 0, y: region.exitRow };
  for (let i = 0; i < MAX_STEPS; i += 1) {
    if (game.phase === 'end') return false;
    if (game.phase === 'encounter') {
      settleEncounter(game);
      continue;
    }
    const from = game.regionIndex;
    // Already standing on the exit (a storm shove can leave the player there): step
    // one tile back inside first, then walk back onto it to cross.
    if (game.player.x === edge.x && game.player.y === edge.y) {
      move(game, toEast ? -1 : 1, 0);
      continue;
    }
    const step = stepToward(game, edge, false);
    if (!step) return false;
    move(game, step.dx, step.dy);
    if (game.regionIndex !== from) return true;
  }
  return false;
}

/** Pick up every piece of gear lying in the current region. */
function collectGear(game) {
  for (let round = 0; round < 6; round += 1) {
    const gear = scanFor(game, GEAR_GLYPHS);
    if (gear.length === 0) return;
    // Nearest first, so the walk is short and never loops.
    gear.sort((a, b) => Math.abs(a.x - game.player.x) + Math.abs(a.y - game.player.y)
      - (Math.abs(b.x - game.player.x) + Math.abs(b.y - game.player.y)));
    if (!walkTo(game, gear[0], false)) return;
  }
}

/** Climb from the current region to `targetRegion`, collecting gear on the way. */
function climbTo(game, targetRegion) {
  while (game.regionIndex < targetRegion) {
    if (game.phase === 'end') return false;
    collectGear(game);
    if (!crossTo(game, true)) return false;
  }
  return true;
}

/** Walk back down to `targetRegion` (westward), through the changed pass. */
function descendTo(game, targetRegion) {
  while (game.regionIndex > targetRegion) {
    if (game.phase === 'end') return false;
    if (game.phase === 'encounter') {
      settleEncounter(game);
      continue;
    }
    if (!crossTo(game, false)) return false;
  }
  return true;
}

/** Finish the quest, whatever it is: relic taken, curse broken at the altar, beast driven off. */
function finishQuest(game) {
  const quest = game.quest;
  if (!climbTo(game, quest.targetRegion)) return false;
  collectGear(game);
  if (quest.id === 'relic' || quest.id === 'beast') {
    const targets = scanFor(game, new Set([quest.targetGlyph]));
    if (targets.length === 0) return false;
    // Step onto the target: for the beast that means bumping it, which opens the boss fight.
    const target = targets[0];
    if (quest.id === 'beast') {
      if (!walkTo(game, { x: target.x, y: target.y }, true)) return false;
      if (game.phase === 'encounter') settleEncounter(game);
      return game.quest.status === 'done';
    }
    return walkTo(game, target, false) && game.quest.status === 'done';
  }
  // Curse: stand on the altar and act (X), with the lantern carried.
  const altar = scanFor(game, new Set([TILE.altar]));
  if (altar.length === 0) return false;
  if (!walkTo(game, altar[0], false)) return false;
  interact(game);
  return game.quest.status === 'done';
}

/**
 * Set `game` to the named scene (start, play, return or end) and return the screen to draw.
 * Start is the title over the fresh pass; play stops at the first ordinary encounter with
 * its choices open; return stops two regions down the changed pass; end walks all the way
 * home and shows the run's outcome.
 */
export function stageShot(name, game) {
  if (name === 'start') return game;
  startRun(game);
  if (name === 'play') {
    // Climb to the Pinewood, take its gear, then walk straight into the nearest wolf so
    // the encounter and its real choices are open on screen.
    if (!climbTo(game, 1)) return game;
    collectGear(game);
    const creatures = scanFor(game, new Set([TILE.wolf, TILE.goat, TILE.crow, TILE.spider]));
    if (creatures.length > 0) {
      creatures.sort((a, b) => Math.abs(a.x - game.player.x) + Math.abs(a.y - game.player.y)
        - (Math.abs(b.x - game.player.x) + Math.abs(b.y - game.player.y)));
      // Stop with the encounter open: the modal and its choices are the screenshot.
      walkTo(game, creatures[0], true, true);
    }
    return game;
  }
  if (!finishQuest(game)) return game;
  if (name === 'return') {
    descendTo(game, Math.max(0, game.quest.targetRegion - 2));
    return game;
  }
  // End: walk the whole changed pass home; entering the Trailhead ends the run in victory.
  descendTo(game, 0);
  return game;
}

export { createGame };
