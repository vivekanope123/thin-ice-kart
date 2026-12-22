// Thin Ice — the four frozen-lake circuits, the eight racers who
// contest them, the three difficulties and the six pickup items.
// Everything the menus and the README count is declared here, once,
// so a count can be checked by reading this file alone.

// A track is a closed loop of control points on a 2600 x 1800 lake.
// The painter and the physics both sample the same Catmull-Rom curve
// through them, so the ice you see is exactly the ice you drive on.
// `shortcut` joins two sample fractions with a cracked-ice chord:
// shorter, narrower, and ringed with deep snow if you miss the line.
// `pads` are ember boost pads, `crates` the item rows, both placed
// by fraction of a lap. `boss` names the racer who owns the lake.
export const TRACKS = [
  {
    id: 'lantern-bend', name: 'Lantern Bend', place: 'the village lake',
    sky: ['#0b2a44', '#123f5e'], ice: '#9fd4e8', road: '#2e6d96',
    edge: '#e8f6fc', accent: '#ffb84d', laps: 3, width: 210,
    boss: 'Maren', bossLine: 'Maren lights every lantern. She also wins.',
    points: [[420,900],[560,420],[1050,300],[1500,430],[2050,320],
      [2280,760],[1980,1080],[2140,1420],[1600,1540],[1120,1330],
      [680,1480],[380,1240]],
    shortcut: { from: 0.30, to: 0.42, name: 'the cracked chord' },
    pads: [0.16, 0.55, 0.86], crates: [0.08, 0.38, 0.68],
    deco: 'lanterns',
  },
  {
    id: 'pine-serpent', name: 'Pine Serpent', place: 'the forest narrows',
    sky: ['#08263a', '#0e4a4a'], ice: '#a8dcc8', road: '#256b74',
    edge: '#eafaf2', accent: '#ffd166', laps: 3, width: 196,
    boss: 'Oskar', bossLine: 'Oskar knows every pine by its shadow.',
    points: [[400,620],[760,340],[1180,560],[1520,300],[1980,480],
      [2260,900],[1860,1120],[2050,1500],[1480,1560],[1080,1240],
      [700,1520],[360,1120]],
    shortcut: { from: 0.58, to: 0.71, name: 'the stump cut' },
    pads: [0.22, 0.47, 0.79], crates: [0.12, 0.44, 0.74],
    deco: 'pines',
  },
  {
    id: 'aurora-causeway', name: 'Aurora Causeway', place: 'the high ice',
    sky: ['#101a3e', '#1d2f63'], ice: '#b9c8f2', road: '#3c4f96',
    edge: '#f0f3ff', accent: '#7dffcb', laps: 3, width: 222,
    boss: 'Siv', bossLine: 'Siv races the aurora. The aurora is second.',
    points: [[460,980],[620,480],[1120,640],[1420,320],[1960,420],
      [2320,820],[1960,1040],[2200,1460],[1640,1580],[1180,1300],
      [720,1500],[380,1280]],
    shortcut: { from: 0.18, to: 0.31, name: 'the aurora bridge' },
    pads: [0.10, 0.40, 0.66, 0.92], crates: [0.26, 0.56, 0.84],
    deco: 'aurora',
  },
  {
    id: 'the-thaw', name: 'The Thaw', place: 'where the ice gives up',
    sky: ['#2a1a2e', '#5e2f3a'], ice: '#cfe3ea', road: '#4a6d8a',
    edge: '#fff4e6', accent: '#ff8a5c', laps: 3, width: 188,
    boss: 'The Ferryman', bossLine: 'He ferries losers home. He is never late.',
    points: [[420,760],[700,360],[1080,620],[1460,340],[1900,560],
      [2280,980],[1840,1180],[2080,1520],[1500,1500],[1040,1220],
      [640,1480],[360,1160]],
    shortcut: { from: 0.44, to: 0.58, name: 'the meltwater gap' },
    pads: [0.14, 0.36, 0.72], crates: [0.06, 0.50, 0.80],
    deco: 'thaw',
  },
];

