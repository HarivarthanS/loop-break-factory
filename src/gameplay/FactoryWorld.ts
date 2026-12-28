import * as THREE from 'three';
import { AssetManager } from '../engine/AssetManager';
import { ColliderBox, PhysicsWorld } from '../engine/PhysicsWorld';
import {
  FactoryMemoryState,
  InteractableDef,
  SectorId,
  Vec3,
  WorldBoxDef,
  WorldDoorDef,
  WorldPlatformDef,
} from '../types/factory';
import { FactorySimulation, SimulationStepEvents } from './FactorySimulation';
import { LivingEcosystemBuilder } from './LivingEcosystemBuilder';
import { MegaStructureBuilder } from './MegaStructureBuilder';
import {
  SECTOR_INFO,
  WORLD_BOXES,
  WORLD_DOORS,
  WORLD_DRONES,
  WORLD_INTERACTABLES,
  WORLD_LADDERS,
  WORLD_LIGHTS,
  WORLD_MACHINES,
  WORLD_PLATFORMS,
  WORLD_VEHICLES,
} from './factoryWorldData';

interface DoorRuntime {
  def: WorldDoorDef;
  mesh: THREE.Mesh;
  stripMat: THREE.MeshStandardMaterial;
  collider: ColliderBox;
  openProgress: number;
}

interface PlatformRuntime {
  def: WorldPlatformDef;
  mesh: THREE.Mesh;
  collider: ColliderBox;
  pos: Vec3;
  phase: number;
  forward: boolean;
  pauseTimer: number;
}

interface BoxRuntime {
  def: WorldBoxDef;
  mesh: THREE.Mesh;
  collider: ColliderBox | null;
}

interface InteractableRuntime {
  def: InteractableDef;
  group: THREE.Group;
  glowMat?: THREE.MeshStandardMaterial;
}

export class FactoryWorld {
  public readonly root = new THREE.Group();
  public readonly simulation = new FactorySimulation();
  private sectorGroups = new Map<SectorId, THREE.Group>();
  private megaStructure = new MegaStructureBuilder();
  private livingEcosystem = new LivingEcosystemBuilder();

  private boxes: BoxRuntime[] = [];
  private doors: DoorRuntime[] = [];
  private platforms: PlatformRuntime[] = [];
  private interactables: InteractableRuntime[] = [];

  // Instanced animated conveyor capsules (1 draw call for 32 capsules across 4 64m lines!)
  private capsuleBodyInstanced: THREE.InstancedMesh | null = null;
  private capsuleCapInstanced: THREE.InstancedMesh | null = null;
  private capsuleSpecs: Array<{ x: number; offset: number; line: 'A' | 'B' | 'C' | 'D' }> = [];
  private dummy = new THREE.Object3D();

  private turbines: THREE.Object3D[] = [];
  private coreRings: THREE.Object3D[] = [];

  private ownedGeometries: THREE.BufferGeometry[] = [];
  private ownedMaterials: THREE.Material[] = [];

