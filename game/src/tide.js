// tide.js — the harbour tide table: how far the frozen sheet tilts each end.
// The tilt is a real sideways acceleration in physics.js, announced before
// every end so a skip can plan line and weight around the slope.

// One entry per end: tilt in degrees, positive tilts the sheet toward the
// bottom of the screen (stones drift down), negative toward the top.
// The table rises, slackens, and turns, like a real semidiurnal tide.
export const TIDE_TABLE = [
  { end: 1, tiltDeg: 0.8, label: 'flood beginning' },
  { end: 2, tiltDeg: 1.7, label: 'flood rising' },
  { end: 3, tiltDeg: 2.4, label: 'high flood' },
  { end: 4, tiltDeg: 1.2, label: 'slack water' },
  { end: 5, tiltDeg: -0.9, label: 'ebb beginning' },
  { end: 6, tiltDeg: -2.1, label: 'ebb running' },
  { end: 7, tiltDeg: -2.8, label: 'low ebb, sheet steep' },
  { end: 8, tiltDeg: -1.4, label: 'ebb easing' },
  { end: 9, tiltDeg: 0.4, label: 'extra end, near level' },
];

export function tideForEnd(endNumber) {
  const row = TIDE_TABLE[Math.min(endNumber, TIDE_TABLE.length) - 1];
  return { end: endNumber, tiltDeg: row.tiltDeg, label: row.label };
}

// Sideways acceleration a stone feels from the slope, in px/s^2.
// Calibrated so a 2.4 degree end bends a draw by roughly a stone width
// more than curl alone would: visible, plannable, never silly.
export function slopeAcceleration(tiltDeg) {
  return tiltDeg * 5.2;
}

export function tideArrow(tiltDeg) {
  if (tiltDeg > 0.25) return '▼'; // sheet falls toward the bottom boards
  if (tiltDeg < -0.25) return '▲'; // sheet falls toward the top boards
  return '◆';
}

export function tideGaugeText(tiltDeg) {
  const sign = tiltDeg >= 0 ? '+' : '−';
  return `TIDE ${sign}${Math.abs(tiltDeg).toFixed(1)}° ${tideArrow(tiltDeg)}`;
}

// Plain-language advice the skip's mate calls out before the end.
export function tideAdvice(tiltDeg) {
  const a = Math.abs(tiltDeg);
  if (a < 0.6) return 'Sheet near level — trust your curl.';
  const side = tiltDeg > 0 ? 'low side (bottom)' : 'low side (top)';
  if (a < 1.6) return `Gentle fall to the ${side}: aim a touch uphill.`;
  if (a < 2.5) return `Strong fall to the ${side}: guards slide, draws bend late.`;
  return `Steep sheet to the ${side}: sweep hard to hold your line.`;
}
