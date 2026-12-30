import {
  drawKitchenTwistBg,
  drawMangoGroveBg,
  drawPunchlineBg,
  drawSariSariStoreBg,
} from './drawBackgrounds';
import {
  drawAlingNena,
  drawDiwataSpirit,
  drawGoldenSlippers,
  drawMangJose,
  drawOldBootsLaundry,
  drawSariBuddies,
} from './drawCharacters';
import { easeOutBack, interpolateCast } from './skitTimeline';
import { CartoonFrameState, CartoonSettings, CastNames } from './types';

export const CARTOON_WIDTH = 720;
export const CARTOON_HEIGHT = 1280;

function drawSparkleBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number
): void {
  if (progress <= 0 || progress >= 1) return;
  const alpha = 1 - progress;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const dist = 42 + progress * 155;
    const sx = x + Math.cos(a) * dist;
    const sy = y + Math.sin(a) * dist;
    ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(sx, sy, (1 - progress * 0.5) * 14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSpeedLines(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2 + t * 0.5;
    ctx.beginPath();
    ctx.moveTo(w / 2 + Math.cos(angle) * 210, h * 0.45 + Math.sin(angle) * 210);
    ctx.lineTo(w / 2 + Math.cos(angle) * 560, h * 0.45 + Math.sin(angle) * 560);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCaptions(
  ctx: CanvasRenderingContext2D,
  frame: CartoonFrameState,
  cast: CastNames,
  settings: CartoonSettings,
  w: number,
  h: number
): void {
  if (settings.captionLang === 'off' || !frame.activeLine || frame.lineWords.length === 0) return;

  const words = frame.lineWords;
  const activeIdx = frame.activeWordIndex;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Split long lines cleanly into max 2 rows
  const mid = words.length > 5 ? Math.ceil(words.length / 2) : words.length;
  const rows = [words.slice(0, mid)];
  if (mid < words.length) rows.push(words.slice(mid));

  const fontSize = words.length > 6 ? 42 : 48;
  ctx.font = `800 ${fontSize}px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif`;
  const baseY = h - (settings.captionLang === 'bilingual' ? 205 : 162);
  const lineGap = fontSize * 1.24;

  rows.forEach((rowWords, rIdx) => {
    const rowY = baseY + (rIdx - (rows.length - 1) / 2) * lineGap;
    const widths = rowWords.map((word) => ctx.measureText(word).width);
    const spaceW = ctx.measureText(' ').width + 14;
    const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, rowWords.length - 1);
    let cursorX = w / 2 - totalW / 2;

    const drawOrder: Array<{ word: string; cx: number; isCurrent: boolean }> = [];
    rowWords.forEach((word, wIdx) => {
      const globalIdx = rIdx === 0 ? wIdx : mid + wIdx;
      const isCurrent = globalIdx === activeIdx;
      const wordW = widths[wIdx];
      drawOrder.push({ word, cx: cursorX + wordW / 2, isCurrent });
      cursorX += wordW + spaceW;
    });

    // Draw inactive words first so active highlighted word pops cleanly above
    const ordered = [
      ...drawOrder.filter((item) => !item.isCurrent),
      ...drawOrder.filter((item) => item.isCurrent),
    ];

    ordered.forEach(({ word, cx, isCurrent }) => {
      ctx.save();
      ctx.translate(cx, rowY);
      if (isCurrent) {
        ctx.scale(1.07, 1.07);
      }

      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.lineWidth = 11;
      ctx.strokeStyle = '#110D0C';
      ctx.strokeText(word, 0, 0);
      ctx.fillStyle = isCurrent ? '#FFE600' : '#FFFFFF';
      ctx.fillText(word, 0, 0);
      ctx.restore();
    });
  });

  if (settings.captionLang === 'bilingual') {
    const enText = interpolateCast(frame.activeLine.textEn, cast);
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(17, 13, 12, 0.9)';
    ctx.strokeText(enText, w / 2, h - 102);
    ctx.fillStyle = '#F5F5F4';
    ctx.fillText(enText, w / 2, h - 102);
  }

  ctx.restore();
}

export function renderCartoonFrame(
  ctx: CanvasRenderingContext2D,
  frame: CartoonFrameState,
  cast: CastNames,
  settings: CartoonSettings,
  w: number = CARTOON_WIDTH,
  h: number = CARTOON_HEIGHT
): void {
  const { scene, localTimeSec, localProgress, globalTimeSec, isSpeaking, shakeIntensity, flashAlpha } = frame;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Camera shake on dramatic twist & upgrades
  if (shakeIntensity > 0.2) {
    const dx = (Math.random() - 0.5) * shakeIntensity * 2;
    const dy = (Math.random() - 0.5) * shakeIntensity * 2;
    ctx.translate(dx, dy);
  }

  switch (scene.id) {
    case 'store': {
      drawSariSariStoreBg(ctx, w, h, globalTimeSec);
      drawSariBuddies(ctx, globalTimeSec);
      const walkX = 285 + localProgress * 265;
      drawMangJose(ctx, {
        x: walkX,
        y: 830,
        scale: 1.05,
        t: globalTimeSec,
        walkPhase: globalTimeSec * 5.2,
        mood: 'sleepy',
        speaking: false,
      });
      break;
    }

    case 'grove_meet': {
      drawMangoGroveBg(ctx, w, h, globalTimeSec);
      drawGoldenSlippers(ctx, 488, 932, globalTimeSec);
      drawDiwataSpirit(ctx, 512, 420, globalTimeSec, 0.98, false);
      const enterX = Math.min(240, 60 + localProgress * 260);
      drawMangJose(ctx, {
        x: enterX,
        y: 855,
        scale: 0.96,
        t: globalTimeSec,
        walkPhase: localProgress < 0.7 ? globalTimeSec * 5.4 : 0,
        mood: localProgress < 0.65 ? 'sleepy' : 'amazed',
        speaking: false,
      });
      break;
    }

    case 'step_one': {
      drawMangoGroveBg(ctx, w, h, globalTimeSec);
      drawGoldenSlippers(ctx, 502, 938, globalTimeSec);
      drawDiwataSpirit(ctx, 526, 405, globalTimeSec, 0.92, false);
      const upgraded = localTimeSec >= 0.75;
      const popScale = upgraded ? 1.06 * easeOutBack(Math.min(1, (localTimeSec - 0.75) / 0.35)) : 0.98;
      drawMangJose(ctx, {
        x: 265,
        y: 835,
        scale: popScale,
        t: globalTimeSec,
        mood: upgraded ? 'laughing' : 'amazed',
        speaking: isSpeaking,
        hasShades: upgraded,
        hasGoldChain: upgraded,
      });
      if (upgraded) {
        drawSparkleBurst(ctx, 265, 725, (localTimeSec - 0.75) / 0.95);
      }
      break;
    }

    case 'step_two': {
      drawMangoGroveBg(ctx, w, h, globalTimeSec);
      drawGoldenSlippers(ctx, 510, 945, globalTimeSec);
      drawDiwataSpirit(ctx, 522, 398, globalTimeSec, 0.98, localTimeSec > 2.2);
      const upgraded2 = localTimeSec >= 0.75;
      const pop2 = upgraded2 ? 1.12 * easeOutBack(Math.min(1, (localTimeSec - 0.75) / 0.35)) : 1.04;
      drawMangJose(ctx, {
        x: 256,
        y: 828,
        scale: pop2,
        t: globalTimeSec,
        mood: 'laughing',
        speaking: isSpeaking,
        hasShades: true,
        hasGoldChain: true,
        hasHairUpgrade: upgraded2,
        hasBowTie: upgraded2,
      });
      if (upgraded2) {
        drawSparkleBurst(ctx, 256, 650, (localTimeSec - 0.75) / 0.95);
      }
      break;
    }

    case 'dive_in': {
      drawMangoGroveBg(ctx, w, h, globalTimeSec);
      drawSpeedLines(ctx, w, h, globalTimeSec);
      drawGoldenSlippers(ctx, 480, 938, globalTimeSec);
      const diveX = 240 + Math.min(1, localProgress * 1.15) * 195;
      const diveY = 780 + Math.sin(Math.min(1, localProgress * 1.2) * Math.PI) * -90 + localProgress * 85;
      drawMangJose(ctx, {
        x: diveX,
        y: diveY,
        scale: 1.04,
        t: globalTimeSec,
        mood: 'diving',
        hasShades: true,
        hasGoldChain: true,
        hasHairUpgrade: true,
        hasBowTie: true,
      });
      break;
    }

    case 'reality_twist': {
      // Dramatic whip-zoom settle
      const zoom = localTimeSec < 0.28 ? 1.12 - (localTimeSec / 0.28) * 0.12 : 1;
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-w / 2, -h / 2);
      drawKitchenTwistBg(ctx, w, h, globalTimeSec);
      drawOldBootsLaundry(ctx, 528, 916);
      drawMangJose(ctx, {
        x: 374,
        y: 868,
        scale: 0.94,
        t: globalTimeSec,
        mood: 'shocked',
        hasHairUpgrade: false,
      });
      drawAlingNena(ctx, 134, 760, globalTimeSec, isSpeaking);
      ctx.restore();
      break;
    }

    case 'punchline': {
      drawPunchlineBg(ctx, w, h, globalTimeSec);
      drawMangJose(ctx, {
        x: w / 2,
        y: 660,
        scale: 1.65 * easeOutBack(Math.min(1, localTimeSec / 0.35)),
        t: globalTimeSec,
        mood: 'shocked',
      });

      // Comic stamp badge
      ctx.save();
      ctx.translate(w / 2, 230);
      ctx.rotate(-0.08 + Math.sin(globalTimeSec * 8) * 0.03);
      ctx.fillStyle = '#FFE600';
      ctx.strokeStyle = '#1B1412';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.roundRect(-210, -68, 420, 136, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.font = '800 74px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('WAKAS!!', 0, 2);
      ctx.restore();
      break;
    }
  }

  // White impact flash
  if (flashAlpha > 0.01) {
    ctx.fillStyle = `rgba(255, 255, 240, ${flashAlpha})`;
    ctx.fillRect(0, 0, w, h);
  }

  // TikTok-style bold captions
  drawCaptions(ctx, frame, cast, settings, w, h);

  ctx.restore();
}
