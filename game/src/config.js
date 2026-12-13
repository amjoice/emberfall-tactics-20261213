// Emberfall Tactics — data: terrain, unit classes and the two chapters.
// Everything here is original to this game: names, numbers and maps.

export const COLS = 12;
export const ROWS = 8;
export const TILE = 72;
export const BOARD_X = 16;
export const BOARD_Y = 84;

// Terrain keyed by the single letters used in the chapter maps below.
// cost: movement points to enter (99 = impassable). def: damage soaked.
// avoid: hit-chance penalty for an attacker shooting into the tile.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, avoid: 0 },
  '=': { name: 'Causeway', cost: 1, def: 0, avoid: 0 },
  'f': { name: 'Pinewood', cost: 2, def: 2, avoid: 20 },
  'h': { name: 'Ember Hill', cost: 2, def: 1, avoid: 10 },
  '~': { name: 'River', cost: 99, def: 0, avoid: 0 },
  'F': { name: 'Old Fort', cost: 1, def: 3, avoid: 15, heals: 6 },
  'v': { name: 'Village', cost: 1, def: 1, avoid: 10, heals: 4 },
  'r': { name: 'Rubble', cost: 2, def: 1, avoid: 5 },
};

// Unit classes. range is [min, max] in Manhattan tiles. spd sets the
// initiative order each round; mov is movement points per activation.
export const CLASSES = {
  knight:  { label: 'Knight',    hp: 36, atk: 12, def: 6, spd: 5, mov: 4, range: [1, 1], weapon: 'Oathblade',   color: '#3f7fbf', trim: '#dceeff', glyph: 'sword' },
  lancer:  { label: 'Lancer',    hp: 30, atk: 11, def: 4, spd: 8, mov: 6, range: [1, 1], weapon: 'Gale Lance',  color: '#2ea39a', trim: '#d8fff6', glyph: 'lance', mounted: true, charge: 4 },
  archer:  { label: 'Archer',    hp: 24, atk: 11, def: 3, spd: 7, mov: 4, range: [2, 3], weapon: 'Yew Longbow', color: '#58a34c', trim: '#eaffdf', glyph: 'bow' },
  mage:    { label: 'Pyromancer',hp: 22, atk: 14, def: 2, spd: 6, mov: 4, range: [1, 2], weapon: 'Ember Tome',  color: '#b052c9', trim: '#f6e2ff', glyph: 'staff', splash: 4 },
  cleric:  { label: 'Cleric',    hp: 25, atk: 8,  def: 3, spd: 6, mov: 4, range: [1, 1], weapon: 'Dawn Mace',   color: '#e3b341', trim: '#fff6da', glyph: 'mace', heal: 16 },
  brute:   { label: 'Brute',     hp: 34, atk: 11, def: 5, spd: 4, mov: 4, range: [1, 1], weapon: 'Maul',        color: '#b84a3a', trim: '#ffd9d2', glyph: 'axe' },
  raider:  { label: 'Raider',    hp: 24, atk: 9,  def: 3, spd: 9, mov: 6, range: [1, 1], weapon: 'Hook Blade',  color: '#c96a2e', trim: '#ffe8d2', glyph: 'sword', mounted: true, charge: 3 },
  hexer:   { label: 'Hexer',     hp: 20, atk: 11, def: 2, spd: 6, mov: 4, range: [1, 2], weapon: 'Hex Rod',     color: '#7a3f8f', trim: '#eed9ff', glyph: 'staff', splash: 3 },
  bowman:  { label: 'Bowman',    hp: 22, atk: 9,  def: 3, spd: 7, mov: 4, range: [2, 3], weapon: 'Short Bow',   color: '#8a6d3b', trim: '#fff0d2', glyph: 'bow' },
  warlord: { label: 'Warlord',   hp: 40, atk: 13, def: 6, spd: 6, mov: 4, range: [1, 1], weapon: 'Cinder Axe',  color: '#8f2432', trim: '#ffd2da', glyph: 'axe', boss: true },
  acolyte: { label: 'Acolyte',   hp: 21, atk: 7,  def: 3, spd: 5, mov: 4, range: [1, 1], weapon: 'Censer',      color: '#a03d63', trim: '#ffdcea', glyph: 'mace', heal: 10 },
};

// Two chapters. The heroes carry their wounds (and a little rest) between
// them; a fallen hero is carried back at half health for the next chapter.
export const CHAPTERS = [
  {
    title: 'Chapter I — The Sunken Causeway',
    objective: 'Defeat every raider holding the causeway',
    intro: 'Raiders have seized the only dry crossing. Take it back, tile by tile.',
    map: [
      '....f...f...',
      '..f....~~.f.',
      '....h.~~....',
      '.v...===F...',
      '....h===....',
      '..f...~~..f.',
      '.....~~..h..',
      '.f...~~.....',
    ],
    heroes: [
      { cls: 'knight', name: 'Bram', x: 1, y: 3 },
      { cls: 'lancer', name: 'Sella', x: 1, y: 5 },
      { cls: 'archer', name: 'Wren', x: 0, y: 4 },
      { cls: 'mage', name: 'Ivo', x: 0, y: 2 },
      { cls: 'cleric', name: 'Mira', x: 0, y: 6 },
    ],
    foes: [
      { cls: 'brute', name: 'Ghor', x: 8, y: 3 },
      { cls: 'raider', name: 'Vex', x: 9, y: 5 },
      { cls: 'bowman', name: 'Tarn', x: 10, y: 2 },
      { cls: 'hexer', name: 'Ossa', x: 10, y: 4 },
      { cls: 'raider', name: 'Pell', x: 8, y: 6 },
      { cls: 'brute', name: 'Marn', x: 11, y: 3 },
    ],
  },
  {
    title: 'Chapter II — Ashes over Emberfall',
    objective: 'Break Warlord Cinder and his guard',
    intro: 'The village still smoulders. Your veterans hit harder now — end this.',
    map: [
      'f....rr....f',
      '..v..f....v.',
      '...h....h...',
      '.f...FF...f.',
      '....rFFr....',
      '..h......h..',
      '.v..f..f..v.',
      '....f..f....',
    ],
    heroes: [
      { cls: 'knight', name: 'Bram', x: 4, y: 7 },
      { cls: 'lancer', name: 'Sella', x: 7, y: 7 },
      { cls: 'archer', name: 'Wren', x: 3, y: 6 },
      { cls: 'mage', name: 'Ivo', x: 8, y: 6 },
      { cls: 'cleric', name: 'Mira', x: 5, y: 7 },
    ],
    foes: [
      { cls: 'warlord', name: 'Cinder', x: 5, y: 1 },
      { cls: 'brute', name: 'Hask', x: 4, y: 2 },
      { cls: 'brute', name: 'Runa', x: 7, y: 2 },
      { cls: 'hexer', name: 'Ossa', x: 6, y: 0 },
      { cls: 'bowman', name: 'Tarn', x: 2, y: 1 },
      { cls: 'acolyte', name: 'Sef', x: 5, y: 0 },
    ],
  },
];
