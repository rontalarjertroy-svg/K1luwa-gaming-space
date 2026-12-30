import { AnimationScene, FilmSettings } from './types';

export const FILM_TITLE_TL = 'Ang Huling Alitaptap';
export const FILM_TITLE_EN = 'The Last Firefly';
export const CROSSFADE_DURATION_SEC = 1.15;

export const DEFAULT_SCENES: AnimationScene[] = [
  {
    id: 'barrio-dawn',
    chapter: 1,
    titleTl: 'Umaga sa Bayan',
    titleEn: 'Dawn in the Terraces',
    location: 'Cordillera Highlands',
    imageUrl: '/src/assets/images/scene_barrio_dawn_1798634690019.jpg',
    durationSec: 9,
    subtitleTl: 'Sa pagsikat ng araw, humihinga na naman ang berdeng bundok at ang lumang bahay kubo.',
    subtitleEn: 'As morning breaks, the emerald hills and the old bamboo house breathe once more.',
    atmosphere: 'dawn',
    mood: 'dawn',
    camera: { startScale: 1.12, endScale: 1.22, startX: -0.45, endX: 0.38, startY: -0.1, endY: 0.1 },
    warmTint: 'rgba(255, 210, 125, 0.08)',
  },
  {
    id: 'sampaguita-path',
    chapter: 2,
    titleTl: 'Daan ng Sampaguita',
    titleEn: 'The Sampaguita Path',
    location: 'San Isidro Barrio',
    imageUrl: '/src/assets/images/scene_sampaguita_path_1798634690014.jpg',
    durationSec: 9,
    subtitleTl: 'Naglakad si Tala sa gitna ng humahalimuyak na sampaguita, dala ang kwento ng kanyang lola.',
    subtitleEn: 'Tala walked past blooming sampaguita vines, carrying a quiet story from her grandmother.',
    atmosphere: 'petals',
    mood: 'path',
    camera: { startScale: 1.09, endScale: 1.2, startX: 0.35, endX: -0.35, startY: 0.05, endY: -0.1 },
    warmTint: 'rgba(255, 230, 175, 0.05)',
  },
  {
    id: 'balete-dusk',
    chapter: 3,
    titleTl: 'Ilalim ng Balete',
    titleEn: 'Beneath the Balete Tree',
    location: 'Old Grove',
    imageUrl: '/src/assets/images/scene_balete_dusk_1798634690510.jpg',
    durationSec: 9.5,
    subtitleTl: 'Pagkagat ng dilim, isang munting alitaptap ang dahan-dahang lumapag sa kanyang palad.',
    subtitleEn: 'When twilight gathered, a single golden firefly drifted softly into her cupped hands.',
    atmosphere: 'dusk',
    mood: 'dusk',
    camera: { startScale: 1.07, endScale: 1.21, startX: 0, endX: 0.04, startY: 0.25, endY: -0.05 },
    warmTint: 'rgba(242, 183, 5, 0.06)',
  },
  {
    id: 'river-fireflies',
    chapter: 4,
    titleTl: 'Ilog ng Liwanag',
    titleEn: 'River of Light',
    location: 'Mangrove Estuary',
    imageUrl: '/src/assets/images/scene_river_fireflies_1798634690529.jpg',
    durationSec: 9.5,
    subtitleTl: 'Sinundan niya ang bangka sa ilog habang sumasayaw ang mga alitaptap sa liwanag ng buwan.',
    subtitleEn: 'She glided down the quiet river as fireflies danced across the moonlit mangroves.',
    atmosphere: 'river',
    mood: 'river',
    camera: { startScale: 1.15, endScale: 1.08, startX: -0.45, endX: 0.45, startY: -0.08, endY: 0.08 },
    warmTint: 'rgba(120, 195, 225, 0.05)',
  },
  {
    id: 'fiesta-lanterns',
    chapter: 5,
    titleTl: 'Gabi ng Pista',
    titleEn: 'Night of the Fiesta',
    location: 'Barrio Plaza',
    imageUrl: '/src/assets/images/scene_fiesta_lanterns_1798634691183.jpg',
    durationSec: 9,
    subtitleTl: 'Walang liwanag ang dapat itago—sa piling ng bayan, mas lalong kumikinang ang bawat parol.',
    subtitleEn: 'No light is meant to be kept alone—shared among neighbors, every lantern shines brighter.',
    atmosphere: 'fiesta',
    mood: 'fiesta',
    camera: { startScale: 1.08, endScale: 1.19, startX: 0.3, endX: -0.25, startY: 0.12, endY: -0.08 },
    warmTint: 'rgba(255, 178, 82, 0.07)',
  },
  {
    id: 'sunrise-promise',
    chapter: 6,
    titleTl: 'Bagong Umaga',
    titleEn: 'A New Morning',
    location: 'Mayon Horizon',
    imageUrl: '/src/assets/images/scene_sunrise_promise_1798634691083.jpg',
    durationSec: 10,
    subtitleTl: 'At bago pa sumikat ang bagong araw, umakyat ang mga bituin pabalik sa tahanan ng Mayon.',
    subtitleEn: 'And before the next sunrise warmed the bay, the tiny stars rose home above Mayon.',
    atmosphere: 'sunrise',
    mood: 'finale',
    camera: { startScale: 1.14, endScale: 1.24, startX: -0.3, endX: 0.3, startY: 0.18, endY: -0.14 },
    warmTint: 'rgba(255, 196, 138, 0.08)',
  },
];

