import { CartoonScene, CartoonSettings, CastNames } from './types';

export const DEFAULT_CAST: CastNames = {
  hero: 'Jose',
  spouse: 'Nena',
  spirit: 'Diwata',
};

export const DEFAULT_SKIT_SCENES: CartoonScene[] = [
  {
    id: 'store',
    chapter: 1,
    label: 'Sari-Sari Store',
    subtitle: 'Leaving the night hangout',
    durationSec: 4.5,
    lines: [
      {
        id: 'l-store-1',
        startSec: 0.25,
        endSec: 2.35,
        speaker: 'narrator',
        textTl: 'Galing sa tindahan si {hero}.',
        ttsTextTl: 'Galing sa tindahan si {hero}!',
        textEn: '{hero} just came from the store.',
      },
      {
        id: 'l-store-2',
        startSec: 2.4,
        endSec: 4.35,
        speaker: 'narrator',
        textTl: 'Antok na antok sa kape at chismis!',
        ttsTextTl: 'Antok na antok sa kape at chismis! <laugh>',
        textEn: 'Dizzy from coffee and gossip!',
      },
    ],
    sfxCues: [{ id: 's-1', timeSec: 0.2, sfx: 'walk_bass' }],
  },
  {
    id: 'grove_meet',
    chapter: 2,
    label: 'Under the Mango Tree',
    subtitle: 'Meeting the glowing spirit',
    durationSec: 5.5,
    lines: [
      {
        id: 'l-grove-1',
        startSec: 0.15,
        endSec: 2.45,
        speaker: 'narrator',
        textTl: 'Imbes sa bahay, sa mangga siya napadpad!',
        ttsTextTl: 'Imbes sa bahay, <breath> sa mangga siya napadpad!',
        textEn: 'Instead of going home, he wandered to the mango tree!',
      },
      {
        id: 'l-grove-2',
        startSec: 2.55,
        endSec: 5.35,
        speaker: 'spirit',
        textTl: '{hero}! Isuot ang gintong tsinelas at yayaman ka!',
        ttsTextTl: '{hero}! Isuot ang gintong tsinelas, at yayaman ka!',
        textEn: '{hero}! Wear the golden slippers and you will be rich!',
      },
    ],
    sfxCues: [
      { id: 's-2', timeSec: 2.4, sfx: 'magic_harp' },
      { id: 's-2b', timeSec: 4.5, sfx: 'sparkle_ting' },
    ],
  },
  {
    id: 'step_one',
    chapter: 3,
    label: 'First Slipper',
    subtitle: 'Sunglasses and gold chain appear',
    durationSec: 4.3,
    lines: [
      {
        id: 'l-one-1',
        startSec: 0.3,
        endSec: 2.5,
        speaker: 'narrator',
        textTl: 'Isang hakbang… may shades at gold chain na!',
        ttsTextTl: 'Isang hakbang! <gasp> May shades at gold chain na!',
        textEn: 'One step… shades and a gold chain popped on!',
      },
      {
        id: 'l-one-2',
        startSec: 2.55,
        endSec: 4.2,
        speaker: 'hero',
        textTl: 'Hahaha! Ang pogi ko na!',
        ttsTextTl: '<laugh> Hahahaha! Ang pogi ko na!',
        textEn: 'Hahaha! I look so handsome!',
      },
    ],
    sfxCues: [
      { id: 's-3', timeSec: 0.75, sfx: 'boing_upgrade' },
      { id: 's-3b', timeSec: 1.15, sfx: 'sparkle_ting' },
      { id: 's-3c', timeSec: 2.65, sfx: 'laugh_bounce' },
    ],
  },
  {
    id: 'step_two',
    chapter: 4,
    label: 'Second Slipper',
    subtitle: 'Instant artista upgrade',
    durationSec: 4.7,
    lines: [
      {
        id: 'l-two-1',
        startSec: 0.3,
        endSec: 2.35,
        speaker: 'narrator',
        textTl: 'Dalawang hakbang… biglang artista ang buhok!',
        ttsTextTl: 'Dalawang hakbang! <gasp> Biglang artista ang buhok!',
        textEn: 'Two steps… instant movie-star hair!',
      },
      {
        id: 'l-two-2',
        startSec: 2.4,
        endSec: 4.55,
        speaker: 'spirit',
        textTl: 'Sige pa! Konti na lang, bilyonaryo ka na!',
        ttsTextTl: 'Sige pa! Konti na lang, bilyonaryo ka na! <laugh>',
        textEn: 'Keep going! Almost a billionaire!',
      },
    ],
    sfxCues: [
      { id: 's-4', timeSec: 0.75, sfx: 'boing_upgrade' },
      { id: 's-4b', timeSec: 1.25, sfx: 'sparkle_ting' },
      { id: 's-4c', timeSec: 2.45, sfx: 'magic_harp' },
    ],
  },
  {
    id: 'dive_in',
    chapter: 5,
    label: 'Full Dive',
    subtitle: 'Hugs the magic treasure',
    durationSec: 3.1,
    lines: [
      {
        id: 'l-dive-1',
        startSec: 0.15,
        endSec: 2.95,
        speaker: 'narrator',
        textTl: 'Kaya niyakap na niya nang buong-buo ang tsinelas!',
        ttsTextTl: 'Kaya niyakap na niya nang buong-buo ang tsinelas!',
        textEn: 'So he hugged the golden slippers with everything he had!',
      },
    ],
    sfxCues: [
      { id: 's-5', timeSec: 0.65, sfx: 'whoosh_dive' },
      { id: 's-5b', timeSec: 1.8, sfx: 'sparkle_ting' },
    ],
  },
  {
    id: 'reality_twist',
    chapter: 6,
    label: 'The Plot Twist',
    subtitle: 'Back to reality at home',
    durationSec: 4.2,
    lines: [
      {
        id: 'l-twist-1',
        startSec: 0.12,
        endSec: 1.15,
        speaker: 'spouse',
        textTl: '{hero}!!',
        ttsTextTl: '<gasp> {hero}!!',
        textEn: '{hero}!!',
      },
      {
        id: 'l-twist-2',
        startSec: 1.2,
        endSec: 4.08,
        speaker: 'spouse',
        textTl: 'Bat mo niyayakap ang lumang bota at labahan ko?!',
        ttsTextTl: 'Bat mo niyayakap ang lumang bota at labahan ko?!',
        textEn: 'Why are you hugging my old boots and laundry?!',
      },
    ],
    sfxCues: [
      { id: 's-6', timeSec: 0.05, sfx: 'record_scratch' },
      { id: 's-6b', timeSec: 0.35, sfx: 'dun_dun_dun' },
    ],
  },
  {
    id: 'punchline',
    chapter: 7,
    label: 'Facepalm Finale',
    subtitle: 'Classic Pinoy comedy ending',
    durationSec: 3.2,
    lines: [
      {
        id: 'l-end-1',
        startSec: 0.2,
        endSec: 2.95,
        speaker: 'narrator',
        textTl: 'Wakas! Bili na lang bagong tsinelas sa kanto.',
        ttsTextTl: '<laugh> Wakas! Bili na lang bagong tsinelas sa kanto!',
        textEn: 'The end! Just buy new slippers at the corner store.',
      },
    ],
    sfxCues: [{ id: 's-7', timeSec: 0.15, sfx: 'comic_laugh' }],
  },
];

