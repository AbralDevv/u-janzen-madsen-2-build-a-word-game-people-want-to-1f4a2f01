// Game state machine for MIRRORWORD: rounds, scoring, streaks, hearts, timer, hints, and particles.

import { CANVAS, LAYOUT, MAX_LIVES, ROUND_SECONDS, SCORING } from './config.js';
import {
  buildDisplayedSlots,
  createMirrorBoard,
  evaluateMirrorBoard,
  getNextEditableStep,
  hasUneditedScorch,
  isBoardFilled,
  pickHintStep,
} from './mirror.js';
import { buildLetterRack, createSeededRng, selectRunWords } from './words.js';

/** Compute horizontal slot rectangles matching render.js so particles spawn on exact tile centers. */
export function computeSlotGeometry(wordLength) {
  let tileW = 112;
  let tileH = 124;
  let gap = 22;

  if (wordLength <= 3) {
    tileW = 126;
    tileH = 134;
    gap = 28;
  } else if (wordLength >= 7) {
    tileW = 98;
    tileH = 116;
    gap = 14;
  }

  const totalWidth = wordLength * tileW + (wordLength - 1) * gap;
  const startX = (CANVAS.width - totalWidth) / 2;
  const topY = LAYOUT.boardCenterY - tileH / 2 + 22;
  const rects = [];

  for (let i = 0; i < wordLength; i += 1) {
    const x = startX + i * (tileW + gap);
    rects.push({
      slotIndex: i,
      x,
      y: topY,
      w: tileW,
      h: tileH,
      cx: x + tileW / 2,
      cy: topY + tileH / 2,
    });
  }
  return { rects, tileW, tileH, gap, startX, topY, totalWidth };
}

function spawnStepParticles(state, step, kind, count) {
  const geom = computeSlotGeometry(state.board.length);
  const rng = state.fxRng;
  const paletteByKind = {
    gold: ['#ffe89e', '#f5c75d', '#fff7d6'],
    emerald: ['#70ffca', '#28d48c', '#ffe28a'],
    scorch: ['#ff4757', '#ff9b42', '#ffd166', '#ff2e44'],
    hint: ['#8df4ff', '#38cbe6', '#ffe89e'],
  };
  const colors = paletteByKind[kind] || paletteByKind.gold;

  for (let k = 0; k < step.indices.length; k += 1) {
    const rect = geom.rects[step.indices[k]];
    if (!rect) continue;
    for (let i = 0; i < count; i += 1) {
      // Spawn particles around the tile perimeter so the serif letter core stays 100% crisp and legible.
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + (rng() - 0.5) * 0.45;
      const rx = rect.w * 0.50 + rng() * 6;
      const ry = rect.h * 0.48 + rng() * 6;
      const px = rect.cx + Math.cos(angle) * rx;
      const py = rect.cy + Math.sin(angle) * ry;
      const speed = kind === 'scorch' ? 145 + rng() * 240 : 65 + rng() * 135;
      const life = kind === 'scorch' ? 0.42 + rng() * 0.42 : 0.42 + rng() * 0.50;
      state.particles.push({
        x: px,
        y: py,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === 'scorch' ? 48 : 24),
        size: kind === 'scorch' ? 3.0 + rng() * 4.2 : 2.2 + rng() * 3.2,
        life,
        maxLife: life,
        color: colors[Math.floor(rng() * colors.length)],
        kind,
      });
    }
  }
}

/** Initialize a brand-new 5-round MIRRORWORD run. */
export function createGameState(seed = 1, customRounds = null) {
  const rounds = customRounds ? customRounds.map((p) => ({ ...p, decoys: p.decoys.slice() })) : selectRunWords(seed);
  const state = {
    seed,
    phase: 'playing', // 'playing' | 'round_complete' | 'victory' | 'game_over'
    rounds,
    roundIndex: 0,
    puzzle: null,
    board: null,
    rack: [],
    placementOrder: [],

    score: 0,
    streak: 0,
    bestStreak: 0,
    lives: MAX_LIVES,
    maxLives: MAX_LIVES,
    timeLeft: ROUND_SECONDS,

    hintsUsedThisRound: 0,
    totalHintsUsed: 0,
    wrongAttemptsThisRound: 0,
    totalWrongAttempts: 0,

    solvedHistory: [],
    lastRoundBreakdown: null,
    lastPlacedStep: -1,
    lastActionSummary: '',

    banner: {
      tone: 'gold',
      headline: 'PICK A RACK LETTER — IT MIRRORS INTO BOTH SLOTS AT ONCE',
      detail: 'Click tiles or type A–Z · Press Enter to verify the completed palindrome',
    },

    showHowTo: true,
    hoverId: null,
    elapsed: 0,
    shakeTimer: 0,
    flashTimer: 0,
    flashTone: 'gold',
    particles: [],
    fxRng: createSeededRng(seed * 9973 + 42),
    audio: null,
  };

  startRound(state, 0);
  return state;
}

