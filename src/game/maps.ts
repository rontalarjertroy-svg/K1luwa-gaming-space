import * as THREE from 'three';
import { getMapById } from './catalog';
import { buildZombieStation } from './models';
import { EnvTextureKind, getEnvTexture } from './textures';
import { MapId } from './types';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface MapStationData {
  id: string;
  kind: 'mystery_box' | 'juggernog' | 'pack_a_punch' | 'ammo';
  label: string;
  cost: number;
  x: number;
  z: number;
}

export interface BuiltMap {
  group: THREE.Group;
  colliders: BoxCollider[];
  raycastMeshes: THREE.Object3D[];
  groundHeightAt: (x: number, z: number) => number;
  allySpawns: THREE.Vector3[];
  enemySpawns: THREE.Vector3[];
  domZones: Array<{ label: string; x: number; z: number }>;
  zombieStations: MapStationData[];
  lootSpawns: THREE.Vector3[];
  arenaRadius: number;
}

function createTerrainHeightFn(mapId: MapId): (x: number, z: number) => number {
  if (mapId === 'isolated') {
    return (x: number, z: number) => {
      const dist = Math.hypot(x, z);
      // Flatten central military compound slightly
      const centerFlat = THREE.MathUtils.smoothstep(dist, 16, 42);
      const hills =
        (Math.sin(x * 0.032) * Math.cos(z * 0.032) * 5.8 +
          Math.sin(x * 0.07 + 1.2) * Math.sin(z * 0.065) * 2.4 +
          Math.cos((x + z) * 0.025) * 2.6) *
        centerFlat;
      // Gently slope down near coast
      const coastDrop = dist > 102 ? -(dist - 102) * 0.14 : 0;
      return Math.max(-1.8, hills + coastDrop);
    };
  }
  if (mapId === 'crossfire') {
    return (_x: number, z: number) => {
      // Iconic gentle downhill slope along Z axis
      return THREE.MathUtils.clamp(-z * 0.045, -2.2, 2.2);
    };
  }
  return () => 0;
}

function addBox(
  group: THREE.Group,
  colliders: BoxCollider[],
  raycastMeshes: THREE.Object3D[],
  w: number,
  h: number,
  d: number,
  x: number,
  yBottom: number,
  z: number,
  mat: THREE.Material,
  solid = true,
  rotY = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, yBottom + h / 2, z);
  mesh.rotation.y = rotY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  if (solid) {
    raycastMeshes.push(mesh);
    const halfW = rotY !== 0 ? Math.max(w, d) * 0.45 : w / 2;
    const halfD = rotY !== 0 ? Math.max(w, d) * 0.45 : d / 2;
    colliders.push({
      minX: x - halfW,
      maxX: x + halfW,
      minZ: z - halfD,
      maxZ: z + halfD,
      minY: yBottom,
      maxY: yBottom + h,
    });
  }
  return mesh;
}

function addVehicle(
  group: THREE.Group,
  colliders: BoxCollider[],
  raycastMeshes: THREE.Object3D[],
  x: number,
  y: number,
  z: number,
  rotY: number,
  isBus: boolean
): void {
  const veh = new THREE.Group();
  veh.position.set(x, y, z);
  veh.rotation.y = rotY;

  const bodyColor = isBus ? 0xd99b1e : 0x5c6858;
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.48, metalness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.78, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x3b4d5c, roughness: 0.15, metalness: 0.65 });

  const len = isBus ? 10.2 : 6.6;
  const wid = isBus ? 2.8 : 2.5;
  const hgt = isBus ? 2.6 : 2.1;

  const hull = new THREE.Mesh(new THREE.BoxGeometry(wid, hgt, len), bodyMat);
  hull.position.y = hgt / 2 + 0.45;
  hull.castShadow = true;
  hull.receiveShadow = true;
  veh.add(hull);
  raycastMeshes.push(hull);

  // Window strip
  const win = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.05, 0.75, len * 0.82), glassMat);
  win.position.y = hgt * 0.72 + 0.45;
  veh.add(win);

  // Wheels (4)
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelOffsets: Array<[number, number]> = [
    [-wid / 2, len * 0.32],
    [wid / 2, len * 0.32],
    [-wid / 2, -len * 0.32],
    [wid / 2, -len * 0.32],
  ];
  for (const [wx, wz] of wheelOffsets) {
    const wheel = new THREE.Mesh(wheelGeo, darkMat);
    wheel.position.set(wx, 0.46, wz);
    veh.add(wheel);
  }

  group.add(veh);

  // Conservative collision box
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const bw = (wid * cos + len * sin) * 0.5;
  const bd = (wid * sin + len * cos) * 0.5;
  colliders.push({
    minX: x - bw,
    maxX: x + bw,
    minZ: z - bd,
    maxZ: z + bd,
    minY: y,
    maxY: y + hgt + 0.5,
  });
}

