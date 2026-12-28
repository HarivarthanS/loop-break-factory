import {
  BlockMaterialKind,
  InspectionDroneDef,
  InteractableDef,
  LadderDef,
  LightDef,
  MachineDef,
  SectorId,
  Vec3,
  VehicleRouteDef,
  WorldBoxDef,
  WorldDoorDef,
  WorldPlatformDef,
} from '../types/factory';

export const SECTOR_INFO: Record<
  SectorId,
  { code: string; name: string; objectiveDefault: string; spawnCheckpoint: Vec3 }
> = {
  sector1: {
    code: 'SECTOR 01',
    name: 'PRODUCTION COMPLEX',
    objectiveDefault: 'Descend from the Overlook, explore the Assembly Hall, and unseal the North Freight Gate.',
    spawnCheckpoint: { x: 0, y: 6.0, z: 18.0 },
  },
  sector2: {
    code: 'SECTOR 02',
    name: 'POWER & SUBSTATION HALL',
    objectiveDefault: 'Ride the Turbine Lift to the Substation Skywalk and balance the 120 MW Grid.',
    spawnCheckpoint: { x: 0, y: 0, z: -106.0 },
  },
  sector3: {
    code: 'SECTOR 03',
    name: 'RESEARCH ATRIUM',
    objectiveDefault: 'Investigate Project ITERATION and calibrate all 4 Resonance Pedestals.',
    spawnCheckpoint: { x: 0, y: 0, z: -202.0 },
  },
  sector4: {
    code: 'SECTOR 04',
    name: 'CONTROL CITADEL',
    objectiveDefault: 'Synchronize all 3 Department Nodes and authorize the Director Override.',
    spawnCheckpoint: { x: 0, y: 0, z: -284.0 },
  },
  sector5: {
    code: 'FINAL SECTOR',
    name: 'CORE SHAFT // THE TRUTH',
    objectiveDefault: 'Descend into the 40m Core Shaft, align all 3 Phase Pylons, and break the loop.',
    spawnCheckpoint: { x: 0, y: 0, z: -360.0 },
  },
};

function makePartitionWithDoor(
  id: string,
  sector: SectorId,
  z: number,
  totalWidth: number,
  wallH: number,
  doorW: number,
  doorH: number,
  mat: BlockMaterialKind,
  floorY = 0
): WorldBoxDef[] {
  const sideW = (totalWidth - doorW) * 0.5;
  const sideOffset = doorW * 0.5 + sideW * 0.5;
  const lintelH = wallH - doorH;
  const list: WorldBoxDef[] = [
    {
      id: `${id}_L`,
      sector,
      pos: { x: -sideOffset, y: floorY + wallH * 0.5, z },
      size: { x: sideW, y: wallH, z: 1.4 },
      mat,
    },
    {
      id: `${id}_R`,
      sector,
      pos: { x: sideOffset, y: floorY + wallH * 0.5, z },
      size: { x: sideW, y: wallH, z: 1.4 },
      mat,
    },
  ];
  if (lintelH > 0.1) {
    list.push({
      id: `${id}_TOP`,
      sector,
      pos: { x: 0, y: floorY + doorH + lintelH * 0.5, z },
      size: { x: doorW, y: lintelH, z: 1.4 },
      mat,
    });
  }
  return list;
}

function makeStairs(
  id: string,
  sector: SectorId,
  cx: number,
  startZ: number,
  endZ: number,
  width: number,
  startY: number,
  endY: number,
  steps: number,
  mat: BlockMaterialKind
): WorldBoxDef[] {
  const out: WorldBoxDef[] = [];
  const stepZ = (endZ - startZ) / steps;
  const stepY = (endY - startY) / steps;
  for (let i = 0; i < steps; i++) {
    const topY = startY + stepY * (i + 1);
    const baseY = Math.min(startY, endY) - 0.15;
    const h = Math.max(0.25, topY - baseY);
    out.push({
      id: `${id}_${i}`,
      sector,
      pos: {
        x: cx,
        y: baseY + h * 0.5,
        z: startZ + stepZ * (i + 0.5),
      },
      size: { x: width, y: h, z: Math.abs(stepZ) + 0.08 },
      mat,
    });
  }
  return out;
}