  public build(assets: AssetManager, physics: PhysicsWorld): void {
    this.clear();
    physics.clear();

    const sectors: SectorId[] = ['sector1', 'sector2', 'sector3', 'sector4', 'sector5'];
    for (const s of sectors) {
      const g = new THREE.Group();
      this.sectorGroups.set(s, g);
      this.root.add(g);
    }

    // Build instanced mega-architecture (beams, trusses, pipes, cranes, robotic arms, silhouettes)
    this.megaStructure.build(assets);
    this.root.add(this.megaStructure.root);

    // Initialize dynamic factory simulation + living ecosystem visuals + climbable ladders
    for (const l of WORLD_LADDERS) {
      physics.addLadder(l);
    }
    this.simulation.init(WORLD_MACHINES, WORLD_VEHICLES, WORLD_DRONES);
    this.livingEcosystem.build(
      assets,
      this.simulation.machines,
      this.simulation.vehicles,
      this.simulation.drones,
      WORLD_LADDERS
    );
    this.root.add(this.livingEcosystem.root);

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    this.ownedGeometries.push(unitBox);

    // 1. Structural floor/wall/platform architecture blocks
    for (const b of WORLD_BOXES) {
      let mat = assets.materials[b.mat];
      if (
        (b.mat === 'concrete' || b.mat === 'steel' || b.mat === 'cleanroom' || b.mat === 'grate') &&
        (b.size.x > 6 || b.size.z > 6)
      ) {
        const std = (mat as THREE.MeshStandardMaterial).clone();
        if (std.map) {
          const tex = std.map.clone();
          tex.needsUpdate = true;
          tex.repeat.set(
            Math.max(1, Math.round(Math.max(b.size.x, b.size.y) / 5)),
            Math.max(1, Math.round(Math.max(b.size.z, b.size.y) / 5))
          );
          std.map = tex;
        }
        this.ownedMaterials.push(std);
        mat = std;
      }

      const mesh = new THREE.Mesh(unitBox, mat);
      mesh.position.set(b.pos.x, b.pos.y, b.pos.z);
      mesh.scale.set(b.size.x, b.size.y, b.size.z);
      mesh.receiveShadow = true;
      mesh.castShadow = b.castShadow ?? false;
      this.sectorGroups.get(b.sector)!.add(mesh);

      const collider = b.solid === false ? null : physics.addBox(b.id, b.pos, b.size, 'static', true);
      this.boxes.push({ def: b, mesh, collider });
    }

    // 2. Doors
    for (const d of WORLD_DOORS) {
      const doorMat = new THREE.MeshStandardMaterial({
        color: 0x242c37,
        roughness: 0.4,
        metalness: 0.78,
      });
      const accentHex = d.accent === 'green' ? 0x2bffa8 : d.accent === 'cyan' ? 0x38bdf8 : 0xf59e0b;
      const stripMat = new THREE.MeshStandardMaterial({
        color: 0x111111,
        emissive: accentHex,
        emissiveIntensity: 1.35,
      });
      this.ownedMaterials.push(doorMat, stripMat);

      const mesh = new THREE.Mesh(unitBox, doorMat);
      mesh.position.set(d.pos.x, d.pos.y, d.pos.z);
      mesh.scale.set(d.size.x, d.size.y, d.size.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const strip = new THREE.Mesh(unitBox, stripMat);
      strip.scale.set(0.84, 0.09, 1.08);
      mesh.add(strip);

      const grp = this.sectorGroups.get(d.sector)!;
      grp.add(mesh);

      if (d.hasFrame && assets.models) {
        const frame = assets.models.bulkhead.clone(true);
        frame.position.set(d.pos.x, d.pos.y - d.size.y * 0.5, d.pos.z);
        frame.scale.set(1.22, 1.15, 1.2);
        if (d.frameRotY) frame.rotation.y = d.frameRotY;
        grp.add(frame);
      }

      const collider = physics.addBox(`door_${d.id}`, d.pos, d.size, 'door', true);
      this.doors.push({ def: d, mesh, stripMat, collider, openProgress: 0 });
    }

    // 3. Moving Industrial Elevators
    for (const p of WORLD_PLATFORMS) {
      const mesh = new THREE.Mesh(unitBox, assets.materials.hazard);
      mesh.position.set(p.start.x, p.start.y, p.start.z);
      mesh.scale.set(p.size.x, p.size.y, p.size.z);
      mesh.receiveShadow = true;
      this.sectorGroups.get(p.sector)!.add(mesh);

      const collider = physics.addBox(`plat_${p.id}`, p.start, p.size, 'platform', true);
      this.platforms.push({
        def: p,
        mesh,
        collider,
        pos: { ...p.start },
        phase: 0,
        forward: true,
        pauseTimer: p.pauseTime ?? 0.8,
      });
    }

    // 4. Monumental Storytelling Props
    this.buildStoryProps(assets);

    // 5. Interactables
    this.buildInteractables(assets);
  }

  private buildStoryProps(assets: AssetManager): void {
    const models = assets.models!;
    const s1 = this.sectorGroups.get('sector1')!;
    const s2 = this.sectorGroups.get('sector2')!;
    const s3 = this.sectorGroups.get('sector3')!;
    const s5 = this.sectorGroups.get('sector5')!;

    // Sector 01: 32 Instanced Chrono-Capsules across 4 64m-long assembly lines
    const podGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.82, 10);
    const podCapGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.14, 10);
    this.ownedGeometries.push(podGeo, podCapGeo);

