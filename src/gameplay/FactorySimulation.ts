import {
  AutomationAlertState,
  FactoryMemoryState,
  InspectionDroneDef,
  MachineDef,
  MachineOperatingState,
  Vec3,
  VehicleRouteDef,
} from '../types/factory';

export type SimLodTier = 'NEAR' | 'MEDIUM' | 'FAR';

export interface MachineRuntimeState {
  def: MachineDef;
  state: MachineOperatingState;
  cyclePhase: number;
  stateTimer: number;
  lod: SimLodTier;
  justImpacted: boolean;
}

export interface VehicleRuntimeState {
  def: VehicleRouteDef;
  pos: Vec3;
  rotY: number;
  speed: number;
  waypointIndex: number;
  waitTimer: number;
  blockedByPlayer: boolean;
  carryingLoad: boolean;
  forkLiftHeight: number;
  lod: SimLodTier;
  justHonked: boolean;
}

export interface DroneRuntimeState {
  def: InspectionDroneDef;
  pos: Vec3;
  rotY: number;
  waypointIndex: number;
  alertState: AutomationAlertState;
  suspicion: number; // 0..1
  lod: SimLodTier;
  justAlerted: boolean;
}

export interface ProductionMetrics {
  rawStock: number;
  processedCasings: number;
  assembledUnits: number;
  inspectedUnits: number;
  anomalyCount: number;
  packagedPallets: number;
  warehouseRaw: number;
  warehouseComponents: number;
  warehouseFinished: number;
  warehouseSpares: number;
  distributionQueued: number;
  throughputMultiplier: number;
}

export interface SimulationStepEvents {
  pressImpactDist: number | null;
  vehicleHornDist: number | null;
  droneAlerted: boolean;
  droneTrackingDist: number | null;
}

export class FactorySimulation {
  public machines: MachineRuntimeState[] = [];
  public vehicles: VehicleRuntimeState[] = [];
  public drones: DroneRuntimeState[] = [];

  public metrics: ProductionMetrics = {
    rawStock: 42,
    processedCasings: 16,
    assembledUnits: 9,
    inspectedUnits: 124,
    anomalyCount: 14,
    packagedPallets: 6,
    warehouseRaw: 18,
    warehouseComponents: 12,
    warehouseFinished: 6,
    warehouseSpares: 9,
    distributionQueued: 4,
    throughputMultiplier: 0.4,
  };

  private stageTimer = 0;
  private tickCounter = 0;

  public init(
    machines: MachineDef[],
    vehicles: VehicleRouteDef[],
    drones: InspectionDroneDef[]
  ): void {
    this.machines = machines.map((def, idx) => ({
      def,
      state: 'OPERATING',
      cyclePhase: (idx * 0.7) % (Math.PI * 2),
      stateTimer: 0,
      lod: 'FAR',
      justImpacted: false,
    }));

    this.vehicles = vehicles.map((def, idx) => {
      const start = def.waypoints[0] ?? { x: 0, y: 0, z: 0 };
      const next = def.waypoints[1] ?? start;
      return {
        def,
        pos: { ...start },
        rotY: Math.atan2(next.x - start.x, next.z - start.z),
        speed: 0,
        waypointIndex: 1 % Math.max(1, def.waypoints.length),
        waitTimer: (idx % 3) * 0.6,
        blockedByPlayer: false,
        carryingLoad: idx % 2 === 0,
        forkLiftHeight: idx % 2 === 0 ? 0.45 : 0.12,
        lod: 'FAR',
        justHonked: false,
      };
    });

    this.drones = drones.map((def) => {
      const start = def.waypoints[0] ?? { x: 0, y: 2.5, z: 0 };
      return {
        def,
        pos: { ...start },
        rotY: 0,
        waypointIndex: 1 % Math.max(1, def.waypoints.length),
        alertState: 'PATROL',
        suspicion: 0,
        lod: 'FAR',
        justAlerted: false,
      };
    });
  }

  private getLodTier(pos: Vec3, playerPos: Vec3): { tier: SimLodTier; dist: number } {
    const dist = Math.hypot(pos.x - playerPos.x, pos.y - playerPos.y, pos.z - playerPos.z);
    if (dist <= 48) return { tier: 'NEAR', dist };
    if (dist <= 130) return { tier: 'MEDIUM', dist };
    return { tier: 'FAR', dist };
  }

