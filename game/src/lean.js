// lean.js — how far the sheet leans each end, and which way.
// The lean is a real sideways acceleration in physics.js, announced
// before every end so a skip can plan line and weight around the
// slope. It builds, slackens, and turns over the match: the sheet
// you learned in end 2 is leaning the other way by end 7.

// One entry per end: lean in degrees, positive leans the sheet toward
// the bottom of the screen (stones drift down), negative toward the
// top. The schedule is fixed for the match and shown in full before
// the first stone, so planning around it is the whole game.
export const LEAN_TABLE = [
  { end: 1, tiltDeg: 0.8, label: 'lean building' },
  { end: 2, tiltDeg: 1.7, label: 'lean rising' },
  { end: 3, tiltDeg: 2.4, label: 'steepest lean' },
  { end: 4, tiltDeg: 1.2, label: 'lean easing' },
  { end: 5, tiltDeg: -0.9, label: 'lean turning' },
  { end: 6, tiltDeg: -2.1, label: 'lean the other way' },
  { end: 7, tiltDeg: -2.8, label: 'steep reverse lean' },
  { end: 8, tiltDeg: -1.4, label: 'reverse easing' },
  { end: 9, tiltDeg: 0.4, label: 'extra end, near level' },
];

export function leanForEnd(endNumber) {
  const row = LEAN_TABLE[Math.min(endNumber, LEAN_TABLE.length) - 1];
  return { end: endNumber, tiltDeg: row.tiltDeg, label: row.label };
}

// Sideways acceleration a stone feels from the slope, in px/s^2.
// Calibrated so a 2.4 degree end bends a draw by roughly a stone width
// more than curl alone would: visible, plannable, never silly.
export function slopeAcceleration(tiltDeg) {
  return tiltDeg * 5.2;
}

export function leanArrow(tiltDeg) {
  if (tiltDeg > 0.25) return '▼'; // sheet falls toward the bottom boards
  if (tiltDeg < -0.25) return '▲'; // sheet falls toward the top boards
  return '◆';
}

export function leanGaugeText(tiltDeg) {
  const sign = tiltDeg >= 0 ? '+' : '−';
  return `LEAN ${sign}${Math.abs(tiltDeg).toFixed(1)}° ${leanArrow(tiltDeg)}`;
}

// Plain-language advice the skip's mate calls out before the end.
export function leanAdvice(tiltDeg) {
  const a = Math.abs(tiltDeg);
  if (a < 0.6) return 'Sheet near level — trust your curl.';
  const side = tiltDeg > 0 ? 'low side (bottom)' : 'low side (top)';
  if (a < 1.6) return `Gentle fall to the ${side}: aim a touch uphill.`;
  if (a < 2.5) return `Strong fall to the ${side}: guards slide, draws bend late.`;
  return `Steep sheet to the ${side}: sweep hard to hold your line.`;
}
