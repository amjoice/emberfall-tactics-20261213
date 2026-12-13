// Emberfall Tactics — game loop, input, turn flow and screenshot staging.
// Mouse: click blue to move, red to strike. Keyboard: arrows/WASD + Enter,
// Space waits, Esc undoes a move, H help, M sound, R restart chapter.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE } from './config.js';
import {
  applyHeal, battleScore, checkEnd, createBattle, currentUnit, forecast,
  living, movementRange, pushLog, startRound, strike, targetsFrom, unitAt,
} from './state.js';
import { planEnemyMove } from './ai.js';
import { draw, H, W } from './render.js';
import { sfx, startMusic, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const shotMode = Boolean(shot);

let rngState = (Number(params.get('seed')) || 7) >>> 0;
function rng() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
}

let state = createBattle(0);
const ui = {
  time: 1400, help: false, busy: false, muted: false,
  hoverUnit: null, cardUnit: null, forecast: null,
  instruction: 'Click Start Battle to begin.',
  buttons: [], overlayButtons: [], score: 0,
  particles: [], projectiles: [], floaters: [],
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, shotMode ? 0 : ms));
const tileCenter = (x, y) => [BOARD_X + (x + 0.5) * TILE, BOARD_Y + (y + 0.5) * TILE];

function announce(text) {
  statusEl.textContent = text;
  ui.instruction = text;
}

function refreshButtons() {
  const cur = currentUnit(state);
  ui.buttons = [];
  ui.overlayButtons = [];
  if (state.phase === 'title') {
    ui.overlayButtons = [
      { id: 'start', label: '▶  START BATTLE', x: 470, y: 536, w: 340, h: 46, enabled: true, hot: true },
    ];
    ui.buttons = [{ id: 'help', label: 'Help (H)', x: 896, y: 640, w: 368, h: 52, enabled: true }];
    return;
  }
  if (state.phase === 'over') {
    const victory = state.result === 'victory';
    if (victory && state.chapterIndex === 0) {
      ui.overlayButtons = [
        { id: 'next', label: 'NEXT CHAPTER  →', x: 400, y: 478, w: 230, h: 48, enabled: true, hot: true },
        { id: 'again', label: 'Play Again', x: 650, y: 478, w: 230, h: 48, enabled: true },
      ];
    } else {
      ui.overlayButtons = [
        { id: 'again', label: victory ? '▶  PLAY AGAIN' : '↻  TRY AGAIN', x: 470, y: 478, w: 340, h: 48, enabled: true, hot: true },
      ];
    }
    ui.buttons = [{ id: 'help', label: 'Help (H)', x: 896, y: 640, w: 368, h: 52, enabled: true }];
    return;
  }
  const heroTurn = cur && cur.side === 'hero' && !ui.busy;
  const canUndo = heroTurn && state.phase === 'target' && state.pendingFrom;
  ui.buttons = [
    { id: 'undo', label: '↩ Undo Move', x: 896, y: 640, w: 118, h: 52, enabled: Boolean(canUndo) },
    { id: 'wait', label: '⏭ Wait', x: 1022, y: 640, w: 118, h: 52, enabled: Boolean(heroTurn), hot: state.phase === 'target' },
    { id: 'help', label: '? Help', x: 1148, y: 640, w: 116, h: 52, enabled: true },
  ];
}

function updateForecast() {
  ui.forecast = null;
  const cur = currentUnit(state);
  if (state.phase !== 'target' || !cur) return;
  const hovered = unitAt(state, state.cursor.x, state.cursor.y);
  if (!hovered) return;
  if (state.attackTiles.includes(hovered)) {
    ui.forecast = { attacker: cur, defender: hovered, f: forecast(state, cur, hovered) };
  } else if (state.healTiles.includes(hovered)) {
    ui.forecast = { attacker: cur, defender: hovered, healing: true };
  }
}