export const WORLD_BOXES: WorldBoxDef[] = [
  // =========================================================================
  // SECTOR 01 — PRODUCTION & SHIPPING MEGA-HALL (88m wide x 100m long x 28m high)
  // z: +24 .. -76, x: -44 .. +44
  // =========================================================================
  { id: 's1_floor', sector: 'sector1', pos: { x: 0, y: -0.6, z: -26 }, size: { x: 88, y: 1.2, z: 100 }, mat: 'concrete' },
  { id: 's1_ceil', sector: 'sector1', pos: { x: 0, y: 28.4, z: -26 }, size: { x: 88, y: 0.8, z: 100 }, mat: 'darkSteel' },
  { id: 's1_wall_S', sector: 'sector1', pos: { x: 0, y: 14, z: 24.7 }, size: { x: 89.6, y: 28, z: 1.4 }, mat: 'steel' },
  // West wall with giant Observation Bay opening (z in [-40, -18], y in [2.5, 9.5])
  { id: 's1_wall_W1', sector: 'sector1', pos: { x: -44.7, y: 14, z: 3 }, size: { x: 1.4, y: 28, z: 42 }, mat: 'steel' },
  { id: 's1_wall_W2', sector: 'sector1', pos: { x: -44.7, y: 14, z: -58 }, size: { x: 1.4, y: 28, z: 36 }, mat: 'steel' },
  { id: 's1_wall_W_OBS_BOT', sector: 'sector1', pos: { x: -44.7, y: 1.25, z: -29 }, size: { x: 1.4, y: 2.5, z: 22 }, mat: 'steel' },
  { id: 's1_wall_W_OBS_TOP', sector: 'sector1', pos: { x: -44.7, y: 18.75, z: -29 }, size: { x: 1.4, y: 18.5, z: 22 }, mat: 'steel' },
  { id: 's1_wall_E', sector: 'sector1', pos: { x: 44.7, y: 14, z: -26 }, size: { x: 1.4, y: 28, z: 100 }, mat: 'steel' },
  ...makePartitionWithDoor('s1_north', 'sector1', -76, 88, 28, 4.2, 3.6, 'steel'),

  // High Observation Overlook Mezzanine (y = 6.0m, z: +10 .. +24)
  { id: 's1_mezz', sector: 'sector1', pos: { x: 0, y: 5.75, z: 17 }, size: { x: 88, y: 0.5, z: 14 }, mat: 'grate' },
  { id: 's1_mezz_rail_L', sector: 'sector1', pos: { x: 16, y: 6.28, z: 10.1 }, size: { x: 40, y: 0.55, z: 0.14 }, mat: 'hazard' },
  { id: 's1_mezz_rail_R', sector: 'sector1', pos: { x: -28, y: 6.28, z: 10.1 }, size: { x: 32, y: 0.55, z: 0.14 }, mat: 'hazard' },
  // Elevated West Pipe & Crane Maintenance Catwalk (y = 6.0m, z: -56 .. +10)
  { id: 's1_catwalk_W', sector: 'sector1', pos: { x: -26.5, y: 5.75, z: -23 }, size: { x: 3.6, y: 0.5, z: 66 }, mat: 'grate' },
  // Elevated East Shipping Warehouse Bridge (y = 6.0m, z: -64 .. +10)
  { id: 's1_catwalk_E', sector: 'sector1', pos: { x: 31.5, y: 5.75, z: -27 }, size: { x: 3.6, y: 0.5, z: 74 }, mat: 'grate' },
  // Wide multi-flight stairs down from 6.0m Overlook to 0.0m Production Floor
  ...makeStairs('s1_stairs', 'sector1', -8.0, 10.0, -4.0, 4.4, 6.0, 0.0, 24, 'grate'),

  // Mezzanine Control Room (Factory Memory 1 at x in [-30, -16], z in [12, 24], y=6.0)
  { id: 's1_mem_wall_E', sector: 'sector1', pos: { x: -16.0, y: 8.6, z: 20.6 }, size: { x: 0.5, y: 5.2, z: 6.8 }, mat: 'steel' },
  { id: 's1_mem_wall_N', sector: 'sector1', pos: { x: -23.0, y: 8.6, z: 12.2 }, size: { x: 14.0, y: 5.2, z: 0.5 }, mat: 'steel' },

  // 4 Monumental Automated Conveyor Assembly Lines with Intake Plaza (z > -10) & Central Cross-Aisle (z in [-36, -28])
  { id: 's1_conv_C1', sector: 'sector1', pos: { x: -20.0, y: 0.55, z: -19 }, size: { x: 2.6, y: 1.1, z: 18 }, mat: 'darkSteel' },
  { id: 's1_conv_C2', sector: 'sector1', pos: { x: -20.0, y: 0.55, z: -49 }, size: { x: 2.6, y: 1.1, z: 26 }, mat: 'darkSteel' },
  { id: 's1_conv_A1', sector: 'sector1', pos: { x: -10.0, y: 0.55, z: -19 }, size: { x: 2.6, y: 1.1, z: 18 }, mat: 'darkSteel' },
  { id: 's1_conv_A2', sector: 'sector1', pos: { x: -10.0, y: 0.55, z: -49 }, size: { x: 2.6, y: 1.1, z: 26 }, mat: 'darkSteel' },
  { id: 's1_conv_B1', sector: 'sector1', pos: { x: 6.0, y: 0.55, z: -19 }, size: { x: 2.6, y: 1.1, z: 18 }, mat: 'darkSteel' },
  { id: 's1_conv_B2', sector: 'sector1', pos: { x: 6.0, y: 0.55, z: -49 }, size: { x: 2.6, y: 1.1, z: 26 }, mat: 'darkSteel' },
  { id: 's1_conv_D1', sector: 'sector1', pos: { x: 16.0, y: 0.55, z: -19 }, size: { x: 2.6, y: 1.1, z: 18 }, mat: 'darkSteel' },
  { id: 's1_conv_D2', sector: 'sector1', pos: { x: 16.0, y: 0.55, z: -49 }, size: { x: 2.6, y: 1.1, z: 26 }, mat: 'darkSteel' },
  // Overhead steel transfer bridge spanning the Central Cross-Aisle (high clearance y=4.2m)
  { id: 's1_conv_aisle_arch', sector: 'sector1', pos: { x: -2.0, y: 4.5, z: -32 }, size: { x: 42, y: 0.7, z: 3.2 }, mat: 'hazard', solid: false },
  // Jammed shunt crate on Line A
  { id: 's1_jam_crate', sector: 'sector1', pos: { x: -10.0, y: 1.6, z: -48.0 }, size: { x: 1.6, y: 1.1, z: 1.6 }, mat: 'hazard', hideWhenFlag: 'shuntCleared' },

  // Supervisor Control Cabin (East Wing: x in [19, 30], z in [-28, -12], y=0)
  // Accessible via powered door (x=19, z=-20) OR crouch ventilation duct (x=24.5, z=-12)
  { id: 's1_booth_W1', sector: 'sector1', pos: { x: 19.0, y: 2.4, z: -14.8 }, size: { x: 0.6, y: 4.8, z: 5.6 }, mat: 'steel' },
  { id: 's1_booth_W2', sector: 'sector1', pos: { x: 19.0, y: 2.4, z: -25.2 }, size: { x: 0.6, y: 4.8, z: 5.6 }, mat: 'steel' },
  { id: 's1_booth_E', sector: 'sector1', pos: { x: 30.0, y: 2.4, z: -20.0 }, size: { x: 0.6, y: 4.8, z: 16.0 }, mat: 'steel' },
  { id: 's1_booth_N', sector: 'sector1', pos: { x: 24.5, y: 2.4, z: -28.0 }, size: { x: 11.0, y: 4.8, z: 0.6 }, mat: 'steel' },
  { id: 's1_booth_TOP', sector: 'sector1', pos: { x: 24.5, y: 4.8, z: -20.0 }, size: { x: 11.4, y: 0.5, z: 16.4 }, mat: 'darkSteel' },
  { id: 's1_booth_S1', sector: 'sector1', pos: { x: 21.1, y: 2.4, z: -12.0 }, size: { x: 4.2, y: 4.8, z: 0.6 }, mat: 'steel' },
  { id: 's1_booth_S2', sector: 'sector1', pos: { x: 27.9, y: 2.4, z: -12.0 }, size: { x: 4.2, y: 4.8, z: 0.6 }, mat: 'steel' },
  { id: 's1_booth_VENT_TOP', sector: 'sector1', pos: { x: 24.5, y: 2.98, z: -12.0 }, size: { x: 2.6, y: 3.65, z: 0.6 }, mat: 'hazard' },

  // West Observation Shutter (Factory Memory 2: opens when sequenceSolved!)
  { id: 's1_obs_glass', sector: 'sector1', pos: { x: -44.2, y: 6.0, z: -29 }, size: { x: 0.15, y: 7.0, z: 22 }, mat: 'glass', solid: false },
  { id: 's1_obs_shutter', sector: 'sector1', pos: { x: -43.9, y: 6.0, z: -29 }, size: { x: 0.3, y: 7.2, z: 22.2 }, mat: 'darkSteel', hideWhenFlag: 'sequenceSolved' },

  // =========================================================================
  // INTER-SECTOR SKYBRIDGE 01 -> 02 (z: -76 .. -102, suspended over 20m chasm!)
  // =========================================================================
  { id: 'sb1_floor', sector: 'sector1', pos: { x: 0, y: -0.5, z: -89 }, size: { x: 10, y: 1.0, z: 26 }, mat: 'grate' },
  { id: 'sb1_ceil', sector: 'sector1', pos: { x: 0, y: 5.8, z: -89 }, size: { x: 10, y: 0.5, z: 26 }, mat: 'darkSteel' },
  { id: 'sb1_glass_W', sector: 'sector1', pos: { x: -5.0, y: 2.8, z: -89 }, size: { x: 0.2, y: 5.2, z: 26 }, mat: 'glass' },
  { id: 'sb1_glass_E', sector: 'sector1', pos: { x: 5.0, y: 2.8, z: -89 }, size: { x: 0.2, y: 5.2, z: 26 }, mat: 'glass' },
  { id: 'sb1_rail_W', sector: 'sector1', pos: { x: -4.8, y: 0.5, z: -89 }, size: { x: 0.3, y: 1.0, z: 26 }, mat: 'hazard' },
  { id: 'sb1_rail_E', sector: 'sector1', pos: { x: 4.8, y: 0.5, z: -89 }, size: { x: 0.3, y: 1.0, z: 26 }, mat: 'hazard' },

  // =========================================================================
  // SECTOR 02 — POWER GENERATION & SUBSTATION HALL (96m wide x 94m long x 34m high)
  // z: -102 .. -196, x: -48 .. +48
  // =========================================================================
  { id: 's2_floor', sector: 'sector2', pos: { x: 0, y: -0.6, z: -149 }, size: { x: 96, y: 1.2, z: 94 }, mat: 'concrete' },
  { id: 's2_ceil', sector: 'sector2', pos: { x: 0, y: 34.4, z: -149 }, size: { x: 96, y: 0.8, z: 94 }, mat: 'darkSteel' },
  ...makePartitionWithDoor('s2_south', 'sector2', -102, 96, 34, 4.4, 3.6, 'steel'),
  { id: 's2_wall_W', sector: 'sector2', pos: { x: -48.7, y: 17, z: -149 }, size: { x: 1.4, y: 34, z: 94 }, mat: 'steel' },
  { id: 's2_wall_E', sector: 'sector2', pos: { x: 48.7, y: 17, z: -149 }, size: { x: 1.4, y: 34, z: 94 }, mat: 'steel' },
  ...makePartitionWithDoor('s2_north', 'sector2', -196, 96, 34, 4.2, 3.6, 'steel'),

  // Elevated Substation Skywalk (y = 5.4m, z in [-176, -139], x in [-16, +24])
  { id: 's2_catwalk', sector: 'sector2', pos: { x: 4, y: 5.2, z: -157.5 }, size: { x: 40, y: 0.4, z: 37 }, mat: 'grate' },
  { id: 's2_cat_rail_S', sector: 'sector2', pos: { x: 0, y: 5.85, z: -139.2 }, size: { x: 32, y: 0.9, z: 0.16 }, mat: 'hazard' },
  { id: 's2_cat_rail_W', sector: 'sector2', pos: { x: -15.8, y: 5.85, z: -157.5 }, size: { x: 0.16, y: 0.9, z: 37 }, mat: 'hazard' },
  // Wide stairs descending from Skywalk (5.4m -> 0.0m) toward North Transit Lock
  ...makeStairs('s2_stairs_down', 'sector2', -8.0, -176.0, -190.0, 4.6, 5.4, 0.0, 22, 'grate'),

  // Secret Relay Archive tucked under East Skywalk (x in [18, 32], z in [-168, -152], y=0)
  { id: 's2_sec_wall_N', sector: 'sector2', pos: { x: 25, y: 2.2, z: -168 }, size: { x: 14, y: 4.4, z: 0.5 }, mat: 'steel' },
  { id: 's2_sec_wall_S', sector: 'sector2', pos: { x: 25, y: 2.2, z: -152 }, size: { x: 14, y: 4.4, z: 0.5 }, mat: 'steel' },
  { id: 's2_sec_wall_E', sector: 'sector2', pos: { x: 32, y: 2.2, z: -160 }, size: { x: 0.5, y: 4.4, z: 16 }, mat: 'steel' },
  { id: 's2_sec_wall_W1', sector: 'sector2', pos: { x: 18, y: 2.2, z: -155.0 }, size: { x: 0.5, y: 4.4, z: 6.0 }, mat: 'steel' },
  { id: 's2_sec_wall_W2', sector: 'sector2', pos: { x: 18, y: 2.2, z: -165.0 }, size: { x: 0.5, y: 4.4, z: 6.0 }, mat: 'steel' },

  // =========================================================================
  // SECTOR 03 — RESEARCH & CLEANROOM ATRIUM (80m wide x 82m long x 24m high)
  // z: -196 .. -278, x: -40 .. +40
  // =========================================================================
  { id: 's3_floor', sector: 'sector3', pos: { x: 0, y: -0.6, z: -237 }, size: { x: 80, y: 1.2, z: 82 }, mat: 'cleanroom' },
  { id: 's3_ceil', sector: 'sector3', pos: { x: 0, y: 24.4, z: -237 }, size: { x: 80, y: 0.8, z: 82 }, mat: 'cleanroom' },
  { id: 's3_wall_W', sector: 'sector3', pos: { x: -40.7, y: 12, z: -237 }, size: { x: 1.4, y: 24, z: 82 }, mat: 'cleanroom' },
  { id: 's3_wall_E', sector: 'sector3', pos: { x: 40.7, y: 12, z: -237 }, size: { x: 1.4, y: 24, z: 82 }, mat: 'cleanroom' },
  ...makePartitionWithDoor('s3_north', 'sector3', -278, 80, 24, 4.2, 3.6, 'cleanroom'),

  // Double-tier glass containment galleries on East & West
  { id: 's3_glass_W', sector: 'sector3', pos: { x: -20, y: 6.0, z: -238 }, size: { x: 0.2, y: 12.0, z: 54 }, mat: 'glass' },
  { id: 's3_glass_E', sector: 'sector3', pos: { x: 20, y: 6.0, z: -238 }, size: { x: 0.2, y: 12.0, z: 54 }, mat: 'glass' },
  { id: 's3_gallery_W', sector: 'sector3', pos: { x: -30, y: 5.5, z: -238 }, size: { x: 18, y: 0.4, z: 54 }, mat: 'grate' },
  { id: 's3_gallery_E', sector: 'sector3', pos: { x: 30, y: 5.5, z: -238 }, size: { x: 18, y: 0.4, z: 54 }, mat: 'grate' },
  // Off-center Command Desk so main walkway remains unobstructed
  { id: 's3_desk', sector: 'sector3', pos: { x: -4.5, y: 0.5, z: -214 }, size: { x: 3.6, y: 1.0, z: 1.4 }, mat: 'darkSteel' },

  // =========================================================================
  // SECTOR 04 — CONTROL & MAINFRAME CITADEL (84m wide x 78m long x 30m high)
  // z: -278 .. -356, x: -42 .. +42
  // =========================================================================
  { id: 's4_floor', sector: 'sector4', pos: { x: 0, y: -0.6, z: -317 }, size: { x: 84, y: 1.2, z: 78 }, mat: 'darkSteel' },
  { id: 's4_ceil', sector: 'sector4', pos: { x: 0, y: 30.4, z: -317 }, size: { x: 84, y: 0.8, z: 78 }, mat: 'darkSteel' },
  { id: 's4_wall_W', sector: 'sector4', pos: { x: -42.7, y: 15, z: -317 }, size: { x: 1.4, y: 30, z: 78 }, mat: 'steel' },
  { id: 's4_wall_E', sector: 'sector4', pos: { x: 42.7, y: 15, z: -317 }, size: { x: 1.4, y: 30, z: 78 }, mat: 'steel' },
  ...makePartitionWithDoor('s4_north', 'sector4', -356, 84, 30, 4.8, 4.0, 'steel'),

  // Inner Citadel server banks
  { id: 's4_rack_W1', sector: 'sector4', pos: { x: -14, y: 3.0, z: -304 }, size: { x: 1.8, y: 6.0, z: 12 }, mat: 'darkSteel' },
  { id: 's4_rack_E1', sector: 'sector4', pos: { x: 14, y: 3.0, z: -304 }, size: { x: 1.8, y: 6.0, z: 12 }, mat: 'darkSteel' },
  { id: 's4_rack_W2', sector: 'sector4', pos: { x: -14, y: 3.0, z: -326 }, size: { x: 1.8, y: 6.0, z: 12 }, mat: 'darkSteel' },
  { id: 's4_rack_E2', sector: 'sector4', pos: { x: 14, y: 3.0, z: -326 }, size: { x: 1.8, y: 6.0, z: 12 }, mat: 'darkSteel' },

  // =========================================================================
  // FINAL SECTOR — UNDERGROUND CORE SHAFT & THE TRUTH (92m wide x 92m long x 40m tall!)
  // z: -356 .. -448, y: -12 .. +28
  // =========================================================================
  // Upper Core Overlook Balcony (y = 0)
  { id: 's5_overlook', sector: 'sector5', pos: { x: 0, y: -0.3, z: -361 }, size: { x: 24, y: 0.6, z: 10 }, mat: 'grate' },
  // Wide stepped descent ramp plunging 12 meters down into the Core Floor
  ...makeStairs('s5_descent', 'sector5', 0, -366.0, -396.0, 6.0, 0.0, -12.0, 44, 'grate'),
  { id: 's5_floor', sector: 'sector5', pos: { x: 0, y: -12.6, z: -414 }, size: { x: 92, y: 1.2, z: 68 }, mat: 'concrete' },
  { id: 's5_wall_N', sector: 'sector5', pos: { x: 0, y: 8, z: -448.7 }, size: { x: 92, y: 42, z: 1.4 }, mat: 'steel' },
  { id: 's5_wall_W', sector: 'sector5', pos: { x: -46.7, y: 8, z: -402 }, size: { x: 1.4, y: 42, z: 92 }, mat: 'steel' },
  { id: 's5_wall_E', sector: 'sector5', pos: { x: 46.7, y: 8, z: -402 }, size: { x: 1.4, y: 42, z: 92 }, mat: 'steel' },
  // Retractable Skylight Shutters 28m overhead (open when loopBroken = true!)
  { id: 's5_skylight_L', sector: 'sector5', pos: { x: -23, y: 27.5, z: -414 }, size: { x: 46, y: 0.8, z: 68 }, mat: 'darkSteel', hideWhenFlag: 'loopBroken' },
  { id: 's5_skylight_R', sector: 'sector5', pos: { x: 23, y: 27.5, z: -414 }, size: { x: 46, y: 0.8, z: 68 }, mat: 'darkSteel', hideWhenFlag: 'loopBroken' },
  // Central Resonator Plinth
  { id: 's5_plinth', sector: 'sector5', pos: { x: 0, y: -11.5, z: -416 }, size: { x: 7.5, y: 1.0, z: 7.5 }, mat: 'darkSteel' },
];

