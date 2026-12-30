// main.js — SLANT: every end, the sheet leans under your stone.
// Curling on a sheet that is never level: each end it leans a few
// degrees one way or the other, announced before the end and shown on
// the lean gauge all match. Eight ends against a rival skip, hammer by
// the real rules, sweeping that bends the line, and a slope you must
// plan around or watch every draw slide off the low side.

import { SHEET, makeStone, deliverStone, stepStones } from './physics.js';
import { leanForEnd, leanAdvice, LEAN_TABLE } from './lean.js';
import { TEAMS, lyingScore, scoreEnd, nextHammer, matchWinner, describeEnd } from './scoring.js';
import { RIVAL_SKIPS, chooseRivalShot } from './ai-skip.js';
import {
  drawLeanBackdrop, drawStone, drawBrushTrail, drawSweepers,
  drawLeanGauge, panel, roundRect,
} from './render-sheet.js';
import { makeAim, aimAtMouse, adjustWeight, callShot, weightLabel, drawPredictedPath, CALLED_SHOTS } from './input-aim.js';
import { unlockAudio, updateStoneSound, playClack, playEndChime, toggleMute } from './audio.js';

const canvas = document.getElementById('slant-sheet');
const ctx = canvas.getContext('2d');
const TOTAL_ENDS = 8;
const STONES_PER_END = 6; // each team, alternating, hammer throws last

// Small seeded RNG so screenshot scenes and AI error are reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const game = {
  state: 'menu', // menu | aim | sliding | aiThink | endSummary | leanTable | matchOver | paused
  rival: RIVAL_SKIPS[2],
  end: 1,
  hammer: 'you',
  score: { you: 0, rival: 0 },
  endScores: [],
  stones: [],
  thrown: { you: 0, rival: 0 },
  turn: 'you',
  aim: makeAim(),
  sweeping: false,
  mouseDown: false,
  message: '',
  messageUntil: 0,
  aiTimer: 0,
  lastEndResult: null,
  rng: mulberry32(20261229),
  muted: false,
  showHelp: false,
  shotMode: null,
};

function tiltNow() {
  return leanForEnd(game.end).tiltDeg;
}

function startMatch(rival) {
  game.rival = rival;
  game.end = 1;
  game.hammer = 'you';
  game.score = { you: 0, rival: 0 };
  game.endScores = [];
  startEnd();
  saveProgress();
}

function startEnd() {
  game.stones = [];
  game.thrown = { you: 0, rival: 0 };
  // The team without hammer throws first.
  game.turn = game.hammer === 'you' ? 'rival' : 'you';
  game.aim = makeAim();
  const lean = leanForEnd(game.end);
  setMessage(`End ${game.end}: sheet leans ${lean.tiltDeg >= 0 ? '+' : '−'}${Math.abs(lean.tiltDeg).toFixed(1)}° — ${lean.label}. ${leanAdvice(lean.tiltDeg)}`, 5200);
  game.state = game.turn === 'you' ? 'aim' : 'aiThink';
  game.aiTimer = performance.now() + 1100;
}

function setMessage(text, ms) {
  game.message = text;
  game.messageUntil = performance.now() + (ms || 3600);
}

function stonesLeft(team) {
  return STONES_PER_END - game.thrown[team];
}

function endComplete() {
  return game.thrown.you >= STONES_PER_END && game.thrown.rival >= STONES_PER_END;
}

function throwStone(team, angle, weight, curlDir) {
  const stone = makeStone(team, SHEET.hackX, SHEET.hackY);
  stone.angle = 0;
  game.stones.push(stone);
  deliverStone(stone, angle, weight, curlDir);
  game.thrown[team]++;
  game.state = 'sliding';
  game.sweeping = false;
  return stone;
}