export const DEFAULT_CARTOON_SETTINGS: CartoonSettings = {
  captionLang: 'tl',
  voiceActing: true,
  sfxEnabled: true,
  volume: 0.8,
  muted: false,
  loop: true,
  speed: 1,
};

const STORAGE_CAST_KEY = 'kanto_toons_cast_v1';
const STORAGE_SCENES_KEY = 'kanto_toons_scenes_v1';
const STORAGE_SETTINGS_KEY = 'kanto_toons_settings_v1';

export function loadCast(): CastNames {
  try {
    const raw = localStorage.getItem(STORAGE_CAST_KEY);
    if (!raw) return DEFAULT_CAST;
    const parsed = JSON.parse(raw) as Partial<CastNames>;
    return {
      hero: parsed.hero?.trim() || DEFAULT_CAST.hero,
      spouse: parsed.spouse?.trim() || DEFAULT_CAST.spouse,
      spirit: parsed.spirit?.trim() || DEFAULT_CAST.spirit,
    };
  } catch {
    return DEFAULT_CAST;
  }
}

export function saveCast(cast: CastNames): void {
  try {
    localStorage.setItem(STORAGE_CAST_KEY, JSON.stringify(cast));
  } catch {
    // ignore
  }
}

export function loadSkitScenes(): CartoonScene[] {
  try {
    const raw = localStorage.getItem(STORAGE_SCENES_KEY);
    if (!raw) return DEFAULT_SKIT_SCENES;
    const parsed = JSON.parse(raw) as CartoonScene[];
    if (!Array.isArray(parsed) || parsed.length !== DEFAULT_SKIT_SCENES.length) {
      return DEFAULT_SKIT_SCENES;
    }
    return parsed;
  } catch {
    return DEFAULT_SKIT_SCENES;
  }
}

export function saveSkitScenes(scenes: CartoonScene[]): void {
  try {
    localStorage.setItem(STORAGE_SCENES_KEY, JSON.stringify(scenes));
  } catch {
    // ignore
  }
}

export function loadCartoonSettings(): CartoonSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_CARTOON_SETTINGS;
    return { ...DEFAULT_CARTOON_SETTINGS, ...(JSON.parse(raw) as Partial<CartoonSettings>) };
  } catch {
    return DEFAULT_CARTOON_SETTINGS;
  }
}

export function saveCartoonSettings(settings: CartoonSettings): void {
  try {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
