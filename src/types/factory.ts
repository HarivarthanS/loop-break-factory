export type QualityPreset = 'low' | 'medium' | 'high';

export type SectorId = 'sector1' | 'sector2' | 'sector3' | 'sector4' | 'sector5';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface GameSettings {
  quality: QualityPreset;
  musicVolume: number;
  sfxVolume: number;
  cameraSensitivity: number;
  joystickSensitivity: number;
  hapticsEnabled: boolean;
  showTouchControls: 'auto' | 'always' | 'off';
}

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'medium',
  musicVolume: 0.5,
  sfxVolume: 0.85,
  cameraSensitivity: 1.0,
  joystickSensitivity: 1.0,
  hapticsEnabled: true,
  showTouchControls: 'auto',
};

export type ClueCategory = 'DOCUMENT' | 'AUDIO LOG' | 'TERMINAL' | 'SECRET';

export interface ClueDef {
  id: string;
  sector: SectorId;
  category: ClueCategory;
  title: string;
  subtitle: string;
  body: string;
  isSecret?: boolean;
}

export type BlockMaterialKind =
  | 'concrete'
  | 'steel'
  | 'darkSteel'
  | 'grate'
  | 'hazard'
  | 'cleanroom'
  | 'glass'
  | 'copper'
  | 'cyanGlow'
  | 'amberGlow';

export interface WorldBoxDef {
  id: string;
  sector: SectorId;
  pos: Vec3;
  size: Vec3;
  mat: BlockMaterialKind;
  solid?: boolean;
  castShadow?: boolean;
  showWhenFlag?: string;
  hideWhenFlag?: string;
}

export interface WorldDoorDef {
  id: string;
  sector: SectorId;
  pos: Vec3;
  size: Vec3;
  openOffset: Vec3;
  unlockFlag: string;
  lockedMessage: string;
  accent?: 'cyan' | 'amber' | 'green';
  hasFrame?: boolean;
  frameRotY?: number;
}

export interface WorldPlatformDef {
  id: string;
  sector: SectorId;
  start: Vec3;
  end: Vec3;
  size: Vec3;
  speed: number;
  pauseTime?: number;
  activeFlag: string;
}

export interface LadderDef {
  id: string;
  sector: SectorId;
  pos: Vec3; // base center x, y, z
  topY: number;
  facingYaw: number; // direction player faces when climbing
}

export type MachineKind =
  | 'press'
  | 'cnc'
  | 'welder'
  | 'compressor'
  | 'pump'
  | 'fan'
  | 'packager'
  | 'sorter'
  | 'inspector';

export type MachineOperatingState =
  | 'IDLE'
  | 'STARTING'
  | 'OPERATING'
  | 'PROCESSING'
  | 'PAUSED'
  | 'MALFUNCTION'
  | 'MAINTENANCE'
  | 'SHUTDOWN';

export interface MachineDef {
  id: string;
  sector: SectorId;
  kind: MachineKind;
  pos: Vec3;
  rotY?: number;
  requireFlag?: string;
  malfunctionUntilFlag?: string;
}

export type VehicleKind = 'forklift' | 'agv' | 'rail_carrier';

export interface VehicleRouteDef {
  id: string;
  sector: SectorId;
  kind: VehicleKind;
  waypoints: Vec3[];
  speed: number;
  requireFlag?: string;
}

export type AutomationAlertState = 'PATROL' | 'SUSPICIOUS' | 'TRACKING' | 'ALERT';

export interface InspectionDroneDef {
  id: string;
  sector: SectorId;
  waypoints: Vec3[];
  speed: number;
  detectionRadius: number;
}

export interface InteractableDef {
  id: string;
  sector: SectorId;
  pos: Vec3;
  radius?: number;
  kind:
    | 'terminal'
    | 'document'
    | 'audiolog'
    | 'keycard'
    | 'switch'
    | 'keypad'
    | 'circuit'
    | 'pedestal'
    | 'crate_valve'
    | 'core_lever'
    | 'secret'
    | 'telemetry';
  prompt: string;
  clueId?: string;
  requireFlag?: string;
  requireMessage?: string;
  prop?: 'terminal' | 'capsule' | 'paper' | 'tape' | 'card' | 'lever' | 'pedestal' | 'valve';
  accentColor?: number;
  rotY?: number;
  showWhenFlag?: string;
}

export interface LightDef {
  sector: SectorId;
  pos: Vec3;
  color: number;
  intensity: number;
  distance: number;
  requireFlag?: string;
}

export interface FactoryMemoryState {
  flags: Record<string, boolean>;
  discoveredClues: string[];
  pedestalOrder: string[];
  circuitBreakers: [boolean, boolean, boolean, boolean];
  currentSector: SectorId;
  gameCompleted: boolean;
}

export type AppScreen = 'loading' | 'menu' | 'settings' | 'credits' | 'playing';
