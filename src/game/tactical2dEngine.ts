import { soundEngine } from './audio';
import {
  computeWeaponStats,
  getMapById,
  getOperatorSkinById,
  getWeaponById,
  getWeaponSkinById,
  OPERATOR_SKINS,
  WEAPON_SKINS,
  WEAPONS,
} from './catalog';
import {
  CustomLoadout,
  GameMode,
  HudSnapshot,
  InteractPrompt,
  KillFeedItem,
  MapId,
  MatchSummary,
  MinimapBlip,
  MpSubMode,
  WeaponSlot,
} from './types';

// Scale: 1 world meter = 18 pixels on base zoom
const PX_PER_METER = 18;

interface WallRect {
  x: number;
  z: number;
  w: number;
  d: number;
  kind:
    | 'concrete'
    | 'sandbag'
    | 'wood'
    | 'container_red'
    | 'container_blue'
    | 'container_yellow'
    | 'container_rust'
    | 'house_mint'
    | 'house_yellow'
    | 'sandstone'
    | 'humvee'
    | 'bus'
    | 'truck'
    | 'tower'
    | 'crate'
    | 'rock'
    | 'tree'
    | 'barrel';
  label?: string;
  angle?: number;
  solid?: boolean;
  blocksBullets?: boolean;
}

interface RoadStrip {
  x: number;
  z: number;
  w: number;
  d: number;
  kind: 'asphalt' | 'wood_path' | 'pad' | 'water_pond';
}

interface Station2D {
  id: string;
  kind: 'mystery_box' | 'juggernog' | 'pack_a_punch' | 'ammo';
  label: string;
  cost: number;
  x: number;
  z: number;
}

interface Loot2D {
  id: string;
  x: number;
  z: number;
  isAirdrop: boolean;
  collected: boolean;
  weaponId?: string;
  skinId?: string;
}

interface DomZone2D {
  label: string;
  x: number;
  z: number;
  owner: 'ally' | 'enemy' | 'neutral';
  progress: number;
}

interface Actor {
  id: string;
  name: string;
  team: 'ally' | 'enemy' | 'zombie';
  variant?: 'walker' | 'runner' | 'brute';
  x: number;
  z: number;
  yaw: number; // radians, 0 = +X
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  shootCooldown: number;
  strafeDir: number;
  strafeTimer: number;
  waypointX: number;
  waypointZ: number;
  weaponId: string;
  weaponSkinId: string;
  weaponName: string;
  operatorSkinId: string;
  walkPhase: number;
  damage: number;
  speed: number;
  muzzleFlash: number;
  hitFlash: number;
  recoil: number;
}

interface BulletTracer {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  color: string;
  glow: string;
  life: number;
  maxLife: number;
  width: number;
}

interface Particle {
  x: number;
  z: number;
  vx: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  fade?: boolean;
  drag?: number;
}

interface ShellCasing {
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number;
  life: number;
}

interface Grenade2D {
  x: number;
  z: number;
  vx: number;
  vz: number;
  height: number;
  vzHeight: number;
  fuse: number;
}

interface Shockwave {
  x: number;
  z: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
}

interface ScorchMark {
  x: number;
  z: number;
  r: number;
  life: number;
}

const BOT_CALLSIGNS = [
  'Viper-1', 'Kestrel', 'Nomad', 'Falcon', 'Raptor', 'Valkyrie',
  'Mantis', 'Striker', 'Cobra', 'Hornet', 'Atlas', 'Ronin',
  'Phantom', 'Bishop', 'Sentinel', 'Warden', 'Kodiak', 'Apex', 'Talon',
];

export interface MatchConfig {
  mode: GameMode;
  mpSubMode: MpSubMode;
  mapId: MapId;
  loadout: CustomLoadout;
  onHudUpdate: (hud: HudSnapshot) => void;
  onMatchEnd: (summary: MatchSummary) => void;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function rayIntersectsRect(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  maxDist: number,
  r: WallRect
): number | null {
  const minX = r.x - r.w / 2;
  const maxX = r.x + r.w / 2;
  const minZ = r.z - r.d / 2;
  const maxZ = r.z + r.d / 2;

  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dx) < 1e-6) {
    if (ox < minX || ox > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ox) * inv;
    let t2 = (maxX - ox) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) < 1e-6) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - oz) * inv;
    let t2 = (maxZ - oz) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin >= 0 && tmin <= maxDist ? tmin : null;
}

function rayIntersectsCircle(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  maxDist: number,
  cx: number,
  cz: number,
  radius: number
): number | null {
  const fx = ox - cx;
  const fz = oz - cz;
  const b = 2 * (fx * dx + fz * dz);
  const c = fx * fx + fz * fz - radius * radius;
  let disc = b * b - 4 * c;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const t = (-b - disc) / 2;
  if (t >= 0 && t <= maxDist) return t;
  return null;
}

export class FpsMatchEngine {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private config: MatchConfig;

  private width = 1280;
  private height = 720;
  private dpr = 1;

  // Map data
  private arenaRadius = 56;
  private walls: WallRect[] = [];
  private roads: RoadStrip[] = [];
  private allySpawns: Array<{ x: number; z: number }> = [];
  private enemySpawns: Array<{ x: number; z: number }> = [];
  private domZones: DomZone2D[] = [];
  private zombieStations: Station2D[] = [];
  private lootEntities: Loot2D[] = [];
  private groundPattern: CanvasPattern | null = null;
  private groundBaseColor = '#8f7d63';

  // Camera
  private camX = 0;
  private camZ = 0;
  private camZoom = 1.0;
  private shakeMag = 0;

  // Player state
  private playerX = 0;
  private playerZ = 0;
  private playerYaw = -Math.PI / 2;
  private playerWalkPhase = 0;
  private playerMuzzleFlash = 0;
  private playerRecoil = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashVx = 0;
  private dashVz = 0;

  private hp = 100;
  private maxHp = 100;
  private armor = 0;
  private maxArmor = 150;
  private armorPlates = 0;
  private regenDelay = 0;

  // Weapons
  private activeSlot: WeaponSlot = 'primary';
  private primaryWeaponId: string;
  private primarySkinId: string;
  private secondaryWeaponId: string;
  private secondarySkinId: string;
  private ammoState: Record<WeaponSlot, { mag: number; magSize: number; reserve: number }> = {
    primary: { mag: 30, magSize: 30, reserve: 150 },
    secondary: { mag: 12, magSize: 12, reserve: 72 },
  };
  private fireCooldown = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1.8;
  private isAds = false;
  private grenades = 2;

  // Match scoring
  private kills = 0;
  private deaths = 0;
  private headshots = 0;
  private streak = 0;
  private uavReady = false;
  private uavTimer = 0;
  private airstrikeReady = false;
  private allyScore = 0;
  private enemyScore = 0;
  private scoreLimit = 30;
  private timeRemaining = 240;

  // Zombies
  private zombieWave = 1;
  private zombiesToSpawn = 0;
  private zombieSpawnTimer = 0;
  private zombiePoints = 600;
  private hasJuggernog = false;
  private isPackAPunched = false;

  // Battle Royale
  private brTotal = 20;
  private brStormRadius = 115;
  private brTargetStormRadius = 78;
  private brStormPhase = 1;
  private brStormTimer = 25;
  private brAirdropTimer = 24;

  // Entities & FX
  private actors: Actor[] = [];
  private tracers: BulletTracer[] = [];
  private particles: Particle[] = [];
  private shells: ShellCasing[] = [];
  private activeGrenades: Grenade2D[] = [];
  private shockwaves: Shockwave[] = [];
  private scorches: ScorchMark[] = [];

  // Touch / Swipe Controls (multi-touch safe for mobile & tablets)
  private moveTouchId: number | null = null;
  private moveOriginX = 0;
  private moveOriginY = 0;
  private moveCurrX = 0;
  private moveCurrY = 0;
  private moveVecX = 0;
  private moveVecZ = 0;
  private moveMagnitude = 0;
  private moveStartTime = 0;
  private aimTouchId: number | null = null;
  private aimLastX = 0;
  private aimLastY = 0;
  private aimTouchActive = false;
  private aimUsingSwipe = false;
  private autoRun = false;

  // Input
  private keys: Record<string, boolean> = {};
  private mouseScreenX = 640;
  private mouseScreenY = 360;
  private mouseFireDown = false;
  private paused = false;
  private matchEnded = false;

  // HUD feedback
  private hitMarkerTimer = 0;
  private hitMarkerHeadshot = false;
  private hitMarkerKill = false;
  private damageFlash = 0;
  private bannerText = '';
  private bannerSub = '';
  private bannerTimer = 0;
  private killFeed: KillFeedItem[] = [];
  private killFeedCounter = 1;
  private interactPrompt: InteractPrompt | null = null;
  private nearStationId: string | null = null;
  private nearLootId: string | null = null;

  // Loop
  private disposed = false;
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudThrottle = 0;

  constructor(container: HTMLElement, config: MatchConfig) {
    this.container = container;
    this.config = config;

    this.canvas = document.createElement('canvas');
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.cursor = 'crosshair';
    this.canvas.style.touchAction = 'none';
    this.canvas.style.userSelect = 'none';
    container.innerHTML = '';
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;

    this.primaryWeaponId = config.loadout.primaryWeaponId;
    this.primarySkinId = config.loadout.primarySkinId;
    this.secondaryWeaponId = config.loadout.secondaryWeaponId;
    this.secondarySkinId = config.loadout.secondarySkinId;

    if (config.loadout.perkId === 'toughness') {
      this.maxHp = 120;
      this.hp = 120;
    }

    this.resize();
    this.initAmmoFromLoadout();
    this.buildMapLayout(config.mapId);
    this.groundPattern = this.createGroundPattern(config.mapId);
    this.setupMode();
    this.bindEvents();

    this.lastTime = performance.now();
    this.pushHud();
    this.loop(this.lastTime);
  }

