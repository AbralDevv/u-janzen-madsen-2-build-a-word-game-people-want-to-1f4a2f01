// Pure palindrome symmetry logic: mirror pair mapping, dual-slot fill, undo, hint, and validation.

import { isPalindromeWord } from './words.js';

/** Total independent choices needed to build a palindrome of `length` (mirror pairs + optional pivot). */
export function getStepCount(length) {
  return Math.ceil(length / 2);
}

/** True when `stepIndex` is the single unmirrored center keystone of an odd-length palindrome. */
export function isPivotStep(length, stepIndex) {
  return length % 2 === 1 && stepIndex === Math.floor(length / 2);
}

/** Returns the slot indices controlled by `stepIndex`: [i] for pivot, [i, length - 1 - i] for mirror pair. */
export function getMirrorIndices(length, stepIndex) {
  if (isPivotStep(length, stepIndex)) return [stepIndex];
  return [stepIndex, length - 1 - stepIndex];
}

/** Create a fresh mirror board for `word`. */
export function createMirrorBoard(word) {
  const target = String(word).toUpperCase();
  const length = target.length;
  const stepCount = getStepCount(length);
  const steps = [];

  for (let i = 0; i < stepCount; i += 1) {
    steps.push({
      index: i,
      indices: getMirrorIndices(length, i),
      isPivot: isPivotStep(length, i),
      targetLetter: target[i],
      letter: null,
      tileId: null,
      status: 'empty', // 'empty' | 'placed' | 'correct' | 'wrong' | 'hint'
    });
  }

  return {
    word: target,
    length,
    stepCount,
    steps,
  };
}

/**
 * Find the next step that should receive a letter:
 * scorched ('wrong') steps take priority so the player repairs burned pairs first,
 * followed by the outermost empty step.
 */
export function getNextEditableStep(board) {
  for (let i = 0; i < board.steps.length; i += 1) {
    if (board.steps[i].status === 'wrong') return board.steps[i];
  }
  for (let i = 0; i < board.steps.length; i += 1) {
    if (board.steps[i].status === 'empty') return board.steps[i];
  }
  return null;
}

/** True when every mirror pair and center pivot currently holds a letter. */
export function isBoardFilled(board) {
  return board.steps.every((step) => step.letter !== null);
}

/** True when the board is full and ready to be evaluated (not waiting for a scorched pair to be replaced). */
export function hasUneditedScorch(board) {
  return board.steps.some((step) => step.status === 'wrong');
}

/** Expand step states across all `length` horizontal mirror slots for rendering. */
export function buildDisplayedSlots(board) {
  const slots = new Array(board.length);
  for (let i = 0; i < board.steps.length; i += 1) {
    const step = board.steps[i];
    for (let k = 0; k < step.indices.length; k += 1) {
      const slotIndex = step.indices[k];
      slots[slotIndex] = {
        slotIndex,
        stepIndex: step.index,
        side: step.isPivot ? 'pivot' : k === 0 ? 'left' : 'right',
        isPivot: step.isPivot,
        letter: step.letter,
        status: step.status,
      };
    }
  }
  return slots;
}

/** Assemble the current mirrored word across all slots ('.' for empty slots). */
export function assembleMirrorWord(board) {
  const slots = buildDisplayedSlots(board);
  return slots.map((slot) => slot.letter || '.').join('');
}

/**
 * Evaluate the completed mirror board against the target palindrome.
 * Guarantees palindrome symmetry and reports per-step matches vs scorches.
 */
export function evaluateMirrorBoard(board) {
  const assembled = assembleMirrorWord(board);
  const matchedSteps = [];
  const wrongSteps = [];

  for (let i = 0; i < board.steps.length; i += 1) {
    const step = board.steps[i];
    if (step.letter === step.targetLetter) {
      matchedSteps.push(step.index);
    } else {
      wrongSteps.push(step.index);
    }
  }

  const symmetric = isPalindromeWord(assembled);
  const allCorrect = symmetric && wrongSteps.length === 0 && assembled === board.word;

  return {
    allCorrect,
    symmetric,
    assembled,
    matchedSteps,
    wrongSteps,
  };
}

/** Pick the outermost step that still needs a hint reveal. */
export function pickHintStep(board) {
  for (let i = 0; i < board.steps.length; i += 1) {
    const step = board.steps[i];
    if (step.status === 'wrong') return step;
  }
  for (let i = 0; i < board.steps.length; i += 1) {
    const step = board.steps[i];
    if (step.status === 'empty') return step;
  }
  for (let i = 0; i < board.steps.length; i += 1) {
    const step = board.steps[i];
    if (step.status === 'placed' && step.letter !== step.targetLetter) return step;
  }
  return null;
}