function afterStonesRest() {
  updateStoneSound(0, false);
  // Hog-line rule, simplified: a stone that never reaches the far hog and
  // touches nothing is removed.
  for (const s of game.stones) {
    if (!s.out && s.x < SHEET.hogFarX && s.trail.length > 2 &&
        game.stones.every((o) => o === s || o.out ||
          Math.hypot(o.x - s.x, o.y - s.y) > SHEET.stoneR * 2.4)) {
      s.out = true;
    }
  }
  if (endComplete()) {
    finishEnd();
    return;
  }
  game.turn = game.turn === 'you' ? 'rival' : 'you';
  if (stonesLeft(game.turn) === 0) game.turn = game.turn === 'you' ? 'rival' : 'you';
  if (game.turn === 'you') {
    game.state = 'aim';
    const lying = lyingScore(game.stones);
    setMessage(lying.team
      ? `${lying.team === 'you' ? 'You are' : 'Rival is'} lying ${lying.count}. Your stone — call it, aim, deliver.`
      : 'House empty. Your stone — call it, aim, deliver.', 3400);
  } else {
    game.state = 'aiThink';
    game.aiTimer = performance.now() + 1000;
  }
}

function finishEnd() {
  const result = scoreEnd(game.stones);
  game.lastEndResult = result;
  if (result.scorer) game.score[result.scorer] += result.points;
  game.endScores.push({ end: game.end, scorer: result.scorer, points: result.points });
  game.hammer = nextHammer(game.hammer, result.scorer);
  playEndChime(result.scorer === 'you');
  const winner = matchWinner(game.score, game.end, TOTAL_ENDS);
  if (winner) {
    game.state = 'matchOver';
    setMessage(winner === 'you' ? 'You take the Slant Cup!' : `${game.rival.name} takes the match.`, 9000);
  } else {
    game.state = 'endSummary';
    setMessage(describeEnd(result, game.end) +
      (game.end >= TOTAL_ENDS ? ' Tied — extra end.' : ' Click for the next end.'), 9000);
  }
  saveProgress();
}

function nextEnd() {
  game.end++;
  startEnd();
}

function saveProgress() {
  try {
    localStorage.setItem('slant-progress', JSON.stringify({
      score: game.score, end: game.end, rival: game.rival.key,
    }));
  } catch (e) { /* hosted copy may block storage; the game still plays */ }
}

// ---- simulation tick -------------------------------------------------

let lastFrame = performance.now();
let prevMovingSpeeds = new Map();

function tick(now) {
  const dt = Math.min(0.033, (now - lastFrame) / 1000);
  lastFrame = now;
  if (game.state === 'sliding') {
    const thrown = game.stones[game.stones.length - 1];
    const sweeping = game.mouseDown || keys.has(' ');
    game.sweeping = sweeping && thrown && thrown.team === 'you';
    // Sub-step for stable collisions at take-out weight.
    let moving = true;
    for (let i = 0; i < 3; i++) {
      moving = stepStones(game.stones, tiltNow(), game.sweeping, dt / 3);
    }
    detectClacks();
    const speed = thrown && !thrown.out ? Math.hypot(thrown.vx, thrown.vy) : 0;
    updateStoneSound(speed, game.sweeping);
    if (!moving) afterStonesRest();
  } else if (game.state === 'aiThink' && now >= game.aiTimer) {
    const shot = chooseRivalShot(
      game.stones, tiltNow(), game.rival,
      stonesLeft('rival') + stonesLeft('you'), game.rng);
    setMessage(`${game.rival.name.split(',')[0]} calls ${shot.kind === 'takeout' ? 'take-out' : shot.kind}.`, 2600);
    throwStone('rival', shot.angle, shot.weight, shot.curlDir);
  }
  draw(now);
  requestAnimationFrame(tick);
}

function detectClacks() {
  for (const s of game.stones) {
    const speed = Math.hypot(s.vx, s.vy);
    const prev = prevMovingSpeeds.get(s.id) || 0;
    if (prev < 8 && speed > 60) playClack(Math.min(1, speed / 420));
    prevMovingSpeeds.set(s.id, speed);
  }
}

// ---- drawing ---------------------------------------------------------

