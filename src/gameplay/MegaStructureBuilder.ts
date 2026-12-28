import * as THREE from 'three';
import { AssetManager } from '../engine/AssetManager';

interface TransformSpec {
  px: number;
  py: number;
  pz: number;
  sx: number;
  sy: number;
  sz: number;
  rx?: number;
  ry?: number;
  rz?: number;
}

interface AnimatedCraneSpec {
  mesh: THREE.InstancedMesh;
  indices: number[];
  basePositions: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }>;
  zMin: number;
  zMax: number;
  speed: number;
  phase: number;
}

/**
 * Generates repeating monumental steel architecture, roof trusses, pipe manifolds,
 * ventilation ducts, overhead bridge cranes, robotic assembly arms, shipping stacks,
 * and distant exterior factory silhouettes using InstancedMesh batches (~12 draw calls total).
 */
export class MegaStructureBuilder {
  public readonly root = new THREE.Group();

  private ownedGeometries: THREE.BufferGeometry[] = [];
  private ownedMaterials: THREE.Material[] = [];

  private roboticArmsMesh: THREE.InstancedMesh | null = null;
  private roboticArmBases: Array<{ x: number; y: number; z: number; side: number; phase: number }> = [];
  private cranes: AnimatedCraneSpec[] = [];
  private dummy = new THREE.Object3D();