  public step(
    dt: number,
    playerPos: Vec3,
    memory: FactoryMemoryState
  ): SimulationStepEvents {
    this.tickCounter++;
    const events: SimulationStepEvents = {
      pressImpactDist: null,
      vehicleHornDist: null,
      droneAlerted: false,
      droneTrackingDist: null,
    };

    const powerOnline = Boolean(memory.flags.powerGridRestored);
    const shuntFixed = Boolean(memory.flags.shuntCleared);
    const loopStopped = Boolean(memory.flags.loopBroken);

    this.metrics.throughputMultiplier = loopStopped ? 0.0 : powerOnline ? 1.0 : 0.45;

    // 1. Aggregated continuous 10-stage production pipeline (runs independent of player location!)
    if (!loopStopped) {
      this.stageTimer += dt * this.metrics.throughputMultiplier;
      if (this.stageTimer >= 2.2) {
        this.stageTimer = 0;
        // Stage 1 -> 2: Receiving -> Raw Warehouse -> Processing
        if (this.metrics.rawStock < 60) {
          this.metrics.rawStock += 2;
          this.metrics.warehouseRaw = Math.min(24, this.metrics.warehouseRaw + 1);
        }
        if (this.metrics.rawStock > 4) {
          this.metrics.rawStock -= 1;
          this.metrics.processedCasings += 1;
          this.metrics.warehouseComponents = Math.min(24, this.metrics.warehouseComponents + 1);
        }
        // Stage 3 -> 5: Assembly -> Inspection
        if (this.metrics.processedCasings >= 2) {
          this.metrics.processedCasings -= 1;
          this.metrics.assembledUnits += 1;
        }
        if (this.metrics.assembledUnits >= 2) {
          this.metrics.assembledUnits -= 1;
          this.metrics.inspectedUnits += 1;
          if (this.metrics.inspectedUnits % 3 === 0) {
            this.metrics.anomalyCount += 1;
          }
        }
        // Stage 6 -> 10: Packaging -> Finished Warehouse -> Distribution Queue
        if (this.metrics.inspectedUnits % 4 === 0) {
          this.metrics.packagedPallets += 1;
          this.metrics.warehouseFinished = Math.min(24, this.metrics.warehouseFinished + 1);
          this.metrics.distributionQueued = Math.min(18, this.metrics.distributionQueued + 1);
        }
      }
    }

    // 2. Machines with 3 LOD Tiers & Operating States
    for (let i = 0; i < this.machines.length; i++) {
      const m = this.machines[i];
      const { tier, dist } = this.getLodTier(m.def.pos, playerPos);
      m.lod = tier;
      m.justImpacted = false;

      if (loopStopped) {
        m.state = 'SHUTDOWN';
        continue;
      }

      if (m.def.malfunctionUntilFlag && !memory.flags[m.def.malfunctionUntilFlag]) {
        m.state = 'MALFUNCTION';
        continue;
      }
      if (m.def.requireFlag && !memory.flags[m.def.requireFlag]) {
        m.state = 'PAUSED';
        continue;
      }

      // Cycle smoothly between OPERATING / PROCESSING / MAINTENANCE
      m.stateTimer += dt;
      if (m.state === 'PAUSED' || m.state === 'MALFUNCTION' || m.state === 'SHUTDOWN') {
        m.state = 'STARTING';
        m.stateTimer = 0;
      } else if (m.state === 'STARTING' && m.stateTimer > 1.2) {
        m.state = 'OPERATING';
        m.stateTimer = 0;
      } else if (m.state === 'OPERATING' && m.stateTimer > 5.0) {
        m.state = 'PROCESSING';
        m.stateTimer = 0;
      } else if (m.state === 'PROCESSING' && m.stateTimer > 4.0) {
        m.state = (i % 7 === 0 && !powerOnline) ? 'MAINTENANCE' : 'OPERATING';
        m.stateTimer = 0;
      } else if (m.state === 'MAINTENANCE' && m.stateTimer > 2.5) {
        m.state = 'OPERATING';
        m.stateTimer = 0;
      }

      // Skip detailed per-frame animation phase for FAR machines, update every 3rd tick for MEDIUM
      if (tier === 'FAR') continue;
      if (tier === 'MEDIUM' && this.tickCounter % 3 !== i % 3) continue;

      const stepDt = tier === 'MEDIUM' ? dt * 3 : dt;
      const rate = m.state === 'PROCESSING' ? 3.2 : m.state === 'OPERATING' ? 2.1 : 0.4;
      const prevSin = Math.sin(m.cyclePhase);
      m.cyclePhase += stepDt * rate * (powerOnline ? 1.2 : 0.85);
      const curSin = Math.sin(m.cyclePhase);

      if (tier === 'NEAR' && m.def.kind === 'press' && prevSin > -0.85 && curSin <= -0.85) {
        m.justImpacted = true;
        if (events.pressImpactDist === null || dist < events.pressImpactDist) {
          events.pressImpactDist = dist;
        }
      }
    }

    // 3. Autonomous Industrial Vehicles (Forklifts, AGVs, Rail Carriers)
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      const { tier, dist } = this.getLodTier(v.pos, playerPos);
      v.lod = tier;
      v.justHonked = false;

      if (loopStopped || (v.def.requireFlag && !memory.flags[v.def.requireFlag])) {
        v.speed = Math.max(0, v.speed - dt * 4);
        continue;
      }
      if (v.def.waypoints.length < 2) continue;

      // Obstacle detection (player blocking vehicle lane)
      const dxP = playerPos.x - v.pos.x;
      const dzP = playerPos.z - v.pos.z;
      const dyP = Math.abs(playerPos.y - v.pos.y);
      const playerDist = Math.hypot(dxP, dzP);
      const fwdX = Math.sin(v.rotY);
      const fwdZ = Math.cos(v.rotY);
      const aheadDot = playerDist > 0.01 ? (dxP * fwdX + dzP * fwdZ) / playerDist : 1;

      const wasBlocked = v.blockedByPlayer;
      v.blockedByPlayer = tier === 'NEAR' && dyP < 2.2 && playerDist < 3.6 && aheadDot > 0.35;
      if (!wasBlocked && v.blockedByPlayer && dist < 24) {
        v.justHonked = true;
        events.vehicleHornDist = dist;
      }

      if (v.blockedByPlayer) {
        v.speed = Math.max(0, v.speed - dt * 8.0);
      } else if (v.waitTimer > 0) {
        v.waitTimer = Math.max(0, v.waitTimer - dt);
        v.speed = Math.max(0, v.speed - dt * 6.0);
        // Forklifts raise/lower pallet at loading/storage stops
        if (v.def.kind === 'forklift') {
          const targetH = v.carryingLoad ? 0.55 : 0.14;
          v.forkLiftHeight += (targetH - v.forkLiftHeight) * Math.min(1, dt * 4);
        }
      } else {
        const target = v.def.waypoints[v.waypointIndex];
        const tx = target.x - v.pos.x;
        const tz = target.z - v.pos.z;
        const rem = Math.hypot(tx, tz);

        if (rem < 0.45) {
          v.waypointIndex = (v.waypointIndex + 1) % v.def.waypoints.length;
          if (v.waypointIndex === 0 || v.waypointIndex === Math.floor(v.def.waypoints.length / 2)) {
            v.waitTimer = v.def.kind === 'forklift' ? 1.4 : 0.7;
            v.carryingLoad = !v.carryingLoad;
          }
        } else {
          const targetYaw = Math.atan2(tx, tz);
          let diff = targetYaw - v.rotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turnRate = v.def.kind === 'rail_carrier' ? 8.0 : 3.2;
          v.rotY += diff * Math.min(1, turnRate * dt);

          const desiredSpeed = rem < 2.2 ? v.def.speed * 0.45 : v.def.speed;
          v.speed += (desiredSpeed - v.speed) * Math.min(1, 3.5 * dt);
        }
      }

      if (v.speed > 0.01) {
        v.pos.x += Math.sin(v.rotY) * v.speed * dt;
        v.pos.z += Math.cos(v.rotY) * v.speed * dt;
      }
    }

