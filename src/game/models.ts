import * as THREE from 'three';
import {
  getAttachmentById,
  getWeaponById,
  getWeaponSkinById,
} from './catalog';
import {
  getFabricTexture,
  getWeaponSkinBumpMap,
  getWeaponSkinRoughnessMap,
  getWeaponSkinTexture,
} from './textures';
import { OperatorSkinDef, WeaponAttachments, WeaponSkinDef } from './types';

function makeSkinMaterial(skin: WeaponSkinDef, anisotropy = 4): THREE.MeshPhysicalMaterial {
  const map = getWeaponSkinTexture(skin, anisotropy);
  const useDetailedMaps =
    skin.pattern === 'gunmetal_real' ||
    skin.pattern === 'multicam_real' ||
    skin.pattern === 'walnut_blued' ||
    skin.pattern === 'gold' ||
    skin.pattern === 'platinum';
  return new THREE.MeshPhysicalMaterial({
    map,
    bumpMap: useDetailedMaps ? getWeaponSkinBumpMap(skin, anisotropy) : undefined,
    bumpScale: skin.pattern === 'walnut_blued' ? 0.018 : 0.012,
    roughnessMap: useDetailedMaps ? getWeaponSkinRoughnessMap(skin, anisotropy) : undefined,
    metalness: skin.metalness,
    roughness: useDetailedMaps ? 1.0 : skin.roughness,
    clearcoat: skin.clearcoat ?? 0.25,
    clearcoatRoughness: skin.pattern === 'gunmetal_real' ? 0.24 : 0.18,
    iridescence: skin.iridescence ?? 0,
    emissive: skin.emissiveHex ? new THREE.Color(skin.emissiveHex) : new THREE.Color(0x000000),
    emissiveIntensity: skin.emissiveIntensity ?? 0,
  });
}

function makeAccentMaterial(skin: WeaponSkinDef): THREE.MeshStandardMaterial {
  const isGoldTrim = skin.pattern === 'diamond' || skin.pattern === 'jade_dragon';
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(isGoldTrim ? '#eab308' : skin.accentHex),
    metalness: isGoldTrim ? 0.95 : 0.72,
    roughness: isGoldTrim ? 0.18 : 0.32,
  });
}

function makePolymerMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0x1a1e26,
    metalness: 0.15,
    roughness: 0.76,
  });
}

function makeSteelMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0x3b424d,
    metalness: 0.85,
    roughness: 0.28,
  });
}

/**
 * Builds a composite 8–14 part 3D Weapon model with live Gunsmith attachments and PBR skin.
 * Weapon faces -Z (forward barrel toward -Z, stock toward +Z).
 */
