// ai-skip.js — three rival skips who read the tide before they call a shot.
// Each searches a small fan of deliveries through the real physics, scores
// the sheet each would leave, and throws with a personality-shaped error:
// the harbourmaster is patient, the ferry hand hits everything, the
// tide-watcher bends draws around the slope better than anyone.

import { SHEET, predictPath, distanceToButton, stepStones } from './physics.js';
import { lyingScore } from './scoring.js';

export const RIVAL_SKIPS = [
  {
    key: 'harbourmaster', name: 'Maren, the Harbourmaster',
    style: 'Patient. Guards first, steals quietly, never panics.',
    aggression: 0.25, accuracy: 0.86, slopeSense: 0.8,
  },
  {
    key: 'ferryhand', name: 'Tomas, the Ferry Hand',
    style: 'Hits everything that sits still. Loves an open house.',
    aggression: 0.9, accuracy: 0.78, slopeSense: 0.45,
  },
  {
    key: 'tidewatcher', name: 'Ines, the Tide-Watcher',
    style: 'Reads the tilt like a chart. Draws bend where she says.',
    aggression: 0.5, accuracy: 0.9, slopeSense: 1.0,
  },
];

// How good a finished sheet looks for the rival: shot stone and count,
// with a bonus for guards sitting on the centre line in front of the house.
function sheetValue(stones, personality) {
  const lying = lyingScore(stones);
  let value = 0;
  if (lying.team === 'rival') value += 3 + lying.count * 1.6;
  if (lying.team === 'you') value -= 3 + lying.count * 1.6;
  for (const s of stones) {
    if (s.out) continue;
    const d = distanceToButton(s);
    if (s.team === 'rival' && d < SHEET.houseR) value += (1 - d / SHEET.houseR) * 1.2;
    if (s.team === 'you' && d < SHEET.houseR) value -= (1 - d / SHEET.houseR) * 1.2;
    const isGuard = s.x > SHEET.hogFarX - 60 && s.x < SHEET.houseX - SHEET.houseR &&
      Math.abs(s.y - SHEET.houseY) < 70;
    if (isGuard && s.team === 'rival') value += 0.5 * (1 - personality.aggression);
  }
  return value;
}

// Choose a delivery: try draws at the button, guards, and take-outs on the
// shot stone, each with both curls, and keep the best sheet. The search
// runs the same physics the throw will, slope included — a skip with poor
// slopeSense searches as if the sheet were flatter than it is, and pays.
export function chooseRivalShot(stones, tiltDeg, personality, stonesLeft, rng) {
  const perceivedTilt = tiltDeg * personality.slopeSense;
  const lying = lyingScore(stones);
  const targets = [];
  // Draw to the button, shaded uphill against the slope.
  targets.push({ kind: 'draw', x: SHEET.houseX, y: SHEET.houseY - tiltDeg * 9, weight: 0.36 });
  targets.push({ kind: 'draw', x: SHEET.houseX - 60, y: SHEET.houseY - tiltDeg * 9, weight: 0.33 });
  // Centre guard.
  targets.push({ kind: 'guard', x: SHEET.hogFarX + 70, y: SHEET.houseY, weight: 0.2 });
  // Take-out on the shot stone when it is not ours.
  if (lying.shot && lying.shot.team === 'you') {
    targets.push({ kind: 'takeout', x: lying.shot.x, y: lying.shot.y, weight: 0.78 });
    targets.push({ kind: 'takeout', x: lying.shot.x, y: lying.shot.y, weight: 0.62 });
  }
  if (personality.aggression > 0.7) {
    for (const s of stones) {
      if (!s.out && s.team === 'you' && distanceToButton(s) < SHEET.houseR) {
        targets.push({ kind: 'takeout', x: s.x, y: s.y, weight: 0.85 });
      }
    }
  }
  let best = null;
  for (const target of targets) {
    for (const curlDir of [1, -1]) {
      for (const wobble of [-0.05, 0, 0.05]) {
        const angle = Math.atan2(target.y - SHEET.hackY, target.x - SHEET.hackX) +
          curlDir * -0.028; // start wide, let curl and slope bring it home
        const weight = Math.min(1, Math.max(0.05, target.weight + wobble));
        const sim = simulateDelivery(stones, angle, weight, curlDir, perceivedTilt);
        let value = sheetValue(sim, personality);
        if (target.kind === 'takeout') value += personality.aggression * 0.7;
        if (target.kind === 'guard' && stonesLeft > 4) value += 0.4;
        if (!best || value > best.value) {
          best = { angle, weight, curlDir, kind: target.kind, value };
        }
      }
    }
  }
  // Execution error, shaped by accuracy: the throw the ice actually gets.
  const err = (1 - personality.accuracy) * 0.02;
  best.angle += (rng() - 0.5) * 2 * err;
  best.weight = Math.min(1, Math.max(0.05, best.weight + (rng() - 0.5) * err * 3));
  return best;
}

// Run one delivery to rest on copies and return the resulting stones.
export function simulateDelivery(stones, angle, weight, curlDir, tiltDeg) {
  const result = predictPath(stones, angle, weight, curlDir, tiltDeg, 'rival');
  // predictPath only reports the thrown stone; rebuild the full sheet by
  // stepping copies here so collisions count in the valuation.
  void result;
  const copies = stones.filter((s) => !s.out).map((s) => ({ ...s, trail: [] }));
  const thrown = {
    id: -1, team: 'rival', x: SHEET.hackX, y: SHEET.hackY, vx: 0, vy: 0,
    spin: curlDir, angle: 0, moving: true, out: false, trail: [{ x: SHEET.hackX, y: SHEET.hackY }], swept: 0,
  };
  const speed = 170 + weight * 460;
  thrown.vx = Math.cos(angle) * speed;
  thrown.vy = Math.sin(angle) * speed;
  copies.push(thrown);
  return stepAll(copies, tiltDeg);
}

function stepAll(copies, tiltDeg) {
  for (let i = 0; i < 1200; i++) {
    if (!stepStones(copies, tiltDeg, false, 1 / 60)) break;
  }
  return copies;
}