// Eight karts on every grid: you, six lake regulars, and the boss
// of whichever track you picked (the boss slot takes that track's
// name and colour). Colours are deliberately far apart so a kart
// reads at a glance in a shrunk screenshot.
export const RACERS = [
  { name: 'You',      colour: '#ffcf3f', trim: '#8a5a00', skill: 1.00 },
  { name: 'Pell',     colour: '#ff5a5a', trim: '#7a1616', skill: 0.94 },
  { name: 'June',     colour: '#4dd0a6', trim: '#0f5c44', skill: 0.96 },
  { name: 'Bram',     colour: '#5aa2ff', trim: '#173f7a', skill: 0.93 },
  { name: 'Noor',     colour: '#c77dff', trim: '#4a1d7a', skill: 0.97 },
  { name: 'Tove',     colour: '#ff9f43', trim: '#7a3d00', skill: 0.95 },
  { name: 'Ilya',     colour: '#f2f2f2', trim: '#555f6b', skill: 0.92 },
  { name: 'Boss',     colour: '#20242e', trim: '#57d8ff', skill: 1.03 },
];

export const DIFFICULTIES = [
  { id: 'calm',   name: 'Calm Water', aiSpeed: 0.90, aiItems: 0.35,
    blurb: 'a Sunday skate' },
  { id: 'brisk',  name: 'Brisk',      aiSpeed: 0.99, aiItems: 0.65,
    blurb: 'the lake regulars, awake' },
  { id: 'thin',   name: 'Thin Ice',   aiSpeed: 1.07, aiItems: 1.00,
    blurb: 'the boss means it' },
];

// Six items. The roulette is weighted by race position: leaders
// draw defence, the back of the field draws comebacks, so a race
// is never settled on lap one. `icon` is drawn big on the HUD and
// on the crate itself — an item reads before it hits.
export const ITEMS = [
  { id: 'ember',   name: 'Ember Boost',  icon: '🔥', kind: 'boost',
    blurb: 'a hearth-fire shove' },
  { id: 'snowball', name: 'Snowball',    icon: '❄',  kind: 'shot',
    blurb: 'spins the kart it finds, once' },
  { id: 'slick',   name: 'Ice Slick',    icon: '🧊', kind: 'drop',
    blurb: 'a polished patch behind you' },
  { id: 'lantern', name: 'Lantern Ward', icon: '🏮', kind: 'shield',
    blurb: 'one hit, taken by the light' },
  { id: 'whiteout', name: 'Whiteout',    icon: '🌨', kind: 'storm',
    blurb: 'everyone ahead loses the shore' },
  { id: 'hook',    name: 'Ferry Hook',   icon: '🪝', kind: 'hook',
    blurb: 'catch the kart ahead and be towed' },
];

// Position-weighted draw: index 0 is leading, 7 is last.
export const ITEM_WEIGHTS = [
  [3, 1, 4, 5, 0, 0],
  [4, 3, 3, 3, 0, 1],
  [4, 4, 2, 2, 1, 2],
  [4, 4, 1, 1, 2, 3],
  [3, 4, 1, 1, 3, 4],
  [3, 3, 0, 1, 4, 5],
  [2, 3, 0, 0, 5, 6],
  [2, 2, 0, 0, 6, 7],
];

export function drawItem(position, rand) {
  const row = ITEM_WEIGHTS[Math.max(0, Math.min(7, position - 1))];
  let total = 0;
  for (const w of row) total += w;
  let pick = rand() * total;
  for (let i = 0; i < row.length; i++) {
    pick -= row[i];
    if (pick <= 0) return ITEMS[i];
  }
  return ITEMS[0];
}

// Cup points for places 1..8, banked across the four tracks.
export const CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

export const COUNT_LINE =
  '4 tracks · 8 racers · 4 boss racers · 6 items · 3 difficulties · ' +
  '3 laps · 4 shortcuts · 3 drift-boost tiers';
