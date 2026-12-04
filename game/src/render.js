// Procedural 2.5D Mirror Hall canvas renderer with reflective floor, golden symmetry arcs,
// high-contrast serif tiles, scorched spark feedback, and diegetic HUD.

import { CANVAS, FONTS, GAME_TITLE, HERO_RULE_LINE, LAYOUT, PALETTE, SCORING } from './config.js';
import { buildDisplayedSlots, getNextEditableStep, hasUneditedScorch, isBoardFilled } from './mirror.js';
import { computeSlotGeometry } from './state.js';

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawHeart(ctx, cx, cy, size, filled) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  const s = size * 0.55;
  ctx.moveTo(0, s * 0.72);
  ctx.bezierCurveTo(-s * 1.15, s * 0.1, -s * 1.05, -s * 0.95, 0, -s * 0.35);
  ctx.bezierCurveTo(s * 1.05, -s * 0.95, s * 1.15, s * 0.1, 0, s * 0.72);
  ctx.closePath();

  if (filled) {
    const grad = ctx.createLinearGradient(0, -s, 0, s);
    grad.addColorStop(0, '#ff7d88');
    grad.addColorStop(0.55, '#ef374a');
    grad.addColorStop(1, '#a91627');
    ctx.fillStyle = grad;
    ctx.shadowColor = 'rgba(242, 60, 76, 0.55)';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#ffd0d4';
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(42, 64, 78, 0.55)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(130, 160, 178, 0.45)';
    ctx.stroke();
    // Subtle fracture line through a lost heart
    ctx.beginPath();
    ctx.moveTo(-s * 0.15, -s * 0.32);
    ctx.lineTo(s * 0.14, 0);
    ctx.lineTo(-s * 0.08, s * 0.42);
    ctx.strokeStyle = 'rgba(255, 112, 123, 0.65)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  ctx.restore();
}

function drawMirrorHallBackground(ctx, state) {
  const { width, height } = CANVAS;
  const horizonY = LAYOUT.floorHorizonY;

  // Upper vaulted cathedral-hall gradient
  const wallGrad = ctx.createRadialGradient(width / 2, 260, 40, width / 2, 270, 760);
  wallGrad.addColorStop(0, '#13384d');
  wallGrad.addColorStop(0.45, PALETTE.bgMid);
  wallGrad.addColorStop(1, PALETTE.bgTop);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, horizonY);

  // Symmetrical 2.5D arched mirror alcoves flanking the central axis
  const archOffsets = [155, 340, 520];
  for (let i = 0; i < archOffsets.length; i += 1) {
    const dist = archOffsets[i];
    const archW = 126 - i * 14;
    const archH = 265 - i * 26;
    const baseY = horizonY;

    for (const side of [-1, 1]) {
      const cx = width / 2 + side * dist;
      const left = cx - archW / 2;
      const top = baseY - archH;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(left, baseY);
      ctx.lineTo(left, top + archW / 2);
      ctx.arc(cx, top + archW / 2, archW / 2, Math.PI, 0, false);
      ctx.lineTo(left + archW, baseY);
      ctx.closePath();

      const alcoveGrad = ctx.createLinearGradient(cx, top, cx, baseY);
      alcoveGrad.addColorStop(0, 'rgba(32, 88, 112, 0.24)');
      alcoveGrad.addColorStop(0.6, 'rgba(11, 35, 50, 0.42)');
      alcoveGrad.addColorStop(1, 'rgba(5, 18, 27, 0.68)');
      ctx.fillStyle = alcoveGrad;
      ctx.fill();

      ctx.lineWidth = 1.4;
      ctx.strokeStyle = i === 0 ? 'rgba(234, 185, 85, 0.28)' : PALETTE.archStroke;
      ctx.stroke();

      // Inner vertical mirror mullion line
      ctx.beginPath();
      ctx.moveTo(cx, top + 12);
      ctx.lineTo(cx, baseY);
      ctx.strokeStyle = 'rgba(234, 185, 85, 0.08)';
      ctx.stroke();
      ctx.restore();
    }
  }

  // Subtle brass Art Deco outer gallery border
  ctx.save();
  ctx.strokeStyle = 'rgba(234, 185, 85, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(10, 10, width - 20, height - 20);
  ctx.restore();

  // Perspective reflective obsidian hall floor
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  floorGrad.addColorStop(0, '#0d293a');
  floorGrad.addColorStop(0.24, PALETTE.floorTop);
  floorGrad.addColorStop(1, PALETTE.floorBottom);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Horizon brass moulding bar
  ctx.save();
  const hLine = ctx.createLinearGradient(80, horizonY, width - 80, horizonY);
  hLine.addColorStop(0, 'rgba(234, 185, 85, 0.04)');
  hLine.addColorStop(0.5, 'rgba(255, 226, 138, 0.42)');
  hLine.addColorStop(1, 'rgba(234, 185, 85, 0.04)');
  ctx.strokeStyle = hLine;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(40, horizonY);
  ctx.lineTo(width - 40, horizonY);
  ctx.stroke();

  // Perspective radial floor grout lines converging toward center horizon
  ctx.strokeStyle = 'rgba(130, 195, 214, 0.09)';
  ctx.lineWidth = 1;
  for (let s = -8; s <= 8; s += 1) {
    if (s === 0) continue;
    ctx.beginPath();
    ctx.moveTo(width / 2 + s * 62, horizonY);
    ctx.lineTo(width / 2 + s * 195, height);
    ctx.stroke();
  }
  // Horizontal perspective bands across floor
  const bands = [424, 452, 492, 548, 622];
  for (let i = 0; i < bands.length; i += 1) {
    ctx.beginPath();
    ctx.moveTo(20, bands[i]);
    ctx.lineTo(width - 20, bands[i]);
    ctx.strokeStyle = `rgba(130, 195, 214, ${0.09 - i * 0.012})`;
    ctx.stroke();
  }
  ctx.restore();

  // Subtle ambient flash glow on win / scorch
  if (state.flashTimer > 0) {
    const alpha = Math.min(0.22, state.flashTimer * 0.5);
    ctx.fillStyle = state.flashTone === 'wrong'
      ? `rgba(242, 60, 76, ${alpha})`
      : `rgba(40, 212, 140, ${alpha})`;
    ctx.fillRect(0, 0, width, height);
  }
}

