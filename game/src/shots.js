// Staged, fully deterministic scenes behind ?shot=<name>&seed=<n>.
// Each scene is built by replaying the real rules in state.js step by step, so every
// screenshot is a genuine render of the game and never a mocked-up picture.
//
// Scene map (exactly four, one per screenshot):
//   start   -> Cover poster, Round 2 (KAYAK) mid-play, 3 hearts
//   play    -> Round 3 (LEVEL) feedback: green locks + crimson scorch, 2 hearts
//   end     -> Round 4 (RACECAR) solved, PALINDROME! panel + Next Round
//   victory -> Final summary after Round 5 (ROTATOR) solved with one Mirror Hint
//
// Coherence rule for the whole sheet: every scene after 'start' replays the same
// Round 3 scorch (the helper below), so hearts read 3 -> 2 -> 2 -> 2 across the four
// frames and never heal, and the score only ever climbs.

import {
  advanceRound,
  createGameState,
  placeLetterByKey,
  stepSimulation,
  submitGuess,
  useHint,
} from './state.js';
import { findPuzzleByWord } from './words.js';

// The five showcase palindromes, one per round of a real run.
const SHOWCASE_WORDS = ['EYE', 'KAYAK', 'LEVEL', 'RACECAR', 'ROTATOR'];

// One simulation tick at 30 Hz; advanceClock turns seconds into whole ticks so the
// staging is frame-exact and byte-reproducible.
const TICK = 1 / 30;
// Small pause after each mirror pick, so particles and banner text settle naturally.
const PICK_PAUSE = 0.35;

function buildShowcaseRounds() {
  return SHOWCASE_WORDS.map((word) => findPuzzleByWord(word));
}

/** Run the simulation clock forward; `freezeTimer` keeps the round countdown still. */
function runClock(state, seconds, freezeTimer = false) {
  const ticks = Math.round(seconds / TICK);
  for (let i = 0; i < ticks; i += 1) {
    stepSimulation(state, TICK, freezeTimer);
  }
}

/** Clean autopilot round: think, then type each required mirror step, then verify. */
function solveActiveRound(state, thinkSeconds) {
  runClock(state, thinkSeconds);
  const steps = state.board.steps;
  for (let i = 0; i < steps.length; i += 1) {
    placeLetterByKey(state, steps[i].targetLetter);
    runClock(state, PICK_PAUSE);
  }
  submitGuess(state);
}

/**
 * Round 3 (LEVEL) feedback beat, shared by the 'play', 'end' and 'victory' scenes:
 * place the correct outer L, drop the R decoy into the inner pair, set the V pivot,
 * then CHECK -> the inner pair scorches red, one heart burns away and the streak resets.
 * The scorch is frozen mid-burst so embers are still in the air when rendered.
 */
function scorchLevelRound(state, thinkSeconds) {
  runClock(state, thinkSeconds);
  placeLetterByKey(state, 'L'); // pair 1 (slots 1 & 5) -> correct
  runClock(state, 0.3);
  placeLetterByKey(state, 'R'); // pair 2 (slots 2 & 4) -> decoy, will scorch
  runClock(state, 0.3);
  placeLetterByKey(state, 'V'); // center pivot -> correct
  runClock(state, 0.2);
  submitGuess(state);           // lives 3 -> 2, streak back to 0
}

/** Repair the scorched inner pair by dropping the real E, then verify the palindrome. */
function repairScorchedPair(state) {
  runClock(state, PICK_PAUSE);
  placeLetterByKey(state, 'E'); // replaces the burned R in pair 2
  runClock(state, 0.2);
  submitGuess(state);           // solved: green locks across all three steps
}

/**
 * Round 5 (ROTATOR) solved with one Mirror Hint left visible on the board:
 * outer R in molten gold, hint reveals O in prism cyan (-15 pts), then T and the A pivot.
 */
function solveRotatorWithHint(state, thinkSeconds) {
  runClock(state, thinkSeconds);
  placeLetterByKey(state, 'R'); // outer pair in gold
  runClock(state, 0.25);
  useHint(state);               // prism-cyan O revealed, -15 pts
  runClock(state, 0.3);
  placeLetterByKey(state, 'T');
  runClock(state, 0.3);
  placeLetterByKey(state, 'A'); // center pivot
  runClock(state, 0.2);
  submitGuess(state);           // round_complete, streak x3
}

/**
 * Build the deterministic state for a named scene.
 * `seed` only feeds the rack shuffle and the particle RNG; the round words and the
 * action order are fixed, so a scene is reproducible from its query string alone.
 */
export function stageMirrorShot(shotName, seed = 1) {
  const state = createGameState(seed, buildShowcaseRounds());

  if (shotName === 'victory') {
    // Full run, from the first round to the end-summary overlay.
    solveActiveRound(state, 3);   // R1 EYE
    advanceRound(state);
    solveActiveRound(state, 4);   // R2 KAYAK
    advanceRound(state);
    scorchLevelRound(state, 5);   // R3 LEVEL: same scorch every scene reads
    repairScorchedPair(state);    // R3 solved, lives stay at 2
    advanceRound(state);
    solveActiveRound(state, 5);   // R4 RACECAR
    advanceRound(state);
    solveRotatorWithHint(state, 5); // R5 ROTATOR, hint trace kept
    advanceRound(state);          // phase -> victory, overlay on screen
    runClock(state, 0.12, true);  // freeze the clock at the summary
    return state;
  }

  if (shotName === 'end') {
    // Rounds 1..4, with the shared Round 3 scorch so hearts match the previous frame.
    // Faster thinking here is what keeps the score climbing frame to frame: the scorch
    // wipes the streak, so the only lever left is the per-round time bonus.
    solveActiveRound(state, 1);
    advanceRound(state);
    solveActiveRound(state, 1);
    advanceRound(state);
    scorchLevelRound(state, 1);
    repairScorchedPair(state);
    advanceRound(state);
    solveActiveRound(state, 1);   // R4 RACECAR solved -> PALINDROME! panel
    runClock(state, 0.14, true);
    return state;
  }

  if (shotName === 'play') {
    // Rounds 1 and 2 clean, then the Round 3 scorch frozen at peak ember burst.
    solveActiveRound(state, 11);
    advanceRound(state);
    solveActiveRound(state, 14);
    advanceRound(state);
    scorchLevelRound(state, 18);
    runClock(state, 0.09, true);
    return state;
  }

  // 'start' (and any unknown name): cover poster.
  // Round 1 solved for an authentic score/streak, then Round 2 (KAYAK) with K and A
  // mirrored across the gold axis, waiting on the center pivot.
  solveActiveRound(state, 12);
  advanceRound(state);
  runClock(state, 11);
  placeLetterByKey(state, 'K');
  runClock(state, 0.25);
  placeLetterByKey(state, 'A');
  runClock(state, 0.08, true);
  return state;
}