function beginTurn() {
  ui.forecast = null;
  state.attackTiles = [];
  state.healTiles = [];
  state.pendingFrom = null;
  let cur = currentUnit(state);
  if (!cur) {
    state.round++;
    startRound(state);
    state.banner = { text: `ROUND ${state.round}`, sub: state.chapter.objective, at: ui.time };
    pushLog(state, `— Round ${state.round} —`);
    cur = currentUnit(state);
  }
  if (!cur) return;
  ui.cardUnit = cur;
  state.cursor = { x: cur.x, y: cur.y };
  if (cur.side === 'hero') {
    state.phase = 'move';
    state.moveTiles = movementRange(state, cur);
    announce(`${cur.name}'s turn — click a blue tile to move (MOV ${cur.mov}), or click ${cur.name} to stay.`);
    sfx.turn();
  } else {
    state.phase = 'ai';
    state.moveTiles = new Map();
    announce(`${cur.name} the ${cur.label} is acting…`);
    refreshButtons();
    if (!shotMode) setTimeout(() => runEnemyTurn(cur), 520);
  }
  refreshButtons();
}

function startBattle(chapterIndex, carriedHp = null) {
  state = createBattle(chapterIndex, carriedHp);
  ui.particles = []; ui.projectiles = []; ui.floaters = [];
  ui.busy = false; ui.help = false; ui.score = 0;
  state.phase = 'move';
  state.banner = { text: state.chapter.title.split(' — ')[0].toUpperCase(), sub: state.chapter.intro, at: ui.time };
  pushLog(state, state.chapter.intro);
  startMusic();
  beginTurn();
}

async function animateMove(unit, path) {
  unit.movedTiles = Math.max(0, path.length - 1);
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1];
    const to = path[i];
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = from.x + (to.x - from.x) * (s / steps);
      unit.py = from.y + (to.y - from.y) * (s / steps) - Math.sin((s / steps) * Math.PI) * 0.09;
      await delay(17);
    }
    unit.px = to.x; unit.py = to.y;
    if (i % 2 === 0) sfx.move();
  }
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
  unit.px = unit.x; unit.py = unit.y;
}

function burst(x, y, color, count = 16, speed = 2.6) {
  const [cx, cy] = tileCenter(x, y);
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const v = (0.4 + rng()) * speed;
    ui.particles.push({
      x: cx, y: cy - 10, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 1.2,
      size: 2 + rng() * 3.4, color, life: 1,
    });
  }
}

function floater(x, y, text, color, size = 26) {
  const [cx, cy] = tileCenter(x, y);
  ui.floaters.push({ x: cx, y: cy - 46, text, color, size, life: 1.15 });
}

async function animateStrike(attacker, defender) {
  const ranged = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y) > 1 || attacker.splash;
  sfx.swing();
  if (ranged) {
    const [x0, y0] = tileCenter(attacker.x, attacker.y);
    const [x1, y1] = tileCenter(defender.x, defender.y);
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const proj = {
      x0, y0: y0 - 18, x1, y1: y1 - 14, t: 0, arc: 46,
      dx: (x1 - x0) / len, dy: (y1 - y0) / len,
      color: attacker.glyph === 'bow' ? '#ffe9b0' : '#ffb347',
    };
    ui.projectiles.push(proj);
    for (let s = 0; s <= 12; s++) { proj.t = s / 12; await delay(26); }
    ui.projectiles = ui.projectiles.filter((p) => p !== proj);
  } else {
    const dx = Math.sign(defender.x - attacker.x) * 0.34;
    const dy = Math.sign(defender.y - attacker.y) * 0.34;
    for (let s = 1; s <= 5; s++) { attacker.px = attacker.x + dx * (s / 5); attacker.py = attacker.y + dy * (s / 5); await delay(20); }
    for (let s = 4; s >= 0; s--) { attacker.px = attacker.x + dx * (s / 5); attacker.py = attacker.y + dy * (s / 5); await delay(20); }
    attacker.px = attacker.x; attacker.py = attacker.y;
  }
}