  private createGroundPattern(mapId: MapId): CanvasPattern | null {
    const off = document.createElement('canvas');
    off.width = 256;
    off.height = 256;
    const g = off.getContext('2d')!;

    if (mapId === 'firing_range' || mapId === 'nuketown' || mapId === 'crossfire') {
      this.groundBaseColor = mapId === 'crossfire' ? '#b8976e' : '#a89270';
      g.fillStyle = this.groundBaseColor;
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1600; i++) {
        const x = (i * 73 + 17) % 256;
        const y = (i * 113 + 31) % 256;
        g.fillStyle =
          i % 4 === 0
            ? 'rgba(255,244,218,0.14)'
            : i % 4 === 1
            ? 'rgba(72,54,32,0.16)'
            : 'rgba(130,108,76,0.14)';
        g.fillRect(x, y, 3, 2);
      }
      // Subtle tire tracks / grit lines
      g.strokeStyle = 'rgba(70, 52, 32, 0.08)';
      g.lineWidth = 2;
      for (let y = 16; y < 256; y += 64) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(256, y + 6);
        g.stroke();
      }
    } else if (mapId === 'shipment' || mapId === 'killhouse') {
      this.groundBaseColor = mapId === 'shipment' ? '#49525d' : '#646c75';
      g.fillStyle = this.groundBaseColor;
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(18,22,28,0.22)';
      g.lineWidth = 2;
      g.strokeRect(0, 0, 128, 128);
      g.strokeRect(128, 0, 128, 128);
      g.strokeRect(0, 128, 128, 128);
      g.strokeRect(128, 128, 128, 128);
      for (let i = 0; i < 1100; i++) {
        const x = (i * 61) % 256;
        const y = (i * 97) % 256;
        g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
        g.fillRect(x, y, 2, 2);
      }
    } else if (mapId === 'swamp_outpost') {
      this.groundBaseColor = '#1c2b26';
      g.fillStyle = this.groundBaseColor;
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 400; i++) {
        const x = (i * 47) % 256;
        const y = (i * 89) % 256;
        g.fillStyle = i % 2 === 0 ? 'rgba(38, 72, 58, 0.28)' : 'rgba(8, 16, 14, 0.35)';
        g.fillRect(x, y, 10, 5);
      }
    } else if (mapId === 'bunker_lab') {
      this.groundBaseColor = '#2b282d';
      g.fillStyle = this.groundBaseColor;
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(0,0,0,0.32)';
      g.lineWidth = 2;
      for (let x = 0; x < 256; x += 64) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, 256);
        g.stroke();
      }
      for (let y = 0; y < 256; y += 64) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(256, y);
        g.stroke();
      }
    } else {
      // Isolated BR Island grass
      this.groundBaseColor = '#4b663f';
      g.fillStyle = this.groundBaseColor;
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1400; i++) {
        const x = (i * 53 + 11) % 256;
        const y = (i * 97 + 7) % 256;
        g.fillStyle = i % 3 === 0 ? '#5c7a4c' : '#3d5432';
        g.fillRect(x, y, 3, 5);
      }
    }

    return this.ctx.createPattern(off, 'repeat');
  }

  private buildMapLayout(mapId: MapId): void {
    const def = getMapById(mapId);
    this.arenaRadius = def.arenaRadius;
    this.walls = [];
    this.roads = [];
    this.allySpawns = [];
    this.enemySpawns = [];
    this.domZones = [];
    this.zombieStations = [];
    this.lootEntities = [];

    if (mapId === 'firing_range') {
      this.roads.push(
        { x: 0, z: 0, w: 12, d: 98, kind: 'asphalt' },
        { x: 0, z: 0, w: 96, d: 10, kind: 'asphalt' },
        { x: -22, z: -22, w: 18, d: 9, kind: 'pad' },
        { x: -22, z: 22, w: 18, d: 9, kind: 'pad' }
      );
      this.walls.push(
        // Control Tower
        { x: -1, z: -1, w: 5.5, d: 5.5, kind: 'tower', label: 'TOWER', solid: true, blocksBullets: true },
        // Concrete Barracks
        { x: 25, z: -22, w: 15, d: 9.5, kind: 'concrete', label: 'BARRACKS A', solid: true, blocksBullets: true },
        { x: 24, z: 22, w: 14, d: 9, kind: 'concrete', label: 'BARRACKS B', solid: true, blocksBullets: true },
        // Shooting bay dividers & containers
        { x: 15, z: 2, w: 3.2, d: 8.5, kind: 'container_rust', solid: true, blocksBullets: true },
        { x: -18, z: 22, w: 8.5, d: 3.2, kind: 'container_yellow', solid: true, blocksBullets: true },
        // Armored Humvees
        { x: 4.5, z: -13, w: 2.8, d: 5.6, kind: 'humvee', solid: true, blocksBullets: true },
        { x: -8, z: 12, w: 2.8, d: 5.6, kind: 'humvee', solid: true, blocksBullets: true },
        // Sandbag Bunkers
        { x: 0, z: -28, w: 8.5, d: 1.4, kind: 'sandbag', solid: true, blocksBullets: true },
        { x: 0, z: 28, w: 8.5, d: 1.4, kind: 'sandbag', solid: true, blocksBullets: true },
        { x: 9, z: -1, w: 1.4, d: 6.5, kind: 'sandbag', solid: true, blocksBullets: true },
        { x: -11, z: -10, w: 6.0, d: 1.4, kind: 'sandbag', solid: true, blocksBullets: true },
        { x: 11, z: 12, w: 6.2, d: 1.4, kind: 'sandbag', solid: true, blocksBullets: true },
        { x: -24, z: -22, w: 2.4, d: 1.4, kind: 'wood', solid: true, blocksBullets: true },
        { x: -18, z: -22, w: 2.4, d: 1.4, kind: 'wood', solid: true, blocksBullets: true },
        { x: -26, z: 6, w: 5.2, d: 1.4, kind: 'sandbag', solid: true, blocksBullets: true },
        // Oil Drums & Crates
        { x: 8, z: -22, w: 1.4, d: 1.4, kind: 'barrel', solid: true, blocksBullets: true },
        { x: -9, z: -28, w: 1.4, d: 1.4, kind: 'barrel', solid: true, blocksBullets: true },
        { x: 13, z: 18, w: 1.4, d: 1.4, kind: 'barrel', solid: true, blocksBullets: true },
        { x: -12, z: 24, w: 1.4, d: 1.4, kind: 'barrel', solid: true, blocksBullets: true },
        // Outer perimeter walls
        { x: 0, z: -50, w: 104, d: 2, kind: 'sandbag', solid: true, blocksBullets: true },
        { x: 0, z: 50, w: 104, d: 2, kind: 'sandbag', solid: true, blocksBullets: true },
        { x: -50, z: 0, w: 2, d: 104, kind: 'sandbag', solid: true, blocksBullets: true },
        { x: 50, z: 0, w: 2, d: 104, kind: 'sandbag', solid: true, blocksBullets: true }
      );
      this.allySpawns = [{ x: -14, z: -40 }, { x: 0, z: -41 }, { x: 14, z: -38 }];
      this.enemySpawns = [{ x: -14, z: 40 }, { x: 0, z: 41 }, { x: 14, z: 38 }];
      this.domZones = [
        { label: 'A', x: -1, z: -32, owner: 'neutral', progress: 0 },
        { label: 'B', x: 6, z: 1, owner: 'neutral', progress: 0 },
        { label: 'C', x: 0, z: 32, owner: 'neutral', progress: 0 },
      ];
    } else if (mapId === 'nuketown') {
      this.roads.push({ x: 0, z: 0, w: 72, d: 20, kind: 'asphalt' });
      this.walls.push(
        { x: -4, z: -22, w: 14, d: 9, kind: 'house_mint', label: 'NORTH HOUSE', solid: true, blocksBullets: true },
        { x: 4, z: 22, w: 14, d: 9, kind: 'house_yellow', label: 'SOUTH HOUSE', solid: true, blocksBullets: true },
        { x: -3.5, z: 0.5, w: 3.1, d: 9.8, kind: 'bus', solid: true, blocksBullets: true },
        { x: 8, z: -2, w: 2.8, d: 6.4, kind: 'truck', solid: true, blocksBullets: true },
        { x: -15, z: -6, w: 2.8, d: 2.8, kind: 'crate', solid: true, blocksBullets: true },
        { x: 16, z: 7, w: 2.8, d: 2.8, kind: 'crate', solid: true, blocksBullets: true },
        { x: 0, z: -40, w: 80, d: 1.8, kind: 'concrete', solid: true, blocksBullets: true },
        { x: 0, z: 40, w: 80, d: 1.8, kind: 'concrete', solid: true, blocksBullets: true },
        { x: -38, z: 0, w: 1.8, d: 82, kind: 'concrete', solid: true, blocksBullets: true },
        { x: 38, z: 0, w: 1.8, d: 82, kind: 'concrete', solid: true, blocksBullets: true }
      );
      this.allySpawns = [{ x: -18, z: -32 }, { x: 0, z: -34 }, { x: 16, z: -32 }];
      this.enemySpawns = [{ x: -16, z: 32 }, { x: 2, z: 34 }, { x: 18, z: 32 }];
      this.domZones = [
        { label: 'A', x: -16, z: -20, owner: 'neutral', progress: 0 },
        { label: 'B', x: 2, z: 6, owner: 'neutral', progress: 0 },
        { label: 'C', x: 16, z: 20, owner: 'neutral', progress: 0 },
      ];
    } else if (mapId === 'shipment') {
      this.walls.push(
        { x: -9, z: 0, w: 3.1, d: 7.8, kind: 'container_red', solid: true, blocksBullets: true },
        { x: 9, z: 0, w: 3.1, d: 7.8, kind: 'container_blue', solid: true, blocksBullets: true },
        { x: 0, z: -10, w: 7.8, d: 3.1, kind: 'container_yellow', solid: true, blocksBullets: true },
        { x: 0, z: 10, w: 7.8, d: 3.1, kind: 'container_rust', solid: true, blocksBullets: true },
        { x: -18, z: -17, w: 7.2, d: 3.1, kind: 'container_rust', solid: true, blocksBullets: true },
        { x: 18, z: -17, w: 7.2, d: 3.1, kind: 'container_red', solid: true, blocksBullets: true },
        { x: -18, z: 17, w: 7.2, d: 3.1, kind: 'container_yellow', solid: true, blocksBullets: true },
        { x: 18, z: 17, w: 7.2, d: 3.1, kind: 'container_blue', solid: true, blocksBullets: true },
        { x: 0, z: 0, w: 2.5, d: 2.5, kind: 'crate', solid: true, blocksBullets: true },
        { x: 0, z: -31, w: 66, d: 1.8, kind: 'concrete', solid: true, blocksBullets: true },
        { x: 0, z: 31, w: 66, d: 1.8, kind: 'concrete', solid: true, blocksBullets: true },
        { x: -31, z: 0, w: 1.8, d: 64, kind: 'concrete', solid: true, blocksBullets: true },
        { x: 31, z: 0, w: 1.8, d: 64, kind: 'concrete', solid: true, blocksBullets: true }
      );
      this.allySpawns = [{ x: -24, z: -24 }, { x: 24, z: -24 }, { x: 0, z: -26 }];
      this.enemySpawns = [{ x: -24, z: 24 }, { x: 24, z: 24 }, { x: 0, z: 26 }];
      this.domZones = [
        { label: 'A', x: -14, z: -14, owner: 'neutral', progress: 0 },
        { label: 'B', x: 0, z: -4, owner: 'neutral', progress: 0 },
        { label: 'C', x: 14, z: 14, owner: 'neutral', progress: 0 },
      ];
    } else if (mapId === 'killhouse') {
      this.walls.push(
        { x: 0, z: 0, w: 5.5, d: 5.5, kind: 'tower', label: 'TOWER', solid: true, blocksBullets: true },
        { x: -14, z: -12, w: 9, d: 1.2, kind: 'wood', solid: true, blocksBullets: true },
        { x: 14, z: -12, w: 9, d: 1.2, kind: 'wood', solid: true, blocksBullets: true },
        { x: -14, z: 12, w: 9, d: 1.2, kind: 'wood', solid: true, blocksBullets: true },
        { x: 14, z: 12, w: 9, d: 1.2, kind: 'wood', solid: true, blocksBullets: true },
        { x: 0, z: -14, w: 7.5, d: 1.4, kind: 'sandbag', solid: true, blocksBullets: true },
        { x: 0, z: 14, w: 7.5, d: 1.4, kind: 'sandbag', solid: true, blocksBullets: true },
        { x: -24, z: 0, w: 3.2, d: 8.2, kind: 'container_yellow', solid: true, blocksBullets: true },
        { x: 24, z: 0, w: 3.2, d: 8.2, kind: 'container_blue', solid: true, blocksBullets: true },
        { x: 0, z: -38, w: 78, d: 2, kind: 'concrete', solid: true, blocksBullets: true },
        { x: 0, z: 38, w: 78, d: 2, kind: 'concrete', solid: true, blocksBullets: true },
        { x: -38, z: 0, w: 2, d: 78, kind: 'concrete', solid: true, blocksBullets: true },
        { x: 38, z: 0, w: 2, d: 78, kind: 'concrete', solid: true, blocksBullets: true }
      );
      this.allySpawns = [{ x: -20, z: -30 }, { x: 0, z: -30 }, { x: 20, z: -30 }];
      this.enemySpawns = [{ x: -20, z: 30 }, { x: 0, z: 30 }, { x: 20, z: 30 }];
      this.domZones = [
        { label: 'A', x: 0, z: -22, owner: 'neutral', progress: 0 },
        { label: 'B', x: 8, z: 0, owner: 'neutral', progress: 0 },
        { label: 'C', x: 0, z: 22, owner: 'neutral', progress: 0 },
      ];
    } else if (mapId === 'crossfire') {
      this.roads.push({ x: 0, z: 0, w: 18, d: 108, kind: 'asphalt' });
      this.walls.push(
        { x: -18, z: -30, w: 12, d: 14, kind: 'sandstone', solid: true, blocksBullets: true },
        { x: -18, z: -6, w: 11, d: 13, kind: 'sandstone', solid: true, blocksBullets: true },
        { x: -18, z: 20, w: 12, d: 14, kind: 'sandstone', solid: true, blocksBullets: true },
        { x: 18, z: -26, w: 12, d: 14, kind: 'sandstone', solid: true, blocksBullets: true },
        { x: 18, z: 2, w: 11, d: 13, kind: 'sandstone', solid: true, blocksBullets: true },
        { x: 18, z: 28, w: 12, d: 13, kind: 'sandstone', solid: true, blocksBullets: true },
        { x: -3.5, z: -18, w: 2.8, d: 6.2, kind: 'truck', solid: true, blocksBullets: true },
        { x: 3.5, z: 2, w: 3.1, d: 9.8, kind: 'bus', solid: true, blocksBullets: true },
        { x: -4, z: 22, w: 2.8, d: 5.5, kind: 'humvee', solid: true, blocksBullets: true },
        { x: 0, z: -52, w: 96, d: 2, kind: 'sandstone', solid: true, blocksBullets: true },
        { x: 0, z: 52, w: 96, d: 2, kind: 'sandstone', solid: true, blocksBullets: true },
        { x: -44, z: 0, w: 2, d: 106, kind: 'sandstone', solid: true, blocksBullets: true },
        { x: 44, z: 0, w: 2, d: 106, kind: 'sandstone', solid: true, blocksBullets: true }
      );
      this.allySpawns = [{ x: -6, z: -44 }, { x: 6, z: -44 }];
      this.enemySpawns = [{ x: -6, z: 44 }, { x: 6, z: 44 }];
      this.domZones = [
        { label: 'A', x: 0, z: -32, owner: 'neutral', progress: 0 },
        { label: 'B', x: -3, z: -2, owner: 'neutral', progress: 0 },
        { label: 'C', x: 0, z: 32, owner: 'neutral', progress: 0 },
      ];
    } else if (mapId === 'swamp_outpost' || mapId === 'bunker_lab') {
      const isSwamp = mapId === 'swamp_outpost';
      if (isSwamp) {
        this.roads.push(
          { x: 0, z: 0, w: 7, d: 76, kind: 'wood_path' },
          { x: 0, z: 0, w: 76, d: 7, kind: 'wood_path' },
          { x: 0, z: 0, w: 14, d: 14, kind: 'wood_path' }
        );
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const rad = 34 + (i % 3) * 6;
          this.walls.push({
            x: Math.cos(a) * rad,
            z: Math.sin(a) * rad,
            w: 3.4,
            d: 3.4,
            kind: 'tree',
            solid: true,
            blocksBullets: false,
          });
        }
      } else {
        this.walls.push(
          { x: -12, z: -12, w: 2.8, d: 2.8, kind: 'concrete', solid: true, blocksBullets: true },
          { x: 12, z: -12, w: 2.8, d: 2.8, kind: 'concrete', solid: true, blocksBullets: true },
          { x: -12, z: 12, w: 2.8, d: 2.8, kind: 'concrete', solid: true, blocksBullets: true },
          { x: 12, z: 12, w: 2.8, d: 2.8, kind: 'concrete', solid: true, blocksBullets: true },
          { x: -14, z: 0, w: 7, d: 1.5, kind: 'concrete', solid: true, blocksBullets: true },
          { x: 14, z: 0, w: 7, d: 1.5, kind: 'concrete', solid: true, blocksBullets: true }
        );
      }
      this.walls.push(
        { x: 0, z: -42, w: 88, d: 2, kind: 'concrete', solid: true, blocksBullets: true },
        { x: 0, z: 42, w: 88, d: 2, kind: 'concrete', solid: true, blocksBullets: true },
        { x: -42, z: 0, w: 2, d: 86, kind: 'concrete', solid: true, blocksBullets: true },
        { x: 42, z: 0, w: 2, d: 86, kind: 'concrete', solid: true, blocksBullets: true }
      );
      this.zombieStations = [
        { id: 'ammo', kind: 'ammo', label: 'Refill Ammo', cost: 500, x: -7, z: -7 },
        { id: 'mystery', kind: 'mystery_box', label: 'Mystery Box (Random Mythic)', cost: 950, x: 16, z: -14 },
        { id: 'jug', kind: 'juggernog', label: 'Juggernog (+100 Max HP)', cost: 1500, x: -16, z: 14 },
        { id: 'pap', kind: 'pack_a_punch', label: 'Pack-a-Punch (2x Damage)', cost: 2500, x: 16, z: 16 },
      ];
      this.allySpawns = [{ x: 0, z: 0 }];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        this.enemySpawns.push({ x: Math.cos(a) * 32, z: Math.sin(a) * 32 });
      }
    } else {
      // Isolated Battle Royale Island
      this.roads.push(
        { x: 0, z: 0, w: 12, d: 180, kind: 'asphalt' },
        { x: 0, z: 0, w: 180, d: 12, kind: 'asphalt' }
      );
      this.walls.push(
        { x: -13, z: -14, w: 14, d: 7, kind: 'concrete', label: 'HANGAR 1', solid: true, blocksBullets: true },
        { x: 13, z: 14, w: 14, d: 7, kind: 'concrete', label: 'HANGAR 2', solid: true, blocksBullets: true },
        { x: -15, z: 8, w: 3.2, d: 8, kind: 'container_red', solid: true, blocksBullets: true },
        { x: 15, z: -8, w: 3.2, d: 8, kind: 'container_blue', solid: true, blocksBullets: true },
        { x: 0, z: -64, w: 12, d: 8, kind: 'tower', label: 'RADAR RIDGE', solid: true, blocksBullets: true },
        { x: 60, z: -14, w: 9, d: 4, kind: 'container_yellow', solid: true, blocksBullets: true },
        { x: -60, z: 16, w: 10, d: 8, kind: 'wood', solid: true, blocksBullets: true },
        { x: 10, z: 62, w: 11, d: 8, kind: 'sandstone', solid: true, blocksBullets: true },
        { x: -46, z: -48, w: 8, d: 3.2, kind: 'container_rust', solid: true, blocksBullets: true },
        { x: 48, z: 48, w: 10, d: 7, kind: 'concrete', solid: true, blocksBullets: true },
        { x: -6, z: 0, w: 2.8, d: 5.5, kind: 'humvee', solid: true, blocksBullets: true }
      );
      for (let i = 0; i < 48; i++) {
        const ang = i * 2.39996;
        const rad = 28 + Math.sqrt(i / 48) * 76;
        this.walls.push({
          x: Math.cos(ang) * rad,
          z: Math.sin(ang) * rad,
          w: 3.2,
          d: 3.2,
          kind: i % 3 === 0 ? 'rock' : 'tree',
          solid: true,
          blocksBullets: i % 3 === 0,
        });
      }
      this.allySpawns = [{ x: 0, z: 0 }];
      for (let i = 0; i < 20; i++) {
        const ang = (i / 20) * Math.PI * 2;
        const rad = 32 + (i % 3) * 26;
        this.enemySpawns.push({ x: Math.cos(ang) * rad, z: Math.sin(ang) * rad });
      }
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + 0.25;
        const rad = 16 + (i % 4) * 22;
        const w = WEAPONS[i % 6];
        const sk = WEAPON_SKINS[i % WEAPON_SKINS.length];
        this.lootEntities.push({
          id: `loot_${i}`,
          x: Math.cos(ang) * rad,
          z: Math.sin(ang) * rad,
          isAirdrop: false,
          collected: false,
          weaponId: w.id,
          skinId: sk.id,
        });
      }
    }
  }

  private initAmmoFromLoadout(): void {
    const pDef = getWeaponById(this.primaryWeaponId);
    const pStats = computeWeaponStats(pDef, this.config.loadout.primaryAttachments);
    const sDef = getWeaponById(this.secondaryWeaponId);
    this.ammoState = {
      primary: { mag: pStats.magSize, magSize: pStats.magSize, reserve: pStats.magSize * 5 },
      secondary: { mag: sDef.magSize, magSize: sDef.magSize, reserve: sDef.reserveAmmo },
    };
  }

  private getActiveWeaponComputed() {
    const isPrim = this.activeSlot === 'primary';
    const wId = isPrim ? this.primaryWeaponId : this.secondaryWeaponId;
    const def = getWeaponById(wId);
    const base = isPrim
      ? computeWeaponStats(def, this.config.loadout.primaryAttachments)
      : {
          display: def.displayStats,
          damage: def.baseDamage,
          magSize: def.magSize,
          reloadTime: def.reloadTime,
          recoilPitch: def.recoilPitch,
          spreadHip: def.spreadHip,
          spreadAds: def.spreadAds,
          rangeMeters: def.rangeMeters,
          adsFov: def.adsFov,
          moveSpeedMult: def.moveSpeedMult,
          suppressed: false,
          hasLaser: false,
        };
    if (this.isPackAPunched && isPrim) base.damage = Math.round(base.damage * 2);
    if (this.config.loadout.perkId === 'ghost') base.reloadTime *= 0.82;
    return { def, stats: base, skinId: isPrim ? this.primarySkinId : this.secondarySkinId };
  }

  private setupMode(): void {
    const sp = this.allySpawns[0] || { x: 0, z: 0 };
    this.playerX = sp.x;
    this.playerZ = sp.z;
    this.camX = sp.x;
    this.camZ = sp.z;
    this.actors = [];

    if (this.config.mode === 'multiplayer') {
      const sub = this.config.mpSubMode;
      this.scoreLimit = sub === 'domination' ? 100 : sub === 'ffa' ? 20 : 30;
      this.timeRemaining = 240;
      this.showBanner(
        sub === 'domination' ? 'DOMINATION' : sub === 'ffa' ? 'FREE-FOR-ALL' : 'TEAM DEATHMATCH',
        sub === 'domination'
          ? 'Capture & hold Zones A, B, and C'
          : `First to ${this.scoreLimit} eliminations wins`
      );
      const allyCount = sub === 'ffa' ? 0 : 4;
      const enemyCount = sub === 'ffa' ? 7 : 5;
      for (let i = 0; i < allyCount; i++) this.spawnBot(`ally_${i}`, 'ally', i);
      for (let i = 0; i < enemyCount; i++) this.spawnBot(`enemy_${i}`, 'enemy', i + 5);
    } else if (this.config.mode === 'zombies') {
      this.zombieWave = 1;
      this.zombiePoints = 600;
      this.startZombieWave(1);
    } else {
      this.brTotal = 20;
      this.armor = 100;
      this.armorPlates = 2;
      this.brStormRadius = 115;
      this.brTargetStormRadius = 78;
      this.brStormPhase = 1;
      this.brStormTimer = 25;
      this.timeRemaining = 420;
      for (let i = 0; i < this.brTotal - 1; i++) this.spawnBot(`br_${i}`, 'enemy', i);
      this.showBanner('BATTLE ROYALE', '20 Operators · Loot Crates · Stay Inside the Safe Zone');
    }
  }

  private spawnBot(id: string, team: 'ally' | 'enemy', seed: number): void {
    const spawns = team === 'ally' ? this.allySpawns : this.enemySpawns;
    const sp = spawns[seed % spawns.length] || { x: 10, z: 10 };
    const wDef = WEAPONS[seed % 5];
    const wSkin = WEAPON_SKINS[(seed * 2) % WEAPON_SKINS.length];
    const opSkin = OPERATOR_SKINS[seed % OPERATOR_SKINS.length];
    const x = sp.x + (Math.random() - 0.5) * 6;
    const z = sp.z + (Math.random() - 0.5) * 6;

    this.actors.push({
      id,
      name: BOT_CALLSIGNS[seed % BOT_CALLSIGNS.length],
      team,
      x,
      z,
      yaw: 0,
      hp: this.config.mode === 'battle_royale' ? 130 : 95,
      maxHp: this.config.mode === 'battle_royale' ? 130 : 95,
      alive: true,
      respawnTimer: 0,
      shootCooldown: 0.5 + Math.random() * 0.9,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 1.4,
      waypointX: (Math.random() * 2 - 1) * this.arenaRadius * 0.7,
      waypointZ: (Math.random() * 2 - 1) * this.arenaRadius * 0.7,
      weaponId: wDef.id,
      weaponSkinId: wSkin.id,
      weaponName: wDef.name,
      operatorSkinId: opSkin.id,
      walkPhase: Math.random() * 6,
      damage: this.config.mode === 'battle_royale' ? 9 : 8,
      speed: 5.4 + (seed % 3) * 0.5,
      muzzleFlash: 0,
      hitFlash: 0,
      recoil: 0,
    });
  }

  private startZombieWave(wave: number): void {
    this.zombieWave = wave;
    this.zombiesToSpawn = 6 + wave * 3;
    this.zombieSpawnTimer = 1.1;
    this.showBanner(`WAVE ${wave}`, `${this.zombiesToSpawn} Undead incoming — defend the perimeter`);
  }

  private spawnZombie(): void {
    const roll = Math.random();
    const variant: 'walker' | 'runner' | 'brute' =
      this.zombieWave >= 3 && roll > 0.82
        ? 'brute'
        : this.zombieWave >= 2 && roll > 0.48
        ? 'runner'
        : 'walker';
    const sp = this.enemySpawns[Math.floor(Math.random() * this.enemySpawns.length)];
    const baseHp = variant === 'brute' ? 220 : variant === 'runner' ? 75 : 95;
    const scaledHp = Math.round(baseHp * (1 + (this.zombieWave - 1) * 0.22));
    this.actors.push({
      id: `z_${Date.now()}_${Math.random()}`,
      name: variant === 'brute' ? 'Armored Brute' : variant === 'runner' ? 'Feral Runner' : 'Undead',
      team: 'zombie',
      variant,
      x: sp.x + (Math.random() - 0.5) * 5,
      z: sp.z + (Math.random() - 0.5) * 5,
      yaw: 0,
      hp: scaledHp,
      maxHp: scaledHp,
      alive: true,
      respawnTimer: 0,
      shootCooldown: 0.7,
      strafeDir: 1,
      strafeTimer: 1,
      waypointX: this.playerX,
      waypointZ: this.playerZ,
      weaponId: 'karambit',
      weaponSkinId: 'standard',
      weaponName: 'Claw',
      operatorSkinId: 'milsim_ranger',
      walkPhase: Math.random() * 6,
      damage: variant === 'brute' ? 24 : 14,
      speed: variant === 'runner' ? 6.8 : variant === 'brute' ? 3.8 : 4.6 + this.zombieWave * 0.14,
      muzzleFlash: 0,
      hitFlash: 0,
      recoil: 0,
    });
  }

  private showBanner(text: string, sub = ''): void {
    this.bannerText = text;
    this.bannerSub = sub;
    this.bannerTimer = 3.0;
  }

  private pushKillFeed(
    killer: string,
    victim: string,
    weapon: string,
    headshot: boolean,
    isPlayerKiller: boolean,
    isPlayerVictim: boolean
  ): void {
    this.killFeed.unshift({
      id: this.killFeedCounter++,
      killer,
      victim,
      weapon,
      headshot,
      isPlayerKiller,
      isPlayerVictim,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 5) this.killFeed.pop();
  }

  // ==================== PUBLIC CONTROLS ====================

  public requestPointerLock(): void {
    this.paused = false;
    this.pushHud();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    this.pushHud();
  }

  public triggerFireDown(down: boolean): void {
    this.mouseFireDown = down;
    if (down) this.tryFire();
  }

  public triggerAdsToggle(): void {
    this.isAds = !this.isAds;
  }

  public triggerReload(): void {
    this.startReload();
  }

  public triggerSprintToggle(): void {
    this.autoRun = !this.autoRun;
    soundEngine.playUiClick();
  }

  public triggerDash(): void {
    if (this.dashCooldown > 0 || this.paused || this.matchEnded) return;
    let mx = 0;
    let mz = 0;
    if (this.moveMagnitude > 0.15) {
      mx = this.moveVecX;
      mz = this.moveVecZ;
    } else {
      if (this.keys['KeyW'] || this.keys['ArrowUp']) mz -= 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) mz += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;
    }
    if (mx === 0 && mz === 0) {
      mx = Math.cos(this.playerYaw);
      mz = Math.sin(this.playerYaw);
    } else {
      const l = Math.hypot(mx, mz);
      mx /= l;
      mz /= l;
    }
    this.dashVx = mx * 21;
    this.dashVz = mz * 21;
    this.dashTimer = 0.19;
    this.dashCooldown = 1.0;
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x: this.playerX,
        z: this.playerZ,
        vx: -mx * (3 + Math.random() * 4) + (Math.random() - 0.5) * 4,
        vz: -mz * (3 + Math.random() * 4) + (Math.random() - 0.5) * 4,
        size: 4 + Math.random() * 4,
        color: 'rgba(218, 200, 168, 0.55)',
        life: 0.35,
        maxLife: 0.35,
        fade: true,
        drag: 4,
      });
    }
  }

  public triggerSwapWeapon(slot?: WeaponSlot): void {
    const next: WeaponSlot = slot ?? (this.activeSlot === 'primary' ? 'secondary' : 'primary');
    if (next === this.activeSlot) return;
    this.activeSlot = next;
    this.isReloading = false;
    this.isAds = false;
    soundEngine.playUiClick();
  }

  public triggerThrowGrenade(): void {
    if (this.grenades <= 0 || this.paused || this.matchEnded) return;
    this.grenades--;
    const dx = Math.cos(this.playerYaw);
    const dz = Math.sin(this.playerYaw);
    this.activeGrenades.push({
      x: this.playerX + dx * 0.8,
      z: this.playerZ + dz * 0.8,
      vx: dx * 18,
      vz: dz * 18,
      height: 1.0,
      vzHeight: 5.8,
      fuse: 1.45,
    });
    soundEngine.playUiClick();
  }

  public triggerArmorPlate(): void {
    if (this.config.mode !== 'battle_royale' || this.armorPlates <= 0 || this.armor >= this.maxArmor) return;
    this.armorPlates--;
    this.armor = Math.min(this.maxArmor, this.armor + 50);
    soundEngine.playPickup();
    this.showBanner('ARMOR PLATE APPLIED', `Shield restored to ${Math.round(this.armor)}`);
  }

  public triggerScorestreak(): void {
    if (this.config.mode !== 'multiplayer') return;
    if (this.airstrikeReady) {
      this.airstrikeReady = false;
      soundEngine.playExplosion();
      this.shakeMag = Math.max(this.shakeMag, 14);
      this.showBanner('PREDATOR STRIKE', 'Hostile cluster eliminated');
      let hits = 0;
      for (const b of this.actors) {
        if (b.alive && b.team === 'enemy' && hits < 3) {
          this.shockwaves.push({ x: b.x, z: b.z, radius: 1, maxRadius: 9, color: '#f97316', life: 0.45 });
          this.scorches.push({ x: b.x, z: b.z, r: 3.4, life: 12 });
          this.killActor(b, 'Predator Strike', false, true);
          hits++;
        }
      }
      return;
    }
    if (this.uavReady) {
      this.uavReady = false;
      this.uavTimer = 22;
      soundEngine.playPickup();
      this.showBanner('UAV ONLINE', 'Radar sweep active for 22s');
    }
  }

  public triggerInteract(): void {
    if (this.nearStationId) {
      const st = this.zombieStations.find((s) => s.id === this.nearStationId);
      if (!st) return;
      if (this.zombiePoints < st.cost) {
        this.showBanner('NEED MORE POINTS', `${st.cost} PTS required`);
        return;
      }
      this.zombiePoints -= st.cost;
      soundEngine.playPickup();
      if (st.kind === 'ammo') {
        this.ammoState.primary.mag = this.ammoState.primary.magSize;
        this.ammoState.primary.reserve = this.ammoState.primary.magSize * 6;
        this.showBanner('MAX AMMO', 'All magazines replenished');
      } else if (st.kind === 'juggernog') {
        this.hasJuggernog = true;
        this.maxHp = 200;
        this.hp = 200;
        this.showBanner('JUGGERNOG EQUIPPED', 'Maximum health boosted to 200');
      } else if (st.kind === 'pack_a_punch') {
        this.isPackAPunched = true;
        this.primarySkinId = 'glorious_blaze';
        this.ammoState.primary.magSize = Math.round(this.ammoState.primary.magSize * 1.6);
        this.ammoState.primary.mag = this.ammoState.primary.magSize;
        this.ammoState.primary.reserve = this.ammoState.primary.magSize * 6;
        this.showBanner('PACK-A-PUNCHED!', 'Glorious Blaze 2x Damage Activated');
      } else if (st.kind === 'mystery_box') {
        const primaries = WEAPONS.filter((w) => w.slot === 'primary');
        const pick = primaries[Math.floor(Math.random() * primaries.length)];
        const specials = WEAPON_SKINS.filter((s) => s.rarity === 'Mythic' || s.rarity === 'Legendary');
        const sk = specials[Math.floor(Math.random() * specials.length)];
        this.primaryWeaponId = pick.id;
        this.primarySkinId = sk.id;
        this.activeSlot = 'primary';
        this.initAmmoFromLoadout();
        this.showBanner('MYSTERY BOX', `${pick.name} — ${sk.name}`);
      }
      return;
    }

    if (this.nearLootId) {
      const loot = this.lootEntities.find((l) => l.id === this.nearLootId && !l.collected);
      if (!loot) return;
      loot.collected = true;
      soundEngine.playPickup();
      if (loot.isAirdrop) {
        this.armor = this.maxArmor;
        this.armorPlates = Math.min(5, this.armorPlates + 3);
        this.grenades = Math.min(4, this.grenades + 2);
        this.primaryWeaponId = this.config.loadout.primaryWeaponId;
        this.primarySkinId = this.config.loadout.primarySkinId;
        this.initAmmoFromLoadout();
        this.showBanner('AIRDROP SECURED', 'Custom Loadout + Level 3 Armor');
      } else {
        this.armorPlates = Math.min(5, this.armorPlates + 1);
        this.hp = Math.min(this.maxHp, this.hp + 25);
        this.ammoState.primary.reserve += this.ammoState.primary.magSize * 2;
        if (loot.weaponId && loot.skinId && Math.random() > 0.45) {
          this.primaryWeaponId = loot.weaponId;
          this.primarySkinId = loot.skinId;
          this.initAmmoFromLoadout();
          this.showBanner('LOOT ACQUIRED', `${getWeaponById(loot.weaponId).name} (${getWeaponSkinById(loot.skinId).name})`);
        } else {
          this.showBanner('SUPPLIES LOOTED', '+1 Armor Plate · +25 HP · Ammo');
        }
      }
    }
  }

  // ==================== EVENTS ====================

  private bindEvents(): void {
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    this.canvas.addEventListener('touchstart', this.onTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this.onTouchEnd, { passive: false });
    this.canvas.addEventListener('touchcancel', this.onTouchEnd, { passive: false });
  }

  private resize = (): void => {
    this.width = this.container.clientWidth || window.innerWidth;
    this.height = this.container.clientHeight || window.innerHeight;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  private onContextMenu = (e: MouseEvent): void => e.preventDefault();

  private onMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
    this.aimUsingSwipe = false;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.paused || this.matchEnded) return;
    if (e.button === 0) {
      this.mouseFireDown = true;
      this.tryFire();
    } else if (e.button === 2) {
      this.isAds = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseFireDown = false;
    if (e.button === 2) this.isAds = false;
  };

  private onTouchStart = (e: TouchEvent): void => {
    if (this.paused || this.matchEnded) return;
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      const tx = t.clientX - rect.left;
      const ty = t.clientY - rect.top;
      if (tx < rect.width * 0.5 && this.moveTouchId === null) {
        this.moveTouchId = t.identifier;
        this.moveOriginX = tx;
        this.moveOriginY = ty;
        this.moveCurrX = tx;
        this.moveCurrY = ty;
        this.moveVecX = 0;
        this.moveVecZ = 0;
        this.moveMagnitude = 0;
        this.moveStartTime = performance.now();
      } else if (tx >= rect.width * 0.5 && this.aimTouchId === null) {
        this.aimTouchId = t.identifier;
        this.aimLastX = tx;
        this.aimLastY = ty;
        this.aimTouchActive = true;
        this.aimUsingSwipe = true;
        this.mouseFireDown = true;
        this.tryFire();
      }
    }
  };

  private onTouchMove = (e: TouchEvent): void => {
    if (this.paused || this.matchEnded) return;
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const maxRadius = 62;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      const tx = t.clientX - rect.left;
      const ty = t.clientY - rect.top;
      if (t.identifier === this.moveTouchId) {
        const dx = tx - this.moveOriginX;
        const dy = ty - this.moveOriginY;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(dist, maxRadius);
        const nx = dist > 0.001 ? dx / dist : 0;
        const ny = dist > 0.001 ? dy / dist : 0;
        this.moveCurrX = this.moveOriginX + nx * clamped;
        this.moveCurrY = this.moveOriginY + ny * clamped;
        this.moveVecX = nx;
        this.moveVecZ = ny;
        this.moveMagnitude = clamped / maxRadius;
      } else if (t.identifier === this.aimTouchId) {
        const dx = tx - this.aimLastX;
        const dy = ty - this.aimLastY;
        this.aimLastX = tx;
        this.aimLastY = ty;
        if (Math.hypot(dx, dy) > 1.5) {
          this.playerYaw = Math.atan2(dy, dx);
        }
      }
    }
  };

  private onTouchEnd = (e: TouchEvent): void => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.moveTouchId) {
        // Quick left-side flick triggers a tactical slide/dash!
        const elapsedMs = performance.now() - this.moveStartTime;
        if (elapsedMs < 210 && this.moveMagnitude > 0.65) {
          this.triggerDash();
        }
        this.moveTouchId = null;
        this.moveVecX = 0;
        this.moveVecZ = 0;
        this.moveMagnitude = 0;
      } else if (t.identifier === this.aimTouchId) {
        this.aimTouchId = null;
        this.aimTouchActive = false;
        this.mouseFireDown = false;
      }
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.matchEnded) return;
    this.keys[e.code] = true;
    if (e.code === 'KeyP' || e.code === 'Escape') {
      this.setPaused(!this.paused);
      return;
    }
    if (this.paused) return;
    if (e.code === 'KeyR') this.startReload();
    if (e.code === 'Digit1') this.triggerSwapWeapon('primary');
    if (e.code === 'Digit2') this.triggerSwapWeapon('secondary');
    if (e.code === 'KeyG') this.triggerThrowGrenade();
    if (e.code === 'KeyQ') this.triggerArmorPlate();
    if (e.code === 'KeyE') this.triggerScorestreak();
    if (e.code === 'KeyF') this.triggerInteract();
    if (e.code === 'Space') this.triggerDash();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  // ==================== COMBAT & PHYSICS ====================

  private startReload(): void {
    const { def, stats } = this.getActiveWeaponComputed();
    if (def.isMelee || this.isReloading) return;
    const slot = this.ammoState[this.activeSlot];
    if (slot.mag >= slot.magSize || slot.reserve <= 0) return;
    this.isReloading = true;
    this.reloadDuration = stats.reloadTime;
    this.reloadTimer = stats.reloadTime;
    this.isAds = false;
    soundEngine.playReload();
  }

  private tryFire(): void {
    if (this.paused || this.matchEnded || this.isReloading || this.fireCooldown > 0) return;
    const { def, stats, skinId } = this.getActiveWeaponComputed();
    const skin = getWeaponSkinById(skinId);
    const slot = this.ammoState[this.activeSlot];

    if (!def.isMelee && slot.mag <= 0) {
      this.startReload();
      return;
    }

    this.fireCooldown = 60 / def.rpm;
    if (!def.isMelee) {
      slot.mag--;
      if (slot.mag === 0 && slot.reserve > 0) this.startReload();
    }

    soundEngine.playShot(def.category, stats.suppressed);

    const isBlaze = skin.id === 'glorious_blaze' || skin.id === 'morningstar';
    const isDark = skin.id === 'dark_matter';
    const tracerColor = isBlaze ? '#ff9d2e' : isDark ? '#e879f9' : '#fef08a';
    const tracerGlow = isBlaze ? 'rgba(249,115,22,0.75)' : isDark ? 'rgba(192,132,252,0.7)' : 'rgba(250,204,21,0.45)';

    if (!def.isMelee) {
      this.playerMuzzleFlash = 0.07;
      this.playerRecoil = 0.24;
      this.shakeMag = Math.max(this.shakeMag, def.category === 'Sniper' ? 8.5 : def.category === 'Shotgun' ? 7 : 2.8);
      // Eject brass shell casing
      const rightX = -Math.sin(this.playerYaw);
      const rightZ = Math.cos(this.playerYaw);
      this.shells.push({
        x: this.playerX + rightX * 0.4,
        z: this.playerZ + rightZ * 0.4,
        vx: rightX * (3.2 + Math.random() * 2.2) + (Math.random() - 0.5) * 1.4,
        vz: rightZ * (3.2 + Math.random() * 2.2) + (Math.random() - 0.5) * 1.4,
        angle: Math.random() * Math.PI * 2,
        life: 6.5,
      });
      if (this.shells.length > 50) this.shells.shift();
    }

    const muzzleX = this.playerX + Math.cos(this.playerYaw) * 1.15;
    const muzzleZ = this.playerZ + Math.sin(this.playerYaw) * 1.15;
    const spread = this.isAds ? stats.spreadAds * 1.4 : stats.spreadHip * 2.2;

    let hitAny = false;
    let anyCrit = false;
    let anyKill = false;

    for (let p = 0; p < def.pellets; p++) {
      const ang = this.playerYaw + (Math.random() - 0.5) * spread * 2;
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      const maxRange = def.isMelee ? 4.2 : Math.min(48, stats.rangeMeters);

      let bestDist = maxRange;
      let hitActor: Actor | null = null;

      // Wall raycast
      for (const w of this.walls) {
        if (!w.blocksBullets) continue;
        const d = rayIntersectsRect(muzzleX, muzzleZ, dx, dz, bestDist, w);
        if (d !== null && d < bestDist) bestDist = d;
      }

      // Enemy actor raycast
      for (const a of this.actors) {
        if (!a.alive || a.team === 'ally') continue;
        const r = a.variant === 'brute' ? 1.05 : 0.78;
        const d = rayIntersectsCircle(muzzleX, muzzleZ, dx, dz, bestDist, a.x, a.z, r);
        if (d !== null && d < bestDist) {
          bestDist = d;
          hitActor = a;
        }
      }

      const endX = muzzleX + dx * bestDist;
      const endZ = muzzleZ + dz * bestDist;

      if (!def.isMelee) {
        this.tracers.push({
          x1: muzzleX,
          z1: muzzleZ,
          x2: endX,
          z2: endZ,
          color: tracerColor,
          glow: tracerGlow,
          life: isBlaze ? 0.14 : 0.085,
          maxLife: isBlaze ? 0.14 : 0.085,
          width: isBlaze ? 3.2 : 2.1,
        });
      }

      if (hitActor) {
        hitAny = true;
        const isCrit = Math.random() < (this.isAds ? 0.34 : 0.18);
        if (isCrit) anyCrit = true;
        const dmg = Math.round(stats.damage * (isCrit ? def.headshotMult : 1));
        hitActor.hp -= dmg;
        hitActor.hitFlash = 0.12;
        if (this.config.mode === 'zombies') this.zombiePoints += 10;

        // Blood & Glorious Blaze ember burst on hit
        for (let i = 0; i < (isBlaze ? 8 : 4); i++) {
          this.particles.push({
            x: endX,
            z: endZ,
            vx: dx * (3 + Math.random() * 5) + (Math.random() - 0.5) * 6,
            vz: dz * (3 + Math.random() * 5) + (Math.random() - 0.5) * 6,
            size: isBlaze ? 3 + Math.random() * 3.5 : 2.5 + Math.random() * 2.5,
            color: isBlaze ? (i % 2 === 0 ? '#fbbf24' : '#f97316') : isCrit ? '#f59e0b' : '#dc2626',
            life: isBlaze ? 0.42 : 0.26,
            maxLife: isBlaze ? 0.42 : 0.26,
            fade: true,
            drag: 4,
          });
        }

        if (hitActor.hp <= 0) {
          anyKill = true;
          this.killActor(hitActor, def.name, isCrit, true);
        }
      } else if (!def.isMelee) {
        // Wall spark / dust impact
        for (let i = 0; i < (isBlaze ? 5 : 3); i++) {
          this.particles.push({
            x: endX,
            z: endZ,
            vx: -dx * (2 + Math.random() * 4) + (Math.random() - 0.5) * 5,
            vz: -dz * (2 + Math.random() * 4) + (Math.random() - 0.5) * 5,
            size: 2.2 + Math.random() * 2,
            color: isBlaze ? '#fb923c' : '#e5e7eb',
            life: 0.25,
            maxLife: 0.25,
            fade: true,
            drag: 5,
          });
        }
      }
    }

    if (hitAny) {
      this.hitMarkerTimer = 0.16;
      this.hitMarkerHeadshot = anyCrit;
      this.hitMarkerKill = anyKill;
      soundEngine.playHitmarker(anyCrit, anyKill);
    }
  }

  private killActor(actor: Actor, weaponName: string, headshot: boolean, byPlayer: boolean): void {
    if (!actor.alive) return;
    actor.alive = false;

    if (byPlayer) {
      this.kills++;
      this.streak++;
      if (headshot) this.headshots++;
      if (this.config.loadout.perkId === 'scavenger') {
        this.ammoState.primary.reserve += Math.round(this.ammoState.primary.magSize * 0.5);
      }
      this.pushKillFeed('YOU', actor.name, weaponName, headshot, true, false);

      if (this.config.mode === 'multiplayer') {
        if (this.config.mpSubMode !== 'domination') this.allyScore++;
        if (this.streak === 3) {
          this.uavReady = true;
          this.showBanner('UAV READY', 'Press E for radar sweep');
        } else if (this.streak === 5) {
          this.airstrikeReady = true;
          this.showBanner('PREDATOR STRIKE READY', 'Press E to launch airstrike');
        }
        if (this.config.mpSubMode !== 'domination' && this.allyScore >= this.scoreLimit) {
          this.finishMatch(true, 'VICTORY', `Score limit reached (${this.allyScore})`);
        }
      } else if (this.config.mode === 'zombies') {
        this.zombiePoints += headshot ? 150 : 100;
      } else if (this.getBrAliveCount() <= 1) {
        this.finishMatch(true, 'VICTORY ROYALE', 'Last Operator Standing on Isolated Island');
      }
    }

    if (this.config.mode === 'multiplayer') {
      actor.respawnTimer = 3.0;
    }
  }

  private damagePlayer(amount: number, attacker: string, weapon: string): void {
    if (this.matchEnded || this.dashTimer > 0) return; // brief i-frames on tactical slide
    this.damageFlash = 0.55;
    this.regenDelay = 4.0;
    this.shakeMag = Math.max(this.shakeMag, 4.5);
    soundEngine.playDamage();

    let rem = amount;
    if (this.armor > 0) {
      const abs = Math.min(this.armor, rem * 0.7);
      this.armor -= abs;
      rem -= abs;
    }
    this.hp -= rem;

    if (this.hp <= 0) {
      this.hp = 0;
      this.deaths++;
      this.streak = 0;
      this.pushKillFeed(attacker, 'YOU', weapon, false, false, true);

      if (this.config.mode === 'multiplayer') {
        if (this.config.mpSubMode !== 'domination') this.enemyScore++;
        if (this.config.mpSubMode !== 'domination' && this.enemyScore >= this.scoreLimit) {
          this.finishMatch(false, 'DEFEAT', 'Hostile squad reached score limit');
          return;
        }
        this.hp = this.maxHp;
        const sp = this.allySpawns[Math.floor(Math.random() * this.allySpawns.length)];
        this.playerX = sp.x;
        this.playerZ = sp.z;
        this.showBanner('RESPAWNED', `Eliminated by ${attacker}`);
      } else if (this.config.mode === 'zombies') {
        this.finishMatch(false, 'OVERRUN', `Survived until Wave ${this.zombieWave}`);
      } else {
        const place = this.getBrAliveCount();
        this.finishMatch(false, `ELIMINATED #${place}`, `Eliminated by ${attacker}`, place);
      }
    }
  }

  private getBrAliveCount(): number {
    return (this.hp > 0 ? 1 : 0) + this.actors.filter((a) => a.alive).length;
  }

  private finishMatch(victory: boolean, headline: string, subtitle: string, placement?: number): void {
    if (this.matchEnded) return;
    this.matchEnded = true;
    const xpEarned =
      this.kills * 120 +
      this.headshots * 60 +
      (victory ? 800 : 250) +
      (this.config.mode === 'zombies' ? this.zombieWave * 180 : 0);

    this.config.onMatchEnd({
      victory,
      headline,
      subtitle,
      mode: this.config.mode,
      mapName: getMapById(this.config.mapId).name,
      kills: this.kills,
      deaths: this.deaths,
      headshots: this.headshots,
      placement,
      zombieWave: this.config.mode === 'zombies' ? this.zombieWave : undefined,
      xpEarned,
    });
  }

  private resolveCollisions(obj: { x: number; z: number }, radius: number): void {
    const limit = this.arenaRadius - radius;
    obj.x = clamp(obj.x, -limit, limit);
    obj.z = clamp(obj.z, -limit, limit);

    for (const w of this.walls) {
      if (!w.solid) continue;
      const cx = clamp(obj.x, w.x - w.w / 2, w.x + w.w / 2);
      const cz = clamp(obj.z, w.z - w.d / 2, w.z + w.d / 2);
      const dx = obj.x - cx;
      const dz = obj.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        if (dSq > 1e-5) {
          const d = Math.sqrt(dSq);
          const push = radius - d;
          obj.x += (dx / d) * push;
          obj.z += (dz / d) * push;
        } else {
          const penX = w.w / 2 + radius - Math.abs(obj.x - w.x);
          const penZ = w.d / 2 + radius - Math.abs(obj.z - w.z);
          if (penX < penZ) obj.x += obj.x < w.x ? -penX : penX;
          else obj.z += obj.z < w.z ? -penZ : penZ;
        }
      }
    }
  }

  private update(dt: number): void {
    this.elapsed += dt;
    const { def, stats } = this.getActiveWeaponComputed();

    // Player movement (WASD + Swipe Virtual Joystick)
    let mx = 0;
    let mz = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) mz -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) mz += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;

    if (this.moveMagnitude > 0.08 && mx === 0 && mz === 0) {
      mx = this.moveVecX * this.moveMagnitude;
      mz = this.moveVecZ * this.moveMagnitude;
    }

    const joystickSprint = this.moveMagnitude >= 0.72;
    const isSprint = Boolean((this.keys['ShiftLeft'] || this.autoRun || joystickSprint) && !this.isAds);
    let speed = 8.4 * stats.moveSpeedMult;
    if (this.config.loadout.perkId === 'agile') speed *= 1.12;
    if (isSprint) speed *= 1.32;
    if (this.isAds) speed *= 0.68;

    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.playerX += this.dashVx * dt;
      this.playerZ += this.dashVz * dt;
    } else if (mx !== 0 || mz !== 0) {
      const l = Math.hypot(mx, mz);
      const scale = this.moveMagnitude > 0.08 && l < 1 ? l : 1;
      this.playerX += (mx / l) * speed * scale * dt;
      this.playerZ += (mz / l) * speed * scale * dt;
      this.playerWalkPhase += dt * (isSprint ? 15 : 10);
    }

    const pRef = { x: this.playerX, z: this.playerZ };
    this.resolveCollisions(pRef, 0.72);
    this.playerX = pRef.x;
    this.playerZ = pRef.z;

    // Smooth camera with look-ahead & ADS zoom out sightline
    let targetCamX = this.playerX;
    let targetCamZ = this.playerZ;
    if (this.aimUsingSwipe) {
      const lookDist = this.isAds ? 8.5 : 4.2;
      targetCamX = this.playerX + Math.cos(this.playerYaw) * lookDist;
      targetCamZ = this.playerZ + Math.sin(this.playerYaw) * lookDist;
    } else {
      const worldCursorX = this.camX + (this.mouseScreenX - this.width / 2) / (PX_PER_METER * this.camZoom);
      const worldCursorZ = this.camZ + (this.mouseScreenY - this.height / 2) / (PX_PER_METER * this.camZoom);
      this.playerYaw = Math.atan2(worldCursorZ - this.playerZ, worldCursorX - this.playerX);

      const lookAhead = this.isAds ? 0.3 : 0.16;
      targetCamX = this.playerX + clamp((worldCursorX - this.playerX) * lookAhead, -9, 9);
      targetCamZ = this.playerZ + clamp((worldCursorZ - this.playerZ) * lookAhead, -6.5, 6.5);
    }
    this.camX = damp(this.camX, targetCamX, 8, dt);
    this.camZ = damp(this.camZ, targetCamZ, 8, dt);
    this.camZoom = damp(this.camZoom, this.isAds ? 0.88 : 1.06, 7, dt);

    // Shooting & reload
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.mouseFireDown && def.automatic && !this.isReloading) this.tryFire();

    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        const slot = this.ammoState[this.activeSlot];
        const needed = slot.magSize - slot.mag;
        const add = Math.min(needed, slot.reserve);
        slot.mag += add;
        slot.reserve -= add;
      }
    }

    if (this.playerMuzzleFlash > 0) this.playerMuzzleFlash -= dt;
    this.playerRecoil = damp(this.playerRecoil, 0, 14, dt);
    this.shakeMag = damp(this.shakeMag, 0, 12, dt);

    // HP regen
    if (this.config.mode !== 'battle_royale' && this.hp < this.maxHp) {
      if (this.regenDelay > 0) this.regenDelay -= dt;
      else this.hp = Math.min(this.maxHp, this.hp + 18 * dt);
    }

    // Ambient Glorious Blaze embers floating off player rifle
    if (this.primarySkinId === 'glorious_blaze' && this.activeSlot === 'primary' && Math.random() < 0.32) {
      this.particles.push({
        x: this.playerX + Math.cos(this.playerYaw) * (0.7 + Math.random() * 0.6),
        z: this.playerZ + Math.sin(this.playerYaw) * (0.7 + Math.random() * 0.6),
        vx: (Math.random() - 0.5) * 1.4,
        vz: -1.2 - Math.random() * 1.5,
        size: 1.8 + Math.random() * 1.8,
        color: Math.random() > 0.5 ? '#fbbf24' : '#f97316',
        life: 0.45,
        maxLife: 0.45,
        fade: true,
        drag: 1,
      });
    }

    // Update bots & zombies
    this.updateActors(dt);
    this.updateModeLogic(dt);
    this.updateFx(dt);
  }

  private updateActors(dt: number): void {
    const isZombies = this.config.mode === 'zombies';
    const isBr = this.config.mode === 'battle_royale';

    for (const a of this.actors) {
      if (a.muzzleFlash > 0) a.muzzleFlash -= dt;
      if (a.hitFlash > 0) a.hitFlash -= dt;
      a.recoil = damp(a.recoil, 0, 14, dt);

      if (!a.alive) {
        if (this.config.mode === 'multiplayer' && a.respawnTimer > 0) {
          a.respawnTimer -= dt;
          if (a.respawnTimer <= 0) {
            const spList = a.team === 'ally' ? this.allySpawns : this.enemySpawns;
            const sp = spList[Math.floor(Math.random() * spList.length)];
            a.x = sp.x + (Math.random() - 0.5) * 5;
            a.z = sp.z + (Math.random() - 0.5) * 5;
            a.hp = a.maxHp;
            a.alive = true;
          }
        }
        continue;
      }

      if (isZombies) {
        const dx = this.playerX - a.x;
        const dz = this.playerZ - a.z;
        const d = Math.hypot(dx, dz) || 1;
        a.yaw = Math.atan2(dz, dx);
        if (d > 1.75) {
          a.x += (dx / d) * a.speed * dt;
          a.z += (dz / d) * a.speed * dt;
          this.resolveCollisions(a, 0.72);
          a.walkPhase += dt * a.speed * 1.9;
        } else {
          a.shootCooldown -= dt;
          if (a.shootCooldown <= 0) {
            a.shootCooldown = 1.0;
            this.damagePlayer(a.damage, a.name, 'Claw');
          }
        }
        continue;
      }

      // BR storm damage to bots
      if (isBr) {
        const dc = Math.hypot(a.x, a.z);
        if (dc > this.brStormRadius - 5) {
          a.waypointX = (Math.random() * 2 - 1) * this.brStormRadius * 0.5;
          a.waypointZ = (Math.random() * 2 - 1) * this.brStormRadius * 0.5;
          if (dc > this.brStormRadius) {
            a.hp -= 5 * dt;
            if (a.hp <= 0) {
              this.pushKillFeed('Storm', a.name, 'Safe Zone', false, false, false);
              this.killActor(a, 'Storm', false, false);
              if (this.getBrAliveCount() <= 1 && this.hp > 0) {
                this.finishMatch(true, 'VICTORY ROYALE', 'Last Operator Standing on Isolated Island');
              }
              continue;
            }
          }
        }
      }

      // Pick nearest hostile target
      let targetX = 0;
      let targetZ = 0;
      let hasTarget = false;
      let targetIsPlayer = false;
      let targetBot: Actor | null = null;
      let bestDist = isBr ? 44 : 34;

      if (a.team === 'enemy' && this.hp > 0) {
        const dp = Math.hypot(this.playerX - a.x, this.playerZ - a.z);
        if (dp < bestDist) {
          bestDist = dp;
          targetX = this.playerX;
          targetZ = this.playerZ;
          hasTarget = true;
          targetIsPlayer = true;
        }
      }

      for (const other of this.actors) {
        if (!other.alive || other.id === a.id) continue;
        const hostile = this.config.mpSubMode === 'ffa' || isBr ? true : other.team !== a.team;
        if (!hostile) continue;
        const d = Math.hypot(other.x - a.x, other.z - a.z);
        if (d < bestDist) {
          bestDist = d;
          targetX = other.x;
          targetZ = other.z;
          hasTarget = true;
          targetIsPlayer = false;
          targetBot = other;
        }
      }

      if (hasTarget) {
        const dx = targetX - a.x;
        const dz = targetZ - a.z;
        const d = Math.hypot(dx, dz) || 1;
        a.yaw = Math.atan2(dz, dx);

        a.strafeTimer -= dt;
        if (a.strafeTimer <= 0) {
          a.strafeTimer = 1.1 + Math.random() * 1.2;
          a.strafeDir *= -1;
        }
        const approach = d > 16 ? 0.65 : d < 8 ? -0.4 : 0;
        const perpX = (-dz / d) * a.strafeDir * 0.65;
        const perpZ = (dx / d) * a.strafeDir * 0.65;
        a.x += ((dx / d) * approach + perpX) * a.speed * dt;
        a.z += ((dz / d) * approach + perpZ) * a.speed * dt;
        this.resolveCollisions(a, 0.7);
        a.walkPhase += dt * a.speed * 1.6;

        // Shoot with LOS check
        a.shootCooldown -= dt;
        if (a.shootCooldown <= 0) {
          a.shootCooldown = isBr ? 0.62 + Math.random() * 0.5 : 0.45 + Math.random() * 0.42;
          let blocked = false;
          for (const w of this.walls) {
            if (!w.blocksBullets) continue;
            if (rayIntersectsRect(a.x, a.z, dx / d, dz / d, d - 0.5, w) !== null) {
              blocked = true;
              break;
            }
          }
          if (!blocked) {
            a.muzzleFlash = 0.06;
            a.recoil = 0.18;
            this.tracers.push({
              x1: a.x + (dx / d) * 1.0,
              z1: a.z + (dz / d) * 1.0,
              x2: targetX,
              z2: targetZ,
              color: a.team === 'ally' ? '#38bdf8' : '#fb923c',
              glow: a.team === 'ally' ? 'rgba(56,189,248,0.45)' : 'rgba(249,115,22,0.45)',
              life: 0.075,
              maxLife: 0.075,
              width: 1.8,
            });
            if (Math.random() < 0.4) {
              if (targetIsPlayer) {
                this.damagePlayer(a.damage, a.name, a.weaponName);
              } else if (targetBot && targetBot.alive) {
                targetBot.hp -= a.damage * 1.4;
                targetBot.hitFlash = 0.1;
                if (targetBot.hp <= 0) {
                  this.pushKillFeed(a.name, targetBot.name, a.weaponName, false, false, false);
                  this.killActor(targetBot, a.weaponName, false, false);
                  if (this.config.mode === 'multiplayer' && this.config.mpSubMode === 'tdm') {
                    if (a.team === 'ally') this.allyScore++;
                    else this.enemyScore++;
                  }
                  if (isBr && this.getBrAliveCount() <= 1 && this.hp > 0) {
                    this.finishMatch(true, 'VICTORY ROYALE', 'Last Operator Standing on Isolated Island');
                  }
                }
              }
            }
          }
        }
      } else {
        const dx = a.waypointX - a.x;
        const dz = a.waypointZ - a.z;
        const d = Math.hypot(dx, dz);
        if (d < 3) {
          a.waypointX = (Math.random() * 2 - 1) * this.arenaRadius * 0.72;
          a.waypointZ = (Math.random() * 2 - 1) * this.arenaRadius * 0.72;
        } else {
          a.yaw = Math.atan2(dz, dx);
          a.x += (dx / d) * a.speed * dt;
          a.z += (dz / d) * a.speed * dt;
          this.resolveCollisions(a, 0.7);
          a.walkPhase += dt * a.speed * 1.6;
        }
      }
    }
  }

  private updateModeLogic(dt: number): void {
    if (this.config.mode !== 'zombies') {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        const won = this.allyScore >= this.enemyScore;
        this.finishMatch(won, won ? 'VICTORY' : 'DEFEAT', 'Time expired');
      }
    }

    if (this.uavTimer > 0) this.uavTimer = Math.max(0, this.uavTimer - dt);

    // Domination flags
    if (this.config.mode === 'multiplayer' && this.config.mpSubMode === 'domination') {
      for (const z of this.domZones) {
        let allies = Math.hypot(this.playerX - z.x, this.playerZ - z.z) < 5 ? 1 : 0;
        let enemies = 0;
        for (const a of this.actors) {
          if (!a.alive) continue;
          if (Math.hypot(a.x - z.x, a.z - z.z) < 5) {
            if (a.team === 'ally') allies++;
            else enemies++;
          }
        }
        if (allies > enemies && z.owner !== 'ally') {
          z.progress = Math.min(1, z.progress + dt * 0.35);
          if (z.progress >= 1) {
            z.owner = 'ally';
            this.showBanner(`ZONE ${z.label} CAPTURED`, 'Friendly squad holds objective');
          }
        } else if (enemies > allies && z.owner !== 'enemy') {
          z.progress = Math.max(-1, z.progress - dt * 0.28);
          if (z.progress <= -1) z.owner = 'enemy';
        }
      }
      if (Math.floor(this.elapsed * 0.7) !== Math.floor((this.elapsed - dt) * 0.7)) {
        for (const z of this.domZones) {
          if (z.owner === 'ally') this.allyScore++;
          else if (z.owner === 'enemy') this.enemyScore++;
        }
        if (this.allyScore >= this.scoreLimit) this.finishMatch(true, 'VICTORY', 'Domination score reached');
        if (this.enemyScore >= this.scoreLimit) this.finishMatch(false, 'DEFEAT', 'Hostile squad dominated');
      }
    }

    // Zombies spawning & station interact
    if (this.config.mode === 'zombies') {
      if (this.zombiesToSpawn > 0) {
        this.zombieSpawnTimer -= dt;
        const aliveCount = this.actors.filter((a) => a.alive).length;
        if (this.zombieSpawnTimer <= 0 && aliveCount < 14) {
          this.spawnZombie();
          this.zombiesToSpawn--;
          this.zombieSpawnTimer = Math.max(0.5, 1.65 - this.zombieWave * 0.12);
        }
      } else if (this.actors.filter((a) => a.alive).length === 0) {
        this.actors = [];
        this.startZombieWave(this.zombieWave + 1);
      }

      this.nearStationId = null;
      this.interactPrompt = null;
      for (const st of this.zombieStations) {
        if (Math.hypot(this.playerX - st.x, this.playerZ - st.z) < 4.5) {
          this.nearStationId = st.id;
          this.interactPrompt = {
            label: st.label,
            cost: st.cost,
            canAfford: this.zombiePoints >= st.cost,
            keyHint: 'F',
          };
          break;
        }
      }
    }

    // Battle Royale storm & loot
    if (this.config.mode === 'battle_royale') {
      this.brStormTimer -= dt;
      if (this.brStormTimer <= 0 && this.brStormPhase < 5) {
        this.brStormPhase++;
        this.brTargetStormRadius = Math.max(12, this.brTargetStormRadius * 0.58);
        this.brStormTimer = 28;
        this.showBanner(`SAFE ZONE SHRINKING · PHASE ${this.brStormPhase}`, 'Move inside the cyan ring');
      }
      if (this.brStormRadius > this.brTargetStormRadius) {
        this.brStormRadius = Math.max(this.brTargetStormRadius, this.brStormRadius - dt * 2.5);
      }
      if (Math.hypot(this.playerX, this.playerZ) > this.brStormRadius) {
        this.hp -= (3.5 + this.brStormPhase * 1.4) * dt;
        this.damageFlash = Math.max(this.damageFlash, 0.22);
        if (this.hp <= 0) this.damagePlayer(5, 'Storm', 'Safe Zone');
      }

      this.brAirdropTimer -= dt;
      if (this.brAirdropTimer <= 0) {
        this.brAirdropTimer = 36;
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * this.brStormRadius * 0.55;
        this.lootEntities.push({
          id: `drop_${Date.now()}`,
          x: Math.cos(ang) * r,
          z: Math.sin(ang) * r,
          isAirdrop: true,
          collected: false,
        });
        this.showBanner('AIRDROP INBOUND', 'Follow the golden beacon for Custom Loadout');
      }

      this.nearLootId = null;
      this.interactPrompt = null;
      for (const l of this.lootEntities) {
        if (!l.collected && Math.hypot(this.playerX - l.x, this.playerZ - l.z) < 4.0) {
          this.nearLootId = l.id;
          this.interactPrompt = {
            label: l.isAirdrop ? 'Claim Supply Airdrop (Custom Loadout + Lvl 3 Armor)' : 'Open Loot Crate',
            canAfford: true,
            keyHint: 'F',
          };
          break;
        }
      }
    }
  }

  private updateFx(dt: number): void {
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 1.4);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = '';
        this.bannerSub = '';
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) this.tracers.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      if (p.drag) {
        p.vx *= Math.max(0, 1 - p.drag * dt);
        p.vz *= Math.max(0, 1 - p.drag * dt);
      }
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.vx *= Math.max(0, 1 - 7 * dt);
      s.vz *= Math.max(0, 1 - 7 * dt);
      if (s.life <= 0) this.shells.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 10);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.scorches.length - 1; i >= 0; i--) {
      this.scorches[i].life -= dt;
      if (this.scorches[i].life <= 0) this.scorches.splice(i, 1);
    }

    for (let i = this.activeGrenades.length - 1; i >= 0; i--) {
      const g = this.activeGrenades[i];
      g.fuse -= dt;
      g.x += g.vx * dt;
      g.z += g.vz * dt;
      g.vx *= Math.max(0, 1 - 2.2 * dt);
      g.vz *= Math.max(0, 1 - 2.2 * dt);
      g.vzHeight -= 18 * dt;
      g.height += g.vzHeight * dt;
      if (g.height < 0) {
        g.height = 0;
        g.vzHeight *= -0.45;
      }
      if (g.fuse <= 0) {
        soundEngine.playExplosion();
        this.shakeMag = Math.max(this.shakeMag, 12);
        this.shockwaves.push({ x: g.x, z: g.z, radius: 0.5, maxRadius: 10, color: '#f97316', life: 0.4 });
        this.scorches.push({ x: g.x, z: g.z, r: 3.5, life: 14 });
        for (let k = 0; k < 20; k++) {
          const ang = (k / 20) * Math.PI * 2;
          const sp = 6 + Math.random() * 12;
          this.particles.push({
            x: g.x,
            z: g.z,
            vx: Math.cos(ang) * sp,
            vz: Math.sin(ang) * sp,
            size: 4 + Math.random() * 6,
            color: k % 2 === 0 ? '#fbbf24' : '#ea580c',
            life: 0.45,
            maxLife: 0.45,
            fade: true,
            drag: 3,
          });
        }
        for (const a of this.actors) {
          if (!a.alive || a.team === 'ally') continue;
          const dist = Math.hypot(a.x - g.x, a.z - g.z);
          if (dist < 10) {
            a.hp -= Math.round((1 - dist / 10) * 165);
            a.hitFlash = 0.2;
            if (a.hp <= 0) this.killActor(a, 'Frag Grenade', false, true);
          }
        }
        this.activeGrenades.splice(i, 1);
      }
    }
  }

  // ==================== RENDERING ====================

  private render(): void {
    const ctx = this.ctx;
    const isNight = this.config.mode === 'zombies';

    // Background outer sea/border
    ctx.fillStyle =
      this.config.mapId === 'isolated' || this.config.mapId === 'shipment'
        ? '#1d445c'
        : isNight
        ? '#0a1014'
        : '#6e5c45';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    const shakeX = (Math.random() - 0.5) * this.shakeMag;
    const shakeY = (Math.random() - 0.5) * this.shakeMag;
    ctx.translate(this.width / 2 + shakeX, this.height / 2 + shakeY);
    const scale = PX_PER_METER * this.camZoom;
    ctx.scale(scale, scale);
    ctx.translate(-this.camX, -this.camZ);

    // Arena ground texture
    const lim = this.arenaRadius + 4;
    ctx.fillStyle = this.groundPattern || this.groundBaseColor;
    ctx.fillRect(-lim, -lim, lim * 2, lim * 2);

    // Roads / Pads / Boardwalks
    for (const r of this.roads) {
      if (r.kind === 'asphalt') {
        ctx.fillStyle = '#333840';
        ctx.fillRect(r.x - r.w / 2, r.z - r.d / 2, r.w, r.d);
        ctx.strokeStyle = 'rgba(245, 194, 66, 0.35)';
        ctx.lineWidth = 0.14;
        ctx.setLineDash([1.6, 1.4]);
        ctx.beginPath();
        if (r.d > r.w) {
          ctx.moveTo(r.x, r.z - r.d / 2);
          ctx.lineTo(r.x, r.z + r.d / 2);
        } else {
          ctx.moveTo(r.x - r.w / 2, r.z);
          ctx.lineTo(r.x + r.w / 2, r.z);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (r.kind === 'wood_path') {
        ctx.fillStyle = '#5c4430';
        ctx.fillRect(r.x - r.w / 2, r.z - r.d / 2, r.w, r.d);
        ctx.strokeStyle = 'rgba(30,20,12,0.45)';
        ctx.lineWidth = 0.08;
        ctx.strokeRect(r.x - r.w / 2, r.z - r.d / 2, r.w, r.d);
      } else {
        ctx.fillStyle = '#737982';
        ctx.fillRect(r.x - r.w / 2, r.z - r.d / 2, r.w, r.d);
      }
    }

    // Scorch marks
    for (const sc of this.scorches) {
      const grad = ctx.createRadialGradient(sc.x, sc.z, 0.2, sc.x, sc.z, sc.r);
      grad.addColorStop(0, `rgba(12,10,8,${Math.min(0.65, sc.life * 0.1)})`);
      grad.addColorStop(1, 'rgba(12,10,8,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sc.x, sc.z, sc.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Domination capture zones
    for (const z of this.domZones) {
      const col = z.owner === 'ally' ? '#38bdf8' : z.owner === 'enemy' ? '#ef4444' : '#f59e0b';
      ctx.fillStyle =
        z.owner === 'ally'
          ? 'rgba(56,189,248,0.18)'
          : z.owner === 'enemy'
          ? 'rgba(239,68,68,0.18)'
          : 'rgba(245,158,11,0.14)';
      ctx.beginPath();
      ctx.arc(z.x, z.z, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.18;
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.font = 'bold 1.8px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(z.label, z.x, z.z);
    }

    // Shell casings
    ctx.fillStyle = '#eab308';
    for (const s of this.shells) {
      ctx.save();
      ctx.translate(s.x, s.z);
      ctx.rotate(s.angle);
      ctx.fillRect(-0.1, -0.04, 0.2, 0.08);
      ctx.restore();
    }

    // Zombies Stations
    for (const st of this.zombieStations) {
      const glow =
        st.kind === 'pack_a_punch'
          ? '#d946ef'
          : st.kind === 'juggernog'
          ? '#ef4444'
          : st.kind === 'mystery_box'
          ? '#38bdf8'
          : '#4ade80';
      const grad = ctx.createRadialGradient(st.x, st.z, 0.4, st.x, st.z, 4.2);
      grad.addColorStop(0, glow);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(st.x, st.z, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#181c22';
      ctx.fillRect(st.x - 1.2, st.z - 0.8, 2.4, 1.6);
      ctx.strokeStyle = glow;
      ctx.lineWidth = 0.14;
      ctx.strokeRect(st.x - 1.2, st.z - 0.8, 2.4, 1.6);
      ctx.fillStyle = glow;
      ctx.font = 'bold 0.72px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(st.kind === 'pack_a_punch' ? 'PAP' : st.kind === 'juggernog' ? 'JUG' : st.kind === 'mystery_box' ? 'BOX' : 'AMMO', st.x, st.z + 0.25);
    }

    // Battle Royale Loot Crates & Airdrops
    for (const l of this.lootEntities) {
      if (l.collected) continue;
      const col = l.isAirdrop ? '#f59e0b' : '#38bdf8';
      const pulse = 0.22 + Math.sin(this.elapsed * 4) * 0.1;
      ctx.fillStyle = l.isAirdrop ? `rgba(245,158,11,${pulse})` : `rgba(56,189,248,${pulse})`;
      ctx.beginPath();
      ctx.arc(l.x, l.z, l.isAirdrop ? 2.6 : 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = l.isAirdrop ? '#1e3a5f' : '#324034';
      ctx.fillRect(l.x - 0.8, l.z - 0.6, 1.6, 1.2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.12;
      ctx.strokeRect(l.x - 0.8, l.z - 0.6, 1.6, 1.2);
    }

    // Walls & Realistic Top-Down Architecture with soft drop shadows
    for (const w of this.walls) {
      // Soft drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      if (w.kind === 'tree' || w.kind === 'rock' || w.kind === 'barrel') {
        ctx.beginPath();
        ctx.arc(w.x + 0.5, w.z + 0.6, w.w / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(w.x - w.w / 2 + 0.55, w.z - w.d / 2 + 0.65, w.w, w.d);
      }

      if (w.kind === 'tree') {
        ctx.fillStyle = isNight ? '#1b3024' : '#2f4f2b';
        ctx.beginPath();
        ctx.arc(w.x, w.z, w.w / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isNight ? '#274232' : '#40693a';
        ctx.beginPath();
        ctx.arc(w.x - 0.35, w.z - 0.35, w.w * 0.32, 0, Math.PI * 2);
        ctx.fill();
      } else if (w.kind === 'rock') {
        ctx.fillStyle = '#6c727a';
        ctx.beginPath();
        ctx.arc(w.x, w.z, w.w / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8b929c';
        ctx.beginPath();
        ctx.arc(w.x - 0.3, w.z - 0.3, w.w * 0.28, 0, Math.PI * 2);
        ctx.fill();
      } else if (w.kind === 'barrel') {
        ctx.fillStyle = w.x > 0 ? '#4d593e' : '#8f2d2d';
        ctx.beginPath();
        ctx.arc(w.x, w.z, w.w / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#181c22';
        ctx.lineWidth = 0.08;
        ctx.stroke();
      } else {
        const fills: Record<string, string> = {
          concrete: '#69707a',
          sandbag: '#9e8864',
          wood: '#735336',
          container_red: '#8f2929',
          container_blue: '#26537d',
          container_yellow: '#b88821',
          container_rust: '#754624',
          house_mint: '#6ca895',
          house_yellow: '#c9a64c',
          sandstone: '#b89468',
          humvee: '#8f7f60',
          bus: '#d49a1e',
          truck: '#4d5948',
          tower: '#47505c',
          crate: '#7a5a3a',
        };
        ctx.fillStyle = fills[w.kind] || '#64748b';
        ctx.fillRect(w.x - w.w / 2, w.z - w.d / 2, w.w, w.d);

        // Corrugated ribs / roof highlight / vehicle windshield
        if (w.kind.startsWith('container')) {
          ctx.strokeStyle = 'rgba(0,0,0,0.22)';
          ctx.lineWidth = 0.1;
          if (w.d > w.w) {
            for (let z = w.z - w.d / 2 + 0.6; z < w.z + w.d / 2; z += 0.6) {
              ctx.beginPath();
              ctx.moveTo(w.x - w.w / 2, z);
              ctx.lineTo(w.x + w.w / 2, z);
              ctx.stroke();
            }
          } else {
            for (let x = w.x - w.w / 2 + 0.6; x < w.x + w.w / 2; x += 0.6) {
              ctx.beginPath();
              ctx.moveTo(x, w.z - w.d / 2);
              ctx.lineTo(x, w.z + w.d / 2);
              ctx.stroke();
            }
          }
        } else if (w.kind === 'humvee' || w.kind === 'bus' || w.kind === 'truck') {
          ctx.fillStyle = '#20313d';
          ctx.fillRect(w.x - w.w * 0.36, w.z - w.d * 0.36, w.w * 0.72, 0.75);
          ctx.fillStyle = '#272c33';
          if (w.kind === 'humvee') {
            ctx.beginPath();
            ctx.arc(w.x, w.z + 0.3, 0.65, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (w.kind === 'tower') {
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 0.16;
          ctx.strokeRect(w.x - w.w / 2 + 0.3, w.z - w.d / 2 + 0.3, w.w - 0.6, w.d - 0.6);
        }

        ctx.strokeStyle = 'rgba(0,0,0,0.42)';
        ctx.lineWidth = 0.1;
        ctx.strokeRect(w.x - w.w / 2, w.z - w.d / 2, w.w, w.d);

        if (w.label) {
          ctx.fillStyle = 'rgba(255,255,255,0.68)';
          ctx.font = 'bold 0.78px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(w.label, w.x, w.z);
        }
      }
    }

    // Active Laser Sight from Player
    const activeWep = this.getActiveWeaponComputed();
    if (activeWep.stats.hasLaser && !activeWep.def.isMelee) {
      const lx = Math.cos(this.playerYaw);
      const lz = Math.sin(this.playerYaw);
      let lDist = this.isAds ? 28 : 14;
      for (const w of this.walls) {
        if (!w.blocksBullets) continue;
        const d = rayIntersectsRect(this.playerX, this.playerZ, lx, lz, lDist, w);
        if (d !== null && d < lDist) lDist = d;
      }
      ctx.strokeStyle =
        activeWep.skinId === 'glorious_blaze'
          ? 'rgba(251, 146, 60, 0.55)'
          : 'rgba(34, 197, 94, 0.45)';
      ctx.lineWidth = 0.07;
      ctx.beginPath();
      ctx.moveTo(this.playerX + lx * 1.1, this.playerZ + lz * 1.1);
      ctx.lineTo(this.playerX + lx * lDist, this.playerZ + lz * lDist);
      ctx.stroke();
    }

    // Bots & Zombies
    for (const a of this.actors) {
      if (!a.alive) continue;
      if (a.team === 'zombie') {
        this.drawZombie(ctx, a);
      } else {
        this.drawOperator(
          ctx,
          a.x,
          a.z,
          a.yaw,
          a.operatorSkinId,
          a.weaponSkinId,
          a.walkPhase,
          a.muzzleFlash,
          a.recoil,
          a.hitFlash > 0,
          a.team === 'ally' ? '#38bdf8' : '#ef4444',
          a.hp / a.maxHp
        );
      }
    }

    // Player Operator
    if (this.hp > 0) {
      this.drawOperator(
        ctx,
        this.playerX,
        this.playerZ,
        this.playerYaw,
        this.config.loadout.operatorSkinId,
        activeWep.skinId,
        this.playerWalkPhase,
        this.playerMuzzleFlash,
        this.playerRecoil,
        this.damageFlash > 0.25,
        '#f59e0b',
        this.hp / this.maxHp,
        true
      );
    }

    // Grenades
    for (const g of this.activeGrenades) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.arc(g.x, g.z, 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f5436';
      ctx.beginPath();
      ctx.arc(g.x, g.z - g.height * 0.4, 0.32, 0, Math.PI * 2);
      ctx.fill();
      if (Math.sin(this.elapsed * 22) > 0) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(g.x, g.z - g.height * 0.4, 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Tracers (glowing fire trails for Glorious Blaze!)
    for (const t of this.tracers) {
      const alpha = Math.max(0, t.life / t.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = t.glow;
      ctx.lineWidth = (t.width * 2.2) / PX_PER_METER;
      ctx.beginPath();
      ctx.moveTo(t.x1, t.z1);
      ctx.lineTo(t.x2, t.z2);
      ctx.stroke();
      ctx.strokeStyle = t.color;
      ctx.lineWidth = t.width / PX_PER_METER;
      ctx.stroke();
      ctx.restore();
    }

    // Shockwaves
    for (const sw of this.shockwaves) {
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = Math.max(0, sw.life / 0.45);
      ctx.lineWidth = 0.35;
      ctx.beginPath();
      ctx.arc(sw.x, sw.z, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Particles
    for (const p of this.particles) {
      const alpha = p.fade ? Math.max(0, p.life / p.maxLife) : 1;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.z, p.size / PX_PER_METER, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Battle Royale Cyan Storm Boundary Ring
    if (this.config.mode === 'battle_royale') {
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.arc(0, 0, this.brStormRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Atmospheric vignette (subtle cinematic dark framing, extra moody on Zombies)
    const vig = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      this.height * 0.28,
      this.width / 2,
      this.height / 2,
      Math.max(this.width, this.height) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, isNight ? 'rgba(6,12,18,0.68)' : 'rgba(10,12,16,0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.width, this.height);

    // Floating Touch / Swipe Virtual Joystick Overlay
    if (this.moveTouchId !== null) {
      const running = this.moveMagnitude >= 0.72 || this.autoRun;
      ctx.save();
      ctx.beginPath();
      ctx.arc(this.moveOriginX, this.moveOriginY, 62, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(11, 14, 20, 0.32)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = running ? 'rgba(245, 158, 11, 0.9)' : 'rgba(255, 255, 255, 0.35)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(this.moveCurrX, this.moveCurrY, 24, 0, Math.PI * 2);
      ctx.fillStyle = running ? 'rgba(245, 158, 11, 0.75)' : 'rgba(255, 255, 255, 0.52)';
      ctx.fill();

      if (running) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('RUN', this.moveOriginX, this.moveOriginY - 72);
      }
      ctx.restore();
    }

    // Subtle right-side swipe aim ring
    if (this.aimTouchActive) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(this.aimLastX, this.aimLastY, 26, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawOperator(
    ctx: CanvasRenderingContext2D,
    x: number,
    z: number,
    yaw: number,
    opSkinId: string,
    weaponSkinId: string,
    walkPhase: number,
    muzzleFlash: number,
    recoil: number,
    hitFlash: boolean,
    teamColor: string,
    hpRatio: number,
    isPlayer = false
  ): void {
    const op = getOperatorSkinById(opSkinId);
    const wSkin = getWeaponSkinById(weaponSkinId);
    const isBlaze = wSkin.id === 'glorious_blaze' || wSkin.id === 'morningstar';

    ctx.save();
    ctx.translate(x, z);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.beginPath();
    ctx.ellipse(0.18, 0.22, 0.78, 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle team/player indicator arc
    ctx.strokeStyle = teamColor;
    ctx.lineWidth = isPlayer ? 0.1 : 0.08;
    ctx.globalAlpha = isPlayer ? 0.7 : 0.55;
    ctx.beginPath();
    ctx.arc(0, 0, 0.92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.rotate(yaw);

    // Animated boots
    const stride = Math.sin(walkPhase) * 0.28;
    ctx.fillStyle = '#231f1a';
    ctx.fillRect(stride - 0.18, -0.45, 0.36, 0.24);
    ctx.fillRect(-stride - 0.18, 0.21, 0.36, 0.24);

    // Shoulders & Plate Carrier Vest
    ctx.fillStyle = hitFlash ? '#ffffff' : op.clothHex;
    ctx.beginPath();
    ctx.roundRect(-0.42, -0.68, 0.74, 1.36, 0.3);
    ctx.fill();
    ctx.fillStyle = hitFlash ? '#fecaca' : op.armorHex;
    ctx.fillRect(-0.36, -0.46, 0.62, 0.92);

    // Weapon held forward (+X)
    const kick = -recoil * 0.75;
    if (isBlaze) {
      // Blazing fiery aura around rifle barrel
      ctx.fillStyle = 'rgba(249,115,22,0.45)';
      ctx.beginPath();
      ctx.ellipse(0.85 + kick, 0.22, 0.65, 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = wSkin.primaryHex;
    ctx.fillRect(0.2 + kick, 0.12, 1.15, 0.22);
    ctx.fillStyle = wSkin.accentHex;
    ctx.fillRect(0.45 + kick, 0.16, 0.55, 0.12);
    ctx.fillStyle = '#181c22';
    ctx.fillRect(1.22 + kick, 0.17, 0.28, 0.12);

    // Dynamic Muzzle Flash
    if (muzzleFlash > 0) {
      const fCol = isBlaze ? '#ff7b00' : '#facc15';
      const grad = ctx.createRadialGradient(1.55, 0.22, 0.05, 1.55, 0.22, isBlaze ? 1.55 : 0.95);
      grad.addColorStop(0, '#fff7ed');
      grad.addColorStop(0.35, fCol);
      grad.addColorStop(1, 'rgba(255,120,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(1.55, 0.22, isBlaze ? 1.55 : 0.95, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ballistic Helmet & NVGs
    ctx.fillStyle = op.helmetHex;
    ctx.beginPath();
    ctx.arc(0, 0, 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = op.visorHex;
    ctx.fillRect(0.18, -0.22, 0.18, 0.44);
    if (op.hasNvg) {
      ctx.fillStyle = '#10b981';
      ctx.fillRect(0.32, -0.18, 0.1, 0.07);
      ctx.fillRect(0.32, -0.06, 0.1, 0.07);
      ctx.fillRect(0.32, 0.06, 0.1, 0.07);
      ctx.fillRect(0.32, 0.16, 0.08, 0.06);
    }

    ctx.restore();

    // Compact overhead HP bar for damaged enemies
    if (!isPlayer && hpRatio < 0.99) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(x - 0.75, z - 1.25, 1.5, 0.18);
      ctx.fillStyle = teamColor;
      ctx.fillRect(x - 0.75, z - 1.25, 1.5 * Math.max(0, hpRatio), 0.18);
    }
  }

  private drawZombie(ctx: CanvasRenderingContext2D, z: Actor): void {
    const scale = z.variant === 'brute' ? 1.32 : z.variant === 'runner' ? 0.92 : 1.05;
    ctx.save();
    ctx.translate(z.x, z.z);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.arc(0.12, 0.16, 0.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(z.yaw);
    ctx.fillStyle = z.hitFlash > 0 ? '#ffffff' : z.variant === 'brute' ? '#334230' : '#4a5c44';
    ctx.beginPath();
    ctx.roundRect(-0.36, -0.58, 0.72, 1.16, 0.25);
    ctx.fill();
    // Outstretched arms
    ctx.fillRect(0.2, -0.52, 0.55, 0.2);
    ctx.fillRect(0.2, 0.32, 0.55, 0.2);
    // Head + Glowing eyes
    ctx.fillStyle = z.hitFlash > 0 ? '#fee2e2' : '#5e7356';
    ctx.beginPath();
    ctx.arc(0.05, 0, 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = z.variant === 'brute' ? '#ef4444' : z.variant === 'runner' ? '#facc15' : '#4ade80';
    ctx.fillRect(0.25, -0.14, 0.1, 0.08);
    ctx.fillRect(0.25, 0.06, 0.1, 0.08);
    ctx.restore();

    if (z.hp < z.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(z.x - 0.7, z.z - 1.2, 1.4, 0.18);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(z.x - 0.7, z.z - 1.2, 1.4 * Math.max(0, z.hp / z.maxHp), 0.18);
    }
  }

  private pushHud(): void {
    const { def, skinId } = this.getActiveWeaponComputed();
    const skin = getWeaponSkinById(skinId);
    const slot = this.ammoState[this.activeSlot];

    const blips: MinimapBlip[] = [];
    for (const a of this.actors) {
      if (!a.alive) continue;
      if (a.team === 'ally') {
        blips.push({ x: a.x, z: a.z, kind: 'ally' });
      } else if (a.team === 'zombie') {
        blips.push({ x: a.x, z: a.z, kind: 'zombie' });
      } else {
        const d = Math.hypot(a.x - this.playerX, a.z - this.playerZ);
        if (this.uavTimer > 0 || d < 32 || (this.config.mode === 'battle_royale' && d < 55)) {
          blips.push({ x: a.x, z: a.z, kind: 'enemy' });
        }
      }
    }
    for (const z of this.domZones) {
      blips.push({ x: z.x, z: z.z, kind: z.label === 'A' ? 'zone_a' : z.label === 'B' ? 'zone_b' : 'zone_c', label: z.label, owner: z.owner });
    }
    for (const st of this.zombieStations) {
      blips.push({ x: st.x, z: st.z, kind: 'station' });
    }
    for (const l of this.lootEntities) {
      if (!l.collected && (l.isAirdrop || Math.hypot(l.x - this.playerX, l.z - this.playerZ) < 42)) {
        blips.push({ x: l.x, z: l.z, kind: l.isAirdrop ? 'airdrop' : 'loot' });
      }
    }

    const now = performance.now();
    this.killFeed = this.killFeed.filter((k) => now - k.timestamp < 6500);

    this.config.onHudUpdate({
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      armor: Math.ceil(this.armor),
      maxArmor: this.maxArmor,
      armorPlates: this.armorPlates,
      weaponName: def.name,
      weaponSkinName: skin.name,
      weaponSkinRarity: skin.rarity,
      weaponCategory: def.category,
      activeSlot: this.activeSlot,
      ammoInMag: slot.mag,
      magSize: slot.magSize,
      ammoReserve: slot.reserve,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? 1 - Math.max(0, this.reloadTimer / this.reloadDuration) : 0,
      isAds: this.isAds,
      isSniperScoped: false,
      isSprinting: Boolean(this.keys['ShiftLeft'] || this.autoRun || this.moveMagnitude >= 0.72),
      isCrouching: false,
      grenades: this.grenades,
      kills: this.kills,
      deaths: this.deaths,
      headshots: this.headshots,
      streak: this.streak,
      uavReady: this.uavReady,
      uavActive: this.uavTimer > 0,
      airstrikeReady: this.airstrikeReady,
      mode: this.config.mode,
      mpSubMode: this.config.mpSubMode,
      mapName: getMapById(this.config.mapId).name,
      allyScore: this.allyScore,
      enemyScore: this.enemyScore,
      scoreLimit: this.scoreLimit,
      timeRemaining: Math.ceil(this.timeRemaining),
      domZones: this.domZones.map((z) => ({ label: z.label, owner: z.owner, progress: z.progress })),
      zombieWave: this.zombieWave,
      zombiesRemaining: this.actors.filter((a) => a.alive).length + this.zombiesToSpawn,
      zombiePoints: this.zombiePoints,
      hasJuggernog: this.hasJuggernog,
      isPackAPunched: this.isPackAPunched,
      brAlive: this.getBrAliveCount(),
      brTotal: this.brTotal,
      brStormRadius: this.brStormRadius,
      brStormCenterX: 0,
      brStormCenterZ: 0,
      brInStorm: this.config.mode === 'battle_royale' && Math.hypot(this.playerX, this.playerZ) > this.brStormRadius,
      brStormPhase: this.brStormPhase,
      hitMarkerTimer: this.hitMarkerTimer,
      hitMarkerHeadshot: this.hitMarkerHeadshot,
      hitMarkerKill: this.hitMarkerKill,
      damageFlash: this.damageFlash,
      bannerText: this.bannerText,
      bannerSub: this.bannerSub,
      killFeed: [...this.killFeed],
      interactPrompt: this.interactPrompt,
      playerX: this.playerX,
      playerZ: this.playerZ,
      // Adjust minimap arrow angle to align with top-down screen yaw
      playerYaw: -(this.playerYaw + Math.PI / 2),
      arenaRadius: this.arenaRadius,
      blips,
      pointerLocked: true,
      paused: this.paused,
    });
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.paused && !this.matchEnded) {
      this.update(dt);
    }
    this.render();

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.06) {
      this.hudThrottle = 0;
      this.pushHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas.removeEventListener('touchstart', this.onTouchStart);
    this.canvas.removeEventListener('touchmove', this.onTouchMove);
    this.canvas.removeEventListener('touchend', this.onTouchEnd);
    this.canvas.removeEventListener('touchcancel', this.onTouchEnd);
  }
}
