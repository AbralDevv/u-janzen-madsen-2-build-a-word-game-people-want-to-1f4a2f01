// Entrypoint bootstrapping MIRRORWORD: canvas loop, audio, input, and ?shot= deterministic capture.

import { createMirrorAudio } from './audio.js';
import { CANVAS } from './config.js';
import { bindMirrorInput } from './input.js';
import { renderMirrorword } from './render.js';
import { stageMirrorShot } from './shots.js';
import {
  advanceRound,
  createGameState,
  inspectStateSnapshot,
  placeLetterByKey,
  placeRackTile,
  resetGame,
  stepSimulation,
  submitGuess,
  undoPlacement,
  useHint,
} from './state.js';

function parseUrlOptions() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const rawSeed = Number(params.get('seed'));
  const seed = Number.isFinite(rawSeed) && rawSeed > 0 ? Math.floor(rawSeed) : 1;
  return { shot, seed };
}

function bootMirrorword() {
  const canvas = document.getElementById('mirror-canvas');
  if (!canvas) throw new Error('MIRRORWORD canvas element missing');
  canvas.width = CANVAS.width;
  canvas.height = CANVAS.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D rendering context unavailable');

  const { shot, seed } = parseUrlOptions();
  const isShotMode = Boolean(shot);

  const state = isShotMode ? stageMirrorShot(shot, seed) : createGameState(seed);
  state.audio = createMirrorAudio();

  function drawNow() {
    renderMirrorword(ctx, state);
  }

  bindMirrorInput(canvas, state, drawNow);

  // Expose structured playtest & screenshot verification hook (zero external dependencies)
  window.__MIRRORWORD__ = {
    isShotMode,
    getSnapshot: () => inspectStateSnapshot(state),
    placeLetter: (ch) => {
      const ok = placeLetterByKey(state, ch);
      drawNow();
      return ok;
    },
    placeTile: (id) => {
      const ok = placeRackTile(state, id);
      drawNow();
      return ok;
    },
    undo: () => {
      const ok = undoPlacement(state);
      drawNow();
      return ok;
    },
    hint: () => {
      const ok = useHint(state);
      drawNow();
      return ok;
    },
    submit: () => {
      const ok = submitGuess(state);
      drawNow();
      return ok;
    },
    next: () => {
      const ok = advanceRound(state);
      drawNow();
      return ok;
    },
    reset: (nextSeed = 1) => {
      resetGame(state, nextSeed);
      drawNow();
    },
    redraw: drawNow,
  };

  drawNow();

  if (!isShotMode) {
    let lastTs = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      stepSimulation(state, dt, false);
      drawNow();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
}

bootMirrorword();
