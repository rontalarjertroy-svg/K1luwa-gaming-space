import { GameEntry, ProfileId, TunerConfig } from './types';

export const DEFAULT_TUNER: TunerConfig = {
  profile: 'performance',
  privilege: 'shizuku',
  refreshRate: 90,
  resolutionScale: 85,
  baseWidth: 1080,
  baseHeight: 2400,
  baseDpi: 440,
  renderer: 'skiavk',
  animationScale: 0.5,
  latchUnsignaled: true,
  gameModeApi: 'performance',
  fixedPerfMode: true,
  disableAutoBrightness: true,
  pointerSpeed: 3,
  killBackgroundApps: true,
  dozeWhitelist: true,
  trimCaches: false,
  dndWhilePlaying: true,
  cpuGovernor: 'schedutil',
  stopThermalNote: false,
  boostIoQueue: false,
};

export const PROFILE_PRESETS: Record<
  ProfileId,
  {
    label: string;
    summary: string;
    patch: Partial<TunerConfig>;
  }
> = {
  battery: {
    label: 'Battery Saver',
    summary: 'Lower frame rate and gentle scaling for longer unplugged sessions.',
    patch: {
      refreshRate: 60,
      resolutionScale: 75,
      renderer: 'default',
      animationScale: 0.5,
      latchUnsignaled: false,
      gameModeApi: 'battery',
      fixedPerfMode: false,
      disableAutoBrightness: false,
      pointerSpeed: 0,
      killBackgroundApps: false,
      trimCaches: false,
      cpuGovernor: 'schedutil',
      boostIoQueue: false,
    },
  },
  balanced: {
    label: 'Balanced',
    summary: 'Smooth everyday play with minimal heat buildup and clean defaults.',
    patch: {
      refreshRate: 60,
      resolutionScale: 100,
      renderer: 'skiagl',
      animationScale: 0.5,
      latchUnsignaled: false,
      gameModeApi: 'standard',
      fixedPerfMode: false,
      disableAutoBrightness: true,
      pointerSpeed: 1,
      killBackgroundApps: true,
      dozeWhitelist: true,
      trimCaches: false,
      cpuGovernor: 'schedutil',
      boostIoQueue: false,
    },
  },
  performance: {
    label: 'Performance',
    summary: '90 Hz lock, 85% pixel scale, Vulkan renderer, and background cleanup.',
    patch: {
      refreshRate: 90,
      resolutionScale: 85,
      renderer: 'skiavk',
      animationScale: 0.5,
      latchUnsignaled: true,
      gameModeApi: 'performance',
      fixedPerfMode: true,
      disableAutoBrightness: true,
      pointerSpeed: 3,
      killBackgroundApps: true,
      dozeWhitelist: true,
      trimCaches: false,
      cpuGovernor: 'schedutil',
      boostIoQueue: false,
    },
  },
  esports: {
    label: 'Esports Max',
    summary: '120 Hz cap, 75% resolution for stable lows, zero animations, fastest touch.',
    patch: {
      refreshRate: 120,
      resolutionScale: 75,
      renderer: 'skiavk',
      animationScale: 0,
      latchUnsignaled: true,
      gameModeApi: 'performance',
      fixedPerfMode: true,
      disableAutoBrightness: true,
      pointerSpeed: 5,
      killBackgroundApps: true,
      dozeWhitelist: true,
      trimCaches: true,
      dndWhilePlaying: true,
      cpuGovernor: 'performance',
      boostIoQueue: true,
    },
  },
};

