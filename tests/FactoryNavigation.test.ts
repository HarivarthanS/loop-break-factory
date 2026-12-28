import { describe, expect, it } from 'vitest';
import { FirstPersonController } from '../src/engine/FirstPersonController';
import { PhysicsWorld } from '../src/engine/PhysicsWorld';
import { createInitialFactoryState } from '../src/gameplay/FactoryPuzzleLogic';
import { SECTOR_INFO, WORLD_BOXES, WORLD_DOORS, WORLD_PLATFORMS } from '../src/gameplay/factoryWorldData';

const DT = 1 / 60;

function walkTo(
  player: FirstPersonController,
  physics: PhysicsWorld,
  tx: number,
  tz: number,
  crouch = false,
  maxSeconds = 12
): boolean {
  const ticks = Math.round(maxSeconds * 60);
  for (let i = 0; i < ticks; i++) {
    const dx = tx - player.pos.x;
    const dz = tz - player.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.45) return true;
    // yaw=0 -> wishX=moveX, wishZ=-moveY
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

describe('Interconnected 5-Sector Factory Navigation & Geometry Verification', () => {
  it('allows walking from Sector 01 Mezzanine down stairs, through crouch vent, and through all unlocked sectors to Core', () => {
    const physics = new PhysicsWorld();
    const state = createInitialFactoryState();

    // Load world static colliders (ignoring hideWhenFlag boxes unlocked along progression)
    for (const b of WORLD_BOXES) {
      if (b.solid === false) continue;
      if (b.id === 's1_jam_crate' || b.id === 's1_obs_shutter') continue;
      physics.addBox(b.id, b.pos, b.size, 'static', true);
    }

    // Add lift in Sector 02 at bottom & verify Sector 01 -> 05 routes
    const doorColliders = WORLD_DOORS.map((d) => ({
      def: d,
      col: physics.addBox(`door_${d.id}`, d.pos, d.size, 'door', true),
    }));
    const liftDef = WORLD_PLATFORMS[0];
    const liftCol = physics.addBox(`plat_${liftDef.id}`, liftDef.start, liftDef.size, 'platform', true);

    const player = new FirstPersonController();
    player.reset(SECTOR_INFO.sector1.spawnCheckpoint);

    // 1. Walk down Sector 01 Mezzanine stairs to factory floor y=0
    expect(walkTo(player, physics, -4.2, 6.5)).toBe(true);
    expect(walkTo(player, physics, -4.2, 0.5)).toBe(true);
    expect(player.pos.y).toBeCloseTo(0, 1);

    // 2. Test alternative Crouch Vent into Supervisor Booth (z = -4.0 at x = 12.3)
    expect(walkTo(player, physics, 12.3, -2.5, false)).toBe(true);
    expect(walkTo(player, physics, 12.3, -6.5, true)).toBe(true); // crouch through vent!
    expect(walkTo(player, physics, 13.0, -11.5, false)).toBe(true); // keycard spot!

    // 3. Exit booth (open booth door) and pass Sector 01 North Bulkhead
    doorColliders.forEach((dc) => {
      dc.col.enabled = false;
    });
    expect(walkTo(player, physics, 6.0, -9.4)).toBe(true);
    expect(walkTo(player, physics, 0, -24.5)).toBe(true);
    expect(walkTo(player, physics, 0, -30.5)).toBe(true); // Now in Sector 02!

    // 4. Ride Sector 02 Maintenance Lift up to Upper Catwalk y=3.2
    expect(walkTo(player, physics, 11.5, -41.6)).toBe(true);
    for (let i = 0; i < 110; i++) {
      const t = Math.min(1, (i + 1) / 100);
      const ly = liftDef.start.y + (liftDef.end.y - liftDef.start.y) * t;
      physics.updateBoxCenter(liftCol, { x: liftDef.start.x, y: ly, z: liftDef.start.z }, liftDef.size);
      player.step({ moveX: 0, moveY: 0, yaw: 0, sprint: false, crouch: false, jumpPressed: false }, physics, DT);
    }
    expect(player.pos.y).toBeCloseTo(3.2, 1);

    // Walk across Upper Catwalk to Load Balancer (0, 3.2, -56.5) & down North Stairs to Sector 03
    expect(walkTo(player, physics, 0, -56.5)).toBe(true);
    expect(walkTo(player, physics, -4.5, -59.0)).toBe(true);
    expect(walkTo(player, physics, -4.5, -66.5)).toBe(true);
    expect(player.pos.y).toBeCloseTo(0, 1);

    // 5. Walk through Sector 03 Research (around intake desk) -> Sector 04 Control -> down Core Descent Ramp into Sector 05 (-4.0)
    expect(walkTo(player, physics, 0, -72.0)).toBe(true);
    expect(walkTo(player, physics, 3.2, -76.0)).toBe(true);
    expect(walkTo(player, physics, 0, -80.0)).toBe(true);
    expect(walkTo(player, physics, 0, -114.0)).toBe(true);
    expect(walkTo(player, physics, 0, -155.0)).toBe(true);
    expect(walkTo(player, physics, 0, -169.5)).toBe(true);
    expect(player.pos.y).toBeCloseTo(-4.0, 1);

    // Reach Core Lever at (0, -4.0, -177.8)
    expect(walkTo(player, physics, 0, -177.8)).toBe(true);
    expect(state).toBeDefined();
  });
});
