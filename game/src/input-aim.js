// input-aim.js — aiming a delivery: line, weight, curl, called shot.
// The mouse sets the line, the wheel or arrow keys set the weight, A/D
// flips the curl, and 1/2/3 call draw, guard or take-out, which presets
// weight and shows the skip's target. The predicted path is simulated
// through the real physics, slope included, so the bend is honest.

import { SHEET, predictPath } from './physics.js';

export const CALLED_SHOTS = [
  { key: 'draw', label: 'DRAW', hint: 'slide into the house', weight: 0.36 },
  { key: 'guard', label: 'GUARD', hint: 'sit in front, protect shot', weight: 0.21 },
  { key: 'takeout', label: 'TAKE-OUT', hint: 'remove their stone', weight: 0.78 },
];

export function makeAim() {
  return {
    angle: 0,            // radians from the hack, 0 = straight at the house
    weight: 0.34,        // 0..1 release weight
    curlDir: 1,          // +1 curls down-screen, -1 up-screen
    called: 'draw',
    mouseX: SHEET.houseX,
    mouseY: SHEET.houseY,
  };
}

export function aimAtMouse(aim, mouseX, mouseY) {
  aim.mouseX = mouseX;
  aim.mouseY = mouseY;
  const raw = Math.atan2(mouseY - SHEET.hackY, mouseX - SHEET.hackX);
  aim.angle = Math.max(-0.22, Math.min(0.22, raw));
}

export function adjustWeight(aim, delta) {
  aim.weight = Math.max(0.05, Math.min(1, aim.weight + delta));
}

export function callShot(aim, key) {
  const shot = CALLED_SHOTS.find((s) => s.key === key);
  if (!shot) return;
  aim.called = key;
  aim.weight = shot.weight;
}

export function weightLabel(weight) {
  if (weight < 0.24) return 'guard weight';
  if (weight < 0.42) return 'draw weight';
  if (weight < 0.6) return 'firm draw';
  if (weight < 0.82) return 'take-out weight';
  return 'peel weight';
}

// Draw the predicted path as harbour-rope dashes bending with curl and
// slope, ending in a ring where the stone would come to rest.
export function drawPredictedPath(ctx, stones, aim, tiltDeg) {
  const { points, restX, restY } = predictPath(
    stones, aim.angle, aim.weight, aim.curlDir, tiltDeg, 'you');
  ctx.save();
  ctx.strokeStyle = 'rgba(23,48,58,0.85)';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([2, 11]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#c63b2e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(restX, restY, SHEET.stoneR + 3, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(restX - 8, restY); ctx.lineTo(restX + 8, restY);
  ctx.moveTo(restX, restY - 8); ctx.lineTo(restX, restY + 8);
  ctx.stroke();
  // Curl direction arrow at the hack.
  ctx.fillStyle = '#17303a';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(aim.curlDir > 0 ? 'curl ↷' : 'curl ↶', SHEET.hackX, SHEET.hackY - 46);
  ctx.restore();
  return { restX, restY };
}
