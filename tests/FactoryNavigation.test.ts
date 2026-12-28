import { describe, expect, it } from 'vitest';
import { FirstPersonController } from '../src/engine/FirstPersonController';
import { PhysicsWorld } from '../src/engine/PhysicsWorld';
import { SECTOR_INFO, WORLD_BOXES, WORLD_DOORS, WORLD_PLATFORMS } from '../src/gameplay/factoryWorldData';

const DT = 1 / 60;

function walkTo(
  player: FirstPersonController,
  physics: PhysicsWorld,
  tx: number,
  tz: number,
  crouch = false,
  maxSeconds = 20
): boolean {
  const ticks = Math.round(maxSeconds * 60);
  for (let i = 0; i < ticks; i++) {
    const dx = tx - player.pos.x;
    const dz = tz - player.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.5) return true;
    player.step(
      {
        moveX: dx / dist,
        moveY: -dz / dist,
        yaw: 0,
        sprint: true,
        crouch,
        jumpPressed: false,
      },
      physics,
      DT
    );
  }
  return false;
}

describe('Monumental 450m 5-Sector Mega-Factory Navigation Verification', () => {
  it('walks smoothly from 6m Production Overlook, through crouch vent, across 26m skybridge, up turbine lift, and down 12m Core shaft', () => {
    const physics = new PhysicsWorld();

    for (const b of WORLD_BOXES) {
      if (b.solid === false) continue;
      if (b.id === 's1_jam_crate' || b.id === 's1_obs_shutter') continue;
      physics.addBox(b.id, b.pos, b.size, 'static', true);
    }

    const doorColliders = WORLD_DOORS.map((d) => physics.addBox(`door_${d.id}`, d.pos, d.size, 'door', true));
    const liftDef = WORLD_PLATFORMS[0];
    const liftCol = physics.addBox(`plat_${liftDef.id}`, liftDef.start, liftDef.size, 'platform', true);

    const player = new FirstPersonController();
    player.reset(SECTOR_INFO.sector1.spawnCheckpoint);
    expect(player.pos.y).toBeCloseTo(6.0, 1);

    // 1. Descend 6m Overlook stairs to Production floor y=0
    expect(walkTo(player, physics, -8.0, 11.0)).toBe(true);
    expect(walkTo(player, physics, -8.0, -5.5)).toBe(true);
    expect(player.pos.y).toBeCloseTo(0, 1);

    // 2. Cross open Intake Plaza and crawl through Supervisor Booth crouch vent (x=24.5, z=-12)
    expect(walkTo(player, physics, 24.5, -6.0, false)).toBe(true);
    expect(walkTo(player, physics, 24.5, -10.0, false)).toBe(true);
    expect(walkTo(player, physics, 24.5, -15.5, true)).toBe(true);
    expect(walkTo(player, physics, 26.5, -22.5, false)).toBe(true);

    // Open all progression doors for full-complex navigation check
    doorColliders.forEach((c) => (c.enabled = false));

    // 3. Exit Supervisor Cabin, walk via Central Cross-Aisle (z=-32) to center aisle, and cross 26m Skybridge into Sector 02
    expect(walkTo(player, physics, 18.0, -20.0)).toBe(true);
    expect(walkTo(player, physics, 18.0, -32.0)).toBe(true);
    expect(walkTo(player, physics, 0, -32.0)).toBe(true);
    expect(walkTo(player, physics, 0, -76.0)).toBe(true);
    expect(walkTo(player, physics, 0, -106.0)).toBe(true); // Crossed Skybridge 01->02!

    // 4. Ride Sector 02 Turbine Maintenance Lift from y=0 up to Substation Skywalk y=5.4
    expect(walkTo(player, physics, 20.0, -136.8)).toBe(true);
    for (let i = 0; i < 150; i++) {
      const t = Math.min(1, (i + 1) / 140);
      const ly = liftDef.start.y + (liftDef.end.y - liftDef.start.y) * t;
      physics.updateBoxCenter(liftCol, { x: liftDef.start.x, y: ly, z: liftDef.start.z }, liftDef.size);
      player.step({ moveX: 0, moveY: 0, yaw: 0, sprint: false, crouch: false, jumpPressed: false }, physics, DT);
    }
    expect(player.pos.y).toBeCloseTo(5.35, 1);

    // Cross Substation Skywalk to 120 MW panel and descend north stairs to Sector 03
    expect(walkTo(player, physics, 20.0, -142.0)).toBe(true);
    expect(walkTo(player, physics, 0, -166.0)).toBe(true);
    expect(walkTo(player, physics, -8.0, -175.0)).toBe(true);
    expect(walkTo(player, physics, -8.0, -192.0)).toBe(true);
    expect(player.pos.y).toBeCloseTo(0, 1);

    // 5. Traverse Research Atrium -> Control Citadel -> Core Rim -> down 12m Core Descent Ramp
    expect(walkTo(player, physics, 0, -204.0)).toBe(true);
    expect(walkTo(player, physics, 0, -284.0)).toBe(true);
    expect(walkTo(player, physics, 0, -360.0)).toBe(true);
    expect(walkTo(player, physics, 0, -398.5)).toBe(true);
    expect(player.pos.y).toBeCloseTo(-12.0, 1);

    // Reach Core Override Lever at (0, -12, -409.5)
    expect(walkTo(player, physics, 0, -409.5)).toBe(true);
  });
});