export const WORLD_DOORS: WorldDoorDef[] = [
  {
    id: 'D_S1_MEM',
    sector: 'sector1',
    pos: { x: -16.0, y: 7.8, z: 14.8 },
    size: { x: 0.4, y: 3.6, z: 4.8 },
    openOffset: { x: 0, y: 3.5, z: 0 },
    unlockFlag: 'powerGridRestored',
    lockedMessage: 'AUXILIARY LOCK — RESTORE SECTOR 02 POWER GRID',
    accent: 'amber',
  },
  {
    id: 'D_S1_BOOTH',
    sector: 'sector1',
    pos: { x: 19.0, y: 1.8, z: -20.0 },
    size: { x: 0.5, y: 3.6, z: 4.8 },
    openOffset: { x: 0, y: 3.5, z: 0 },
    unlockFlag: 'lineBActive',
    lockedMessage: 'SUPERVISOR DOOR UNPOWERED — ACTIVATE LINE B OR USE CROUCH VENT',
    accent: 'amber',
  },
  {
    id: 'D_S1_EXIT',
    sector: 'sector1',
    pos: { x: 0, y: 1.8, z: -76 },
    size: { x: 4.2, y: 3.6, z: 0.6 },
    openOffset: { x: 0, y: 3.5, z: 0 },
    unlockFlag: 'bayGateUnlocked',
    lockedMessage: 'FREIGHT BULKHEAD SEALED — ENTER BAY PIN ON KEYPAD',
    accent: 'cyan',
    hasFrame: true,
  },
  {
    id: 'D_S2_SECRET',
    sector: 'sector2',
    pos: { x: 18.0, y: 1.8, z: -160.0 },
    size: { x: 0.5, y: 3.6, z: 4.0 },
    openOffset: { x: 0, y: 3.5, z: 0 },
    unlockFlag: 'architectVerified',
    lockedMessage: 'RESTRICTED RELAY ARCHIVE — REQUIRES CONTROL CLEARANCE',
    accent: 'amber',
  },
  {
    id: 'D_S2_EXIT',
    sector: 'sector2',
    pos: { x: 0, y: 1.8, z: -196 },
    size: { x: 4.2, y: 3.6, z: 0.6 },
    openOffset: { x: 0, y: 3.5, z: 0 },
    unlockFlag: 'powerGridRestored',
    lockedMessage: 'TRANSIT GATE OFFLINE — BALANCE 120 MW GRID ABOVE',
    accent: 'cyan',
    hasFrame: true,
  },
  {
    id: 'D_S3_EXIT',
    sector: 'sector3',
    pos: { x: 0, y: 1.8, z: -278 },
    size: { x: 4.2, y: 3.6, z: 0.6 },
    openOffset: { x: 0, y: 3.5, z: 0 },
    unlockFlag: 'sequenceSolved',
    lockedMessage: 'BIO-LOCK SEALED — CALIBRATE 4 RESONANCE PEDESTALS',
    accent: 'cyan',
    hasFrame: true,
  },
  {
    id: 'D_S4_EXIT',
    sector: 'sector4',
    pos: { x: 0, y: 2.0, z: -356 },
    size: { x: 4.8, y: 4.0, z: 0.6 },
    openOffset: { x: 0, y: 3.9, z: 0 },
    unlockFlag: 'architectVerified',
    lockedMessage: 'CORE SHAFT SEALED — AUTHORIZE AT DIRECTOR CONSOLE',
    accent: 'green',
    hasFrame: true,
  },
];

