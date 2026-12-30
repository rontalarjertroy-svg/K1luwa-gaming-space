export type SpeakerRole = 'narrator' | 'hero' | 'spirit' | 'spouse';

export type CartoonSceneId =
  | 'store'
  | 'grove_meet'
  | 'step_one'
  | 'step_two'
  | 'dive_in'
  | 'reality_twist'
  | 'punchline';

export type SfxCueId =
  | 'walk_bass'
  | 'magic_harp'
  | 'boing_upgrade'
  | 'sparkle_ting'
  | 'laugh_bounce'
  | 'whoosh_dive'
  | 'record_scratch'
  | 'dun_dun_dun'
  | 'comic_laugh';

export type CaptionLanguage = 'tl' | 'bilingual' | 'off';

export interface CartoonLine {
  id: string;
  startSec: number;
  endSec: number;
  speaker: SpeakerRole;
  textTl: string;
  ttsTextTl?: string;
  textEn: string;
}

export interface VoicePackState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  loadedCount: number;
  totalCount: number;
  errorMessage: string | null;
}

export interface SfxCue {
  id: string;
  timeSec: number;
  sfx: SfxCueId;
}

export interface CartoonScene {
  id: CartoonSceneId;
  chapter: number;
  label: string;
  subtitle: string;
  durationSec: number;
  lines: CartoonLine[];
  sfxCues: SfxCue[];
}

export interface CastNames {
  hero: string;
  spouse: string;
  spirit: string;
}

export interface CartoonSettings {
  captionLang: CaptionLanguage;
  voiceActing: boolean;
  sfxEnabled: boolean;
  volume: number;
  muted: boolean;
  loop: boolean;
  speed: 0.75 | 1 | 1.25;
}

export interface SceneBound {
  index: number;
  id: CartoonSceneId;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface CartoonFrameState {
  sceneIndex: number;
  scene: CartoonScene;
  localTimeSec: number;
  localProgress: number;
  globalTimeSec: number;
  totalDurationSec: number;
  activeLine: CartoonLine | null;
  activeWordIndex: number;
  lineWords: string[];
  isSpeaking: boolean;
  shakeIntensity: number;
  flashAlpha: number;
}

export interface ExportState {
  status: 'idle' | 'recording' | 'done' | 'error';
  progress: number;
  elapsedSec: number;
  downloadUrl: string | null;
  errorMessage: string | null;
  fileName: string;
}