function drawHeaderAndHeroRule(ctx, state) {
  const { width } = CANVAS;

  // Left: MIRRORWORD monumental title with twin mirror reflection accent
  ctx.save();
  ctx.font = `700 40px ${FONTS.serif}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const titleGrad = ctx.createLinearGradient(0, 20, 0, 58);
  titleGrad.addColorStop(0, '#fff7d6');
  titleGrad.addColorStop(0.55, PALETTE.goldBright);
  titleGrad.addColorStop(1, '#c99332');
  ctx.fillStyle = titleGrad;
  ctx.shadowColor = 'rgba(234, 185, 85, 0.35)';
  ctx.shadowBlur = 14;
  ctx.fillText(GAME_TITLE, 34, 40);
  ctx.shadowBlur = 0;

  // Subtitle badge beside title
  drawRoundedRect(ctx, 338, 24, 178, 30, 15);
  ctx.fillStyle = 'rgba(234, 185, 85, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(234, 185, 85, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.font = `700 13px ${FONTS.sans}`;
  ctx.fillStyle = PALETTE.goldBright;
  ctx.textAlign = 'center';
  ctx.fillText('PALINDROME HALL', 338 + 89, 39.5);
  ctx.restore();

  // Right: Diegetic HUD pills — Round, Hearts, Timer, Score + Streak
  const hudY = 18;
  const hudH = 44;

  // Round pill
  drawHudPill(ctx, 566, hudY, 138, hudH, 'ROUND', `${state.roundIndex + 1} / ${state.rounds.length}`, PALETTE.ivory);

  // Hearts pill
  ctx.save();
  drawRoundedRect(ctx, 716, hudY, 146, hudH, 10);
  ctx.fillStyle = PALETTE.panelBg;
  ctx.fill();
  ctx.strokeStyle = state.lives <= 1 ? PALETTE.crimsonMain : PALETTE.panelBorder;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (let i = 0; i < state.maxLives; i += 1) {
    drawHeart(ctx, 748 + i * 40, hudY + hudH / 2 + 1, 20, i < state.lives);
  }
  ctx.restore();

  // Timer pill
  const secs = Math.ceil(state.timeLeft);
  const timerColor = secs <= 15 ? PALETTE.crimsonBright : PALETTE.goldBright;
  drawHudPill(ctx, 874, hudY, 134, hudH, 'TIME', `${secs}s`, timerColor, secs <= 15 ? PALETTE.crimsonMain : null);

  // Score pill
  drawHudPill(ctx, 1020, hudY, 136, hudH, 'SCORE', String(state.score), PALETTE.emeraldBright);

  // Streak badge
  const streakActive = state.streak > 0;
  ctx.save();
  drawRoundedRect(ctx, 1166, hudY, 82, hudH, 10);
  ctx.fillStyle = streakActive ? 'rgba(234, 185, 85, 0.22)' : 'rgba(12, 34, 48, 0.8)';
  ctx.fill();
  ctx.strokeStyle = streakActive ? PALETTE.goldBright : 'rgba(125, 165, 184, 0.35)';
  ctx.lineWidth = streakActive ? 1.8 : 1.2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 10px ${FONTS.sans}`;
  ctx.fillStyle = streakActive ? PALETTE.goldBright : PALETTE.tealMuted;
  ctx.fillText('STREAK', 1166 + 41, hudY + 13);
  ctx.font = `800 19px ${FONTS.sans}`;
  ctx.fillStyle = streakActive ? '#fff9e6' : PALETTE.ivoryMuted;
  ctx.fillText(`×${state.streak}`, 1166 + 41, hudY + 31);
  ctx.restore();

  // HERO RULE LINE BANNER (Full width, bold, readable even shrunk in 768x480 contact sheet!)
  const bannerY = LAYOUT.heroBannerY;
  const bannerH = 44;
  ctx.save();
  drawRoundedRect(ctx, 32, bannerY, width - 64, bannerH, 10);
  const bGrad = ctx.createLinearGradient(32, bannerY, width - 32, bannerY);
  bGrad.addColorStop(0, 'rgba(17, 45, 62, 0.92)');
  bGrad.addColorStop(0.5, 'rgba(28, 62, 82, 0.96)');
  bGrad.addColorStop(1, 'rgba(17, 45, 62, 0.92)');
  ctx.fillStyle = bGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 207, 116, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Split Hero Rule Line into golden bold lead + bright ivory explanation so it pops at contact-sheet scale
  const splitToken = ' — ';
  const parts = HERO_RULE_LINE.split(splitToken);
  const lead = parts[0];
  const tail = splitToken + parts.slice(1).join(splitToken);

  ctx.textBaseline = 'middle';
  ctx.font = `800 22px ${FONTS.sans}`;
  const leadW = ctx.measureText(lead).width;
  ctx.font = `600 22px ${FONTS.sans}`;
  const tailW = ctx.measureText(tail).width;
  const totalTextW = leadW + tailW;
  const startX = (width - totalTextW) / 2;

  ctx.textAlign = 'left';
  ctx.font = `800 22px ${FONTS.sans}`;
  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText(lead, startX, bannerY + bannerH / 2 + 0.5);

  ctx.font = `600 22px ${FONTS.sans}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(tail, startX + leadW, bannerY + bannerH / 2 + 0.5);
  ctx.restore();
}

function drawHudPill(ctx, x, y, w, h, label, value, valueColor, borderOverride = null) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = PALETTE.panelBg;
  ctx.fill();
  ctx.strokeStyle = borderOverride || PALETTE.panelBorder;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 10px ${FONTS.sans}`;
  ctx.fillStyle = PALETTE.tealMuted;
  ctx.fillText(label, x + w / 2, y + 13);

  ctx.font = `800 20px ${FONTS.sans}`;
  ctx.fillStyle = valueColor;
  ctx.fillText(value, x + w / 2, y + 31);
  ctx.restore();
}