export function buildWeaponModel(
  weaponId: string,
  skinId: string,
  attachments?: WeaponAttachments,
  anisotropy = 4,
  isFirstPerson = false
): THREE.Group {
  const weapon = getWeaponById(weaponId);
  const skin = getWeaponSkinById(skinId);
  const group = new THREE.Group();
  group.name = `weapon_${weaponId}_${skinId}`;

  const skinMat = makeSkinMaterial(skin, anisotropy);
  const accentMat = makeAccentMaterial(skin);
  const polymerMat = makePolymerMaterial();
  const steelMat = makeSteelMaterial();

  // Melee Karambit
  if (weapon.isMelee) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.13, 10), polymerMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0, 0.05);
    group.add(handle);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 8, 18), accentMat);
    ring.position.set(0, -0.005, 0.125);
    group.add(ring);

    // Curved karambit blade
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -0.01),
      new THREE.Vector3(0, 0.015, -0.1),
      new THREE.Vector3(0, -0.02, -0.18),
      new THREE.Vector3(0, -0.075, -0.21),
    ]);
    const bladeGeo = new THREE.TubeGeometry(curve, 16, 0.013, 6, false);
    bladeGeo.scale(0.32, 1.35, 1);
    const blade = new THREE.Mesh(bladeGeo, skinMat);
    group.add(blade);

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.02, 0.06), accentMat);
    spine.position.set(0, 0.008, -0.03);
    group.add(spine);
    return group;
  }

  // Pistol MW11
  if (weapon.category === 'Pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.054, 0.27), skinMat);
    slide.position.set(0, 0.04, -0.04);
    group.add(slide);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.032, 0.24), polymerMat);
    lower.position.set(0, 0.002, -0.025);
    group.add(lower);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.13, 0.062), polymerMat);
    grip.position.set(0, -0.068, 0.055);
    grip.rotation.x = 0.24;
    group.add(grip);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.06, 10), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.042, -0.185);
    group.add(barrel);

    const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.04, 0.065), accentMat);
    triggerGuard.position.set(0, -0.03, -0.01);
    group.add(triggerGuard);

    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.014), accentMat);
    sight.position.set(0, 0.072, -0.16);
    group.add(sight);

    return group;
  }

  // Primary weapons: AR, SMG, Sniper, Shotgun, LMG
  const opticAtt = attachments ? getAttachmentById(attachments.optic) : null;
  const muzzleAtt = attachments ? getAttachmentById(attachments.muzzle) : null;
  const barrelAtt = attachments ? getAttachmentById(attachments.barrel) : null;
  const underAtt = attachments ? getAttachmentById(attachments.underbarrel) : null;
  const magAtt = attachments ? getAttachmentById(attachments.magazine) : null;

  const isSniper = weapon.category === 'Sniper';
  const isSmg = weapon.category === 'SMG';
  const isShotgun = weapon.category === 'Shotgun';
  const isLmg = weapon.category === 'LMG';

  const bodyLen = isSniper ? 0.56 : isLmg ? 0.52 : isSmg ? 0.34 : 0.44;
  const bodyHeight = isLmg ? 0.115 : isSmg ? 0.088 : 0.095;
  const bodyWidth = isLmg ? 0.085 : 0.062;

  // 1. Main Receiver (Primary Skin)
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth, bodyHeight, bodyLen), skinMat);
  receiver.position.set(0, 0.02, 0);
  receiver.castShadow = !isFirstPerson;
  group.add(receiver);

  // 2. Top Picatinny Rail
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.62, 0.018, bodyLen * 0.92),
    accentMat
  );
  rail.position.set(0, bodyHeight / 2 + 0.024, -0.02);
  group.add(rail);

  // 3. Handguard / Shroud
  const handguardLen = isSniper ? 0.34 : isSmg ? 0.18 : 0.28;
  const handguard = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.92, bodyHeight * 0.78, handguardLen),
    skinMat
  );
  handguard.position.set(0, 0.022, -bodyLen / 2 - handguardLen / 2 + 0.04);
  group.add(handguard);

  // 4. Barrel (affected by Barrel Attachment)
  let barrelLen = isSniper ? 0.58 : isShotgun ? 0.44 : isSmg ? 0.16 : 0.3;
  if (barrelAtt?.barrelType === 'extended') barrelLen *= 1.32;
  if (barrelAtt?.barrelType === 'short') barrelLen *= 0.68;

  const barrelZStart = -bodyLen / 2 - handguardLen + 0.06;
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(isShotgun ? 0.02 : 0.014, isShotgun ? 0.02 : 0.016, barrelLen, 12),
    steelMat
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.032, barrelZStart - barrelLen / 2);
  group.add(barrel);

  // Shotgun under-tube
  if (isShotgun) {
    const pumpTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, barrelLen * 0.85, 10),
      polymerMat
    );
    pumpTube.rotation.x = Math.PI / 2;
    pumpTube.position.set(0, -0.004, barrelZStart - barrelLen * 0.42);
    group.add(pumpTube);

    const pumpGrip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.046, 0.19), skinMat);
    pumpGrip.position.set(0, -0.006, barrelZStart - 0.12);
    group.add(pumpGrip);
  }

  const muzzleTipZ = barrelZStart - barrelLen;

  // 5. Muzzle Attachment
  if (muzzleAtt?.muzzleType === 'suppressor' || muzzleAtt?.muzzleType === 'monolithic') {
    const supLen = muzzleAtt.muzzleType === 'monolithic' ? 0.24 : 0.18;
    const sup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, supLen, 14),
      muzzleAtt.muzzleType === 'monolithic' ? accentMat : polymerMat
    );
    sup.rotation.x = Math.PI / 2;
    sup.position.set(0, 0.032, muzzleTipZ - supLen / 2 + 0.01);
    group.add(sup);
  } else if (muzzleAtt?.muzzleType === 'compensator') {
    const comp = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.038, 0.08), accentMat);
    comp.position.set(0, 0.032, muzzleTipZ - 0.035);
    group.add(comp);
  } else {
    const flashHider = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.05, 10), accentMat);
    flashHider.rotation.x = Math.PI / 2;
    flashHider.position.set(0, 0.032, muzzleTipZ - 0.02);
    group.add(flashHider);
  }

  // 6. Stock
  const stockLen = isSmg ? 0.18 : 0.28;
  const stock = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.82, bodyHeight * 0.9, stockLen), polymerMat);
  stock.position.set(0, 0.004, bodyLen / 2 + stockLen / 2 - 0.02);
  group.add(stock);

  const buttPad = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.88, bodyHeight * 1.15, 0.032), accentMat);
  buttPad.position.set(0, -0.004, bodyLen / 2 + stockLen - 0.01);
  group.add(buttPad);

  // 7. Pistol Grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.145, 0.064), polymerMat);
  grip.position.set(0, -0.082, bodyLen * 0.28);
  grip.rotation.x = 0.26;
  group.add(grip);

  // 8. Magazine (affected by Magazine Attachment)
  if (!isShotgun) {
    const isExt = magAtt?.magType === 'extended';
    const isFast = magAtt?.magType === 'fast';
    if (isLmg) {
      // Box Drum Magazine
      const drum = new THREE.Mesh(
        new THREE.BoxGeometry(isExt ? 0.14 : 0.11, isExt ? 0.17 : 0.14, 0.14),
        isFast ? accentMat : skinMat
      );
      drum.position.set(0, -0.095, -0.06);
      group.add(drum);
    } else {
      const magHeight = isExt ? 0.24 : isSmg ? 0.18 : 0.17;
      const mag = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, magHeight, isSniper ? 0.095 : 0.072),
        isFast ? accentMat : polymerMat
      );
      mag.position.set(0, -magHeight / 2 - 0.01, -0.07);
      mag.rotation.x = weaponId === 'ak47' ? -0.22 : -0.1;
      group.add(mag);
      if (isFast) {
        const pullTab = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), skinMat);
        pullTab.position.set(0, -magHeight - 0.01, -0.085);
        group.add(pullTab);
      }
    }
  }

  // 9. Optic Attachment
  const opticY = bodyHeight / 2 + 0.055;
  const opticType = isSniper ? 'scope4x' : opticAtt?.opticType ?? 'iron';

  if (opticType === 'reddot') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.022, 0.07), polymerMat);
    base.position.set(0, opticY - 0.012, 0.01);
    group.add(base);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 8, 20), accentMat);
    frame.position.set(0, opticY + 0.016, 0.01);
    group.add(frame);
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.0045, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2a2a })
    );
    dot.position.set(0, opticY + 0.016, 0.01);
    group.add(dot);
  } else if (opticType === 'holo') {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.052, 0.095), polymerMat);
    housing.position.set(0, opticY + 0.006, 0.01);
    group.add(housing);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.04, 0.036),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    glass.position.set(0, opticY + 0.008, 0.01);
    group.add(glass);
  } else if (opticType === 'scope4x') {
    const scopeLen = isSniper ? 0.34 : 0.22;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, scopeLen, 14), polymerMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, opticY + 0.02, -0.02);
    group.add(tube);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.07, 14), accentMat);
    bell.rotation.x = Math.PI / 2;
    bell.position.set(0, opticY + 0.02, -0.02 - scopeLen / 2 - 0.02);
    group.add(bell);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.03, 14),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
    );
    lens.position.set(0, opticY + 0.02, -0.02 - scopeLen / 2 - 0.056);
    lens.rotation.y = Math.PI;
    group.add(lens);
  } else {
    // Iron sights
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.034, 0.014), accentMat);
    frontPost.position.set(0, bodyHeight / 2 + 0.038, barrelZStart + 0.04);
    group.add(frontPost);
    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.028, 0.022), accentMat);
    rearSight.position.set(0, bodyHeight / 2 + 0.035, bodyLen * 0.35);
    group.add(rearSight);
  }

  // 10. Underbarrel Attachment
  if (underAtt?.underbarrelType === 'foregrip') {
    const fg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.125, 10), polymerMat);
    fg.position.set(0, -0.068, -bodyLen / 2 - handguardLen * 0.35);
    group.add(fg);
  } else if (underAtt?.underbarrelType === 'laser') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.024, 0.075), accentMat);
    box.position.set(bodyWidth / 2 + 0.014, 0.02, -bodyLen / 2 - handguardLen * 0.4);
    group.add(box);
    const beamLen = isFirstPerson ? 2.4 : 0.42;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0022, 0.0022, beamLen, 6),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.72 })
    );
    beam.rotation.x = Math.PI / 2;
    beam.position.set(bodyWidth / 2 + 0.016, 0.02, -bodyLen / 2 - handguardLen * 0.4 - beamLen / 2 - 0.04);
    group.add(beam);
  }

  // 11. Charging Handle Accent
  const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.014, 0.025), accentMat);
  bolt.position.set(bodyWidth / 2 + 0.012, 0.045, 0.06);
  group.add(bolt);

  // Store muzzle local tip position for flashes & tracers
  group.userData.muzzleLocalZ = muzzleTipZ - 0.08;
  return group;
}