function draw(now) {
  const tilt = tiltNow();
  drawLeanBackdrop(ctx, tilt, now);
  const thrown = game.stones[game.stones.length - 1];
  if (thrown && !thrown.out) drawBrushTrail(ctx, thrown);
  if (game.state === 'aim') drawPredictedPath(ctx, game.stones, game.aim, tilt);
  const lying = lyingScore(game.stones);
  for (const s of game.stones) {
    if (!s.out) drawStone(ctx, s, lying.shot === s);
  }
  if (game.state === 'sliding' && thrown && !thrown.out && thrown.moving) {
    drawSweepers(ctx, thrown, game.sweeping, now);
  }
  drawHud(now);
  if (game.state === 'menu') drawMenu();
  if (game.state === 'aim') drawAimPanel();
  if (game.state === 'endSummary') drawEndSummary();
  if (game.state === 'leanTable') drawLeanTable();
  if (game.state === 'matchOver') drawMatchOver();
  if (game.state === 'paused') drawPaused();
  if (game.showHelp) drawHelp();
  if (game.message && now < game.messageUntil &&
      !['menu', 'leanTable'].includes(game.state)) {
    drawMessageBar(game.message);
  }
}

function drawHud(now) {
  void now;
  // Top bar: title, end, hammer, score. Lean gauge top right, always.
  // Sized for the 400px first impression: SLANT, END, HAMMER and the
  // two score blocks must all survive thumbnail scale.
  panel(ctx, 28, 22, 700, 84);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#12262e';
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText('SLANT', 48, 66);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#1f6f8b';
  ctx.fillText('every end, the sheet leans', 50, 90);
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillStyle = '#12262e';
  ctx.fillText(`END ${Math.min(game.end, TOTAL_ENDS)}${game.end > TOTAL_ENDS ? '+' : ''} / ${TOTAL_ENDS}`, 318, 58);
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(`HAMMER: ${game.hammer === 'you' ? 'YOU' : 'RIVAL'}`, 318, 88);
  // Score blocks in team colours.
  scoreBlock(520, 34, TEAMS.you, game.score.you, stonesLeft('you'));
  scoreBlock(622, 34, TEAMS.rival, game.score.rival, stonesLeft('rival'));
  drawLeanGauge(ctx, tiltNow(), 1112, 66);
  // Lying score, bottom left.
  const lying = lyingScore(game.stones);
  panel(ctx, 28, 716, 430, 58);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#17303a';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(lying.team
    ? `LYING: ${lying.team === 'you' ? 'YOU' : 'RIVAL'} ${lying.count}`
    : 'LYING: —', 48, 752);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(23,48,58,0.75)';
  ctx.fillText(game.state === 'aim' ? 'your stone' :
    game.state === 'sliding' ? 'stone away — hold to sweep' :
    game.state === 'aiThink' ? `${game.rival.name.split(',')[0]} is thinking…` : '', 190, 752);
  panel(ctx, 892, 716, 360, 58);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#12262e';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('T lean table · P pause · H help · M mute', 1072, 752);
}