export const WORLD_PLATFORMS: WorldPlatformDef[] = [
  {
    id: 'MP_TURBINE',
    sector: 'sector2',
    start: { x: 20.0, y: -0.15, z: -136.8 },
    end: { x: 20.0, y: 5.2, z: -136.8 },
    size: { x: 4.2, y: 0.3, z: 4.2 },
    speed: 2.2,
    pauseTime: 1.2,
    activeFlag: 'turbineLiftActive',
  },
];

export const WORLD_INTERACTABLES: InteractableDef[] = [
  // === SECTOR 01: PRODUCTION MEGA-HALL ===
  {
    id: 's1_desk_note',
    sector: 'sector1',
    pos: { x: 4.5, y: 6.0, z: 14.5 },
    kind: 'document',
    prompt: 'READ INTAKE CLIPBOARD',
    clueId: 's1_wake_note',
    prop: 'paper',
  },
  {
    id: 's1_line_b_switch',
    sector: 'sector1',
    pos: { x: 2.5, y: 0, z: -6.0 },
    kind: 'switch',
    prompt: 'POWER LINE B & SUPERVISOR DOOR',
    prop: 'lever',
    accentColor: 0xf59e0b,
  },
  {
    id: 's1_booth_card',
    sector: 'sector1',
    pos: { x: 26.5, y: 0, z: -22.5 },
    kind: 'keycard',
    prompt: 'TAKE FOREMAN VANCE KEYCARD',
    clueId: 's1_vance_card',
    prop: 'card',
  },
  {
    id: 's1_booth_manifest',
    sector: 'sector1',
    pos: { x: 26.5, y: 0, z: -17.0 },
    kind: 'document',
    prompt: 'INSPECT CARGO DISPATCH LOG',
    clueId: 's1_manifest',
    prop: 'paper',
  },
  {
    id: 's1_shunt_valve',
    sector: 'sector1',
    pos: { x: -6.8, y: 0, z: -48.0 },
    kind: 'crate_valve',
    prompt: 'CLEAR JAMMED CAPSULE SHUNT',
    prop: 'valve',
    accentColor: 0xf59e0b,
  },
  {
    id: 's1_bay_keypad',
    sector: 'sector1',
    pos: { x: 3.4, y: 0, z: -73.8 },
    kind: 'keypad',
    prompt: 'FREIGHT BULKHEAD KEYPAD',
    requireFlag: 'prodKeycard',
    requireMessage: 'REQUIRES FOREMAN KEYCARD (CHECK SUPERVISOR CABIN)',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's1_prod_telemetry',
    sector: 'sector1',
    pos: { x: -3.5, y: 0, z: -8.0 },
    kind: 'telemetry',
    prompt: 'INSPECT PRODUCTION LINE TELEMETRY',
    clueId: 's1_telemetry_anomaly',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's1_warehouse_log',
    sector: 'sector1',
    pos: { x: 32.0, y: 0, z: -42.0 },
    kind: 'telemetry',
    prompt: 'CHECK WAREHOUSE DISTRIBUTION LOG',
    clueId: 's1_warehouse_mystery',
    prop: 'terminal',
    accentColor: 0xf59e0b,
  },
  {
    id: 's1_secret_tape',
    sector: 'sector1',
    pos: { x: -23.0, y: 6.0, z: 18.0 },
    kind: 'secret',
    prompt: 'LISTEN TO VANCE’S PRIVATE TAPE',
    clueId: 's1_secret_tape',
    showWhenFlag: 'powerGridRestored',
    prop: 'tape',
    accentColor: 0x2bffa8,
  },

  // === SECTOR 02: POWER & SUBSTATION HALL ===
  {
    id: 's2_intake_term',
    sector: 'sector2',
    pos: { x: -4.5, y: 0, z: -108.0 },
    kind: 'terminal',
    prompt: 'READ SUBSTATION DIAGNOSTIC',
    clueId: 's2_grid_log',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's2_aux_switch',
    sector: 'sector2',
    pos: { x: 20.0, y: 0, z: -128.0 },
    kind: 'switch',
    prompt: 'ENABLE TURBINE MAINTENANCE LIFT',
    prop: 'lever',
    accentColor: 0xf59e0b,
  },
  {
    id: 's2_pump_telemetry',
    sector: 'sector2',
    pos: { x: 28.0, y: 0, z: -122.0 },
    kind: 'telemetry',
    prompt: 'INSPECT COOLANT PUMP & SPARES LOG',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's2_mara_tape',
    sector: 'sector2',
    pos: { x: 10.0, y: 5.4, z: -148.0 },
    kind: 'audiolog',
    prompt: 'PLAY MARA LIN AUDIO LOG',
    clueId: 's2_mara_audio',
    prop: 'tape',
    accentColor: 0xf59e0b,
  },
  {
    id: 's2_circuit_panel',
    sector: 'sector2',
    pos: { x: 0, y: 5.4, z: -166.0 },
    kind: 'circuit',
    prompt: 'OPEN 120 MW LOAD BALANCER',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's2_secret_box',
    sector: 'sector2',
    pos: { x: 26.0, y: 0, z: -160.0 },
    kind: 'secret',
    prompt: 'DECRYPT HIDDEN RELAY BLACKBOX',
    clueId: 's2_secret_blackbox',
    showWhenFlag: 'architectVerified',
    prop: 'terminal',
    accentColor: 0x2bffa8,
  },

  // === SECTOR 03: RESEARCH ATRIUM ===
  {
    id: 's3_whiteboard',
    sector: 'sector3',
    pos: { x: -4.5, y: 0, z: -214.0 },
    kind: 'document',
    prompt: 'READ SPECTROGRAPH NOTES',
    clueId: 's3_whiteboard',
    prop: 'paper',
  },
  {
    id: 's3_thorne_log',
    sector: 'sector3',
    pos: { x: 12.0, y: 0, z: -214.0 },
    kind: 'document',
    prompt: 'READ DR. THORNE’S BRIEF',
    clueId: 's3_thorne_log',
    prop: 'paper',
  },
  {
    id: 's3_ped_blue',
    sector: 'sector3',
    pos: { x: -12.0, y: 0, z: -228.0 },
    kind: 'pedestal',
    prompt: 'ACTIVATE PEDESTAL: BLUE',
    prop: 'pedestal',
    accentColor: 0x2563eb,
  },
  {
    id: 's3_ped_amber',
    sector: 'sector3',
    pos: { x: 12.0, y: 0, z: -228.0 },
    kind: 'pedestal',
    prompt: 'ACTIVATE PEDESTAL: AMBER',
    prop: 'pedestal',
    accentColor: 0xf59e0b,
  },
  {
    id: 's3_ped_cyan',
    sector: 'sector3',
    pos: { x: -12.0, y: 0, z: -252.0 },
    kind: 'pedestal',
    prompt: 'ACTIVATE PEDESTAL: CYAN',
    prop: 'pedestal',
    accentColor: 0x22d3ee,
  },
  {
    id: 's3_ped_white',
    sector: 'sector3',
    pos: { x: 12.0, y: 0, z: -252.0 },
    kind: 'pedestal',
    prompt: 'ACTIVATE PEDESTAL: WHITE',
    prop: 'pedestal',
    accentColor: 0xf8fafc,
  },
  {
    id: 's3_intercom_echo',
    sector: 'sector3',
    pos: { x: 0, y: 0, z: -270.0 },
    kind: 'audiolog',
    prompt: 'PLAY LAB INTERCOM ECHO',
    clueId: 's3_obs_clue',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },

  // === SECTOR 04: CONTROL CITADEL ===
  {
    id: 's4_node_prod',
    sector: 'sector4',
    pos: { x: -20.0, y: 0, z: -304.0 },
    kind: 'switch',
    prompt: 'SYNC PRODUCTION DATA NODE',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's4_node_pwr',
    sector: 'sector4',
    pos: { x: 20.0, y: 0, z: -304.0 },
    kind: 'switch',
    prompt: 'SYNC POWER DATA NODE',
    prop: 'terminal',
    accentColor: 0xf59e0b,
  },
  {
    id: 's4_node_res',
    sector: 'sector4',
    pos: { x: 0, y: 0, z: -322.0 },
    kind: 'switch',
    prompt: 'SYNC RESEARCH DATA NODE',
    clueId: 's4_crosslink_log',
    prop: 'terminal',
    accentColor: 0x2bffa8,
  },
  {
    id: 's4_cam_feed',
    sector: 'sector4',
    pos: { x: -10.0, y: 0, z: -338.0 },
    kind: 'terminal',
    prompt: 'INSPECT SECURITY ANOMALY FEED',
    clueId: 's4_security_cam',
    prop: 'terminal',
    accentColor: 0xf59e0b,
  },
  {
    id: 's4_director_file',
    sector: 'sector4',
    pos: { x: 10.0, y: 0, z: -338.0 },
    kind: 'document',
    prompt: 'ACCESS PERSONNEL FILE // SUBJECT 00',
    clueId: 's4_director_file',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's4_director_keypad',
    sector: 'sector4',
    pos: { x: 0, y: 0, z: -348.0 },
    kind: 'keypad',
    prompt: 'DIRECTOR OVERRIDE CONSOLE',
    requireFlag: 'controlNodesSynced',
    requireMessage: 'SYNC ALL 3 DEPARTMENT DATA NODES FIRST',
    prop: 'terminal',
    accentColor: 0x2bffa8,
  },

  // === FINAL SECTOR: UNDERGROUND CORE SHAFT ===
  {
    id: 's5_protocol_term',
    sector: 'sector5',
    pos: { x: 0, y: -12.0, z: -400.0 },
    kind: 'terminal',
    prompt: 'READ CHRONO-RELEASE PROTOCOL',
    clueId: 's5_truth_manifest',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's5_pylon_1',
    sector: 'sector5',
    pos: { x: -15.0, y: -12.0, z: -408.0 },
    kind: 'switch',
    prompt: 'ALIGN PHASE PYLON I (PRODUCTION)',
    prop: 'pedestal',
    accentColor: 0xf59e0b,
  },
  {
    id: 's5_pylon_2',
    sector: 'sector5',
    pos: { x: 15.0, y: -12.0, z: -408.0 },
    kind: 'switch',
    prompt: 'ALIGN PHASE PYLON II (POWER)',
    prop: 'pedestal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's5_pylon_3',
    sector: 'sector5',
    pos: { x: 0, y: -12.0, z: -432.0 },
    kind: 'switch',
    prompt: 'ALIGN PHASE PYLON III (RESEARCH)',
    prop: 'pedestal',
    accentColor: 0x2bffa8,
  },
  {
    id: 's5_core_lever',
    sector: 'sector5',
    pos: { x: 0, y: -12.0, z: -409.5 },
    kind: 'core_lever',
    prompt: 'EXECUTE LOOP//BREAK OVERRIDE',
    requireFlag: 'allPylonsAligned',
    requireMessage: 'ALIGN ALL 3 HARMONIC PHASE PYLONS AROUND THE CORE',
    prop: 'lever',
    accentColor: 0x2bffa8,
  },
];