/**
 * Builds a composite 10-part 3D Tactical Operator model pivoted at bottom-center (y = 0).
 */
export function buildOperatorModel(
  skin: OperatorSkinDef,
  weaponId = 'm4',
  weaponSkinId = 'standard',
  teamTint?: 'ally' | 'enemy'
): THREE.Group {
  const root = new THREE.Group();
  root.name = `operator_${skin.id}`;

  const isRealisticMilSim = Boolean(skin.hasNvg || skin.hasHeadset || skin.hasRadio);
  const fabricMap = getFabricTexture(
    skin.clothHex,
    skin.id === 'milsim_ranger' ? 'multicam' : 'solid',
    4
  );
  const armorMap = getFabricTexture(skin.armorHex, 'solid', 4);

  const armorMat = new THREE.MeshStandardMaterial({
    map: isRealisticMilSim ? armorMap : undefined,
    color: isRealisticMilSim ? 0xffffff : new THREE.Color(skin.armorHex),
    metalness: skin.metalness,
    roughness: isRealisticMilSim ? 0.78 : Math.max(0.22, 0.65 - skin.metalness * 0.4),
  });
  const clothMat = new THREE.MeshStandardMaterial({
    map: isRealisticMilSim ? fabricMap : undefined,
    color: isRealisticMilSim ? 0xffffff : new THREE.Color(skin.clothHex),
    metalness: 0.05,
    roughness: 0.9,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: isRealisticMilSim ? 0x2b241c : new THREE.Color(skin.armorHex),
    metalness: 0.12,
    roughness: 0.84,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.helmetHex),
    metalness: isRealisticMilSim ? 0.28 : skin.metalness * 0.8,
    roughness: isRealisticMilSim ? 0.56 : 0.36,
  });
  const metalHardwareMat = new THREE.MeshStandardMaterial({
    color: 0x22262d,
    metalness: 0.82,
    roughness: 0.28,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.visorHex),
    metalness: 0.65,
    roughness: 0.12,
    emissive: new THREE.Color(skin.visorHex),
    emissiveIntensity: skin.emissiveVisor ? 0.95 : 0.18,
  });
  const accentColor =
    teamTint === 'ally' ? '#38bdf8' : teamTint === 'enemy' ? '#ef4444' : skin.accentHex;
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColor),
    metalness: isRealisticMilSim ? 0.2 : 0.5,
    roughness: isRealisticMilSim ? 0.76 : 0.35,
    emissive: teamTint ? new THREE.Color(accentColor) : new THREE.Color(0x000000),
    emissiveIntensity: teamTint ? 0.45 : 0,
  });

  // Legs (left & right) with realistic knee pads & combat boots
  const leftLeg = new THREE.Group();
  leftLeg.name = 'leftLeg';
  leftLeg.position.set(-0.135, 0.82, 0);
  const lThigh = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.45, 0.205), clothMat);
  lThigh.position.y = -0.22;
  lThigh.userData.hitPart = 'body';
  const lKnee = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.05), metalHardwareMat);
  lKnee.position.set(0, -0.42, -0.11);
  lKnee.userData.hitPart = 'body';
  const lShin = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.26, 0.185), clothMat);
  lShin.position.set(0, -0.56, 0.005);
  lShin.userData.hitPart = 'body';
  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.28), bootMat);
  lBoot.position.set(0, -0.74, -0.025);
  lBoot.userData.hitPart = 'body';
  leftLeg.add(lThigh, lKnee, lShin, lBoot);
  root.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.name = 'rightLeg';
  rightLeg.position.set(0.135, 0.82, 0);
  const rThigh = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.45, 0.205), clothMat);
  rThigh.position.y = -0.22;
  rThigh.userData.hitPart = 'body';
  const rKnee = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.05), metalHardwareMat);
  rKnee.position.set(0, -0.42, -0.11);
  rKnee.userData.hitPart = 'body';
  const rShin = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.26, 0.185), clothMat);
  rShin.position.set(0, -0.56, 0.005);
  rShin.userData.hitPart = 'body';
  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.28), bootMat);
  rBoot.position.set(0, -0.74, -0.025);
  rBoot.userData.hitPart = 'body';
  rightLeg.add(rThigh, rKnee, rShin, rBoot);
  root.add(rightLeg);

  // Waist Battle Belt + Drop-Leg Holster
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.095, 0.31), accentMat);
  belt.position.set(0, 0.86, 0);
  belt.userData.hitPart = 'body';
  root.add(belt);
  if (isRealisticMilSim) {
    const holster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.13), metalHardwareMat);
    holster.position.set(0.255, 0.66, 0.01);
    root.add(holster);
  }

  // Torso & Layered Plate Carrier
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.6, 0.27), clothMat);
  torso.position.set(0, 1.15, 0);
  torso.castShadow = true;
  torso.userData.hitPart = 'body';
  root.add(torso);

  const chestRig = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.43, 0.33), armorMat);
  chestRig.position.set(0, 1.19, 0);
  chestRig.userData.hitPart = 'body';
  root.add(chestRig);

  // Front Triple Magazine Pouch Panel + Admin Chest Pouch
  if (isRealisticMilSim) {
    for (let i = -1; i <= 1; i++) {
      const magPouch = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.065), accentMat);
      magPouch.position.set(i * 0.115, 1.07, -0.185);
      root.add(magPouch);
    }
    const adminPouch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.05), accentMat);
    adminPouch.position.set(0, 1.29, -0.18);
    root.add(adminPouch);
    // Back Hydration Pack
    const backPack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.13), armorMat);
    backPack.position.set(0, 1.2, 0.21);
    root.add(backPack);
  }

  // Radio & Whip Antenna on Back Shoulder
  if (skin.hasRadio) {
    const radioBox = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.06), metalHardwareMat);
    radioBox.position.set(-0.2, 1.28, 0.19);
    root.add(radioBox);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 6), metalHardwareMat);
    antenna.position.set(-0.2, 1.56, 0.19);
    root.add(antenna);
  }

  // Tactical Shoulder Pads & Unit Patches
  const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.21), accentMat);
  shoulderL.position.set(-0.31, 1.38, 0);
  shoulderL.userData.hitPart = 'body';
  const shoulderR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.21), accentMat);
  shoulderR.position.set(0.31, 1.38, 0);
  shoulderR.userData.hitPart = 'body';
  root.add(shoulderL, shoulderR);

  // Optional cape trim for mythic operators
  if (skin.hasCapeTrim) {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 0.04), clothMat);
    cape.position.set(0, 0.96, 0.18);
    cape.rotation.x = 0.1;
    root.add(cape);
  }

  // Articulated Arms + Tactical Gloves
  const gloveMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.gloveHex),
    roughness: 0.78,
    metalness: 0.15,
  });
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.46, 0.145), clothMat);
  armL.position.set(-0.31, 1.15, -0.11);
  armL.rotation.x = 0.62;
  armL.userData.hitPart = 'body';
  root.add(armL);

  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.46, 0.145), clothMat);
  armR.position.set(0.31, 1.15, -0.14);
  armR.rotation.x = 0.94;
  armR.userData.hitPart = 'body';
  root.add(armR);

  const handL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.12), gloveMat);
  handL.position.set(-0.14, 1.06, -0.34);
  const handR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.12), gloveMat);
  handR.position.set(0.24, 1.04, -0.3);
  root.add(handL, handR);

  // Head + Neck + Helmet + Visor / NVGs / Headset (explicit hitPart = 'head')
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.61, 0);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.1, 0.1, 10),
    new THREE.MeshStandardMaterial({ color: skin.skinToneHex ? new THREE.Color(skin.skinToneHex) : new THREE.Color(skin.clothHex), roughness: 0.78 })
  );
  neck.position.set(0, -0.16, 0);
  headGroup.add(neck);

  const skull = new THREE.Mesh(
    new THREE.BoxGeometry(0.265, 0.285, 0.265),
    skin.skinToneHex
      ? new THREE.MeshStandardMaterial({ color: new THREE.Color(skin.skinToneHex), roughness: 0.68, metalness: 0.05 })
      : helmetMat
  );
  skull.castShadow = true;
  skull.userData.hitPart = 'head';
  headGroup.add(skull);

  // Lower face balaclava / tactical wrap for realistic Tier 1 operator
  if (isRealisticMilSim) {
    const faceWrap = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.135, 0.275), clothMat);
    faceWrap.position.set(0, -0.075, 0);
    faceWrap.userData.hitPart = 'head';
    headGroup.add(faceWrap);
  }

  // Ballistic Eye-Pro / Visor
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.088, 0.06), visorMat);
  visor.position.set(0, 0.032, -0.13);
  visor.userData.hitPart = 'head';
  headGroup.add(visor);

  if (skin.hasBoonie) {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.04, 14), helmetMat);
    brim.position.set(0, 0.13, 0);
    brim.userData.hitPart = 'head';
    headGroup.add(brim);
  } else if (skin.hasHood) {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.33), clothMat);
    hood.position.set(0, 0.02, 0.02);
    hood.userData.hitPart = 'head';
    headGroup.add(hood);
  } else {
    // Sculpted Ballistic FAST Helmet Dome
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      helmetMat
    );
    dome.position.set(0, 0.055, 0.01);
    dome.scale.set(1.0, 0.92, 1.08);
    dome.castShadow = true;
    dome.userData.hitPart = 'head';
    headGroup.add(dome);
  }

  // Tactical Comms Ear-Pro Headset + Boom Mic
  if (skin.hasHeadset) {
    const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.055, 12), metalHardwareMat);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.155, 0.015, 0.01);
    const earR = earL.clone();
    earR.position.x = 0.155;
    const micBoom = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.015, 0.14), metalHardwareMat);
    micBoom.position.set(-0.14, -0.045, -0.08);
    micBoom.rotation.y = 0.35;
    headGroup.add(earL, earR, micBoom);
  }

  // Quad-Tube Panoramic Night Vision Goggles (GPNVG-18 style)
  if (skin.hasNvg) {
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.065, 0.04), metalHardwareMat);
    shroud.position.set(0, 0.125, -0.175);
    const mountArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.1), metalHardwareMat);
    mountArm.position.set(0, 0.145, -0.22);
    headGroup.add(shroud, mountArm);

    const nvgBridge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.032, 0.045), metalHardwareMat);
    nvgBridge.position.set(0, 0.155, -0.26);
    headGroup.add(nvgBridge);

    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.75,
      roughness: 0.1,
      metalness: 0.6,
    });
    const tubeOffsets = [-0.088, -0.03, 0.03, 0.088];
    for (const tx of tubeOffsets) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.11, 10), metalHardwareMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(tx, 0.15, -0.295);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.017, 10), lensMat);
      lens.position.set(tx, 0.15, -0.351);
      lens.rotation.y = Math.PI;
      headGroup.add(tube, lens);
    }
  }

  root.add(headGroup);

  // Held weapon
  const gun = buildWeaponModel(weaponId, weaponSkinId, undefined, 4, false);
  gun.scale.setScalar(0.82);
  gun.position.set(0.24, 1.06, -0.44);
  root.add(gun);

  return root;
}

