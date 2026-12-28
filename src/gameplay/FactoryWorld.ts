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
import {
  SECTOR_INFO,
  WORLD_BOXES,
  WORLD_DOORS,
  WORLD_INTERACTABLES,
  WORLD_LIGHTS,
  WORLD_PLATFORMS,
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
  private sectorGroups = new Map<SectorId, THREE.Group>();

  private boxes: BoxRuntime[] = [];
  private doors: DoorRuntime[] = [];
  private platforms: PlatformRuntime[] = [];
  private interactables: InteractableRuntime[] = [];

  // Animated storytelling props
  private conveyorCapsules: Array<{ mesh: THREE.Object3D; baseZ: number; offset: number; line: 'A' | 'B' }> = [];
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

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    this.ownedGeometries.push(unitBox);

    // 1. Structural architecture blocks
    for (const b of WORLD_BOXES) {
      let mat = assets.materials[b.mat];
      // Repeat floor/wall textures cleanly so large rooms never look stretched
      if ((b.mat === 'concrete' || b.mat === 'steel' || b.mat === 'cleanroom' || b.mat === 'grate') && (b.size.x > 6 || b.size.z > 6)) {
        const std = (mat as THREE.MeshStandardMaterial).clone();
        if (std.map) {
          const tex = std.map.clone();
          tex.needsUpdate = true;
          tex.repeat.set(
            Math.max(1, Math.round(Math.max(b.size.x, b.size.y) / 4)),
            Math.max(1, Math.round(Math.max(b.size.z, b.size.y) / 4))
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
        emissiveIntensity: 1.25,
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

    // 4. Industrial Storytelling Props (Conveyor Capsules, Turbines, Cleanroom Pods, Core Resonator)
    this.buildStoryProps(assets);

    // 5. Interactable Objects
    this.buildInteractables(assets);
  }

  private buildStoryProps(assets: AssetManager): void {
    const models = assets.models!;
    const s1 = this.sectorGroups.get('sector1')!;
    const s2 = this.sectorGroups.get('sector2')!;
    const s3 = this.sectorGroups.get('sector3')!;
    const s5 = this.sectorGroups.get('sector5')!;

    // Conveyor Chrono-Capsules moving along Line A (-6.2) & Line B (+3.8)
    const podGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.72, 10);
    const podCapGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.12, 10);
    this.ownedGeometries.push(podGeo, podCapGeo);

    for (const line of ['A', 'B'] as const) {
      const x = line === 'A' ? -6.2 : 3.8;
      for (let i = 0; i < 4; i++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(podGeo, assets.materials.steel);
        const cap = new THREE.Mesh(podCapGeo, assets.materials.cyanGlow);
        cap.position.y = 0.38;
        g.add(body, cap);
        g.position.set(x, 1.32, -3 - i * 4.5);
        s1.add(g);
        this.conveyorCapsules.push({ mesh: g, baseZ: -3, offset: i * 4.5, line });
      }
    }

    // Sector 02: 3 Towering Turbines
    for (const z of [-38, -48, -58]) {
      const turb = models.turbine.clone(true);
      turb.position.set(-9.5, 0, z);
      turb.scale.setScalar(1.35);
      s2.add(turb);
      const rotor = turb.getObjectByName('TurbineRotor') ?? turb;
      this.turbines.push(rotor);
    }

    // Sector 03: Cleanroom Containment Capsules inside observation bays
    for (const x of [-14.2, 14.2]) {
      for (const z of [-82, -89, -96]) {
        const pod = models.capsule.clone(true);
        pod.position.set(x, 0, z);
        s3.add(pod);
      }
    }

    // Final Sector: Core Resonator + 6 Crew Stasis Pods in circular array
    const ringGeo = new THREE.TorusGeometry(2.6, 0.14, 10, 32);
    const coreColGeo = new THREE.CylinderGeometry(0.95, 0.95, 9.5, 16);
    this.ownedGeometries.push(ringGeo, coreColGeo);

    const coreCol = new THREE.Mesh(coreColGeo, assets.materials.cyanGlow);
    coreCol.position.set(0, 1.2, -181);
    s5.add(coreCol);

    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(ringGeo, i === 1 ? assets.materials.amberGlow : assets.materials.cyanGlow);
      ring.position.set(0, -0.5 + i * 2.1, -181);
      ring.rotation.x = Math.PI / 2 + (i - 1) * 0.28;
      s5.add(ring);
      this.coreRings.push(ring);
    }

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const pod = models.capsule.clone(true);
      pod.position.set(Math.cos(angle) * 9.0, -4.0, -181 + Math.sin(angle) * 9.0);
      pod.lookAt(0, -4.0, -181);
      s5.add(pod);
    }
  }

  private buildInteractables(assets: AssetManager): void {
    const models = assets.models!;
    const paperGeo = new THREE.BoxGeometry(0.36, 0.04, 0.48);
    const cardGeo = new THREE.BoxGeometry(0.24, 0.03, 0.16);
    const pedGeo = new THREE.CylinderGeometry(0.45, 0.55, 1.05, 10);
    const crystalGeo = new THREE.OctahedronGeometry(0.24, 0);
    const leverGeo = new THREE.BoxGeometry(0.28, 1.1, 0.28);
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
        ped.position.y = 0.525;
        glowMat = new THREE.MeshStandardMaterial({
          color: 0x101820,
          emissive: def.accentColor ?? 0x38bdf8,
          emissiveIntensity: 1.4,
        });
        this.ownedMaterials.push(glowMat);
        const crystal = new THREE.Mesh(crystalGeo, glowMat);
        crystal.position.y = 1.32;
        group.add(ped, crystal);
      } else if (def.prop === 'lever' || def.prop === 'valve') {
        const stand = new THREE.Mesh(leverGeo, assets.materials.darkSteel);
        stand.position.y = 0.55;
        glowMat = new THREE.MeshStandardMaterial({
          color: 0x1a140c,
          emissive: def.accentColor ?? 0xf59e0b,
          emissiveIntensity: 1.4,
        });
        this.ownedMaterials.push(glowMat);
        const beacon = new THREE.Mesh(crystalGeo, glowMat);
        beacon.position.y = 1.28;
        group.add(stand, beacon);
      } else if (def.prop === 'card' || def.prop === 'tape' || def.prop === 'paper') {
        // Put on small industrial crate/table at y=0.75 for crisp visibility
        const table = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 0.65), assets.materials.darkSteel);
        table.position.y = 0.36;
        this.ownedGeometries.push(table.geometry);

        glowMat = new THREE.MeshStandardMaterial({
          color: def.prop === 'paper' ? 0xdbe6f2 : 0x182532,
          emissive: def.accentColor ?? (def.prop === 'paper' ? 0x263442 : 0x38bdf8),
          emissiveIntensity: def.prop === 'paper' ? 0.35 : 1.3,
        });
        this.ownedMaterials.push(glowMat);

        const item = new THREE.Mesh(def.prop === 'paper' ? paperGeo : cardGeo, glowMat);
        item.position.y = 0.74;
        group.add(table, item);
      }

      this.sectorGroups.get(def.sector)!.add(group);
      this.interactables.push({ def, group, glowMat });
    }
  }

  public detectSector(pos: Vec3): SectorId {
    if (pos.z > -26) return 'sector1';
    if (pos.z > -68) return 'sector2';
    if (pos.z > -112) return 'sector3';
    if (pos.z > -154) return 'sector4';
    return 'sector5';
  }

  public update(
    playerPos: Vec3,
    state: FactoryMemoryState,
    physics: PhysicsWorld,
    dt: number,
    timeSec: number
  ): { currentSector: SectorId; nearbyLights: typeof WORLD_LIGHTS; openedDoor: boolean } {
    const currentSector = this.detectSector(playerPos);
    state.currentSector = currentSector;

    // Zone visibility culling: only render current sector & immediate neighbors for mobile FPS!
    const order: SectorId[] = ['sector1', 'sector2', 'sector3', 'sector4', 'sector5'];
    const curIdx = order.indexOf(currentSector);
    for (let i = 0; i < order.length; i++) {
      const grp = this.sectorGroups.get(order[i]);
      if (grp) grp.visible = Math.abs(i - curIdx) <= 1;
    }

    // Factory Memory dynamic geometry flags
    for (const b of this.boxes) {
      let visible = true;
      if (b.def.showWhenFlag && !state.flags[b.def.showWhenFlag]) visible = false;
      if (b.def.hideWhenFlag && state.flags[b.def.hideWhenFlag]) visible = false;
      b.mesh.visible = visible;
      if (b.collider) b.collider.enabled = visible;
    }

    // Interactables conditional visibility & subtle pulse
    for (const it of this.interactables) {
      if (it.def.showWhenFlag && !state.flags[it.def.showWhenFlag]) {
        it.group.visible = false;
      } else {
        it.group.visible = true;
      }
      if (it.glowMat && it.def.prop === 'pedestal') {
        const isLit = state.pedestalOrder.includes(it.def.id) || state.flags[it.def.id];
        it.glowMat.emissiveIntensity = isLit ? 2.4 : 1.0 + Math.sin(timeSec * 3.0) * 0.25;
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

    // Moving Platforms (Sector 02 Maintenance Lift)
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

    // Animated Conveyor Capsules (Line A always moves slowly, Line B runs when lineBActive)
    for (const c of this.conveyorCapsules) {
      const speed = c.line === 'A' ? 1.15 : state.flags.lineBActive ? 1.55 : 0;
      c.offset = (c.offset + dt * speed) % 18;
      c.mesh.position.z = c.baseZ - c.offset;
    }

    // Animated Turbines (faster once powerGridRestored)
    const turbSpeed = state.flags.powerGridRestored ? 4.2 : 0.65;
    for (const t of this.turbines) {
      t.rotation.y += dt * turbSpeed;
    }

    // Core Resonator Rings (slows smoothly once loopBroken)
    const ringSpeed = state.flags.loopBroken ? 0.15 : 1.1;
    for (let i = 0; i < this.coreRings.length; i++) {
      this.coreRings[i].rotation.z += dt * ringSpeed * (i % 2 === 0 ? 1 : -1.3);
    }

    // Nearest active lights for mobile GPU budget
    const activeLights = WORLD_LIGHTS.filter(
      (l) => (!l.requireFlag || state.flags[l.requireFlag]) && (l.sector === currentSector || Math.abs(order.indexOf(l.sector) - curIdx) <= 1)
    ).sort((a, b) => {
      const da = Math.hypot(a.pos.x - playerPos.x, a.pos.z - playerPos.z);
      const db = Math.hypot(b.pos.x - playerPos.x, b.pos.z - playerPos.z);
      return da - db;
    });

    return {
      currentSector,
      nearbyLights: activeLights,
      openedDoor,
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
      const maxR = it.def.radius ?? 2.6;
      if (dist > maxR || Math.abs(dy) > 1.8) continue;

      const dot = dist > 0.2 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      if (dot < -0.25 && dist > 1.1) continue;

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
    this.sectorGroups.clear();
    this.boxes = [];
    this.doors = [];
    this.platforms = [];
    this.interactables = [];
    this.conveyorCapsules = [];
    this.turbines = [];
    this.coreRings = [];
    this.ownedGeometries.forEach((g) => g.dispose());
    this.ownedMaterials.forEach((m) => m.dispose());
    this.ownedGeometries = [];
    this.ownedMaterials = [];
  }
}
