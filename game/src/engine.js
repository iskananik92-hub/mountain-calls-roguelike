// The game itself, with no DOM in it: state, turns, hazards, gear, encounters, the quest,
// the changed pass, and death and victory. main.js wires this to the screen and the keys;
// shots.js and the Node playthrough test drive it directly, so what they prove is what
// the browser plays.

import { GRID, PLAYER_MAX_HP, RULES, TILE } from './config.js';
import { makeRng } from './random.js';
import { applyReturnChanges, buildWorld, entryPoint, findPath, isCreature, isWalkable, setTile, tileAt } from './world.js';
import { buildEncounter, resolveEncounter } from './encounters.js';
import { placeQuestTarget, questAtTile, questForSeed } from './quest.js';

export function createGame(seed) {
  const world = buildWorld(seed);
  const quest = questForSeed(seed);
  const questTarget = placeQuestTarget(world, quest);
  const region = world.regions[0];
  const game = {
    seed,
    rng: makeRng(seed * 2654435761 + 97),
    world,
    quest,
    questTarget,
    regionIndex: 0,
    player: { x: 2, y: region.exitRow, hp: PLAYER_MAX_HP },
    gear: [],
    turns: 0,
    visited: [0],
    phase: 'title',
    returning: false,
    outcome: null,
    log: [],
    encounter: null,
    stormIn: RULES.stormPushEveryTurns,
    lastHarm: '',
  };
  log(game, `${quest.verb} — ${quest.intro}`, 'info');
  log(game, `Clue: ${quest.clue}`, 'info');
  return game;
}

export function log(game, text, kind) {
  game.log.push({ text, kind: kind || 'info' });
  if (game.log.length > 40) game.log.shift();
}

export function startRun(game) {
  game.phase = 'play';
  log(game, 'You step onto the trail. The mountain is waiting.', 'info');
}

function hurt(game, amount, cause) {
  game.player.hp -= amount;
  game.lastHarm = cause;
  if (game.player.hp <= 0) {
    game.player.hp = 0;
    endRun(game, 'defeat', cause);
  }
}

function endRun(game, result, cause) {
  game.phase = 'end';
  game.outcome = {
    result,
    cause,
    turns: game.turns,
    regionsVisited: game.visited.length,
    quest: game.quest.status,
  };
  if (result === 'victory') {
    log(game, 'You walk out of the pass, alive, the quest done.', 'good');
  } else {
    log(game, `You died — ${cause}. The mountain keeps you.`, 'bad');
  }
}

/** The quest is done: the pass changes behind you, and home is the only way out. */
function completeQuest(game, message) {
  game.quest.status = 'done';
  game.returning = true;
  log(game, message, 'good');
  const changes = applyReturnChanges(game.world, game.rng);
  for (const change of changes) log(game, change, 'bad');
  log(game, 'THE PASS HAS CHANGED. Walk back to the Trailhead to finish the run.', 'bad');
}

function pickUp(game, tile) {
  const gearMap = {
    [TILE.rope]: 'rope',
    [TILE.axe]: 'axe',
    [TILE.lantern]: 'lantern',
    [TILE.torch]: 'torch',
    [TILE.rations]: 'rations',
  };
  const gear = gearMap[tile];
  if (!gear) return false;
  if (!game.gear.includes(gear)) {
    game.gear.push(gear);
    const names = { rope: 'Rope', axe: 'Ice-axe', lantern: 'Lantern', torch: 'Torch', rations: 'Rations' };
    log(game, `Picked up ${names[gear]}.`, 'good');
  }
  return true;
}

function stormPush(game) {
  const region = game.world.regions[game.regionIndex];
  if (!region.storm) return;
  const every = region.storm >= 2 ? 2 : RULES.stormPushEveryTurns;
  game.stormIn -= 1;
  if (game.stormIn > 0) return;
  game.stormIn = every;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const [dx, dy] = dirs[Math.floor(game.rng() * dirs.length)];
  const nx = game.player.x + dx;
  const ny = game.player.y + dy;
  if (isWalkable(tileAt(region, nx, ny)) && !isCreature(tileAt(region, nx, ny))) {
    game.player.x = nx;
    game.player.y = ny;
    log(game, 'The wind shoves you sideways.', 'bad');
  }
  // The wind can shove the player onto an exit tile; standing on one crosses, however
  // the player got there — otherwise a shove onto '<' would strand the run.
  settlePosition(game);
}

/** Cross when the player is standing on an exit, however they got there. */
function settlePosition(game) {
  if (game.phase !== 'play') return;
  const region = game.world.regions[game.regionIndex];
  const tile = tileAt(region, game.player.x, game.player.y);
  if (tile === TILE.exitEast && game.regionIndex < 8) crossRegion(game, true);
  else if (tile === TILE.exitWest && game.regionIndex > 0) crossRegion(game, false);
}