function drawCluePlaque(ctx, state) {
  const { width } = CANVAS;
  const y = LAYOUT.clueY;
  const h = 50;
  const w = 960;
  const x = (width - w) / 2;

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = 'rgba(7, 22, 33, 0.90)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(234, 185, 85, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Left CLUE badge
  drawRoundedRect(ctx, x + 12, y + 10, 76, 30, 8);
  ctx.fillStyle = PALETTE.goldMain;
  ctx.fill();
  ctx.font = `800 14px ${FONTS.sans}`;
  ctx.fillStyle = '#091a24';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CLUE', x + 50, y + 25.5);

  // Clue text
  ctx.font = `600 22px ${FONTS.serif}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.textAlign = 'left';
  ctx.fillText(`“${state.puzzle.clue}”`, x + 104, y + 25.5);

  // Right length pill
  const len = state.board.length;
  const pairs = Math.floor(len / 2);
  const tagText = len % 2 === 1 ? `${len} LETTERS · ${pairs} PAIRS + PIVOT` : `${len} LETTERS · ${pairs} PAIRS`;
  ctx.font = `700 12px ${FONTS.sans}`;
  const tagW = Math.max(150, ctx.measureText(tagText).width + 22);
  drawRoundedRect(ctx, x + w - tagW - 12, y + 11, tagW, 28, 8);
  ctx.fillStyle = 'rgba(20, 54, 74, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 165, 184, 0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = PALETTE.goldBright;
  ctx.textAlign = 'center';
  ctx.fillText(tagText, x + w - tagW / 2 - 12, y + 25.5);
  ctx.restore();
}

function drawGoldenMirrorAxis(ctx, geom) {
  const axisX = CANVAS.width / 2;
  const topY = 190;
  const bottomY = 472;

  ctx.save();
  // Soft vertical golden glow beam
  const beamGrad = ctx.createLinearGradient(axisX - 24, 0, axisX + 24, 0);
  beamGrad.addColorStop(0, 'rgba(255, 226, 138, 0)');
  beamGrad.addColorStop(0.5, 'rgba(255, 226, 138, 0.16)');
  beamGrad.addColorStop(1, 'rgba(255, 226, 138, 0)');
  ctx.fillStyle = beamGrad;
  ctx.fillRect(axisX - 24, topY, 48, bottomY - topY);

  // Core vertical brass needle
  const lineGrad = ctx.createLinearGradient(0, topY, 0, bottomY);
  lineGrad.addColorStop(0, 'rgba(255, 226, 138, 0.25)');
  lineGrad.addColorStop(0.18, PALETTE.goldBright);
  lineGrad.addColorStop(0.75, PALETTE.goldMain);
  lineGrad.addColorStop(1, 'rgba(234, 185, 85, 0.05)');
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(axisX, topY + 6);
  ctx.lineTo(axisX, bottomY);
  ctx.stroke();
  ctx.restore();

  // MIRROR AXIS label anchored cleanly below the center tile
  ctx.save();
  ctx.font = `800 11px ${FONTS.sans}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const labelY = geom.topY + geom.tileH + 22;
  drawRoundedRect(ctx, axisX - 54, labelY - 10, 108, 20, 6);
  ctx.fillStyle = 'rgba(8, 24, 36, 0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(234, 185, 85, 0.60)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText('MIRROR AXIS', axisX, labelY + 0.5);
  ctx.restore();
}

function getStepColors(status, isActive) {
  if (status === 'correct') {
    return {
      fillTop: '#144939',
      fillBottom: '#0b2d23',
      border: PALETTE.emeraldBright,
      arc: PALETTE.emeraldBright,
      glow: PALETTE.emeraldGlow,
      text: '#f4fff9',
      badge: '✓ MATCH',
    };
  }
  if (status === 'wrong') {
    return {
      fillTop: '#561823',
      fillBottom: '#310c13',
      border: PALETTE.crimsonBright,
      arc: PALETTE.crimsonBright,
      glow: PALETTE.crimsonGlow,
      text: '#ffe8ea',
      badge: '✕ SCORCHED',
    };
  }
  if (status === 'hint') {
    return {
      fillTop: '#124457',
      fillBottom: '#0a2936',
      border: PALETTE.cyanBright,
      arc: PALETTE.cyanBright,
      glow: PALETTE.cyanGlow,
      text: '#e8fdff',
      badge: '◈ HINT',
    };
  }
  if (status === 'placed') {
    return {
      fillTop: '#332913',
      fillBottom: '#1c180b',
      border: PALETTE.goldBright,
      arc: PALETTE.goldBright,
      glow: 'rgba(245, 207, 116, 0.36)',
      text: '#fff9e6',
      badge: '⇄ MIRRORED',
    };
  }
  return {
    fillTop: isActive ? '#1b4159' : '#102737',
    fillBottom: isActive ? '#122c3d' : '#0b1b27',
    border: isActive ? PALETTE.goldBright : PALETTE.slotBorder,
    arc: 'rgba(234, 185, 85, 0.24)',
    glow: isActive ? 'rgba(255, 226, 138, 0.28)' : 'transparent',
    text: isActive ? PALETTE.goldBright : 'rgba(162, 198, 214, 0.35)',
    badge: '',
  };
}

