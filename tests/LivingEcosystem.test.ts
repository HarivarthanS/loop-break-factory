import { describe, expect, it } from 'vitest';
import { FirstPersonController } from '../src/engine/FirstPersonController';
import { PhysicsWorld } from '../src/engine/PhysicsWorld';
import { createInitialFactoryState } from '../src/gameplay/FactoryPuzzleLogic';
import { FactorySimulation } from '../src/gameplay/FactorySimulation';
import {
  WORLD_BOXES,
  WORLD_DRONES,
  WORLD_LADDERS,
  WORLD_MACHINES,
  WORLD_VEHICLES,
} from '../src/gameplay/factoryWorldData';

describe('Living Factory Ecosystem Simulation & Vertical Ladders', () => {
  it('runs 10-stage production pipeline continuously and scales across 3 LOD tiers', () => {
    const sim = new FactorySimulation();
    sim.init(WORLD_MACHINES, WORLD_VEHICLES, WORLD_DRONES);
    const mem = createInitialFactoryState();

    const startInspected = sim.metrics.inspectedUnits;
    const startPallets = sim.metrics.packagedPallets;

    // Player is far away in Sector 04; Sector 01 machines drop to FAR LOD yet production still runs!
    const farPlayer = { x: 0, y: 0, z: -310 };
    for (let i = 0; i < 1500; i++) {
      sim.step(1 / 60, farPlayer, mem);
    }

    const pressA = sim.machines.find((m) => m.def.id === 'M_PRESS_A')!;
    expect(pressA.lod).toBe('FAR');
    expect(pressA.state).toBe('MALFUNCTION');
    expect(sim.metrics.inspectedUnits).toBeGreaterThan(startInspected);
    expect(sim.metrics.packagedPallets).toBeGreaterThan(startPallets);

    // Clearing shunt fixes Line A press; restoring 120 MW Grid increases throughput to 100%
    mem.flags.shuntCleared = true;
    mem.flags.powerGridRestored = true;
    sim.step(1 / 60, { x: -10, y: 0, z: -20 }, mem);
    expect(pressA.lod).toBe('NEAR');
    expect(pressA.state).not.toBe('MALFUNCTION');
    expect(sim.metrics.throughputMultiplier).toBe(1.0);
  });

  it('autonomous vehicles brake when blocked by player and inspection drones track nearby intruders', () => {
    const sim = new FactorySimulation();
    sim.init(WORLD_MACHINES, WORLD_VEHICLES, WORLD_DRONES);
    const mem = createInitialFactoryState();

    const fork = sim.vehicles[0];
    // Step briefly so forklift accelerates along its aisle
    for (let i = 0; i < 60; i++) {
      sim.step(1 / 60, { x: 0, y: 6, z: 18 }, mem);
    }
    expect(fork.speed).toBeGreaterThan(0.5);

    // Place player directly in front of forklift path -> brakes smoothly & honks
    const aheadX = fork.pos.x + Math.sin(fork.rotY) * 2.0;
    const aheadZ = fork.pos.z + Math.cos(fork.rotY) * 2.0;
    const ev = sim.step(1 / 60, { x: aheadX, y: 0, z: aheadZ }, mem);
    expect(fork.blockedByPlayer).toBe(true);
    expect(ev.vehicleHornDist).not.toBeNull();

    // Place player inside Drone 0 detection radius -> escalates to ALERT
    const drone = sim.drones[0];
    let alerted = false;
    for (let i = 0; i < 140; i++) {
      const res = sim.step(1 / 60, { x: drone.pos.x, y: 0, z: drone.pos.z }, mem);
      if (res.droneAlerted) alerted = true;
    }
    expect(alerted).toBe(true);
    expect(drone.alertState).toBe('ALERT');
  });

  it('climbs vertical steel ladder from Sector 01 floor (y=0) onto West Maintenance Catwalk (y=6.0m)', () => {
    const physics = new PhysicsWorld();
    for (const b of WORLD_BOXES) {
      if (b.solid === false) continue;
      physics.addBox(b.id, b.pos, b.size, 'static', true);
    }
    for (const l of WORLD_LADDERS) {
      physics.addLadder(l);
    }

    const player = new FirstPersonController();
    const lad = WORLD_LADDERS[0]; // LAD_S1_WEST at (-24.5, 0, -10) -> topY 6.0
    player.reset({ x: lad.pos.x, y: 0, z: lad.pos.z });

    for (let i = 0; i < 140; i++) {
      player.step(
        { moveX: 0, moveY: 1, yaw: 0, sprint: false, crouch: false, jumpPressed: false },
        physics,
        1 / 60
      );
    }
    expect(player.pos.y).toBeCloseTo(6.0, 1);
  });
});