function scoreBlock(x, y, team, score, stones) {
  ctx.fillStyle = team.colour;
  roundRect(ctx, x, y, 92, 60, 10); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText(team.name, x + 46, y + 20);
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(String(score), x + 46, y + 50);
  // Stones remaining as pips.
  for (let i = 0; i < STONES_PER_END; i++) {
    ctx.fillStyle = i < stones ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.arc(x + 14 + i * 13, y + 56, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMessageBar(text) {
  // Below the sheet, never across it: the ice stays the picture.
  ctx.font = '800 21px system-ui, sans-serif';
  const w = Math.min(1120, ctx.measureText(text).width + 56);
  panel(ctx, (1280 - w) / 2, 656, w, 50, 'rgba(18,38,46,0.94)');
  ctx.fillStyle = '#fdf8ec';
  ctx.textAlign = 'center';
  ctx.fillText(text, 640, 689);
}

function drawAimPanel() {
  panel(ctx, 856, 716, 396, 58);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#17303a';
  ctx.font = '800 16px system-ui, sans-serif';
  const called = CALLED_SHOTS.find((s) => s.key === game.aim.called);
  ctx.fillText(`CALL: ${called.label} — ${called.hint}`, 876, 740);
  // Weight meter.
  ctx.fillStyle = 'rgba(23,48,58,0.2)';
  roundRect(ctx, 876, 750, 220, 12, 6); ctx.fill();
  ctx.fillStyle = '#c63b2e';
  roundRect(ctx, 876, 750, 220 * game.aim.weight, 12, 6); ctx.fill();
  ctx.fillStyle = '#17303a';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(weightLabel(game.aim.weight), 1108, 762);
}

function drawMenu() {
  ctx.fillStyle = 'rgba(23,48,58,0.45)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 290, 120, 700, 540);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#17303a';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillText('SLANT', 640, 204);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = '#1f6f8b';
  ctx.fillText('every end, the sheet leans under your stone', 640, 240);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(18,38,46,0.85)';
  ctx.fillText('Curling on a sheet that is never level. Each end it leans', 640, 278);
  ctx.fillText('a few degrees — plan your line around the slope.', 640, 304);
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillStyle = '#17303a';
  ctx.fillText('CHOOSE YOUR RIVAL SKIP  (click or press 1–3)', 640, 352);
  RIVAL_SKIPS.forEach((rival, i) => {
    const y = 378 + i * 82;
    ctx.fillStyle = i === 2 ? '#e8f2ee' : '#fff';
    roundRect(ctx, 350, y, 580, 68, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(23,48,58,0.4)'; ctx.lineWidth = 2;
    roundRect(ctx, 350, y, 580, 68, 12); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#17303a';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${rival.name}`, 378, y + 30);
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(23,48,58,0.75)';
    ctx.fillText(rival.style, 378, y + 54);
    ctx.textAlign = 'center';
  });
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(23,48,58,0.75)';
  ctx.fillText('8 ends · hammer by the real rules · T shows the lean table', 640, 640);
}

function drawEndSummary() {
  const result = game.lastEndResult;
  panel(ctx, 390, 250, 500, 240);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#17303a';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(`END ${game.end} DONE`, 640, 316);
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillStyle = result && result.scorer === 'you' ? '#c63b2e' : '#1f6f8b';
  ctx.fillText(result ? describeEnd(result, game.end) : '', 640, 362);
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillStyle = '#17303a';
  ctx.fillText(`YOU ${game.score.you} — ${game.score.rival} RIVAL`, 640, 404);
  const next = leanForEnd(game.end + 1);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(18,38,46,0.8)';
  ctx.fillText(`Next end leans ${next.tiltDeg >= 0 ? '+' : '−'}${Math.abs(next.tiltDeg).toFixed(1)}° (${next.label})`, 640, 440);
  ctx.fillText('Click to play on', 640, 472);
}

function drawLeanTable() {
  ctx.fillStyle = 'rgba(18,38,46,0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 330, 96, 620, 600);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#12262e';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText('LEAN TABLE — THIS MATCH', 640, 158);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(18,38,46,0.8)';
  ctx.fillText('The sheet leans this far each end. Plan guards and draws around it.', 640, 190);
  LEAN_TABLE.slice(0, TOTAL_ENDS).forEach((row, i) => {
    const y = 236 + i * 52;
    const isNow = row.end === game.end;
    if (isNow) {
      ctx.fillStyle = '#f7e3b0';
      roundRect(ctx, 380, y - 30, 520, 44, 10); ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillStyle = '#17303a';
    ctx.fillText(`END ${row.end}`, 410, y);
    ctx.fillStyle = row.tiltDeg >= 0 ? '#c63b2e' : '#1f6f8b';
    ctx.fillText(`${row.tiltDeg >= 0 ? '+' : '−'}${Math.abs(row.tiltDeg).toFixed(1)}° ${row.tiltDeg >= 0 ? '▼' : '▲'}`, 540, y);
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(23,48,58,0.8)';
    ctx.fillText(row.label, 680, y);
    // Slope sketch.
    ctx.strokeStyle = '#1f6f8b'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(848, y - 6 - row.tiltDeg * 3);
    ctx.lineTo(892, y - 6 + row.tiltDeg * 3);
    ctx.stroke();
    ctx.textAlign = 'center';
  });
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#17303a';
  ctx.fillText('Rival skips:  Maren guards · Tomas hits · Ines reads the slope', 640, 664);
}

function drawMatchOver() {
  ctx.fillStyle = 'rgba(23,48,58,0.5)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 340, 210, 600, 360);
  ctx.textAlign = 'center';
  const won = game.score.you > game.score.rival;
  ctx.fillStyle = '#17303a';
  ctx.font = '900 48px system-ui, sans-serif';
  ctx.fillText(won ? 'SLANT CUP IS YOURS' : 'RIVAL TAKES IT', 640, 300);
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`YOU ${game.score.you} — ${game.score.rival} RIVAL`, 640, 356);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(23,48,58,0.85)';
  const line = game.endScores.map((e) =>
    e.scorer === null ? '·' : e.scorer === 'you' ? `+${e.points}` : `−${e.points}`).join('  ');
  ctx.fillText(`Ends: ${line}`, 640, 404);
  ctx.fillText('Click for a new match', 640, 472);
}

function drawPaused() {
  ctx.fillStyle = 'rgba(23,48,58,0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 440, 300, 400, 190);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#17303a';
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText('PAUSED', 640, 378);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('P to resume · R restart match', 640, 426);
}

function drawHelp() {
  panel(ctx, 300, 150, 680, 500);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#17303a';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY SLANT', 350, 208);
  const lines = [
    'Mouse — set your line. The dotted path bends with curl AND slope.',
    'Wheel / ↑ ↓ — weight.  A / D — curl direction.  1/2/3 — call shot.',
    'Click or SPACE — deliver. Then hold mouse / SPACE to sweep:',
    'sweeping carries the stone farther and straightens its line.',
    '',
    'Closest stone to the button scores; count every stone nearer',
    'than their best. Team that does not score gets the hammer',
    '(last stone). Blank end keeps the hammer. Tied after 8 ends',
    'goes to an extra end.',
    '',
    'The lean gauge is the game: +2.4° ▼ means the sheet falls',
    'toward the bottom boards and every stone drifts that way.',
    'Aim uphill, guard the low side, sweep to hold your line.',
    'Press T any time for the full lean table.',
  ];
  ctx.font = '600 19px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, 350, 252 + i * 30));
}

// ---- input -----------------------------------------------------------

const keys = new Set();

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (800 / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  const pos = canvasPos(event);
  if (game.state === 'aim') aimAtMouse(game.aim, pos.x, pos.y);
});

canvas.addEventListener('mousedown', (event) => {
  unlockAudio();
  game.mouseDown = true;
  const pos = canvasPos(event);
  if (game.state === 'menu') {
    RIVAL_SKIPS.forEach((rival, i) => {
      const y = 378 + i * 82;
      if (pos.x >= 350 && pos.x <= 930 && pos.y >= y && pos.y <= y + 68) startMatch(rival);
    });
  } else if (game.state === 'aim') {
    aimAtMouse(game.aim, pos.x, pos.y);
    throwStone('you', game.aim.angle, game.aim.weight, game.aim.curlDir);
  } else if (game.state === 'endSummary') {
    nextEnd();
  } else if (game.state === 'leanTable') {
    game.state = game.returnState || 'aim';
  } else if (game.state === 'matchOver') {
    game.state = 'menu';
  }
});

window.addEventListener('mouseup', () => { game.mouseDown = false; });

canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  if (game.state === 'aim') adjustWeight(game.aim, event.deltaY < 0 ? 0.03 : -0.03);
}, { passive: false });

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keys.add(key === ' ' ? ' ' : key);
  unlockAudio();
  if (key === 'm') { game.muted = toggleMute(); setMessage(game.muted ? 'Sound off.' : 'Sound on.', 1600); }
  if (key === 'h') game.showHelp = !game.showHelp;
  if (key === 't' && game.state !== 'menu') {
    if (game.state === 'leanTable') game.state = game.returnState || 'aim';
    else { game.returnState = game.state; game.state = 'leanTable'; }
  }
  if (key === 'p') {
    if (game.state === 'paused') game.state = game.returnState || 'aim';
    else if (['aim', 'aiThink'].includes(game.state)) {
      game.returnState = game.state; game.state = 'paused';
    }
  }
  if (key === 'r' && game.state === 'paused') startMatch(game.rival);
  if (game.state === 'menu' && ['1', '2', '3'].includes(key)) {
    startMatch(RIVAL_SKIPS[Number(key) - 1]);
  }
  if (game.state === 'aim') {
    if (key === 'a') game.aim.curlDir = -1;
    if (key === 'd') game.aim.curlDir = 1;
    if (key === 'arrowup') adjustWeight(game.aim, 0.03);
    if (key === 'arrowdown') adjustWeight(game.aim, -0.03);
    if (key === 'arrowleft') game.aim.angle -= 0.006;
    if (key === 'arrowright') game.aim.angle += 0.006;
    if (key === '1') callShot(game.aim, 'draw');
    if (key === '2') callShot(game.aim, 'guard');
    if (key === '3') callShot(game.aim, 'takeout');
    if (key === ' ') throwStone('you', game.aim.angle, game.aim.weight, game.aim.curlDir);
  }
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase() === ' ' ? ' ' : event.key.toLowerCase());
});