  public build(assets: AssetManager): void {
    this.clear();

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
    this.ownedGeometries.push(boxGeo, cylGeo);

    const steelBeams: TransformSpec[] = [];
    const hazardTrusses: TransformSpec[] = [];
    const pipes: TransformSpec[] = [];
    const copperBus: TransformSpec[] = [];
    const lightFixtures: TransformSpec[] = [];
    const crates: TransformSpec[] = [];
    const silhouettes: TransformSpec[] = [];

    // Helper: add repeating structural steel bay frames along Z
    const addHallStructuralBays = (
      zStart: number,
      zEnd: number,
      stepZ: number,
      halfWidth: number,
      floorY: number,
      ceilY: number
    ) => {
      const h = ceilY - floorY;
      for (let z = zStart; z >= zEnd; z -= stepZ) {
        // Massive outer & inner steel H-columns
        steelBeams.push(
          { px: -halfWidth + 1.2, py: floorY + h * 0.5, pz: z, sx: 1.8, sy: h, sz: 1.8 },
          { px: halfWidth - 1.2, py: floorY + h * 0.5, pz: z, sx: 1.8, sy: h, sz: 1.8 },
          // Mid-span structural support columns with wide clearance
          { px: -halfWidth * 0.52, py: floorY + h * 0.5, pz: z, sx: 1.2, sy: h, sz: 1.2 },
          { px: halfWidth * 0.52, py: floorY + h * 0.5, pz: z, sx: 1.2, sy: h, sz: 1.2 },
          // Overhead horizontal roof girder
          { px: 0, py: ceilY - 1.4, pz: z, sx: halfWidth * 2, sy: 1.6, sz: 1.1 },
          // Secondary mid-height gantry beam
          { px: -halfWidth * 0.76, py: floorY + h * 0.55, pz: z, sx: halfWidth * 0.48, sy: 0.9, sz: 0.9 },
          { px: halfWidth * 0.76, py: floorY + h * 0.55, pz: z, sx: halfWidth * 0.48, sy: 0.9, sz: 0.9 }
        );

        // Angled roof truss diagonals
        steelBeams.push(
          { px: -halfWidth * 0.35, py: ceilY - 3.6, pz: z, sx: 8.5, sy: 0.45, sz: 0.45, rz: 0.42 },
          { px: halfWidth * 0.35, py: ceilY - 3.6, pz: z, sx: 8.5, sy: 0.45, sz: 0.45, rz: -0.42 }
        );

        // High-bay industrial luminaire strips on ceiling
        lightFixtures.push(
          { px: -14, py: ceilY - 2.3, pz: z, sx: 4.5, sy: 0.28, sz: 0.75 },
          { px: 0, py: ceilY - 2.3, pz: z, sx: 5.5, sy: 0.28, sz: 0.85 },
          { px: 14, py: ceilY - 2.3, pz: z, sx: 4.5, sy: 0.28, sz: 0.75 }
        );
      }

      // Continuous longitudinal crane rail girders
      const len = Math.abs(zEnd - zStart) + stepZ;
      const midZ = (zStart + zEnd) * 0.5;
      hazardTrusses.push(
        { px: -halfWidth * 0.52, py: floorY + h * 0.72, pz: midZ, sx: 1.0, sy: 1.1, sz: len },
        { px: halfWidth * 0.52, py: floorY + h * 0.72, pz: midZ, sx: 1.0, sy: 1.1, sz: len }
      );
    };

    // =========================================================================
    // SECTOR 01: PRODUCTION & SHIPPING MEGA-HALL (z: +24 .. -76, x: -44 .. +44, ceil: 28m)
    // =========================================================================
    addHallStructuralBays(20, -72, 14, 43, 0, 28);

    // Giant overhead ventilation trunks & steam pipes running full length of Production
    for (const px of [-24, -18, 22]) {
      pipes.push({ px, py: 21.5, pz: -26, sx: 1.9, sy: 96, sz: 1.9, rx: Math.PI / 2 });
    }
    pipes.push(
      { px: 0, py: 24.5, pz: -26, sx: 2.6, sy: 96, sz: 2.6, rx: Math.PI / 2 },
      // Vertical ventilation risers down to floor manifolds
      { px: -24, py: 10.5, pz: -18, sx: 1.7, sy: 22, sz: 1.7 },
      { px: -24, py: 10.5, pz: -46, sx: 1.7, sy: 22, sz: 1.7 },
      { px: 22, py: 10.5, pz: -38, sx: 1.7, sy: 22, sz: 1.7 }
    );

    // Shipping Bay cargo container stacks on East Wing (x in [26..40])
    for (let cz = -6; cz >= -64; cz -= 12) {
      crates.push(
        { px: 34, py: 1.5, pz: cz, sx: 5.5, sy: 3.0, sz: 7.5 },
        { px: 34, py: 4.5, pz: cz, sx: 5.2, sy: 3.0, sz: 7.2 },
        { px: 34, py: 7.5, pz: cz + 1.0, sx: 5.0, sy: 3.0, sz: 5.0 }
      );
      hazardTrusses.push({ px: 30.8, py: 4.5, pz: cz, sx: 0.4, sy: 9.0, sz: 0.4 });
    }

    // Robotic assembly arms anchored on steel pedestals flanking the conveyor beds (skipping Intake Plaza & Cross-Aisle)
    const armXPositions = [-12.2, -7.8, 3.8, 8.2, -22.2, 18.2];
    for (const z of [-13, -23, -40, -49, -58]) {
      for (let a = 0; a < armXPositions.length; a++) {
        const ax = armXPositions[a];
        steelBeams.push({ px: ax, py: 0.65, pz: z, sx: 0.55, sy: 1.3, sz: 0.55 });
        this.roboticArmBases.push({
          x: ax,
          y: 1.15,
          z,
          side: a % 2 === 0 ? 1 : -1,
          phase: z * 0.25 + a * 0.9,
        });
      }
    }

    // Distant exterior factory silhouettes beyond Sector 01 West Observation & Skybridge Chasm
    for (let sz = 10; sz >= -420; sz -= 26) {
      silhouettes.push(
        { px: -68 - (Math.abs(sz) % 19), py: 8, pz: sz, sx: 18, sy: 48, sz: 16 },
        { px: 68 + (Math.abs(sz * 3) % 17), py: 10, pz: sz - 8, sx: 20, sy: 52, sz: 18 },
        // Overhead exterior inter-building pipe bridges high above
        { px: -48, py: 22, pz: sz, sx: 46, sy: 3.2, sz: 3.5 },
        { px: 48, py: 20, pz: sz - 10, sx: 46, sy: 3.0, sz: 3.2 }
      );
    }

    // =========================================================================
    // SECTOR 02: POWER GENERATION & SUBSTATION HALL (z: -102 .. -196, x: -48 .. +48, ceil: 34m)
    // =========================================================================
    addHallStructuralBays(-108, -190, 16, 47, 0, 34);

    // Towering cooling stacks & high-voltage copper busbars
    for (const tz of [-122, -142, -162, -182]) {
      pipes.push({ px: -32, py: 17, pz: tz, sx: 5.5, sy: 34, sz: 5.5 });
      copperBus.push(
        { px: -18, py: 14, pz: tz, sx: 28, sy: 0.55, sz: 0.55 },
        { px: -18, py: 16, pz: tz, sx: 28, sy: 0.55, sz: 0.55 }
      );
    }
    copperBus.push(
      { px: -14, py: 15, pz: -149, sx: 0.8, sy: 0.8, sz: 84 },
      { px: -10, py: 15, pz: -149, sx: 0.8, sy: 0.8, sz: 84 },
      { px: 20, py: 12, pz: -149, sx: 0.7, sy: 0.7, sz: 72 }
    );

    // =========================================================================
    // SECTOR 03: RESEARCH & CLEANROOM ATRIUM (z: -196 .. -278, x: -40 .. +40, ceil: 24m)
    // =========================================================================
    addHallStructuralBays(-204, -272, 16, 39, 0, 24);
    for (const rx of [-28, 28]) {
      pipes.push({ px: rx, py: 18, pz: -237, sx: 2.2, sy: 76, sz: 2.2, rx: Math.PI / 2 });
    }

    // =========================================================================
    // SECTOR 04: CONTROL & MAINFRAME CITADEL (z: -278 .. -356, x: -42 .. +42, ceil: 30m)
    // =========================================================================
    addHallStructuralBays(-284, -350, 16, 41, 0, 30);
    // Towering 16m Mainframe Server Monoliths along East & West wings
    for (let mz = -294; mz >= -342; mz -= 14) {
      steelBeams.push(
        { px: -28, py: 8, pz: mz, sx: 4.0, sy: 16, sz: 8.5 },
        { px: 28, py: 8, pz: mz, sx: 4.0, sy: 16, sz: 8.5 }
      );
      lightFixtures.push(
        { px: -25.8, py: 8, pz: mz, sx: 0.25, sy: 12, sz: 0.6 },
        { px: 25.8, py: 8, pz: mz, sx: 0.25, sy: 12, sz: 0.6 }
      );
    }

    // =========================================================================
    // FINAL SECTOR: DEEP UNDERGROUND CORE SHAFT (z: -356 .. -448, y: -12 .. +28 = 40m tall!)
    // =========================================================================
    addHallStructuralBays(-364, -440, 18, 44, -12, 28);
    // Vertical cooling pipes plunging down the Core Shaft
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pipes.push({
        px: Math.cos(a) * 28,
        py: 8,
        pz: -414 + Math.sin(a) * 28,
        sx: 2.0,
        sy: 40,
        sz: 2.0,
      });
    }