    const lines: Array<{ line: 'A' | 'B' | 'C' | 'D'; x: number }> = [
      { line: 'C', x: -20.0 },
      { line: 'A', x: -10.0 },
      { line: 'B', x: 6.0 },
      { line: 'D', x: 16.0 },
    ];
    for (const l of lines) {
      for (let i = 0; i < 8; i++) {
        this.capsuleSpecs.push({ x: l.x, offset: i * 8.0, line: l.line });
      }
    }
    this.capsuleBodyInstanced = new THREE.InstancedMesh(podGeo, assets.materials.steel, this.capsuleSpecs.length);
    this.capsuleCapInstanced = new THREE.InstancedMesh(podCapGeo, assets.materials.cyanGlow, this.capsuleSpecs.length);
    this.capsuleBodyInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.capsuleCapInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.capsuleBodyInstanced.frustumCulled = false;
    this.capsuleCapInstanced.frustumCulled = false;
    s1.add(this.capsuleBodyInstanced, this.capsuleCapInstanced);

    // Sector 02: 4 Colossal 3.2x-scaled Turbo-Generators in Turbine Hall
    for (const z of [-122, -142, -162, -182]) {
      const turb = models.turbine.clone(true);
      turb.position.set(-22, 0, z);
      turb.scale.setScalar(3.2);
      s2.add(turb);
      const rotor = turb.getObjectByName('TurbineRotor') ?? turb;
      this.turbines.push(rotor);
    }

    // Sector 03: Double-tier Cleanroom Containment Capsule Galleries (18 pods!)
    for (const x of [-28, 28]) {
      for (const y of [0, 5.7]) {
        for (const z of [-220, -230, -240, -250, -260]) {
          const pod = models.capsule.clone(true);
          pod.position.set(x, y, z);
          pod.scale.setScalar(1.15);
          s3.add(pod);
        }
      }
    }

    // Final Sector: 32m-tall Core Resonator Tower + 6 Giant Spinning Rings + 12 Crew Stasis Pods
    const ringGeo = new THREE.TorusGeometry(6.8, 0.28, 10, 36);
    const coreColGeo = new THREE.CylinderGeometry(2.2, 2.2, 34, 18);
    this.ownedGeometries.push(ringGeo, coreColGeo);

