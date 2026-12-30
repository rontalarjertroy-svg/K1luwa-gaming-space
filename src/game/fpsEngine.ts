import * as THREE from 'three';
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
  applyStudioEnvironment,
  createConfiguredRenderer,
  disposeObject3D,
  scheduleNextFrame,
} from './glUtils';
import { buildMap, BuiltMap } from './maps';
import { buildLootCrate, buildOperatorModel, buildZombieModel, buildWeaponModel } from './models';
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

// Pre-allocated math helpers to keep zero GC allocations in render loop
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

interface BotEntity {
  id: string;
  name: string;
  team: 'ally' | 'enemy' | 'zombie';
  variant?: 'walker' | 'runner' | 'brute';
  mesh: THREE.Group;
  position: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  shootCooldown: number;
  strafeDir: number;
  strafeTimer: number;
  waypoint: THREE.Vector3;
  weaponName: string;
  walkPhase: number;
  damage: number;
  speed: number;
}

interface TracerEffect {
  mesh: THREE.Line;
  life: number;
}

interface ParticleSpark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface GrenadeEntity {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  fuse: number;
}

interface LootEntity {
  id: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  isAirdrop: boolean;
  collected: boolean;
  weaponId?: string;
  skinId?: string;
}

interface DomFlagState {
  label: string;
  x: number;
  z: number;
  owner: 'ally' | 'enemy' | 'neutral';
  progress: number;
  beaconMesh: THREE.Mesh;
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

export class FpsMatchEngine {
  private container: HTMLElement;
  private config: MatchConfig;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private envTex: THREE.Texture;

  private builtMap: BuiltMap;
  private raycaster = new THREE.Raycaster();

  // Player state
  private playerPos = new THREE.Vector3(0, 0, 0);
  private playerVelY = 0;
  private onGround = true;
  private yaw = 0;
  private pitch = 0;
  private hp = 100;
  private maxHp = 100;
  private armor = 0;
  private maxArmor = 150;
  private armorPlates = 0;
  private regenDelay = 0;

  // First-person weapon rig
  private weaponPivot = new THREE.Group();
  private weaponModel: THREE.Group | null = null;
  private muzzleLight: THREE.PointLight;
  private muzzleFlashTimer = 0;
  private recoilKick = 0;
  private weaponBobPhase = 0;
  private meleeSwingTimer = 0;

  // Equipped weapon slots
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
  private currentFov = 74;
  private grenades = 2;

  // Score & Mode State
  private kills = 0;
  private deaths = 0;
  private headshots = 0;
  private streak = 0;
  private uavReady = false;
  private uavTimer = 0;
  private airstrikeReady = false;
  private allyScore = 0;
  private enemyScore = 0;
  private scoreLimit = 25;
  private timeRemaining = 240;

  // Zombies state
  private zombieWave = 1;
  private zombiesToSpawn = 0;
  private zombieSpawnTimer = 0;
  private zombiePoints = 500;
  private hasJuggernog = false;
  private isPackAPunched = false;

  // Battle Royale state
  private brTotal = 20;
  private brStormRadius = 115;
  private brTargetStormRadius = 115;
  private brStormCenterX = 0;
  private brStormCenterZ = 0;
  private brStormPhase = 1;
  private brStormTimer = 26;
  private brStormMesh: THREE.Mesh | null = null;
  private brAirdropTimer = 22;
  private lootEntities: LootEntity[] = [];

  // Domination flags
  private domFlags: DomFlagState[] = [];
  private domTickTimer = 0;

  // Entities & FX
  private bots: BotEntity[] = [];
  private tracers: TracerEffect[] = [];
  private sparks: ParticleSpark[] = [];
  private activeGrenades: GrenadeEntity[] = [];

  // Feedback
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

  // Input state
  private keys: Record<string, boolean> = {};
  private mouseFireDown = false;
  private pointerLocked = false;
  private dragAiming = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private paused = false;
  private matchEnded = false;

  // Loop management
  private disposed = false;
  private handleId = 0;
  private handleIsTimeout = false;
  private clock = new THREE.Clock();
  private hudThrottle = 0;

  constructor(container: HTMLElement, config: MatchConfig) {
    this.container = container;
    this.config = config;

    const { renderer, isSoftwareGl, maxAnisotropy } = createConfiguredRenderer(container);
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;
    this.maxAnisotropy = maxAnisotropy;

    const mapDef = getMapById(config.mapId);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(mapDef.skyHex);
    this.scene.fog = new THREE.FogExp2(mapDef.fogHex, mapDef.fogDensity);
    this.envTex = applyStudioEnvironment(this.scene, this.renderer);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(74, w / h, 0.08, 420);
    this.scene.add(this.camera);

    // Lighting tailored to day / night zombies
    const isNight = config.mode === 'zombies';
    const hemi = new THREE.HemisphereLight(
      isNight ? 0x3b5978 : 0xdbeafe,
      isNight ? 0x0f171c : 0x5c4d3c,
      isNight ? 0.65 : 0.95
    );
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(isNight ? 0x93c5fd : 0xfff5e0, isNight ? 1.05 : 2.1);
    sun.position.set(45, 75, 35);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -65;
    sun.shadow.camera.right = 65;
    sun.shadow.camera.top = 65;
    sun.shadow.camera.bottom = -65;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    // Muzzle flash light attached to camera
    this.muzzleLight = new THREE.PointLight(0xffb74d, 0, 9);
    this.muzzleLight.position.set(0.2, -0.1, -0.9);
    this.camera.add(this.muzzleLight);
    this.camera.add(this.weaponPivot);

    // Build selected 3D map
    this.builtMap = buildMap(config.mapId, this.maxAnisotropy);
    this.scene.add(this.builtMap.group);

    // Initialize Loadout & Perks
    this.primaryWeaponId = config.loadout.primaryWeaponId;
    this.primarySkinId = config.loadout.primarySkinId;
    this.secondaryWeaponId = config.loadout.secondaryWeaponId;
    this.secondarySkinId = config.loadout.secondarySkinId;

    if (config.loadout.perkId === 'toughness') {
      this.maxHp = 120;
      this.hp = 120;
    }

    this.initAmmoFromLoadout();
    this.rebuildFirstPersonWeapon();
    this.setupMode();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.clock.start();
    this.pushHud();
    this.tick();
  }

