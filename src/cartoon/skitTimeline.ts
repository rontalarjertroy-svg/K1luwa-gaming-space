import { CartoonFrameState, CartoonScene, CastNames, SceneBound } from './types';

export function clamp(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

export function easeOutBack(t: number): number {
  const x = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function interpolateCast(template: string, cast: CastNames): string {
  return template
    .replaceAll('{hero}', cast.hero.trim() || 'Jose')
    .replaceAll('{spouse}', cast.spouse.trim() || 'Nena')
    .replaceAll('{spirit}', cast.spirit.trim() || 'Diwata');
}

export function getSceneBounds(scenes: CartoonScene[]): SceneBound[] {
  const out: SceneBound[] = [];
  let cursor = 0;
  for (let i = 0; i < scenes.length; i++) {
    const durationSec = Math.max(1.5, scenes[i].durationSec);
    out.push({
      index: i,
      id: scenes[i].id,
      startSec: cursor,
      endSec: cursor + durationSec,
      durationSec,
    });
    cursor += durationSec;
  }
  return out;
}

export function getTotalDuration(scenes: CartoonScene[]): number {
  return scenes.reduce((sum, s) => sum + Math.max(1.5, s.durationSec), 0);
}

export function resolveCartoonFrame(
  scenes: CartoonScene[],
  rawTimeSec: number,
  cast: CastNames
): CartoonFrameState {
  const totalDurationSec = getTotalDuration(scenes);
  const globalTimeSec = clamp(rawTimeSec, 0, totalDurationSec);
  const bounds = getSceneBounds(scenes);

  let sceneIndex = bounds.length - 1;
  for (let i = 0; i < bounds.length; i++) {
    if (globalTimeSec < bounds[i].endSec || i === bounds.length - 1) {
      sceneIndex = i;
      break;
    }
  }

  const bound = bounds[sceneIndex];
  const scene = scenes[sceneIndex];
  const localTimeSec = clamp(globalTimeSec - bound.startSec, 0, bound.durationSec);
  const localProgress = clamp(localTimeSec / bound.durationSec, 0, 1);

  const activeLine =
    scene.lines.find((line) => localTimeSec >= line.startSec && localTimeSec <= line.endSec) ?? null;

  let lineWords: string[] = [];
  let activeWordIndex = -1;
  let isSpeaking = false;

  if (activeLine) {
    const resolved = interpolateCast(activeLine.textTl, cast).trim();
    lineWords = resolved ? resolved.split(/\s+/) : [];
    const span = Math.max(0.2, activeLine.endSec - activeLine.startSec);
    const p = clamp((localTimeSec - activeLine.startSec) / span, 0, 0.999);
    activeWordIndex = Math.floor(p * lineWords.length);
    isSpeaking = true;
  }

  // Dramatic shake on upgrades & plot twist reveal
  let shakeIntensity = 0;
  if (scene.id === 'reality_twist' && localTimeSec < 0.7) {
    shakeIntensity = (1 - localTimeSec / 0.7) * 16;
  } else if ((scene.id === 'step_one' || scene.id === 'step_two') && localTimeSec > 0.7 && localTimeSec < 1.15) {
    shakeIntensity = (1 - (localTimeSec - 0.7) / 0.45) * 9;
  } else if (scene.id === 'punchline' && localTimeSec < 0.45) {
    shakeIntensity = (1 - localTimeSec / 0.45) * 10;
  }

  // Crisp comic white flash on transformations and twist cut
  let flashAlpha = 0;
  if (scene.id === 'reality_twist' && localTimeSec < 0.2) {
    flashAlpha = (1 - localTimeSec / 0.2) * 0.78;
  } else if ((scene.id === 'step_one' || scene.id === 'step_two') && localTimeSec >= 0.72 && localTimeSec < 1.0) {
    flashAlpha = (1 - (localTimeSec - 0.72) / 0.28) * 0.65;
  }

  return {
    sceneIndex,
    scene,
    localTimeSec,
    localProgress,
    globalTimeSec,
    totalDurationSec,
    activeLine,
    activeWordIndex,
    lineWords,
    isSpeaking,
    shakeIntensity,
    flashAlpha,
  };
}

export function formatTimecode(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function updateLineText(
  scenes: CartoonScene[],
  lineId: string,
  textTl: string,
  textEn?: string
): CartoonScene[] {
  return scenes.map((scene) => ({
    ...scene,
    lines: scene.lines.map((line) =>
      line.id === lineId
        ? {
            ...line,
            textTl,
            ttsTextTl: undefined,
            textEn: textEn !== undefined ? textEn : line.textEn,
          }
        : line
    ),
  }));
}