function crossRegion(game, toEast) {
  const next = game.regionIndex + (toEast ? 1 : -1);
  game.regionIndex = next;
  const region = game.world.regions[next];
  const point = entryPoint(region, toEast);
  game.player.x = point.x;
  game.player.y = point.y;
  if (!game.visited.includes(next)) game.visited.push(next);
  log(game, `Region ${next + 1} of 9 — ${region.name}. ${region.blurb}`, 'info');
  if (game.returning && next === 0) {
    endRun(game, 'victory', 'walked out of the pass with the quest done');
  }
}

/** One keyboard turn: a step in a direction. Blocked steps cost no turn. */
export function move(game, dx, dy) {
  if (game.phase !== 'play') return;
  const region = game.world.regions[game.regionIndex];
  const nx = game.player.x + dx;
  const ny = game.player.y + dy;
  const tile = tileAt(region, nx, ny);

  if (tile === TILE.wall || tile === TILE.tree || tile === TILE.boulder || tile === TILE.chasm) {
    return; // A bump against the mountain costs no turn.
  }
  if (isCreature(tile)) {
    game.encounter = buildEncounter(game, tile, nx, ny);
    game.phase = 'encounter';
    log(game, `A ${game.encounter.name} blocks the path!`, 'bad');
    return;
  }
  if (tile === TILE.exitEast || tile === TILE.exitWest) {
    const toEast = tile === TILE.exitEast;
    if (!toEast && game.regionIndex === 0) return;
    if (toEast && game.regionIndex === 8) return;
    game.turns += 1;
    crossRegion(game, toEast);
    return;
  }

  // Hazards bite before the step lands.
  if (tile === TILE.rockfall) {
    hurt(game, RULES.rockfallDamage, 'crushed under falling rock');
    log(game, `Rockfall! Loose stone comes down on you (${RULES.rockfallDamage} HP).`, 'bad');
    if (game.phase === 'end') return;
  }
  if (tile === TILE.bridge && !game.gear.includes('rope')) {
    hurt(game, RULES.bridgeDamageNoRope, 'fell from the rope bridge');
    log(game, `The bridge sways and a plank gives — you catch yourself, hurt (${RULES.bridgeDamageNoRope} HP). Rope would hold it steady.`, 'bad');
    if (game.phase === 'end') return;
  }
  if (tile === TILE.ice && !game.gear.includes('axe')) {
    if (game.rng() < RULES.slipChanceNoAxe) {
      game.turns += 1;
      hurt(game, RULES.slipDamage, 'slipped on the ice and cracked a rib');
      log(game, `You slip on the ice and go down (${RULES.slipDamage} HP). An ice-axe would bite.`, 'bad');
      stormPush(game);
      return;
    }
    log(game, 'You pick your way across the ice, carefully.', 'info');
  }

  game.player.x = nx;
  game.player.y = ny;
  game.turns += 1;

  // Gear is taken by stepping on it.
  if (pickUp(game, tile)) setTile(region, nx, ny, TILE.floor);

  // The quest's target, reached on foot.
  const questMessage = questAtTile(game, tile, false);
  if (questMessage) {
    log(game, questMessage, game.quest.status === 'done' ? 'good' : 'info');
    if (game.quest.status === 'done') completeQuest(game, 'The quest is done — now get out alive.');
  }
  stormPush(game);
}

/** The X key: act at the altar (or anywhere the quest asks for an act). */
export function interact(game) {
  if (game.phase !== 'play') return;
  const region = game.world.regions[game.regionIndex];
  const tile = tileAt(region, game.player.x, game.player.y);
  const message = questAtTile(game, tile, true);
  if (message) {
    game.turns += 1;
    log(game, message, game.quest.status === 'done' ? 'good' : 'info');
    if (game.quest.status === 'done') completeQuest(game, 'The quest is done — now get out alive.');
  } else {
    log(game, 'Nothing here answers you.', 'info');
  }
}

/** Resolve the open encounter with the chosen option. Costs one turn. */
export function chooseEncounter(game, choiceId) {
  if (game.phase !== 'encounter' || !game.encounter) return;
  const encounter = game.encounter;
  const region = game.world.regions[game.regionIndex];
  const result = resolveEncounter(game, encounter, choiceId);
  game.turns += 1;
  log(game, result.text, result.hp < 0 ? 'bad' : 'good');
  if (result.hp !== 0) hurt(game, -result.hp, `killed by a ${encounter.name}`);
  if (game.phase === 'end') return;
  if (result.creatureGone) {
    setTile(region, encounter.x, encounter.y, TILE.floor);
    if (encounter.isBeast && (choiceId === 'torch' || choiceId === 'fight')) {
      if (game.quest.id === 'beast' && game.quest.status === 'active') {
        completeQuest(game, 'The Summit Beast is driven off. The pass is open — now get out alive.');
      }
    }
  }
  if (result.playerBack) {
    // Step back the way the player came: one tile toward the west entry.
    const back = findPath(region, game.player, { x: 1, y: region.exitRow }, false);
    if (back && back.length > 1) {
      game.player.x = back[1].x;
      game.player.y = back[1].y;
    }
  }
  game.encounter = null;
  game.phase = 'play';
  stormPush(game);
}

/** Restart the same seed, or a new one. */
export function restart(game, seed) {
  return createGame(seed === undefined ? game.seed : seed);
}

export { findPath };