    // 4. Hostile / Uncanny Automation: Inspection Patrol Drones
    for (let i = 0; i < this.drones.length; i++) {
      const d = this.drones[i];
      const { tier, dist } = this.getLodTier(d.pos, playerPos);
      d.lod = tier;
      d.justAlerted = false;

      if (loopStopped) {
        d.alertState = 'PATROL';
        d.suspicion = 0;
        continue;
      }

      const horizontalDist = Math.hypot(playerPos.x - d.pos.x, playerPos.z - d.pos.z);
      const verticalDelta = Math.abs(playerPos.y - (d.pos.y - 2.4));
      const detectsPlayer =
        tier === 'NEAR' &&
        horizontalDist <= d.def.detectionRadius &&
        verticalDelta < 3.4;

      if (detectsPlayer) {
        d.suspicion = Math.min(1, d.suspicion + dt * 0.55);
      } else {
        d.suspicion = Math.max(0, d.suspicion - dt * 0.25);
      }

      const prevAlert = d.alertState;
      if (d.suspicion >= 0.85) d.alertState = 'ALERT';
      else if (d.suspicion >= 0.45) d.alertState = 'TRACKING';
      else if (d.suspicion > 0.12) d.alertState = 'SUSPICIOUS';
      else d.alertState = 'PATROL';

      if (prevAlert !== 'ALERT' && d.alertState === 'ALERT') {
        d.justAlerted = true;
        events.droneAlerted = true;
      }
      if (d.alertState === 'TRACKING' || d.alertState === 'ALERT') {
        if (events.droneTrackingDist === null || dist < events.droneTrackingDist) {
          events.droneTrackingDist = dist;
        }
      }

      // Move along patrol route or turn toward player when tracking
      if (d.alertState === 'TRACKING' || d.alertState === 'ALERT') {
        const targetYaw = Math.atan2(playerPos.x - d.pos.x, playerPos.z - d.pos.z);
        let diff = targetYaw - d.rotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        d.rotY += diff * Math.min(1, 5.0 * dt);
        // Hover closer slowly if tracking
        if (horizontalDist > 4.0) {
          d.pos.x += Math.sin(d.rotY) * (d.def.speed * 0.7) * dt;
          d.pos.z += Math.cos(d.rotY) * (d.def.speed * 0.7) * dt;
        }
      } else if (d.def.waypoints.length >= 2) {
        const wp = d.def.waypoints[d.waypointIndex];
        const tx = wp.x - d.pos.x;
        const tz = wp.z - d.pos.z;
        const rem = Math.hypot(tx, tz);
        if (rem < 0.5) {
          d.waypointIndex = (d.waypointIndex + 1) % d.def.waypoints.length;
        } else {
          const targetYaw = Math.atan2(tx, tz);
          let diff = targetYaw - d.rotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          d.rotY += diff * Math.min(1, 3.0 * dt);
          d.pos.x += Math.sin(d.rotY) * d.def.speed * dt;
          d.pos.z += Math.cos(d.rotY) * d.def.speed * dt;
        }
      }
    }

