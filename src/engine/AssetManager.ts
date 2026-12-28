import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BlockMaterialKind } from '../types/factory';

export interface LoadedModels {
  terminal: THREE.Group;
  capsule: THREE.Group;
  turbine: THREE.Group;
  bulkhead: THREE.Group;
}

export class AssetManager {
  private gltfLoader = new GLTFLoader();
  public models: LoadedModels | null = null;
  public readonly textures: THREE.Texture[] = [];
  public readonly materials: Record<BlockMaterialKind, THREE.Material> = {} as Record<
    BlockMaterialKind,
    THREE.Material
  >;

  public async loadAll(onProgress?: (pct: number) => void): Promise<void> {
    this.buildProceduralMaterials();
    onProgress?.(0.25);

    const loadModel = (url: string): Promise<THREE.Group> =>
      new Promise((resolve, reject) => {
        this.gltfLoader.load(
          url,
          (gltf) => resolve(gltf.scene),
          undefined,
          (err) => reject(err)
        );
      });

    const [terminal, capsule, turbine, bulkhead] = await Promise.all([
      loadModel('./assets/models/terminal.glb'),
      loadModel('./assets/models/capsule.glb'),
      loadModel('./assets/models/turbine.glb'),
      loadModel('./assets/models/bulkhead.glb'),
    ]);

    this.models = { terminal, capsule, turbine, bulkhead };
    onProgress?.(1.0);
  }

  private makeCanvasTex(
    size: number,
    draw: (ctx: CanvasRenderingContext2D, s: number) => void,
    repeatX = 1,
    repeatY = 1
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    draw(ctx, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.textures.push(tex);
    return tex;
  }

  private buildProceduralMaterials(): void {
    // 1. Industrial Poured Concrete Floor (warm-neutral slate with expansion joints)
    const concreteTex = this.makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#313740';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 420; i++) {
        const x = (i * 73) % s;
        const y = (i * 137) % s;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(x, y, 4, 4);
      }
      ctx.strokeStyle = '#1e232a';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, s - 3, s - 3);
      ctx.beginPath();
      ctx.moveTo(s / 2, 0);
      ctx.lineTo(s / 2, s);
      ctx.moveTo(0, s / 2);
      ctx.lineTo(s, s / 2);
      ctx.stroke();
    });

    // 2. Corrugated / Riveted Industrial Steel Panels
    const steelTex = this.makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#3e4a59';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#475566';
      ctx.fillRect(10, 10, s - 20, s / 2 - 16);
      ctx.fillRect(10, s / 2 + 6, s - 20, s / 2 - 16);
      ctx.strokeStyle = '#212832';
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 8, s - 16, s / 2 - 14);
      ctx.strokeRect(8, s / 2 + 6, s - 16, s / 2 - 14);
      // Rivets
      ctx.fillStyle = '#65758a';
      for (const rx of [20, s - 20]) {
        for (const ry of [20, s / 2 - 18, s / 2 + 18, s - 20]) {
          ctx.fillRect(rx - 2, ry - 2, 4, 4);
        }
      }
    });

    // 3. Industrial Grating / Catwalk Mesh
    const grateTex = this.makeCanvasTex(128, (ctx, s) => {
      ctx.fillStyle = '#1c222a';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#4d5b6b';
      ctx.lineWidth = 4;
      for (let i = 0; i <= s; i += 16) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, s);
        ctx.moveTo(0, i);
        ctx.lineTo(s, i);
        ctx.stroke();
      }
    });

    // 4. Hazard Amber/Black Chevron
    const hazardTex = this.makeCanvasTex(128, (ctx, s) => {
      ctx.fillStyle = '#1e2024';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#d4861e';
      for (let i = -s; i < s * 2; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 16, 0);
        ctx.lineTo(i + 16 - s, s);
        ctx.lineTo(i - s, s);
        ctx.closePath();
        ctx.fill();
      }
    });

    // 5. Research Cleanroom Tile
    const cleanTex = this.makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#b9c6d4';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#7f91a3';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, s - 4, s - 4);
      ctx.beginPath();
      ctx.moveTo(s / 2, 0);
      ctx.lineTo(s / 2, s);
      ctx.moveTo(0, s / 2);
      ctx.lineTo(s, s / 2);
      ctx.stroke();
    });

    this.materials.concrete = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.72,
      metalness: 0.18,
    });
    this.materials.steel = new THREE.MeshStandardMaterial({
      map: steelTex,
      roughness: 0.45,
      metalness: 0.65,
    });
    this.materials.darkSteel = new THREE.MeshStandardMaterial({
      color: 0x222933,
      roughness: 0.42,
      metalness: 0.78,
    });
    this.materials.grate = new THREE.MeshStandardMaterial({
      map: grateTex,
      roughness: 0.5,
      metalness: 0.75,
    });
    this.materials.hazard = new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.55,
      metalness: 0.3,
    });
    this.materials.cleanroom = new THREE.MeshStandardMaterial({
      map: cleanTex,
      roughness: 0.32,
      metalness: 0.18,
    });
    this.materials.glass = new THREE.MeshStandardMaterial({
      color: 0x8cc8eb,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.32,
    });
    this.materials.copper = new THREE.MeshStandardMaterial({
      color: 0xb87333,
      roughness: 0.34,
      metalness: 0.85,
    });
    this.materials.cyanGlow = new THREE.MeshStandardMaterial({
      color: 0x102c3d,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    this.materials.amberGlow = new THREE.MeshStandardMaterial({
      color: 0x331f0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
  }

  public dispose(): void {
    this.textures.forEach((t) => t.dispose());
    Object.values(this.materials).forEach((m) => m.dispose());
  }
}
