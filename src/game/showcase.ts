import * as THREE from 'three';
import { getOperatorSkinById } from './catalog';
import {
  applyStudioEnvironment,
  createConfiguredRenderer,
  disposeObject3D,
  scheduleNextFrame,
} from './glUtils';
import { buildOperatorModel, buildWeaponModel } from './models';
import { createContactShadowTexture } from './textures';
import { CustomLoadout } from './types';

export type ShowcaseMode = 'operator' | 'primary_weapon' | 'secondary_weapon';

export class ArmoryShowcaseEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private envTex: THREE.Texture;

  private subjectPivot: THREE.Group;
  private currentModel: THREE.Object3D | null = null;
  private plinthGroup: THREE.Group;

  private mode: ShowcaseMode = 'operator';
  private targetCamPos = new THREE.Vector3(0.4, 1.45, 3.6);
  private targetLookAt = new THREE.Vector3(0, 1.0, 0);
  private currentLookAt = new THREE.Vector3(0, 1.0, 0);

  private yawOffset = 0.25;
  private targetYawOffset = 0.25;
  private pitchOffset = 0;
  private targetPitchOffset = 0;
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private disposed = false;
  private handleId = 0;
  private handleIsTimeout = false;
  private clock = new THREE.Clock();

  constructor(container: HTMLElement, initialLoadout: CustomLoadout) {
    this.container = container;
    const { renderer, isSoftwareGl, maxAnisotropy } = createConfiguredRenderer(container);
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;
    this.maxAnisotropy = maxAnisotropy;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0e14);
    this.scene.fog = new THREE.FogExp2(0x0b0e14, 0.055);
    this.envTex = applyStudioEnvironment(this.scene, this.renderer);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 80);
    this.camera.position.copy(this.targetCamPos);

    // 3-Point Tactical Studio Lighting
    const hemi = new THREE.HemisphereLight(0x9cb8d9, 0x1a1d24, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(4.5, 7, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf59e0b, 1.35);
    rimLight.position.set(-5, 3.5, -4);
    this.scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    fillLight.position.set(-4, 2, 4);
    this.scene.add(fillLight);

    // Hangar Floor & Tactical Plinth
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(24, 48),
      new THREE.MeshStandardMaterial({ color: 0x111620, roughness: 0.58, metalness: 0.45 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Subtle tactical grid ring on hangar floor
    const grid = new THREE.PolarGridHelper(12, 12, 6, 48, 0x263245, 0x1b2433);
    grid.position.y = 0.015;
    this.scene.add(grid);

    this.plinthGroup = new THREE.Group();
    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 0.14, 32),
      new THREE.MeshStandardMaterial({ color: 0x1c2330, metalness: 0.78, roughness: 0.3 })
    );
    baseDisc.position.y = 0.07;
    baseDisc.receiveShadow = true;
    this.plinthGroup.add(baseDisc);

    const accentRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.16, 0.018, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    );
    accentRing.rotation.x = Math.PI / 2;
    accentRing.position.y = 0.145;
    this.plinthGroup.add(accentRing);

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.1),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.15;
    this.plinthGroup.add(shadowPlane);
    this.scene.add(this.plinthGroup);

    // Backdrop architectural hangar ribs
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x151b26, metalness: 0.65, roughness: 0.45 });
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.5, 0.65), pillarMat);
      pillar.position.set(i * 2.8, 3.75, -6.8);
      this.scene.add(pillar);
    }

    this.subjectPivot = new THREE.Group();
    this.scene.add(this.subjectPivot);

    this.updateLoadout(initialLoadout, 'operator');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.clock.start();
    this.tick();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onContextLost = (e: Event): void => {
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

  private onPointerDown = (e: PointerEvent): void => {
    this.dragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.targetYawOffset += dx * 0.0085;
    this.targetPitchOffset = THREE.MathUtils.clamp(this.targetPitchOffset + dy * 0.005, -0.45, 0.45);
  };

  private onPointerUp = (): void => {
    this.dragging = false;
  };

  public updateLoadout(loadout: CustomLoadout, mode: ShowcaseMode): void {
    this.mode = mode;

    if (this.currentModel) {
      this.subjectPivot.remove(this.currentModel);
      disposeObject3D(this.currentModel);
      this.currentModel = null;
    }

    if (mode === 'operator') {
      const opSkin = getOperatorSkinById(loadout.operatorSkinId);
      const op = buildOperatorModel(opSkin, loadout.primaryWeaponId, loadout.primarySkinId);
      op.position.set(0, 0.14, 0);
      this.currentModel = op;
      this.subjectPivot.add(op);
      this.plinthGroup.visible = true;
      this.targetCamPos.set(0.15, 1.38, 3.65);
      this.targetLookAt.set(0, 1.0, 0);
      this.targetPitchOffset = 0;
    } else if (mode === 'primary_weapon') {
      const gun = buildWeaponModel(
        loadout.primaryWeaponId,
        loadout.primarySkinId,
        loadout.primaryAttachments,
        this.maxAnisotropy,
        false
      );
      gun.scale.setScalar(1.75);
      gun.rotation.y = Math.PI * 0.5;
      gun.position.set(0, 1.15, 0);
      this.currentModel = gun;
      this.subjectPivot.add(gun);
      this.plinthGroup.visible = true;
      this.targetCamPos.set(0.35, 1.28, 2.35);
      this.targetLookAt.set(0.28, 1.12, 0);
    } else {
      const gun = buildWeaponModel(
        loadout.secondaryWeaponId,
        loadout.secondarySkinId,
        undefined,
        this.maxAnisotropy,
        false
      );
      gun.scale.setScalar(2.4);
      gun.rotation.y = Math.PI * 0.5;
      gun.position.set(0, 1.15, 0);
      this.currentModel = gun;
      this.subjectPivot.add(gun);
      this.plinthGroup.visible = true;
      this.targetCamPos.set(0.25, 1.25, 1.75);
      this.targetLookAt.set(0.2, 1.12, 0);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(0.05, this.clock.getDelta());

    if (!this.dragging) {
      this.targetYawOffset += dt * (this.mode === 'operator' ? 0.18 : 0.28);
    }

    this.yawOffset = THREE.MathUtils.damp(this.yawOffset, this.targetYawOffset, 7, dt);
    this.pitchOffset = THREE.MathUtils.damp(this.pitchOffset, this.targetPitchOffset, 7, dt);

    this.subjectPivot.rotation.y = this.yawOffset;
    this.subjectPivot.rotation.x = this.mode === 'operator' ? 0 : this.pitchOffset;

    if (this.mode !== 'operator' && this.currentModel) {
      this.currentModel.position.y = 1.15 + Math.sin(this.clock.elapsedTime * 1.8) * 0.03;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.targetCamPos.x, 5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.targetCamPos.y, 5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.targetCamPos.z, 5, dt);

    this.currentLookAt.x = THREE.MathUtils.damp(this.currentLookAt.x, this.targetLookAt.x, 6, dt);
    this.currentLookAt.y = THREE.MathUtils.damp(this.currentLookAt.y, this.targetLookAt.y, 6, dt);
    this.currentLookAt.z = THREE.MathUtils.damp(this.currentLookAt.z, this.targetLookAt.z, 6, dt);
    this.camera.lookAt(this.currentLookAt);

    this.renderer.render(this.scene, this.camera);

    scheduleNextFrame(this.renderer, this.isSoftwareGl, this.tick, (id, isTimeout) => {
      this.handleId = id;
      this.handleIsTimeout = isTimeout;
    });
  };

  public dispose(): void {
    this.disposed = true;
    if (this.handleIsTimeout) clearTimeout(this.handleId);
    else cancelAnimationFrame(this.handleId);

    window.removeEventListener('resize', this.onResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);

    disposeObject3D(this.scene);
    this.envTex.dispose();
    this.renderer.dispose();
  }
}