function addInstancedTrees(
  group: THREE.Group,
  positions: Array<{ x: number; y: number; z: number; scale: number }>,
  foliageHex: number,
  trunkHex: number
): void {
  if (positions.length === 0) return;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 3.6, 7);
  trunkGeo.translate(0, 1.8, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: trunkHex, roughness: 0.92, metalness: 0.02 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);

  const crownGeo = new THREE.ConeGeometry(2.2, 6.2, 7);
  crownGeo.translate(0, 5.5, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: foliageHex, roughness: 0.85, metalness: 0.02 });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, positions.length);

  const mat4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const color = new THREE.Color();

  positions.forEach((item, i) => {
    p.set(item.x, item.y, item.z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i * 1.7) % (Math.PI * 2));
    s.setScalar(item.scale);
    mat4.compose(p, q, s);
    trunks.setMatrixAt(i, mat4);
    crowns.setMatrixAt(i, mat4);

    color.setHex(foliageHex);
    color.offsetHSL(((i % 5) - 2) * 0.015, 0, ((i % 3) - 1) * 0.04);
    crowns.setColorAt(i, color);
  });

  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  group.add(trunks, crowns);
}

function addInstancedRocks(
  group: THREE.Group,
  positions: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }>,
  rockHex: number
): void {
  if (positions.length === 0) return;
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({ color: rockHex, roughness: 0.9, metalness: 0.05 });
  const mesh = new THREE.InstancedMesh(geo, mat, positions.length);

  const mat4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const color = new THREE.Color();

  positions.forEach((r, i) => {
    p.set(r.x, r.y + r.sy * 0.4, r.z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.9);
    s.set(r.sx, r.sy, r.sz);
    mat4.compose(p, q, s);
    mesh.setMatrixAt(i, mat4);
    color.setHex(rockHex).offsetHSL(0, 0, ((i % 5) - 2) * 0.035);
    mesh.setColorAt(i, color);
  });

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
}

function makeEnvMat(kind: EnvTextureKind, rx = 1, ry = 1, anisotropy = 4, roughness = 0.85, metalness = 0.08): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: getEnvTexture(kind, rx, ry, anisotropy),
    roughness,
    metalness,
  });
}