async function resolveAttack(attacker, defender) {
  await animateStrike(attacker, defender);
  const result = strike(state, attacker, defender, rng);
  if (!result.hit) {
    floater(defender.x, defender.y, 'MISS', '#c8d6ee', 24);
    sfx.miss();
  } else {
    floater(defender.x, defender.y, result.crit ? `CRIT ${result.damage}!` : `-${result.damage}`,
      result.crit ? '#ffd94d' : '#ff8f84', result.crit ? 32 : 28);
    burst(defender.x, defender.y, attacker.splash ? '#ffb347' : '#ffd9d2', result.crit ? 26 : 16);
    state.shake = result.crit ? 7 : 4;
    sfx.hit();
    if (attacker.side === 'hero') {
      if (result.killed) state.kills++;
      state.kills += result.splashHits.filter((h) => h.killed).length;
    }
    for (const splash of result.splashHits) {
      floater(splash.unit.x, splash.unit.y, `-${splash.damage}`, '#ffb347', 22);
      burst(splash.unit.x, splash.unit.y, '#ffb347', 10, 1.8);
    }
    if (result.killed) { floater(defender.x, defender.y, 'FELLED!', '#ffd94d', 24); sfx.fall(); }
  }
  await delay(430);
  defender.flash = 0;
  // Counterattack, if the defender still stands and can reach back.
  const end = checkEnd(state);
  if (!end && defender.alive) {
    const d = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y);
    if (d >= defender.range[0] && d <= defender.range[1]) {
      announce(`${defender.name} counterattacks!`);
      defender.movedTiles = 0;
      await delay(260);
      await animateStrike(defender, attacker);
      const counter = strike(state, defender, attacker, rng);
      if (!counter.hit) { floater(attacker.x, attacker.y, 'MISS', '#c8d6ee', 24); sfx.miss(); }
      else {
        floater(attacker.x, attacker.y, `-${counter.damage}`, '#ff8f84', 26);
        burst(attacker.x, attacker.y, '#ffd9d2', 14);
        state.shake = 4;
        sfx.hit();
        if (defender.side === 'hero' && counter.killed) state.kills++;
        if (counter.killed) sfx.fall();
      }
      await delay(430);
      attacker.flash = 0;
    }
  }
}

function finishIfEnded() {
  const end = checkEnd(state);
  if (!end) return false;
  state.result = end;
  state.phase = 'over';
  ui.score = battleScore(state) + (state.chapterIndex === 1 && end === 'victory' ? 600 : 0);
  ui.forecast = null;
  announce(end === 'victory' ? 'Victory!' : 'Defeat.');
  if (end === 'victory') sfx.victory(); else sfx.defeat();
  refreshButtons();
  return true;
}

async function endActivation(unit) {
  unit.acted = true;
  unit.movedTiles = 0;
  state.turnIndex++;
  ui.busy = false;
  if (!finishIfEnded()) beginTurn();
  refreshButtons();
}

async function heroAttack(defender) {
  const cur = currentUnit(state);
  if (!cur || ui.busy) return;
  ui.busy = true;
  ui.forecast = null;
  refreshButtons();
  await resolveAttack(cur, defender);
  await endActivation(cur);
}

async function heroHeal(ally) {
  const cur = currentUnit(state);
  if (!cur || ui.busy) return;
  ui.busy = true;
  ui.forecast = null;
  refreshButtons();
  const amount = applyHeal(state, cur, ally);
  floater(ally.x, ally.y, `+${amount} HP`, '#7dff9a', 26);
  burst(ally.x, ally.y, '#7dff9a', 18, 1.7);
  sfx.heal();
  await delay(520);
  await endActivation(cur);
}

async function heroMoveTo(node) {
  const cur = currentUnit(state);
  if (!cur || ui.busy) return;
  ui.busy = true;
  state.pendingFrom = { x: cur.x, y: cur.y };
  refreshButtons();
  await animateMove(cur, node.path);
  ui.busy = false;
  const { foes, allies } = targetsFrom(state, cur);
  state.attackTiles = foes;
  state.healTiles = allies;
  state.phase = 'target';
  state.cursor = foes.length ? { x: foes[0].x, y: foes[0].y } : { x: cur.x, y: cur.y };
  ui.cardUnit = cur;
  if (foes.length || allies.length) {
    announce(`${cur.name} — click a red foe to strike${allies.length ? ', a green ally to mend' : ''}, or Wait.`);
  } else {
    announce(`No foe in ${cur.name}'s reach — press Wait to end the turn.`);
  }
  updateForecast();
  refreshButtons();
}