/**
 * Builds a composite Zombie model (Walker, Runner, or Brute) pivoted at y = 0.
 */
export function buildZombieModel(variant: 'walker' | 'runner' | 'brute'): THREE.Group {
  const root = new THREE.Group();
  const scale = variant === 'brute' ? 1.32 : variant === 'runner' ? 0.96 : 1.05;

  const skinColor = variant === 'brute' ? 0x3a4a37 : variant === 'runner' ? 0x4b5c42 : 0x526149;
  const ragColor = variant === 'brute' ? 0x26211e : 0x332d29;
  const eyeColor = variant === 'brute' ? 0xff3b30 : variant === 'runner' ? 0xfacc15 : 0x4ade80;

  const fleshMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.85, metalness: 0.05 });
  const ragMat = new THREE.MeshStandardMaterial({ color: ragColor, roughness: 0.95, metalness: 0.02 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.8, 0.18), ragMat);
  leftLeg.name = 'leftLeg';
  leftLeg.position.set(-0.13, 0.4, 0);
  leftLeg.userData.hitPart = 'body';
  root.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.8, 0.18), ragMat);
  rightLeg.name = 'rightLeg';
  rightLeg.position.set(0.13, 0.4, 0);
  rightLeg.userData.hitPart = 'body';
  root.add(rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.64, 0.27), ragMat);
  torso.position.set(0, 1.12, 0);
  torso.rotation.x = 0.16;
  torso.userData.hitPart = 'body';
  root.add(torso);

  // Outstretched zombie arms
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.54, 0.13), fleshMat);
  armL.position.set(-0.31, 1.24, -0.26);
  armL.rotation.x = Math.PI / 2 - 0.2;
  armL.userData.hitPart = 'body';
  root.add(armL);

  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.54, 0.13), fleshMat);
  armR.position.set(0.31, 1.24, -0.26);
  armR.rotation.x = Math.PI / 2 - 0.12;
  armR.userData.hitPart = 'body';
  root.add(armR);

  // Head + Glowing eyes
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.28), fleshMat);
  head.position.set(0, 1.59, -0.05);
  head.userData.hitPart = 'head';
  root.add(head);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.03), eyeMat);
  eyeL.position.set(-0.07, 1.62, -0.19);
  eyeL.userData.hitPart = 'head';
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.03), eyeMat);
  eyeR.position.set(0.07, 1.62, -0.19);
  eyeR.userData.hitPart = 'head';
  root.add(eyeL, eyeR);

  if (variant === 'brute') {
    const armor = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.42, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.7, roughness: 0.4 })
    );
    armor.position.set(0, 1.18, 0);
    armor.userData.hitPart = 'body';
    root.add(armor);
  }

  root.scale.setScalar(scale);
  return root;
}