export const WORLD_LADDERS: LadderDef[] = [
  // Sector 01: Floor -> West Maintenance Catwalk (6.0m)
  { id: 'LAD_S1_WEST', sector: 'sector1', pos: { x: -24.5, y: 0, z: -10.0 }, topY: 6.0, facingYaw: Math.PI / 2 },
  // Sector 01: Shipping Floor -> East Shipping Overhead Bridge (6.0m)
  { id: 'LAD_S1_EAST', sector: 'sector1', pos: { x: 29.5, y: 0, z: -32.0 }, topY: 6.0, facingYaw: -Math.PI / 2 },
  // Sector 02: Turbine Hall Floor -> Elevated Substation Skywalk (5.4m)
  { id: 'LAD_S2_CAT', sector: 'sector2', pos: { x: -16.2, y: 0, z: -152.0 }, topY: 5.4, facingYaw: -Math.PI / 2 },
];

export const WORLD_MACHINES: MachineDef[] = [
  // Sector 01: Processing Presses (Line A press flashes MALFUNCTION until shunt cleared!)
  { id: 'M_PRESS_A', sector: 'sector1', kind: 'press', pos: { x: -10.0, y: 0, z: -20.0 }, malfunctionUntilFlag: 'shuntCleared' },
  { id: 'M_PRESS_C', sector: 'sector1', kind: 'press', pos: { x: -20.0, y: 0, z: -20.0 } },
  { id: 'M_CNC_1', sector: 'sector1', kind: 'cnc', pos: { x: -24.0, y: 0, z: -36.0 } },
  { id: 'M_CNC_2', sector: 'sector1', kind: 'cnc', pos: { x: -24.0, y: 0, z: -50.0 } },
  { id: 'M_WELDER_B', sector: 'sector1', kind: 'welder', pos: { x: 6.0, y: 0, z: -22.0 }, requireFlag: 'lineBActive' },
  { id: 'M_INSP_A', sector: 'sector1', kind: 'inspector', pos: { x: -10.0, y: 0, z: -58.0 } },
  { id: 'M_INSP_B', sector: 'sector1', kind: 'inspector', pos: { x: 6.0, y: 0, z: -58.0 }, requireFlag: 'lineBActive' },
  { id: 'M_PACK_1', sector: 'sector1', kind: 'packager', pos: { x: 16.0, y: 0, z: -58.0 }, requireFlag: 'powerGridRestored' },
  { id: 'M_SORT_1', sector: 'sector1', kind: 'sorter', pos: { x: 16.0, y: 0, z: -42.0 } },
  { id: 'M_FAN_S1', sector: 'sector1', kind: 'fan', pos: { x: 0, y: 18.0, z: -74.0 } },

  // Sector 02: Compressors, Pumps & Ventilation Fans
  { id: 'M_COMP_1', sector: 'sector2', kind: 'compressor', pos: { x: 6.0, y: 0, z: -120.0 } },
  { id: 'M_PUMP_1', sector: 'sector2', kind: 'pump', pos: { x: 6.0, y: 0, z: -132.0 } },
  { id: 'M_FAN_S2', sector: 'sector2', kind: 'fan', pos: { x: 0, y: 20.0, z: -194.0 } },

  // Sector 03 & 05: Cleanroom Scanners & Core Cooling Pumps
  { id: 'M_INSP_S3', sector: 'sector3', kind: 'inspector', pos: { x: 0, y: 0, z: -238.0 } },
  { id: 'M_PUMP_S5A', sector: 'sector5', kind: 'pump', pos: { x: -24.0, y: -12.0, z: -416.0 } },
  { id: 'M_PUMP_S5B', sector: 'sector5', kind: 'pump', pos: { x: 24.0, y: -12.0, z: -416.0 } },
];

