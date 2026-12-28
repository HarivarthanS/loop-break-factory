import * as THREE from 'three';
import { AssetManager } from '../engine/AssetManager';
import { LadderDef, MachineOperatingState } from '../types/factory';
import {
  DroneRuntimeState,
  MachineRuntimeState,
  ProductionMetrics,
  VehicleRuntimeState,
} from './FactorySimulation';

interface RackSlot {
  x: number;
  y: number;
  z: number;
  warehouse: 'raw' | 'components' | 'finished' | 'spares';
}

const STATE_COLOR: Record<MachineOperatingState, number> = {
  IDLE: 0x64748b,
  STARTING: 0xfbbf24,
  OPERATING: 0x22c55e,
  PROCESSING: 0x38bdf8,
  PAUSED: 0xf59e0b,
  MALFUNCTION: 0xef4444,
  MAINTENANCE: 0xf97316,
  SHUTDOWN: 0x334155,
};

export class LivingEcosystemBuilder {
  public readonly root = new THREE.Group();

  private ownedGeometries: THREE.BufferGeometry[] = [];
  private ownedMaterials: THREE.Material[] = [];

  // Machine visual parts
  private machineHeads: Array<{ mesh: THREE.Object3D; beaconMat: THREE.MeshBasicMaterial; baseY: number }> = [];
  // Autonomous vehicles
  private vehicleGroups: Array<{ group: THREE.Group; forkMesh?: THREE.Mesh; cargoMesh?: THREE.Mesh; beaconMat: THREE.MeshBasicMaterial }> = [];
  // Hostile inspection drones
  private droneGroups: Array<{ group: THREE.Group; coneMat: THREE.MeshBasicMaterial; eyeMat: THREE.MeshBasicMaterial }> = [];
  // Warehouse dynamic pallet slots (1 InstancedMesh for all visible pallets!)
  private rackSlots: RackSlot[] = [];
  private dynamicPalletsMesh: THREE.InstancedMesh | null = null;
  // Lightweight floating industrial dust/spark particles (pooled InstancedMesh)
  private dustMesh: THREE.InstancedMesh | null = null;
  private dustSeeds: Array<{ x: number; y: number; z: number; phase: number }> = [];

  private dummy = new THREE.Object3D();