/** Load round `index` into active play. */
export function startRound(state, index) {
  const puzzle = state.rounds[index];
  state.roundIndex = index;
  state.puzzle = puzzle;
  state.board = createMirrorBoard(puzzle.word);
  state.rack = buildLetterRack(puzzle, state.seed * 31 + index * 17 + 7);
  state.placementOrder = [];
  state.phase = 'playing';
  state.timeLeft = ROUND_SECONDS;
  state.hintsUsedThisRound = 0;
  state.wrongAttemptsThisRound = 0;
  state.lastRoundBreakdown = null;
  state.lastPlacedStep = -1;
  state.particles = [];
  state.shakeTimer = 0;
  state.flashTimer = 0;

  const pairCount = Math.floor(puzzle.word.length / 2);
  const hasPivot = puzzle.word.length % 2 === 1;
  state.banner = {
    tone: 'gold',
    headline: `ROUND ${index + 1} READY — ${pairCount} MIRROR PAIRS${hasPivot ? ' + 1 CENTER PIVOT' : ''}`,
    detail: 'Pick a letter to mirror across both sides of the golden axis',
  };
}

/** Place a specific rack tile into the next editable mirror step (repairing scorched steps first). */
export function placeRackTile(state, tileId) {
  if (state.phase !== 'playing') return false;
  const tile = state.rack.find((item) => item.id === tileId);
  if (!tile || tile.usedByStep !== null) return false;

  const step = getNextEditableStep(state.board);
  if (!step) return false;

  // If replacing a scorched step, release the burned tile back to the rack (keeping scorched mark).
  if (step.tileId !== null) {
    const oldTile = state.rack.find((item) => item.id === step.tileId);
    if (oldTile) oldTile.usedByStep = null;
  }

  tile.usedByStep = step.index;
  step.letter = tile.letter;
  step.tileId = tile.id;
  step.status = 'placed';
  state.lastPlacedStep = step.index;

  // Keep placementOrder clean without duplicate step entries
  state.placementOrder = state.placementOrder.filter((idx) => idx !== step.index);
  state.placementOrder.push(step.index);

  spawnStepParticles(state, step, 'gold', step.isPivot ? 10 : 12);
  if (state.audio) state.audio.playMirrorPlace(step.index, step.isPivot);

  const filled = isBoardFilled(state.board) && !hasUneditedScorch(state.board);
  if (step.isPivot) {
    state.banner = {
      tone: 'gold',
      headline: `CENTER PIVOT '${tile.letter}' SET ON MIRROR AXIS`,
      detail: filled ? 'All slots filled — press ENTER or click CHECK to verify!' : 'Continue filling remaining mirror slots',
    };
  } else {
    const leftSlot = step.indices[0] + 1;
    const rightSlot = step.indices[1] + 1;
    state.banner = {
      tone: 'gold',
      headline: `MIRRORED PAIR '${tile.letter} ⇄ ${tile.letter}' FILLED SLOTS ${leftSlot} & ${rightSlot} TOGETHER`,
      detail: filled ? 'Palindrome complete — press ENTER or click CHECK to verify!' : 'Next mirror pair highlighted on the axis',
    };
  }

  state.lastActionSummary = `place:${tile.letter}->step${step.index}`;
  return true;
}

/** Place the first available unused rack tile matching a typed keyboard letter. */
export function placeLetterByKey(state, letter) {
  if (state.phase !== 'playing') return false;
  const upper = String(letter || '').toUpperCase();
  // Prefer an un-scorched unused tile first, then fall back to any unused matching tile.
  const cleanTile = state.rack.find((item) => item.letter === upper && item.usedByStep === null && !item.scorched);
  const fallbackTile = state.rack.find((item) => item.letter === upper && item.usedByStep === null);
  const chosen = cleanTile || fallbackTile;
  if (!chosen) return false;
  return placeRackTile(state, chosen.id);
}