// ---- screenshot scenes (real renders of this same code) --------------

function placeStone(team, x, y, angle) {
  const s = makeStone(team, x, y);
  s.angle = angle || 0;
  s.trail = [];
  game.stones.push(s);
  return s;
}

function setupShotScene(name) {
  game.shotMode = name;
  game.rival = RIVAL_SKIPS[2];
  game.score = { you: 4, rival: 3 };
  game.end = 3; // +2.4° high flood: the tilt the cover advertises
  game.hammer = 'you';
  game.stones = [];
  game.thrown = { you: 4, rival: 5 };
  game.message = '';
  if (name === 'cover') {
    // Mid-end, one readable moment: guards up on both sides of the
    // centre line, both teams in the house, and your draw sliding in
    // on a swept trail that visibly sags downhill — aimed uphill at
    // the hack, bent down by the lean, sweepers holding the line.
    placeStone('rival', 884, 356, 0.4);
    placeStone('you', 902, 448, -0.3);
    placeStone('rival', 968, 352, 0.9);
    placeStone('you', 1036, 438, 0.2);
    placeStone('rival', 1052, 366, -0.6);
    placeStone('you', 986, 452, 1.2);
    placeStone('rival', 706, 284, -0.4); // high guard, holding the uphill side
    placeStone('you', 640, 520, 0.7); // low guard, slid down the slope
    const sliding = placeStone('you', 796, 394, 0.8);
    sliding.moving = true;
    sliding.vx = 190; sliding.vy = 30; sliding.spin = 1;
    sliding.trail = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      sliding.trail.push({
        x: 176 + (796 - 176) * t,
        y: 400 - 78 * Math.sin(t * Math.PI * 0.66) + 62 * t * t,
      });
    }
    game.state = 'sliding';
    game.sweeping = true;
    game.message = 'End 3 — sheet leans +2.4° ▼  sweep to hold the line';
    game.messageUntil = performance.now() + 60000;
  } else if (name === 'aim') {
    placeStone('rival', 884, 356, 0.4);
    placeStone('rival', 968, 352, 0.9);
    placeStone('you', 1036, 438, 0.2);
    placeStone('you', 902, 448, -0.3);
    game.thrown = { you: 3, rival: 4 };
    game.state = 'aim';
    game.aim = makeAim();
    game.aim.angle = -0.075;
    game.aim.curlDir = 1;
    callShot(game.aim, 'draw');
    game.aim.weight = 0.37;
    game.message = 'Aim uphill: the +2.4° slope will bend the draw down.';
    game.messageUntil = performance.now() + 60000;
  } else if (name === 'end') {
    game.end = 6;
    game.score = { you: 5, rival: 5 };
    placeStone('you', 1002, 396, 0.3);
    placeStone('you', 1046, 432, -0.5);
    placeStone('rival', 958, 356, 0.8);
    placeStone('rival', 1088, 372, 0.1);
    placeStone('you', 892, 452, 1.1);
    placeStone('rival', 876, 340, -0.2);
    game.thrown = { you: 6, rival: 6 };
    game.lastEndResult = { scorer: 'you', points: 2 };
    game.state = 'endSummary';
  } else if (name === 'lean') {
    game.end = 3;
    placeStone('rival', 968, 352, 0.9);
    placeStone('you', 1036, 438, 0.2);
    game.state = 'leanTable';
    game.returnState = 'aim';
  }
  draw(performance.now());
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  setupShotScene(shot);
  // Keep the scene still for the camera: redraw without simulating.
  setInterval(() => draw(performance.now()), 250);
} else {
  requestAnimationFrame(tick);
}
