// The seed's one quest. Exactly one quest is set per run, and the clue it gives is true:
// it names the region and the landmark where the quest's target really is. A run that
// follows its clue finishes; a run that ignores it wanders.

import { QUESTS, REGIONS, TILE } from './config.js';
import { makeRng, pick } from './random.js';

/** Choose the run's quest from the seed. Seed 1 is the relic, so the cover shows it. */
export function questForSeed(seed) {
  const rng = makeRng(seed * 104729 + 7);
  const id = pick(rng, ['relic', 'curse', 'beast']);
  const base = QUESTS[id];
  const target = REGIONS[base.targetRegion];
  let clue;
  if (id === 'relic') {
    clue = `The Sun Relic sleeps in the Relic Vault — region ${base.targetRegion + 1} of 9, behind the carved doors.`;
  } else if (id === 'curse') {
    clue = `The curse breaks at the Old Shrine altar — region ${base.targetRegion + 1} of 9. Bring lamplight; the dark will not break it.`;
  } else {
    clue = `The Summit Beast holds the Summit — region ${base.targetRegion + 1} of 9. It fears fire; a torch turns it.`;
  }
  return {
    id,
    verb: base.verb,
    targetRegion: base.targetRegion,
    targetGlyph: base.targetGlyph,
    targetName: base.targetName,
    targetRegionName: target.name,
    intro: base.intro,
    clue,
    status: 'active',
  };
}

/** Put the quest's target on the map. The relic and the beast are tiles to reach; the altar is already built into the shrine. */
export function placeQuestTarget(world, quest) {
  const region = world.regions[quest.targetRegion];
  if (quest.id === 'relic') {
    // The vault's far east corner, past the carved doors.
    for (let x = 60; x >= 40; x -= 1) {
      for (let y = 3; y <= 18; y += 1) {
        if (region.grid[y][x] === TILE.floor) {
          region.grid[y][x] = TILE.relic;
          return { x, y };
        }
      }
    }
    region.grid[10][58] = TILE.relic;
    return { x: 58, y: 10 };
  }
  if (quest.id === 'beast') {
    // The summit's far east, where the beast dens.
    for (let x = 60; x >= 45; x -= 1) {
      for (let y = 3; y <= 18; y += 1) {
        if (region.grid[y][x] === TILE.floor) {
          region.grid[y][x] = TILE.beast;
          return { x, y };
        }
      }
    }
    region.grid[10][58] = TILE.beast;
    return { x: 58, y: 10 };
  }
  // Curse: the altar tile is already in the shrine, at the court's centre.
  return { x: 32, y: 11 };
}

/**
 * What stepping onto (or acting at) a tile does for the quest. Returns a message for the
 * log, or null when the tile is not the quest's target. The curse needs the lantern and an
 * explicit act (key X) at the altar; the relic is taken by stepping on it; the beast is
 * met as a boss encounter when bumped.
 */
export function questAtTile(state, tile, acted) {
  const quest = state.quest;
  if (quest.status !== 'active') return null;
  if (quest.id === 'relic' && tile === TILE.relic) {
    quest.status = 'done';
    return 'You lift the Sun Relic. It is warm as a coal — and the mountain notices.';
  }
  if (quest.id === 'curse' && tile === TILE.altar) {
    if (!acted) return 'The altar waits. Press X to break the curse — lamplight is needed.';
    if (!state.gear.includes('lantern')) {
      return 'You speak the words, but the dark swallows them. The curse needs lamplight.';
    }
    quest.status = 'done';
    return 'Lantern light catches the altar. The curse breaks like ice — the bell rings once.';
  }
  return null;
}