export const WORLD_VEHICLES: VehicleRouteDef[] = [
  // Forklift 1: Finished Goods & Distribution Warehouse (Sector 01 NE)
  {
    id: 'VEH_FORK_PROD',
    sector: 'sector1',
    kind: 'forklift',
    speed: 3.1,
    waypoints: [
      { x: 22.0, y: 0, z: -60.0 },
      { x: 31.0, y: 0, z: -60.0 },
      { x: 31.0, y: 0, z: -38.0 },
      { x: 22.0, y: 0, z: -38.0 },
    ],
  },
  // Forklift 2: Raw & Component Warehouse (Sector 01 West)
  {
    id: 'VEH_FORK_RAW',
    sector: 'sector1',
    kind: 'forklift',
    speed: 2.8,
    waypoints: [
      { x: -30.0, y: 0, z: -58.0 },
      { x: -30.0, y: 0, z: -4.0 },
      { x: -26.0, y: 0, z: -4.0 },
      { x: -26.0, y: 0, z: -58.0 },
    ],
  },
  // AGV 1: Central Cross-Aisle Material Transporter
  {
    id: 'VEH_AGV_S1',
    sector: 'sector1',
    kind: 'agv',
    speed: 3.4,
    waypoints: [
      { x: -22.0, y: 0, z: -32.0 },
      { x: 26.0, y: 0, z: -32.0 },
    ],
  },
  // Rail Carrier: Heavy Abyssal Receiving Track (West Sector 01)
  {
    id: 'VEH_RAIL_S1',
    sector: 'sector1',
    kind: 'rail_carrier',
    speed: 4.0,
    waypoints: [
      { x: -39.5, y: 0, z: 6.0 },
      { x: -39.5, y: 0, z: -66.0 },
    ],
  },
  // AGV 2: Sector 02 Heavy Spare Parts Carrier
  {
    id: 'VEH_AGV_S2',
    sector: 'sector2',
    kind: 'agv',
    speed: 3.0,
    waypoints: [
      { x: 28.0, y: 0, z: -114.0 },
      { x: 28.0, y: 0, z: -146.0 },
    ],
  },
  // AGV 3: Sector 04 Citadel Data Cartridge Shuttle
  {
    id: 'VEH_AGV_S4',
    sector: 'sector4',
    kind: 'agv',
    speed: 3.2,
    waypoints: [
      { x: -6.0, y: 0, z: -292.0 },
      { x: 6.0, y: 0, z: -292.0 },
      { x: 6.0, y: 0, z: -332.0 },
      { x: -6.0, y: 0, z: -332.0 },
    ],
  },
];

