// render-sheet.js — drawing the frozen harbour sheet.
// Daylight on pale green-blue harbour ice: fishing boats frozen in at a
// list along the boards, mooring posts and ropes, a waterline stain that
// tilts with the tide, and the big tide gauge the whole game is about.

import { SHEET } from './physics.js';
import { TEAMS } from './scoring.js';
import { tideGaugeText } from './tide.js';

export const VIEW = { width: 1280, height: 800 };

const INK = '#17303a';
const ICE_LIGHT = '#e8f2ee';
const ICE_MID = '#cfe4de';
const ICE_DEEP = '#a9ccc4';
const TIMBER = '#7a5c40';
const TIMBER_DARK = '#5b4230';

export function drawHarbourBackdrop(ctx, tiltDeg, timeMs) {
  // Sky-pale harbour water beyond the ice, top and bottom.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#b9d6d2');
  grad.addColorStop(0.5, '#d7e9e4');
  grad.addColorStop(1, '#a8c8c4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawFrozenBoat(ctx, 860, 96, 1, '#b3543f', tiltDeg);
  drawFrozenBoat(ctx, 640, 726, -1, '#2e6f79', tiltDeg);
  drawFrozenBoat(ctx, 1085, 726, 1, '#c98a3d', tiltDeg);
  drawMooringPosts(ctx, tiltDeg);
  drawIceField(ctx, tiltDeg, timeMs);
}

// A fishing boat frozen in at a list, hull tilted the way the sheet tilts.
function drawFrozenBoat(ctx, x, y, flip, hullColour, tiltDeg) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  ctx.rotate((tiltDeg * Math.PI) / 180 * 1.6 + 0.03);
  // hull
  ctx.fillStyle = hullColour;
  ctx.beginPath();
  ctx.moveTo(-118, 0); ctx.lineTo(118, 0); ctx.lineTo(88, 34);
  ctx.lineTo(-78, 34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-118, -6, 236, 7);
  // cabin and mast
  ctx.fillStyle = '#f3ede0';
  ctx.fillRect(-58, -40, 62, 36);
  ctx.fillStyle = INK;
  ctx.fillRect(-48, -32, 16, 14); ctx.fillRect(-22, -32, 16, 14);
  ctx.strokeStyle = TIMBER_DARK; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(34, -4); ctx.lineTo(34, -92); ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(34, -92); ctx.lineTo(112, -2);
  ctx.moveTo(34, -92); ctx.lineTo(-70, -2); ctx.stroke();
  // crates and nets on deck
  ctx.fillStyle = TIMBER;
  ctx.fillRect(52, -22, 30, 20); ctx.fillRect(84, -16, 24, 14);
  ctx.strokeStyle = 'rgba(23,48,58,0.5)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(-100 + i * 12, 2); ctx.lineTo(-92 + i * 12, 30); ctx.stroke();
  }
  ctx.restore();
  // ice collar where hull meets sheet
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(x, y + 36 * flip * flip, 138, 13, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawMooringPosts(ctx, tiltDeg) {
  for (const [x, y] of [[120, 120], [640, 112], [1180, 128], [180, 688], [700, 696], [1160, 684]]) {
    ctx.fillStyle = TIMBER_DARK;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((tiltDeg * Math.PI) / 180);
    ctx.fillRect(-7, -30, 14, 52);
    ctx.fillStyle = TIMBER;
    ctx.fillRect(-7, -30, 14, 8);
    ctx.restore();
    ctx.strokeStyle = 'rgba(91,66,48,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y - 18);
    ctx.quadraticCurveTo(x + 46, y + 6, x + 92, y - 14);
    ctx.stroke();
  }
}

function drawIceField(ctx, tiltDeg, timeMs) {
  const { left, right, top, bottom } = SHEET;
  // The sheet itself, with a soft shadow on the harbour ice.
  ctx.fillStyle = 'rgba(23,48,58,0.18)';
  roundRect(ctx, left - 14, top - 6, right - left + 28, bottom - top + 30, 18); ctx.fill();
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, ICE_LIGHT);
  ice.addColorStop(0.55, ICE_MID);
  ice.addColorStop(1, ICE_DEEP);
  ctx.fillStyle = ice;
  roundRect(ctx, left - 18, top - 18, right - left + 36, bottom - top + 36, 16); ctx.fill();
  // Pebble speckle, fixed pattern so the sheet reads as pebbled ice.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 260; i++) {
    const px = left + ((i * 173) % (right - left));
    const py = top + ((i * 97) % (bottom - top));
    ctx.fillRect(px, py, 2.4, 2.4);
  }
  // Boards with the tilted waterline stain: the harbour's own tide gauge.
  ctx.strokeStyle = TIMBER; ctx.lineWidth = 10;
  roundRect(ctx, left - 18, top - 18, right - left + 36, bottom - top + 36, 16); ctx.stroke();
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, left - 18, top - 18, right - left + 36, bottom - top + 36, 16);
  ctx.clip();
  ctx.strokeStyle = 'rgba(31,111,139,0.75)'; ctx.lineWidth = 5;
  ctx.beginPath();
  const drop = tiltDeg * 16;
  ctx.moveTo(left - 20, top + 6 - drop);
  ctx.lineTo(right + 20, top + 6 + drop);
  ctx.moveTo(left - 20, bottom - 6 - drop);
  ctx.lineTo(right + 20, bottom - 6 + drop);
  ctx.stroke();
  ctx.restore();
  drawSheetMarkings(ctx);
  void timeMs;
}

