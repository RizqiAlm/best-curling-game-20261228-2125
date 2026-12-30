// render-sheet.js — drawing the leaning sheet.
// One hero idea, readable in two seconds at 400px: the whole sheet is
// visibly slanted. Diagonal contour bands rake across the ice in the
// direction of the fall, big chevrons point downhill, the downhill ice
// shades deeper, and the swept brush trail bends down the slope with a
// hard teal edge so the bend survives thumbnail size. No scenery
// competing with the sheet — dark surround, pale ice, lean first.

import { SHEET } from './physics.js';
import { TEAMS } from './scoring.js';
import { leanGaugeText } from './lean.js';

export const VIEW = { width: 1280, height: 800 };

const INK = '#12262e';
const ICE_LIGHT = '#eef6f1';
const ICE_MID = '#d3e7df';
const ICE_DEEP = '#9fc6bc';
const BOARD = '#274b57';
const FALL = '#1f6f8b';

export function drawLeanBackdrop(ctx, tiltDeg, timeMs) {
  // Dark slate surround so the pale, slanted sheet is the whole picture.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#1d3d49');
  grad.addColorStop(0.55, '#16303b');
  grad.addColorStop(1, '#0f252e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawProppedSheet(ctx, tiltDeg);
  void timeMs;
}

// The sheet sits propped on a wedge: the raised side shows a thick
// striped support block, the low side almost none, so even the frame
// of the picture says the ice is not level.
function drawProppedSheet(ctx, tiltDeg) {
  const { left, right, top, bottom } = SHEET;
  const x0 = left - 18, x1 = right + 18, y0 = top - 18, y1 = bottom + 18;
  const raised = tiltDeg >= 0 ? y0 : y1; // positive lean: top side raised
  const wedge = Math.min(22, 6 + Math.abs(tiltDeg) * 7);
  ctx.save();
  ctx.beginPath();
  if (tiltDeg >= 0) {
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y0);
    ctx.lineTo(x1 + wedge, y0 - wedge); ctx.lineTo(x0 + wedge, y0 - wedge);
  } else {
    ctx.moveTo(x0, y1); ctx.lineTo(x1, y1);
    ctx.lineTo(x1 + wedge, y1 + wedge); ctx.lineTo(x0 + wedge, y1 + wedge);
  }
  ctx.closePath();
  ctx.fillStyle = '#0b1c23';
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = 'rgba(242,178,52,0.45)';
  ctx.lineWidth = 5;
  for (let x = x0 - 60; x < x1 + 80; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, raised - wedge - 6);
    ctx.lineTo(x + wedge + 18, raised + 6);
    ctx.stroke();
  }
  ctx.restore();
  drawIceField(ctx, tiltDeg);
}

function drawIceField(ctx, tiltDeg) {
  const { left, right, top, bottom } = SHEET;
  const x0 = left - 18, y0 = top - 18, w = right - left + 36, h = bottom - top + 36;
  // Ice shading runs downhill: bright on the raised side, deep teal
  // where stones end up, so the fall reads before any label does.
  const down = tiltDeg >= 0;
  const ice = ctx.createLinearGradient(0, down ? y0 : y0 + h, 0, down ? y0 + h : y0);
  ice.addColorStop(0, ICE_LIGHT);
  ice.addColorStop(0.55, ICE_MID);
  ice.addColorStop(1, ICE_DEEP);
  ctx.fillStyle = ice;
  roundRect(ctx, x0, y0, w, h, 16); ctx.fill();
  ctx.save();
  roundRect(ctx, x0, y0, w, h, 16);
  ctx.clip();
  drawSlopeContours(ctx, tiltDeg);
  // Pebble speckle, fixed pattern so the sheet reads as pebbled ice.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 260; i++) {
    const px = left + ((i * 173) % (right - left));
    const py = top + ((i * 97) % (bottom - top));
    ctx.fillRect(px, py, 2.4, 2.4);
  }
  ctx.restore();
  ctx.strokeStyle = BOARD; ctx.lineWidth = 10;
  roundRect(ctx, x0, y0, w, h, 16); ctx.stroke();
  drawSheetMarkings(ctx);
  drawFallChevrons(ctx, tiltDeg);
}

// Contour bands raked diagonally across the ice, steepness following
// this end's lean: the topographic-map way of saying "this slopes".
function drawSlopeContours(ctx, tiltDeg) {
  const { left, right, top, bottom } = SHEET;
  const drop = tiltDeg * 46; // px of fall across the sheet's length
  ctx.lineWidth = 13;
  for (let i = 0; i < 7; i++) {
    const y = top - 70 + i * 92;
    ctx.strokeStyle = i % 2 === 0
      ? 'rgba(31,111,139,0.20)' : 'rgba(255,255,255,0.34)';
    ctx.beginPath();
    ctx.moveTo(left - 40, y - drop / 2);
    ctx.lineTo(right + 40, y + drop / 2);
    ctx.stroke();
  }
}

