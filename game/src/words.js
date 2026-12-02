// Curated English palindrome library with clues, verified disjoint decoys, and deterministic PRNG.

import { ROUND_LENGTHS } from './config.js';

export const PALINDROME_POOL = [
  // Length 3 — Opening mirror warm-up
  { word: 'EYE', clue: 'The organ of sight centered in your face', decoys: ['A', 'R'] },
  { word: 'POP', clue: 'A crisp bursting sound, or fizzy soda', decoys: ['A', 'N'] },
  { word: 'MOM', clue: 'A warm everyday word for mother', decoys: ['A', 'S'] },
  { word: 'DAD', clue: 'A warm everyday word for father', decoys: ['O', 'N'] },
  { word: 'WOW', clue: 'An exclamation of sudden amazement', decoys: ['E', 'L'] },
  { word: 'PEP', clue: 'Lively energy and upbeat spirit', decoys: ['A', 'R'] },
  { word: 'GIG', clue: 'A live musical performance booking', decoys: ['A', 'T'] },
  { word: 'TOT', clue: 'A very young child learning to walk', decoys: ['A', 'N'] },

  // Length 4 — Even-length mirror support (no center pivot)
  { word: 'NOON', clue: 'Exactly twelve o’clock in the middle of the day', decoys: ['R', 'T'] },
  { word: 'DEED', clue: 'A bold act, or a signed property document', decoys: ['R', 'N'] },

  // Length 5 — Core symmetry rounds
  { word: 'KAYAK', clue: 'A narrow single-seat boat paddled across water', decoys: ['R', 'N'] },
  { word: 'LEVEL', clue: 'Perfectly flat, or a stage in a game', decoys: ['R', 'N'] },
  { word: 'RADAR', clue: 'Radio-wave system that tracks distant aircraft', decoys: ['L', 'N'] },
  { word: 'CIVIC', clue: 'Relating to a city or the duties of a citizen', decoys: ['L', 'N'] },
  { word: 'MADAM', clue: 'A polite formal title used to address a woman', decoys: ['R', 'L'] },
  { word: 'REFER', clue: 'To direct someone to a source or specialist', decoys: ['L', 'N'] },
  { word: 'TENET', clue: 'A core principle or belief held by a group', decoys: ['R', 'L'] },
  { word: 'SOLOS', clue: 'Performances played or sung by one artist alone', decoys: ['R', 'N'] },
  { word: 'ROTOR', clue: 'The spinning blade assembly of a helicopter', decoys: ['A', 'N'] },
  { word: 'STATS', clue: 'Collected numbers summarizing match performance', decoys: ['R', 'E'] },
  { word: 'MINIM', clue: 'A half note in classical music notation', decoys: ['R', 'S'] },
  { word: 'SAGAS', clue: 'Long heroic tales spanning generations', decoys: ['R', 'N'] },

  // Length 7 — Grand Mirror Hall finales
  { word: 'RACECAR', clue: 'A high-speed machine built for circuit tracks', decoys: ['S', 'N'] },
  { word: 'ROTATOR', clue: 'A mechanical part or muscle that turns on an axis', decoys: ['M', 'L'] },
  { word: 'DEIFIED', clue: 'Elevated and worshipped as if a god', decoys: ['R', 'N'] },
  { word: 'REVIVER', clue: 'One who brings something fading back to life', decoys: ['S', 'N'] },
  { word: 'REPAPER', clue: 'To cover a room’s walls with fresh wallpaper', decoys: ['T', 'N'] },
  { word: 'REIFIER', clue: 'One who turns an abstract idea into concrete reality', decoys: ['S', 'N'] },
];

/** Seeded Mulberry32 generator returning floats in [0, 1). */
export function createSeededRng(seed) {
  let state = (Number(seed) >>> 0) || 1;
  return function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic Fisher-Yates shuffle returning a new array. */
export function shuffleDeterministic(items, rng) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/** True when a word reads identically forwards and backwards. */
export function isPalindromeWord(word) {
  const clean = String(word || '').toUpperCase();
  if (clean.length === 0) return false;
  for (let i = 0; i < Math.floor(clean.length / 2); i += 1) {
    if (clean[i] !== clean[clean.length - 1 - i]) return false;
  }
  return true;
}

/** Look up a curated puzzle entry by uppercase word. */
export function findPuzzleByWord(word) {
  const target = String(word || '').toUpperCase();
  const match = PALINDROME_POOL.find((entry) => entry.word === target);
  return match ? { word: match.word, clue: match.clue, decoys: match.decoys.slice() } : null;
}

/** Pick 5 non-repeating palindromes following ROUND_LENGTHS (3 -> 5 -> 5 -> 7 -> 7). */
export function selectRunWords(seed) {
  const rng = createSeededRng(seed * 7919 + 104729);
  const byLength = new Map();
  for (const entry of PALINDROME_POOL) {
    const len = entry.word.length;
    if (!byLength.has(len)) byLength.set(len, []);
    byLength.get(len).push(entry);
  }

  const shuffledBuckets = new Map();
  for (const [len, list] of byLength.entries()) {
    shuffledBuckets.set(len, shuffleDeterministic(list, rng));
  }

  const chosen = [];
  for (let i = 0; i < ROUND_LENGTHS.length; i += 1) {
    const neededLen = ROUND_LENGTHS[i];
    const bucket = shuffledBuckets.get(neededLen) || [];
    const pick = bucket.shift() || PALINDROME_POOL[0];
    chosen.push({ word: pick.word, clue: pick.clue, decoys: pick.decoys.slice() });
  }
  return chosen;
}

/**
 * Build a guaranteed-solvable rack for a palindrome puzzle:
 * one tile per required mirror step (outside-in half + optional center pivot) plus 2 decoys,
 * deterministically shuffled.
 */
export function buildLetterRack(puzzle, seed) {
  const rng = createSeededRng(seed * 3571 + puzzle.word.length * 97);
  const stepCount = Math.ceil(puzzle.word.length / 2);
  const rawLetters = [];

  for (let step = 0; step < stepCount; step += 1) {
    rawLetters.push({
      letter: puzzle.word[step],
      isDecoy: false,
    });
  }

  for (let d = 0; d < puzzle.decoys.length; d += 1) {
    rawLetters.push({
      letter: puzzle.decoys[d],
      isDecoy: true,
    });
  }

  const shuffled = shuffleDeterministic(rawLetters, rng);
  return shuffled.map((entry, idx) => ({
    id: `tile-${idx}-${entry.letter}`,
    index: idx,
    letter: entry.letter,
    isDecoy: entry.isDecoy,
    usedByStep: null,
    scorched: false,
    hinted: false,
  }));
}