function undoMove() {
  const cur = currentUnit(state);
  if (!cur || !state.pendingFrom || ui.busy) return;
  cur.x = state.pendingFrom.x; cur.y = state.pendingFrom.y;
  cur.px = cur.x; cur.py = cur.y;
  cur.movedTiles = 0;
  state.pendingFrom = null;
  state.phase = 'move';
  state.moveTiles = movementRange(state, cur);
  state.cursor = { x: cur.x, y: cur.y };
  ui.forecast = null;
  announce(`${cur.name} steps back — choose another tile.`);
  sfx.select();
  refreshButtons();
}

async function runEnemyTurn(unit) {
  if (state.phase === 'over') return;
  ui.busy = true;
  refreshButtons();
  await delay(240);
  const plan = planEnemyMove(state, unit);
  if (plan.path.length > 1) await animateMove(unit, plan.path);
  else { unit.movedTiles = 0; await delay(200); }
  if (plan.healTarget && plan.healTarget.alive) {
    const amount = applyHeal(state, unit, plan.healTarget);
    floater(plan.healTarget.x, plan.healTarget.y, `+${amount} HP`, '#7dff9a', 24);
    burst(plan.healTarget.x, plan.healTarget.y, '#7dff9a', 14, 1.6);
    sfx.heal();
    await delay(520);
  } else if (plan.target && plan.target.alive) {
    announce(`${unit.name} strikes ${plan.target.name}!`);
    await resolveAttack(unit, plan.target);
  } else {
    pushLog(state, `${unit.name} advances and holds`);
    await delay(260);
  }
  await endActivation(unit);
}

function pressButton(id) {
  if (id === 'help') { ui.help = !ui.help; sfx.select(); return; }
  if (id === 'start') { sfx.select(); startBattle(0); return; }
  if (id === 'again') { sfx.select(); startBattle(0); return; }
  if (id === 'next') {
    const carried = {};
    for (const u of state.units) {
      if (u.side !== 'hero') continue;
      carried[u.name] = u.alive ? u.hp + 12 : Math.ceil(u.maxHp / 2);
    }
    sfx.select();
    startBattle(1, carried);
    return;
  }
  if (id === 'undo') { undoMove(); return; }
  if (id === 'wait') {
    const cur = currentUnit(state);
    if (cur && cur.side === 'hero' && !ui.busy && (state.phase === 'move' || state.phase === 'target')) {
      pushLog(state, `${cur.name} waits`);
      sfx.select();
      endActivation(cur);
    }
  }
}

function boardTileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const mx = (event.clientX - rect.left) * (W / rect.width);
  const my = (event.clientY - rect.top) * (H / rect.height);
  const x = Math.floor((mx - BOARD_X) / TILE);
  const y = Math.floor((my - BOARD_Y) / TILE);
  return { mx, my, x, y, onBoard: x >= 0 && y >= 0 && x < COLS && y < ROWS };
}

function clickTile(x, y) {
  const cur = currentUnit(state);
  if (!cur || cur.side !== 'hero' || ui.busy) return;
  state.cursor = { x, y };
  if (state.phase === 'move') {
    const node = state.moveTiles.get(`${x},${y}`);
    if (node) { sfx.select(); heroMoveTo(node); }
    else {
      const who = unitAt(state, x, y);
      if (who) { ui.cardUnit = who; sfx.select(); }
    }
  } else if (state.phase === 'target') {
    const who = unitAt(state, x, y);
    if (who && state.attackTiles.includes(who)) heroAttack(who);
    else if (who && state.healTiles.includes(who)) heroHeal(who);
    else if (who) { ui.cardUnit = who; updateForecast(); }
  }
}

canvas.addEventListener('pointermove', (event) => {
  const { x, y, onBoard } = boardTileFromEvent(event);
  if (!onBoard || ui.busy) { ui.hoverUnit = null; return; }
  state.cursor = { x, y };
  ui.hoverUnit = unitAt(state, x, y);
  const cur = currentUnit(state);
  ui.cardUnit = ui.hoverUnit || cur || ui.cardUnit;
  updateForecast();
});

