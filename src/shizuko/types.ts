export type PrivilegeMode = 'shizuku' | 'root' | 'adb';

export type ProfileId = 'battery' | 'balanced' | 'performance' | 'esports';

export type RefreshRateTarget = 'auto' | 60 | 90 | 120;

export type ResolutionScale = 100 | 90 | 85 | 75 | 65;

export type RendererBackend = 'default' | 'skiagl' | 'skiavk';

export type AnimationScale = 1 | 0.5 | 0;

export type GameModeApi = 'standard' | 'performance' | 'battery';

export type CpuGovernor = 'schedutil' | 'performance';

export type SpaceTab = 'games' | 'tuner' | 'scripts' | 'frametest';

export interface TunerConfig {
  profile: ProfileId;
  privilege: PrivilegeMode;
  refreshRate: RefreshRateTarget;
  resolutionScale: ResolutionScale;
  baseWidth: number;
  baseHeight: number;
  baseDpi: number;
  renderer: RendererBackend;
  animationScale: AnimationScale;
  latchUnsignaled: boolean;
  gameModeApi: GameModeApi;
  fixedPerfMode: boolean;
  disableAutoBrightness: boolean;
  pointerSpeed: number; // -7 to 7
  killBackgroundApps: boolean;
  dozeWhitelist: boolean;
  trimCaches: boolean;
  dndWhilePlaying: boolean;
  // Root-only kernel tweaks
  cpuGovernor: CpuGovernor;
  stopThermalNote: boolean;
  boostIoQueue: boolean;
}

export interface GameEntry {
  id: string;
  name: string;
  packageName: string;
  genre: string;
  coverUrl?: string;
  preferredProfile: ProfileId;
  preferredRefresh: RefreshRateTarget;
  preferredScale: ResolutionScale;
  targetFpsLabel: string;
  lastPlayed: string;
  isCustom?: boolean;
}