export function buildMap(mapId: MapId, anisotropy = 4): BuiltMap {
  const def = getMapById(mapId);
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const raycastMeshes: THREE.Object3D[] = [];
  const groundHeightAt = createTerrainHeightFn(mapId);

  const allySpawns: THREE.Vector3[] = [];
  const enemySpawns: THREE.Vector3[] = [];
  const domZones: Array<{ label: string; x: number; z: number }> = [];
  const zombieStations: MapStationData[] = [];
  const lootSpawns: THREE.Vector3[] = [];

  // Shared materials
  const concreteMat = makeEnvMat('concrete', 2, 2, anisotropy, 0.86, 0.06);
  const woodMat = makeEnvMat('wood', 2, 2, anisotropy, 0.84, 0.04);
  const sandstoneMat = makeEnvMat('sandstone', 2, 2, anisotropy, 0.9, 0.02);
  const crateMat = makeEnvMat('wood', 1, 1, anisotropy, 0.8, 0.1);
  const cRed = makeEnvMat('container_red', 1, 1, anisotropy, 0.56, 0.42);
  const cBlue = makeEnvMat('container_blue', 1, 1, anisotropy, 0.56, 0.42);
  const cYellow = makeEnvMat('container_yellow', 1, 1, anisotropy, 0.56, 0.42);
  const cRust = makeEnvMat('container_rust', 1, 1, anisotropy, 0.65, 0.35);

  if (mapId === 'firing_range') {
    const gravelMat = makeEnvMat('gravel', 28, 28, anisotropy, 0.94, 0.02);
    const sandbagMat = makeEnvMat('sandbag', 2, 1, anisotropy, 0.92, 0.02);
    const corrMat = makeEnvMat('corrugated_steel', 2, 1, anisotropy, 0.52, 0.62);
    const targetMat = makeEnvMat('range_target', 1, 1, anisotropy, 0.85, 0.05);
    const oliveMetal = new THREE.MeshStandardMaterial({ color: 0x4b533e, roughness: 0.58, metalness: 0.38 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x383e47, roughness: 0.44, metalness: 0.72 });
    const darkRubber = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.88, metalness: 0.1 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x2a3f4f, roughness: 0.14, metalness: 0.75 });
    const desertRockMat = 0x9c7b57;

    // Extended desert gravel proving ground terrain
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(380, 380), gravelMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    group.add(ground);
    raycastMeshes.push(ground);

    // Central compacted asphalt motor-pool road
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 108),
      makeEnvMat('asphalt', 2, 14, anisotropy, 0.88, 0.06)
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.03, 0);
    road.receiveShadow = true;
    group.add(road);

    // Cross service road
    const crossRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(98, 12),
      makeEnvMat('asphalt', 12, 2, anisotropy, 0.88, 0.06)
    );
    crossRoad.rotation.x = -Math.PI / 2;
    crossRoad.position.set(0, 0.035, 0);
    crossRoad.receiveShadow = true;
    group.add(crossRoad);

    // Concrete firing line apron pads
    for (const pz of [-22, 22]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(24, 0.08, 10), concreteMat);
      pad.position.set(-22, 0.04, pz);
      pad.receiveShadow = true;
      group.add(pad);
    }

    // 1. Central Range Control Tower (steel frame, concrete base, observation deck, corrugated roof)
    addBox(group, colliders, raycastMeshes, 5.2, 3.0, 5.2, -2, 0, -2, concreteMat);
    for (const [px, pz] of [[-4.3, -4.3], [0.3, -4.3], [-4.3, 0.3], [0.3, 0.3]]) {
      addBox(group, colliders, raycastMeshes, 0.4, 7.6, 0.4, px, 3.0, pz, steelMat, false);
    }
    addBox(group, colliders, raycastMeshes, 6.2, 0.45, 6.2, -2, 7.2, -2, steelMat, false);
    addBox(group, colliders, raycastMeshes, 6.4, 1.1, 0.25, -2, 7.65, 1.0, corrMat, false);
    addBox(group, colliders, raycastMeshes, 6.4, 1.1, 0.25, -2, 7.65, -5.0, corrMat, false);
    addBox(group, colliders, raycastMeshes, 6.8, 0.35, 6.8, -2, 10.6, -2, corrMat, false);

    // 2. Covered Shooting Bays & Wooden Firing Benches (West side)
    for (const bx of [-30, -22, -14]) {
      addBox(group, colliders, raycastMeshes, 0.32, 3.4, 0.32, bx, 0, -18, steelMat);
      addBox(group, colliders, raycastMeshes, 0.32, 3.4, 0.32, bx, 0, -26, steelMat);
    }
    addBox(group, colliders, raycastMeshes, 18.5, 0.25, 9.5, -22, 3.4, -22, corrMat, false);
    for (const tx of [-27, -22, -17]) {
      // Firing bench
      addBox(group, colliders, raycastMeshes, 2.2, 1.05, 1.1, tx, 0, -20.5, woodMat);
      // Downrange E-type Silhouette Targets on wooden frames
      const frame = new THREE.Group();
      frame.position.set(tx, 0, -39);
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.1, 0.14), woodMat);
      postL.position.set(-0.7, 1.05, 0);
      const postR = postL.clone();
      postR.position.x = 0.7;
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.55, 0.08), targetMat);
      board.position.set(0, 1.35, 0);
      board.castShadow = true;
      frame.add(postL, postR, board);
      group.add(frame);
      raycastMeshes.push(board);
    }

    // 3. Concrete CQB Barracks & Ammo Depot (East flank & North/South ends)
    addBox(group, colliders, raycastMeshes, 16, 4.4, 9.5, 25, 0, -22, concreteMat);
    addBox(group, colliders, raycastMeshes, 17, 0.4, 10.5, 25, 4.4, -22, corrMat, false);
    // Rooftop AC unit
    addBox(group, colliders, raycastMeshes, 2.6, 1.2, 2.2, 22, 4.8, -22, steelMat, false);

    addBox(group, colliders, raycastMeshes, 14, 4.2, 9, 24, 0, 22, concreteMat);
    addBox(group, colliders, raycastMeshes, 15, 0.4, 10, 24, 4.2, 22, corrMat, false);

    // Ammo Warehouse containers
    addBox(group, colliders, raycastMeshes, 3.1, 2.9, 7.6, 15, 0, 2, cRust, true, 0);
    addBox(group, colliders, raycastMeshes, 3.1, 2.9, 7.6, -18, 0, 22, oliveMetal, true, Math.PI / 2);

    // 4. Composite Realistic Armored Tactical Humvee / MRAP Convoy
    const buildHumvee = (hx: number, hz: number, rotY: number) => {
      const hv = new THREE.Group();
      hv.position.set(hx, 0, hz);
      hv.rotation.y = rotY;
      // Chassis
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.25, 5.1), new THREE.MeshStandardMaterial({ color: 0x9b8a6b, roughness: 0.72, metalness: 0.25 }));
      body.position.y = 1.08;
      body.castShadow = true;
      body.receiveShadow = true;
      hv.add(body);
      raycastMeshes.push(body);
      // Hood slope + grille
      const hood = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.65, 1.5), oliveMetal);
      hood.position.set(0, 1.05, 1.85);
      hv.add(hood);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.42, 0.12), steelMat);
      grille.position.set(0, 1.02, 2.61);
      hv.add(grille);
      // Armored Cabin & Windshield
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.92, 2.5), new THREE.MeshStandardMaterial({ color: 0x938264, roughness: 0.74, metalness: 0.22 }));
      cab.position.set(0, 2.08, -0.15);
      cab.castShadow = true;
      hv.add(cab);
      raycastMeshes.push(cab);
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.46, 0.1), glassMat);
      windshield.position.set(0, 2.12, 1.12);
      hv.add(windshield);
      // Roof turret ring + spare tire on rear
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.28, 12), steelMat);
      ring.position.set(0, 2.64, -0.25);
      hv.add(ring);
      const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.28, 12), darkRubber);
      spare.rotation.x = Math.PI / 2;
      spare.position.set(0, 1.32, -2.62);
      hv.add(spare);
      // Bumper & 4 Heavy Wheels
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.28, 0.28), steelMat);
      bumper.position.set(0, 0.62, 2.64);
      hv.add(bumper);
      const wheelGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.4, 14);
      wheelGeo.rotateZ(Math.PI / 2);
      for (const [wx, wz] of [[-1.18, 1.6], [1.18, 1.6], [-1.18, -1.65], [1.18, -1.65]]) {
        const w = new THREE.Mesh(wheelGeo, darkRubber);
        w.position.set(wx, 0.52, wz);
        w.castShadow = true;
        hv.add(w);
      }
      group.add(hv);
      const cos = Math.abs(Math.cos(rotY));
      const sin = Math.abs(Math.sin(rotY));
      const hw = (2.4 * cos + 5.2 * sin) * 0.5;
      const hd = (2.4 * sin + 5.2 * cos) * 0.5;
      colliders.push({ minX: hx - hw, maxX: hx + hw, minZ: hz - hd, maxZ: hz + hd, minY: 0, maxY: 2.75 });
    };
    buildHumvee(4.6, -12, 0.28);
    buildHumvee(-8.5, 11.5, -0.42);

    // 5. Realistic Sandbag Emplacements & Hesco Bastion Cover
    const sandbags: Array<[number, number, number, number]> = [
      [0, -28, 8.5, 1.25],
      [0, 28, 8.5, 1.25],
      [9, -1, 1.3, 6.2],
      [-11, -10, 6.0, 1.3],
      [11, 12, 6.2, 1.3],
      [-26, 5, 5.5, 1.3],
    ];
    for (const [sx, sz, sw, sd] of sandbags) {
      addBox(group, colliders, raycastMeshes, sw, 1.45, sd, sx, 0, sz, sandbagMat);
    }

    // Military Oil Drums & Supply Crates
    const drumGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.18, 12);
    for (const [dx, dz] of [[8, -22], [9.1, -21.6], [-8, -28], [13, 18], [-12, 24], [-6, -16]]) {
      const drum = new THREE.Mesh(drumGeo, dx > 0 ? oliveMetal : cRed);
      drum.position.set(dx, 0.59, dz);
      drum.castShadow = true;
      group.add(drum);
      raycastMeshes.push(drum);
    }

    // Perimeter Hesco Bastion + Chainlink-style posts bounding playable compound
    const pWalls: Array<[number, number, number, number]> = [
      [0, -48, 96, 1.8],
      [0, 48, 96, 1.8],
      [-48, 0, 1.8, 96],
      [48, 0, 1.8, 96],
    ];
    for (const [px, pz, pw, pd] of pWalls) {
      addBox(group, colliders, raycastMeshes, pw, 2.8, pd, px, 0, pz, sandbagMat);
    }

    // Radar Communications Mast outside perimeter
    addBox(group, colliders, raycastMeshes, 1.2, 22, 1.2, 54, 0, -46, steelMat, false);
    addBox(group, colliders, raycastMeshes, 6.5, 0.4, 0.4, 54, 19, -46, steelMat, false);

    // Distant natural Mojave desert mountain ridges fading into warm atmospheric fog
    const rocks: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * Math.PI * 2;
      const rad = 76 + (i % 4) * 20;
      rocks.push({
        x: Math.cos(ang) * rad,
        y: 0,
        z: Math.sin(ang) * rad,
        sx: 12 + (i % 5) * 4,
        sy: 8 + (i % 6) * 5,
        sz: 12 + (i % 3) * 4,
      });
    }
    addInstancedRocks(group, rocks, desertRockMat);

    // Sparse desert scrub bushes outside walls
    const scrub: Array<{ x: number; y: number; z: number; scale: number }> = [];
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      const rad = 54 + (i % 3) * 6;
      scrub.push({ x: Math.cos(ang) * rad, y: -0.6, z: Math.sin(ang) * rad, scale: 0.45 + (i % 3) * 0.14 });
    }
    addInstancedTrees(group, scrub, 0x5c6642, 0x4d3c2b);

    allySpawns.push(
      new THREE.Vector3(-12, 0, -40),
      new THREE.Vector3(0, 0, -40),
      new THREE.Vector3(14, 0, -38)
    );
    enemySpawns.push(
      new THREE.Vector3(-12, 0, 40),
      new THREE.Vector3(2, 0, 40),
      new THREE.Vector3(16, 0, 38)
    );
    domZones.push(
      { label: 'A', x: -2, z: -31 },
      { label: 'B', x: 1, z: -1 },
      { label: 'C', x: 0, z: 31 }
    );
  } else if (mapId === 'nuketown') {
    // Extended desert floor
    const desertFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 340),
      makeEnvMat('sand', 32, 32, anisotropy, 0.94, 0.02)
    );
    desertFloor.rotation.x = -Math.PI / 2;
    desertFloor.receiveShadow = true;
    group.add(desertFloor);
    raycastMeshes.push(desertFloor);

    // Asphalt cul-de-sac road (raised 0.03 to prevent Z-fighting)
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 22),
      makeEnvMat('asphalt', 10, 3, anisotropy, 0.85, 0.05)
    );
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.03;
    road.receiveShadow = true;
    group.add(road);

    // Two iconic colorful opposing houses (Mint Green West & Mustard Yellow East)
    const mintWall = new THREE.MeshStandardMaterial({ color: 0x76b8a2, roughness: 0.78 });
    const yellowWall = new THREE.MeshStandardMaterial({ color: 0xd9b85b, roughness: 0.78 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x433b36, roughness: 0.88 });
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 });

    // West House (z = -24)
    addBox(group, colliders, raycastMeshes, 14, 6.2, 9, -4, 0, -24, mintWall);
    addBox(group, colliders, raycastMeshes, 15.2, 0.7, 10.2, -4, 6.2, -24, roofMat, false);
    // Garage wing
    addBox(group, colliders, raycastMeshes, 7, 3.8, 7, 9, 0, -23, mintWall);

    // East House (z = +24)
    addBox(group, colliders, raycastMeshes, 14, 6.2, 9, 4, 0, 24, yellowWall);
    addBox(group, colliders, raycastMeshes, 15.2, 0.7, 10.2, 4, 6.2, 24, roofMat, false);
    addBox(group, colliders, raycastMeshes, 7, 3.8, 7, -9, 0, 23, yellowWall);

    // Central School Bus & Cargo Truck
    addVehicle(group, colliders, raycastMeshes, -3.5, 0, 0.5, 0.25, true);
    addVehicle(group, colliders, raycastMeshes, 7.5, 0, -2.5, -0.35, false);

    // Tactical flank cover crates & garden sheds
    addBox(group, colliders, raycastMeshes, 2.6, 1.5, 2.6, -15, 0, -6, crateMat);
    addBox(group, colliders, raycastMeshes, 2.6, 1.5, 2.6, 16, 0, 7, crateMat);
    addBox(group, colliders, raycastMeshes, 4.5, 2.2, 1.2, -16, 0, 10, fenceMat);
    addBox(group, colliders, raycastMeshes, 4.5, 2.2, 1.2, 16, 0, -10, fenceMat);

    // Suburban perimeter fence + natural desert mesas outside
    const fenceCoords: Array<[number, number, number, number]> = [
      [0, -40, 68, 0.8],
      [0, 40, 68, 0.8],
      [-34, 0, 0.8, 80],
      [34, 0, 0.8, 80],
    ];
    for (const [fx, fz, fw, fd] of fenceCoords) {
      addBox(group, colliders, raycastMeshes, fw, 2.6, fd, fx, 0, fz, fenceMat);
    }

    // Desert rock mesas outside fence
    const rocks: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      const rad = 58 + (i % 4) * 14;
      rocks.push({
        x: Math.cos(ang) * rad,
        y: 0,
        z: Math.sin(ang) * rad,
        sx: 7 + (i % 5) * 3,
        sy: 5 + (i % 4) * 4,
        sz: 7 + (i % 3) * 3,
      });
    }
    addInstancedRocks(group, rocks, 0xa88259);

    allySpawns.push(
      new THREE.Vector3(-18, 0, -33),
      new THREE.Vector3(0, 0, -35),
      new THREE.Vector3(16, 0, -33)
    );
    enemySpawns.push(
      new THREE.Vector3(-16, 0, 33),
      new THREE.Vector3(2, 0, 35),
      new THREE.Vector3(18, 0, 33)
    );
    domZones.push(
      { label: 'A', x: -16, z: -22 },
      { label: 'B', x: 2, z: 0 },
      { label: 'C', x: 16, z: 22 }
    );
  } else if (mapId === 'shipment') {
    // Sea water surrounding the dockyard pier
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 360),
      new THREE.MeshStandardMaterial({ color: 0x264459, roughness: 0.25, metalness: 0.45 })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -0.6;
    group.add(ocean);

    // Concrete harbor apron
    const dock = new THREE.Mesh(
      new THREE.BoxGeometry(78, 1.2, 78),
      makeEnvMat('concrete', 14, 14, anisotropy, 0.88, 0.08)
    );
    dock.position.y = -0.6;
    dock.receiveShadow = true;
    group.add(dock);
    raycastMeshes.push(dock);

    // Stacked iconic Shipment shipping containers
    const containers: Array<[number, number, number, number, THREE.Material, number]> = [
      // Center cross containers
      [-9, 0, 0, 0, cRed, 0],
      [9, 0, 0, 0, cBlue, 0],
      [0, 0, -10, Math.PI / 2, cYellow, 0],
      [0, 0, 10, Math.PI / 2, cRust, 0],
      // Second-story stacked containers for vertical silhouette
      [-9, 2.9, 0, 0, cBlue, 0],
      [9, 2.9, 0, 0, cYellow, 0],
      // Corner angled containers
      [-18, 0, -18, 0.45, cRust, 0],
      [18, 0, -18, -0.45, cRed, 0],
      [-18, 0, 18, -0.45, cYellow, 0],
      [18, 0, 18, 0.45, cBlue, 0],
      // Outer flank containers
      [-22, 0, 0, Math.PI / 2, cRed, 0],
      [22, 0, 0, Math.PI / 2, cRust, 0],
      [0, 0, -22, 0, cBlue, 0],
      [0, 0, 22, 0, cYellow, 0],
    ];
    for (const [cx, cy, cz, rot, mat] of containers) {
      addBox(group, colliders, raycastMeshes, 3.0, 2.9, 7.6, cx, cy, cz, mat, true, rot);
    }

    // Center tactical crates
    addBox(group, colliders, raycastMeshes, 2.2, 1.35, 2.2, 0, 0, 0, crateMat);

    // Dockyard perimeter jersey barriers
    const bMat = concreteMat;
    addBox(group, colliders, raycastMeshes, 64, 2.4, 1.2, 0, 0, -32, bMat);
    addBox(group, colliders, raycastMeshes, 64, 2.4, 1.2, 0, 0, 32, bMat);
    addBox(group, colliders, raycastMeshes, 1.2, 2.4, 64, -32, 0, 0, bMat);
    addBox(group, colliders, raycastMeshes, 1.2, 2.4, 64, 32, 0, 0, bMat);

    // Distant harbor gantry crane silhouettes outside pier
    const craneMat = new THREE.MeshStandardMaterial({ color: 0x3b4856, metalness: 0.7, roughness: 0.45 });
    for (const [gx, gz] of [[-48, -42], [50, -38], [-46, 46]]) {
      addBox(group, colliders, raycastMeshes, 2.2, 24, 2.2, gx, 0, gz, craneMat, false);
      addBox(group, colliders, raycastMeshes, 22, 1.8, 2.2, gx + 8, 22, gz, craneMat, false);
    }

    allySpawns.push(
      new THREE.Vector3(-25, 0, -25),
      new THREE.Vector3(25, 0, -25),
      new THREE.Vector3(0, 0, -27)
    );
    enemySpawns.push(
      new THREE.Vector3(-25, 0, 25),
      new THREE.Vector3(25, 0, 25),
      new THREE.Vector3(0, 0, 27)
    );
    domZones.push(
      { label: 'A', x: -15, z: -15 },
      { label: 'B', x: 0, z: 0 },
      { label: 'C', x: 15, z: 15 }
    );
  } else if (mapId === 'killhouse') {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      makeEnvMat('concrete', 24, 24, anisotropy, 0.9, 0.04)
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);
    raycastMeshes.push(floor);

    // Central Killhouse Watchtower (4 pillars + elevated deck)
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3f4954, metalness: 0.75, roughness: 0.4 });
    for (const [px, pz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) {
      addBox(group, colliders, raycastMeshes, 0.6, 7.5, 0.6, px, 0, pz, steelMat);
    }
    addBox(group, colliders, raycastMeshes, 6.2, 0.5, 6.2, 0, 4.4, 0, woodMat, false);
    addBox(group, colliders, raycastMeshes, 6.4, 0.4, 6.4, 0, 7.5, 0, steelMat, false);

    // Symmetrical plywood CQB training rooms
    const walls: Array<[number, number, number, number, number]> = [
      [-14, -12, 9, 3.2, 0.6],
      [-18.2, -7.5, 0.6, 3.2, 9],
      [14, -12, 9, 3.2, 0.6],
      [18.2, -7.5, 0.6, 3.2, 9],
      [-14, 12, 9, 3.2, 0.6],
      [-18.2, 7.5, 0.6, 3.2, 9],
      [14, 12, 9, 3.2, 0.6],
      [18.2, 7.5, 0.6, 3.2, 9],
      // Low headglitch barricades
      [0, -14, 7.5, 1.4, 1.2],
      [0, 14, 7.5, 1.4, 1.2],
      [-11, 0, 1.4, 1.6, 6.5],
      [11, 0, 1.4, 1.6, 6.5],
    ];
    for (const [wx, wz, ww, wh, wd] of walls) {
      addBox(group, colliders, raycastMeshes, ww, wh, wd, wx, 0, wz, woodMat);
    }

    // Shipping container flanks
    addBox(group, colliders, raycastMeshes, 3.2, 3.0, 8.2, -26, 0, 0, cYellow);
    addBox(group, colliders, raycastMeshes, 3.2, 3.0, 8.2, 26, 0, 0, cBlue);

    // Perimeter training compound concrete walls
    addBox(group, colliders, raycastMeshes, 74, 5.5, 1.5, 0, 0, -37, concreteMat);
    addBox(group, colliders, raycastMeshes, 74, 5.5, 1.5, 0, 0, 37, concreteMat);
    addBox(group, colliders, raycastMeshes, 1.5, 5.5, 74, -37, 0, 0, concreteMat);
    addBox(group, colliders, raycastMeshes, 1.5, 5.5, 74, 37, 0, 0, concreteMat);

    allySpawns.push(
      new THREE.Vector3(-22, 0, -30),
      new THREE.Vector3(0, 0, -30),
      new THREE.Vector3(22, 0, -30)
    );
    enemySpawns.push(
      new THREE.Vector3(-22, 0, 30),
      new THREE.Vector3(0, 0, 30),
      new THREE.Vector3(22, 0, 30)
    );
    domZones.push(
      { label: 'A', x: 0, z: -22 },
      { label: 'B', x: 0, z: 0 },
      { label: 'C', x: 0, z: 22 }
    );
  } else if (mapId === 'crossfire') {
    // Sloped desert terrain mesh
    const geo = new THREE.PlaneGeometry(320, 320, 48, 48);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, groundHeightAt(pos.getX(i), pos.getZ(i)));
    }
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, makeEnvMat('sand', 28, 28, anisotropy, 0.94, 0.02));
    ground.receiveShadow = true;
    group.add(ground);
    raycastMeshes.push(ground);

    // Ruined sandstone storefronts lining the boulevard
    const buildings: Array<[number, number, number, number, number]> = [
      [-18, -32, 12, 7.5, 14],
      [-19, -8, 11, 6.2, 14],
      [-18, 18, 12, 8.2, 15],
      [18, -28, 12, 8.0, 14],
      [19, 2, 11, 6.8, 14],
      [18, 28, 12, 7.2, 14],
    ];
    for (const [bx, bz, bw, bh, bd] of buildings) {
      addBox(group, colliders, raycastMeshes, bw, bh, bd, bx, groundHeightAt(bx, bz) - 0.5, bz, sandstoneMat);
    }

    // Convoy vehicles down the central sniper boulevard
    addVehicle(group, colliders, raycastMeshes, -3.5, groundHeightAt(-3.5, -18), -18, 0.12, false);
    addVehicle(group, colliders, raycastMeshes, 3.8, groundHeightAt(3.8, 2), 2, -0.25, true);
    addVehicle(group, colliders, raycastMeshes, -4.2, groundHeightAt(-4.2, 22), 22, 0.35, false);

    // Street rubble & market cover
    for (const [cx, cz] of [[5, -24], [-7, -2], [8, 16], [-6, -38], [6, 36]]) {
      addBox(group, colliders, raycastMeshes, 3.2, 1.6, 2.2, cx, groundHeightAt(cx, cz), cz, crateMat);
    }

    // Desert city walls / hills perimeter
    addBox(group, colliders, raycastMeshes, 90, 4.5, 2, 0, groundHeightAt(0, -52) - 0.4, -52, sandstoneMat);
    addBox(group, colliders, raycastMeshes, 90, 4.5, 2, 0, groundHeightAt(0, 52) - 0.4, 52, sandstoneMat);
    addBox(group, colliders, raycastMeshes, 2, 4.5, 106, -42, -1, 0, sandstoneMat);
    addBox(group, colliders, raycastMeshes, 2, 4.5, 106, 42, -1, 0, sandstoneMat);

    allySpawns.push(
      new THREE.Vector3(-8, groundHeightAt(-8, -44), -44),
      new THREE.Vector3(6, groundHeightAt(6, -44), -44)
    );
    enemySpawns.push(
      new THREE.Vector3(-8, groundHeightAt(-8, 44), 44),
      new THREE.Vector3(8, groundHeightAt(8, 44), 44)
    );
    domZones.push(
      { label: 'A', x: 0, z: -32 },
      { label: 'B', x: 0, z: 0 },
      { label: 'C', x: 0, z: 32 }
    );
  } else if (mapId === 'swamp_outpost' || mapId === 'bunker_lab') {
    const isSwamp = mapId === 'swamp_outpost';
    const floorTex: EnvTextureKind = isSwamp ? 'swamp' : 'concrete';
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
      makeEnvMat(floorTex, 24, 24, anisotropy, isSwamp ? 0.55 : 0.88, isSwamp ? 0.25 : 0.08)
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);
    raycastMeshes.push(floor);

    if (isSwamp) {
      // Wooden boardwalk cross paths
      const plankMat = makeEnvMat('wood', 8, 1, anisotropy, 0.86, 0.04);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.14, 72), plankMat);
      b1.position.y = 0.07;
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(72, 0.14, 5.5), plankMat);
      b2.position.y = 0.07;
      group.add(b1, b2);

      // Central wooden shelter pillars & roof
      for (const [px, pz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
        addBox(group, colliders, raycastMeshes, 0.7, 4.8, 0.7, px, 0, pz, woodMat);
      }
      addBox(group, colliders, raycastMeshes, 12, 0.5, 12, 0, 4.8, 0, woodMat, false);

      // Swamp cypress trees encircling the perimeter
      const trees: Array<{ x: number; y: number; z: number; scale: number }> = [];
      for (let i = 0; i < 64; i++) {
        const ang = (i / 64) * Math.PI * 2;
        const rad = 36 + (i % 5) * 9;
        trees.push({
          x: Math.cos(ang) * rad,
          y: 0,
          z: Math.sin(ang) * rad,
          scale: 1.0 + (i % 4) * 0.25,
        });
      }
      addInstancedTrees(group, trees, 0x1e3829, 0x33271e);
    } else {
      // Bunker Lab concrete columns & containment walls
      for (const [px, pz] of [[-12, -12], [12, -12], [-12, 12], [12, 12], [0, -16], [0, 16]]) {
        addBox(group, colliders, raycastMeshes, 2.2, 5.5, 2.2, px, 0, pz, concreteMat);
      }
      addBox(group, colliders, raycastMeshes, 8, 1.5, 1.4, -14, 0, 0, concreteMat);
      addBox(group, colliders, raycastMeshes, 8, 1.5, 1.4, 14, 0, 0, concreteMat);
      // Outer bunker perimeter
      addBox(group, colliders, raycastMeshes, 72, 5, 1.8, 0, 0, -36, concreteMat);
      addBox(group, colliders, raycastMeshes, 72, 5, 1.8, 0, 0, 36, concreteMat);
      addBox(group, colliders, raycastMeshes, 1.8, 5, 72, -36, 0, 0, concreteMat);
      addBox(group, colliders, raycastMeshes, 1.8, 5, 72, 36, 0, 0, concreteMat);
    }

    // 4 Interactive Zombies Stations
    const stations: MapStationData[] = [
      { id: 'ammo', kind: 'ammo', label: 'Refill Ammo', cost: 500, x: -7, z: -7 },
      { id: 'mystery', kind: 'mystery_box', label: 'Mystery Box (Random Mythic)', cost: 950, x: 16, z: -14 },
      { id: 'jug', kind: 'juggernog', label: 'Juggernog (+100 Max HP)', cost: 1500, x: -16, z: 14 },
      { id: 'pap', kind: 'pack_a_punch', label: 'Pack-a-Punch (2x Damage)', cost: 2500, x: 16, z: 16 },
    ];
    for (const st of stations) {
      const mesh = buildZombieStation(st.kind);
      mesh.position.set(st.x, 0, st.z);
      group.add(mesh);
      zombieStations.push(st);
    }

    allySpawns.push(new THREE.Vector3(0, 0, 0));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      enemySpawns.push(new THREE.Vector3(Math.cos(a) * 30, 0, Math.sin(a) * 30));
    }
  } else {
    // Battle Royale: Isolated Island (240m x 240m open terrain)
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshStandardMaterial({ color: 0x1c5c7d, roughness: 0.22, metalness: 0.35 })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -1.2;
    group.add(ocean);

    const terrainGeo = new THREE.PlaneGeometry(250, 250, 64, 64);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, groundHeightAt(pos.getX(i), pos.getZ(i)));
    }
    terrainGeo.computeVertexNormals();
    const terrain = new THREE.Mesh(terrainGeo, makeEnvMat('grass', 28, 28, anisotropy, 0.92, 0.02));
    terrain.receiveShadow = true;
    group.add(terrain);
    raycastMeshes.push(terrain);

    // Central Military Compound (hangars + walls + crates)
    addBox(group, colliders, raycastMeshes, 14, 5.2, 7, -11, groundHeightAt(-11, -12) - 0.5, -12, concreteMat);
    addBox(group, colliders, raycastMeshes, 14, 5.2, 7, 12, groundHeightAt(12, 12) - 0.5, 12, concreteMat);
    addBox(group, colliders, raycastMeshes, 3.2, 3.0, 8, -14, groundHeightAt(-14, 8) - 0.3, 8, cRed);
    addBox(group, colliders, raycastMeshes, 3.2, 3.0, 8, 15, groundHeightAt(15, -8) - 0.3, -8, cBlue);

    // Outpost Compounds around the island (North Radar, East Docks, West Farm, South Watch)
    const outposts: Array<[number, number, THREE.Material]> = [
      [0, -68, concreteMat],
      [64, -14, cYellow],
      [-64, 16, woodMat],
      [10, 66, sandstoneMat],
      [-48, -52, cRust],
      [52, 52, concreteMat],
    ];
    for (const [ox, oz, mat] of outposts) {
      const oy = groundHeightAt(ox, oz) - 0.6;
      addBox(group, colliders, raycastMeshes, 10, 4.4, 8, ox, oy, oz, mat);
      addBox(group, colliders, raycastMeshes, 3.2, 1.8, 2.2, ox + 8, groundHeightAt(ox + 8, oz + 5) - 0.2, oz + 5, crateMat);
    }

    // Pine forests (InstancedMesh)
    const trees: Array<{ x: number; y: number; z: number; scale: number }> = [];
    for (let i = 0; i < 120; i++) {
      const ang = i * 2.39996;
      const rad = 28 + Math.sqrt(i / 120) * 76;
      const tx = Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad;
      trees.push({ x: tx, y: groundHeightAt(tx, tz) - 0.2, z: tz, scale: 0.9 + (i % 4) * 0.22 });
    }
    addInstancedTrees(group, trees, 0x2e4f2f, 0x4a3728);

    // Coastal & Ridge Boulders
    const rocks: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
    for (let i = 0; i < 55; i++) {
      const ang = (i / 55) * Math.PI * 2;
      const rad = i % 2 === 0 ? 104 + (i % 3) * 4 : 40 + (i % 5) * 11;
      const rx = Math.cos(ang) * rad;
      const rz = Math.sin(ang) * rad;
      rocks.push({
        x: rx,
        y: groundHeightAt(rx, rz) - 0.4,
        z: rz,
        sx: 3.2 + (i % 3) * 1.4,
        sy: 2.2 + (i % 4) * 1.1,
        sz: 3.2 + (i % 2) * 1.4,
      });
    }
    addInstancedRocks(group, rocks, 0x6b7280);

    // Player & 19 Bot spawns spread around island
    allySpawns.push(new THREE.Vector3(0, groundHeightAt(0, 0), 0));
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      const rad = 32 + (i % 3) * 26;
      const sx = Math.cos(ang) * rad;
      const sz = Math.sin(ang) * rad;
      enemySpawns.push(new THREE.Vector3(sx, groundHeightAt(sx, sz), sz));
    }

    // 18 Loot Crates across landmarks & valleys
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + 0.2;
      const rad = 14 + (i % 4) * 22;
      const lx = Math.cos(ang) * rad;
      const lz = Math.sin(ang) * rad;
      lootSpawns.push(new THREE.Vector3(lx, groundHeightAt(lx, lz), lz));
    }
  }

  return {
    group,
    colliders,
    raycastMeshes,
    groundHeightAt,
    allySpawns,
    enemySpawns,
    domZones,
    zombieStations,
    lootSpawns,
    arenaRadius: def.arenaRadius,
  };
}
