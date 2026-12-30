import { CROSSFADE_DURATION_SEC } from './scenes';
import { AnimationScene, CameraCrop, CameraMotion, FrameState, SceneBound } from './types';

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function getSceneBounds(scenes: AnimationScene[]): SceneBound[] {
  const bounds: SceneBound[] = [];
  let cursor = 0;
  for (let i = 0; i < scenes.length; i++) {
    const durationSec = Math.max(2, scenes[i].durationSec);
    bounds.push({
      id: scenes[i].id,
      index: i,
      startSec: cursor,
      endSec: cursor + durationSec,
      durationSec,
    });
    cursor += durationSec;
  }
  return bounds;
}

export function getTotalDuration(scenes: AnimationScene[]): number {
  return scenes.reduce((acc, s) => acc + Math.max(2, s.durationSec), 0);
}

export function resolveFrameAtTime(
  scenes: AnimationScene[],
  rawTimeSec: number,
  crossfadeSec: number = CROSSFADE_DURATION_SEC
): FrameState {
  const totalDurationSec = getTotalDuration(scenes);
  const globalTimeSec = clamp(rawTimeSec, 0, totalDurationSec);
  const bounds = getSceneBounds(scenes);

  let activeIdx = bounds.length - 1;
  for (let i = 0; i < bounds.length; i++) {
    if (globalTimeSec < bounds[i].endSec || i === bounds.length - 1) {
      activeIdx = i;
      break;
    }
  }

  const currentBound = bounds[activeIdx];
  const scene = scenes[activeIdx];
  const localTimeSec = clamp(globalTimeSec - currentBound.startSec, 0, currentBound.durationSec);
  const localProgress = clamp(localTimeSec / currentBound.durationSec, 0, 1);

  const safeFade = Math.min(crossfadeSec, currentBound.durationSec * 0.4);
  const remaining = currentBound.durationSec - localTimeSec;
  const nextScene = activeIdx < scenes.length - 1 ? scenes[activeIdx + 1] : null;
  const crossfadeAlpha =
    nextScene && remaining < safeFade ? easeInOutCubic(1 - remaining / safeFade) : 0;

  // Smooth fade from black at very beginning (0 -> 1.1s)
  const fadeFromBlack = globalTimeSec < 1.1 ? 1 - easeInOutCubic(globalTimeSec / 1.1) : 0;

  // Smooth fade to black at very end (last 1.4s)
  const tailRemaining = totalDurationSec - globalTimeSec;
  const fadeToBlack = tailRemaining < 1.4 ? 1 - easeInOutCubic(tailRemaining / 1.4) : 0;

  // Opening title card visible softly from 0.6s to 4.5s
  let titleCardAlpha = 0;
  if (globalTimeSec >= 0.4 && globalTimeSec <= 4.6) {
    if (globalTimeSec < 1.3) {
      titleCardAlpha = easeInOutCubic((globalTimeSec - 0.4) / 0.9);
    } else if (globalTimeSec > 3.6) {
      titleCardAlpha = 1 - easeInOutCubic((globalTimeSec - 3.6) / 1.0);
    } else {
      titleCardAlpha = 1;
    }
  }

  // Closing credits visible softly during last 4.4s (fading out before final black hold)
  let creditsCardAlpha = 0;
  const creditsStart = Math.max(0, totalDurationSec - 4.6);
  const creditsEnd = Math.max(creditsStart + 0.5, totalDurationSec - 0.45);
  if (globalTimeSec >= creditsStart && globalTimeSec <= creditsEnd) {
    const enter = creditsStart + 0.9;
    const exit = creditsEnd - 0.9;
    if (globalTimeSec < enter) {
      creditsCardAlpha = easeInOutCubic((globalTimeSec - creditsStart) / 0.9);
    } else if (globalTimeSec > exit) {
      creditsCardAlpha = 1 - easeInOutCubic((globalTimeSec - exit) / 0.9);
    } else {
      creditsCardAlpha = 1;
    }
  }

  return {
    sceneIndex: activeIdx,
    scene,
    localTimeSec,
    localProgress,
    nextScene,
    crossfadeAlpha,
    fadeFromBlack,
    fadeToBlack,
    titleCardAlpha,
    creditsCardAlpha,
    totalDurationSec,
    globalTimeSec,
  };
}

export function computeCameraCrop(
  imgWidth: number,
  imgHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  motion: CameraMotion,
  progress: number
): CameraCrop {
  const safeImgW = Math.max(1, imgWidth);
  const safeImgH = Math.max(1, imgHeight);
  const safeCanvasW = Math.max(1, canvasWidth);
  const safeCanvasH = Math.max(1, canvasHeight);

  const eased = easeInOutCubic(progress);
  const zoom = Math.max(1.06, motion.startScale + (motion.endScale - motion.startScale) * eased);
  const panX = motion.startX + (motion.endX - motion.startX) * eased;
  const panY = motion.startY + (motion.endY - motion.startY) * eased;

  const canvasAspect = safeCanvasW / safeCanvasH;
  const imgAspect = safeImgW / safeImgH;

  let baseW = safeImgW;
  let baseH = safeImgH;
  if (imgAspect > canvasAspect) {
    baseW = safeImgH * canvasAspect;
  } else {
    baseH = safeImgW / canvasAspect;
  }

  const sw = baseW / zoom;
  const sh = baseH / zoom;
  const maxOffsetX = Math.max(0, (safeImgW - sw) / 2);
  const maxOffsetY = Math.max(0, (safeImgH - sh) / 2);

  const cx = safeImgW / 2 + clamp(panX, -0.92, 0.92) * maxOffsetX;
  const cy = safeImgH / 2 + clamp(panY, -0.92, 0.92) * maxOffsetY;

  return {
    sx: clamp(cx - sw / 2, 0, safeImgW - sw),
    sy: clamp(cy - sh / 2, 0, safeImgH - sh),
    sw,
    sh,
  };
}

export function formatTimecode(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function wrapSubtitleLines(text: string, maxCharsPerLine: number = 58): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxCharsPerLine) return [cleaned];

  const words = cleaned.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  // Rebalance if 2 lines and the second line is a tiny orphan word
  if (lines.length === 2 && lines[1].split(' ').length === 1) {
    const allWords = cleaned.split(/\s+/);
    const mid = Math.ceil(allWords.length / 2);
    return [allWords.slice(0, mid).join(' '), allWords.slice(mid).join(' ')];
  }

  return lines.slice(0, 3);
}

export function updateSceneById(
  scenes: AnimationScene[],
  id: string,
  patch: Partial<Pick<AnimationScene, 'subtitleTl' | 'subtitleEn' | 'durationSec'>>
): AnimationScene[] {
  return scenes.map((scene) => {
    if (scene.id !== id) return scene;
    const nextDuration =
      typeof patch.durationSec === 'number'
        ? clamp(Math.round(patch.durationSec * 2) / 2, 4, 20)
        : scene.durationSec;
    return {
      ...scene,
      subtitleTl: patch.subtitleTl !== undefined ? patch.subtitleTl : scene.subtitleTl,
      subtitleEn: patch.subtitleEn !== undefined ? patch.subtitleEn : scene.subtitleEn,
      durationSec: nextDuration,
    };
  });
}

export function reorderScenes(
  scenes: AnimationScene[],
  fromIndex: number,
  toIndex: number
): AnimationScene[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= scenes.length ||
    toIndex >= scenes.length
  ) {
    return scenes;
  }
  const copy = [...scenes];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy.map((scene, idx) => ({ ...scene, chapter: idx + 1 }));
}
