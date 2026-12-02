# MIRRORWORD

[![Bounty](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/AbralDevv/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/AbralDevv/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

An original offline browser palindrome word game built for the [make.fun "Build a Word Game People Want to Play" bounty](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).

> **EVERY LETTER MUST MIRROR — build the word that reads the same backwards.**

## The Wordplay Twist

- **Twin-Slot Mirror Placement:** Choose a letter from the rack and it fills **both mirrored slots simultaneously** across the golden Mirror Axis, linked by an illuminated symmetry arc.
- **Center Pivot:** Odd-length palindromes place one unmirrored keystone letter directly on the diamond Mirror Axis pivot.
- **5 Escalating Rounds (`3 → 5 → 5 → 7 → 7`):** Every puzzle provides a crisp clue and a guaranteed-solvable letter rack containing the required mirror tiles plus 2 decoys.
- **Readable Pair Feedback:** Checking a completed word locks every matching mirror pair in emerald green while scorching any mismatched pair in crimson sparks (`-1 ♥`) so you can immediately deduce and repair the broken symmetry.
- **Risk-Reward Scoring:** 75 seconds per round, 3 hearts, streak multipliers, and prism-cyan mirror hints (`-15 pts`).

## Play Locally

```bash
node serve.ts
# Open http://127.0.0.1:8080 in desktop Chrome (100% offline, zero external libraries)
```

- **Click or Type `A–Z`:** Place a mirrored letter pair (or center pivot)
- **`Backspace`:** Undo last placed pair or clear scorched pair
- **`H`:** Reveal one mirror pair hint (`-15 pts`)
- **`Enter`:** Verify completed palindrome / advance to next round
- **`R`:** Start a fresh 5-round run
- **`M`:** Toggle procedural Web Audio chimes

## Submission Hand-in

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source Structure

- `game/index.html` — Offline page host and module entrypoint
- `game/style.css` — Viewport framing and dark mirror-hall layout
- `game/src/config.js` — Game constants, round progression, palette, and stage geometry
- `game/src/words.js` — Curated palindrome dictionary with clues, disjoint decoys, and seeded PRNG
- `game/src/mirror.js` — Symmetry pair mapping, dual-slot placement, hint reveal, and per-pair verification
- `game/src/state.js` — Round, score, streak, heart, timer, feedback, and spark particle state machine
- `game/src/audio.js` — Procedural Web Audio harmonic chimes and scorch bursts
- `game/src/render.js` — 2.5D Mirror Hall canvas renderer with reflective floor, symmetry arcs, and diegetic HUD
- `game/src/input.js` — Keyboard and canvas pointer controls
- `game/src/shots.js` — Deterministic seeded autopilot scenes (`?shot=start|play|end|seven`)
- `game/src/main.js` — Application bootstrap, fixed-step animation loop, and scene selector