    // Helper to instantiate a batch into 1 draw call
    const bakeInstanced = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      items: TransformSpec[],
      castShadow = false
    ): THREE.InstancedMesh | null => {
      if (items.length === 0) return null;
      const im = new THREE.InstancedMesh(geo, mat, items.length);
      im.castShadow = castShadow;
      im.receiveShadow = true;
      im.frustumCulled = false;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        this.dummy.position.set(it.px, it.py, it.pz);
        this.dummy.rotation.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0);
        this.dummy.scale.set(it.sx, it.sy, it.sz);
        this.dummy.updateMatrix();
        im.setMatrixAt(i, this.dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      this.root.add(im);
      return im;
    };

    const beamMat = assets.materials.darkSteel;
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x4b5968, roughness: 0.44, metalness: 0.72 });
    const fixtureMat = new THREE.MeshBasicMaterial({ color: 0xffe4b8 });
    const silhouetteMat = new THREE.MeshStandardMaterial({ color: 0x161e29, roughness: 0.85, metalness: 0.25 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x3b4859, roughness: 0.58, metalness: 0.45 });
    this.ownedMaterials.push(pipeMat, fixtureMat, silhouetteMat, crateMat);

    bakeInstanced(boxGeo, beamMat, steelBeams, false);
    bakeInstanced(boxGeo, assets.materials.hazard, hazardTrusses, false);
    bakeInstanced(cylGeo, pipeMat, pipes, false);
    bakeInstanced(boxGeo, assets.materials.copper, copperBus, false);
    bakeInstanced(boxGeo, fixtureMat, lightFixtures, false);
    bakeInstanced(boxGeo, crateMat, crates, false);
    bakeInstanced(boxGeo, silhouetteMat, silhouettes, false);

    // Animated Robotic Assembly Arms (1 draw call)
    if (this.roboticArmBases.length > 0) {
      this.roboticArmsMesh = new THREE.InstancedMesh(boxGeo, assets.materials.hazard, this.roboticArmBases.length);
      this.roboticArmsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.roboticArmsMesh.frustumCulled = false;
      this.root.add(this.roboticArmsMesh);
    }

    // Animated Overhead Bridge Cranes spanning across Production & Power Halls (1 draw call)
    const craneSpecs = [
      { x: 0, y: 20.4, z: -12, sx: 46, sy: 1.4, sz: 2.6 },
      { x: 0, y: 20.4, z: -48, sx: 46, sy: 1.4, sz: 2.6 },
      { x: 0, y: 24.8, z: -148, sx: 50, sy: 1.6, sz: 2.8 },
    ];
    const craneMesh = new THREE.InstancedMesh(boxGeo, assets.materials.hazard, craneSpecs.length);
    craneMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    craneMesh.frustumCulled = false;
    this.root.add(craneMesh);
    this.cranes.push({
      mesh: craneMesh,
      indices: [0, 1, 2],
      basePositions: craneSpecs,
      zMin: -62,
      zMax: 8,
      speed: 2.4,
      phase: 0,
    });
  }

  public update(timeSec: number): void {
    // Animate robotic assembly arms sweeping smoothly over the conveyors
    if (this.roboticArmsMesh) {
      for (let i = 0; i < this.roboticArmBases.length; i++) {
        const b = this.roboticArmBases[i];
        const swing = Math.sin(timeSec * 1.9 + b.phase);
        this.dummy.position.set(b.x + b.side * 0.65, b.y + 1.35 + swing * 0.25, b.z);
        this.dummy.rotation.set(0, 0, b.side * (0.45 + swing * 0.32));
        this.dummy.scale.set(0.32, 2.2, 0.32);
        this.dummy.updateMatrix();
        this.roboticArmsMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.roboticArmsMesh.instanceMatrix.needsUpdate = true;
    }

    // Slowly patrol overhead gantry cranes across the massive ceilings
    for (const c of this.cranes) {
      for (let i = 0; i < c.basePositions.length; i++) {
        const bp = c.basePositions[i];
        const travel = Math.sin(timeSec * 0.14 + i * 2.1) * 14;
        this.dummy.position.set(bp.x, bp.y, bp.z + travel);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(bp.sx, bp.sy, bp.sz);
        this.dummy.updateMatrix();
        c.mesh.setMatrixAt(c.indices[i], this.dummy.matrix);
      }
      c.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public clear(): void {
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    this.ownedGeometries.forEach((g) => g.dispose());
    this.ownedMaterials.forEach((m) => m.dispose());
    this.ownedGeometries = [];
    this.ownedMaterials = [];
    this.roboticArmsMesh = null;
    this.roboticArmBases = [];
    this.cranes = [];
  }
}