    const coreCol = new THREE.Mesh(coreColGeo, assets.materials.cyanGlow);
    coreCol.position.set(0, 5.0, -416);
    s5.add(coreCol);

    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(
        ringGeo,
        i % 2 === 1 ? assets.materials.amberGlow : assets.materials.cyanGlow
      );
      ring.position.set(0, -6.0 + i * 5.8, -416);
      ring.rotation.x = Math.PI / 2 + (i - 2) * 0.22;
      s5.add(ring);
      this.coreRings.push(ring);
    }

    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const pod = models.capsule.clone(true);
      pod.position.set(Math.cos(angle) * 20.0, -12.0, -416 + Math.sin(angle) * 20.0);
      pod.scale.setScalar(1.3);
      pod.lookAt(0, -12.0, -416);
      s5.add(pod);
    }
  }

  private buildInteractables(assets: AssetManager): void {
    const models = assets.models!;
    const paperGeo = new THREE.BoxGeometry(0.38, 0.04, 0.5);
    const cardGeo = new THREE.BoxGeometry(0.26, 0.03, 0.18);
    const pedGeo = new THREE.CylinderGeometry(0.55, 0.65, 1.15, 10);
    const crystalGeo = new THREE.OctahedronGeometry(0.28, 0);
    const leverGeo = new THREE.BoxGeometry(0.32, 1.15, 0.32);
    this.ownedGeometries.push(paperGeo, cardGeo, pedGeo, crystalGeo, leverGeo);

    for (const def of WORLD_INTERACTABLES) {
      const group = new THREE.Group();
      group.position.set(def.pos.x, def.pos.y, def.pos.z);
      if (def.rotY) group.rotation.y = def.rotY;

      let glowMat: THREE.MeshStandardMaterial | undefined;

      if (def.prop === 'terminal') {
        const term = models.terminal.clone(true);
        group.add(term);
        if (def.accentColor) {
          glowMat = new THREE.MeshStandardMaterial({
            color: 0x0b1520,
            emissive: def.accentColor,
            emissiveIntensity: 1.5,
          });
          this.ownedMaterials.push(glowMat);
          term.traverse((o) => {
            if ((o as THREE.Mesh).isMesh && o.name === 'TerminalScreen') {
              (o as THREE.Mesh).material = glowMat!;
            }
          });
        }
      } else if (def.prop === 'pedestal') {
        const ped = new THREE.Mesh(pedGeo, assets.materials.darkSteel);
        ped.position.y = 0.575;
        glowMat = new THREE.MeshStandardMaterial({
          color: 0x101820,
          emissive: def.accentColor ?? 0x38bdf8,
          emissiveIntensity: 1.5,
        });
        this.ownedMaterials.push(glowMat);
        const crystal = new THREE.Mesh(crystalGeo, glowMat);
        crystal.position.y = 1.45;
        group.add(ped, crystal);
      } else if (def.prop === 'lever' || def.prop === 'valve') {
        const stand = new THREE.Mesh(leverGeo, assets.materials.darkSteel);
        stand.position.y = 0.575;
        glowMat = new THREE.MeshStandardMaterial({
          color: 0x1a140c,
          emissive: def.accentColor ?? 0xf59e0b,
          emissiveIntensity: 1.5,
        });
        this.ownedMaterials.push(glowMat);
        const beacon = new THREE.Mesh(crystalGeo, glowMat);
        beacon.position.y = 1.38;
        group.add(stand, beacon);
      } else if (def.prop === 'card' || def.prop === 'tape' || def.prop === 'paper') {
        const table = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.74, 0.7), assets.materials.darkSteel);
        table.position.y = 0.37;
        this.ownedGeometries.push(table.geometry);

        glowMat = new THREE.MeshStandardMaterial({
          color: def.prop === 'paper' ? 0xdbe6f2 : 0x182532,
          emissive: def.accentColor ?? (def.prop === 'paper' ? 0x263442 : 0x38bdf8),
          emissiveIntensity: def.prop === 'paper' ? 0.38 : 1.4,
        });
        this.ownedMaterials.push(glowMat);

        const item = new THREE.Mesh(def.prop === 'paper' ? paperGeo : cardGeo, glowMat);
        item.position.y = 0.76;
        group.add(table, item);
      }

      this.sectorGroups.get(def.sector)!.add(group);
      this.interactables.push({ def, group, glowMat });
    }
  }

  public detectSector(pos: Vec3): SectorId {
    if (pos.z > -102) return 'sector1';
    if (pos.z > -196) return 'sector2';
    if (pos.z > -278) return 'sector3';
    if (pos.z > -356) return 'sector4';
    return 'sector5';
  }

  public update(
    playerPos: Vec3,
    state: FactoryMemoryState,
    physics: PhysicsWorld,
    dt: number,
    timeSec: number
  ): {
    currentSector: SectorId;
    nearbyLights: typeof WORLD_LIGHTS;
    openedDoor: boolean;
    simEvents: SimulationStepEvents;
  } {
    const currentSector = this.detectSector(playerPos);
    state.currentSector = currentSector;

    // Zone visibility culling: render active hall + immediate connected sectors for mobile FPS
    const order: SectorId[] = ['sector1', 'sector2', 'sector3', 'sector4', 'sector5'];
    const curIdx = order.indexOf(currentSector);
    for (let i = 0; i < order.length; i++) {
      const grp = this.sectorGroups.get(order[i]);
      if (grp) grp.visible = Math.abs(i - curIdx) <= 1;
    }

    this.megaStructure.update(timeSec);
    const simEvents = this.simulation.step(dt, playerPos, state);
    this.livingEcosystem.sync(
      this.simulation.machines,
      this.simulation.vehicles,
      this.simulation.drones,
      this.simulation.metrics,
      timeSec
    );

    // Factory Memory dynamic geometry flags
    for (const b of this.boxes) {
      let visible = true;
      if (b.def.showWhenFlag && !state.flags[b.def.showWhenFlag]) visible = false;
      if (b.def.hideWhenFlag && state.flags[b.def.hideWhenFlag]) visible = false;
      b.mesh.visible = visible;
      if (b.collider) b.collider.enabled = visible;
    }

    // Interactables conditional visibility
    for (const it of this.interactables) {
      if (it.def.showWhenFlag && !state.flags[it.def.showWhenFlag]) {
        it.group.visible = false;
      } else {
        it.group.visible = true;
      }
      if (it.glowMat && it.def.prop === 'pedestal') {
        const isLit = state.pedestalOrder.includes(it.def.id) || state.flags[it.def.id];
        it.glowMat.emissiveIntensity = isLit ? 2.5 : 1.0 + Math.sin(timeSec * 3.0) * 0.25;
      }
    }

    // Doors
    let openedDoor = false;
    for (const d of this.doors) {
      const unlocked = Boolean(state.flags[d.def.unlockFlag]);
      const prev = d.openProgress;
      if (unlocked) {
        d.openProgress = Math.min(1, d.openProgress + dt * 1.4);
      } else {
        d.openProgress = Math.max(0, d.openProgress - dt * 1.4);
      }
      if (prev < 0.08 && d.openProgress >= 0.08) openedDoor = true;

      const cx = d.def.pos.x + d.def.openOffset.x * d.openProgress;
      const cy = d.def.pos.y + d.def.openOffset.y * d.openProgress;
      const cz = d.def.pos.z + d.def.openOffset.z * d.openProgress;
      d.mesh.position.set(cx, cy, cz);
      physics.updateBoxCenter(d.collider, { x: cx, y: cy, z: cz }, d.def.size);
      d.stripMat.emissive.setHex(unlocked ? 0x2bffa8 : d.def.accent === 'cyan' ? 0x38bdf8 : 0xf59e0b);
    }

    // Moving Platforms (Sector 02 Maintenance Elevator)
    for (const p of this.platforms) {
      const active = Boolean(state.flags[p.def.activeFlag]);
      if (active) {
        if (p.pauseTimer > 0) {
          p.pauseTimer = Math.max(0, p.pauseTimer - dt);
        } else {
          const dist = Math.hypot(
            p.def.end.x - p.def.start.x,
            p.def.end.y - p.def.start.y,
            p.def.end.z - p.def.start.z
          );
          const step = dist > 0.01 ? (p.def.speed * dt) / dist : 0;
          if (p.forward) {
            p.phase += step;
            if (p.phase >= 1) {
              p.phase = 1;
              p.forward = false;
              p.pauseTimer = p.def.pauseTime ?? 1.0;
            }
          } else {
            p.phase -= step;
            if (p.phase <= 0) {
              p.phase = 0;
              p.forward = true;
              p.pauseTimer = p.def.pauseTime ?? 1.0;
            }
          }
        }
      }
      const ease = 0.5 - 0.5 * Math.cos(p.phase * Math.PI);
      p.pos.x = p.def.start.x + (p.def.end.x - p.def.start.x) * ease;
      p.pos.y = p.def.start.y + (p.def.end.y - p.def.start.y) * ease;
      p.pos.z = p.def.start.z + (p.def.end.z - p.def.start.z) * ease;
      p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
      physics.updateBoxCenter(p.collider, p.pos, p.def.size);
    }

    // Update 32 Instanced Conveyor Capsules across 4 assembly lines (rising over Central Cross-Aisle)
    if (this.capsuleBodyInstanced && this.capsuleCapInstanced && this.sectorGroups.get('sector1')?.visible) {
      for (let i = 0; i < this.capsuleSpecs.length; i++) {
        const c = this.capsuleSpecs[i];
        const speed = c.line === 'B' ? (state.flags.lineBActive ? 2.2 : 0) : 1.45;
        c.offset = (c.offset + dt * speed) % 52;
        const zPos = -10 - c.offset;
        let yBase = 1.52;
        if (zPos < -27.5 && zPos > -36.5) {
          const t = Math.sin(((zPos + 36.5) / 9.0) * Math.PI);
          yBase = 1.52 + t * 3.4;
        }

        this.dummy.position.set(c.x, yBase, zPos);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.capsuleBodyInstanced.setMatrixAt(i, this.dummy.matrix);

        this.dummy.position.set(c.x, yBase + 0.44, zPos);
        this.dummy.updateMatrix();
        this.capsuleCapInstanced.setMatrixAt(i, this.dummy.matrix);
      }
      this.capsuleBodyInstanced.instanceMatrix.needsUpdate = true;
      this.capsuleCapInstanced.instanceMatrix.needsUpdate = true;
    }

    // Animated Turbines
    const turbSpeed = state.flags.powerGridRestored ? 4.4 : 0.7;
    for (const t of this.turbines) {
      t.rotation.y += dt * turbSpeed;
    }

    // Core Resonator Rings
    const ringSpeed = state.flags.loopBroken ? 0.14 : 1.0;
    for (let i = 0; i < this.coreRings.length; i++) {
      this.coreRings[i].rotation.z += dt * ringSpeed * (i % 2 === 0 ? 1 : -1.25);
    }

    const activeLights = WORLD_LIGHTS.filter(
      (l) =>
        (!l.requireFlag || state.flags[l.requireFlag]) &&
        (l.sector === currentSector || Math.abs(order.indexOf(l.sector) - curIdx) <= 1)
    ).sort((a, b) => {
      const da = Math.hypot(a.pos.x - playerPos.x, a.pos.z - playerPos.z);
      const db = Math.hypot(b.pos.x - playerPos.x, b.pos.z - playerPos.z);
      return da - db;
    });

    return {
      currentSector,
      nearbyLights: activeLights,
      openedDoor,
      simEvents,
    };
  }

  public findBestInteractable(
    playerPos: Vec3,
    yaw: number,
    state: FactoryMemoryState
  ): { def: InteractableDef; distance: number } | null {
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    let best: { def: InteractableDef; score: number; distance: number } | null = null;

    for (const it of this.interactables) {
      if (!it.group.visible) continue;
      if (it.def.showWhenFlag && !state.flags[it.def.showWhenFlag]) continue;

      const dx = it.def.pos.x - playerPos.x;
      const dy = it.def.pos.y - playerPos.y;
      const dz = it.def.pos.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      const maxR = it.def.radius ?? 2.8;
      if (dist > maxR || Math.abs(dy) > 1.8) continue;

      const dot = dist > 0.2 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      if (dot < -0.25 && dist > 1.2) continue;

      const score = dist - dot * 0.9;
      if (!best || score < best.score) {
        best = { def: it.def, score, distance: dist };
      }
    }

    return best ? { def: best.def, distance: best.distance } : null;
  }

  public getSectorLabel(sector: SectorId): string {
    return `${SECTOR_INFO[sector].code} // ${SECTOR_INFO[sector].name}`;
  }

  public clear(): void {
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    this.megaStructure.clear();
    this.livingEcosystem.clear();
    this.sectorGroups.clear();
    this.boxes = [];
    this.doors = [];
    this.platforms = [];
    this.interactables = [];
    this.capsuleBodyInstanced = null;
    this.capsuleCapInstanced = null;
    this.capsuleSpecs = [];
    this.turbines = [];
    this.coreRings = [];
    this.ownedGeometries.forEach((g) => g.dispose());
    this.ownedMaterials.forEach((m) => m.dispose());
    this.ownedGeometries = [];
    this.ownedMaterials = [];
  }
}