function drawSheetMarkings(ctx) {
  const { left, right, top, bottom, houseX, houseY, houseR } = SHEET;
  // Centre line and hog lines.
  ctx.strokeStyle = 'rgba(23,48,58,0.35)'; ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(left, houseY); ctx.lineTo(right, houseY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(198,59,46,0.8)'; ctx.lineWidth = 5;
  for (const x of [SHEET.hogNearX, SHEET.hogFarX]) {
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(23,48,58,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.backX, top); ctx.lineTo(SHEET.backX, bottom); ctx.stroke();
  // The house: harbour rings, outer sea-green, then white, red, button.
  const rings = [
    [houseR, '#2e7d8c'], [houseR * 0.66, '#f4f7f2'],
    [houseR * 0.38, '#c63b2e'], [houseR * 0.14, '#f4f7f2'],
  ];
  for (const [r, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(houseX, houseY, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(23,48,58,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(houseX, houseY, houseR, 0, Math.PI * 2); ctx.stroke();
  // Hack at the delivery end.
  ctx.fillStyle = INK;
  ctx.fillRect(SHEET.hackX - 26, SHEET.hackY - 4, 52, 8);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(23,48,58,0.65)';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', SHEET.hackX, SHEET.hackY + 34);
  ctx.fillText('HOUSE', houseX, houseY + houseR + 30);
}

export function drawStone(ctx, stone, highlight) {
  const r = SHEET.stoneR;
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.fillStyle = 'rgba(23,48,58,0.25)';
  ctx.beginPath(); ctx.ellipse(3, 5, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const granite = ctx.createRadialGradient(-5, -6, 3, 0, 0, r);
  granite.addColorStop(0, '#8d99a3');
  granite.addColorStop(0.7, '#5d6a73');
  granite.addColorStop(1, '#414c54');
  ctx.fillStyle = granite;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r - 3.5, 0, Math.PI * 2); ctx.stroke();
  // Handle in team colour, rotated by the stone's spin.
  ctx.rotate(stone.angle);
  ctx.fillStyle = TEAMS[stone.team].colour;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5); ctx.fill();
  ctx.fillStyle = TEAMS[stone.team].dark;
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (highlight) {
    ctx.strokeStyle = '#f2b234'; ctx.lineWidth = 3.5;
    ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.arc(stone.x, stone.y, r + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// The brush trail: a pale swept band behind the thrown stone, wider and
// brighter where the brooms were actually down.
export function drawBrushTrail(ctx, stone) {
  if (!stone || stone.trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.9)';
    ctx.lineWidth = pass === 0 ? 30 : 15;
    ctx.beginPath();
    ctx.moveTo(stone.trail[0].x, stone.trail[0].y);
    for (const p of stone.trail) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  ctx.restore();
}

// Two sweepers working the stone: simple harbour figures with brooms,
// leaning into the sweep, brush heads blurred across the ice.
export function drawSweepers(ctx, stone, active, timeMs) {
  if (!stone || stone.out) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  const ux = speed > 1 ? stone.vx / speed : 1;
  const uy = speed > 1 ? stone.vy / speed : 0;
  for (const side of [-1, 1]) {
    const px = stone.x + ux * 34 - uy * side * 30;
    const py = stone.y + uy * 34 + ux * side * 30;
    const scrub = active ? Math.sin(timeMs / 55 + side) * 9 : 0;
    ctx.save();
    ctx.translate(px, py);
    // legs and coat
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 6); ctx.lineTo(-8, 24);
    ctx.moveTo(0, 6); ctx.lineTo(9, 23);
    ctx.stroke();
    ctx.fillStyle = side < 0 ? '#c63b2e' : '#e0a32e';
    roundRect(ctx, -9, -20, 18, 28, 7); ctx.fill();
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath(); ctx.arc(0, -28, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(0, -31, 8.5, Math.PI, Math.PI * 2); ctx.fill();
    // broom angled down to the ice ahead of the stone
    ctx.strokeStyle = TIMBER_DARK; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(2, -8);
    ctx.lineTo(-ux * 6 + scrub * 0.4, 26);
    ctx.stroke();
    ctx.fillStyle = active ? '#f2d38a' : '#d9b96a';
    ctx.save();
    ctx.translate(-ux * 6 + scrub, 29);
    ctx.rotate(Math.atan2(uy, ux));
    roundRect(ctx, -16, -5, 32, 10, 4); ctx.fill();
    ctx.restore();
    ctx.restore();
  }
}

// The tide gauge: a harbour board on posts at the top right, needle and
// arrow showing this end's tilt. Always on screen, readable at 400px.
export function drawTideGauge(ctx, tiltDeg, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(23,48,58,0.25)';
  roundRect(ctx, -104, -38, 216, 84, 12); ctx.fill();
  ctx.fillStyle = '#fdf8ec';
  roundRect(ctx, -108, -44, 216, 84, 12); ctx.fill();
  ctx.strokeStyle = TIMBER_DARK; ctx.lineWidth = 3;
  roundRect(ctx, -108, -44, 216, 84, 12); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(tideGaugeText(tiltDeg), 0, 2);
  // Mini tilted sheet line under the number.
  ctx.strokeStyle = '#1f6f8b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const drop = tiltDeg * 5;
  ctx.beginPath(); ctx.moveTo(-72, 24 - drop); ctx.lineTo(72, 24 + drop); ctx.stroke();
  ctx.fillStyle = '#1f6f8b';
  ctx.beginPath(); ctx.arc(0, 24, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = 'rgba(23,48,58,0.28)';
  roundRect(ctx, x + 3, y + 5, w, h, 14); ctx.fill();
  ctx.fillStyle = fill || 'rgba(253,248,236,0.96)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(23,48,58,0.35)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}