/** Clear a specific editable step (when clicking directly on a placed or scorched slot). */
export function clearStep(state, stepIndex) {
  if (state.phase !== 'playing') return false;
  const step = state.board.steps[stepIndex];
  if (!step || (step.status !== 'placed' && step.status !== 'wrong')) return false;

  if (step.tileId !== null) {
    const tile = state.rack.find((item) => item.id === step.tileId);
    if (tile) tile.usedByStep = null;
  }

  const removedLetter = step.letter;
  step.letter = null;
  step.tileId = null;
  step.status = 'empty';
  state.placementOrder = state.placementOrder.filter((idx) => idx !== stepIndex);
  if (state.audio) state.audio.playUndo();

  state.banner = {
    tone: 'neutral',
    headline: `CLEARED '${removedLetter}' — CHOOSE A NEW LETTER FROM THE RACK`,
    detail: 'Green locked pairs and revealed hints stay protected',
  };
  return true;
}

/** Backspace undo: clears the last scorched step first, else the most recently placed unverified step. */
export function undoPlacement(state) {
  if (state.phase !== 'playing') return false;

  for (let i = state.board.steps.length - 1; i >= 0; i -= 1) {
    if (state.board.steps[i].status === 'wrong') {
      return clearStep(state, i);
    }
  }

  for (let i = state.placementOrder.length - 1; i >= 0; i -= 1) {
    const stepIndex = state.placementOrder[i];
    const step = state.board.steps[stepIndex];
    if (step && step.status === 'placed') {
      return clearStep(state, stepIndex);
    }
  }
  return false;
}

/** Reveal one mirror pair (or center pivot) for -15 pts. */
export function useHint(state) {
  if (state.phase !== 'playing') return false;
  const step = pickHintStep(state.board);
  if (!step) return false;

  const targetLetter = step.targetLetter;

  // Release whatever was sitting in `step`.
  if (step.tileId !== null) {
    const oldTile = state.rack.find((item) => item.id === step.tileId);
    if (oldTile) oldTile.usedByStep = null;
    step.tileId = null;
  }

  // Locate an unused matching rack tile; if the target letter was misplaced in another unverified step, swap it out cleanly.
  let matchingTile = state.rack.find((item) => item.letter === targetLetter && item.usedByStep === null);
  if (!matchingTile) {
    const misplacedStep = state.board.steps.find(
      (other) => other.index !== step.index && other.letter === targetLetter && (other.status === 'placed' || other.status === 'wrong'),
    );
    if (misplacedStep) {
      matchingTile = state.rack.find((item) => item.id === misplacedStep.tileId) || null;
      misplacedStep.letter = null;
      misplacedStep.tileId = null;
      misplacedStep.status = 'empty';
      state.placementOrder = state.placementOrder.filter((idx) => idx !== misplacedStep.index);
    }
  }

  if (matchingTile) {
    matchingTile.usedByStep = step.index;
    matchingTile.hinted = true;
    matchingTile.scorched = false;
    step.tileId = matchingTile.id;
  }

  step.letter = targetLetter;
  step.status = 'hint';
  state.lastPlacedStep = step.index;
  state.placementOrder = state.placementOrder.filter((idx) => idx !== step.index);

  state.score = Math.max(0, state.score - SCORING.hintPenalty);
  state.hintsUsedThisRound += 1;
  state.totalHintsUsed += 1;

  spawnStepParticles(state, step, 'hint', 16);
  if (state.audio) state.audio.playHint();

  const pairLabel = step.isPivot
    ? `CENTER PIVOT '${targetLetter}'`
    : `PAIR '${targetLetter} ⇄ ${targetLetter}' (SLOTS ${step.indices[0] + 1} & ${step.indices[1] + 1})`;
  const streakNote = state.streak > 0 ? ` · STREAK ×${state.streak}` : '';
  state.banner = {
    tone: 'hint',
    headline: `◈ MIRROR HINT (−${SCORING.hintPenalty} PTS): ${pairLabel} REVEALED${streakNote}`,
    detail: `Hint locked in prism cyan · ${isBoardFilled(state.board) ? 'Press ENTER to verify!' : 'Fill remaining slots'}`,
  };
  state.lastActionSummary = `hint:${targetLetter}@step${step.index}`;
  return true;
}