// Three bold chevrons down the middle of the sheet, pointing the way
// every stone drifts this end. Flips when the lean reverses.
function drawFallChevrons(ctx, tiltDeg) {
  if (Math.abs(tiltDeg) < 0.25) return;
  const dir = tiltDeg > 0 ? 1 : -1;
  const cy = SHEET.houseY;
  ctx.save();
  ctx.fillStyle = 'rgba(31,111,139,0.30)';
  for (const cx of [300, 520, 740]) {
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy - dir * 16);
    ctx.lineTo(cx, cy + dir * 22);
    ctx.lineTo(cx + 34, cy - dir * 16);
    ctx.lineTo(cx + 34, cy - dir * 34);
    ctx.lineTo(cx, cy + dir * 4);
    ctx.lineTo(cx - 34, cy - dir * 34);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSheetMarkings(ctx) {
  const { left, right, top, bottom, houseX, houseY, houseR } = SHEET;
  // Centre line and hog lines.
  ctx.strokeStyle = 'rgba(18,38,46,0.35)'; ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(left, houseY); ctx.lineTo(right, houseY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(198,59,46,0.85)'; ctx.lineWidth = 5;
  for (const x of [SHEET.hogNearX, SHEET.hogFarX]) {
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(18,38,46,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.backX, top); ctx.lineTo(SHEET.backX, bottom); ctx.stroke();
  // The house: sea-green outer ring, then white, red, button.
  const rings = [
    [houseR, '#2e7d8c'], [houseR * 0.66, '#f4f7f2'],
    [houseR * 0.38, '#c63b2e'], [houseR * 0.14, '#f4f7f2'],
  ];
  for (const [r, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(houseX, houseY, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(18,38,46,0.45)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(houseX, houseY, houseR, 0, Math.PI * 2); ctx.stroke();
  // Hack at the delivery end.
  ctx.fillStyle = INK;
  ctx.fillRect(SHEET.hackX - 26, SHEET.hackY - 4, 52, 8);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(18,38,46,0.65)';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', SHEET.hackX, SHEET.hackY + 34);
  ctx.fillText('HOUSE', houseX, houseY + houseR + 30);
}

export function drawStone(ctx, stone, highlight) {
  const r = SHEET.stoneR;
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.fillStyle = 'rgba(18,38,46,0.28)';
  ctx.beginPath(); ctx.ellipse(3, 5, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const granite = ctx.createRadialGradient(-5, -6, 3, 0, 0, r);
  granite.addColorStop(0, '#97a5af');
  granite.addColorStop(0.7, '#5d6a73');
  granite.addColorStop(1, '#3c464f');
  ctx.fillStyle = granite;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r - 3.5, 0, Math.PI * 2); ctx.stroke();
  // Handle in team colour, rotated by the stone's spin.
  ctx.rotate(stone.angle);
  ctx.fillStyle = TEAMS[stone.team].colour;
  roundRect(ctx, -12, -5, 24, 10, 5); ctx.fill();
  ctx.fillStyle = TEAMS[stone.team].dark;
  ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (highlight) {
    ctx.strokeStyle = '#f2b234'; ctx.lineWidth = 3.5;
    ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.arc(stone.x, stone.y, r + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// The brush trail is the cover's second hero: a swept band with a hard
// teal edge and a dashed centre line, so its downhill bend stays
// legible at thumbnail size instead of washing into the ice.
export function drawBrushTrail(ctx, stone) {
  if (!stone || stone.trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const passes = [
    ['rgba(31,111,139,0.55)', 38, []],
    ['rgba(255,255,255,0.95)', 27, []],
    ['rgba(31,111,139,0.75)', 4, [16, 14]],
  ];
  for (const [colour, width, dash] of passes) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(stone.trail[0].x, stone.trail[0].y);
    for (const p of stone.trail) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

// Two sweepers working the stone, leaning into the sweep, brush heads
// blurred across the ice ahead of it.
export function drawSweepers(ctx, stone, active, timeMs) {
  if (!stone || stone.out) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  const ux = speed > 1 ? stone.vx / speed : 1;
  const uy = speed > 1 ? stone.vy / speed : 0;
  for (const side of [-1, 1]) {
    const px = stone.x + ux * 36 - uy * side * 33;
    const py = stone.y + uy * 36 + ux * side * 33;
    const scrub = active ? Math.sin(timeMs / 55 + side) * 9 : 0;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1.18, 1.18);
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
    ctx.strokeStyle = '#5b4230'; ctx.lineWidth = 4;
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

// The lean gauge, top right, always on screen: this end's slant in
// degrees, the direction of the fall, and a mini sheet line tilted to
// match. Big enough to read at 400px.
export function drawLeanGauge(ctx, tiltDeg, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -104, -36, 222, 86, 12); ctx.fill();
  ctx.fillStyle = '#fdf8ec';
  roundRect(ctx, -108, -42, 222, 86, 12); ctx.fill();
  ctx.strokeStyle = '#f2b234'; ctx.lineWidth = 4;
  roundRect(ctx, -108, -42, 222, 86, 12); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.font = '900 33px system-ui, sans-serif';
  ctx.fillText(leanGaugeText(tiltDeg), 3, 0);
  // Mini tilted sheet line under the number, stone rolling downhill.
  ctx.strokeStyle = FALL; ctx.lineWidth = 5; ctx.lineCap = 'round';
  const drop = tiltDeg * 6;
  ctx.beginPath(); ctx.moveTo(-76, 26 - drop); ctx.lineTo(76, 26 + drop); ctx.stroke();
  ctx.fillStyle = '#c63b2e';
  ctx.beginPath(); ctx.arc(34, 26 + drop * 0.45 - 7, 7, 0, Math.PI * 2); ctx.fill();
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
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x + 3, y + 5, w, h, 14); ctx.fill();
  ctx.fillStyle = fill || 'rgba(253,248,236,0.97)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(18,38,46,0.4)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}