export const DEFAULT_SETTINGS: FilmSettings = {
  subtitleMode: 'bilingual',
  aspectMode: '16:9',
  playbackSpeed: 1,
  filmGrain: true,
  vignette: true,
  atmosphereIntensity: 0.85,
  narrationEnabled: false,
  volume: 0.72,
  muted: false,
  loop: true,
};

const STORAGE_SCENES_KEY = 'alitaptap_scenes_v1';
const STORAGE_SETTINGS_KEY = 'alitaptap_settings_v1';

export function loadSavedScenes(): AnimationScene[] {
  try {
    const raw = localStorage.getItem(STORAGE_SCENES_KEY);
    if (!raw) return DEFAULT_SCENES;
    const parsed = JSON.parse(raw) as Partial<AnimationScene>[];
    if (!Array.isArray(parsed) || parsed.length !== DEFAULT_SCENES.length) {
      return DEFAULT_SCENES;
    }
    const byId = new Map(DEFAULT_SCENES.map((s) => [s.id, s]));
    const restored: AnimationScene[] = [];
    for (const item of parsed) {
      const base = item.id ? byId.get(item.id) : undefined;
      if (!base) return DEFAULT_SCENES;
      restored.push({
        ...base,
        durationSec:
          typeof item.durationSec === 'number' && item.durationSec >= 4 && item.durationSec <= 20
            ? item.durationSec
            : base.durationSec,
        subtitleTl: typeof item.subtitleTl === 'string' ? item.subtitleTl : base.subtitleTl,
        subtitleEn: typeof item.subtitleEn === 'string' ? item.subtitleEn : base.subtitleEn,
      });
    }
    return restored.map((scene, idx) => ({ ...scene, chapter: idx + 1 }));
  } catch {
    return DEFAULT_SCENES;
  }
}

export function saveScenes(scenes: AnimationScene[]): void {
  try {
    localStorage.setItem(STORAGE_SCENES_KEY, JSON.stringify(scenes));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSavedSettings(): FilmSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<FilmSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      atmosphereIntensity:
        typeof parsed.atmosphereIntensity === 'number'
          ? Math.max(0, Math.min(1, parsed.atmosphereIntensity))
          : DEFAULT_SETTINGS.atmosphereIntensity,
      volume:
        typeof parsed.volume === 'number'
          ? Math.max(0, Math.min(1, parsed.volume))
          : DEFAULT_SETTINGS.volume,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: FilmSettings): void {
  try {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}
