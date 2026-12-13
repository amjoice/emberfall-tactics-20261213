// Emberfall Tactics — battle state, movement ranges and combat maths.
// Pure logic with no DOM access, so the rules can be exercised headlessly.

import { CHAPTERS, CLASSES, COLS, ROWS, TERRAIN } from './config.js';

let nextId = 1;

export function makeUnit(spec, side) {
  const c = CLASSES[spec.cls];
  return {
    id: nextId++, cls: spec.cls, name: spec.name, side,
    x: spec.x, y: spec.y, hp: c.hp, maxHp: c.hp,
    atk: c.atk, def: c.def, spd: c.spd, mov: c.mov,
    range: c.range, weapon: c.weapon, label: c.label,
    color: c.color, trim: c.trim, glyph: c.glyph,
    mounted: !!c.mounted, charge: c.charge || 0,
    splash: c.splash || 0, heal: c.heal || 0, boss: !!c.boss,
    acted: false, movedTiles: 0, alive: true,
    px: spec.x, py: spec.y, flash: 0, bobSeed: (spec.x * 7 + spec.y * 13) % 10,
  };
}

export function createBattle(chapterIndex, carriedHp = null) {
  const chapter = CHAPTERS[chapterIndex];
  const units = [
    ...chapter.heroes.map((s) => makeUnit(s, 'hero')),
    ...chapter.foes.map((s) => makeUnit(s, 'foe')),
  ];
  // Veterans of the causeway: chapter II heroes hit harder and endure more.
  if (chapterIndex > 0) {
    for (const u of units) {
      if (u.side === 'hero') { u.atk += 1; u.maxHp += 6; u.hp += 6; }
    }
  }
  if (carriedHp) {
    for (const u of units) {
      if (u.side === 'hero' && carriedHp[u.name] != null) {
        u.hp = Math.max(1, Math.min(u.maxHp, carriedHp[u.name]));
      }
    }
  }
  const state = {
    chapterIndex, chapter, units,
    round: 1, order: [], turnIndex: 0,
    phase: 'title', // title | move | action | target | ai | over
    selected: null, cursor: { x: 1, y: 3 },
    moveTiles: new Map(), attackTiles: [], healTiles: [],
    pendingFrom: null, log: [], shake: 0, banner: null,
    result: null, kills: 0, startedAt: 0,
  };
  startRound(state);
  return state;
}

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[state.chapter.map[y][x]];
}

export function terrainChar(state, x, y) {
  return state.chapter.map[y][x];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function living(state, side) {
  return state.units.filter((u) => u.alive && u.side === side);
}

// Initiative: fastest first; ties go to heroes, then to whoever stands
// highest on the map. The sidebar shows this exact queue.
export function computeOrder(state) {
  return state.units
    .filter((u) => u.alive)
    .sort((a, b) => b.spd - a.spd || (a.side === b.side ? a.y - b.y || a.x - b.x : a.side === 'hero' ? -1 : 1));
}

export function startRound(state) {
  for (const u of state.units) { u.acted = false; u.movedTiles = 0; }
  state.order = computeOrder(state);
  state.turnIndex = 0;
  // Forts and villages mend whoever held them through the round break.
  if (state.round > 1) {
    for (const u of state.units) {
      if (!u.alive) continue;
      const t = terrainAt(state, u.x, u.y);
      if (t && t.heals && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + t.heals);
        pushLog(state, `${u.name} rests on the ${t.name} (+${t.heals} HP)`);
      }
    }
  }
}

export function currentUnit(state) {
  while (state.turnIndex < state.order.length) {
    const u = state.order[state.turnIndex];
    if (u.alive && !u.acted) return u;
    state.turnIndex++;
  }
  return null;
}