  private initAmmoFromLoadout(): void {
    const pDef = getWeaponById(this.primaryWeaponId);
    const pStats = computeWeaponStats(pDef, this.config.loadout.primaryAttachments);
    const sDef = getWeaponById(this.secondaryWeaponId);
    this.ammoState = {
      primary: {
        mag: pStats.magSize,
        magSize: pStats.magSize,
        reserve: pStats.magSize * 5,
      },
      secondary: {
        mag: sDef.magSize,
        magSize: sDef.magSize,
        reserve: sDef.reserveAmmo,
      },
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
    if (this.isPackAPunched && isPrim) {
      base.damage = Math.round(base.damage * 2.0);
    }
    if (this.config.loadout.perkId === 'ghost') {
      base.reloadTime *= 0.82;
    }
    return { def, stats: base, skinId: isPrim ? this.primarySkinId : this.secondarySkinId };
  }

  private rebuildFirstPersonWeapon(): void {
    if (this.weaponModel) {
      this.weaponPivot.remove(this.weaponModel);
      disposeObject3D(this.weaponModel);
      this.weaponModel = null;
    }
    const isPrim = this.activeSlot === 'primary';
    const wId = isPrim ? this.primaryWeaponId : this.secondaryWeaponId;
    const skinId = isPrim ? this.primarySkinId : this.secondarySkinId;
    const att = isPrim ? this.config.loadout.primaryAttachments : undefined;

    const model = buildWeaponModel(wId, skinId, att, this.maxAnisotropy, true);

    // Operator gloved left/right support hands in first-person
    const opSkin = getOperatorSkinById(this.config.loadout.operatorSkinId);
    const gloveMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(opSkin.gloveHex),
      roughness: 0.72,
      metalness: 0.2,
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(opSkin.clothHex),
      roughness: 0.85,
      metalness: 0.1,
    });
    const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.22), gloveMat);
    rightHand.position.set(0.02, -0.11, 0.18);
    const rightSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.24), sleeveMat);
    rightSleeve.position.set(0.04, -0.13, 0.36);
    model.add(rightHand, rightSleeve);

    this.weaponModel = model;
    this.weaponPivot.add(model);
    this.weaponPivot.position.set(0.24, -0.22, -0.44);
  }

  private setupMode(): void {
    const spawn = this.builtMap.allySpawns[0] || new THREE.Vector3(0, 0, 0);
    this.playerPos.set(spawn.x, this.builtMap.groundHeightAt(spawn.x, spawn.z), spawn.z);
    this.yaw = this.config.mode === 'multiplayer' ? Math.PI : 0;

    if (this.config.mode === 'multiplayer') {
      const sub = this.config.mpSubMode;
      this.scoreLimit = sub === 'domination' ? 100 : sub === 'ffa' ? 20 : 30;
      this.timeRemaining = 240;

      if (sub === 'domination') {
        this.setupDominationFlags();
        this.showBanner('DOMINATION', 'Capture & hold A, B, and C to reach 100 points');
      } else if (sub === 'ffa') {
        this.showBanner('FREE-FOR-ALL', 'First operator to 20 eliminations wins');
      } else {
        this.showBanner('TEAM DEATHMATCH', 'First squad to 30 eliminations wins');
      }

      // Spawn AI allies (except FFA) & enemies
      const allyCount = sub === 'ffa' ? 0 : 4;
      const enemyCount = sub === 'ffa' ? 7 : 5;
      for (let i = 0; i < allyCount; i++) {
        this.spawnOperatorBot(`ally_${i}`, 'ally', i);
      }
      for (let i = 0; i < enemyCount; i++) {
        this.spawnOperatorBot(`enemy_${i}`, 'enemy', i + 5);
      }
    } else if (this.config.mode === 'zombies') {
      this.timeRemaining = 0;
      this.zombieWave = 1;
      this.zombiePoints = 600;
      this.startZombieWave(1);
    } else {
      // Battle Royale
      this.brTotal = 20;
      this.armor = 100;
      this.armorPlates = 2;
      this.brStormRadius = 115;
      this.brTargetStormRadius = 78;
      this.brStormPhase = 1;
      this.brStormTimer = 25;
      this.timeRemaining = 420;

      // Visible blue energy storm cylinder
      const stormGeo = new THREE.CylinderGeometry(1, 1, 95, 48, 1, true);
      const stormMat = new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.brStormMesh = new THREE.Mesh(stormGeo, stormMat);
      this.brStormMesh.position.set(0, 42, 0);
      this.brStormMesh.scale.set(this.brStormRadius, 1, this.brStormRadius);
      this.scene.add(this.brStormMesh);

      // Spawn 19 Battle Royale AI Operators
      for (let i = 0; i < this.brTotal - 1; i++) {
        this.spawnOperatorBot(`br_${i}`, 'enemy', i);
      }

      // Spawn 18 Ground Loot Crates
      this.builtMap.lootSpawns.forEach((pos, idx) => {
        const mesh = buildLootCrate(false);
        mesh.position.copy(pos);
        this.scene.add(mesh);
        const w = WEAPONS[idx % 6];
        const sk = WEAPON_SKINS[idx % WEAPON_SKINS.length];
        this.lootEntities.push({
          id: `loot_${idx}`,
          mesh,
          position: pos.clone(),
          isAirdrop: false,
          collected: false,
          weaponId: w.id,
          skinId: sk.id,
        });
      });

      this.showBanner('BATTLE ROYALE', '20 Operators Dropped · Eliminate rivals & stay inside the Safe Zone');
    }
  }

  private setupDominationFlags(): void {
    this.domFlags = this.builtMap.domZones.map((z) => {
      const y = this.builtMap.groundHeightAt(z.x, z.z);
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 7, 10),
        new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
      );
      beacon.position.set(z.x, y + 3.5, z.z);
      this.scene.add(beacon);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(3.4, 3.85, 32),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(z.x, y + 0.06, z.z);
      this.scene.add(ring);

      return {
        label: z.label,
        x: z.x,
        z: z.z,
        owner: 'neutral',
        progress: 0,
        beaconMesh: beacon,
      };
    });
  }

  private spawnOperatorBot(id: string, team: 'ally' | 'enemy', seed: number): void {
    const opSkin = OPERATOR_SKINS[seed % OPERATOR_SKINS.length];
    const wDef = WEAPONS[seed % 5];
    const wSkin = WEAPON_SKINS[(seed * 3) % WEAPON_SKINS.length];
    const mesh = buildOperatorModel(
      opSkin,
      wDef.id,
      wSkin.id,
      this.config.mode === 'multiplayer' && this.config.mpSubMode !== 'ffa' ? team : 'enemy'
    );

    const spawns = team === 'ally' ? this.builtMap.allySpawns : this.builtMap.enemySpawns;
    const sp = spawns[seed % spawns.length] || new THREE.Vector3(10, 0, 10);
    const px = sp.x + (Math.random() - 0.5) * 6;
    const pz = sp.z + (Math.random() - 0.5) * 6;
    const py = this.builtMap.groundHeightAt(px, pz);
    mesh.position.set(px, py, pz);
    mesh.userData.botId = id;
    mesh.traverse((c) => {
      c.userData.botId = id;
    });
    this.scene.add(mesh);

    this.bots.push({
      id,
      name: BOT_CALLSIGNS[seed % BOT_CALLSIGNS.length],
      team,
      mesh,
      position: new THREE.Vector3(px, py, pz),
      yaw: Math.random() * Math.PI * 2,
      hp: this.config.mode === 'battle_royale' ? 140 : 100,
      maxHp: this.config.mode === 'battle_royale' ? 140 : 100,
      alive: true,
      respawnTimer: 0,
      shootCooldown: 0.6 + Math.random() * 1.1,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 1.5,
      waypoint: this.pickRandomWaypoint(),
      weaponName: wDef.name,
      walkPhase: Math.random() * 6,
      damage: this.config.mode === 'battle_royale' ? 9 : 8,
      speed: 5.2 + (seed % 3) * 0.45,
    });
  }

  private startZombieWave(wave: number): void {
    this.zombieWave = wave;
    this.zombiesToSpawn = 6 + wave * 3;
    this.zombieSpawnTimer = 1.4;
    this.showBanner(`WAVE ${wave}`, `${this.zombiesToSpawn} Undead approaching — defend the sector`);
  }

  private spawnZombie(): void {
    const roll = Math.random();
    const variant: 'walker' | 'runner' | 'brute' =
      this.zombieWave >= 3 && roll > 0.82
        ? 'brute'
        : this.zombieWave >= 2 && roll > 0.48
        ? 'runner'
        : 'walker';

    const mesh = buildZombieModel(variant);
    const sp = this.builtMap.enemySpawns[Math.floor(Math.random() * this.builtMap.enemySpawns.length)];
    const px = sp.x + (Math.random() - 0.5) * 6;
    const pz = sp.z + (Math.random() - 0.5) * 6;
    const py = this.builtMap.groundHeightAt(px, pz);
    mesh.position.set(px, py, pz);

    const id = `z_${Date.now()}_${Math.random()}`;
    mesh.traverse((c) => {
      c.userData.botId = id;
    });
    this.scene.add(mesh);

    const baseHp = variant === 'brute' ? 230 : variant === 'runner' ? 80 : 105;
    const scaledHp = Math.round(baseHp * (1 + (this.zombieWave - 1) * 0.22));
    this.bots.push({
      id,
      name: variant === 'brute' ? 'Armored Brute' : variant === 'runner' ? 'Feral Runner' : 'Undead',
      team: 'zombie',
      variant,
      mesh,
      position: new THREE.Vector3(px, py, pz),
      yaw: 0,
      hp: scaledHp,
      maxHp: scaledHp,
      alive: true,
      respawnTimer: 0,
      shootCooldown: 0.7,
      strafeDir: 1,
      strafeTimer: 1,
      waypoint: this.playerPos.clone(),
      weaponName: 'Claw',
      walkPhase: Math.random() * 6,
      damage: variant === 'brute' ? 26 : 15,
      speed: variant === 'runner' ? 6.4 : variant === 'brute' ? 3.5 : 4.2 + this.zombieWave * 0.14,
    });
  }

  private pickRandomWaypoint(): THREE.Vector3 {
    const r = this.builtMap.arenaRadius * 0.72;
    const x = (Math.random() * 2 - 1) * r;
    const z = (Math.random() * 2 - 1) * r;
    return new THREE.Vector3(x, this.builtMap.groundHeightAt(x, z), z);
  }

  private showBanner(text: string, sub = ''): void {
    this.bannerText = text;
    this.bannerSub = sub;
    this.bannerTimer = 3.2;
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

  // ==================== INPUT & PUBLIC ACTIONS ====================

  public requestPointerLock(): void {
    if (this.disposed || this.matchEnded) return;
    this.paused = false;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Fallback drag aim remains active automatically
    }
    this.pushHud();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.pushHud();
  }

  public triggerFireDown(down: boolean): void {
    this.mouseFireDown = down;
    if (down) this.tryFireWeapon();
  }

  public triggerAdsToggle(): void {
    this.isAds = !this.isAds;
  }

  public triggerReload(): void {
    this.startReload();
  }

  public triggerSwapWeapon(slot?: WeaponSlot): void {
    const next: WeaponSlot = slot ?? (this.activeSlot === 'primary' ? 'secondary' : 'primary');
    if (next === this.activeSlot) return;
    this.activeSlot = next;
    this.isReloading = false;
    this.isAds = false;
    this.rebuildFirstPersonWeapon();
    soundEngine.playUiClick();
  }

  public triggerThrowGrenade(): void {
    if (this.grenades <= 0 || this.paused || this.matchEnded) return;
    this.grenades--;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x3f5436, metalness: 0.5, roughness: 0.5 })
    );
    this.camera.getWorldDirection(_forward);
    mesh.position.copy(this.camera.position).addScaledVector(_forward, 0.7);
    this.scene.add(mesh);

    const vel = _forward.clone().multiplyScalar(19);
    vel.y += 4.5;
    this.activeGrenades.push({ mesh, vel, fuse: 2.0 });
    soundEngine.playUiClick();
  }

  public triggerArmorPlate(): void {
    if (this.config.mode !== 'battle_royale' || this.armorPlates <= 0 || this.armor >= this.maxArmor) return;
    this.armorPlates--;
    this.armor = Math.min(this.maxArmor, this.armor + 50);
    soundEngine.playPickup();
    this.showBanner('ARMOR APPLIED', `Shield restored to ${Math.round(this.armor)}`);
  }

  public triggerScorestreak(): void {
    if (this.config.mode !== 'multiplayer') return;
    if (this.airstrikeReady) {
      this.airstrikeReady = false;
      soundEngine.playExplosion();
      this.showBanner('PREDATOR STRIKE INBOUND', 'Target cluster eliminated');
      let hits = 0;
      for (const b of this.bots) {
        if (b.alive && b.team === 'enemy' && hits < 3) {
          this.killBot(b, 'Predator Strike', false, true);
          hits++;
        }
      }
      return;
    }
    if (this.uavReady) {
      this.uavReady = false;
      this.uavTimer = 22;
      soundEngine.playPickup();
      this.showBanner('UAV ONLINE', 'Hostile radar sweep active for 22s');
    }
  }

  public triggerInteract(): void {
    if (this.nearStationId) {
      const st = this.builtMap.zombieStations.find((s) => s.id === this.nearStationId);
      if (!st) return;
      if (this.zombiePoints < st.cost) {
        this.showBanner('INSUFFICIENT POINTS', `Need ${st.cost} PTS`);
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
        this.showBanner('JUGGERNOG EQUIPPED', 'Maximum health doubled to 200');
      } else if (st.kind === 'pack_a_punch') {
        this.isPackAPunched = true;
        this.primarySkinId = this.primarySkinId === 'dark_matter' ? 'morningstar' : 'dark_matter';
        this.ammoState.primary.magSize = Math.round(this.ammoState.primary.magSize * 1.6);
        this.ammoState.primary.mag = this.ammoState.primary.magSize;
        this.ammoState.primary.reserve = this.ammoState.primary.magSize * 6;
        this.rebuildFirstPersonWeapon();
        this.showBanner('PACK-A-PUNCHED!', '2x Weapon Damage · Extended Energy Mag');
      } else if (st.kind === 'mystery_box') {
        const primaries = WEAPONS.filter((w) => w.slot === 'primary');
        const pick = primaries[Math.floor(Math.random() * primaries.length)];
        const mythicSkins = WEAPON_SKINS.filter((s) => s.rarity === 'Mythic' || s.rarity === 'Legendary' || s.rarity === 'Completionist');
        const skin = mythicSkins[Math.floor(Math.random() * mythicSkins.length)];
        this.primaryWeaponId = pick.id;
        this.primarySkinId = skin.id;
        this.activeSlot = 'primary';
        this.initAmmoFromLoadout();
        this.rebuildFirstPersonWeapon();
        this.showBanner('MYSTERY BOX', `Equipped ${pick.name} — ${skin.name}`);
      }
      return;
    }

    if (this.nearLootId) {
      const loot = this.lootEntities.find((l) => l.id === this.nearLootId && !l.collected);
      if (!loot) return;
      loot.collected = true;
      loot.mesh.visible = false;
      soundEngine.playPickup();

      if (loot.isAirdrop) {
        this.armor = this.maxArmor;
        this.armorPlates = Math.min(5, this.armorPlates + 3);
        this.grenades = Math.min(4, this.grenades + 2);
        this.primaryWeaponId = this.config.loadout.primaryWeaponId;
        this.primarySkinId = this.config.loadout.primarySkinId;
        this.initAmmoFromLoadout();
        this.rebuildFirstPersonWeapon();
        this.showBanner('AIRDROP SECURED', 'Custom Loadout + Full Level 3 Armor');
      } else {
        this.armorPlates = Math.min(5, this.armorPlates + 1);
        this.hp = Math.min(this.maxHp, this.hp + 25);
        this.ammoState.primary.reserve += this.ammoState.primary.magSize * 2;
        if (loot.weaponId && loot.skinId && Math.random() > 0.45) {
          this.primaryWeaponId = loot.weaponId;
          this.primarySkinId = loot.skinId;
          this.initAmmoFromLoadout();
          this.rebuildFirstPersonWeapon();
          this.showBanner('LOOT ACQUIRED', `${getWeaponById(loot.weaponId).name} (${getWeaponSkinById(loot.skinId).name}) + Armor Plate`);
        } else {
          this.showBanner('SUPPLIES LOOTED', '+1 Armor Plate · +25 HP · Ammo');
        }
      }
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDown);
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHud();
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.paused || this.matchEnded) return;
    if (!this.pointerLocked) {
      if (e.button === 0) {
        this.requestPointerLock();
        this.dragAiming = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.mouseFireDown = true;
        this.tryFireWeapon();
      } else if (e.button === 2) {
        this.isAds = true;
      }
      return;
    }
    if (e.button === 0) {
      this.mouseFireDown = true;
      this.tryFireWeapon();
    } else if (e.button === 2) {
      this.isAds = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseFireDown = false;
      this.dragAiming = false;
    } else if (e.button === 2) {
      this.isAds = false;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.paused || this.matchEnded) return;
    const sens = this.isAds ? 0.0013 : 0.0022;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.35, 1.35);
    } else if (this.dragAiming) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.yaw -= dx * sens * 1.35;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * 1.35, -1.35, 1.35);
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.matchEnded) return;
    this.keys[e.code] = true;

    if (e.code === 'KeyP') {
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
    if (e.code === 'Space' && this.onGround) {
      this.playerVelY = 7.4;
      this.onGround = false;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  // ==================== WEAPON FIRING & RELOAD ====================

  private startReload(): void {
    const { def, stats } = this.getActiveWeaponComputed();
    if (def.isMelee || this.isReloading) return;
    const slotAmmo = this.ammoState[this.activeSlot];
    if (slotAmmo.mag >= slotAmmo.magSize || slotAmmo.reserve <= 0) return;

    this.isReloading = true;
    this.reloadDuration = stats.reloadTime;
    this.reloadTimer = stats.reloadTime;
    this.isAds = false;
    soundEngine.playReload();
  }

  private tryFireWeapon(): void {
    if (this.paused || this.matchEnded || this.isReloading || this.fireCooldown > 0) return;
    const { def, stats } = this.getActiveWeaponComputed();
    const slotAmmo = this.ammoState[this.activeSlot];

    if (!def.isMelee && slotAmmo.mag <= 0) {
      this.startReload();
      return;
    }

    this.fireCooldown = 60 / def.rpm;
    if (!def.isMelee) {
      slotAmmo.mag--;
      if (slotAmmo.mag === 0 && slotAmmo.reserve > 0) {
        this.startReload();
      }
    } else {
      this.meleeSwingTimer = 0.22;
    }

    soundEngine.playShot(def.category, stats.suppressed);

    // Muzzle flash & recoil
    if (!def.isMelee) {
      this.muzzleLight.intensity = stats.suppressed ? 1.4 : 4.2;
      this.muzzleFlashTimer = 0.045;
      this.recoilKick = Math.min(0.14, this.recoilKick + 0.055);
      this.pitch = THREE.MathUtils.clamp(this.pitch + stats.recoilPitch * (this.isAds ? 0.65 : 1), -1.35, 1.35);
    }

    // Raycast shots (supports multi-pellet shotgun)
    const spread = this.isAds ? stats.spreadAds : stats.spreadHip;
    const aliveEnemyMeshes: THREE.Object3D[] = [];
    for (const b of this.bots) {
      if (b.alive && b.team !== 'ally') {
        aliveEnemyMeshes.push(b.mesh);
      }
    }

    const targets = [...aliveEnemyMeshes, ...this.builtMap.raycastMeshes];
    let hitAny = false;
    let anyHeadshot = false;
    let anyKill = false;

    this.camera.getWorldPosition(_rayOrigin);
    for (let p = 0; p < def.pellets; p++) {
      this.camera.getWorldDirection(_rayDir);
      if (spread > 0) {
        _rayDir.x += (Math.random() - 0.5) * spread * 2;
        _rayDir.y += (Math.random() - 0.5) * spread * 2;
        _rayDir.z += (Math.random() - 0.5) * spread * 2;
        _rayDir.normalize();
      }

      this.raycaster.set(_rayOrigin, _rayDir);
      this.raycaster.far = stats.rangeMeters;
      const hits = this.raycaster.intersectObjects(targets, true);

      let endPoint = _vecA.copy(_rayOrigin).addScaledVector(_rayDir, Math.min(55, stats.rangeMeters));
      if (hits.length > 0) {
        const hit = hits[0];
        endPoint = hit.point;
        const botId = hit.object.userData.botId as string | undefined;
        if (botId) {
          const bot = this.bots.find((b) => b.id === botId && b.alive);
          if (bot && bot.team !== 'ally') {
            const isHead = hit.object.userData.hitPart === 'head';
            const dmg = Math.round(stats.damage * (isHead ? def.headshotMult : 1));
            hitAny = true;
            if (isHead) anyHeadshot = true;
            bot.hp -= dmg;
            if (this.config.mode === 'zombies') {
              this.zombiePoints += 10;
            }
            this.spawnImpactSparks(hit.point, isHead ? 0xf59e0b : 0xef4444);
            if (bot.hp <= 0) {
              anyKill = true;
              this.killBot(bot, def.name, isHead, true);
            }
          }
        } else {
          this.spawnImpactSparks(hit.point, 0xd4d4d8);
        }
      }

      if (!def.isMelee) {
        this.spawnTracer(endPoint, this.isPackAPunched ? 0xd946ef : 0xfef08a);
      }
    }

    if (hitAny) {
      this.hitMarkerTimer = 0.16;
      this.hitMarkerHeadshot = anyHeadshot;
      this.hitMarkerKill = anyKill;
      soundEngine.playHitmarker(anyHeadshot, anyKill);
    }
  }

  private spawnTracer(endPoint: THREE.Vector3, colorHex: number): void {
    const start = new THREE.Vector3(0.18, -0.14, -0.75).applyMatrix4(this.camera.matrixWorld);
    const geo = new THREE.BufferGeometry().setFromPoints([start, endPoint.clone()]);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.72 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ mesh: line, life: 0.065 });
  }

  private spawnImpactSparks(point: THREE.Vector3, colorHex: number): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    const geo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(point);
      this.scene.add(m);
      this.sparks.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6),
        life: 0.25,
      });
    }
  }

  private killBot(bot: BotEntity, weaponName: string, headshot: boolean, byPlayer: boolean): void {
    if (!bot.alive) return;
    bot.alive = false;
    bot.mesh.visible = false;

    if (byPlayer) {
      this.kills++;
      this.streak++;
      if (headshot) this.headshots++;

      if (this.config.loadout.perkId === 'scavenger') {
        this.ammoState.primary.reserve += Math.round(this.ammoState.primary.magSize * 0.5);
      }

      this.pushKillFeed('YOU', bot.name, weaponName, headshot, true, false);

      if (this.config.mode === 'multiplayer') {
        if (this.config.mpSubMode !== 'domination') {
          this.allyScore++;
        }
        if (this.streak === 3) {
          this.uavReady = true;
          this.showBanner('UAV READY', 'Press E to deploy Hostile Radar Sweep');
        } else if (this.streak === 5) {
          this.airstrikeReady = true;
          this.showBanner('PREDATOR STRIKE READY', 'Press E to launch Airstrike');
        }
        if (this.config.mpSubMode !== 'domination' && this.allyScore >= this.scoreLimit) {
          this.finishMatch(true, 'VICTORY', `Match Target Reached (${this.allyScore} Eliminations)`);
        }
      } else if (this.config.mode === 'zombies') {
        this.zombiePoints += headshot ? 150 : 100;
      } else if (this.config.mode === 'battle_royale') {
        const remaining = this.getBrAliveCount();
        if (remaining <= 1) {
          this.finishMatch(true, 'VICTORY ROYALE', 'Last Operator Standing on Isolated Island');
        }
      }
    }

    if (this.config.mode === 'multiplayer') {
      bot.respawnTimer = 3.2;
    } else if (this.config.mode === 'zombies') {
      this.scene.remove(bot.mesh);
      disposeObject3D(bot.mesh);
    }
  }

  private damagePlayer(amount: number, attackerName: string, weaponName: string): void {
    if (this.matchEnded) return;
    this.damageFlash = 0.55;
    this.regenDelay = 4.2;
    soundEngine.playDamage();

    let rem = amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, rem * 0.7);
      this.armor -= absorbed;
      rem -= absorbed;
    }
    this.hp -= rem;

    if (this.hp <= 0) {
      this.hp = 0;
      this.deaths++;
      this.streak = 0;
      this.pushKillFeed(attackerName, 'YOU', weaponName, false, false, true);

      if (this.config.mode === 'multiplayer') {
        if (this.config.mpSubMode !== 'domination') {
          this.enemyScore++;
        }
        if (this.config.mpSubMode !== 'domination' && this.enemyScore >= this.scoreLimit) {
          this.finishMatch(false, 'DEFEAT', 'Opposing squad reached the score limit');
          return;
        }
        // Respawn player
        this.hp = this.maxHp;
        const sp = this.builtMap.allySpawns[Math.floor(Math.random() * this.builtMap.allySpawns.length)];
        this.playerPos.set(sp.x, this.builtMap.groundHeightAt(sp.x, sp.z), sp.z);
        this.showBanner('ELIMINATED', `Eliminated by ${attackerName} · Respawned`);
      } else if (this.config.mode === 'zombies') {
        this.finishMatch(false, 'OVERRUN', `Survived until Wave ${this.zombieWave}`);
      } else {
        const place = this.getBrAliveCount();
        this.finishMatch(false, `ELIMINATED #${place}`, `Eliminated by ${attackerName} in Battle Royale`, place);
      }
    }
  }

  private getBrAliveCount(): number {
    let count = this.hp > 0 ? 1 : 0;
    for (const b of this.bots) {
      if (b.alive) count++;
    }
    return count;
  }

  private finishMatch(victory: boolean, headline: string, subtitle: string, placement?: number): void {
    if (this.matchEnded) return;
    this.matchEnded = true;
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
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

  // ==================== COLLISION & UPDATE LOOP ====================

  private resolveHorizontalCollisions(pos: THREE.Vector3, radius: number): void {
    const limit = this.builtMap.arenaRadius;
    pos.x = THREE.MathUtils.clamp(pos.x, -limit, limit);
    pos.z = THREE.MathUtils.clamp(pos.z, -limit, limit);

    for (const box of this.builtMap.colliders) {
      if (pos.y > box.maxY - 0.25) continue;
      const closestX = THREE.MathUtils.clamp(pos.x, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, box.minZ, box.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          // Inside box: push out along smallest overlap
          const penL = Math.abs(pos.x - box.minX);
          const penR = Math.abs(box.maxX - pos.x);
          const penT = Math.abs(pos.z - box.minZ);
          const penB = Math.abs(box.maxZ - pos.z);
          const m = Math.min(penL, penR, penT, penB);
          if (m === penL) pos.x = box.minX - radius;
          else if (m === penR) pos.x = box.maxX + radius;
          else if (m === penT) pos.z = box.minZ - radius;
          else pos.z = box.maxZ + radius;
        }
      }
    }
  }

  private updatePlayer(dt: number): void {
    const { def, stats } = this.getActiveWeaponComputed();
    const isCrouch = Boolean(this.keys['KeyC'] || this.keys['ControlLeft']);
    const isSprint = Boolean(this.keys['ShiftLeft'] && !this.isAds && !isCrouch && this.keys['KeyW']);

    let moveX = 0;
    let moveZ = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveZ += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveZ -= 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveX -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveX += 1;

    let speed = 6.8 * stats.moveSpeedMult;
    if (this.config.loadout.perkId === 'agile') speed *= 1.12;
    if (isSprint) speed *= 1.38;
    if (isCrouch) speed *= 0.56;
    if (this.isAds) speed *= 0.65;

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const moving = moveX !== 0 || moveZ !== 0;
    if (moving) {
      _vecA.set(0, 0, 0).addScaledVector(_forward, moveZ).addScaledVector(_right, moveX).normalize();
      this.playerPos.x += _vecA.x * speed * dt;
      this.playerPos.z += _vecA.z * speed * dt;
      this.weaponBobPhase += dt * (isSprint ? 13 : 8.5);
    }

    // Gravity & terrain height
    this.playerVelY -= 20 * dt;
    this.playerPos.y += this.playerVelY * dt;
    const groundY = this.builtMap.groundHeightAt(this.playerPos.x, this.playerPos.z);
    if (this.playerPos.y <= groundY) {
      this.playerPos.y = groundY;
      this.playerVelY = 0;
      this.onGround = true;
    }

    this.resolveHorizontalCollisions(this.playerPos, 0.58);

    // Smooth eye height + camera rotation
    const eyeHeight = isCrouch ? 1.12 : 1.66;
    this.camera.position.set(this.playerPos.x, this.playerPos.y + eyeHeight, this.playerPos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    // Smooth FOV zoom for ADS & Sprint
    const targetFov = this.isAds ? stats.adsFov : isSprint && moving ? 80 : 74;
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 11, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // First-person weapon sway, ADS centering, reload dip, recoil kickback
    this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 14, dt);
    const bobX = moving ? Math.cos(this.weaponBobPhase) * (this.isAds ? 0.004 : 0.015) : 0;
    const bobY = moving ? Math.abs(Math.sin(this.weaponBobPhase)) * (this.isAds ? 0.004 : 0.015) : 0;

    const targetX = this.isAds ? 0 : 0.24;
    const targetY = this.isReloading ? -0.44 : this.isAds ? -0.135 : -0.22;
    const targetZ = this.isAds ? -0.34 : -0.44;

    this.weaponPivot.position.x = THREE.MathUtils.damp(this.weaponPivot.position.x, targetX + bobX, 14, dt);
    this.weaponPivot.position.y = THREE.MathUtils.damp(this.weaponPivot.position.y, targetY - bobY, 14, dt);
    this.weaponPivot.position.z = THREE.MathUtils.damp(this.weaponPivot.position.z, targetZ + this.recoilKick, 16, dt);

    if (this.meleeSwingTimer > 0) {
      this.meleeSwingTimer -= dt;
      this.weaponPivot.rotation.z = Math.sin((this.meleeSwingTimer / 0.22) * Math.PI) * 1.1;
    } else {
      this.weaponPivot.rotation.z = THREE.MathUtils.damp(this.weaponPivot.rotation.z, 0, 12, dt);
    }

    // Hide 3D gun while looking through full-screen sniper scope
    if (this.weaponModel) {
      this.weaponModel.visible = !(this.isAds && def.isSniperScope);
    }

    // Automatic firing
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.mouseFireDown && def.automatic && !this.isReloading) {
      this.tryFireWeapon();
    }

    // Reload timer
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        const slot = this.ammoState[this.activeSlot];
        const needed = slot.magSize - slot.mag;
        const load = Math.min(needed, slot.reserve);
        slot.mag += load;
        slot.reserve -= load;
      }
    }

    // Health regeneration (MP & Zombies)
    if (this.config.mode !== 'battle_royale' && this.hp < this.maxHp) {
      if (this.regenDelay > 0) this.regenDelay -= dt;
      else this.hp = Math.min(this.maxHp, this.hp + 18 * dt);
    }
  }

  private updateBots(dt: number): void {
    const isZombies = this.config.mode === 'zombies';
    const isBr = this.config.mode === 'battle_royale';

    for (const bot of this.bots) {
      if (!bot.alive) {
        if (this.config.mode === 'multiplayer' && bot.respawnTimer > 0) {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            const spawns = bot.team === 'ally' ? this.builtMap.allySpawns : this.builtMap.enemySpawns;
            const sp = spawns[Math.floor(Math.random() * spawns.length)];
            bot.position.set(
              sp.x + (Math.random() - 0.5) * 6,
              this.builtMap.groundHeightAt(sp.x, sp.z),
              sp.z + (Math.random() - 0.5) * 6
            );
            bot.hp = bot.maxHp;
            bot.alive = true;
            bot.mesh.visible = true;
            bot.mesh.position.copy(bot.position);
          }
        }
        continue;
      }

      // Zombies always pursue the player
      if (isZombies) {
        _vecB.subVectors(this.playerPos, bot.position);
        _vecB.y = 0;
        const dist = _vecB.length();
        if (dist > 0.1) {
          _vecB.normalize();
          bot.yaw = Math.atan2(-_vecB.x, -_vecB.z);
          if (dist > 1.75) {
            bot.position.x += _vecB.x * bot.speed * dt;
            bot.position.z += _vecB.z * bot.speed * dt;
            this.resolveHorizontalCollisions(bot.position, 0.55);
          } else {
            bot.shootCooldown -= dt;
            if (bot.shootCooldown <= 0) {
              bot.shootCooldown = 1.05;
              this.damagePlayer(bot.damage, bot.name, 'Claw');
            }
          }
        }
      } else {
        // Operator Bot AI (MP & BR)
        // Find nearest hostile target (player or hostile bot)
        let targetPos: THREE.Vector3 | null = null;
        let targetBot: BotEntity | null = null;
        let targetIsPlayer = false;
        let bestDist = isBr ? 62 : 44;

        if (bot.team === 'enemy' && this.hp > 0) {
          const dPlayer = bot.position.distanceTo(this.playerPos);
          if (dPlayer < bestDist) {
            bestDist = dPlayer;
            targetPos = this.playerPos;
            targetIsPlayer = true;
          }
        }

        for (const other of this.bots) {
          if (!other.alive || other.id === bot.id) continue;
          const hostile =
            this.config.mpSubMode === 'ffa' || isBr ? true : other.team !== bot.team;
          if (!hostile) continue;
          const d = bot.position.distanceTo(other.position);
          if (d < bestDist) {
            bestDist = d;
            targetPos = other.position;
            targetBot = other;
            targetIsPlayer = false;
          }
        }

        // BR Storm Pull
        if (isBr) {
          const distCenter = Math.hypot(
            bot.position.x - this.brStormCenterX,
            bot.position.z - this.brStormCenterZ
          );
          if (distCenter > this.brStormRadius - 6) {
            bot.waypoint.set(
              this.brStormCenterX + (Math.random() - 0.5) * this.brStormRadius * 0.6,
              0,
              this.brStormCenterZ + (Math.random() - 0.5) * this.brStormRadius * 0.6
            );
            if (distCenter > this.brStormRadius) {
              bot.hp -= 5 * dt;
              if (bot.hp <= 0) {
                this.pushKillFeed('Storm', bot.name, 'Safe Zone', false, false, false);
                this.killBot(bot, 'Storm', false, false);
                if (this.getBrAliveCount() <= 1 && this.hp > 0) {
                  this.finishMatch(true, 'VICTORY ROYALE', 'Last Operator Standing on Isolated Island');
                }
                continue;
              }
            }
          }
        }

        if (targetPos && bestDist < (isBr ? 48 : 34)) {
          _vecB.subVectors(targetPos, bot.position);
          _vecB.y = 0;
          const dist = _vecB.length();
          if (dist > 0.1) _vecB.normalize();
          bot.yaw = Math.atan2(-_vecB.x, -_vecB.z);

          // Strafe & hold optimal engagement range
          bot.strafeTimer -= dt;
          if (bot.strafeTimer <= 0) {
            bot.strafeTimer = 1.1 + Math.random() * 1.3;
            bot.strafeDir *= -1;
          }
          _vecC.set(-_vecB.z * bot.strafeDir, 0, _vecB.x * bot.strafeDir);
          const approach = dist > 16 ? 0.65 : dist < 8 ? -0.45 : 0;
          bot.position.x += (_vecC.x * 0.6 + _vecB.x * approach) * bot.speed * dt;
          bot.position.z += (_vecC.z * 0.6 + _vecB.z * approach) * bot.speed * dt;
          this.resolveHorizontalCollisions(bot.position, 0.55);

          // Line-of-sight check & shooting
          bot.shootCooldown -= dt;
          if (bot.shootCooldown <= 0) {
            bot.shootCooldown = isBr ? 0.65 + Math.random() * 0.55 : 0.48 + Math.random() * 0.45;
            const eyeFrom = _vecA.set(bot.position.x, bot.position.y + 1.45, bot.position.z);
            const eyeTo = _vecC.set(targetPos.x, targetPos.y + 1.3, targetPos.z);
            const dir = eyeTo.clone().sub(eyeFrom);
            const rayDist = dir.length();
            dir.normalize();

            this.raycaster.set(eyeFrom, dir);
            this.raycaster.far = rayDist - 0.5;
            const blocked = this.raycaster.intersectObjects(this.builtMap.raycastMeshes, false).length > 0;
            if (!blocked) {
              // Visual bot tracer
              const geo = new THREE.BufferGeometry().setFromPoints([eyeFrom.clone(), eyeTo.clone()]);
              const mat = new THREE.LineBasicMaterial({
                color: bot.team === 'ally' ? 0x38bdf8 : 0xf97316,
                transparent: true,
                opacity: 0.65,
              });
              const line = new THREE.Line(geo, mat);
              this.scene.add(line);
              this.tracers.push({ mesh: line, life: 0.08 });

              // Hit chance
              if (Math.random() < 0.42) {
                if (targetIsPlayer) {
                  this.damagePlayer(bot.damage, bot.name, bot.weaponName);
                } else if (targetBot && targetBot.alive) {
                  targetBot.hp -= bot.damage * 1.4;
                  if (targetBot.hp <= 0) {
                    this.pushKillFeed(bot.name, targetBot.name, bot.weaponName, false, false, false);
                    this.killBot(targetBot, bot.weaponName, false, false);
                    if (this.config.mode === 'multiplayer' && this.config.mpSubMode === 'tdm') {
                      if (bot.team === 'ally') this.allyScore++;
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
          // Patrol toward waypoint
          _vecB.subVectors(bot.waypoint, bot.position);
          _vecB.y = 0;
          if (_vecB.length() < 3.2) {
            bot.waypoint = this.pickRandomWaypoint();
          } else {
            _vecB.normalize();
            bot.yaw = Math.atan2(-_vecB.x, -_vecB.z);
            bot.position.x += _vecB.x * bot.speed * dt;
            bot.position.z += _vecB.z * bot.speed * dt;
            this.resolveHorizontalCollisions(bot.position, 0.55);
          }
        }
      }

      // Ground & animate legs
      bot.position.y = this.builtMap.groundHeightAt(bot.position.x, bot.position.z);
      bot.mesh.position.copy(bot.position);
      bot.mesh.rotation.y = bot.yaw;

      bot.walkPhase += dt * bot.speed * 1.8;
      const swing = Math.sin(bot.walkPhase) * 0.45;
      const legL = bot.mesh.getObjectByName('leftLeg');
      const legR = bot.mesh.getObjectByName('rightLeg');
      if (legL) legL.rotation.x = swing;
      if (legR) legR.rotation.x = -swing;
    }
  }

  private updateModeMechanics(dt: number): void {
    // Match Timer (MP & BR)
    if (this.config.mode !== 'zombies') {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        if (this.config.mode === 'multiplayer') {
          const won = this.allyScore >= this.enemyScore;
          this.finishMatch(won, won ? 'VICTORY' : 'DEFEAT', 'Time limit expired');
        } else {
          this.finishMatch(true, 'SURVIVED', 'Match timer expired');
        }
      }
    }

    // UAV Timer
    if (this.uavTimer > 0) this.uavTimer = Math.max(0, this.uavTimer - dt);

    // Domination capture zones
    if (this.config.mode === 'multiplayer' && this.config.mpSubMode === 'domination') {
      for (const flag of this.domFlags) {
        let allies = 0;
        let enemies = 0;
        if (Math.hypot(this.playerPos.x - flag.x, this.playerPos.z - flag.z) < 4.5) allies++;
        for (const b of this.bots) {
          if (!b.alive) continue;
          if (Math.hypot(b.position.x - flag.x, b.position.z - flag.z) < 4.5) {
            if (b.team === 'ally') allies++;
            else enemies++;
          }
        }
        if (allies > enemies && flag.owner !== 'ally') {
          flag.progress = Math.min(1, flag.progress + dt * 0.35);
          if (flag.progress >= 1) {
            flag.owner = 'ally';
            (flag.beaconMesh.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
            this.showBanner(`ZONE ${flag.label} SECURED`, 'Friendly squad holds the objective');
          }
        } else if (enemies > allies && flag.owner !== 'enemy') {
          flag.progress = Math.max(-1, flag.progress - dt * 0.28);
          if (flag.progress <= -1) {
            flag.owner = 'enemy';
            (flag.beaconMesh.material as THREE.MeshBasicMaterial).color.setHex(0xef4444);
          }
        }
      }

      this.domTickTimer += dt;
      if (this.domTickTimer >= 1.5) {
        this.domTickTimer = 0;
        for (const f of this.domFlags) {
          if (f.owner === 'ally') this.allyScore++;
          else if (f.owner === 'enemy') this.enemyScore++;
        }
        if (this.allyScore >= this.scoreLimit) {
          this.finishMatch(true, 'VICTORY', 'Domination score limit reached');
        } else if (this.enemyScore >= this.scoreLimit) {
          this.finishMatch(false, 'DEFEAT', 'Opposing squad dominated the zones');
        }
      }
    }

    // Zombies spawning & station interaction check
    if (this.config.mode === 'zombies') {
      if (this.zombiesToSpawn > 0) {
        this.zombieSpawnTimer -= dt;
        const aliveCount = this.bots.filter((b) => b.alive).length;
        if (this.zombieSpawnTimer <= 0 && aliveCount < 14) {
          this.spawnZombie();
          this.zombiesToSpawn--;
          this.zombieSpawnTimer = Math.max(0.55, 1.8 - this.zombieWave * 0.12);
        }
      } else {
        const aliveCount = this.bots.filter((b) => b.alive).length;
        if (aliveCount === 0) {
          this.bots = [];
          this.startZombieWave(this.zombieWave + 1);
        }
      }

      // Check proximity to interactive stations
      this.nearStationId = null;
      this.interactPrompt = null;
      for (const st of this.builtMap.zombieStations) {
        if (Math.hypot(this.playerPos.x - st.x, this.playerPos.z - st.z) < 4.0) {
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

    // Battle Royale storm & loot proximity & periodic airdrops
    if (this.config.mode === 'battle_royale') {
      this.brStormTimer -= dt;
      if (this.brStormTimer <= 0 && this.brStormPhase < 5) {
        this.brStormPhase++;
        this.brTargetStormRadius = Math.max(12, this.brTargetStormRadius * 0.58);
        this.brStormTimer = 28;
        this.showBanner(`SAFE ZONE SHRINKING · PHASE ${this.brStormPhase}`, 'Move inside the cyan perimeter');
      }

      if (this.brStormRadius > this.brTargetStormRadius) {
        this.brStormRadius = Math.max(this.brTargetStormRadius, this.brStormRadius - dt * 2.4);
        if (this.brStormMesh) {
          this.brStormMesh.scale.set(this.brStormRadius, 1, this.brStormRadius);
        }
      }

      // Storm damage to player
      const distFromStorm = Math.hypot(
        this.playerPos.x - this.brStormCenterX,
        this.playerPos.z - this.brStormCenterZ
      );
      if (distFromStorm > this.brStormRadius) {
        this.hp -= (3.5 + this.brStormPhase * 1.4) * dt;
        this.damageFlash = Math.max(this.damageFlash, 0.25);
        if (this.hp <= 0) {
          this.damagePlayer(5, 'Storm', 'Safe Zone');
        }
      }

      // Periodic Airdrop Spawn
      this.brAirdropTimer -= dt;
      if (this.brAirdropTimer <= 0) {
        this.brAirdropTimer = 38;
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.random() * this.brStormRadius * 0.55;
        const ax = this.brStormCenterX + Math.cos(ang) * rad;
        const az = this.brStormCenterZ + Math.sin(ang) * rad;
        const ay = this.builtMap.groundHeightAt(ax, az);
        const dropMesh = buildLootCrate(true);
        dropMesh.position.set(ax, ay, az);
        this.scene.add(dropMesh);
        this.lootEntities.push({
          id: `airdrop_${Date.now()}`,
          mesh: dropMesh,
          position: new THREE.Vector3(ax, ay, az),
          isAirdrop: true,
          collected: false,
        });
        this.showBanner('AIRDROP INBOUND', 'Follow the golden beacon for Custom Loadout & Lvl 3 Armor');
      }

      // Loot Crate proximity prompt
      this.nearLootId = null;
      this.interactPrompt = null;
      for (const loot of this.lootEntities) {
        if (loot.collected) continue;
        if (Math.hypot(this.playerPos.x - loot.position.x, this.playerPos.z - loot.position.z) < 3.5) {
          this.nearLootId = loot.id;
          this.interactPrompt = {
            label: loot.isAirdrop ? 'Claim Supply Airdrop (Custom Loadout + Lvl 3 Armor)' : 'Open Tactical Loot Crate',
            canAfford: true,
            keyHint: 'F',
          };
          break;
        }
      }
    }
  }

  private updateEffects(dt: number): void {
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.muzzleLight.intensity = 0;
    }
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 1.4);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = '';
        this.bannerSub = '';
      }
    }

    // Tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        (tr.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    // Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      sp.vel.y -= 14 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        sp.mesh.geometry.dispose();
        (sp.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
      }
    }

    // Frag Grenades
    for (let i = this.activeGrenades.length - 1; i >= 0; i--) {
      const g = this.activeGrenades[i];
      g.fuse -= dt;
      g.vel.y -= 18 * dt;
      g.mesh.position.addScaledVector(g.vel, dt);
      const gy = this.builtMap.groundHeightAt(g.mesh.position.x, g.mesh.position.z) + 0.12;
      if (g.mesh.position.y < gy) {
        g.mesh.position.y = gy;
        g.vel.y *= -0.35;
        g.vel.x *= 0.65;
        g.vel.z *= 0.65;
      }
      if (g.fuse <= 0) {
        const expPos = g.mesh.position.clone();
        this.scene.remove(g.mesh);
        g.mesh.geometry.dispose();
        (g.mesh.material as THREE.Material).dispose();
        this.activeGrenades.splice(i, 1);

        soundEngine.playExplosion();
        this.spawnImpactSparks(expPos, 0xf97316);
        this.spawnImpactSparks(expPos, 0xfacc15);

        for (const bot of this.bots) {
          if (!bot.alive || bot.team === 'ally') continue;
          const dist = bot.position.distanceTo(expPos);
          if (dist < 10) {
            const dmg = Math.round((1 - dist / 10) * 165);
            bot.hp -= dmg;
            if (bot.hp <= 0) {
              this.killBot(bot, 'Frag Grenade', false, true);
            }
          }
        }
      }
    }
  }

  private pushHud(): void {
    const { def, skinId } = this.getActiveWeaponComputed();
    const skin = getWeaponSkinById(skinId);
    const slotAmmo = this.ammoState[this.activeSlot];

    const blips: MinimapBlip[] = [];
    for (const b of this.bots) {
      if (!b.alive) continue;
      if (b.team === 'ally') {
        blips.push({ x: b.position.x, z: b.position.z, kind: 'ally' });
      } else if (b.team === 'zombie') {
        blips.push({ x: b.position.x, z: b.position.z, kind: 'zombie' });
      } else {
        // Show enemies on radar when UAV is active, close range, or always in BR within 55m
        const dist = b.position.distanceTo(this.playerPos);
        if (this.uavTimer > 0 || dist < 32 || (this.config.mode === 'battle_royale' && dist < 55)) {
          blips.push({ x: b.position.x, z: b.position.z, kind: 'enemy' });
        }
      }
    }

    for (const f of this.domFlags) {
      blips.push({
        x: f.x,
        z: f.z,
        kind: f.label === 'A' ? 'zone_a' : f.label === 'B' ? 'zone_b' : 'zone_c',
        label: f.label,
        owner: f.owner,
      });
    }

    for (const st of this.builtMap.zombieStations) {
      blips.push({ x: st.x, z: st.z, kind: 'station', label: st.kind[0].toUpperCase() });
    }

    for (const l of this.lootEntities) {
      if (!l.collected && (l.isAirdrop || l.position.distanceTo(this.playerPos) < 42)) {
        blips.push({ x: l.position.x, z: l.position.z, kind: l.isAirdrop ? 'airdrop' : 'loot' });
      }
    }

    const now = performance.now();
    this.killFeed = this.killFeed.filter((k) => now - k.timestamp < 6500);

    const distStorm = Math.hypot(
      this.playerPos.x - this.brStormCenterX,
      this.playerPos.z - this.brStormCenterZ
    );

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
      ammoInMag: slotAmmo.mag,
      magSize: slotAmmo.magSize,
      ammoReserve: slotAmmo.reserve,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? 1 - Math.max(0, this.reloadTimer / this.reloadDuration) : 0,
      isAds: this.isAds,
      isSniperScoped: Boolean(this.isAds && def.isSniperScope),
      isSprinting: Boolean(this.keys['ShiftLeft'] && this.keys['KeyW']),
      isCrouching: Boolean(this.keys['KeyC']),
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
      domZones: this.domFlags.map((f) => ({ label: f.label, owner: f.owner, progress: f.progress })),
      zombieWave: this.zombieWave,
      zombiesRemaining: this.bots.filter((b) => b.alive).length + this.zombiesToSpawn,
      zombiePoints: this.zombiePoints,
      hasJuggernog: this.hasJuggernog,
      isPackAPunched: this.isPackAPunched,
      brAlive: this.getBrAliveCount(),
      brTotal: this.brTotal,
      brStormRadius: this.brStormRadius,
      brStormCenterX: this.brStormCenterX,
      brStormCenterZ: this.brStormCenterZ,
      brInStorm: this.config.mode === 'battle_royale' && distStorm > this.brStormRadius,
      brStormPhase: this.brStormPhase,
      hitMarkerTimer: this.hitMarkerTimer,
      hitMarkerHeadshot: this.hitMarkerHeadshot,
      hitMarkerKill: this.hitMarkerKill,
      damageFlash: this.damageFlash,
      bannerText: this.bannerText,
      bannerSub: this.bannerSub,
      killFeed: [...this.killFeed],
      interactPrompt: this.interactPrompt,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.yaw,
      arenaRadius: this.builtMap.arenaRadius,
      blips,
      pointerLocked: this.pointerLocked,
      paused: this.paused,
    });
  }

  private tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(0.05, this.clock.getDelta());

    if (!this.paused && !this.matchEnded) {
      this.updatePlayer(dt);
      this.updateBots(dt);
      this.updateModeMechanics(dt);
      this.updateEffects(dt);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.065) {
      this.hudThrottle = 0;
      this.pushHud();
    }

    scheduleNextFrame(this.renderer, this.isSoftwareGl, this.tick, (id, isTimeout) => {
      this.handleId = id;
      this.handleIsTimeout = isTimeout;
    });
  };

  public dispose(): void {
    this.disposed = true;
    if (this.handleIsTimeout) clearTimeout(this.handleId);
    else cancelAnimationFrame(this.handleId);

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.onMouseDown);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('webglcontextlost', this.onContextLost);

    disposeObject3D(this.scene);
    this.envTex.dispose();
    this.renderer.dispose();
  }
}