function drawSymmetryArcs(ctx, state, geom, activeStep) {
  const { steps } = state.board;
  const pairCount = steps.filter((s) => !s.isPivot).length;

  for (let i = 0; i < steps.length; i += 1) {
    const step = steps[i];
    if (step.isPivot) continue;

    const leftRect = geom.rects[step.indices[0]];
    const rightRect = geom.rects[step.indices[1]];
    const isActive = activeStep && activeStep.index === step.index && state.phase === 'playing';
    const colors = getStepColors(step.status, isActive);

    // Well-separated concentric arch heights so apex pills never touch or overlap (even for 3 pairs!)
    const depthFromCenter = pairCount - i; // 1 = innermost, pairCount = outermost
    const apexLift = pairCount >= 3 ? 20 + (depthFromCenter - 1) * 26 : 24 + (depthFromCenter - 1) * 30;
    const startX = leftRect.cx;
    const endX = rightRect.cx;
    const baseY = leftRect.y - 4;
    const apexY = baseY - apexLift;
    const ctrlY = baseY - apexLift * 2;
    const midX = (startX + endX) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(startX, baseY);
    ctx.quadraticCurveTo(midX, ctrlY, endX, baseY);

    if (step.status === 'empty') {
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = isActive ? 2.6 : 1.6;
      ctx.strokeStyle = isActive ? 'rgba(255, 226, 138, 0.72)' : 'rgba(130, 175, 196, 0.26)';
      ctx.stroke();
    } else {
      ctx.lineWidth = step.status === 'wrong' ? 3.8 : 3.2;
      ctx.strokeStyle = colors.arc;
      ctx.shadowColor = colors.arc;
      ctx.shadowBlur = 12;
      ctx.stroke();

      // Twin luminous nodes anchored on top of both mirrored tiles
      ctx.shadowBlur = 8;
      ctx.fillStyle = colors.arc;
      for (const nx of [startX, endX]) {
        ctx.beginPath();
        ctx.arc(nx, baseY, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crest pill at the arc apex naming the pair status (crisp proof of dual-slot mirroring!)
      let pillText = '';
      if (step.status === 'wrong') {
        pillText = `✕ ${step.letter} ⇄ ${step.letter} SCORCHED`;
      } else if (step.status === 'hint') {
        pillText = `◈ HINT ${step.letter} ⇄ ${step.letter}`;
      } else if (step.status === 'correct') {
        pillText = `✓ ${step.letter} ⇄ ${step.letter}`;
      } else if (step.status === 'placed') {
        pillText = i === 0 ? `${step.letter} ⇄ ${step.letter}  (1 PICK = BOTH SLOTS)` : `${step.letter} ⇄ ${step.letter}`;
      }

      if (pillText) {
        ctx.shadowBlur = 0;
        ctx.font = `800 12px ${FONTS.sans}`;
        const pw = ctx.measureText(pillText).width + 18;
        const ph = 21;
        drawRoundedRect(ctx, midX - pw / 2, apexY - ph / 2, pw, ph, 10);
        ctx.fillStyle = step.status === 'wrong'
          ? '#4b111b'
          : step.status === 'correct'
            ? '#0c3528'
            : step.status === 'hint'
              ? '#0b3444'
              : '#2b210d';
        ctx.fill();
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = colors.border;
        ctx.stroke();

        ctx.fillStyle = colors.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pillText, midX, apexY + 0.5);
      }
    }
    ctx.restore();
  }
}

function drawSlotTile(ctx, rect, slot, isActive, elapsed) {
  const colors = getStepColors(slot.status, isActive);
  const pulse = isActive ? 0.5 + 0.5 * Math.sin(elapsed * 5.2) : 0;

  ctx.save();
  // Drop shadow & aura
  if (slot.status !== 'empty' || isActive) {
    ctx.shadowColor = colors.glow;
    ctx.shadowBlur = slot.status === 'wrong' ? 24 : isActive ? 16 + pulse * 10 : 18;
  } else {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 12;
  }

  // Tile body
  drawRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  const bodyGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  bodyGrad.addColorStop(0, colors.fillTop);
  bodyGrad.addColorStop(1, colors.fillBottom);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.lineWidth = slot.status !== 'empty' || isActive ? 3 : 1.8;
  ctx.strokeStyle = colors.border;
  ctx.stroke();

  // Inner carved metallic bevel hairline
  drawRoundedRect(ctx, rect.x + 6, rect.y + 6, rect.w - 12, rect.h - 12, 9);
  ctx.lineWidth = 1;
  ctx.strokeStyle = slot.isPivot
    ? 'rgba(255, 226, 138, 0.36)'
    : 'rgba(255, 255, 255, 0.14)';
  ctx.stroke();

  // Top subtle glass sheen
  ctx.save();
  drawRoundedRect(ctx, rect.x + 4, rect.y + 4, rect.w - 8, rect.h * 0.36, 10);
  const sheenGrad = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h * 0.4);
  sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.13)');
  sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheenGrad;
  ctx.fill();
  ctx.restore();

  // Center Pivot diamond accents (top & bottom brass notch)
  if (slot.isPivot) {
    ctx.fillStyle = PALETTE.goldBright;
    for (const dy of [rect.y + 1, rect.y + rect.h - 1]) {
      ctx.beginPath();
      ctx.moveTo(rect.cx, dy - 6);
      ctx.lineTo(rect.cx + 6, dy);
      ctx.lineTo(rect.cx, dy + 6);
      ctx.lineTo(rect.cx - 6, dy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Jagged scorched crack pattern on wrong slots
  if (slot.status === 'wrong') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 164, 92, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rect.x + 12, rect.y + 18);
    ctx.lineTo(rect.cx - 10, rect.cy - 14);
    ctx.lineTo(rect.cx + 6, rect.cy - 2);
    ctx.lineTo(rect.x + rect.w - 12, rect.y + rect.h - 24);
    ctx.moveTo(rect.cx - 10, rect.cy - 14);
    ctx.lineTo(rect.x + 22, rect.y + rect.h - 14);
    ctx.stroke();
    ctx.restore();
  }

  // Monumental high-contrast serif letter
  const letterSize = rect.w >= 120 ? 72 : rect.w >= 108 ? 66 : 56;
  ctx.font = `700 ${letterSize}px ${FONTS.serif}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (slot.letter) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillText(slot.letter, rect.cx + 1.5, rect.cy - 1 + 2.5);
    ctx.fillStyle = colors.text;
    ctx.fillText(slot.letter, rect.cx, rect.cy - 2);
  } else {
    ctx.font = `700 ${Math.round(letterSize * 0.62)}px ${FONTS.serif}`;
    ctx.fillStyle = isActive ? PALETTE.goldBright : 'rgba(130, 178, 198, 0.35)';
    ctx.fillText(isActive ? '?' : '·', rect.cx, rect.cy - 2);
  }

  // Bottom mini role label inside tile (PAIR 1, PAIR 2, PIVOT)
  ctx.font = `700 11px ${FONTS.sans}`;
  ctx.fillStyle = slot.status === 'wrong'
    ? PALETTE.crimsonBright
    : slot.status === 'correct'
      ? PALETTE.emeraldBright
      : slot.status === 'hint'
        ? PALETTE.cyanBright
        : slot.isPivot
          ? PALETTE.goldBright
          : 'rgba(176, 206, 222, 0.72)';
  const roleLabel = slot.isPivot ? 'PIVOT' : `PAIR ${slot.stepIndex + 1}`;
  ctx.fillText(roleLabel, rect.cx, rect.y + rect.h - 14);

  // Corner status pip for instant visual scan
  if (slot.status === 'correct' || slot.status === 'wrong' || slot.status === 'hint') {
    const pip = slot.status === 'correct' ? '✓' : slot.status === 'wrong' ? '✕' : '◈';
    ctx.font = `800 15px ${FONTS.sans}`;
    ctx.fillStyle = colors.border;
    ctx.fillText(pip, rect.x + rect.w - 16, rect.y + 18);
  }

  ctx.restore();
}

function drawFloorReflections(ctx, slots, geom) {
  const reflectTop = geom.topY + geom.tileH + 8;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, reflectTop, CANVAS.width, 64);
  ctx.clip();

  for (let i = 0; i < slots.length; i += 1) {
    const rect = geom.rects[i];
    const slot = slots[i];
    const colors = getStepColors(slot.status, false);

    ctx.save();
    ctx.translate(rect.cx, reflectTop + 26);
    ctx.scale(1, -0.44);
    ctx.globalAlpha = slot.letter ? 0.25 : 0.10;

    drawRoundedRect(ctx, -rect.w / 2, -rect.h / 2, rect.w, rect.h, 14);
    ctx.fillStyle = colors.fillTop;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = colors.border;
    ctx.stroke();

    if (slot.letter) {
      const letterSize = rect.w >= 120 ? 68 : rect.w >= 108 ? 62 : 52;
      ctx.font = `700 ${letterSize}px ${FONTS.serif}`;
      ctx.fillStyle = colors.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(slot.letter, 0, 0);
    }
    ctx.restore();
  }

  // Smooth fade-out into obsidian stone floor
  const fade = ctx.createLinearGradient(0, reflectTop, 0, reflectTop + 62);
  fade.addColorStop(0, 'rgba(8, 27, 40, 0.10)');
  fade.addColorStop(1, 'rgba(5, 16, 24, 0.96)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, reflectTop, CANVAS.width, 64);
  ctx.restore();
}

function drawFeedbackStrip(ctx, state) {
  const { width } = CANVAS;
  const y = 442;
  const h = 42;
  const w = 980;
  const x = (width - w) / 2;
  const tone = state.banner.tone;

  let bg = 'rgba(13, 35, 49, 0.92)';
  let border = 'rgba(234, 185, 85, 0.55)';
  let textColor = PALETTE.goldBright;

  if (tone === 'wrong') {
    bg = 'rgba(72, 16, 26, 0.94)';
    border = PALETTE.crimsonBright;
    textColor = '#ffd7db';
  } else if (tone === 'correct') {
    bg = 'rgba(11, 56, 42, 0.94)';
    border = PALETTE.emeraldBright;
    textColor = '#dcfff0';
  } else if (tone === 'hint') {
    bg = 'rgba(10, 48, 64, 0.94)';
    border = PALETTE.cyanBright;
    textColor = '#d8fbff';
  }

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = border;
  ctx.stroke();

  ctx.font = `800 18px ${FONTS.sans}`;
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.banner.headline, width / 2, y + h / 2 + 0.5);
  ctx.restore();
}

/** Compute clickable regions for rack tiles, editable mirror slots, and action buttons. */
export function getInteractiveRegions(state) {
  const regions = [];

  if (state.phase === 'playing') {
    const geom = computeSlotGeometry(state.board.length);
    const slots = buildDisplayedSlots(state.board);
    for (let i = 0; i < slots.length; i += 1) {
      if (slots[i].status === 'placed' || slots[i].status === 'wrong') {
        regions.push({
          id: `slot-${i}`,
          kind: 'slot',
          stepIndex: slots[i].stepIndex,
          x: geom.rects[i].x,
          y: geom.rects[i].y,
          w: geom.rects[i].w,
          h: geom.rects[i].h,
        });
      }
    }

    const tileW = 78;
    const tileH = 84;
    const tileGap = 14;
    const rackW = state.rack.length * tileW + (state.rack.length - 1) * tileGap;
    const btnGroupW = 122 + 12 + 148 + 12 + 150;
    const combinedW = rackW + 34 + btnGroupW;
    const startX = (CANVAS.width - combinedW) / 2;
    const rackY = LAYOUT.rackY;

    for (let i = 0; i < state.rack.length; i += 1) {
      const t = state.rack[i];
      regions.push({
        id: t.id,
        kind: 'rack_tile',
        tileId: t.id,
        x: startX + i * (tileW + tileGap),
        y: rackY,
        w: tileW,
        h: tileH,
      });
    }

    const btnX = startX + rackW + 34;
    const btnY = rackY + 14;
    const btnH = 56;
    regions.push({ id: 'btn-undo', kind: 'action', action: 'undo', x: btnX, y: btnY, w: 122, h: btnH });
    regions.push({ id: 'btn-hint', kind: 'action', action: 'hint', x: btnX + 134, y: btnY, w: 148, h: btnH });
    regions.push({ id: 'btn-check', kind: 'action', action: 'check', x: btnX + 294, y: btnY, w: 150, h: btnH });
  } else if (state.phase === 'round_complete') {
    regions.push({
      id: 'btn-next',
      kind: 'action',
      action: 'next',
      x: CANVAS.width / 2 + 230,
      y: 514,
      w: 248,
      h: 64,
    });
  } else if (state.phase === 'victory' || state.phase === 'game_over') {
    regions.push({
      id: 'btn-restart',
      kind: 'action',
      action: 'restart',
      x: CANVAS.width / 2 - 140,
      y: 552,
      w: 280,
      h: 58,
    });
  }

  return regions;
}

function drawRackAndControls(ctx, state, regions) {
  const tileRegions = regions.filter((r) => r.kind === 'rack_tile');
  const boardReady = isBoardFilled(state.board) && !hasUneditedScorch(state.board);

  // Subtle tray backdrop behind rack + buttons
  if (tileRegions.length > 0) {
    const first = tileRegions[0];
    const checkBtn = regions.find((r) => r.id === 'btn-check');
    const trayX = first.x - 20;
    const trayW = (checkBtn ? checkBtn.x + checkBtn.w : first.x + first.w) - trayX + 20;
    ctx.save();
    drawRoundedRect(ctx, trayX, LAYOUT.rackY - 12, trayW, 108, 16);
    ctx.fillStyle = 'rgba(6, 20, 30, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(234, 185, 85, 0.28)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }

  // Draw each tactile rack tile
  for (let i = 0; i < tileRegions.length; i += 1) {
    const r = tileRegions[i];
    const tile = state.rack[i];
    const isUsed = tile.usedByStep !== null;
    const isUsedScorched = isUsed && tile.scorched;
    const isHover = !isUsed && state.hoverId === r.id;

    ctx.save();
    drawRoundedRect(ctx, r.x, r.y, r.w, r.h, 12);

    if (isUsedScorched) {
      ctx.fillStyle = 'rgba(68, 16, 26, 0.78)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = PALETTE.crimsonBright;
      ctx.stroke();
    } else if (isUsed) {
      ctx.fillStyle = tile.hinted ? 'rgba(13, 52, 68, 0.62)' : 'rgba(13, 30, 42, 0.58)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = tile.hinted ? PALETTE.cyanBright : 'rgba(116, 154, 174, 0.28)';
      ctx.stroke();
    } else if (tile.scorched) {
      ctx.fillStyle = '#36131a';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = PALETTE.crimsonBright;
      ctx.stroke();
    } else {
      const grad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      grad.addColorStop(0, isHover ? '#245570' : '#183d54');
      grad.addColorStop(1, isHover ? '#16374b' : '#0f2737');
      ctx.fillStyle = grad;
      ctx.shadowColor = isHover ? 'rgba(255, 226, 138, 0.35)' : 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = isHover ? 14 : 8;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = isHover ? 2.4 : 1.8;
      ctx.strokeStyle = isHover ? PALETTE.goldBright : 'rgba(234, 185, 85, 0.65)';
      ctx.stroke();
    }

    // Tile letter
    ctx.font = `700 42px ${FONTS.serif}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isUsedScorched
      ? '#ff9fa7'
      : isUsed
        ? (tile.hinted ? 'rgba(124, 240, 255, 0.72)' : 'rgba(180, 206, 220, 0.38)')
        : tile.scorched
          ? '#ffb3ba'
          : PALETTE.ivory;
    ctx.fillText(tile.letter, r.x + r.w / 2, r.y + r.h / 2 - 4);

    // Mini status caption on bottom of rack tile
    ctx.font = `700 10px ${FONTS.sans}`;
    if (isUsedScorched) {
      ctx.fillStyle = PALETTE.crimsonBright;
      ctx.fillText('✕ SCORCH', r.x + r.w / 2, r.y + r.h - 11);
    } else if (isUsed) {
      ctx.fillStyle = tile.hinted ? PALETTE.cyanBright : PALETTE.goldMain;
      ctx.fillText(tile.hinted ? '◈ HINT' : 'PLACED', r.x + r.w / 2, r.y + r.h - 11);
    } else if (tile.scorched) {
      ctx.fillStyle = PALETTE.crimsonBright;
      ctx.fillText('✕ TRIED', r.x + r.w / 2, r.y + r.h - 11);
    } else {
      ctx.fillStyle = 'rgba(234, 185, 85, 0.78)';
      ctx.fillText('PICK', r.x + r.w / 2, r.y + r.h - 11);
    }
    ctx.restore();
  }

  // Action Buttons: UNDO, HINT (-15), CHECK
  const undoBtn = regions.find((r) => r.id === 'btn-undo');
  const hintBtn = regions.find((r) => r.id === 'btn-hint');
  const checkBtn = regions.find((r) => r.id === 'btn-check');
  const hasScorch = hasUneditedScorch(state.board);

  if (undoBtn) {
    drawActionButton(ctx, undoBtn, '⌫ UNDO', 'BACKSPACE', '#133144', '#6ea2ba', PALETTE.ivory, state.hoverId === undoBtn.id);
  }
  if (hintBtn) {
    drawActionButton(ctx, hintBtn, `◈ HINT −${SCORING.hintPenalty}`, 'PRESS H', '#0f394a', PALETTE.cyanBright, PALETTE.cyanBright, state.hoverId === hintBtn.id);
  }
  if (checkBtn) {
    drawActionButton(
      ctx,
      checkBtn,
      '↵ CHECK',
      boardReady ? 'READY [ENTER]' : hasScorch ? 'FIX RED PAIR' : 'FILL ALL',
      boardReady ? '#145a41' : hasScorch ? '#42161e' : '#163040',
      boardReady ? PALETTE.emeraldBright : hasScorch ? PALETTE.crimsonBright : 'rgba(234, 185, 85, 0.45)',
      boardReady ? '#edfff6' : hasScorch ? '#ffd4d8' : PALETTE.ivoryMuted,
      state.hoverId === checkBtn.id,
      boardReady,
    );
  }
}