canvas.addEventListener('pointerdown', (event) => {
  const { mx, my, x, y, onBoard } = boardTileFromEvent(event);
  if (ui.help) { ui.help = false; return; }
  for (const b of [...ui.overlayButtons, ...ui.buttons]) {
    if (b.enabled && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      pressButton(b.id);
      return;
    }
  }
  if (onBoard) clickTile(x, y);
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') { ui.help = !ui.help; return; }
  if (key === 'm') { ui.muted = toggleMute(); announce(ui.muted ? 'Sound off.' : 'Sound on.'); return; }
  if (ui.help) { ui.help = false; return; }
  if (state.phase === 'title' && (key === 'enter' || key === ' ')) { pressButton('start'); return; }
  if (state.phase === 'over' && key === 'enter') {
    pressButton(state.result === 'victory' && state.chapterIndex === 0 ? 'next' : 'again');
    return;
  }
  if (key === 'r' && state.phase !== 'title') { startBattle(state.chapterIndex); return; }
  if (ui.busy) return;
  const moves = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };
  if (moves[key]) {
    event.preventDefault();
    state.cursor.x = Math.max(0, Math.min(COLS - 1, state.cursor.x + moves[key][0]));
    state.cursor.y = Math.max(0, Math.min(ROWS - 1, state.cursor.y + moves[key][1]));
    ui.hoverUnit = unitAt(state, state.cursor.x, state.cursor.y);
    ui.cardUnit = ui.hoverUnit || currentUnit(state) || ui.cardUnit;
    updateForecast();
  } else if (key === 'enter') {
    clickTile(state.cursor.x, state.cursor.y);
  } else if (key === ' ') {
    event.preventDefault();
    pressButton('wait');
  } else if (key === 'escape') {
    undoMove();
  }
});

// ------------------------------------------------------- screenshot staging
// ?shot=cover|move|action|victory poses a real mid-battle state so the
// screenshots are honest renders of the game's own code and rules.
function poseUnit(name, x, y, hp) {
  const u = state.units.find((unit) => unit.name === name);
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp != null) u.hp = hp;
  return u;
}