export const WORLD_DRONES: InspectionDroneDef[] = [
  {
    id: 'DRONE_S1_NORTH',
    sector: 'sector1',
    speed: 2.8,
    detectionRadius: 9.0,
    waypoints: [
      { x: -16.0, y: 3.4, z: -66.0 },
      { x: 16.0, y: 3.4, z: -66.0 },
    ],
  },
  {
    id: 'DRONE_S3_LAB',
    sector: 'sector3',
    speed: 2.6,
    detectionRadius: 8.5,
    waypoints: [
      { x: -10.0, y: 3.4, z: -224.0 },
      { x: 10.0, y: 3.4, z: -224.0 },
      { x: 10.0, y: 3.4, z: -256.0 },
      { x: -10.0, y: 3.4, z: -256.0 },
    ],
  },
  {
    id: 'DRONE_S4_CITADEL',
    sector: 'sector4',
    speed: 3.0,
    detectionRadius: 9.5,
    waypoints: [
      { x: -9.0, y: 3.6, z: -300.0 },
      { x: 9.0, y: 3.6, z: -300.0 },
      { x: 9.0, y: 3.6, z: -334.0 },
      { x: -9.0, y: 3.6, z: -334.0 },
    ],
  },
];

export const WORLD_LIGHTS: LightDef[] = [
  { sector: 'sector1', pos: { x: 0, y: 14, z: 14 }, color: 0xffb86c, intensity: 2.2, distance: 48 },
  { sector: 'sector1', pos: { x: 0, y: 14, z: -24 }, color: 0xffb86c, intensity: 2.4, distance: 56 },
  { sector: 'sector1', pos: { x: 0, y: 12, z: -60 }, color: 0x38bdf8, intensity: 2.0, distance: 48 },
  { sector: 'sector1', pos: { x: -23, y: 9.5, z: 18 }, color: 0x38bdf8, intensity: 1.8, distance: 22, requireFlag: 'powerGridRestored' },

  { sector: 'sector2', pos: { x: -12, y: 16, z: -132 }, color: 0xffa94d, intensity: 2.5, distance: 58 },
  { sector: 'sector2', pos: { x: 4, y: 16, z: -166 }, color: 0x38bdf8, intensity: 2.4, distance: 58 },

  { sector: 'sector3', pos: { x: 0, y: 12, z: -222 }, color: 0xe0f2fe, intensity: 2.4, distance: 56 },
  { sector: 'sector3', pos: { x: 0, y: 12, z: -256 }, color: 0x7dd3fc, intensity: 2.2, distance: 56 },

  { sector: 'sector4', pos: { x: 0, y: 14, z: -305 }, color: 0x38bdf8, intensity: 2.4, distance: 56 },
  { sector: 'sector4', pos: { x: 0, y: 14, z: -340 }, color: 0xf59e0b, intensity: 2.2, distance: 52 },

  { sector: 'sector5', pos: { x: 0, y: 6, z: -414 }, color: 0x38bdf8, intensity: 2.8, distance: 68 },
  { sector: 'sector5', pos: { x: 0, y: 18, z: -414 }, color: 0xfff5d6, intensity: 3.6, distance: 80, requireFlag: 'loopBroken' },
];