/**
 * Builds a Battle Royale glowing Loot Crate or Supply Airdrop.
 */
export function buildLootCrate(isAirdrop = false): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: isAirdrop ? 0x1e3a5f : 0x2f3b32,
    metalness: 0.45,
    roughness: 0.55,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isAirdrop ? 0xf59e0b : 0x38bdf8,
    metalness: 0.6,
    roughness: 0.25,
    emissive: new THREE.Color(isAirdrop ? 0xf59e0b : 0x38bdf8),
    emissiveIntensity: 0.65,
  });

  const w = isAirdrop ? 1.6 : 1.0;
  const h = isAirdrop ? 1.3 : 0.62;
  const d = isAirdrop ? 1.6 : 0.75;

  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), baseMat);
  box.position.y = h / 2;
  group.add(box);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.14, d + 0.04), trimMat);
  stripe.position.y = h * 0.72;
  group.add(stripe);

  if (isAirdrop) {
    // Golden beacon pillar visible across island
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.35, 34, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    beacon.position.y = 17;
    group.add(beacon);
  }
  return group;
}

/**
 * Builds Zombies Interactive Station (Mystery Box, Juggernog, Pack-a-Punch, Ammo).
 */
export function buildZombieStation(
  kind: 'mystery_box' | 'juggernog' | 'pack_a_punch' | 'ammo'
): THREE.Group {
  const group = new THREE.Group();

  const colors: Record<string, { body: number; glow: number }> = {
    mystery_box: { body: 0x5c3c24, glow: 0x38bdf8 },
    juggernog: { body: 0x991b1b, glow: 0xfef08a },
    pack_a_punch: { body: 0x2e1065, glow: 0xd946ef },
    ammo: { body: 0x365314, glow: 0x4ade80 },
  };
  const cfg = colors[kind];

  const bodyMat = new THREE.MeshStandardMaterial({ color: cfg.body, metalness: 0.35, roughness: 0.5 });
  const glowMat = new THREE.MeshBasicMaterial({ color: cfg.glow });

  if (kind === 'mystery_box' || kind === 'ammo') {
    const chest = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 0.9), bodyMat);
    chest.position.y = 0.425;
    group.add(chest);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.96), glowMat);
    lid.position.y = 0.86;
    group.add(lid);
  } else {
    const machine = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.5, 1.0), bodyMat);
    machine.position.y = 1.25;
    group.add(machine);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.52, 0.12), glowMat);
    sign.position.set(0, 2.05, 0.52);
    group.add(sign);
  }

  // Subtle vertical light beam so players find stations in swamp fog
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.2, 10, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: cfg.glow,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  beam.position.y = 5.5;
  group.add(beam);

  return group;
}