function stageShot() {
  startBattle(0);
  state.banner = null;
  state.round = 3;
  if (shot === 'cover' || shot === 'action') {
    poseUnit('Bram', 6, 4, 26); poseUnit('Sella', 4, 5, 24);
    poseUnit('Wren', 5, 3, 19); poseUnit('Ivo', 4, 2, 20); poseUnit('Mira', 3, 4, 23);
    poseUnit('Ghor', 8, 3, 31); poseUnit('Vex', 9, 5, 22); poseUnit('Tarn', 10, 2, 22);
    poseUnit('Ossa', 9, 4, 17); poseUnit('Pell', 8, 6, 24); poseUnit('Marn', 11, 3, 34);
    state.log = ['Sella charges Vex for 9', 'Ossa scorches Bram for 5', '— Round 3 —'];
  }
  if (shot === 'cover') {
    // Wren to act: faster units already done, bow drawn on the raider.
    for (const u of state.units) if (u.spd > 7) u.acted = true;
    poseUnit('Wren', 6, 3, 19);
    poseUnit('Vex', 8, 4, 22);
    state.order = state.units.filter((u) => u.alive)
      .sort((a, b) => b.spd - a.spd || (a.side === 'hero' ? -1 : 1));
    state.turnIndex = state.order.findIndex((u) => u.name === 'Wren');
    const wren = state.units.find((u) => u.name === 'Wren');
    state.phase = 'target';
    state.attackTiles = targetsFrom(state, wren).foes;
    state.healTiles = [];
    state.cursor = { x: 8, y: 4 };
    ui.cardUnit = wren;
    ui.hoverUnit = unitAt(state, 8, 4);
    announce("Wren — click a red foe to strike, or Wait.");
    updateForecast();
  } else if (shot === 'move') {
    poseUnit('Bram', 3, 3, 30); poseUnit('Sella', 2, 5, 28);
    poseUnit('Wren', 1, 4, 22); poseUnit('Ivo', 2, 2, 20); poseUnit('Mira', 1, 6, 23);
    poseUnit('Ghor', 8, 3, 34); poseUnit('Vex', 9, 5, 24); poseUnit('Tarn', 10, 2, 22);
    poseUnit('Ossa', 10, 4, 20); poseUnit('Pell', 8, 6, 24); poseUnit('Marn', 11, 3, 34);
    for (const u of state.units) if (u.spd > 8) u.acted = true;
    state.order = state.units.filter((u) => u.alive)
      .sort((a, b) => b.spd - a.spd || (a.side === 'hero' ? -1 : 1));
    state.turnIndex = state.order.findIndex((u) => u.name === 'Sella');
    const sella = state.units.find((u) => u.name === 'Sella');
    state.phase = 'move';
    state.moveTiles = movementRange(state, sella);
    state.cursor = { x: 6, y: 4 };
    ui.cardUnit = sella;
    state.log = ['— Round 3 —', 'Vex darts across the shallows', 'Pell holds the south bank'];
    announce("Sella's turn — click a blue tile to move (MOV 6), or click Sella to stay.");
  } else if (shot === 'action') {
    for (const u of state.units) if (u.spd > 6 || u.name === 'Ossa') u.acted = true;
    state.order = state.units.filter((u) => u.alive)
      .sort((a, b) => b.spd - a.spd || (a.side === 'hero' ? -1 : 1));
    state.turnIndex = state.order.findIndex((u) => u.name === 'Ivo');
    const ivo = poseUnit('Ivo', 5, 2, 20);
    const ghor = poseUnit('Ghor', 6, 3, 18);
    poseUnit('Ossa', 7, 3, 13);
    state.phase = 'target';
    state.attackTiles = targetsFrom(state, ivo).foes;
    state.cursor = { x: 6, y: 3 };
    ui.cardUnit = ivo;
    ui.hoverUnit = ghor;
    const [x0, y0] = tileCenter(ivo.x, ivo.y);
    const [x1, y1] = tileCenter(ghor.x, ghor.y);
    ui.projectiles = [{ x0, y0: y0 - 18, x1, y1: y1 - 14, t: 0.62, arc: 46, dx: 0.94, dy: 0.34, color: '#ffb347' }];
    floater(6, 3, 'CRIT 13!', '#ffd94d', 32);
    floater(7, 3, '-4', '#ffb347', 22);
    burst(6, 3, '#ffb347', 22, 2.8);
    for (const p of ui.particles) { p.x += p.vx * 7; p.y += p.vy * 7; }
    state.log = ['Ivo hits Ghor for 13 — critical!', 'Embers scorch Ossa for 4', '— Round 3 —'];
    announce('Ivo — Ember Tome! Splash scorches foes beside the target.');
    updateForecast();
  } else if (shot === 'victory') {
    startBattle(1);
    state.banner = null;
    state.round = 6;
    poseUnit('Bram', 5, 3, 24); poseUnit('Sella', 7, 4, 19); poseUnit('Wren', 4, 5, 16);
    poseUnit('Ivo', 8, 5, 14); poseUnit('Mira', 6, 5, 21);
    for (const u of state.units) if (u.side === 'foe') { u.alive = false; u.hp = 0; }
    state.kills = 12;
    state.result = 'victory';
    state.phase = 'over';
    ui.score = battleScore(state) + 600;
    ui.cardUnit = state.units.find((u) => u.name === 'Bram');
    state.log = ['Bram fells Cinder — felled!', 'Mira mends Sella (+14 HP)', '— Round 6 —'];
    announce('Victory!');
  }
  refreshButtons();
}

if (shotMode) stageShot();
else {
  state.phase = 'title';
  ui.cardUnit = state.units[0];
  pushLog(state, 'The raiders hold the causeway…');
  refreshButtons();
}

// ------------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = shotMode ? 0 : Math.min(50, now - last);
  last = now;
  if (!shotMode) ui.time = now;
  for (const p of ui.particles) {
    p.x += p.vx * dt / 16; p.y += p.vy * dt / 16; p.vy += 0.05 * dt / 16;
    p.life -= dt / 700;
  }
  ui.particles = ui.particles.filter((p) => p.life > 0);
  for (const f of ui.floaters) { f.y -= dt / 28; f.life -= dt / 1150; }
  ui.floaters = ui.floaters.filter((f) => f.life > 0);
  for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 380);
  state.shake = Math.max(0, state.shake - dt / 26);
  draw(ctx, state, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for headless play-tests; harmless in the browser.
window.__emberfall = { get state() { return state; }, ui, pressButton, clickTile, living };