/** Verify the completed palindrome, lock matches green, scorch misses red, or trigger victory. */
export function submitGuess(state) {
  if (state.phase === 'round_complete') {
    advanceRound(state);
    return true;
  }
  if (state.phase === 'victory' || state.phase === 'game_over') {
    resetGame(state, state.seed + 1);
    return true;
  }
  if (state.phase !== 'playing') return false;

  if (!isBoardFilled(state.board)) {
    state.banner = {
      tone: 'gold',
      headline: 'FILL EVERY MIRROR SLOT BEFORE CHECKING',
      detail: 'Click tiles or type letters A–Z to complete the palindrome',
    };
    state.shakeTimer = 0.16;
    return false;
  }

  if (hasUneditedScorch(state.board)) {
    state.banner = {
      tone: 'wrong',
      headline: 'REPLACE THE SCORCHED RED PAIR FIRST',
      detail: 'Click a different rack tile or press Backspace to swap the burned letter',
    };
    state.shakeTimer = 0.18;
    return false;
  }

  const verdict = evaluateMirrorBoard(state.board);
  if (verdict.allCorrect) {
    for (let i = 0; i < state.board.steps.length; i += 1) {
      state.board.steps[i].status = 'correct';
      spawnStepParticles(state, state.board.steps[i], 'emerald', 18);
    }

    state.streak += 1;
    if (state.streak > state.bestStreak) state.bestStreak = state.streak;

    const base = SCORING.baseByLength[state.puzzle.word.length] || 180;
    const timeBonus = Math.max(0, Math.round(state.timeLeft)) * SCORING.timeBonusPerSec;
    const streakBonus = Math.max(0, state.streak - 1) * SCORING.streakStepBonus;
    const hintPenalty = state.hintsUsedThisRound * SCORING.hintPenalty;
    const roundPoints = base + timeBonus + streakBonus;

    state.score += roundPoints;
    state.lastRoundBreakdown = {
      word: state.puzzle.word,
      base,
      timeBonus,
      streakBonus,
      hintPenalty,
      total: roundPoints,
      streak: state.streak,
    };
    state.solvedHistory.push({
      word: state.puzzle.word,
      clue: state.puzzle.clue,
      points: roundPoints,
      timeLeft: Math.round(state.timeLeft),
      hintsUsed: state.hintsUsedThisRound,
    });

    state.phase = 'round_complete';
    state.flashTimer = 0.45;
    state.flashTone = 'emerald';
    state.banner = {
      tone: 'correct',
      headline: `PALINDROME! ${state.puzzle.word} MIRRORS PERFECTLY (+${roundPoints} PTS)`,
      detail: state.roundIndex + 1 < state.rounds.length
        ? 'Press ENTER or click NEXT ROUND to continue'
        : 'All 5 Mirror Hall palindromes solved — press ENTER for Final Summary!',
    };
    if (state.audio) state.audio.playPalindromeWin();
    state.lastActionSummary = `solved:${state.puzzle.word}+${roundPoints}`;
    return true;
  }

  // Partial or wrong palindrome: lock matching pairs green, scorch wrong pairs red with sparks!
  state.lives = Math.max(0, state.lives - 1);
  state.streak = 0;
  state.wrongAttemptsThisRound += 1;
  state.totalWrongAttempts += 1;

  for (let i = 0; i < verdict.matchedSteps.length; i += 1) {
    const step = state.board.steps[verdict.matchedSteps[i]];
    if (step.status !== 'hint') step.status = 'correct';
    spawnStepParticles(state, step, 'emerald', 10);
  }

  const wrongLabels = [];
  for (let i = 0; i < verdict.wrongSteps.length; i += 1) {
    const step = state.board.steps[verdict.wrongSteps[i]];
    step.status = 'wrong';
    const tile = state.rack.find((item) => item.id === step.tileId);
    if (tile) tile.scorched = true;
    wrongLabels.push(step.isPivot ? `PIVOT '${step.letter}'` : `PAIR '${step.letter} ⇄ ${step.letter}'`);
    spawnStepParticles(state, step, 'scorch', 26);
  }

  state.shakeTimer = 0.34;
  state.flashTimer = 0.38;
  state.flashTone = 'wrong';
  if (state.audio) state.audio.playScorch();

  const lockedCount = verdict.matchedSteps.length;
  state.banner = {
    tone: 'wrong',
    headline: `SCORCHED ${wrongLabels.join(' & ')} (−1 ♥) — ${lockedCount} MATCHED GREEN`,
    detail: state.lives > 0
      ? 'Pick another rack letter or press Backspace to replace the scorched red slots'
      : `Out of hearts! The mirror word was ${state.puzzle.word}`,
  };

  if (state.lives <= 0) {
    state.phase = 'game_over';
    if (state.audio) state.audio.playGameOver();
  }
  state.lastActionSummary = `scorch:${wrongLabels.join(',')}`;
  return true;
}

