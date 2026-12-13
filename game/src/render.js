// Emberfall Tactics — all drawing. One 1280x720 canvas: the battlefield on
// the left, initiative queue / unit card / forecast / log on the right.
// Terrain and unit portraits are drawn with vector shapes, no image files.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE } from './config.js';
import { currentUnit, living, terrainAt, terrainChar, threatTiles, unitAt } from './state.js';

export const W = 1280;
export const H = 720;
const PANEL_X = 896;
const PANEL_W = 368;

function hash(x, y, salt = 0) {
  let n = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panel(ctx, x, y, w, h, fill = 'rgba(24,30,44,0.92)') {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(148,178,224,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#eef3ff', weight = 600, align = 'left') {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

const tileXY = (x, y) => [BOARD_X + x * TILE, BOARD_Y + y * TILE];

// ---------------------------------------------------------------- terrain
function drawTile(ctx, state, x, y, time) {
  const [px, py] = tileXY(x, y);
  const ch = terrainChar(state, x, y);
  const checker = (x + y) % 2 === 0;
  let base = checker ? '#7fa653' : '#759c4b';
  if (ch === '~') base = '#2e6f9e';
  if (ch === '=') base = checker ? '#c9b083' : '#bfa578';
  if (ch === 'h') base = checker ? '#9a8a55' : '#8f7f4e';
  if (ch === 'f') base = checker ? '#5d8a48' : '#557f42';
  if (ch === 'r') base = checker ? '#8d8578' : '#837b6e';
  if (ch === 'F' || ch === 'v') base = checker ? '#a89a7c' : '#9d9072';
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);

  // deterministic speckle so the meadow is not flat
  for (let i = 0; i < 7; i++) {
    const gx = px + 6 + hash(x, y, i) * (TILE - 12);
    const gy = py + 6 + hash(y, x, i + 20) * (TILE - 12);
    ctx.fillStyle = hash(x, y, i + 40) > 0.5 ? 'rgba(255,255,230,0.10)' : 'rgba(30,60,20,0.14)';
    ctx.beginPath();
    ctx.ellipse(gx, gy, 5 + hash(x, y, i + 60) * 7, 3, hash(x, y, i) * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (ch === '~') {
    ctx.strokeStyle = 'rgba(190,230,255,0.55)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 20 + Math.sin(time / 700 + x + i * 2) * 2.5;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = px + 8 + s * 14;
        const yy = wy + Math.sin(s * 1.7 + time / 500 + y) * 2.6;
        if (s === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(px, py, TILE, 5);
  }
  if (ch === '=') {
    ctx.fillStyle = 'rgba(120,92,54,0.5)';
    for (let i = 0; i < 4; i++) {
      const sx = px + 8 + hash(x, y, i + 80) * 48;
      const sy = py + 8 + hash(y, x, i + 90) * 48;
      rr(ctx, sx, sy, 13, 9, 3); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(105,80,45,0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
  if (ch === 'h') {
    ctx.fillStyle = '#b3a06a';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 58); ctx.lineTo(px + 36, py + 16); ctx.lineTo(px + 64, py + 58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#cbbd8a';
    ctx.beginPath();
    ctx.moveTo(px + 36, py + 16); ctx.lineTo(px + 64, py + 58); ctx.lineTo(px + 36, py + 58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8dfc2';
    ctx.beginPath();
    ctx.moveTo(px + 28, py + 28); ctx.lineTo(px + 36, py + 16); ctx.lineTo(px + 45, py + 29); ctx.lineTo(px + 36, py + 34);
    ctx.closePath(); ctx.fill();
  }
  if (ch === 'f') {
    const trees = [[20, 44, 1], [44, 34, 1.25], [30, 56, 0.85], [54, 54, 0.9]];
    for (const [tx, ty, s] of trees) {
      ctx.fillStyle = '#5a4028';
      ctx.fillRect(px + tx - 2.5 * s, py + ty, 5 * s, 10 * s);
      for (let layer = 0; layer < 3; layer++) {
        const wHalf = (15 - layer * 3.6) * s;
        const top = py + ty - (26 - layer * 8) * s;
        ctx.fillStyle = ['#2f6136', '#386f3e', '#43824a'][layer];
        ctx.beginPath();
        ctx.moveTo(px + tx - wHalf, top + 14 * s);
        ctx.lineTo(px + tx, top);
        ctx.lineTo(px + tx + wHalf, top + 14 * s);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  if (ch === 'r') {
    for (let i = 0; i < 5; i++) {
      const rx = px + 10 + hash(x, y, i + 110) * 44;
      const ry = py + 14 + hash(y, x, i + 120) * 40;
      const s = 7 + hash(x, y, i + 130) * 9;
      ctx.fillStyle = i % 2 ? '#6f675c' : '#7d7466';
      ctx.beginPath();
      ctx.moveTo(rx - s, ry + s * 0.6); ctx.lineTo(rx - s * 0.3, ry - s * 0.7);
      ctx.lineTo(rx + s * 0.7, ry - s * 0.4); ctx.lineTo(rx + s, ry + s * 0.6);
      ctx.closePath(); ctx.fill();
    }
  }
  if (ch === 'F') {
    ctx.fillStyle = '#7d8494';
    rr(ctx, px + 10, py + 22, 52, 40, 4); ctx.fill();
    ctx.fillStyle = '#98a1b3';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 12 + i * 13, py + 13, 9, 12);
    ctx.fillStyle = '#5c6373';
    rr(ctx, px + 29, py + 38, 14, 24, 6); ctx.fill();
    ctx.fillStyle = '#c9453c';
    ctx.beginPath();
    ctx.moveTo(px + 36, py + 13); ctx.lineTo(px + 52, py + 17); ctx.lineTo(px + 36, py + 22);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#454b59'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 36, py + 22); ctx.lineTo(px + 36, py + 8); ctx.stroke();
  }
  if (ch === 'v') {
    ctx.fillStyle = '#e6d7b8';
    rr(ctx, px + 14, py + 34, 44, 28, 3); ctx.fill();
    ctx.fillStyle = '#a8552f';
    ctx.beginPath();
    ctx.moveTo(px + 9, py + 36); ctx.lineTo(px + 36, py + 15); ctx.lineTo(px + 63, py + 36);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6b4a2c';
    rr(ctx, px + 30, py + 44, 12, 18, 4); ctx.fill();
    ctx.fillStyle = '#ffd977';
    ctx.fillRect(px + 19, py + 42, 8, 8);
    ctx.fillRect(px + 46, py + 42, 8, 8);
  }

  ctx.strokeStyle = 'rgba(20,34,22,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// ------------------------------------------------------------------- units
function drawWeapon(ctx, unit, cx, cy, s, flip) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(flip * s, s);
  ctx.lineCap = 'round';
  if (unit.glyph === 'sword') {
    ctx.strokeStyle = '#e8eef7'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(8, 6); ctx.lineTo(24, -16); ctx.stroke();
    ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(4, 2); ctx.lineTo(12, 10); ctx.stroke();
  } else if (unit.glyph === 'axe') {
    ctx.strokeStyle = '#7a5636'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(8, 10); ctx.lineTo(20, -16); ctx.stroke();
    ctx.fillStyle = '#cfd8e6';
    ctx.beginPath();
    ctx.moveTo(20, -18); ctx.quadraticCurveTo(34, -12, 31, 2); ctx.quadraticCurveTo(24, -4, 18, -4);
    ctx.closePath(); ctx.fill();
  } else if (unit.glyph === 'bow') {
    ctx.strokeStyle = '#7a5636'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(14, -4, 17, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,240,0.9)'; ctx.lineWidth = 1.6;
    const topX = 14 + 17 * Math.cos(-1.25), topY = -4 + 17 * Math.sin(-1.25);
    const botX = 14 + 17 * Math.cos(1.25), botY = -4 + 17 * Math.sin(1.25);
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(botX, botY); ctx.stroke();
    ctx.strokeStyle = '#e8eef7'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(2, -4); ctx.lineTo(26, -4); ctx.stroke();
  } else if (unit.glyph === 'staff') {
    ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(12, 14); ctx.lineTo(20, -18); ctx.stroke();
    const glow = ctx.createRadialGradient(21, -21, 1, 21, -21, 13);
    glow.addColorStop(0, 'rgba(255,214,120,0.95)');
    glow.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(21, -21, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(21, -21, 5, 0, Math.PI * 2); ctx.fill();
  } else if (unit.glyph === 'mace') {
    ctx.strokeStyle = '#7a5636'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(8, 10); ctx.lineTo(20, -10); ctx.stroke();
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath(); ctx.arc(22, -14, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.arc(19, -17, 3, 0, Math.PI * 2); ctx.fill();
  } else if (unit.glyph === 'lance') {
    ctx.strokeStyle = '#c8d4e4'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(30, -20); ctx.stroke();
    ctx.fillStyle = unit.color;
    ctx.beginPath();
    ctx.moveTo(24, -14); ctx.lineTo(14, -8); ctx.lineTo(20, -2);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// A chunky little warrior: team-coloured base ring, cloak, headgear by class.
export function drawUnitFigure(ctx, unit, cx, cy, s, time, dimmed) {
  const bob = Math.sin(time / 480 + unit.bobSeed) * 1.6 * s;
  ctx.save();
  ctx.globalAlpha = dimmed ? 0.55 : 1;
  // ground shadow + team ring
  ctx.fillStyle = 'rgba(10,20,12,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24 * s, 24 * s, 8 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? '#57b6ff' : '#ff6a5e';
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath(); ctx.ellipse(cx, cy + 23 * s, 23 * s, 8.5 * s, 0, 0, Math.PI * 2); ctx.stroke();

  if (unit.mounted) {
    // horse: barrel body, neck, head, legs, tail
    ctx.fillStyle = unit.side === 'hero' ? '#8a6a4a' : '#5e4a3a';
    rr(ctx, cx - 25 * s, cy + 2 * s + bob, 46 * s, 17 * s, 8 * s); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 14 * s, cy + 6 * s + bob);
    ctx.lineTo(cx + 28 * s, cy - 10 * s + bob);
    ctx.lineTo(cx + 36 * s, cy - 4 * s + bob);
    ctx.lineTo(cx + 24 * s, cy + 10 * s + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = unit.side === 'hero' ? '#8a6a4a' : '#5e4a3a';
    ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
    for (const lx of [-18, -8, 10, 18]) {
      ctx.beginPath();
      ctx.moveTo(cx + lx * s, cy + 16 * s + bob);
      ctx.lineTo(cx + lx * s, cy + 26 * s);
      ctx.stroke();
    }
    ctx.strokeStyle = '#3d2c1e'; ctx.lineWidth = 4.5 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 25 * s, cy + 4 * s + bob);
    ctx.quadraticCurveTo(cx - 33 * s, cy + 14 * s, cx - 29 * s, cy + 24 * s);
    ctx.stroke();
    ctx.fillStyle = unit.color;
    rr(ctx, cx - 12 * s, cy - 1 * s + bob, 24 * s, 10 * s, 4 * s); ctx.fill();
  }

  const bodyY = cy + (unit.mounted ? -16 : 0) * s + bob;
  // cloak / torso
  ctx.fillStyle = unit.color;
  ctx.beginPath();
  ctx.moveTo(cx - 15 * s, bodyY + 24 * s);
  ctx.quadraticCurveTo(cx - 16 * s, bodyY - 4 * s, cx - 8 * s, bodyY - 10 * s);
  ctx.lineTo(cx + 8 * s, bodyY - 10 * s);
  ctx.quadraticCurveTo(cx + 16 * s, bodyY - 4 * s, cx + 15 * s, bodyY + 24 * s);
  ctx.closePath(); ctx.fill();
  // chest plate / sash
  ctx.fillStyle = unit.trim;
  ctx.beginPath();
  ctx.moveTo(cx - 8 * s, bodyY - 9 * s);
  ctx.lineTo(cx + 8 * s, bodyY - 9 * s);
  ctx.lineTo(cx + 5 * s, bodyY + 6 * s);
  ctx.lineTo(cx - 5 * s, bodyY + 6 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(cx - 13 * s, bodyY + 12 * s, 26 * s, 4.5 * s);
  // shield for the front-line classes
  if (unit.glyph === 'sword' || unit.glyph === 'axe') {
    ctx.fillStyle = unit.side === 'hero' ? '#9db8d8' : '#8a5a52';
    ctx.beginPath();
    ctx.moveTo(cx - 22 * s, bodyY - 6 * s);
    ctx.lineTo(cx - 9 * s, bodyY - 6 * s);
    ctx.lineTo(cx - 9 * s, bodyY + 12 * s);
    ctx.quadraticCurveTo(cx - 15.5 * s, bodyY + 19 * s, cx - 22 * s, bodyY + 12 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,26,40,0.55)'; ctx.lineWidth = 1.6 * s; ctx.stroke();
    ctx.fillStyle = unit.trim;
    ctx.beginPath(); ctx.arc(cx - 15.5 * s, bodyY + 3 * s, 3.4 * s, 0, Math.PI * 2); ctx.fill();
  }
  // head
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(cx, bodyY - 19 * s, 10.5 * s, 0, Math.PI * 2); ctx.fill();
  // eyes
  ctx.fillStyle = '#26303f';
  ctx.beginPath(); ctx.arc(cx - 3.6 * s, bodyY - 18.5 * s, 1.5 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 3.6 * s, bodyY - 18.5 * s, 1.5 * s, 0, Math.PI * 2); ctx.fill();
  // headgear by class
  if (unit.glyph === 'sword' || unit.glyph === 'lance') {
    ctx.fillStyle = '#b9c7da';
    ctx.beginPath(); ctx.arc(cx, bodyY - 21 * s, 11 * s, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 11 * s, bodyY - 22 * s, 22 * s, 3.4 * s);
    ctx.fillStyle = unit.color;
    ctx.beginPath();
    ctx.moveTo(cx, bodyY - 32 * s);
    ctx.quadraticCurveTo(cx + 13 * s, bodyY - 30 * s, cx + 12 * s, bodyY - 20 * s);
    ctx.quadraticCurveTo(cx + 5 * s, bodyY - 26 * s, cx, bodyY - 25 * s);
    ctx.closePath(); ctx.fill();
  } else if (unit.glyph === 'axe') {
    ctx.fillStyle = '#6e7686';
    ctx.beginPath(); ctx.arc(cx, bodyY - 21 * s, 11 * s, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#e8e2d2';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 10 * s, bodyY - 24 * s);
      ctx.quadraticCurveTo(cx + dir * 19 * s, bodyY - 28 * s, cx + dir * 18 * s, bodyY - 36 * s);
      ctx.quadraticCurveTo(cx + dir * 13 * s, bodyY - 29 * s, cx + dir * 9 * s, bodyY - 29 * s);
      ctx.closePath(); ctx.fill();
    }
    if (unit.boss) {
      ctx.fillStyle = '#f2c94c';
      ctx.beginPath();
      ctx.moveTo(cx - 8 * s, bodyY - 30 * s); ctx.lineTo(cx - 4 * s, bodyY - 39 * s);
      ctx.lineTo(cx, bodyY - 31 * s); ctx.lineTo(cx + 4 * s, bodyY - 39 * s);
      ctx.lineTo(cx + 8 * s, bodyY - 30 * s);
      ctx.closePath(); ctx.fill();
    }
  } else if (unit.glyph === 'bow') {
    ctx.fillStyle = unit.color;
    ctx.beginPath(); ctx.arc(cx, bodyY - 20 * s, 11.5 * s, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
    ctx.fillRect(cx - 11.5 * s, bodyY - 21 * s, 4.5 * s, 13 * s);
    ctx.beginPath();
    ctx.moveTo(cx - 11 * s, bodyY - 20 * s);
    ctx.quadraticCurveTo(cx - 14 * s, bodyY - 4 * s, cx - 9 * s, bodyY + 2 * s);
    ctx.lineTo(cx - 4 * s, bodyY - 8 * s);
    ctx.closePath(); ctx.fill();
  } else if (unit.glyph === 'staff') {
    ctx.fillStyle = unit.color;
    ctx.beginPath();
    ctx.moveTo(cx - 13 * s, bodyY - 16 * s);
    ctx.lineTo(cx + 2 * s, bodyY - 42 * s);
    ctx.lineTo(cx + 13 * s, bodyY - 16 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(cx - 13 * s, bodyY - 19 * s, 26 * s, 4 * s);
  } else if (unit.glyph === 'mace') {
    ctx.fillStyle = '#f6e7c8';
    ctx.beginPath(); ctx.arc(cx, bodyY - 20 * s, 11.5 * s, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 11.5 * s, bodyY - 21 * s, 5 * s, 16 * s);
    ctx.fillRect(cx + 6.5 * s, bodyY - 21 * s, 5 * s, 16 * s);
    ctx.strokeStyle = '#f2c94c'; ctx.lineWidth = 2.4 * s;
    ctx.beginPath(); ctx.arc(cx, bodyY - 34 * s, 6.5 * s, 0, Math.PI * 2); ctx.stroke();
  }

  drawWeapon(ctx, unit, cx, bodyY, s, unit.side === 'hero' ? 1 : -1);

  if (unit.flash > 0) {
    ctx.globalAlpha = unit.flash * 0.75;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, bodyY - 4 * s, 24 * s, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = dimmed ? 0.55 : 1;
  }
  ctx.restore();
}

function drawUnitOnBoard(ctx, state, unit, time, isCurrent) {
  const cx = BOARD_X + (unit.px + 0.5) * TILE;
  const cy = BOARD_Y + (unit.py + 0.5) * TILE + 4;
  if (isCurrent) {
    const pulse = 1 + Math.sin(time / 260) * 0.07;
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 24, 29 * pulse, 11 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    // bouncing arrow over the active unit
    const ay = cy - 58 + Math.sin(time / 240) * 4;
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(cx - 10, ay); ctx.lineTo(cx + 10, ay); ctx.lineTo(cx, ay + 13);
    ctx.closePath(); ctx.fill();
  }
  drawUnitFigure(ctx, unit, cx, cy, 1, time, unit.acted && state.phase !== 'title');
  // name + HP bar
  const barW = 52;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(12,16,26,0.78)';
  rr(ctx, cx - barW / 2 - 2, cy + 30, barW + 4, 17, 5); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#5fd35f' : frac > 0.25 ? '#f2c94c' : '#ff6a5e';
  if (frac > 0) { rr(ctx, cx - barW / 2, cy + 41, barW * frac, 5, 2.5); ctx.fill(); }
  text(ctx, `${unit.name} ${unit.hp}`, cx, cy + 35.5, 11.5, '#ffffff', 700, 'center');
}

// ------------------------------------------------------------------ panels
function drawTopBar(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, 72);
  grad.addColorStop(0, '#232f47');
  grad.addColorStop(1, '#161f31');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 72);
  ctx.fillStyle = '#f2a541';
  ctx.fillRect(0, 70, W, 2);
  text(ctx, 'EMBERFALL TACTICS', 20, 26, 27, '#ffd98a', 800);
  text(ctx, state.chapter.title, 20, 53, 15.5, '#b9c9e4', 600);
  const foes = living(state, 'foe').length;
  const heroes = living(state, 'hero').length;
  const chips = [
    [`ROUND ${state.round}`, '#ffd94d'],
    [`Heroes ${heroes}`, '#7cc4ff'],
    [`Foes ${foes}`, '#ff9a8f'],
  ];
  let cx = 640;
  for (const [label, color] of chips) {
    ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(label).width + 26;
    rr(ctx, cx, 16, w, 40, 10);
    ctx.fillStyle = 'rgba(10,15,26,0.55)'; ctx.fill();
    ctx.strokeStyle = 'rgba(148,178,224,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, label, cx + w / 2, 37, 16, color, 700, 'center');
    cx += w + 12;
  }
  text(ctx, `Objective: ${state.chapter.objective}`, 1264, 53, 14.5, '#d7e4f7', 600, 'right');
}

function drawTurnOrder(ctx, state, time) {
  panel(ctx, PANEL_X, 84, PANEL_W, 196);
  text(ctx, 'TURN ORDER', PANEL_X + 16, 104, 16, '#ffd98a', 800);
  text(ctx, 'fastest acts first', PANEL_X + PANEL_W - 16, 104, 13, '#93a7c6', 600, 'right');
  const cur = state.phase === 'over' || state.phase === 'title' ? null : currentUnit(state);
  const queue = state.order.filter((u) => u.alive);
  const startIdx = Math.max(0, queue.indexOf(cur));
  const shown = queue.slice(startIdx, startIdx + 5);
  shown.forEach((u, i) => {
    const y = 122 + i * 30;
    const isCur = u === cur;
    rr(ctx, PANEL_X + 10, y, PANEL_W - 20, 27, 8);
    ctx.fillStyle = isCur ? 'rgba(242,165,65,0.30)' : u.acted ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
    ctx.fill();
    if (isCur) { ctx.strokeStyle = '#f2a541'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.arc(PANEL_X + 28, y + 13.5, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = u.side === 'hero' ? '#57b6ff' : '#ff6a5e'; ctx.lineWidth = 2.4; ctx.stroke();
    text(ctx, u.name[0], PANEL_X + 28, y + 14, 12, '#ffffff', 800, 'center');
    const label = `${u.name} · ${u.label}`;
    text(ctx, label, PANEL_X + 46, y + 14, 15, u.acted ? '#7d8ca6' : '#eef3ff', isCur ? 800 : 600);
    const status = u.acted ? 'done' : isCur ? 'ACTING' : `SPD ${u.spd}`;
    text(ctx, status, PANEL_X + PANEL_W - 20, y + 14, 13.5, isCur ? '#ffd94d' : '#93a7c6', 700, 'right');
    text(ctx, `${u.hp}/${u.maxHp}`, PANEL_X + PANEL_W - 92, y + 14, 13.5, '#c8d6ee', 600, 'right');
  });
  void time;
}

function drawUnitCard(ctx, state, ui) {
  const y0 = 290;
  panel(ctx, PANEL_X, y0, PANEL_W, 172);
  const unit = ui.cardUnit;
  if (!unit) {
    text(ctx, 'Select a unit', PANEL_X + 18, y0 + 30, 17, '#b9c9e4', 700);
    return;
  }
  // portrait backdrop
  const grad = ctx.createLinearGradient(PANEL_X, y0, PANEL_X, y0 + 172);
  grad.addColorStop(0, unit.side === 'hero' ? '#274b73' : '#6e2f35');
  grad.addColorStop(1, '#1a2336');
  rr(ctx, PANEL_X + 10, y0 + 10, 104, 152, 10);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.2; ctx.stroke();
  drawUnitFigure(ctx, unit, PANEL_X + 62, y0 + 86, 1.55, ui.time, false);

  const tx = PANEL_X + 128;
  text(ctx, unit.name, tx, y0 + 28, 24, '#ffffff', 800);
  text(ctx, `${unit.label}${unit.boss ? ' — BOSS' : ''} · ${unit.side === 'hero' ? 'Hero' : 'Foe'}`, tx, y0 + 52, 14.5, unit.side === 'hero' ? '#7cc4ff' : '#ff9a8f', 700);
  // HP bar
  const frac = Math.max(0, unit.hp / unit.maxHp);
  rr(ctx, tx, y0 + 64, 222, 16, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
  if (frac > 0) {
    rr(ctx, tx, y0 + 64, 222 * frac, 16, 6);
    ctx.fillStyle = frac > 0.5 ? '#5fd35f' : frac > 0.25 ? '#f2c94c' : '#ff6a5e';
    ctx.fill();
  }
  text(ctx, `HP ${unit.hp} / ${unit.maxHp}`, tx + 111, y0 + 72.5, 13.5, '#ffffff', 800, 'center');
  const stats = [
    ['ATK', unit.atk], ['DEF', unit.def], ['SPD', unit.spd],
    ['MOV', unit.mov], ['RNG', unit.range[0] === unit.range[1] ? unit.range[0] : `${unit.range[0]}-${unit.range[1]}`],
    ['HEAL', unit.heal || '—'],
  ];
  stats.forEach(([label, value], i) => {
    const sx = tx + (i % 3) * 76;
    const sy = y0 + 98 + Math.floor(i / 3) * 34;
    text(ctx, label, sx, sy, 12, '#93a7c6', 700);
    text(ctx, String(value), sx + 40, sy, 17, '#eef3ff', 800);
  });
  const notes = [];
  if (unit.charge) notes.push(`Charge +${unit.charge} (move 3+)`);
  if (unit.splash) notes.push(`Splash ${unit.splash} nearby`);
  if (unit.heal) notes.push(`Mend an ally for ${unit.heal}`);
  text(ctx, `${unit.weapon}${notes.length ? ' · ' + notes[0] : ''}`, tx, y0 + 158, 13.5, '#ffd98a', 600);
}

function drawForecast(ctx, ui) {
  if (!ui.forecast) return;
  const { attacker, defender, f, healing } = ui.forecast;
  const y0 = 472;
  panel(ctx, PANEL_X, y0, PANEL_W, 96, 'rgba(58,30,34,0.94)');
  if (healing) {
    text(ctx, `${attacker.name} mends ${defender.name}`, PANEL_X + 16, y0 + 24, 17, '#b8ffc4', 800);
    text(ctx, `Restores ${Math.min(attacker.heal, defender.maxHp - defender.hp)} HP`, PANEL_X + 16, y0 + 52, 16, '#eef3ff', 600);
    text(ctx, 'Click the ally again to confirm', PANEL_X + 16, y0 + 78, 13.5, '#93a7c6', 600);
    return;
  }
  text(ctx, `${attacker.name}  →  ${defender.name}`, PANEL_X + 16, y0 + 22, 17.5, '#ffffff', 800);
  const lines = [
    `Damage ${f.damage}${f.chargeBonus ? ` (charge +${f.chargeBonus})` : ''}   Hit ${f.hit}%   Crit ${f.crit}%`,
    f.kills ? 'This strike fells the foe!' : `Foe left at ${Math.max(0, defender.hp - f.damage)} HP if it lands`,
    f.counter ? `Counter: ${f.counter.damage} dmg at ${f.counter.hit}%` : 'No counterattack',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, PANEL_X + 16, y0 + 48 + i * 19, 14.5, i === 1 && f.kills ? '#ffd94d' : '#d7e4f7', i === 0 ? 700 : 600);
  });
}

function drawLogAndButtons(ctx, state, ui) {
  const y0 = ui.forecast ? 578 : 472;
  const logH = ui.forecast ? 52 : 96;
  panel(ctx, PANEL_X, y0, PANEL_W, logH);
  text(ctx, 'BATTLE LOG', PANEL_X + 16, y0 + 16, 13, '#ffd98a', 800);
  state.log.slice(0, ui.forecast ? 1 : 3).forEach((line, i) => {
    text(ctx, line, PANEL_X + 16, y0 + 38 + i * 20, 13.5, i === 0 ? '#eef3ff' : '#9fb2cf', 600);
  });
  for (const b of ui.buttons) {
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fillStyle = !b.enabled ? 'rgba(70,80,100,0.5)' : b.hot ? '#c97b1e' : '#2c4a73';
    ctx.fill();
    ctx.strokeStyle = b.hot && b.enabled ? '#ffd94d' : 'rgba(148,178,224,0.5)';
    ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 0.5, 16, b.enabled ? '#ffffff' : '#8d9bb4', 800, 'center');
  }
}

function drawHighlights(ctx, state, ui, time) {
  const cur = currentUnit(state);
  // enemy danger preview while hovering a foe
  if (ui.hoverUnit && ui.hoverUnit.side === 'foe' && state.phase !== 'target') {
    for (const t of threatTiles(state, ui.hoverUnit)) {
      const [px, py] = tileXY(t.x, t.y);
      ctx.fillStyle = 'rgba(255,70,55,0.28)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
  }
  if (state.phase === 'move' && cur && cur.side === 'hero') {
    for (const node of state.moveTiles.values()) {
      const [px, py] = tileXY(node.x, node.y);
      ctx.fillStyle = 'rgba(22,92,235,0.58)';
      rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(170,215,255,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    // path preview to the hovered / cursor tile
    const dest = state.moveTiles.get(`${state.cursor.x},${state.cursor.y}`);
    if (dest && dest.path.length > 1) {
      ctx.fillStyle = '#ffffff';
      for (const step of dest.path.slice(1)) {
        const [px, py] = tileXY(step.x, step.y);
        ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 6, 0, Math.PI * 2); ctx.fill();
      }
      const [px, py] = tileXY(dest.x, dest.y);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4;
      rr(ctx, px + 4, py + 4, TILE - 8, TILE - 8, 10); ctx.stroke();
    }
  }
  if (state.phase === 'target' && cur) {
    for (const t of threatTiles(state, cur)) {
      const [px, py] = tileXY(t.x, t.y);
      ctx.fillStyle = 'rgba(235,55,40,0.46)';
      rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 9); ctx.fill();
    }
    const pulse = 0.65 + Math.sin(time / 200) * 0.35;
    for (const foe of state.attackTiles) {
      const [px, py] = tileXY(foe.x, foe.y);
      ctx.strokeStyle = `rgba(255,80,60,${pulse})`;
      ctx.lineWidth = 4;
      rr(ctx, px + 4, py + 4, TILE - 8, TILE - 8, 10); ctx.stroke();
      // crossed-swords marker: an X in a badge
      ctx.fillStyle = '#d63a2e';
      ctx.beginPath(); ctx.arc(px + TILE - 13, py + 13, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px + TILE - 18, py + 8); ctx.lineTo(px + TILE - 8, py + 18);
      ctx.moveTo(px + TILE - 8, py + 8); ctx.lineTo(px + TILE - 18, py + 18);
      ctx.stroke();
    }
    for (const ally of state.healTiles) {
      const [px, py] = tileXY(ally.x, ally.y);
      ctx.strokeStyle = `rgba(90,255,150,${pulse})`;
      ctx.lineWidth = 4;
      rr(ctx, px + 4, py + 4, TILE - 8, TILE - 8, 10); ctx.stroke();
      ctx.fillStyle = '#2e9e57';
      ctx.beginPath(); ctx.arc(px + TILE - 13, py + 13, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px + TILE - 15, py + 7, 4, 12);
      ctx.fillRect(px + TILE - 19, py + 11, 12, 4);
    }
  }
  // keyboard cursor
  if (state.phase === 'move' || state.phase === 'target' || state.phase === 'action') {
    const [px, py] = tileXY(state.cursor.x, state.cursor.y);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    const c = 15;
    for (const [sx, sy, dx, dy] of [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(px + sx * TILE + dx * 3, py + sy * TILE + dy * (3 + c));
      ctx.lineTo(px + sx * TILE + dx * 3, py + sy * TILE + dy * 3);
      ctx.lineTo(px + sx * TILE + dx * (3 + c), py + sy * TILE + dy * 3);
      ctx.stroke();
    }
  }
}

function drawFx(ctx, ui) {
  for (const p of ui.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const proj of ui.projectiles) {
    const x = proj.x0 + (proj.x1 - proj.x0) * proj.t;
    const y = proj.y0 + (proj.y1 - proj.y0) * proj.t - Math.sin(proj.t * Math.PI) * proj.arc;
    ctx.strokeStyle = proj.color;
    ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - proj.dx * 16, y - proj.dy * 16);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = proj.color;
    ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  for (const f of ui.floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = `800 ${f.size}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,14,24,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawBottomBar(ctx, state, ui) {
  panel(ctx, BOARD_X, 668, COLS * TILE, 44);
  text(ctx, ui.instruction, BOARD_X + 16, 690, 16.5, '#ffd98a', 700);
  const t = terrainAt(state, state.cursor.x, state.cursor.y);
  const who = unitAt(state, state.cursor.x, state.cursor.y);
  const info = who ? `${who.name} · ${t.name}` : t ? `${t.name}${t.def ? ` · DEF +${t.def}` : ''}${t.avoid ? ` · Avoid ${t.avoid}` : ''}${t.heals ? ` · heals ${t.heals}` : ''}` : '';
  text(ctx, info, BOARD_X + COLS * TILE - 16, 690, 14.5, '#b9c9e4', 600, 'right');
}

function drawBanner(ctx, state, time) {
  if (!state.banner) return;
  const age = time - state.banner.at;
  if (age > 2100) return;
  const alpha = age < 250 ? age / 250 : age > 1700 ? (2100 - age) / 400 : 1;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const grad = ctx.createLinearGradient(0, 330, 0, 430);
  grad.addColorStop(0, 'rgba(16,22,38,0)');
  grad.addColorStop(0.25, 'rgba(16,22,38,0.88)');
  grad.addColorStop(0.75, 'rgba(16,22,38,0.88)');
  grad.addColorStop(1, 'rgba(16,22,38,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 330, 880, 100);
  text(ctx, state.banner.text, 440, 372, 40, '#ffd98a', 800, 'center');
  if (state.banner.sub) text(ctx, state.banner.sub, 440, 408, 17, '#d7e4f7', 600, 'center');
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, state, ui, time) {
  ctx.fillStyle = 'rgba(10,14,26,0.62)';
  ctx.fillRect(0, 72, W, H - 72);
  panel(ctx, 300, 118, 680, 478, 'rgba(20,28,46,0.96)');
  text(ctx, 'EMBERFALL', 640, 196, 64, '#ffd98a', 800, 'center');
  text(ctx, 'T A C T I C S', 640, 246, 34, '#7cc4ff', 800, 'center');
  text(ctx, 'Five heroes. Two battlefields. Every turn counts.', 640, 292, 18, '#d7e4f7', 600, 'center');
  const lines = [
    'Units act in initiative order — fastest first, shown at right.',
    'Blue tiles are movement, red tiles are weapon reach.',
    'Forests and forts soak damage; hills steady a shot; rivers block.',
    'Lancers charge, pyromancers splash, clerics mend.',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 336 + i * 28, 16.5, '#b9c9e4', 600, 'center'));
  // hero parade
  const heroes = state.units.filter((u) => u.side === 'hero');
  heroes.forEach((u, i) => {
    drawUnitFigure(ctx, u, 452 + i * 94, 478, 1.15, time + i * 140, false);
    text(ctx, u.name, 452 + i * 94, 524, 14, '#eef3ff', 700, 'center');
  });
  for (const b of ui.overlayButtons) {
    rr(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = b.hot ? '#c97b1e' : '#2c4a73';
    ctx.fill();
    ctx.strokeStyle = b.hot ? '#ffd94d' : 'rgba(148,178,224,0.6)';
    ctx.lineWidth = 2; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 0.5, 19, '#ffffff', 800, 'center');
  }
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10,14,26,0.72)';
  ctx.fillRect(0, 72, W, H - 72);
  panel(ctx, 330, 118, 620, 484, 'rgba(20,28,46,0.97)');
  text(ctx, 'HOW TO PLAY', 640, 158, 32, '#ffd98a', 800, 'center');
  const rows = [
    ['Mouse', 'Click a blue tile to move, then a red foe to strike'],
    ['Arrows / WASD', 'Move the white cursor'],
    ['Enter', 'Confirm the cursor tile'],
    ['Esc', 'Take back a move before acting'],
    ['Space', 'Wait — end this unit\u2019s turn'],
    ['H', 'This help · M sound · R restart chapter'],
    ['', ''],
    ['Initiative', 'SPD decides the queue at right; heroes win ties'],
    ['Terrain', 'Pinewood DEF+2 Avoid 20 · Fort DEF+3, heals 6'],
    ['Charge', 'Mounted units gain ATK after moving 3+ tiles'],
    ['Splash', 'Ember and hex scorch foes beside the target'],
    ['Counter', 'A surviving foe in range strikes back'],
  ];
  rows.forEach(([k, v], i) => {
    if (!k) return;
    text(ctx, k, 392, 204 + i * 31, 16, '#ffd98a', 800);
    text(ctx, v, 566, 204 + i * 31, 15.5, '#d7e4f7', 600);
  });
  text(ctx, 'Press H or click anywhere to return', 640, 572, 15, '#93a7c6', 600, 'center');
}

function drawEnd(ctx, state, ui, time) {
  const victory = state.result === 'victory';
  ctx.fillStyle = victory ? 'rgba(24,32,14,0.55)' : 'rgba(36,12,14,0.62)';
  ctx.fillRect(0, 72, W, H - 72);
  panel(ctx, 330, 168, 620, 384, 'rgba(20,28,46,0.96)');
  text(ctx, victory ? 'VICTORY!' : 'DEFEAT', 640, 232, 58, victory ? '#ffd94d' : '#ff8f84', 800, 'center');
  const sub = victory
    ? (state.chapterIndex === 0 ? 'The causeway is yours. Emberfall still burns…' : 'Emberfall breathes again. The bell rings clear.')
    : 'The heroes fall, but the ember is not out. Try again.';
  text(ctx, sub, 640, 282, 17.5, '#d7e4f7', 600, 'center');
  const heroesLeft = living(state, 'hero');
  text(ctx, `Rounds ${state.round}    Foes felled ${state.kills}    Heroes standing ${heroesLeft.length}/5`, 640, 326, 17, '#b9c9e4', 700, 'center');
  text(ctx, `Score ${ui.score}`, 640, 362, 26, '#ffd98a', 800, 'center');
  heroesLeft.forEach((u, i) => {
    drawUnitFigure(ctx, u, 640 + (i - (heroesLeft.length - 1) / 2) * 92, 428, 1.1, time + i * 160, false);
  });
  for (const b of ui.overlayButtons) {
    rr(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = b.hot ? '#c97b1e' : '#2c4a73';
    ctx.fill();
    ctx.strokeStyle = b.hot ? '#ffd94d' : 'rgba(148,178,224,0.6)';
    ctx.lineWidth = 2; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 0.5, 18, '#ffffff', 800, 'center');
  }
}

export function draw(ctx, state, ui) {
  const time = ui.time;
  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1c2740');
  bg.addColorStop(1, '#101827');
  ctx.fillStyle = bg;
  ctx.fillRect(-12, -12, W + 24, H + 24);

  // board frame + tiles
  rr(ctx, BOARD_X - 6, BOARD_Y - 6, COLS * TILE + 12, ROWS * TILE + 12, 12);
  ctx.fillStyle = '#2a2118';
  ctx.fill();
  ctx.strokeStyle = '#8a6a3c'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.save();
  rr(ctx, BOARD_X, BOARD_Y, COLS * TILE, ROWS * TILE, 7);
  ctx.clip();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, state, x, y, time);
  drawHighlights(ctx, state, ui, time);
  const cur = currentUnit(state);
  const sorted = state.units.filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnitOnBoard(ctx, state, u, time, u === cur && state.phase !== 'title' && state.phase !== 'over');
  drawFx(ctx, ui);
  ctx.restore();

  drawTopBar(ctx, state);
  drawTurnOrder(ctx, state, time);
  drawUnitCard(ctx, state, ui);
  drawForecast(ctx, ui);
  drawLogAndButtons(ctx, state, ui);
  drawBottomBar(ctx, state, ui);
  drawBanner(ctx, state, time);
  if (state.phase === 'title') drawTitle(ctx, state, ui, time);
  if (state.phase === 'over') drawEnd(ctx, state, ui, time);
  if (ui.help) drawHelp(ctx);
  ctx.restore();
}
