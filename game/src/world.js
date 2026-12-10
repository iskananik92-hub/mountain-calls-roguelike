// The mountain pass: nine connected regions, built from one seed. Each region is a 64x22
// ASCII grid. Regions join west-to-east in a chain, so the climb is region 1 to 9 and the
// return is 9 back to 1. Nothing here touches the DOM; main.js owns the state, render.js
// owns the screen, and this file owns the ground.

import { GRID, REGIONS, TILE, GEAR_HOME, RULES } from './config.js';
import { int, makeRng } from './random.js';

const WALKABLE = new Set([
  TILE.floor, TILE.grass, TILE.rockfall, TILE.ice, TILE.bridge,
  TILE.exitWest, TILE.exitEast,
  TILE.rope, TILE.axe, TILE.lantern, TILE.torch, TILE.rations,
  TILE.relic, TILE.altar,
]);

export function isWalkable(ch) {
  return WALKABLE.has(ch);
}

/** Creatures stand on floor; they block movement and are met by bumping into them. */
export function isCreature(ch) {
  return ch === TILE.wolf || ch === TILE.crow || ch === TILE.spider || ch === TILE.goat || ch === TILE.beast;
}

export function tileAt(region, x, y) {
  if (x < 0 || y < 0 || x >= GRID.cols || y >= GRID.rows) return TILE.wall;
  return region.grid[y][x];
}

export function setTile(region, x, y, ch) {
  if (x < 0 || y < 0 || x >= GRID.cols || y >= GRID.rows) return;
  region.grid[y][x] = ch;
}

function blankGrid() {
  const grid = [];
  for (let y = 0; y < GRID.rows; y += 1) {
    const row = [];
    for (let x = 0; x < GRID.cols; x += 1) {
      const border = x === 0 || y === 0 || x === GRID.cols - 1 || y === GRID.rows - 1;
      row.push(border ? TILE.wall : TILE.floor);
    }
    grid.push(row);
  }
  return grid;
}

/** A random interior floor tile, never on an exit row's ends or the player's start. */
function freeTile(rng, region, avoid) {
  for (let tries = 0; tries < 400; tries += 1) {
    const x = int(rng, 2, GRID.cols - 3);
    const y = int(rng, 2, GRID.rows - 3);
    if (region.grid[y][x] !== TILE.floor) continue;
    if (avoid && avoid.some(([ax, ay]) => ax === x && ay === y)) continue;
    return { x, y };
  }
  return { x: 3, y: 3 };
}