    // Keep shuntFixed referenced logically for telemetry display
    if (!shuntFixed && this.metrics.anomalyCount < 14) {
      this.metrics.anomalyCount = 14;
    }

    return events;
  }

  public getTelemetrySummary(): string {
    const m = this.metrics;
    const operating = this.machines.filter((x) => x.state === 'OPERATING' || x.state === 'PROCESSING').length;
    const mal = this.machines.filter((x) => x.state === 'MALFUNCTION').length;
    return [
      `PLANT THROUGHPUT: ${Math.round(m.throughputMultiplier * 100)}%   |   ACTIVE MACHINES: ${operating}/${this.machines.length} (MALFUNCTION: ${mal})`,
      `RAW STOCK: ${m.rawStock}   →   CASINGS: ${m.processedCasings}   →   ASSEMBLED: ${m.assembledUnits}   →   INSPECTED: ${m.inspectedUnits}`,
      `WAREHOUSES — RAW: ${m.warehouseRaw} | PARTS: ${m.warehouseComponents} | FINISHED PALLETS: ${m.warehouseFinished} | SPARES: ${m.warehouseSpares}`,
      `INSPECTION ANOMALIES: ${m.anomalyCount} (BIOMETRIC SIGNATURE OVERFLOW — UNAUTHORIZED ROUTE: RESEARCH SUB-LEVEL 09)`,
    ].join('\n');
  }
}
