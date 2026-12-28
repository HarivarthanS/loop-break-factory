import {
  BlockMaterialKind,
  InteractableDef,
  LightDef,
  SectorId,
  Vec3,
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
    name: 'PRODUCTION',
    objectiveDefault: 'Investigate the assembly floor and find a way through the North Bulkhead.',
    spawnCheckpoint: { x: 0, y: 2.0, z: 10.5 },
  },
  sector2: {
    code: 'SECTOR 02',
    name: 'POWER DEPARTMENT',
    objectiveDefault: 'Restore the 120 MW Substation Grid to unseal the Research Transit Gate.',
    spawnCheckpoint: { x: 0, y: 0, z: -29.5 },
  },
  sector3: {
    code: 'SECTOR 03',
    name: 'RESEARCH DEPARTMENT',
    objectiveDefault: 'Investigate Project ITERATION and calibrate the 4 Resonance Pedestals.',
    spawnCheckpoint: { x: 0, y: 0, z: -71.5 },
  },
  sector4: {
    code: 'SECTOR 04',
    name: 'CONTROL DEPARTMENT',
    objectiveDefault: 'Synchronize all 3 department nodes and unlock the Director Override.',
    spawnCheckpoint: { x: 0, y: 0, z: -115.5 },
  },
  sector5: {
    code: 'FINAL SECTOR',
    name: 'THE TRUTH // CORE',
    objectiveDefault: 'Align the 3 Harmonic Phase Pylons and execute the Loop-Break Override.',
    spawnCheckpoint: { x: 0, y: 0, z: -156.0 },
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
      size: { x: sideW, y: wallH, z: 0.8 },
      mat,
    },
    {
      id: `${id}_R`,
      sector,
      pos: { x: sideOffset, y: floorY + wallH * 0.5, z },
      size: { x: sideW, y: wallH, z: 0.8 },
      mat,
    },
  ];
  if (lintelH > 0.05) {
    list.push({
      id: `${id}_TOP`,
      sector,
      pos: { x: 0, y: floorY + doorH + lintelH * 0.5, z },
      size: { x: doorW, y: lintelH, z: 0.8 },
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
    const baseY = Math.min(startY, endY) - 0.1;
    const h = Math.max(0.2, topY - baseY);
    out.push({
      id: `${id}_${i}`,
      sector,
      pos: {
        x: cx,
        y: baseY + h * 0.5,
        z: startZ + stepZ * (i + 0.5),
      },
      size: { x: width, y: h, z: Math.abs(stepZ) + 0.06 },
      mat,
    });
  }
  return out;
}

export const WORLD_BOXES: WorldBoxDef[] = [
  // =========================================================================
  // SECTOR 01 — PRODUCTION (z: +14 .. -26, x: -16 .. +16)
  // =========================================================================
  { id: 's1_floor', sector: 'sector1', pos: { x: 0, y: -0.5, z: -6 }, size: { x: 32, y: 1, z: 40 }, mat: 'concrete', castShadow: false },
  { id: 's1_ceil', sector: 'sector1', pos: { x: 0, y: 7.4, z: -6 }, size: { x: 32, y: 0.6, z: 40 }, mat: 'darkSteel', castShadow: false },
  { id: 's1_wall_S', sector: 'sector1', pos: { x: 0, y: 3.6, z: 14.4 }, size: { x: 33.6, y: 7.4, z: 0.8 }, mat: 'steel' },
  { id: 's1_wall_W', sector: 'sector1', pos: { x: -16.4, y: 3.6, z: -6 }, size: { x: 0.8, y: 7.4, z: 40 }, mat: 'steel' },
  { id: 's1_wall_E', sector: 'sector1', pos: { x: 16.4, y: 3.6, z: -6 }, size: { x: 0.8, y: 7.4, z: 40 }, mat: 'steel' },
  ...makePartitionWithDoor('s1_north', 'sector1', -26, 32, 7.2, 3.4, 3.2, 'steel'),

  // Entry Mezzanine Deck (top y=2.0)
  { id: 's1_mezz', sector: 'sector1', pos: { x: 0, y: 1.0, z: 10 }, size: { x: 32, y: 2.0, z: 8 }, mat: 'grate' },
  { id: 's1_mezz_rail_L', sector: 'sector1', pos: { x: 5, y: 2.45, z: 6.1 }, size: { x: 16, y: 0.9, z: 0.14 }, mat: 'hazard' },
  { id: 's1_mezz_rail_R', sector: 'sector1', pos: { x: -11, y: 2.45, z: 6.1 }, size: { x: 10, y: 0.9, z: 0.14 }, mat: 'hazard' },
  ...makeStairs('s1_stairs', 'sector1', -4.2, 6.0, 1.8, 3.4, 2.0, 0.0, 8, 'grate'),

  // Mezzanine Control Office (Factory Memory 1 room at x in [-16, -9], z in [6, 14], y=2.0)
  { id: 's1_mem_wall_E', sector: 'sector1', pos: { x: -9.0, y: 4.5, z: 11.8 }, size: { x: 0.4, y: 5.0, z: 4.4 }, mat: 'steel' },
  { id: 's1_mem_wall_N', sector: 'sector1', pos: { x: -12.5, y: 4.5, z: 6.2 }, size: { x: 7.0, y: 5.0, z: 0.4 }, mat: 'steel' },

  // Production Conveyor Lines A & B
  { id: 's1_conv_A', sector: 'sector1', pos: { x: -6.2, y: 0.48, z: -11 }, size: { x: 2.2, y: 0.96, z: 18 }, mat: 'darkSteel' },
  { id: 's1_conv_B', sector: 'sector1', pos: { x: 3.8, y: 0.48, z: -11 }, size: { x: 2.2, y: 0.96, z: 18 }, mat: 'darkSteel' },
  // Jammed crate block on Line A (disappears when shuntCleared)
  { id: 's1_jam_crate', sector: 'sector1', pos: { x: -6.2, y: 1.45, z: -16.5 }, size: { x: 1.4, y: 1.0, z: 1.4 }, mat: 'hazard', hideWhenFlag: 'shuntCleared' },

  // Overhead gantry crane pillars
  { id: 's1_pil_1', sector: 'sector1', pos: { x: -11, y: 3.6, z: -4 }, size: { x: 0.9, y: 7.2, z: 0.9 }, mat: 'darkSteel' },
  { id: 's1_pil_2', sector: 'sector1', pos: { x: -11, y: 3.6, z: -18 }, size: { x: 0.9, y: 7.2, z: 0.9 }, mat: 'darkSteel' },
  { id: 's1_gantry', sector: 'sector1', pos: { x: -1, y: 6.0, z: -11 }, size: { x: 22, y: 0.55, z: 1.1 }, mat: 'hazard' },

  // Supervisor Booth (x in [8.5, 16], z in [-15, -4]) with main door at z=-9.5 AND crouch vent at z=-4!
  { id: 's1_booth_W1', sector: 'sector1', pos: { x: 8.5, y: 2.1, z: -5.8 }, size: { x: 0.5, y: 4.2, z: 3.6 }, mat: 'steel' },
  { id: 's1_booth_W2', sector: 'sector1', pos: { x: 8.5, y: 2.1, z: -13.1 }, size: { x: 0.5, y: 4.2, z: 3.8 }, mat: 'steel' },
  { id: 's1_booth_N', sector: 'sector1', pos: { x: 12.25, y: 2.1, z: -15.0 }, size: { x: 7.5, y: 4.2, z: 0.5 }, mat: 'steel' },
  { id: 's1_booth_TOP', sector: 'sector1', pos: { x: 12.25, y: 4.2, z: -9.5 }, size: { x: 7.5, y: 0.4, z: 11.2 }, mat: 'darkSteel' },
  // South wall of booth has crouch vent duct (x in [11.2, 13.4], y in [0, 1.15])
  { id: 's1_booth_S1', sector: 'sector1', pos: { x: 9.85, y: 2.1, z: -4.0 }, size: { x: 2.7, y: 4.2, z: 0.5 }, mat: 'steel' },
  { id: 's1_booth_S2', sector: 'sector1', pos: { x: 14.7, y: 2.1, z: -4.0 }, size: { x: 2.6, y: 4.2, z: 0.5 }, mat: 'steel' },
  { id: 's1_booth_VENT_TOP', sector: 'sector1', pos: { x: 12.3, y: 2.7, z: -4.0 }, size: { x: 2.2, y: 3.0, z: 0.5 }, mat: 'hazard' },

  // Observation Shutter Alcove (West wall, reveals subterranean pod tunnel on Factory Memory 2)
  { id: 's1_obs_glass', sector: 'sector1', pos: { x: -15.6, y: 1.8, z: -11 }, size: { x: 0.15, y: 2.2, z: 8 }, mat: 'glass', solid: false },
  { id: 's1_obs_shutter', sector: 'sector1', pos: { x: -15.4, y: 1.8, z: -11 }, size: { x: 0.25, y: 2.3, z: 8.2 }, mat: 'darkSteel', hideWhenFlag: 'sequenceSolved' },

  // =========================================================================
  // SECTOR 02 — POWER DEPARTMENT (z: -26 .. -68, x: -18 .. +18)
  // =========================================================================
  { id: 's2_floor', sector: 'sector2', pos: { x: 0, y: -0.5, z: -47 }, size: { x: 36, y: 1, z: 42 }, mat: 'concrete', castShadow: false },
  { id: 's2_ceil', sector: 'sector2', pos: { x: 0, y: 8.6, z: -47 }, size: { x: 36, y: 0.6, z: 42 }, mat: 'darkSteel', castShadow: false },
  { id: 's2_wall_W', sector: 'sector2', pos: { x: -18.4, y: 4.2, z: -47 }, size: { x: 0.8, y: 8.8, z: 42 }, mat: 'steel' },
  { id: 's2_wall_E', sector: 'sector2', pos: { x: 18.4, y: 4.2, z: -47 }, size: { x: 0.8, y: 8.8, z: 42 }, mat: 'steel' },
  ...makePartitionWithDoor('s2_north', 'sector2', -68, 36, 8.6, 3.4, 3.2, 'steel'),

  // Upper Substation Catwalk (y=3.2, z in [-59.5, -43.5], x in [-13, +14])
  { id: 's2_catwalk', sector: 'sector2', pos: { x: 0.5, y: 3.05, z: -51.5 }, size: { x: 27, y: 0.3, z: 16 }, mat: 'grate' },
  { id: 's2_cat_rail', sector: 'sector2', pos: { x: -2, y: 3.65, z: -43.6 }, size: { x: 20, y: 0.9, z: 0.14 }, mat: 'hazard' },
  ...makeStairs('s2_stairs_down', 'sector2', -4.5, -59.5, -64.5, 3.6, 3.2, 0.0, 11, 'grate'),

  // Copper power busbars running overhead
  { id: 's2_bus_1', sector: 'sector2', pos: { x: -9, y: 6.2, z: -47 }, size: { x: 0.5, y: 0.5, z: 36 }, mat: 'copper' },
  { id: 's2_bus_2', sector: 'sector2', pos: { x: -7, y: 6.2, z: -47 }, size: { x: 0.5, y: 0.5, z: 36 }, mat: 'copper' },

  // Secret Archive Alcove under East Catwalk (x in [10, 18], z in [-59, -51], y=0)
  { id: 's2_sec_wall_N', sector: 'sector2', pos: { x: 14, y: 1.5, z: -59 }, size: { x: 8, y: 3.0, z: 0.4 }, mat: 'steel' },
  { id: 's2_sec_wall_S', sector: 'sector2', pos: { x: 14, y: 1.5, z: -51 }, size: { x: 8, y: 3.0, z: 0.4 }, mat: 'steel' },
  { id: 's2_sec_wall_W1', sector: 'sector2', pos: { x: 10, y: 1.5, z: -52.2 }, size: { x: 0.4, y: 3.0, z: 2.4 }, mat: 'steel' },
  { id: 's2_sec_wall_W2', sector: 'sector2', pos: { x: 10, y: 1.5, z: -57.8 }, size: { x: 0.4, y: 3.0, z: 2.4 }, mat: 'steel' },

  // =========================================================================
  // SECTOR 03 — RESEARCH DEPARTMENT (z: -68 .. -112, x: -18 .. +18)
  // =========================================================================
  { id: 's3_floor', sector: 'sector3', pos: { x: 0, y: -0.5, z: -90 }, size: { x: 36, y: 1, z: 44 }, mat: 'cleanroom', castShadow: false },
  { id: 's3_ceil', sector: 'sector3', pos: { x: 0, y: 6.4, z: -90 }, size: { x: 36, y: 0.6, z: 44 }, mat: 'cleanroom', castShadow: false },
  { id: 's3_wall_W', sector: 'sector3', pos: { x: -18.4, y: 3.2, z: -90 }, size: { x: 0.8, y: 6.6, z: 44 }, mat: 'cleanroom' },
  { id: 's3_wall_E', sector: 'sector3', pos: { x: 18.4, y: 3.2, z: -90 }, size: { x: 0.8, y: 6.6, z: 44 }, mat: 'cleanroom' },
  ...makePartitionWithDoor('s3_north', 'sector3', -112, 36, 6.4, 3.4, 3.2, 'cleanroom'),

  // Cleanroom glass lab bays on East & West
  { id: 's3_glass_W', sector: 'sector3', pos: { x: -11, y: 1.6, z: -89 }, size: { x: 0.15, y: 3.2, z: 22 }, mat: 'glass' },
  { id: 's3_glass_E', sector: 'sector3', pos: { x: 11, y: 1.6, z: -89 }, size: { x: 0.15, y: 3.2, z: 22 }, mat: 'glass' },
  // Lab center desk
  { id: 's3_desk', sector: 'sector3', pos: { x: 0, y: 0.5, z: -76 }, size: { x: 3.2, y: 1.0, z: 1.2 }, mat: 'darkSteel' },

  // =========================================================================
  // SECTOR 04 — CONTROL DEPARTMENT (z: -112 .. -154, x: -18 .. +18)
  // =========================================================================
  { id: 's4_floor', sector: 'sector4', pos: { x: 0, y: -0.5, z: -133 }, size: { x: 36, y: 1, z: 42 }, mat: 'darkSteel', castShadow: false },
  { id: 's4_ceil', sector: 'sector4', pos: { x: 0, y: 7.2, z: -133 }, size: { x: 36, y: 0.6, z: 42 }, mat: 'darkSteel', castShadow: false },
  { id: 's4_wall_W', sector: 'sector4', pos: { x: -18.4, y: 3.6, z: -133 }, size: { x: 0.8, y: 7.4, z: 42 }, mat: 'steel' },
  { id: 's4_wall_E', sector: 'sector4', pos: { x: 18.4, y: 3.6, z: -133 }, size: { x: 0.8, y: 7.4, z: 42 }, mat: 'steel' },
  ...makePartitionWithDoor('s4_north', 'sector4', -154, 36, 7.2, 3.6, 3.4, 'steel'),

  // Server rack rows
  { id: 's4_rack_W1', sector: 'sector4', pos: { x: -8, y: 1.6, z: -124 }, size: { x: 1.2, y: 3.2, z: 6.5 }, mat: 'darkSteel' },
  { id: 's4_rack_E1', sector: 'sector4', pos: { x: 8, y: 1.6, z: -124 }, size: { x: 1.2, y: 3.2, z: 6.5 }, mat: 'darkSteel' },
  { id: 's4_rack_W2', sector: 'sector4', pos: { x: -8, y: 1.6, z: -136 }, size: { x: 1.2, y: 3.2, z: 6.5 }, mat: 'darkSteel' },
  { id: 's4_rack_E2', sector: 'sector4', pos: { x: 8, y: 1.6, z: -136 }, size: { x: 1.2, y: 3.2, z: 6.5 }, mat: 'darkSteel' },

  // =========================================================================
  // FINAL SECTOR — THE TRUTH / CORE RESONATOR (z: -154 .. -198, y: -4.0)
  // =========================================================================
  ...makeStairs('s5_descent', 'sector5', 0, -154.0, -166.0, 4.4, 0.0, -4.0, 14, 'grate'),
  { id: 's5_floor', sector: 'sector5', pos: { x: 0, y: -4.5, z: -181 }, size: { x: 34, y: 1, z: 34 }, mat: 'concrete', castShadow: false },
  { id: 's5_wall_N', sector: 'sector5', pos: { x: 0, y: 3.0, z: -198.4 }, size: { x: 34, y: 15, z: 0.8 }, mat: 'steel' },
  { id: 's5_wall_W', sector: 'sector5', pos: { x: -17.4, y: 3.0, z: -176 }, size: { x: 0.8, y: 15, z: 44 }, mat: 'steel' },
  { id: 's5_wall_E', sector: 'sector5', pos: { x: 17.4, y: 3.0, z: -176 }, size: { x: 0.8, y: 15, z: 44 }, mat: 'steel' },
  // Skylight shutter (opens when loopBroken = true to let daylight flood the Core!)
  { id: 's5_skylight_L', sector: 'sector5', pos: { x: -8.5, y: 10.5, z: -181 }, size: { x: 17, y: 0.6, z: 34 }, mat: 'darkSteel', hideWhenFlag: 'loopBroken' },
  { id: 's5_skylight_R', sector: 'sector5', pos: { x: 8.5, y: 10.5, z: -181 }, size: { x: 17, y: 0.6, z: 34 }, mat: 'darkSteel', hideWhenFlag: 'loopBroken' },
  // Central Core plinth
  { id: 's5_plinth', sector: 'sector5', pos: { x: 0, y: -3.6, z: -181 }, size: { x: 4.5, y: 0.8, z: 4.5 }, mat: 'darkSteel' },
];

export const WORLD_DOORS: WorldDoorDef[] = [
  {
    id: 'D_S1_MEM',
    sector: 'sector1',
    pos: { x: -9.0, y: 3.6, z: 7.9 },
    size: { x: 0.35, y: 3.2, z: 3.2 },
    openOffset: { x: 0, y: 3.1, z: 0 },
    unlockFlag: 'powerGridRestored',
    lockedMessage: 'AUXILIARY LOCK — RESTORE SECTOR 02 POWER GRID',
    accent: 'amber',
  },
  {
    id: 'D_S1_BOOTH',
    sector: 'sector1',
    pos: { x: 8.5, y: 1.6, z: -9.4 },
    size: { x: 0.4, y: 3.2, z: 3.6 },
    openOffset: { x: 0, y: 3.1, z: 0 },
    unlockFlag: 'lineBActive',
    lockedMessage: 'SUPERVISOR DOOR UNPOWERED — ACTIVATE LINE B OR USE VENT DUCT',
    accent: 'amber',
  },
  {
    id: 'D_S1_EXIT',
    sector: 'sector1',
    pos: { x: 0, y: 1.6, z: -26 },
    size: { x: 3.4, y: 3.2, z: 0.5 },
    openOffset: { x: 0, y: 3.1, z: 0 },
    unlockFlag: 'bayGateUnlocked',
    lockedMessage: 'BULKHEAD SEALED — ENTER BAY PIN ON KEYPAD',
    accent: 'cyan',
    hasFrame: true,
  },
  {
    id: 'D_S2_SECRET',
    sector: 'sector2',
    pos: { x: 10.0, y: 1.5, z: -55.0 },
    size: { x: 0.4, y: 3.0, z: 3.2 },
    openOffset: { x: 0, y: 2.9, z: 0 },
    unlockFlag: 'architectVerified',
    lockedMessage: 'RESTRICTED RELAY ARCHIVE — REQUIRES CONTROL CLEARANCE',
    accent: 'amber',
  },
  {
    id: 'D_S2_EXIT',
    sector: 'sector2',
    pos: { x: 0, y: 1.6, z: -68 },
    size: { x: 3.4, y: 3.2, z: 0.5 },
    openOffset: { x: 0, y: 3.1, z: 0 },
    unlockFlag: 'powerGridRestored',
    lockedMessage: 'TRANSIT GATE OFFLINE — BALANCE 120 MW GRID ABOVE',
    accent: 'cyan',
    hasFrame: true,
  },
  {
    id: 'D_S3_EXIT',
    sector: 'sector3',
    pos: { x: 0, y: 1.6, z: -112 },
    size: { x: 3.4, y: 3.2, z: 0.5 },
    openOffset: { x: 0, y: 3.1, z: 0 },
    unlockFlag: 'sequenceSolved',
    lockedMessage: 'BIO-LOCK SEALED — CALIBRATE 4 RESONANCE PEDESTALS',
    accent: 'cyan',
    hasFrame: true,
  },
  {
    id: 'D_S4_EXIT',
    sector: 'sector4',
    pos: { x: 0, y: 1.7, z: -154 },
    size: { x: 3.6, y: 3.4, z: 0.5 },
    openOffset: { x: 0, y: 3.3, z: 0 },
    unlockFlag: 'architectVerified',
    lockedMessage: 'CORE DESCENT SEALED — AUTHORIZE AT DIRECTOR CONSOLE',
    accent: 'green',
    hasFrame: true,
  },
];

export const WORLD_PLATFORMS: WorldPlatformDef[] = [
  {
    id: 'MP_TURBINE',
    sector: 'sector2',
    start: { x: 11.5, y: -0.15, z: -41.6 },
    end: { x: 11.5, y: 3.05, z: -41.6 },
    size: { x: 3.4, y: 0.3, z: 3.4 },
    speed: 1.8,
    pauseTime: 1.1,
    activeFlag: 'turbineLiftActive',
  },
];

export const WORLD_INTERACTABLES: InteractableDef[] = [
  // === SECTOR 01 ===
  {
    id: 's1_desk_note',
    sector: 'sector1',
    pos: { x: 3.5, y: 2.0, z: 8.5 },
    kind: 'document',
    prompt: 'READ INTAKE CLIPBOARD',
    clueId: 's1_wake_note',
    prop: 'paper',
  },
  {
    id: 's1_line_b_switch',
    sector: 'sector1',
    pos: { x: 1.8, y: 0, z: -2.5 },
    kind: 'switch',
    prompt: 'POWER LINE B & BOOTH DOOR',
    prop: 'lever',
    accentColor: 0xf59e0b,
  },
  {
    id: 's1_booth_card',
    sector: 'sector1',
    pos: { x: 13.0, y: 0, z: -11.5 },
    kind: 'keycard',
    prompt: 'TAKE FOREMAN VANCE KEYCARD',
    clueId: 's1_vance_card',
    prop: 'card',
  },
  {
    id: 's1_booth_manifest',
    sector: 'sector1',
    pos: { x: 13.0, y: 0, z: -7.5 },
    kind: 'document',
    prompt: 'INSPECT CARGO DISPATCH LOG',
    clueId: 's1_manifest',
    prop: 'paper',
  },
  {
    id: 's1_shunt_valve',
    sector: 'sector1',
    pos: { x: -4.2, y: 0, z: -16.5 },
    kind: 'crate_valve',
    prompt: 'CLEAR JAMMED CAPSULE SHUNT',
    prop: 'valve',
    accentColor: 0xf59e0b,
  },
  {
    id: 's1_bay_keypad',
    sector: 'sector1',
    pos: { x: 2.6, y: 0, z: -24.5 },
    kind: 'keypad',
    prompt: 'BAY BULKHEAD KEYPAD',
    requireFlag: 'prodKeycard',
    requireMessage: 'REQUIRES FOREMAN KEYCARD (CHECK SUPERVISOR BOOTH)',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's1_secret_tape',
    sector: 'sector1',
    pos: { x: -12.5, y: 2.0, z: 10.0 },
    kind: 'secret',
    prompt: 'LISTEN TO VANCE’S PRIVATE TAPE',
    clueId: 's1_secret_tape',
    showWhenFlag: 'powerGridRestored',
    prop: 'tape',
    accentColor: 0x2bffa8,
  },

  // === SECTOR 02 ===
  {
    id: 's2_intake_term',
    sector: 'sector2',
    pos: { x: -3.5, y: 0, z: -30.5 },
    kind: 'terminal',
    prompt: 'READ SUBSTATION DIAGNOSTIC',
    clueId: 's2_grid_log',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's2_aux_switch',
    sector: 'sector2',
    pos: { x: 11.5, y: 0, z: -35.0 },
    kind: 'switch',
    prompt: 'ENABLE TURBINE MAINTENANCE LIFT',
    prop: 'lever',
    accentColor: 0xf59e0b,
  },
  {
    id: 's2_mara_tape',
    sector: 'sector2',
    pos: { x: 5.5, y: 3.2, z: -48.5 },
    kind: 'audiolog',
    prompt: 'PLAY MARA LIN AUDIO LOG',
    clueId: 's2_mara_audio',
    prop: 'tape',
    accentColor: 0xf59e0b,
  },
  {
    id: 's2_circuit_panel',
    sector: 'sector2',
    pos: { x: 0, y: 3.2, z: -56.5 },
    kind: 'circuit',
    prompt: 'OPEN 120 MW LOAD BALANCER',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's2_secret_box',
    sector: 'sector2',
    pos: { x: 14.5, y: 0, z: -55.0 },
    kind: 'secret',
    prompt: 'DECRYPT HIDDEN RELAY BLACKBOX',
    clueId: 's2_secret_blackbox',
    showWhenFlag: 'architectVerified',
    prop: 'terminal',
    accentColor: 0x2bffa8,
  },

  // === SECTOR 03 ===
  {
    id: 's3_whiteboard',
    sector: 'sector3',
    pos: { x: 0, y: 0, z: -76.0 },
    kind: 'document',
    prompt: 'READ SPECTROGRAPH NOTES',
    clueId: 's3_whiteboard',
    prop: 'paper',
  },
  {
    id: 's3_thorne_log',
    sector: 'sector3',
    pos: { x: 7.5, y: 0, z: -77.5 },
    kind: 'document',
    prompt: 'READ DR. THORNE’S BRIEF',
    clueId: 's3_thorne_log',
    prop: 'paper',
  },
  {
    id: 's3_ped_blue',
    sector: 'sector3',
    pos: { x: -6.5, y: 0, z: -83.0 },
    kind: 'pedestal',
    prompt: 'ACTIVATE PEDESTAL: BLUE',
    prop: 'pedestal',
    accentColor: 0x2563eb,
  },
  {
    id: 's3_ped_amber',
    sector: 'sector3',
    pos: { x: 6.5, y: 0, z: -83.0 },
    kind: 'pedestal',
    prompt: 'ACTIVATE PEDESTAL: AMBER',
    prop: 'pedestal',
    accentColor: 0xf59e0b,
  },
  {
    id: 's3_ped_cyan',
    sector: 'sector3',
    pos: { x: -6.5, y: 0, z: -96.0 },
    kind: 'pedestal',
    prompt: 'ACTIVATE PEDESTAL: CYAN',
    prop: 'pedestal',
    accentColor: 0x22d3ee,
  },
  {
    id: 's3_ped_white',
    sector: 'sector3',
    pos: { x: 6.5, y: 0, z: -96.0 },
    kind: 'pedestal',
    prompt: 'ACTIVATE PEDESTAL: WHITE',
    prop: 'pedestal',
    accentColor: 0xf8fafc,
  },
  {
    id: 's3_intercom_echo',
    sector: 'sector3',
    pos: { x: 0, y: 0, z: -106.5 },
    kind: 'audiolog',
    prompt: 'PLAY LAB INTERCOM ECHO',
    clueId: 's3_obs_clue',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },

  // === SECTOR 04 ===
  {
    id: 's4_node_prod',
    sector: 'sector4',
    pos: { x: -11.5, y: 0, z: -124.0 },
    kind: 'switch',
    prompt: 'SYNC PRODUCTION DATA NODE',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's4_node_pwr',
    sector: 'sector4',
    pos: { x: 11.5, y: 0, z: -124.0 },
    kind: 'switch',
    prompt: 'SYNC POWER DATA NODE',
    prop: 'terminal',
    accentColor: 0xf59e0b,
  },
  {
    id: 's4_node_res',
    sector: 'sector4',
    pos: { x: 0, y: 0, z: -131.0 },
    kind: 'switch',
    prompt: 'SYNC RESEARCH DATA NODE',
    clueId: 's4_crosslink_log',
    prop: 'terminal',
    accentColor: 0x2bffa8,
  },
  {
    id: 's4_cam_feed',
    sector: 'sector4',
    pos: { x: -5.5, y: 0, z: -141.0 },
    kind: 'terminal',
    prompt: 'INSPECT SECURITY ANOMALY FEED',
    clueId: 's4_security_cam',
    prop: 'terminal',
    accentColor: 0xf59e0b,
  },
  {
    id: 's4_director_file',
    sector: 'sector4',
    pos: { x: 5.5, y: 0, z: -141.0 },
    kind: 'document',
    prompt: 'ACCESS PERSONNEL FILE // SUBJECT 00',
    clueId: 's4_director_file',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's4_director_keypad',
    sector: 'sector4',
    pos: { x: 0, y: 0, z: -148.5 },
    kind: 'keypad',
    prompt: 'DIRECTOR OVERRIDE CONSOLE',
    requireFlag: 'controlNodesSynced',
    requireMessage: 'SYNC ALL 3 DEPARTMENT DATA NODES FIRST',
    prop: 'terminal',
    accentColor: 0x2bffa8,
  },

  // === FINAL SECTOR: THE TRUTH ===
  {
    id: 's5_protocol_term',
    sector: 'sector5',
    pos: { x: 0, y: -4.0, z: -169.5 },
    kind: 'terminal',
    prompt: 'READ CHRONO-RELEASE PROTOCOL',
    clueId: 's5_truth_manifest',
    prop: 'terminal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's5_pylon_1',
    sector: 'sector5',
    pos: { x: -7.5, y: -4.0, z: -177.0 },
    kind: 'switch',
    prompt: 'ALIGN PHASE PYLON I (PRODUCTION)',
    prop: 'pedestal',
    accentColor: 0xf59e0b,
  },
  {
    id: 's5_pylon_2',
    sector: 'sector5',
    pos: { x: 7.5, y: -4.0, z: -177.0 },
    kind: 'switch',
    prompt: 'ALIGN PHASE PYLON II (POWER)',
    prop: 'pedestal',
    accentColor: 0x38bdf8,
  },
  {
    id: 's5_pylon_3',
    sector: 'sector5',
    pos: { x: 0, y: -4.0, z: -190.5 },
    kind: 'switch',
    prompt: 'ALIGN PHASE PYLON III (RESEARCH)',
    prop: 'pedestal',
    accentColor: 0x2bffa8,
  },
  {
    id: 's5_core_lever',
    sector: 'sector5',
    pos: { x: 0, y: -4.0, z: -177.8 },
    kind: 'core_lever',
    prompt: 'EXECUTE LOOP//BREAK OVERRIDE',
    requireFlag: 'allPylonsAligned',
    requireMessage: 'ALIGN ALL 3 HARMONIC PHASE PYLONS AROUND THE CORE',
    prop: 'lever',
    accentColor: 0x2bffa8,
  },
];

export const WORLD_LIGHTS: LightDef[] = [
  // Sector 01
  { sector: 'sector1', pos: { x: 0, y: 5.5, z: 9 }, color: 0xffb86c, intensity: 1.7, distance: 26 },
  { sector: 'sector1', pos: { x: 0, y: 5.5, z: -12 }, color: 0xffb86c, intensity: 1.8, distance: 30 },
  { sector: 'sector1', pos: { x: -12.5, y: 5.0, z: 10 }, color: 0x38bdf8, intensity: 1.6, distance: 16, requireFlag: 'powerGridRestored' },
  { sector: 'sector1', pos: { x: 12, y: 3.4, z: -9.5 }, color: 0x7dd3fc, intensity: 1.3, distance: 14 },

  // Sector 02
  { sector: 'sector2', pos: { x: -8, y: 6.5, z: -42 }, color: 0xffa94d, intensity: 1.9, distance: 30 },
  { sector: 'sector2', pos: { x: 2, y: 6.5, z: -56 }, color: 0x38bdf8, intensity: 1.8, distance: 28 },

  // Sector 03
  { sector: 'sector3', pos: { x: 0, y: 5.4, z: -82 }, color: 0xe0f2fe, intensity: 2.0, distance: 30 },
  { sector: 'sector3', pos: { x: 0, y: 5.4, z: -98 }, color: 0x7dd3fc, intensity: 1.8, distance: 30 },

  // Sector 04
  { sector: 'sector4', pos: { x: 0, y: 5.8, z: -126 }, color: 0x38bdf8, intensity: 1.8, distance: 30 },
  { sector: 'sector4', pos: { x: 0, y: 5.8, z: -143 }, color: 0xf59e0b, intensity: 1.7, distance: 28 },

  // Final Sector
  { sector: 'sector5', pos: { x: 0, y: 4.0, z: -181 }, color: 0x38bdf8, intensity: 2.2, distance: 36 },
  { sector: 'sector5', pos: { x: 0, y: 7.5, z: -181 }, color: 0xfff5d6, intensity: 2.6, distance: 42, requireFlag: 'loopBroken' },
];