export const INITIAL_GAMES: GameEntry[] = [
  {
    id: 'codm',
    name: 'Call of Duty: Mobile',
    packageName: 'com.activision.callofduty.shooter',
    genre: 'Tactical Shooter',
    coverUrl: '/src/assets/images/hero_operator_tactical_1798618006938.jpg',
    preferredProfile: 'esports',
    preferredRefresh: 120,
    preferredScale: 85,
    targetFpsLabel: '120 FPS',
    lastPlayed: 'Today',
  },
  {
    id: 'pubgm',
    name: 'PUBG Mobile',
    packageName: 'com.tencent.ig',
    genre: 'Battle Royale',
    coverUrl: '/src/assets/images/map_battle_royale_1798618008034.jpg',
    preferredProfile: 'performance',
    preferredRefresh: 90,
    preferredScale: 85,
    targetFpsLabel: '90 FPS',
    lastPlayed: 'Yesterday',
  },
  {
    id: 'ffmax',
    name: 'Free Fire MAX',
    packageName: 'com.dts.freefiremax',
    genre: 'Battle Royale',
    coverUrl: '/src/assets/images/hero_glorious_blaze_1798618004645.jpg',
    preferredProfile: 'performance',
    preferredRefresh: 90,
    preferredScale: 75,
    targetFpsLabel: '90 FPS',
    lastPlayed: '2 days ago',
  },
  {
    id: 'mlbb',
    name: 'Mobile Legends: Bang Bang',
    packageName: 'com.mobile.legends',
    genre: 'MOBA',
    coverUrl: '/src/assets/images/map_urban_cqb_1798618007011.jpg',
    preferredProfile: 'esports',
    preferredRefresh: 120,
    preferredScale: 100,
    targetFpsLabel: '120 FPS',
    lastPlayed: '3 days ago',
  },
  {
    id: 'wzm',
    name: 'Warzone Mobile',
    packageName: 'com.activision.callofduty.warzone',
    genre: 'Battle Royale',
    coverUrl: '/src/assets/images/map_zombies_outpost_1798618005932.jpg',
    preferredProfile: 'performance',
    preferredRefresh: 60,
    preferredScale: 75,
    targetFpsLabel: '60 FPS',
    lastPlayed: '4 days ago',
  },
  {
    id: 'standoff2',
    name: 'Standoff 2',
    packageName: 'com.axlebolt.standoff2',
    genre: 'Competitive FPS',
    coverUrl: '/src/assets/images/map_firing_range_1798618006811.jpg',
    preferredProfile: 'esports',
    preferredRefresh: 120,
    preferredScale: 90,
    targetFpsLabel: '120 FPS',
    lastPlayed: 'Last week',
  },
];

export function computeScaledGeometry(cfg: TunerConfig) {
  const s = cfg.resolutionScale / 100;
  // Round to nearest even integer for clean GPU compositor alignment
  const width = Math.round((cfg.baseWidth * s) / 2) * 2;
  const height = Math.round((cfg.baseHeight * s) / 2) * 2;
  const dpi = Math.round(cfg.baseDpi * s);
  const pixelReductionPct = Number(((1 - s * s) * 100).toFixed(1));
  return { width, height, dpi, pixelReductionPct };
}

export function estimateImpact(cfg: TunerConfig): {
  gpuSavingsPct: number;
  batteryDrain: 'Low' | 'Moderate' | 'High';
  heatRisk: 'Cool' | 'Warm' | 'Elevated';
  activeTweaksCount: number;
} {
  const { pixelReductionPct } = computeScaledGeometry(cfg);
  let score = 0;
  if (cfg.refreshRate === 120) score += 3;
  else if (cfg.refreshRate === 90) score += 2;
  else if (cfg.refreshRate === 60) score += 0;

  if (cfg.fixedPerfMode) score += 2;
  if (cfg.gameModeApi === 'performance') score += 2;
  if (cfg.gameModeApi === 'battery') score -= 2;
  if (cfg.privilege === 'root' && cfg.cpuGovernor === 'performance') score += 3;
  if (pixelReductionPct >= 35) score -= 2;
  else if (pixelReductionPct >= 20) score -= 1;

  const batteryDrain: 'Low' | 'Moderate' | 'High' =
    score <= 1 ? 'Low' : score <= 4 ? 'Moderate' : 'High';
  const heatRisk: 'Cool' | 'Warm' | 'Elevated' =
    score <= 1 ? 'Cool' : score <= 4 ? 'Warm' : 'Elevated';

  let count = 0;
  if (cfg.refreshRate !== 'auto') count++;
  if (cfg.resolutionScale !== 100) count++;
  if (cfg.renderer !== 'default') count++;
  if (cfg.animationScale !== 1) count++;
  if (cfg.latchUnsignaled) count++;
  if (cfg.gameModeApi !== 'standard') count++;
  if (cfg.fixedPerfMode) count++;
  if (cfg.disableAutoBrightness) count++;
  if (cfg.pointerSpeed !== 0) count++;
  if (cfg.killBackgroundApps) count++;
  if (cfg.dozeWhitelist) count++;
  if (cfg.trimCaches) count++;
  if (cfg.dndWhilePlaying) count++;
  if (cfg.privilege === 'root') {
    if (cfg.cpuGovernor === 'performance') count++;
    if (cfg.boostIoQueue) count++;
  }

  return {
    gpuSavingsPct: pixelReductionPct,
    batteryDrain,
    heatRisk,
    activeTweaksCount: count,
  };
}
