export type GameMode = 'multiplayer' | 'battle_royale' | 'zombies';

export type MpSubMode = 'tdm' | 'domination' | 'ffa';

export type MapId =
  | 'firing_range'
  | 'nuketown'
  | 'shipment'
  | 'killhouse'
  | 'crossfire'
  | 'swamp_outpost'
  | 'bunker_lab'
  | 'isolated';

export type WeaponCategory = 'AR' | 'SMG' | 'Sniper' | 'Shotgun' | 'LMG' | 'Pistol' | 'Melee';

export type WeaponSlot = 'primary' | 'secondary';

export type SkinRarity = 'Mythic' | 'Legendary' | 'Completionist' | 'Epic' | 'Rare' | 'Common';

export type AttachmentSlot = 'optic' | 'muzzle' | 'barrel' | 'underbarrel' | 'magazine';

export interface WeaponStats {
  damage: number;       // 1 - 100 display scale
  fireRate: number;     // 1 - 100 display scale
  accuracy: number;     // 1 - 100
  mobility: number;     // 1 - 100
  range: number;        // 1 - 100
  control: number;      // 1 - 100
}

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  slot: WeaponSlot;
  description: string;
  // Gameplay parameters
  baseDamage: number;
  headshotMult: number;
  rpm: number;
  magSize: number;
  reserveAmmo: number;
  reloadTime: number;      // seconds
  adsFov: number;          // degrees
  spreadHip: number;
  spreadAds: number;
  recoilPitch: number;
  rangeMeters: number;
  pellets: number;         // >1 for shotgun
  automatic: boolean;
  moveSpeedMult: number;
  isSniperScope?: boolean;
  isMelee?: boolean;
  displayStats: WeaponStats;
}

export interface AttachmentDef {
  id: string;
  slot: AttachmentSlot;
  name: string;
  summary: string;
  statDelta: Partial<WeaponStats>;
  // Real gameplay modifiers
  damageMult?: number;
  rangeMult?: number;
  recoilMult?: number;
  spreadMult?: number;
  magMult?: number;
  reloadMult?: number;
  adsFovOverride?: number;
  moveSpeedDelta?: number;
  suppressed?: boolean;
  hasLaser?: boolean;
  opticType?: 'iron' | 'reddot' | 'holo' | 'scope4x';
  muzzleType?: 'none' | 'suppressor' | 'compensator' | 'monolithic';
  barrelType?: 'standard' | 'extended' | 'short';
  underbarrelType?: 'none' | 'foregrip' | 'laser';
  magType?: 'standard' | 'extended' | 'fast';
}

export interface WeaponSkinDef {
  id: string;
  name: string;
  rarity: SkinRarity;
  pattern:
    | 'standard'
    | 'glorious_blaze'
    | 'gunmetal_real'
    | 'multicam_real'
    | 'walnut_blued'
    | 'gold'
    | 'platinum'
    | 'damascus'
    | 'diamond'
    | 'dark_matter'
    | 'morningstar'
    | 'neon_tiger'
    | 'glacier'
    | 'red_action'
    | 'cyber_circuit'
    | 'jade_dragon'
    | 'desert_digi'
    | 'woodland';
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  metalness: number;
  roughness: number;
  clearcoat?: number;
  iridescence?: number;
  emissiveHex?: string;
  emissiveIntensity?: number;
  description: string;
}

export interface OperatorSkinDef {
  id: string;
  name: string;
  callsign: string;
  rarity: SkinRarity;
  armorHex: string;
  clothHex: string;
  helmetHex: string;
  visorHex: string;
  accentHex: string;
  gloveHex: string;
  skinToneHex?: string;
  emissiveVisor?: boolean;
  hasHood?: boolean;
  hasBoonie?: boolean;
  hasCapeTrim?: boolean;
  hasNvg?: boolean;
  hasHeadset?: boolean;
  hasRadio?: boolean;
  metalness: number;
  description: string;
}

export interface PerkDef {
  id: 'agile' | 'toughness' | 'scavenger' | 'ghost';
  name: string;
  category: 'Red' | 'Green' | 'Blue';
  description: string;
}

export interface WeaponAttachments {
  optic: string;
  muzzle: string;
  barrel: string;
  underbarrel: string;
  magazine: string;
}

export interface CustomLoadout {
  id: string;
  name: string;
  primaryWeaponId: string;
  primarySkinId: string;
  primaryAttachments: WeaponAttachments;
  secondaryWeaponId: string;
  secondarySkinId: string;
  operatorSkinId: string;
  perkId: PerkDef['id'];
}

export interface MapDef {
  id: MapId;
  name: string;
  mode: GameMode;
  location: string;
  sizeLabel: string;
  description: string;
  skyHex: string;
  fogHex: string;
  fogDensity: number;
  accentHex: string;
  arenaRadius: number;
  imageUrl?: string;
}

export interface KillFeedItem {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  isPlayerKiller: boolean;
  isPlayerVictim: boolean;
  timestamp: number;
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind: 'enemy' | 'ally' | 'zombie' | 'loot' | 'airdrop' | 'station' | 'zone_a' | 'zone_b' | 'zone_c';
  label?: string;
  owner?: 'ally' | 'enemy' | 'neutral';
}

export interface InteractPrompt {
  label: string;
  cost?: number;
  canAfford: boolean;
  keyHint: string;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  armorPlates: number;
  weaponName: string;
  weaponSkinName: string;
  weaponSkinRarity: SkinRarity;
  weaponCategory: WeaponCategory;
  activeSlot: WeaponSlot;
  ammoInMag: number;
  magSize: number;
  ammoReserve: number;
  isReloading: boolean;
  reloadProgress: number;
  isAds: boolean;
  isSniperScoped: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  grenades: number;
  kills: number;
  deaths: number;
  headshots: number;
  streak: number;
  uavReady: boolean;
  uavActive: boolean;
  airstrikeReady: boolean;
  // Mode specific
  mode: GameMode;
  mpSubMode: MpSubMode;
  mapName: string;
  allyScore: number;
  enemyScore: number;
  scoreLimit: number;
  timeRemaining: number;
  // Domination flags
  domZones: Array<{ label: string; owner: 'ally' | 'enemy' | 'neutral'; progress: number }>;
  // Zombies
  zombieWave: number;
  zombiesRemaining: number;
  zombiePoints: number;
  hasJuggernog: boolean;
  isPackAPunched: boolean;
  // Battle Royale
  brAlive: number;
  brTotal: number;
  brStormRadius: number;
  brStormCenterX: number;
  brStormCenterZ: number;
  brInStorm: boolean;
  brStormPhase: number;
  // Feedback
  hitMarkerTimer: number;
  hitMarkerHeadshot: boolean;
  hitMarkerKill: boolean;
  damageFlash: number;
  bannerText: string;
  bannerSub: string;
  killFeed: KillFeedItem[];
  interactPrompt: InteractPrompt | null;
  // Minimap
  playerX: number;
  playerZ: number;
  playerYaw: number;
  arenaRadius: number;
  blips: MinimapBlip[];
  pointerLocked: boolean;
  paused: boolean;
}

export interface MatchSummary {
  victory: boolean;
  headline: string;
  subtitle: string;
  mode: GameMode;
  mapName: string;
  kills: number;
  deaths: number;
  headshots: number;
  placement?: number;
  zombieWave?: number;
  xpEarned: number;
}

export interface CareerStats {
  level: number;
  xp: number;
  totalKills: number;
  matchesPlayed: number;
  wins: number;
  highestZombieWave: number;
}