/** Breadth-first search over walkable tiles. Returns the list of steps, or null. */
export function findPath(region, from, to, passThroughCreatures) {
  const key = (x, y) => `${x},${y}`;
  const prev = new Map();
  const queue = [{ x: from.x, y: from.y }];
  prev.set(key(from.x, from.y), null);
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) {
      const path = [];
      let node = cur;
      while (node) {
        path.unshift({ x: node.x, y: node.y });
        node = prev.get(key(node.x, node.y));
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (prev.has(key(nx, ny))) continue;
      const ch = tileAt(region, nx, ny);
      if (!isWalkable(ch) && !(passThroughCreatures && isCreature(ch))) continue;
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** Carve a flat corridor at `row` so west and east exits always connect. */
function carveCorridor(region, row) {
  for (let x = 1; x < GRID.cols - 1; x += 1) {
    const ch = region.grid[row][x];
    if (ch === TILE.wall || ch === TILE.tree || ch === TILE.boulder || ch === TILE.rockfall) {
      region.grid[row][x] = TILE.floor;
    }
  }
}

function scatter(rng, region, glyph, count, avoid) {
  for (let i = 0; i < count; i += 1) {
    const spot = freeTile(rng, region, avoid);
    region.grid[spot.y][spot.x] = glyph;
  }
}

function buildRegion(rng, index) {
  const info = REGIONS[index];
  const region = {
    index,
    name: info.name,
    theme: info.theme,
    blurb: info.blurb,
    grid: blankGrid(),
    exitRow: int(rng, 8, 14),
    storm: 0,
    dark: false,
    gorgeCols: null,
    bridgeRows: null,
    fordRows: null,
  };
  const exitRow = region.exitRow;

  // Theme dressing, seeded per region. Grass tufts texture the open ground so the map
  // reads as a place at a glance instead of an empty field of dots.
  if (info.theme === 'meadow') {
    scatter(rng, region, TILE.grass, 70, []);
    scatter(rng, region, TILE.boulder, 5, []);
  }
  if (info.theme === 'forest') {
    scatter(rng, region, TILE.grass, 50, []);
    for (let i = 0; i < 42; i += 1) {
      const cx = int(rng, 3, GRID.cols - 4);
      const cy = int(rng, 3, GRID.rows - 4);
      if (region.grid[cy][cx] === TILE.floor) region.grid[cy][cx] = TILE.tree;
    }
  }
  if (info.theme === 'scree') {
    for (let i = 0; i < 16; i += 1) {
      const spot = freeTile(rng, region, []);
      region.grid[spot.y][spot.x] = TILE.rockfall;
    }
    scatter(rng, region, TILE.boulder, 8, []);
  }
  if (info.theme === 'cave') {
    region.dark = true;
    for (let i = 0; i < 10; i += 1) {
      const spot = freeTile(rng, region, []);
      region.grid[spot.y][spot.x] = TILE.ice;
    }
    scatter(rng, region, TILE.boulder, 10, []);
  }
  if (info.theme === 'ridge') {
    region.storm = 1;
    scatter(rng, region, TILE.grass, 30, []);
    scatter(rng, region, TILE.boulder, 10, []);
  }
  if (info.theme === 'summit') {
    scatter(rng, region, TILE.grass, 40, []);
    scatter(rng, region, TILE.boulder, 6, []);
  }
  if (info.theme === 'shrine') {
    // A low wall ring around the altar court, with gaps on the west and east.
    const cy = 11;
    for (let x = 26; x <= 38; x += 1) {
      region.grid[6][x] = TILE.wall;
      region.grid[16][x] = TILE.wall;
    }
    for (let y = 6; y <= 16; y += 1) {
      region.grid[y][26] = TILE.wall;
      region.grid[y][38] = TILE.wall;
    }
    region.grid[cy][26] = TILE.floor;
    region.grid[cy][38] = TILE.floor;
    region.grid[11][32] = TILE.altar;
  }
  if (info.theme === 'vault') {
    // Carved door pillars: wall teeth with gaps, so the vault reads as a ruin, not a maze.
    for (let x = 14; x <= 50; x += 6) {
      for (let y = 3; y <= 18; y += 1) {
        if (y % 5 !== 0) region.grid[y][x] = TILE.wall;
      }
    }
  }

  // The gorge in the bridge region: a vertical band of chasm crossed by one rope bridge.
  if (info.theme === 'bridge') {
    const g0 = int(rng, 28, 34);
    region.gorgeCols = [g0, g0 + 3];
    const bRow = int(rng, 8, 14);
    region.bridgeRows = [bRow - 1, bRow, bRow + 1];
    for (let y = 1; y < GRID.rows - 1; y += 1) {
      for (let x = g0; x <= g0 + 3; x += 1) region.grid[y][x] = TILE.chasm;
    }
    for (const y of region.bridgeRows) {
      for (let x = g0; x <= g0 + 3; x += 1) region.grid[y][x] = TILE.bridge;
    }
    region.exitRow = bRow;
  }

  // Exits: west on the first region's east only; every region but the last has an east exit.
  if (index > 0) region.grid[region.exitRow][0] = TILE.exitWest;
  if (index < REGIONS.length - 1) region.grid[region.exitRow][GRID.cols - 1] = TILE.exitEast;

  // The corridor guarantees the climb is never a dead end: a flat row from west to east.
  // In the bridge region the corridor is the bridge row itself.
  carveCorridor(region, region.exitRow);
  if (info.theme === 'bridge') {
    for (const y of region.bridgeRows) {
      for (let x = region.gorgeCols[0]; x <= region.gorgeCols[1]; x += 1) {
        region.grid[y][x] = TILE.bridge;
      }
    }
  }
  // Re-assert the exits after carving (the corridor touches the edge columns).
  if (index > 0) region.grid[region.exitRow][0] = TILE.exitWest;
  if (index < REGIONS.length - 1) region.grid[region.exitRow][GRID.cols - 1] = TILE.exitEast;
  return region;
}

const CREATURE_PLAN = [
  [{ g: 'g', n: 1 }],
  [{ g: 'w', n: 2 }],
  [{ g: 'g', n: 1 }, { g: 'w', n: 1 }],
  [{ g: 'e', n: 1 }],
  [{ g: 's', n: 2 }],
  [{ g: 'e', n: 2 }],
  [{ g: 's', n: 1 }],
  [{ g: 'w', n: 1 }, { g: 's', n: 1 }],
  [],
];

/** Build the whole pass from one seed: regions, gear, creatures, exits. */
export function buildWorld(seed) {
  // One private stream for layout, so gameplay rolls later never shift the map.
  const rng = makeRng(seed * 7919 + 13);
  const world = { seed, regions: [], changed: false };
  for (let i = 0; i < REGIONS.length; i += 1) world.regions.push(buildRegion(rng, i));

  // Gear, one piece per home region, on a free floor tile.
  for (const [gear, home] of Object.entries(GEAR_HOME)) {
    const region = world.regions[home];
    const glyph = { rope: TILE.rope, axe: TILE.axe, lantern: TILE.lantern, torch: TILE.torch, rations: TILE.rations }[gear];
    const spot = freeTile(rng, region, []);
    region.grid[spot.y][spot.x] = glyph;
  }
  // Creatures, per region, away from the corridor row so the player chooses to meet them.
  for (let i = 0; i < CREATURE_PLAN.length; i += 1) {
    const region = world.regions[i];
    for (const entry of CREATURE_PLAN[i]) {
      for (let k = 0; k < entry.n; k += 1) {
        const spot = freeTile(rng, region, []);
        if (spot.y === region.exitRow) spot.y = (spot.y + 3) % (GRID.rows - 2) + 1;
        region.grid[spot.y][spot.x] = entry.g;
      }
    }
  }
  return world;
}

/** Where the player appears when entering a region from the west or the east. */
export function entryPoint(region, fromWest) {
  const y = region.exitRow;
  if (fromWest) return { x: 1, y };
  return { x: GRID.cols - 2, y };
}

/**
 * The pass, changed, for the way back. Called once, when the quest is completed:
 * the rope bridge collapses (a goat-trail ford opens low on the gorge instead), rockfall
 * litters the scree, the storm on the ridge doubles, and new creatures move into the
 * pinewood and the cave. The old way back is never the way it was.
 */
export function applyReturnChanges(world, rng) {
  if (world.changed) return [];
  world.changed = true;
  const changes = [];
  const bridge = world.regions[3];
  if (bridge.gorgeCols) {
    for (const y of bridge.bridgeRows) {
      for (let x = bridge.gorgeCols[0]; x <= bridge.gorgeCols[1]; x += 1) {
        bridge.grid[y][x] = TILE.chasm;
      }
    }
    // A goat trail fords the gorge at the foot of the cliff.
    bridge.fordRows = [GRID.rows - 3, GRID.rows - 2];
    for (const y of bridge.fordRows) {
      for (let x = bridge.gorgeCols[0]; x <= bridge.gorgeCols[1]; x += 1) {
        bridge.grid[y][x] = TILE.floor;
      }
    }
    changes.push('The rope bridge has collapsed — a goat trail fords the gorge below it.');
  }
  const scree = world.regions[2];
  for (let i = 0; i < RULES.returnRockfallCount; i += 1) {
    const spot = freeTile(rng, scree, []);
    scree.grid[spot.y][spot.x] = TILE.rockfall;
  }
  changes.push('Fresh rockfall litters the Scree Slope.');
  const ridge = world.regions[5];
  ridge.storm = 2;
  changes.push('The storm on Storm Ridge has doubled; the wind shoves harder now.');
  const pine = world.regions[1];
  const cave = world.regions[4];
  for (const [region, glyph] of [[pine, TILE.wolf], [cave, TILE.spider]]) {
    for (let i = 0; i < RULES.returnCreatureSpawns; i += 1) {
      const spot = freeTile(rng, region, []);
      region.grid[spot.y][spot.x] = glyph;
    }
  }
  changes.push('New wolves den in the Pinewood; spiders stir in the Ice Cave.');
  return changes;
}