function drawActionButton(ctx, rect, title, subtitle, bg, border, textColor, isHover, highlight = false, subColor = 'rgba(220, 236, 245, 0.80)') {
  ctx.save();
  drawRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 11);
  ctx.fillStyle = bg;
  if (highlight || isHover) {
    ctx.shadowColor = border;
    ctx.shadowBlur = highlight ? 16 : 10;
  }
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = highlight || isHover ? 2.4 : 1.5;
  ctx.strokeStyle = border;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 17px ${FONTS.sans}`;
  ctx.fillStyle = textColor;
  ctx.fillText(title, rect.x + rect.w / 2, rect.y + 21);

  ctx.font = `800 10.5px ${FONTS.sans}`;
  ctx.fillStyle = subColor;
  ctx.fillText(subtitle, rect.x + rect.w / 2, rect.y + 42);
  ctx.restore();
}

function drawRoundCompletePanel(ctx, state, regions) {
  const b = state.lastRoundBreakdown;
  if (!b) return;
  const panelX = 112;
  const panelY = 472;
  const panelW = CANVAS.width - 224;
  const panelH = 140;

  ctx.save();
  drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 16);
  const grad = ctx.createLinearGradient(panelX, panelY, panelX + panelW, panelY);
  grad.addColorStop(0, 'rgba(10, 48, 38, 0.96)');
  grad.addColorStop(0.55, 'rgba(16, 66, 52, 0.96)');
  grad.addColorStop(1, 'rgba(11, 41, 46, 0.96)');
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(40, 212, 140, 0.35)';
  ctx.shadowBlur = 24;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = PALETTE.emeraldBright;
  ctx.stroke();

  // Left: Giant PALINDROME! badge + word proof
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `800 42px ${FONTS.serif}`;
  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText('PALINDROME!', panelX + 34, panelY + 48);

  ctx.font = `700 18px ${FONTS.sans}`;
  ctx.fillStyle = '#d6fff0';
  ctx.fillText(
    `${b.word}  ⇄  ${b.word}   ·   ROUND ${state.roundIndex + 1} OF ${state.rounds.length} CLEARED`,
    panelX + 36,
    panelY + 86,
  );

  // Breakdown pills
  const pills = [
    `BASE +${b.base}`,
    `TIME +${b.timeBonus}`,
    `STREAK ×${b.streak} (+${b.streakBonus})`,
    `TOTAL +${b.total} PTS`,
  ];
  let px = panelX + 36;
  const py = panelY + 106;
  ctx.font = `800 13px ${FONTS.sans}`;
  for (let i = 0; i < pills.length; i += 1) {
    const label = pills[i];
    const pw = ctx.measureText(label).width + 20;
    drawRoundedRect(ctx, px, py, pw, 24, 6);
    ctx.fillStyle = i === pills.length - 1 ? PALETTE.goldMain : 'rgba(6, 28, 24, 0.85)';
    ctx.fill();
    ctx.strokeStyle = i === pills.length - 1 ? PALETTE.goldBright : 'rgba(88, 247, 182, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = i === pills.length - 1 ? '#091a20' : '#e0fff3';
    ctx.textAlign = 'center';
    ctx.fillText(label, px + pw / 2, py + 12.5);
    px += pw + 10;
  }
  ctx.restore();

  // Right: Prominent NEXT ROUND button
  const nextBtn = regions.find((r) => r.id === 'btn-next');
  if (nextBtn) {
    const isFinal = state.roundIndex + 1 >= state.rounds.length;
    drawActionButton(
      ctx,
      nextBtn,
      isFinal ? 'FINAL SUMMARY →' : 'NEXT ROUND →',
      'PRESS ENTER',
      '#eab955',
      '#fff2be',
      '#091a22',
      state.hoverId === nextBtn.id,
      true,
      '#1e3945',
    );
  }
}

function drawHowToPlayStrip(ctx) {
  const y = LAYOUT.howToY;
  const h = 72;
  const margin = 32;
  const gap = 16;
  const colW = (CANVAS.width - margin * 2 - gap * 2) / 3;

  const cards = [
    {
      step: '1 · MIRROR TWIST',
      line1: 'Click or type A–Z from the rack.',
      line2: 'Each pick fills BOTH twin slots across the gold axis.',
    },
    {
      step: '2 · PIVOT & FEEDBACK',
      line1: 'Odd center slot is a free single Pivot.',
      line2: 'Enter checks: Green locks · Red scorches (−1 ♥).',
    },
    {
      step: '3 · CONTROLS & RUN',
      line1: 'A–Z Place · Backspace Undo · H Hint (−15)',
      line2: '5 rounds (3→5→5→7→7) · 75s/round · 3 ♥ · R Restart',
    },
  ];

  for (let i = 0; i < cards.length; i += 1) {
    const x = margin + i * (colW + gap);
    const c = cards[i];

    ctx.save();
    drawRoundedRect(ctx, x, y, colW, h, 10);
    ctx.fillStyle = 'rgba(7, 22, 33, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(234, 185, 85, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `800 12.5px ${FONTS.sans}`;
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText(c.step, x + 14, y + 17);

    ctx.font = `700 14.5px ${FONTS.sans}`;
    ctx.fillStyle = PALETTE.ivory;
    ctx.fillText(c.line1, x + 14, y + 38);

    ctx.font = `600 13px ${FONTS.sans}`;
    ctx.fillStyle = PALETTE.ivoryMuted;
    ctx.fillText(c.line2, x + 14, y + 57);
    ctx.restore();
  }
}

function drawEndSummaryOverlay(ctx, state, regions) {
  const isVictory = state.phase === 'victory';
  ctx.save();
  ctx.fillStyle = 'rgba(3, 10, 16, 0.78)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

  const w = 780;
  const h = 474;
  const x = (CANVAS.width - w) / 2;
  const y = 136;

  drawRoundedRect(ctx, x, y, w, h, 18);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, isVictory ? '#0d312d' : '#2e1119');
  grad.addColorStop(1, '#071722');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = isVictory ? PALETTE.goldBright : PALETTE.crimsonBright;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 44px ${FONTS.serif}`;
  ctx.fillStyle = isVictory ? PALETTE.goldBright : PALETTE.crimsonBright;
  ctx.fillText(isVictory ? 'MIRROR HALL MASTERED' : 'MIRROR SHATTERED', CANVAS.width / 2, y + 58);

  ctx.font = `600 20px ${FONTS.sans}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(
    isVictory
      ? `All 5 Palindromes Reflected · Final Score ${state.score} · Best Streak ×${state.bestStreak}${state.totalHintsUsed > 0 ? ` · ${state.totalHintsUsed} MIRROR HINT` : ''}`
      : `The Palindrome Was ${state.puzzle.word} · Final Score ${state.score}`,
    CANVAS.width / 2,
    y + 104,
  );

  // List solved palindromes cleanly
  const listY = y + 148;
  for (let i = 0; i < state.rounds.length; i += 1) {
    const solved = state.solvedHistory[i];
    const rowY = listY + i * 48;
    drawRoundedRect(ctx, x + 48, rowY, w - 96, 38, 8);
    ctx.fillStyle = solved ? 'rgba(18, 62, 50, 0.78)' : 'rgba(20, 34, 46, 0.65)';
    ctx.fill();
    ctx.strokeStyle = solved ? 'rgba(88, 247, 182, 0.45)' : 'rgba(125, 165, 184, 0.25)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `800 18px ${FONTS.serif}`;
    ctx.fillStyle = solved ? PALETTE.goldBright : PALETTE.tealMuted;
    ctx.fillText(solved ? solved.word : `ROUND ${i + 1} (${state.rounds[i].word})`, x + 68, rowY + 19.5);

    // The summary sits above the board, so a spent Mirror Hint would be hidden by the panel.
    // Keep the trace on screen: a row that used a hint carries a prism-cyan chip, so the
    // hint the player actually paid for still reads in the final screenshot.
    if (solved && solved.hintsUsed > 0) {
      const chipText = `◈ HINT −${SCORING.hintPenalty}`;
      ctx.font = `800 13px ${FONTS.sans}`;
      const chipW = ctx.measureText(chipText).width + 24;
      const chipX = x + w - 68 - 96 - chipW;
      drawRoundedRect(ctx, chipX, rowY + 8.5, chipW, 21, 6);
      ctx.fillStyle = '#0b3444';
      ctx.fill();
      ctx.strokeStyle = PALETTE.cyanBright;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.cyanBright;
      ctx.fillText(chipText, chipX + chipW / 2, rowY + 19.5);
      ctx.textAlign = 'left';
    }

    ctx.textAlign = 'right';
    ctx.font = `700 15px ${FONTS.sans}`;
    ctx.fillStyle = solved ? PALETTE.emeraldBright : PALETTE.crimsonBright;
    ctx.fillText(solved ? `+${solved.points} PTS` : 'UNSOLVED', x + w - 68, rowY + 19.5);
  }
  ctx.restore();

  const restartBtn = regions.find((r) => r.id === 'btn-restart');
  if (restartBtn) {
    drawActionButton(
      ctx,
      restartBtn,
      'PLAY NEW RUN',
      'PRESS R OR ENTER',
      '#eab955',
      '#fff2be',
      '#091a22',
      state.hoverId === restartBtn.id,
      true,
      '#1e3945',
    );
  }
}

function drawParticles(ctx, state) {
  for (let i = 0; i < state.particles.length; i += 1) {
    const p = state.particles[i];
    const ratio = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = ratio;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = p.kind === 'scorch' ? 12 : 8;
    if (p.kind === 'scorch') {
      // Glowing ember streak
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillRect(-p.size * 1.6, -p.size * 0.45, p.size * 3.2, p.size * 0.9);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * ratio + 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Render one complete frame of MIRRORWORD onto `ctx`. */
export function renderMirrorword(ctx, state) {
  const geom = computeSlotGeometry(state.board.length);
  const slots = buildDisplayedSlots(state.board);
  const activeStep = getNextEditableStep(state.board);
  const regions = getInteractiveRegions(state);

  ctx.save();
  // Micro camera shake on scorch impact
  if (state.shakeTimer > 0) {
    const mag = state.shakeTimer * 18;
    const dx = Math.sin(state.elapsed * 75) * mag;
    const dy = Math.cos(state.elapsed * 63) * mag * 0.5;
    ctx.translate(dx, dy);
  }

  drawMirrorHallBackground(ctx, state);
  drawHeaderAndHeroRule(ctx, state);
  drawCluePlaque(ctx, state);
  drawGoldenMirrorAxis(ctx, geom);
  drawSymmetryArcs(ctx, state, geom, activeStep);

  for (let i = 0; i < slots.length; i += 1) {
    const slot = slots[i];
    const isActive = state.phase === 'playing' && activeStep && activeStep.index === slot.stepIndex;
    drawSlotTile(ctx, geom.rects[i], slot, isActive, state.elapsed);
  }

  drawFloorReflections(ctx, slots, geom);

  if (state.phase === 'round_complete') {
    drawRoundCompletePanel(ctx, state, regions);
  } else {
    drawFeedbackStrip(ctx, state);
    if (state.phase === 'playing') {
      drawRackAndControls(ctx, state, regions);
    }
  }

  drawHowToPlayStrip(ctx);
  drawParticles(ctx, state);

  if (state.phase === 'victory' || state.phase === 'game_over') {
    drawEndSummaryOverlay(ctx, state, regions);
  }

  ctx.restore();
  return regions;
}
