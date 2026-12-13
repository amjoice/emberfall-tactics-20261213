// Emberfall Tactics — enemy decision making.
// Each foe scores every square it can reach: a square that lets it strike a
// hero it can fell, or wound badly, beats one that merely closes distance;
// cover, healing ground and staying out of a counter all count too.

import { forecast, living, manhattan, movementRange, targetsFrom, terrainAt } from './state.js';

export function planEnemyMove(state, unit) {
  const heroes = living(state, 'hero');
  if (!heroes.length) return { path: [{ x: unit.x, y: unit.y }], target: null, healTarget: null };

  // A wounded acolyte mends the most hurt ally in reach before anything else.
  const range = movementRange(state, unit);
  let best = null;

  for (const node of range.values()) {
    const ground = terrainAt(state, node.x, node.y);
    let score = -node.cost * 0.4;
    if (ground) score += ground.def * 3 + ground.avoid * 0.12;
    if (ground && ground.heals && unit.hp < unit.maxHp - 3) score += 14;

    const nearest = Math.min(...heroes.map((h) => Math.abs(h.x - node.x) + Math.abs(h.y - node.y)));
    score -= nearest * 3.4;

    // Standing in several heroes' reach at once is asking to be surrounded.
    let danger = 0;
    for (const h of heroes) {
      const d = Math.abs(h.x - node.x) + Math.abs(h.y - node.y);
      if (d <= h.mov + h.range[1]) danger += h.atk * 0.35;
    }
    score -= danger;

    const { foes, allies } = targetsFrom(state, unit, node.x, node.y);
    let target = null;
    let healTarget = null;

    if (unit.heal && allies.length) {
      const hurt = allies.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (hurt.hp / hurt.maxHp < 0.65) {
        healTarget = hurt;
        score += 46 + (hurt.maxHp - hurt.hp);
      }
    }

    if (!healTarget && foes.length) {
      // Judge each possible victim from this square, charge included.
      const probe = { ...unit, x: node.x, y: node.y, movedTiles: node.path.length - 1 };
      let bestStrike = -Infinity;
      for (const victim of foes) {
        const f = forecast(state, probe, victim);
        let value = f.damage * (f.hit / 100) * 4;
        if (f.kills) value += 90;
        if (victim.hp / victim.maxHp < 0.4) value += 22;
        if (victim.heal) value += 34; // silence the mender first
        if (f.counter) value -= f.counter.damage * (f.counter.hit / 100) * 1.6;
        if (value > bestStrike) { bestStrike = value; target = victim; }
      }
      score += 30 + bestStrike;
    }

    // Archers keep their distance: a square adjacent to a hero is a trap.
    if (unit.range[0] > 1 && nearest <= 1) score -= 26;

    if (!best || score > best.score) best = { node, score, target, healTarget };
  }

  return { path: best.node.path, target: best.target, healTarget: best.healTarget };
}

// Which hero a foe would most like to hit from where it stands; used by the
// danger preview when the player hovers an enemy.
export function favouriteVictim(state, unit) {
  const { foes } = targetsFrom(state, unit);
  if (!foes.length) return null;
  return foes
    .map((victim) => ({ victim, f: forecast(state, unit, victim) }))
    .sort((a, b) => (b.f.kills - a.f.kills) || b.f.damage - a.f.damage)[0].victim;
}

export { manhattan };