export function pushLog(state, text) {
  state.log.unshift(text);
  if (state.log.length > 6) state.log.length = 6;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Dijkstra over terrain costs. Allies may be passed through but not stopped
// on; enemies block the path entirely. Returns Map "x,y" -> {x,y,cost,path}.
export function movementRange(state, unit) {
  const best = new Map();
  const key = (x, y) => `${x},${y}`;
  best.set(key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const t = terrainAt(state, nx, ny);
      if (!t || t.cost >= 99) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.mov) continue;
      const prev = best.get(key(nx, ny));
      if (!prev || cost < prev.cost) {
        const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
        best.set(key(nx, ny), node);
        frontier.push(node);
      }
    }
  }
  // Cannot end the move standing on an ally.
  for (const [k, node] of [...best]) {
    const occupant = unitAt(state, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Every tile a unit could strike from a given square, as {x,y,unit} targets.
export function targetsFrom(state, unit, fromX = unit.x, fromY = unit.y) {
  const foes = [];
  const allies = [];
  for (const other of state.units) {
    if (!other.alive || other === unit) continue;
    const d = Math.abs(other.x - fromX) + Math.abs(other.y - fromY);
    if (other.side !== unit.side && d >= unit.range[0] && d <= unit.range[1]) foes.push(other);
    if (unit.heal && other.side === unit.side && d === 1 && other.hp < other.maxHp) allies.push(other);
  }
  return { foes, allies };
}

// Tiles painted red when a unit is chosen: its weapon reach from here.
export function threatTiles(state, unit) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= unit.range[0] && d <= unit.range[1]) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Combat forecast. Hills extend a bow or tome by nothing but steady the aim;
// forests and forts soak damage and spoil shots, as the terrain table says.
export function forecast(state, attacker, defender) {
  const ground = terrainAt(state, defender.x, defender.y);
  const chargeBonus = attacker.charge && attacker.movedTiles >= 3 ? attacker.charge : 0;
  const damage = Math.max(1, attacker.atk + chargeBonus - defender.def - (ground ? ground.def : 0));
  const hit = Math.max(35, Math.min(100, 92 - (ground ? ground.avoid : 0) - Math.max(0, defender.spd - attacker.spd) * 2));
  const crit = Math.max(0, Math.min(30, 6 + (attacker.spd - defender.spd) * 2));
  let counter = null;
  const d = manhattan(attacker, defender);
  if (d >= defender.range[0] && d <= defender.range[1]) {
    const aGround = terrainAt(state, attacker.x, attacker.y);
    counter = {
      damage: Math.max(1, defender.atk - attacker.def - (aGround ? aGround.def : 0)),
      hit: Math.max(35, Math.min(100, 90 - (aGround ? aGround.avoid : 0))),
    };
  }
  return { damage, hit, crit, chargeBonus, counter, kills: damage >= defender.hp };
}

// Resolve one strike. rng is injectable so tests and screenshots are stable.
export function strike(state, attacker, defender, rng = Math.random) {
  const f = forecast(state, attacker, defender);
  const roll = rng() * 100;
  if (roll >= f.hit) {
    pushLog(state, `${attacker.name}'s ${attacker.weapon} misses ${defender.name}`);
    return { hit: false, damage: 0, crit: false, killed: false, splashHits: [] };
  }
  const crit = rng() * 100 < f.crit;
  const damage = crit ? Math.round(f.damage * 1.6) : f.damage;
  defender.hp -= damage;
  defender.flash = 1;
  const killed = defender.hp <= 0;
  if (killed) { defender.hp = 0; defender.alive = false; }
  pushLog(state, `${attacker.name} hits ${defender.name} for ${damage}${crit ? ' — critical!' : ''}${killed ? ' — felled!' : ''}`);
  // Splash: embers and hexes scorch whoever stands beside the target.
  const splashHits = [];
  if (attacker.splash) {
    for (const other of state.units) {
      if (!other.alive || other === defender || other.side === attacker.side) continue;
      if (manhattan(other, defender) === 1) {
        other.hp -= attacker.splash;
        other.flash = 1;
        const dead = other.hp <= 0;
        if (dead) { other.hp = 0; other.alive = false; }
        splashHits.push({ unit: other, damage: attacker.splash, killed: dead });
        pushLog(state, `Embers scorch ${other.name} for ${attacker.splash}${dead ? ' — felled!' : ''}`);
      }
    }
  }
  return { hit: true, damage, crit, killed, splashHits };
}

export function applyHeal(state, healer, target) {
  const amount = Math.min(healer.heal, target.maxHp - target.hp);
  target.hp += amount;
  pushLog(state, `${healer.name} mends ${target.name} (+${amount} HP)`);
  return amount;
}

export function checkEnd(state) {
  if (living(state, 'foe').length === 0) return 'victory';
  if (living(state, 'hero').length === 0) return 'defeat';
  return null;
}

// Score rewards a swift, intact victory; shown on the end screen.
export function battleScore(state) {
  const heroHp = living(state, 'hero').reduce((s, u) => s + u.hp, 0);
  return Math.max(0, 1200 - (state.round - 1) * 90 + heroHp * 6 + state.kills * 40);
}
