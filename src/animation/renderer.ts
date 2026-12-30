import { FILM_TITLE_EN, FILM_TITLE_TL } from './scenes';
import { computeCameraCrop, wrapSubtitleLines } from './timeline';
import { AnimationScene, AtmosphereKind, FilmSettings, FrameState } from './types';

export const RENDER_WIDTH = 1280;
export const RENDER_HEIGHT = 720;

interface SeededParticle {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  phase: number;
  alpha: number;
  hueOffset: number;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildParticles(seed: number, count: number): SeededParticle[] {
  const rand = makeRng(seed);
  const out: SeededParticle[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      x: rand(),
      y: rand(),
      size: 0.6 + rand() * 1.4,
      speedX: (rand() - 0.5) * 0.04,
      speedY: 0.015 + rand() * 0.04,
      phase: rand() * Math.PI * 2,
      alpha: 0.35 + rand() * 0.65,
      hueOffset: (rand() - 0.5) * 24,
    });
  }
  return out;
}

const FIREFLIES = buildParticles(4219, 44);
const PETALS = buildParticles(8801, 28);
const DUST_MOTES = buildParticles(1337, 36);
const BOKEH = buildParticles(7742, 20);

function drawSceneImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  scene: AnimationScene,
  progress: number,
  alpha: number,
  width: number,
  height: number
): void {
  if (alpha <= 0.001) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  if (img && img.complete && img.naturalWidth > 0) {
    const crop = computeCameraCrop(
      img.naturalWidth,
      img.naturalHeight,
      width,
      height,
      scene.camera,
      progress
    );
    ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, width, height);
  } else {
    // Graceful painted fallback while frame loads
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#121822');
    grad.addColorStop(0.55, '#1d2734');
    grad.addColorStop(1, '#261e14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(242, 183, 5, 0.72)';
    ctx.font = '500 22px "Fraunces", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(scene.titleTl, width / 2, height / 2 - 6);
    ctx.fillStyle = 'rgba(245, 245, 244, 0.5)';
    ctx.font = '400 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(scene.titleEn, width / 2, height / 2 + 22);
  }

  // Soft warm atmospheric color grading wash
  ctx.fillStyle = scene.warmTint;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}