  public build(
    assets: AssetManager,
    machines: MachineRuntimeState[],
    vehicles: VehicleRuntimeState[],
    drones: DroneRuntimeState[],
    ladders: LadderDef[]
  ): void {
    this.clear();

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
    const coneGeo = new THREE.ConeGeometry(1.8, 4.2, 12, 1, true);
    this.ownedGeometries.push(boxGeo, cylGeo, coneGeo);

    const frameMat = assets.materials.darkSteel;
    const bodyMat = assets.materials.steel;
    const hazardMat = assets.materials.hazard;
    const palletWoodMat = new THREE.MeshStandardMaterial({ color: 0x7a5c3a, roughness: 0.85, metalness: 0.08 });
    const forkYellowMat = new THREE.MeshStandardMaterial({ color: 0xd98a16, roughness: 0.45, metalness: 0.45 });
    const agvBlueMat = new THREE.MeshStandardMaterial({ color: 0x1e4f73, roughness: 0.38, metalness: 0.65 });
    this.ownedMaterials.push(palletWoodMat, forkYellowMat, agvBlueMat);

    // 1. Build Warehouse Pallet Shelving Racks (Instanced) & Dynamic Slot Registry
    this.buildWarehouseRacks(boxGeo, frameMat, hazardMat, palletWoodMat);

    // 2. Build Climbable Steel Ladders
    this.buildLadders(boxGeo, cylGeo, hazardMat, frameMat, ladders);

    // 3. Build Industrial Machines (9 functional categories with state indicator beacons)
    this.buildMachines(boxGeo, cylGeo, frameMat, bodyMat, hazardMat, machines);

    // 4. Build Autonomous Vehicles (Forklifts, AGVs, Rail Carriers)
    this.buildVehicles(boxGeo, cylGeo, forkYellowMat, agvBlueMat, frameMat, palletWoodMat, vehicles);

    // 5. Build Inspection Patrol Drones with Reactive Vision Cones
    this.buildDrones(boxGeo, coneGeo, frameMat, drones);

    // 6. Pooled Industrial Dust Motes (48 lightweight instanced specks)
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xffd9a0,
      transparent: true,
      opacity: 0.38,
    });
    this.ownedMaterials.push(dustMat);
    this.dustMesh = new THREE.InstancedMesh(boxGeo, dustMat, 48);
    this.dustMesh.frustumCulled = false;
    for (let i = 0; i < 48; i++) {
      this.dustSeeds.push({
        x: ((i * 37) % 72) - 36,
        y: 1.5 + ((i * 19) % 16),
        z: -((i * 53) % 410),
        phase: i * 0.7,
      });
    }
    this.root.add(this.dustMesh);
  }

  private buildWarehouseRacks(
    boxGeo: THREE.BoxGeometry,
    frameMat: THREE.Material,
    hazardMat: THREE.Material,
    palletMat: THREE.Material
  ): void {
    const rackFrames: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];
    const rackBeams: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number }> = [];

    const addRackBay = (cx: number, cz: number, warehouse: RackSlot['warehouse'], floors = 3) => {
      const h = floors * 2.6;
      // 4 upright rack posts
      for (const ox of [-1.8, 1.8]) {
        for (const oz of [-2.4, 2.4]) {
          rackFrames.push({ x: cx + ox, y: h * 0.5, z: cz + oz, sx: 0.18, sy: h, sz: 0.18 });
        }
      }
      // Shelf tiers + dynamic slot locations
      for (let f = 0; f < floors; f++) {
        const sy = 0.2 + f * 2.6;
        rackBeams.push({ x: cx, y: sy, z: cz, sx: 3.7, sy: 0.16, sz: 5.0 });
        this.rackSlots.push({ x: cx, y: sy + 0.85, z: cz - 1.15, warehouse });
        this.rackSlots.push({ x: cx, y: sy + 0.85, z: cz + 1.15, warehouse });
      }
    };

    // Raw Material Warehouse (Sector 01 SW: x = -34, z = -6..+4)
    addRackBay(-35, -2, 'raw', 3);
    addRackBay(-35, -10, 'raw', 3);
    // Component Warehouse (Sector 01 NW: x = -35, z = -46..-62)
    addRackBay(-35, -48, 'components', 3);
    addRackBay(-35, -58, 'components', 3);
    // Finished Goods & Automated Distribution Center (Sector 01 NE: x = +35, z = -40..-64)
    addRackBay(36, -42, 'finished', 3);
    addRackBay(36, -52, 'finished', 3);
    addRackBay(36, -62, 'finished', 3);
    // Spare Parts & Heavy Equipment Warehouse (Sector 02 East: x = +36, z = -116..-140)
    addRackBay(36, -118, 'spares', 3);
    addRackBay(36, -130, 'spares', 3);

    const frameIM = new THREE.InstancedMesh(boxGeo, frameMat, rackFrames.length);
    const beamIM = new THREE.InstancedMesh(boxGeo, hazardMat, rackBeams.length);
    frameIM.frustumCulled = false;
    beamIM.frustumCulled = false;

    for (let i = 0; i < rackFrames.length; i++) {
      const r = rackFrames[i];
      this.dummy.position.set(r.x, r.y, r.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(r.sx, r.sy, r.sz);
      this.dummy.updateMatrix();
      frameIM.setMatrixAt(i, this.dummy.matrix);
    }
    for (let i = 0; i < rackBeams.length; i++) {
      const b = rackBeams[i];
      this.dummy.position.set(b.x, b.y, b.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(b.sx, b.sy, b.sz);
      this.dummy.updateMatrix();
      beamIM.setMatrixAt(i, this.dummy.matrix);
    }
    frameIM.instanceMatrix.needsUpdate = true;
    beamIM.instanceMatrix.needsUpdate = true;
    this.root.add(frameIM, beamIM);

    // Dynamic Instanced Pallets that visibly fill/accumulate with production progress
    this.dynamicPalletsMesh = new THREE.InstancedMesh(boxGeo, palletMat, this.rackSlots.length);
    this.dynamicPalletsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dynamicPalletsMesh.frustumCulled = false;
    this.root.add(this.dynamicPalletsMesh);
  }

  private buildLadders(
    boxGeo: THREE.BoxGeometry,
    cylGeo: THREE.CylinderGeometry,
    hazardMat: THREE.Material,
    frameMat: THREE.Material,
    ladders: LadderDef[]
  ): void {
    for (const l of ladders) {
      const grp = new THREE.Group();
      grp.position.set(l.pos.x, l.pos.y, l.pos.z);
      grp.rotation.y = l.facingYaw;

      const h = l.topY - l.pos.y;
      const railL = new THREE.Mesh(boxGeo, hazardMat);
      railL.position.set(-0.32, h * 0.5, 0);
      railL.scale.set(0.08, h + 0.8, 0.08);
      const railR = new THREE.Mesh(boxGeo, hazardMat);
      railR.position.set(0.32, h * 0.5, 0);
      railR.scale.set(0.08, h + 0.8, 0.08);
      grp.add(railL, railR);

      const rungs = Math.floor(h / 0.38);
      for (let r = 1; r <= rungs; r++) {
        const rung = new THREE.Mesh(cylGeo, frameMat);
        rung.position.set(0, r * 0.38, 0);
        rung.rotation.z = Math.PI / 2;
        rung.scale.set(0.05, 0.62, 0.05);
        grp.add(rung);
      }
      this.root.add(grp);
    }
  }

  private buildMachines(
    boxGeo: THREE.BoxGeometry,
    cylGeo: THREE.CylinderGeometry,
    frameMat: THREE.Material,
    bodyMat: THREE.Material,
    hazardMat: THREE.Material,
    machines: MachineRuntimeState[]
  ): void {
    for (const m of machines) {
      const grp = new THREE.Group();
      grp.position.set(m.def.pos.x, m.def.pos.y, m.def.pos.z);
      if (m.def.rotY) grp.rotation.y = m.def.rotY;

      const beaconMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      this.ownedMaterials.push(beaconMat);

      let movingPart: THREE.Object3D = new THREE.Object3D();
      let baseY = 1.8;

      if (m.def.kind === 'press') {
        // Tall 5.2m hydraulic stamping press
        const colL = new THREE.Mesh(boxGeo, frameMat);
        colL.position.set(-1.1, 2.6, 0);
        colL.scale.set(0.5, 5.2, 1.4);
        const colR = new THREE.Mesh(boxGeo, frameMat);
        colR.position.set(1.1, 2.6, 0);
        colR.scale.set(0.5, 5.2, 1.4);
        const crown = new THREE.Mesh(boxGeo, bodyMat);
        crown.position.set(0, 5.1, 0);
        crown.scale.set(2.9, 0.85, 1.8);
        const ram = new THREE.Mesh(boxGeo, hazardMat);
        ram.position.set(0, 2.8, 0);
        ram.scale.set(1.4, 1.3, 1.1);
        grp.add(colL, colR, crown, ram);
        movingPart = ram;
        baseY = 2.8;
      } else if (m.def.kind === 'cnc' || m.def.kind === 'packager' || m.def.kind === 'sorter') {
        const housing = new THREE.Mesh(boxGeo, bodyMat);
        housing.position.set(0, 1.3, 0);
        housing.scale.set(2.6, 2.6, 2.2);
        const head = new THREE.Mesh(boxGeo, hazardMat);
        head.position.set(0, 1.7, 0);
        head.scale.set(0.8, 0.7, 0.8);
        grp.add(housing, head);
        movingPart = head;
        baseY = 1.7;
      } else if (m.def.kind === 'compressor' || m.def.kind === 'pump') {
        const tank = new THREE.Mesh(cylGeo, bodyMat);
        tank.position.set(0, 1.5, 0);
        tank.scale.set(1.8, 2.8, 1.8);
        const wheel = new THREE.Mesh(cylGeo, hazardMat);
        wheel.position.set(0, 1.5, 1.05);
        wheel.rotation.x = Math.PI / 2;
        wheel.scale.set(1.2, 0.25, 1.2);
        grp.add(tank, wheel);
        movingPart = wheel;
        baseY = 1.5;
      } else if (m.def.kind === 'fan') {
        const shroud = new THREE.Mesh(cylGeo, frameMat);
        shroud.rotation.x = Math.PI / 2;
        shroud.position.set(0, 2.2, 0);
        shroud.scale.set(3.2, 0.7, 3.2);
        const blade = new THREE.Mesh(boxGeo, hazardMat);
        blade.position.set(0, 2.2, 0);
        blade.scale.set(2.7, 0.35, 0.14);
        grp.add(shroud, blade);
        movingPart = blade;
        baseY = 2.2;
      } else {
        // Automated Inspector / Welder arch
        const archL = new THREE.Mesh(boxGeo, frameMat);
        archL.position.set(-1.5, 1.7, 0);
        archL.scale.set(0.3, 3.4, 0.5);
        const archR = new THREE.Mesh(boxGeo, frameMat);
        archR.position.set(1.5, 1.7, 0);
        archR.scale.set(0.3, 3.4, 0.5);
        const scanBar = new THREE.Mesh(boxGeo, hazardMat);
        scanBar.position.set(0, 3.1, 0);
        scanBar.scale.set(3.3, 0.4, 0.6);
        grp.add(archL, archR, scanBar);
        movingPart = scanBar;
        baseY = 3.1;
      }

      const beacon = new THREE.Mesh(cylGeo, beaconMat);
      beacon.position.set(0, 3.8, 0);
      beacon.scale.set(0.24, 0.28, 0.24);
      grp.add(beacon);

      this.root.add(grp);
      this.machineHeads.push({ mesh: movingPart, beaconMat, baseY });
    }
  }

  private buildVehicles(
    boxGeo: THREE.BoxGeometry,
    cylGeo: THREE.CylinderGeometry,
    forkYellowMat: THREE.Material,
    agvBlueMat: THREE.Material,
    frameMat: THREE.Material,
    palletMat: THREE.Material,
    vehicles: VehicleRuntimeState[]
  ): void {
    for (const v of vehicles) {
      const grp = new THREE.Group();
      grp.position.set(v.pos.x, v.pos.y, v.pos.z);

      const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
      this.ownedMaterials.push(beaconMat);

      let forkMesh: THREE.Mesh | undefined;
      let cargoMesh: THREE.Mesh | undefined;

      if (v.def.kind === 'forklift') {
        const chassis = new THREE.Mesh(boxGeo, forkYellowMat);
        chassis.position.set(0, 0.65, 0);
        chassis.scale.set(1.4, 0.9, 2.2);
        const mast = new THREE.Mesh(boxGeo, frameMat);
        mast.position.set(0, 1.45, 1.15);
        mast.scale.set(0.95, 2.2, 0.22);
        const roof = new THREE.Mesh(boxGeo, frameMat);
        roof.position.set(0, 1.85, -0.1);
        roof.scale.set(1.25, 0.14, 1.5);

        forkMesh = new THREE.Mesh(boxGeo, frameMat);
        forkMesh.position.set(0, 0.3, 1.75);
        forkMesh.scale.set(0.95, 0.12, 1.15);

        cargoMesh = new THREE.Mesh(boxGeo, palletMat);
        cargoMesh.position.set(0, 0.72, 1.78);
        cargoMesh.scale.set(1.05, 0.75, 1.05);

        const beacon = new THREE.Mesh(cylGeo, beaconMat);
        beacon.position.set(0, 2.05, -0.1);
        beacon.scale.set(0.22, 0.22, 0.22);
        grp.add(chassis, mast, roof, forkMesh, cargoMesh, beacon);
      } else if (v.def.kind === 'agv') {
        const deck = new THREE.Mesh(boxGeo, agvBlueMat);
        deck.position.set(0, 0.32, 0);
        deck.scale.set(1.5, 0.42, 2.1);
        cargoMesh = new THREE.Mesh(boxGeo, palletMat);
        cargoMesh.position.set(0, 0.85, 0);
        cargoMesh.scale.set(1.15, 0.72, 1.25);
        const beacon = new THREE.Mesh(cylGeo, beaconMat);
        beacon.position.set(0, 0.62, 0.9);
        beacon.scale.set(0.2, 0.18, 0.2);
        grp.add(deck, cargoMesh, beacon);
      } else {
        // Heavy Rail Material Carrier
        const car = new THREE.Mesh(boxGeo, frameMat);
        car.position.set(0, 0.7, 0);
        car.scale.set(2.8, 0.9, 5.2);
        cargoMesh = new THREE.Mesh(boxGeo, forkYellowMat);
        cargoMesh.position.set(0, 1.85, 0);
        cargoMesh.scale.set(2.3, 1.5, 4.2);
        const beacon = new THREE.Mesh(cylGeo, beaconMat);
        beacon.position.set(0, 2.8, 0);
        beacon.scale.set(0.32, 0.3, 0.32);
        grp.add(car, cargoMesh, beacon);
      }

      this.root.add(grp);
      this.vehicleGroups.push({ group: grp, forkMesh, cargoMesh, beaconMat });
    }
  }

  private buildDrones(
    boxGeo: THREE.BoxGeometry,
    coneGeo: THREE.ConeGeometry,
    frameMat: THREE.Material,
    drones: DroneRuntimeState[]
  ): void {
    for (const d of drones) {
      const grp = new THREE.Group();
      grp.position.set(d.pos.x, d.pos.y, d.pos.z);

      const hull = new THREE.Mesh(boxGeo, frameMat);
      hull.scale.set(1.1, 0.55, 1.3);

      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      });
      this.ownedMaterials.push(eyeMat, coneMat);

      const eye = new THREE.Mesh(boxGeo, eyeMat);
      eye.position.set(0, -0.1, 0.68);
      eye.scale.set(0.45, 0.2, 0.12);

      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(0, -2.1, 0.8);
      cone.rotation.x = 0.28;

      grp.add(hull, eye, cone);
      this.root.add(grp);
      this.droneGroups.push({ group: grp, coneMat, eyeMat });
    }
  }

  public sync(
    machines: MachineRuntimeState[],
    vehicles: VehicleRuntimeState[],
    drones: DroneRuntimeState[],
    metrics: ProductionMetrics,
    timeSec: number
  ): void {
    // 1. Machines (respecting LOD visibility/motion)
    for (let i = 0; i < machines.length; i++) {
      const m = machines[i];
      const vis = this.machineHeads[i];
      if (!vis) continue;
      vis.beaconMat.color.setHex(STATE_COLOR[m.state]);
      if (m.lod === 'FAR') continue;

      if (m.def.kind === 'press') {
        vis.mesh.position.y = vis.baseY + Math.sin(m.cyclePhase) * 0.9;
      } else if (m.def.kind === 'fan' || m.def.kind === 'compressor' || m.def.kind === 'pump') {
        vis.mesh.rotation.z = m.cyclePhase * 2.4;
      } else if (m.def.kind === 'cnc' || m.def.kind === 'packager' || m.def.kind === 'sorter') {
        vis.mesh.position.x = Math.sin(m.cyclePhase) * 0.65;
      } else {
        vis.mesh.position.y = vis.baseY + Math.sin(m.cyclePhase * 1.6) * 0.25;
      }
    }

    // 2. Vehicles
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const vg = this.vehicleGroups[i];
      if (!vg) continue;
      vg.group.position.set(v.pos.x, v.pos.y, v.pos.z);
      vg.group.rotation.y = v.rotY;
      if (vg.forkMesh) vg.forkMesh.position.y = v.forkLiftHeight;
      if (vg.cargoMesh) {
        vg.cargoMesh.visible = v.carryingLoad;
        if (vg.forkMesh) vg.cargoMesh.position.y = v.forkLiftHeight + 0.42;
      }
      vg.beaconMat.color.setHex(
        v.blockedByPlayer ? 0xef4444 : Math.sin(timeSec * 8 + i) > 0 ? 0xf59e0b : 0x78350f
      );
    }

    // 3. Inspection Drones
    for (let i = 0; i < drones.length; i++) {
      const d = drones[i];
      const dg = this.droneGroups[i];
      if (!dg) continue;
      dg.group.position.set(d.pos.x, d.pos.y + Math.sin(timeSec * 3.0 + i) * 0.14, d.pos.z);
      dg.group.rotation.y = d.rotY;

      const colorHex =
        d.alertState === 'ALERT'
          ? 0xef4444
          : d.alertState === 'TRACKING'
            ? 0xf97316
            : d.alertState === 'SUSPICIOUS'
              ? 0xfbbf24
              : 0x38bdf8;
      dg.eyeMat.color.setHex(colorHex);
      dg.coneMat.color.setHex(colorHex);
      dg.coneMat.opacity = d.alertState === 'PATROL' ? 0.14 : 0.28;
    }

    // 4. Accumulating Warehouse Pallets in Storage Racks
    if (this.dynamicPalletsMesh) {
      let rawCount = 0;
      let compCount = 0;
      let finCount = 0;
      let spareCount = 0;

      for (let i = 0; i < this.rackSlots.length; i++) {
        const s = this.rackSlots[i];
        let filled = false;
        if (s.warehouse === 'raw') filled = rawCount++ < metrics.warehouseRaw;
        else if (s.warehouse === 'components') filled = compCount++ < metrics.warehouseComponents;
        else if (s.warehouse === 'finished') filled = finCount++ < metrics.warehouseFinished;
        else if (s.warehouse === 'spares') filled = spareCount++ < metrics.warehouseSpares;

        if (filled) {
          this.dummy.position.set(s.x, s.y, s.z);
          this.dummy.rotation.set(0, 0, 0);
          this.dummy.scale.set(1.5, 1.35, 1.8);
        } else {
          this.dummy.position.set(0, -50, 0);
          this.dummy.scale.set(0, 0, 0);
        }
        this.dummy.updateMatrix();
        this.dynamicPalletsMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.dynamicPalletsMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. Industrial Dust Motes
    if (this.dustMesh) {
      for (let i = 0; i < this.dustSeeds.length; i++) {
        const ds = this.dustSeeds[i];
        this.dummy.position.set(
          ds.x + Math.sin(timeSec * 0.4 + ds.phase) * 0.8,
          ds.y + Math.cos(timeSec * 0.3 + ds.phase) * 0.45,
          ds.z
        );
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(0.08, 0.08, 0.08);
        this.dummy.updateMatrix();
        this.dustMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.dustMesh.instanceMatrix.needsUpdate = true;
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
    this.machineHeads = [];
    this.vehicleGroups = [];
    this.droneGroups = [];
    this.rackSlots = [];
    this.dynamicPalletsMesh = null;
    this.dustMesh = null;
    this.dustSeeds = [];
  }
}
