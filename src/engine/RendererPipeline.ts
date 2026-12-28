import * as THREE from 'three';
import { QualityPreset } from '../types/factory';

export class RendererPipeline {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private quality: QualityPreset = 'medium';
  private adaptiveScale = 1.0;
  private slowFrameAccum = 0;
  private fastFrameAccum = 0;

  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private playerWorkLight: THREE.PointLight;

  // Dynamic sector lights (capped at 4 active point lights for mobile GPU performance)
  private sectorLights: THREE.PointLight[] = [];
  private hiddenPaused = false;
  private width = 1;
  private height = 1;

  constructor(canvas: HTMLCanvasElement, initialQuality: QualityPreset) {
    this.quality = initialQuality;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: initialQuality !== 'low',
      powerPreference: 'high-performance',
      stencil: false,
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x131922);
    // Atmospheric industrial haze — keeps architecture readable without pitch-black horror fog
    this.scene.fog = new THREE.FogExp2(0x131922, 0.011);

    this.camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.12, 130);

    // Well-balanced industrial skylight + bounce so environments are legible and atmospheric
    this.hemiLight = new THREE.HemisphereLight(0x9fb8d4, 0x3b352d, 1.15);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffe9cc, 1.35);
    this.dirLight.position.set(18, 32, 14);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 90;
    const s = 32;
    this.dirLight.shadow.camera.left = -s;
    this.dirLight.shadow.camera.right = s;
    this.dirLight.shadow.camera.top = s;
    this.dirLight.shadow.camera.bottom = -s;
    this.dirLight.shadow.bias = -0.0007;
    this.scene.add(this.dirLight);

    // Subtle personal helmet/chest work-lamp (warm neutral, never blinding)
    this.playerWorkLight = new THREE.PointLight(0xeef6ff, 0.9, 14, 1.4);
    this.scene.add(this.playerWorkLight);

    // Pool of 4 reusable sector point lights
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffb454, 1.5, 22, 1.35);
      pl.visible = false;
      this.scene.add(pl);
      this.sectorLights.push(pl);
    }

    this.applyQuality(initialQuality);
  }

  public applyQuality(preset: QualityPreset): void {
    this.quality = preset;
    this.adaptiveScale = 1.0;

    if (preset === 'low') {
      this.renderer.shadowMap.enabled = false;
      this.dirLight.castShadow = false;
      this.playerWorkLight.visible = true;
      this.scene.fog = new THREE.FogExp2(0x131922, 0.01);
    } else if (preset === 'medium') {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.set(1024, 1024);
      this.dirLight.shadow.map?.dispose();
      this.dirLight.shadow.map = null;
      this.playerWorkLight.visible = true;
      this.scene.fog = new THREE.FogExp2(0x131922, 0.011);
    } else {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.set(2048, 2048);
      this.dirLight.shadow.map?.dispose();
      this.dirLight.shadow.map = null;
      this.playerWorkLight.visible = true;
      this.scene.fog = new THREE.FogExp2(0x131922, 0.012);
    }

    this.updatePixelRatio();
  }

  public getQuality(): QualityPreset {
    return this.quality;
  }

  public setSize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.updatePixelRatio();
    this.renderer.setSize(this.width, this.height, false);
  }

  private updatePixelRatio(): void {
    const native = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    let maxDpr = 1.5;
    let minDpr = 0.75;
    if (this.quality === 'low') {
      maxDpr = 1.0;
      minDpr = 0.65;
    } else if (this.quality === 'medium') {
      maxDpr = 1.5;
      minDpr = 0.85;
    } else {
      maxDpr = 2.0;
      minDpr = 1.0;
    }
    const target = Math.max(minDpr, Math.min(native, maxDpr) * this.adaptiveScale);
    this.renderer.setPixelRatio(target);
  }

  public monitorPerformance(frameDeltaSec: number): void {
    if (frameDeltaSec > 0.036) {
      this.slowFrameAccum += frameDeltaSec;
      this.fastFrameAccum = 0;
      if (this.slowFrameAccum > 1.8 && this.adaptiveScale > 0.72) {
        this.adaptiveScale = Math.max(0.72, this.adaptiveScale - 0.1);
        this.updatePixelRatio();
        this.slowFrameAccum = 0;
      }
    } else if (frameDeltaSec < 0.02) {
      this.fastFrameAccum += frameDeltaSec;
      this.slowFrameAccum = 0;
      if (this.fastFrameAccum > 4.0 && this.adaptiveScale < 1.0) {
        this.adaptiveScale = Math.min(1.0, this.adaptiveScale + 0.08);
        this.updatePixelRatio();
        this.fastFrameAccum = 0;
      }
    }
  }

  public updatePlayerLighting(
    x: number,
    y: number,
    z: number,
    activeSectorLights: Array<{ pos: { x: number; y: number; z: number }; color: number; intensity: number; distance: number }>
  ): void {
    this.playerWorkLight.position.set(x, y + 1.45, z);
    this.dirLight.position.set(x + 18, y + 32, z + 14);
    this.dirLight.target.position.set(x, y, z);
    this.dirLight.target.updateMatrixWorld();

    const maxDynamic = this.quality === 'low' ? 1 : this.quality === 'medium' ? 3 : 4;
    for (let i = 0; i < this.sectorLights.length; i++) {
      const pl = this.sectorLights[i];
      if (i < maxDynamic && i < activeSectorLights.length) {
        const src = activeSectorLights[i];
        pl.visible = true;
        pl.position.set(src.pos.x, src.pos.y, src.pos.z);
        pl.color.setHex(src.color);
        pl.intensity = src.intensity;
        pl.distance = src.distance;
      } else {
        pl.visible = false;
      }
    }
  }

  public setHiddenPaused(hidden: boolean): void {
    this.hiddenPaused = hidden;
  }

  public render(): void {
    if (this.hiddenPaused) return;
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.renderer.dispose();
  }
}