function drawSunRays(
  ctx: CanvasRenderingContext2D,
  t: number,
  width: number,
  height: number,
  strength: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const origins = [
    { x: width * 0.22, angle: 0.42, w: 190 },
    { x: width * 0.36, angle: 0.52, w: 140 },
    { x: width * 0.14, angle: 0.34, w: 160 },
  ];
  for (let i = 0; i < origins.length; i++) {
    const ray = origins[i];
    const pulse = 0.055 + 0.03 * Math.sin(t * 0.65 + i * 1.9);
    ctx.save();
    ctx.translate(ray.x, -40);
    ctx.rotate(ray.angle + Math.sin(t * 0.22 + i) * 0.04);
    const grad = ctx.createLinearGradient(0, 0, 0, height * 1.15);
    grad.addColorStop(0, `rgba(255, 224, 150, ${pulse * strength * 1.4})`);
    grad.addColorStop(0.55, `rgba(255, 204, 112, ${pulse * strength * 0.55})`);
    grad.addColorStop(1, 'rgba(255, 204, 112, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-ray.w / 2, 0, ray.w, height * 1.2);
    ctx.restore();
  }
  ctx.restore();
}

function drawMist(
  ctx: CanvasRenderingContext2D,
  t: number,
  width: number,
  height: number,
  strength: number
): void {
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const cx = ((t * (14 + i * 5) + i * 420) % (width + 520)) - 260;
    const cy = height * (0.62 + i * 0.09);
    const radX = 340 + i * 60;
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, radX);
    grad.addColorStop(0, `rgba(248, 250, 238, ${0.1 * strength})`);
    grad.addColorStop(1, 'rgba(248, 250, 238, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, radX, 72 + i * 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFireflies(
  ctx: CanvasRenderingContext2D,
  t: number,
  width: number,
  height: number,
  strength: number,
  count: number,
  risingBias: boolean
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const total = Math.min(FIREFLIES.length, count);
  for (let i = 0; i < total; i++) {
    const p = FIREFLIES[i];
    const driftY = risingBias
      ? (p.y - t * (0.025 + p.speedY * 0.55) + 10) % 1
      : (p.y + Math.sin(t * 0.48 + p.phase) * 0.04 + 1) % 1;
    const driftX = (p.x + Math.sin(t * 0.6 + p.phase * 1.4) * 0.035 + t * p.speedX * 0.25 + 10) % 1;
    const x = driftX * width;
    const y = driftY * height;
    const twinkle = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * (2.1 + p.size) + p.phase * 3));
    const r = (12 + p.size * 14) * (0.75 + twinkle * 0.45);
    const coreA = p.alpha * twinkle * strength;

    const glow = ctx.createRadialGradient(x, y, 0.5, x, y, r);
    glow.addColorStop(0, `rgba(255, 246, 190, ${0.95 * coreA})`);
    glow.addColorStop(0.28, `rgba(245, 194, 48, ${0.52 * coreA})`);
    glow.addColorStop(1, 'rgba(242, 165, 5, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(255, 252, 224, ${Math.min(1, coreA * 1.2)})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + p.size * 1.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSampaguitaPetals(
  ctx: CanvasRenderingContext2D,
  t: number,
  width: number,
  height: number,
  strength: number
): void {
  ctx.save();
  for (let i = 0; i < PETALS.length; i++) {
    const p = PETALS[i];
    const x = ((p.x * width + t * (28 + p.size * 14) + Math.sin(t * 1.2 + p.phase) * 32) % (width + 80)) - 40;
    const y = ((p.y * height + t * (16 + p.size * 11)) % (height + 80)) - 40;
    const rot = t * (0.9 + p.size * 0.4) + p.phase;
    const scaleX = 0.55 + 0.45 * Math.cos(t * 1.8 + p.phase);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scaleX, 1);
    ctx.fillStyle = `rgba(255, 252, 240, ${p.alpha * 0.78 * strength})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.5 * p.size, 3 * p.size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawWaterShimmer(
  ctx: CanvasRenderingContext2D,
  t: number,
  width: number,
  height: number,
  strength: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 16; i++) {
    const y = height * (0.58 + (i / 16) * 0.36);
    const waveW = 48 + Math.sin(t * 1.5 + i * 1.3) * 28;
    const x = width * (0.5 + 0.14 * Math.sin(t * 0.7 + i * 2.1)) - waveW / 2;
    const alpha = (0.08 + 0.08 * Math.sin(t * 2.4 + i)) * strength;
    ctx.fillStyle = `rgba(195, 238, 255, ${alpha})`;
    ctx.fillRect(x, y, waveW, 2.2);
  }
  ctx.restore();
}

function drawLanternBokeh(
  ctx: CanvasRenderingContext2D,
  t: number,
  width: number,
  height: number,
  strength: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < BOKEH.length; i++) {
    const b = BOKEH[i];
    const x = ((b.x + Math.sin(t * 0.35 + b.phase) * 0.015) % 1) * width;
    const y = ((b.y * 0.65) + Math.cos(t * 0.4 + b.phase) * 0.01) * height;
    const pulse = 0.55 + 0.45 * Math.sin(t * 1.9 + b.phase * 2);
    const r = 18 + b.size * 26;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const color =
      b.hueOffset > 6
        ? `rgba(255, 198, 92, ${0.14 * pulse * strength})`
        : b.hueOffset < -6
          ? `rgba(255, 128, 102, ${0.11 * pulse * strength})`
          : `rgba(120, 230, 210, ${0.09 * pulse * strength})`;
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAtmosphere(
  ctx: CanvasRenderingContext2D,
  kind: AtmosphereKind,
  globalTime: number,
  width: number,
  height: number,
  intensity: number,
  alpha: number
): void {
  if (intensity <= 0.01 || alpha <= 0.01) return;
  const s = intensity * alpha;

  switch (kind) {
    case 'dawn':
      drawSunRays(ctx, globalTime, width, height, s);
      drawMist(ctx, globalTime, width, height, s);
      drawFireflies(ctx, globalTime, width, height, s * 0.38, 16, false);
      break;
    case 'petals':
      drawSunRays(ctx, globalTime * 0.85, width, height, s * 0.58);
      drawSampaguitaPetals(ctx, globalTime, width, height, s);
      drawDustMotes(ctx, globalTime, width, height, s * 0.5);
      break;
    case 'dusk':
      drawFireflies(ctx, globalTime, width, height, s * 1.1, 34, true);
      // Warm gentle pulse around center-left cupped hands
      {
        const pulse = 0.22 + 0.08 * Math.sin(globalTime * 2.6);
        const gx = width * 0.455;
        const gy = height * 0.485;
        const glow = ctx.createRadialGradient(gx, gy, 4, gx, gy, 145);
        glow.addColorStop(0, `rgba(255, 224, 118, ${pulse * s})`);
        glow.addColorStop(0.45, `rgba(242, 183, 5, ${pulse * 0.35 * s})`);
        glow.addColorStop(1, 'rgba(242, 183, 5, 0)');
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(gx, gy, 145, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    case 'river':
      drawWaterShimmer(ctx, globalTime, width, height, s);
      drawFireflies(ctx, globalTime, width, height, s * 1.05, 38, false);
      break;
    case 'fiesta':
      drawLanternBokeh(ctx, globalTime, width, height, s);
      drawFireflies(ctx, globalTime, width, height, s * 0.9, 32, true);
      break;
    case 'sunrise':
      drawSunRays(ctx, globalTime * 0.75, width, height, s * 0.8);
      drawFireflies(ctx, globalTime, width, height, s * 0.95, 42, true);
      break;
  }
}

function drawDustMotes(
  ctx: CanvasRenderingContext2D,
  t: number,
  width: number,
  height: number,
  strength: number
): void {
  ctx.save();
  for (let i = 0; i < DUST_MOTES.length; i++) {
    const m = DUST_MOTES[i];
    const x = ((m.x + Math.sin(t * 0.45 + m.phase) * 0.03) % 1) * width;
    const y = ((m.y - t * 0.012 + 5) % 1) * height;
    const a = m.alpha * (0.35 + 0.35 * Math.sin(t * 1.5 + m.phase)) * strength;
    ctx.fillStyle = `rgba(255, 240, 198, ${a})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.3 + m.size * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVignette(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const grad = ctx.createRadialGradient(
    width / 2,
    height / 2,
    height * 0.36,
    width / 2,
    height / 2,
    width * 0.66
  );
  grad.addColorStop(0, 'rgba(9, 10, 13, 0)');
  grad.addColorStop(1, 'rgba(9, 10, 13, 0.48)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

let grainCanvas: HTMLCanvasElement | null = null;
let grainPattern: CanvasPattern | null = null;
function getGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  if (grainPattern) return grainPattern;
  if (!grainCanvas) {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    const gctx = c.getContext('2d');
    if (!gctx) return null;
    const img = gctx.createImageData(c.width, c.height);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 16;
    }
    gctx.putImageData(img, 0, 0);
    grainCanvas = c;
  }
  grainPattern = ctx.createPattern(grainCanvas, 'repeat');
  return grainPattern;
}

function drawFilmGrain(
  ctx: CanvasRenderingContext2D,
  globalTime: number,
  width: number,
  height: number
): void {
  const pattern = getGrainPattern(ctx);
  if (!pattern) return;
  ctx.save();
  const offsetX = Math.floor((globalTime * 47) % 160);
  const offsetY = Math.floor((globalTime * 61) % 160);
  ctx.translate(-offsetX, -offsetY);
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width + 160, height + 160);
  ctx.restore();
}

function drawOpeningTitle(
  ctx: CanvasRenderingContext2D,
  alpha: number,
  width: number,
  height: number
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const scrim = ctx.createLinearGradient(0, height * 0.25, 0, height * 0.72);
  scrim.addColorStop(0, 'rgba(9, 10, 13, 0)');
  scrim.addColorStop(0.5, 'rgba(9, 10, 13, 0.42)');
  scrim.addColorStop(1, 'rgba(9, 10, 13, 0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, height * 0.22, width, height * 0.55);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(242, 183, 5, 0.94)';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('A Filipino Animated Short Film', width / 2, height * 0.415);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#FDFBF7';
  ctx.font = '600 66px "Fraunces", Georgia, serif';
  ctx.fillText(FILM_TITLE_TL, width / 2, height * 0.495);

  ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(245, 240, 228, 0.9)';
  ctx.font = 'italic 400 26px "Fraunces", Georgia, serif';
  ctx.fillText(FILM_TITLE_EN, width / 2, height * 0.568);

  ctx.restore();
}

function drawClosingCredits(
  ctx: CanvasRenderingContext2D,
  alpha: number,
  width: number,
  height: number
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const scrim = ctx.createLinearGradient(0, height * 0.26, 0, height * 0.72);
  scrim.addColorStop(0, 'rgba(9, 10, 13, 0)');
  scrim.addColorStop(0.5, 'rgba(9, 10, 13, 0.5)');
  scrim.addColorStop(1, 'rgba(9, 10, 13, 0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, height * 0.24, width, height * 0.5);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 18;

  ctx.fillStyle = '#F2B705';
  ctx.font = '600 48px "Fraunces", Georgia, serif';
  ctx.fillText('Wakas', width / 2, height * 0.455);

  ctx.fillStyle = '#FAF8F5';
  ctx.font = 'italic 400 22px "Fraunces", Georgia, serif';
  ctx.fillText('The End · Maraming Salamat', width / 2, height * 0.52);

  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(245, 245, 244, 0.75)';
  ctx.font = '400 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Inspired by Philippine folklore, barrio nights, and the light we share', width / 2, height * 0.575);

  ctx.restore();
}

function drawSubtitles(
  ctx: CanvasRenderingContext2D,
  frame: FrameState,
  settings: FilmSettings,
  width: number,
  height: number
): void {
  if (settings.subtitleMode === 'off') return;
  // Keep opening title beat clean and uncluttered
  if (frame.titleCardAlpha > 0.35) return;

  const tlLines =
    settings.subtitleMode === 'bilingual' || settings.subtitleMode === 'tl'
      ? wrapSubtitleLines(frame.scene.subtitleTl, 66)
      : [];
  const enLines =
    settings.subtitleMode === 'bilingual' || settings.subtitleMode === 'en'
      ? wrapSubtitleLines(frame.scene.subtitleEn, 72)
      : [];

  if (tlLines.length === 0 && enLines.length === 0) return;

  // Fade subtitles gently in/out per scene so transitions stay graceful
  const fadeIn = Math.min(1, frame.localTimeSec / 0.55);
  const fadeOut = Math.min(1, (frame.scene.durationSec - frame.localTimeSec) / 0.55);
  const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
  if (alpha <= 0.02) return;

  const barLift = settings.aspectMode === '2.39:1' ? 92 : 34;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Measured contrast scrim behind subtitles
  const scrimTop = height - barLift - 138;
  const scrim = ctx.createLinearGradient(0, scrimTop, 0, height);
  scrim.addColorStop(0, 'rgba(9, 10, 13, 0)');
  scrim.addColorStop(0.55, 'rgba(9, 10, 13, 0.62)');
  scrim.addColorStop(1, 'rgba(9, 10, 13, 0.85)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, scrimTop, width, height - scrimTop);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 10;

  let cursorY = height - barLift - 10;

  if (enLines.length > 0) {
    ctx.font = '400 19px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = settings.subtitleMode === 'en' ? '#FAF8F5' : 'rgba(245, 240, 228, 0.86)';
    for (let i = enLines.length - 1; i >= 0; i--) {
      ctx.fillText(enLines[i], width / 2, cursorY);
      cursorY -= 25;
    }
    if (tlLines.length > 0) cursorY -= 4;
  }

  if (tlLines.length > 0) {
    ctx.font = '600 22px "Fraunces", Georgia, serif';
    ctx.fillStyle = '#FDFBF7';
    for (let i = tlLines.length - 1; i >= 0; i--) {
      ctx.fillText(tlLines[i], width / 2, cursorY);
      cursorY -= 29;
    }
  }

  ctx.restore();
}

function drawLetterbox(
  ctx: CanvasRenderingContext2D,
  settings: FilmSettings,
  width: number,
  height: number
): void {
  if (settings.aspectMode !== '2.39:1') return;
  const visibleH = width / 2.39;
  const barH = Math.max(0, Math.round((height - visibleH) / 2));
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(0, 0, width, barH);
  ctx.fillRect(0, height - barH, width, barH);
}

export function renderFilmFrame(
  ctx: CanvasRenderingContext2D,
  frame: FrameState,
  images: Map<string, HTMLImageElement>,
  settings: FilmSettings,
  width: number = RENDER_WIDTH,
  height: number = RENDER_HEIGHT
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#090A0D';
  ctx.fillRect(0, 0, width, height);

  const currentImg = images.get(frame.scene.id);
  drawSceneImage(ctx, currentImg, frame.scene, frame.localProgress, 1, width, height);
  drawAtmosphere(
    ctx,
    frame.scene.atmosphere,
    frame.globalTimeSec,
    width,
    height,
    settings.atmosphereIntensity,
    1 - frame.crossfadeAlpha * 0.65
  );

  if (frame.nextScene && frame.crossfadeAlpha > 0.001) {
    const nextImg = images.get(frame.nextScene.id);
    drawSceneImage(ctx, nextImg, frame.nextScene, 0, frame.crossfadeAlpha, width, height);
    drawAtmosphere(
      ctx,
      frame.nextScene.atmosphere,
      frame.globalTimeSec,
      width,
      height,
      settings.atmosphereIntensity,
      frame.crossfadeAlpha
    );
  }

  if (settings.vignette) {
    drawVignette(ctx, width, height);
  }

  if (settings.filmGrain) {
    drawFilmGrain(ctx, frame.globalTimeSec, width, height);
  }

  drawOpeningTitle(ctx, frame.titleCardAlpha, width, height);
  drawClosingCredits(ctx, frame.creditsCardAlpha, width, height);
  drawSubtitles(ctx, frame, settings, width, height);
  drawLetterbox(ctx, settings, width, height);

  const blackOverlay = Math.max(frame.fadeFromBlack, frame.fadeToBlack);
  if (blackOverlay > 0.001) {
    ctx.fillStyle = `rgba(9, 10, 13, ${blackOverlay})`;
    ctx.fillRect(0, 0, width, height);
  }
}
