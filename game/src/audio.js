// Procedural Web Audio soundscape for MIRRORWORD (offline, zero external audio assets).

export function createMirrorAudio() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtor();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type, gainPeak, delay = 0) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** Symmetrical twin chime when a letter mirrors across the axis. */
    playMirrorPlace(stepIndex, isPivot) {
      const base = 392 + stepIndex * 55;
      playTone(base, 0.22, 'triangle', 0.11, 0);
      if (!isPivot) {
        playTone(base * 1.5, 0.24, 'sine', 0.08, 0.035);
      } else {
        playTone(base * 1.25, 0.26, 'sine', 0.09, 0.02);
      }
    },
    playUndo() {
      playTone(310, 0.14, 'sine', 0.07, 0);
      playTone(255, 0.14, 'sine', 0.06, 0.04);
    },
    playHint() {
      playTone(587.33, 0.22, 'sine', 0.09, 0);
      playTone(880, 0.28, 'triangle', 0.08, 0.06);
    },
    /** Crackling dissonant buzz when a mirrored pair scorches. */
    playScorch() {
      playTone(155, 0.24, 'sawtooth', 0.11, 0);
      playTone(116, 0.30, 'sawtooth', 0.09, 0.04);
    },
    /** Ascending luminous mirror chord on palindrome completion. */
    playPalindromeWin() {
      const notes = [440, 554.37, 659.25, 880];
      for (let i = 0; i < notes.length; i += 1) {
        playTone(notes[i], 0.36, 'triangle', 0.11, i * 0.065);
      }
    },
    playGameOver() {
      playTone(261.63, 0.28, 'sawtooth', 0.08, 0);
      playTone(220.0, 0.32, 'sawtooth', 0.08, 0.12);
      playTone(174.61, 0.42, 'triangle', 0.09, 0.25);
    },
  };
}
