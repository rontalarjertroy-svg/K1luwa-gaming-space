export type AtmosphereKind = 'dawn' | 'petals' | 'dusk' | 'river' | 'fiesta' | 'sunrise';

export type SubtitleMode = 'bilingual' | 'tl' | 'en' | 'off';

export type AspectMode = '16:9' | '2.39:1';

export type PlaybackSpeed = 0.75 | 1 | 1.25;

export type SoundtrackMood = 'dawn' | 'path' | 'dusk' | 'river' | 'fiesta' | 'finale';

export interface CameraMotion {
  startScale: number;
  endScale: number;
  startX: number; // normalized offset [-1, 1] within extra slack
  endX: number;
  startY: number;
  endY: number;
}

export interface AnimationScene {
  id: string;
  chapter: number;
  titleTl: string;
  titleEn: string;
  location: string;
  imageUrl: string;
  durationSec: number;
  subtitleTl: string;
  subtitleEn: string;
  atmosphere: AtmosphereKind;
  mood: SoundtrackMood;
  camera: CameraMotion;
  warmTint: string;
}

export interface FilmSettings {
  subtitleMode: SubtitleMode;
  aspectMode: AspectMode;
  playbackSpeed: PlaybackSpeed;
  filmGrain: boolean;
  vignette: boolean;
  atmosphereIntensity: number; // 0 to 1
  narrationEnabled: boolean;
  volume: number; // 0 to 1
  muted: boolean;
  loop: boolean;
}

export interface SceneBound {
  id: string;
  index: number;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface FrameState {
  sceneIndex: number;
  scene: AnimationScene;
  localTimeSec: number;
  localProgress: number; // 0..1
  nextScene: AnimationScene | null;
  crossfadeAlpha: number; // 0..1 blend weight for nextScene
  fadeFromBlack: number; // 0..1 opacity of black overlay at start of film
  fadeToBlack: number; // 0..1 opacity of black overlay at end of film
  titleCardAlpha: number; // 0..1 opening title visibility
  creditsCardAlpha: number; // 0..1 closing credits visibility
  totalDurationSec: number;
  globalTimeSec: number;
}

export interface CameraCrop {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export type ExportStatus = 'idle' | 'recording' | 'done' | 'error';

export interface ExportState {
  status: ExportStatus;
  progress: number; // 0..1
  elapsedSec: number;
  errorMessage: string | null;
  downloadUrl: string | null;
  fileName: string;
}
