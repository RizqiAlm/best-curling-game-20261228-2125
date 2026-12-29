// scoring.js — end scoring and the hammer, by the real curling rules.
// Only the team holding shot scores: one point per stone closer to the
// button than the opponent's best. The team that did not score throws
// last next end; a blank end keeps the hammer where it is.

import { distanceToButton, inHouse } from './physics.js';

export const TEAMS = {
  you: { key: 'you', name: 'YOU', colour: '#c63b2e', dark: '#8e271c' },
  rival: { key: 'rival', name: 'RIVAL', colour: '#1f6f8b', dark: '#144a5e' },
};

export function stonesInHouse(stones) {
  return stones.filter(inHouse)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
}

// Who is counting right now, and how many — the live "lying" score the
// HUD shows while an end is still being played.
export function lyingScore(stones) {
  const ranked = stonesInHouse(stones);
  if (ranked.length === 0) return { team: null, count: 0, shot: null };
  const shotTeam = ranked[0].team;
  let count = 0;
  for (const s of ranked) {
    if (s.team !== shotTeam) break;
    count++;
  }
  return { team: shotTeam, count, shot: ranked[0] };
}

export function scoreEnd(stones) {
  const lying = lyingScore(stones);
  return { scorer: lying.team, points: lying.count };
}

// Hammer for the next end: the team that did not score; blank keeps it.
export function nextHammer(currentHammer, scorer) {
  if (scorer === null) return currentHammer;
  return scorer === 'you' ? 'rival' : 'you';
}

export function matchWinner(score, endsPlayed, totalEnds) {
  if (endsPlayed < totalEnds) return null;
  if (score.you === score.rival) return null; // tied: extra end
  return score.you > score.rival ? 'you' : 'rival';
}

export function describeEnd(result, endNumber) {
  if (result.scorer === null) return `End ${endNumber} blanked — hammer stays.`;
  const who = result.scorer === 'you' ? 'You score' : 'Rival scores';
  return `${who} ${result.points} in end ${endNumber}.`;
}
