// Ordinary encounters, and the real tactical choice inside them. Bumping a creature opens
// the choice; every option is computed from the run's actual state — the gear carried, the
// ground beside the creature — and each one changes the outcome: how much health it costs,
// whether the creature lives, and where the player ends up. No option is decoration.

import { CREATURES, RULES, TILE } from './config.js';
import { tileAt } from './world.js';

const HAZARDS = new Set([TILE.rockfall, TILE.ice, TILE.chasm]);

/** What stands beside the creature: a hazard to lure it onto, a boulder to corner it on. */
function surroundings(region, x, y) {
  let hazard = null;
  let boulder = false;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const ch = tileAt(region, x + dx, y + dy);
    if (HAZARDS.has(ch)) hazard = { x: x + dx, y: y + dy, ch };
    if (ch === TILE.boulder || ch === TILE.wall) boulder = true;
  }
  return { hazard, boulder };
}

/**
 * Build the encounter's choices. Fight and flee are always there; the rest appear only
 * when the run has earned them. Each choice carries its honest predicted outcome, shown
 * to the player before they pick.
 */
export function buildEncounter(state, glyph, x, y) {
  const creature = CREATURES[glyph];
  const region = state.world.regions[state.regionIndex];
  const { hazard, boulder } = surroundings(region, x, y);
  const has = (gear) => state.gear.includes(gear);
  const options = [];

  // Fight: the ice-axe turns it; bare hands are a gamble; the beast bare-handed is grim.
  const isBeast = glyph === TILE.beast;
  if (has('axe')) {
    options.push({
      id: 'fight', key: '1', label: 'Fight with the ice-axe',
      outcome: isBeast ? `You win, but the beast is strong — lose ${RULES.fightAxeLoseHp + 2} HP.` : `You win outright — lose ${RULES.fightAxeLoseHp} HP.`,
    });
  } else {
    const win = isBeast ? 25 : Math.round(RULES.fightBareWinChance * 100);
    const lose = isBeast ? RULES.fightBareLoseHp + 2 : RULES.fightBareLoseHp;
    options.push({
      id: 'fight', key: '1', label: 'Fight bare-handed',
      outcome: `${win}% to win. Lose and you take ${lose} HP.`,
    });
  }
  options.push({
    id: 'flee', key: '2', label: 'Flee back the way you came',
    outcome: `${Math.round(RULES.fleeSuccess * 100)}% to slip away. Fail and it bites you for ${RULES.fleeFailHp} HP.`,
  });
  // Gear: a torch routs what fears fire; a lantern blinds what lives in the dark; a rope snares.
  if (has('torch') && creature.scaredBy === 'torch') {
    options.push({
      id: 'torch', key: '3', label: 'Thrust the torch at it',
      outcome: isBeast ? 'Fire turns the beast — it gives ground, no HP lost.' : 'It fears the flame and bolts. No HP lost.',
    });
  }
  if (has('lantern') && creature.scaredBy === 'lantern') {
    options.push({
      id: 'lantern', key: '3', label: 'Blind it with the lantern',
      outcome: 'The light sears its dark eyes. It flees. No HP lost.',
    });
  }
  if (has('rope')) {
    options.push({
      id: 'rope', key: '4', label: 'Snare it with the rope',
      outcome: 'It is caught and cannot follow. No HP lost; the rope holds.',
    });
  }
  // Lure: only with rations, and only where a hazard stands beside the creature.
  if (has('rations') && hazard && creature.lure) {
    const hazardName = hazard.ch === TILE.rockfall ? 'the rockfall' : hazard.ch === TILE.ice ? 'the ice' : 'the gorge edge';
    options.push({
      id: 'lure', key: '5', label: `Lure it onto ${hazardName} with rations`,
      outcome: 'It chases the food and falls. It is gone. No HP lost; the rations are eaten.',
    });
  }
  // Terrain: only where a boulder or wall stands beside the creature.
  if (boulder && !isBeast) {
    options.push({
      id: 'terrain', key: '6', label: 'Corner it against the rocks',
      outcome: 'It has nowhere to run and gives up the path. Lose 1 HP from the scramble.',
    });
  }
  // Renumber keys in display order.
  options.forEach((opt, i) => { opt.key = String(i + 1); });
  return { glyph, name: creature.name, x, y, options, isBeast };
}

/**
 * Resolve a chosen option against the run's seeded stream. Returns what happened: the log
 * line, the HP change, whether the creature is gone, and whether the player stepped back.
 */
export function resolveEncounter(state, encounter, choiceId) {
  const rng = state.rng;
  const creature = CREATURES[encounter.glyph];
  const isBeast = encounter.isBeast;
  const dead = { creatureGone: true, playerBack: false, hp: 0, text: '' };

  if (choiceId === 'fight') {
    if (state.gear.includes('axe')) {
      const loss = isBeast ? RULES.fightAxeLoseHp + 2 : RULES.fightAxeLoseHp;
      dead.hp = -loss;
      dead.text = isBeast
        ? `The axe bites deep. The Summit Beast falls — you are bleeding (${loss} HP).`
        : `The ice-axe settles it in one clean blow. The ${creature.name} is down (${loss} HP).`;
      return dead;
    }
    const winChance = isBeast ? 0.25 : RULES.fightBareWinChance;
    if (rng() < winChance) {
      dead.hp = -2;
      dead.text = `Bare-handed and lucky — the ${creature.name} breaks off and runs (2 HP).`;
      return dead;
    }
    const loss = isBeast ? RULES.fightBareLoseHp + 2 : RULES.fightBareLoseHp;
    dead.hp = -loss;
    dead.creatureGone = false;
    dead.playerBack = true;
    dead.text = `It mauls you and drives you back (${loss} HP). The ${creature.name} still holds the path.`;
    return dead;
  }
  if (choiceId === 'flee') {
    if (rng() < RULES.fleeSuccess) {
      dead.playerBack = true;
      dead.text = `You slip away from the ${creature.name} and back down the path.`;
      return dead;
    }
    dead.hp = -RULES.fleeFailHp;
    dead.creatureGone = false;
    dead.playerBack = true;
    dead.text = `You turn to run and it catches your heel (${RULES.fleeFailHp} HP). You fall back, still hunted.`;
    return dead;
  }
  if (choiceId === 'torch') {
    dead.text = isBeast
      ? 'The torch flares. The Summit Beast shies from the fire and gives ground — the summit is yours to cross.'
      : `The torch flares and the ${creature.name} bolts into the dark.`;
    if (isBeast) dead.questBeastDriven = true;
    return dead;
  }
  if (choiceId === 'lantern') {
    dead.text = `The lantern's light sears the ${creature.name}'s eyes. It flees shrieking.`;
    return dead;
  }
  if (choiceId === 'rope') {
    dead.text = `The rope snares the ${creature.name}. It struggles, caught — the path is yours.`;
    return dead;
  }
  if (choiceId === 'lure') {
    state.gear = state.gear.filter((g) => g !== 'rations');
    dead.text = `You toss the rations past it. The ${creature.name} lunges after the food — and falls. It is gone.`;
    return dead;
  }
  if (choiceId === 'terrain') {
    dead.hp = -1;
    dead.text = `You drive the ${creature.name} against the rocks until it yields the path (1 HP).`;
    return dead;
  }
  dead.creatureGone = false;
  dead.text = 'You hesitate. Nothing changes.';
  return dead;
}
