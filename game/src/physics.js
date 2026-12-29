// physics.js — stone motion on a tilting harbour sheet.
// A stone slides, curls from its rotation, drifts down the tide slope,
// knocks other stones out of the house, and answers to the brooms.

import { slopeAcceleration } from './tide.js';

export const SHEET = {
  left: 96, right: 1184, top: 168, bottom: 632,
  hackX: 176, hackY: 400,
  houseX: 1006, houseY: 400, houseR: 148,
  hogNearX: 392, hogFarX: 838, teeX: 1006, backX: 1154,
  stoneR: 17,
};

export const ICE = {
  friction: 68,        // px/s^2 of sliding deceleration on pebbled ice
  curlStrength: 9,     // lateral px/s^2 at full spin and draw speed
  sweepFrictionCut: 0.42, // sweeping removes this share of friction
  sweepCurlCut: 0.55,     // ...and this share of curl, straightening line
  restitution: 0.92,      // granite on granite is lively
  stopSpeed: 4,
};

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 0, angle: 0, moving: false, out: false,
    trail: [], swept: 0,
  };
}

export function deliverStone(stone, aimAngle, weight, curlDir) {
  // weight 0..1 maps to release speed: a soft draw to a firm take-out.
  const speed = 170 + weight * 460;
  stone.vx = Math.cos(aimAngle) * speed;
  stone.vy = Math.sin(aimAngle) * speed;
  stone.spin = curlDir; // +1 curls down-screen, -1 up-screen
  stone.moving = true;
  stone.trail = [{ x: stone.x, y: stone.y }];
}

// Advance every stone one step. sweeping=true while the brooms are down on
// the thrown stone: it travels farther and holds a straighter line.
export function stepStones(stones, tiltDeg, sweeping, dt) {
  const slope = slopeAcceleration(tiltDeg);
  let anyMoving = false;
  for (const s of stones) {
    if (s.out || !s.moving) continue;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed <= ICE.stopSpeed) { s.moving = false; s.vx = 0; s.vy = 0; continue; }
    anyMoving = true;
    const ux = s.vx / speed, uy = s.vy / speed;
    const isThrown = s.trail.length > 0 && s.swept >= 0 && s === stones[stones.length - 1];
    let friction = ICE.friction;
    let curl = ICE.curlStrength * s.spin * Math.min(1, speed / 260);
    if (sweeping && isThrown) {
      friction *= 1 - ICE.sweepFrictionCut;
      curl *= 1 - ICE.sweepCurlCut;
      s.swept += dt;
    }
    // Curl bends across the direction of travel; the tide slope always
    // pulls toward the low boards, whatever way the stone is heading.
    const ax = -friction * ux + curl * -uy;
    const ay = -friction * uy + curl * ux + slope;
    s.vx += ax * dt;
    s.vy += ay * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;
    if (s.trail.length === 0 || Math.hypot(s.x - s.trail[s.trail.length - 1].x,
        s.y - s.trail[s.trail.length - 1].y) > 9) {
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 140) s.trail.shift();
    }
    if (s.x > SHEET.right + 26 || s.y < SHEET.top - 30 || s.y > SHEET.bottom + 30) {
      s.out = true; s.moving = false;
    }
  }
  resolveCollisions(stones);
  return anyMoving || stones.some((s) => s.moving && !s.out);
}

// Equal-mass elastic collisions: a take-out really removes the target stone
// and the shooter rolls where the hit sends it.
export function resolveCollisions(stones) {
  const live = stones.filter((s) => !s.out);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = SHEET.stoneR * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist, ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel >= 0) continue;
      const impulse = -(1 + ICE.restitution) * rel / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = b.moving = true;
      if (a.trail.length === 0) a.trail = [{ x: a.x, y: a.y }];
      if (b.trail.length === 0) b.trail = [{ x: b.x, y: b.y }];
      // A struck stone keeps a little of the shooter's rotation.
      b.spin = a.spin * 0.35;
    }
  }
}

// Simulate a delivery on a copy of the sheet and return the path points.
// The aim view draws this so the player sees the slope bend the line
// before committing — the same code the real throw will obey.
export function predictPath(stones, aimAngle, weight, curlDir, tiltDeg, team) {
  const ghost = makeStone(team, SHEET.hackX, SHEET.hackY);
  const copies = stones.filter((s) => !s.out).map((s) => ({ ...s, trail: [] }));
  copies.push(ghost);
  deliverStone(ghost, aimAngle, weight, curlDir);
  const points = [{ x: ghost.x, y: ghost.y }];
  for (let step = 0; step < 900; step++) {
    const moving = stepStones(copies, tiltDeg, false, 1 / 60);
    if (step % 4 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (!moving || ghost.out) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points, restX: ghost.x, restY: ghost.y, hit: ghost.trail.length > 2 &&
    copies.some((s) => s !== ghost && s.moving) };
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y - SHEET.houseY);
}

export function inHouse(stone) {
  return !stone.out && distanceToButton(stone) <= SHEET.houseR + SHEET.stoneR;
}
