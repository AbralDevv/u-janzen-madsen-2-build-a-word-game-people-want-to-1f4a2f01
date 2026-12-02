// Unified keyboard and canvas pointer input controller for MIRRORWORD.

import { CANVAS } from './config.js';
import { getInteractiveRegions } from './render.js';
import {
  advanceRound,
  clearStep,
  placeLetterByKey,
  placeRackTile,
  resetGame,
  submitGuess,
  undoPlacement,
  useHint,
} from './state.js';

function mapClientToCanvas(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return { x: -1, y: -1 };
  return {
    x: ((clientX - rect.left) / rect.width) * CANVAS.width,
    y: ((clientY - rect.top) / rect.height) * CANVAS.height,
  };
}

function hitTest(regions, x, y) {
  for (let i = regions.length - 1; i >= 0; i -= 1) {
    const r = regions[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      return r;
    }
  }
  return null;
}

/** Attach keyboard and canvas pointer handlers to `canvas` and `state`. */
export function bindMirrorInput(canvas, state, onMutation) {
  function handleRegionClick(region) {
    if (!region) return false;
    let changed = false;
    if (region.kind === 'rack_tile') {
      changed = placeRackTile(state, region.tileId);
    } else if (region.kind === 'slot') {
      changed = clearStep(state, region.stepIndex);
    } else if (region.kind === 'action') {
      if (region.action === 'undo') changed = undoPlacement(state);
      else if (region.action === 'hint') changed = useHint(state);
      else if (region.action === 'check') changed = submitGuess(state);
      else if (region.action === 'next') changed = advanceRound(state);
      else if (region.action === 'restart') {
        resetGame(state, state.seed + 1);
        changed = true;
      }
    }
    if (changed && onMutation) onMutation();
    return changed;
  }

  function onPointerMove(event) {
    const pos = mapClientToCanvas(canvas, event.clientX, event.clientY);
    const regions = getInteractiveRegions(state);
    const hit = hitTest(regions, pos.x, pos.y);
    state.hoverId = hit ? hit.id : null;
    canvas.style.cursor = hit ? 'pointer' : 'default';
  }

  function onPointerDown(event) {
    const pos = mapClientToCanvas(canvas, event.clientX, event.clientY);
    const regions = getInteractiveRegions(state);
    const hit = hitTest(regions, pos.x, pos.y);
    handleRegionClick(hit);
  }

  function onKeyDown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;

    if (key === 'Enter') {
      event.preventDefault();
      if (submitGuess(state) && onMutation) onMutation();
      return;
    }
    if (key === 'Backspace') {
      event.preventDefault();
      if (undoPlacement(state) && onMutation) onMutation();
      return;
    }
    if (key === 'h' || key === 'H') {
      if (state.phase === 'playing') {
        // Only trigger Hint hotkey if 'H' is not an unused letter tile in the rack
        const hasUnusedH = state.rack.some((t) => t.letter === 'H' && t.usedByStep === null);
        if (!hasUnusedH) {
          event.preventDefault();
          if (useHint(state) && onMutation) onMutation();
          return;
        }
      }
    }
    if ((key === 'r' || key === 'R') && (state.phase === 'victory' || state.phase === 'game_over')) {
      event.preventDefault();
      resetGame(state, state.seed + 1);
      if (onMutation) onMutation();
      return;
    }
    if ((key === 'm' || key === 'M') && state.audio) {
      const hasUnusedM = state.phase === 'playing' && state.rack.some((t) => t.letter === 'M' && t.usedByStep === null);
      if (!hasUnusedM) {
        state.audio.toggleMute();
        return;
      }
    }
    if (/^[a-zA-Z]$/.test(key) && state.phase === 'playing') {
      event.preventDefault();
      if (placeLetterByKey(state, key.toUpperCase()) && onMutation) onMutation();
    }
  }

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);

  return function detachInput() {
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('keydown', onKeyDown);
  };
}