/** Advance to the next round or transition to the 5-round Victory screen. */
export function advanceRound(state) {
  if (state.phase !== 'round_complete') return false;
  if (state.roundIndex + 1 < state.rounds.length) {
    startRound(state, state.roundIndex + 1);
    return true;
  }
  state.phase = 'victory';
  state.banner = {
    tone: 'correct',
    headline: 'MIRROR HALL MASTERED — ALL 5 PALINDROMES COMPLETE!',
    detail: `Final Score ${state.score} · Best Streak ×${state.bestStreak} · Press R to Play Again`,
  };
  return true;
}

/** Reset the entire 5-round run with a new (or specified) seed. */
export function resetGame(state, nextSeed = null, customRounds = null) {
  const seed = nextSeed !== null ? nextSeed : state.seed + 1;
  const fresh = createGameState(seed, customRounds);
  fresh.audio = state.audio;
  fresh.showHowTo = state.showHowTo;
  Object.assign(state, fresh);
  return state;
}

/** Advance round countdown timer and particle physics by `dt` seconds. */
export function stepSimulation(state, dt, freezeTimer = false) {
  const clamped = Math.min(0.05, Math.max(0, dt));
  state.elapsed += clamped;

  if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - clamped);
  if (state.flashTimer > 0) state.flashTimer = Math.max(0, state.flashTimer - clamped);

  if (state.phase === 'playing' && !freezeTimer) {
    state.timeLeft = Math.max(0, state.timeLeft - clamped);
    if (state.timeLeft <= 0) {
      state.lives = Math.max(0, state.lives - 1);
      state.streak = 0;
      if (state.lives <= 0) {
        state.phase = 'game_over';
        state.banner = {
          tone: 'wrong',
          headline: `TIME EXPIRED — THE PALINDROME WAS ${state.puzzle.word}`,
          detail: 'Out of hearts · Press R or click PLAY AGAIN',
        };
        if (state.audio) state.audio.playGameOver();
      } else {
        state.timeLeft = ROUND_SECONDS;
        state.shakeTimer = 0.28;
        state.banner = {
          tone: 'wrong',
          headline: 'TIME EXPIRED (−1 ♥) — TIMER RESET FOR THIS MIRROR',
          detail: 'Complete the palindrome before the glass runs dry',
        };
        if (state.audio) state.audio.playScorch();
      }
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= clamped;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * clamped;
    p.y += p.vy * clamped;
    p.vy += (p.kind === 'scorch' ? 320 : 120) * clamped;
    p.vx *= 0.985;
  }
}

/** Export a lightweight read-only snapshot for playtest verification. */
export function inspectStateSnapshot(state) {
  return {
    phase: state.phase,
    roundIndex: state.roundIndex,
    roundNumber: state.roundIndex + 1,
    totalRounds: state.rounds.length,
    word: state.puzzle.word,
    clue: state.puzzle.clue,
    slots: buildDisplayedSlots(state.board).map((s) => ({
      letter: s.letter,
      status: s.status,
      isPivot: s.isPivot,
    })),
    rack: state.rack.map((t) => ({
      id: t.id,
      letter: t.letter,
      usedByStep: t.usedByStep,
      scorched: t.scorched,
      hinted: t.hinted,
    })),
    score: state.score,
    streak: state.streak,
    bestStreak: state.bestStreak,
    lives: state.lives,
    timeLeft: Math.round(state.timeLeft * 10) / 10,
    hintsUsedThisRound: state.hintsUsedThisRound,
    solvedCount: state.solvedHistory.length,
    bannerHeadline: state.banner.headline,
  };
}
