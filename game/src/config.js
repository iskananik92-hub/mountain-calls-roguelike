// Every tuning number, name and colour in one place. The game is a 64x22 ASCII grid per
// region; the renderer scales the text to the window, so no rule below depends on screen size.

export const GRID = { cols: 64, rows: 22 };
export const REGION_COUNT = 9;
export const PLAYER_MAX_HP = 20;

/** The seed the screenshots and the default run use. Any positive integer is a seed. */
export const DEFAULT_SEED = 1;

/** One region per step of the climb, in the order the pass runs through them. */
export const REGIONS = [
  { name: 'Trailhead', theme: 'meadow', blurb: 'The path begins among dry grass and waystones.' },
  { name: 'Pinewood', theme: 'forest', blurb: 'Tall pines shut out the sky. Something moves between the trunks.' },
  { name: 'Scree Slope', theme: 'scree', blurb: 'Loose stone underfoot. The slope has already fallen once.' },
  { name: 'Rope Bridge', theme: 'bridge', blurb: 'A rope bridge sways over a black gorge.' },
  { name: 'Ice Cave', theme: 'cave', blurb: 'Blue dark. Your breath comes back as frost.' },
  { name: 'Storm Ridge', theme: 'ridge', blurb: 'The wind owns this ridge. It shoves.' },
  { name: 'Old Shrine', theme: 'shrine', blurb: 'A shrine older than the pass, its bell still.' },
  { name: 'Relic Vault', theme: 'vault', blurb: 'Carved doors, cold air, and something kept.' },
  { name: 'Summit', theme: 'summit', blurb: 'The top of the world. The mountain is listening.' },
];

/** Tile glyphs. Everything is plain ASCII, drawn in code; no art files exist. */
export const TILE = {
  floor: '.',
  grass: ',',
  wall: '#',
  tree: 'T',
  boulder: 'O',
  rockfall: '^',
  ice: '~',
  bridge: '=',
  chasm: ' ',
  exitWest: '<',
  exitEast: '>',
  player: '@',
  relic: '*',
  altar: 'A',
  beast: 'B',
  wolf: 'w',
  crow: 'e',
  spider: 's',
  goat: 'g',
  rope: 'r',
  axe: 'a',
  lantern: 'l',
  torch: 't',
  rations: 'f',
};

/** Gear, what it is for, and where the pass first hides it. */
export const GEAR = {
  rope: { name: 'Rope', glyph: 'r', use: 'Cross the rope bridge safely; snare a creature.' },
  axe: { name: 'Ice-axe', glyph: 'a', use: 'Walk ice without slipping; win a fight outright.' },
  lantern: { name: 'Lantern', glyph: 'l', use: 'Light the Ice Cave; break the curse at the altar.' },
  torch: { name: 'Torch', glyph: 't', use: 'Scare off wolves and the beast; light dark corners.' },
  rations: { name: 'Rations', glyph: 'f', use: 'Lure a creature onto a hazard.' },
};

/** Where each piece of gear first appears (region index, 0-based). */
export const GEAR_HOME = { torch: 0, rope: 1, rations: 1, axe: 2, lantern: 3 };

/** The three quests a seed can set. Exactly one is chosen per run. */
export const QUESTS = {
  relic: {
    id: 'relic',
    verb: 'Recover the relic',
    targetRegion: 7,
    targetGlyph: '*',
    targetName: 'the Sun Relic',
    intro: 'A relic was left in the vault and the mountain will not let the pass rest until it is carried out.',
  },
  curse: {
    id: 'curse',
    verb: 'Break the curse',
    targetRegion: 6,
    targetGlyph: 'A',
    targetName: 'the Old Shrine altar',
    intro: 'A curse hangs over the pass. Only lamplight at the old altar can break it.',
  },
  beast: {
    id: 'beast',
    verb: 'Drive out the beast',
    targetRegion: 8,
    targetGlyph: 'B',
    targetName: 'the Summit Beast',
    intro: 'A beast has made the summit its own and the pass is closed while it hunts.',
  },
};

/** Ordinary creatures: what they are, how hard they hit, and what scares them. */
export const CREATURES = {
  w: { name: 'Grey Wolf', glyph: 'w', hp: 6, hit: 4, scaredBy: 'torch', lure: true },
  e: { name: 'Storm Crow', glyph: 'e', hp: 4, hit: 3, scaredBy: 'torch', lure: true },
  s: { name: 'Cave Spider', glyph: 's', hp: 5, hit: 3, scaredBy: 'lantern', lure: true },
  g: { name: 'Rock Goat', glyph: 'g', hp: 3, hit: 2, scaredBy: null, lure: true },
  B: { name: 'Summit Beast', glyph: 'B', hp: 14, hit: 6, scaredBy: 'torch', lure: false },
};

/** Damage and odds, all in one place so a balance pass touches one file. */
export const RULES = {
  rockfallDamage: 3,
  bridgeDamageNoRope: 6,
  slipChanceNoAxe: 0.34,
  slipDamage: 1,
  fightBareWinChance: 0.5,
  fightBareLoseHp: 6,
  fightAxeLoseHp: 2,
  fleeSuccess: 0.8,
  fleeFailHp: 3,
  stormPushEveryTurns: 4,
  stormPushHp: 0,
  returnRockfallCount: 14,
  returnCreatureSpawns: 2,
};

export const PALETTE = {
  backdrop: '#0d1117',
  panel: '#161b22',
  panelBorder: '#30363d',
  text: '#e6edf3',
  muted: '#8b949e',
  accent: '#e3b341',
  player: '#ffd60a',
  creature: '#ff7b72',
  beast: '#ff9e64',
  gear: '#7ee787',
  quest: '#ffdf5d',
  hazard: '#ffa657',
  ice: '#79c0ff',
  bridge: '#d2a679',
  exit: '#f0f6fc',
  wall: '#6e7681',
  floor: '#9da7b3',
  tree: '#3fb950',
  boulder: '#8b949e',
  logGood: '#7ee787',
  logBad: '#ff7b72',
  logInfo: '#a5d6ff',
};

export const FONT = '"Courier New", Courier, monospace';
