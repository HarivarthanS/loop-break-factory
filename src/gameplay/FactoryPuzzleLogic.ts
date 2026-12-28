import { ClueDef, FactoryMemoryState, InteractableDef, SectorId } from '../types/factory';
import { CLUE_DATABASE } from './narrativeData';

export type InteractionResult =
  | { type: 'none' }
  | { type: 'toast'; message: string; sfx: 'chime' | 'locked' | 'power' | 'finale' }
  | { type: 'clue'; clue: ClueDef; toast?: string }
  | { type: 'open_keypad'; keypadId: 's1_bay_keypad' | 's4_director_keypad'; title: string; subtitle: string }
  | { type: 'open_circuit' }
  | { type: 'telemetry'; clue?: ClueDef }
  | { type: 'finale'; cluesCount: number; secretsCount: number };

export const BREAKER_VALUES = [45, 35, 25, 40] as const;
export const TARGET_MEGAWATTS = 120;
export const EXPECTED_PEDESTALS = ['s3_ped_blue', 's3_ped_amber', 's3_ped_cyan', 's3_ped_white'] as const;

export function createInitialFactoryState(): FactoryMemoryState {
  return {
    flags: {},
    discoveredClues: [],
    pedestalOrder: [],
    circuitBreakers: [false, false, false, false],
    currentSector: 'sector1',
    gameCompleted: false,
  };
}

export class FactoryPuzzleLogic {
  public state: FactoryMemoryState;

  constructor(initial?: FactoryMemoryState) {
    this.state = initial ?? createInitialFactoryState();
  }

  public unlockClue(clueId: string): { clue: ClueDef; isNew: boolean } | null {
    const clue = CLUE_DATABASE[clueId];
    if (!clue) return null;
    const isNew = !this.state.discoveredClues.includes(clueId);
    if (isNew) {
      this.state.discoveredClues.push(clueId);
    }
    return { clue, isNew };
  }

  public getCurrentObjective(sector: SectorId): string {
    const f = this.state.flags;
    if (sector === 'sector1') {
      if (!f.prodKeycard) return 'Find Foreman Vance’s Keycard inside the Supervisor Booth (door or crouch vent).';
      if (!f.shuntCleared) return 'Clear the jammed Capsule Shunt on Conveyor Line A before unlocking the North Bulkhead.';
      if (!f.bayGateUnlocked) return 'Enter the 3-digit Dispatch PIN on the North Bulkhead Keypad.';
      return 'Proceed north through the Bulkhead into Sector 02 — Power Department.';
    }
    if (sector === 'sector2') {
      if (!f.turbineLiftActive) return 'Enable the Turbine Maintenance Lift to reach the Upper Substation Catwalk.';
      if (!f.powerGridRestored) return 'Balance the Substation Load Panel to exactly 120 MW.';
      return 'Descend the north stairs and enter Sector 03 — Research Department.';
    }
    if (sector === 'sector3') {
      if (!f.sequenceSolved) return 'Read the Spectrograph Notes and activate all 4 Resonance Pedestals in exact order.';
      return 'Proceed north through the Bio-Lock into Sector 04 — Control Department.';
    }
    if (sector === 'sector4') {
      if (!f.controlNodesSynced) return 'Synchronize all 3 Department Data Nodes (Production, Power, Research).';
      if (!f.architectVerified) return 'Investigate Subject 00 records and enter the Override Code at the Director Console.';
      return 'Descend the north ramp into the Core Resonator Chamber.';
    }
    if (!f.allPylonsAligned) return 'Align all 3 Harmonic Phase Pylons surrounding the Core Resonator.';
    if (!f.loopBroken) return 'Pull the central LOOP//BREAK Override Lever to free Shift 44.';
    return 'Containment Loop broken. Explore freely or return to surface.';
  }

  public interact(def: InteractableDef): InteractionResult {
    const f = this.state.flags;

    if (def.requireFlag && !f[def.requireFlag]) {
      return {
        type: 'toast',
        message: def.requireMessage ?? 'LOCKED — ACCESS REQUIREMENTS NOT MET',
        sfx: 'locked',
      };
    }

    switch (def.id) {
      case 's1_line_b_switch': {
        f.lineBActive = true;
        return {
          type: 'toast',
          message: 'LINE B CONVEYOR ACTIVE — SUPERVISOR DOOR UNLOCKED',
          sfx: 'power',
        };
      }
      case 's1_booth_card': {
        f.prodKeycard = true;
        const c = this.unlockClue('s1_vance_card')!;
        return { type: 'clue', clue: c.clue, toast: 'KEYCARD ACQUIRED' };
      }
      case 's1_shunt_valve': {
        f.shuntCleared = true;
        return {
          type: 'toast',
          message: 'LINE A SHUNT CLEARED — BAY KEYPAD AUTHORIZED',
          sfx: 'power',
        };
      }
      case 's1_bay_keypad': {
        if (!f.shuntCleared) {
          return {
            type: 'toast',
            message: 'CONVEYOR JAMMED — CLEAR LINE A SHUNT VALVE FIRST',
            sfx: 'locked',
          };
        }
        if (f.bayGateUnlocked) {
          return { type: 'toast', message: 'NORTH BULKHEAD ALREADY OPEN', sfx: 'chime' };
        }
        return {
          type: 'open_keypad',
          keypadId: 's1_bay_keypad',
          title: 'BAY BULKHEAD KEYPAD',
          subtitle: 'ENTER 3-DIGIT DISPATCH PIN (CHECK SUPERVISOR MANIFEST)',
        };
      }
      case 's2_aux_switch': {
        f.turbineLiftActive = true;
        return {
          type: 'toast',
          message: 'MAINTENANCE LIFT ENERGIZED — RIDE TO UPPER CATWALK',
          sfx: 'power',
        };
      }
      case 's2_circuit_panel': {
        return { type: 'open_circuit' };
      }
      case 's3_ped_blue':
      case 's3_ped_amber':
      case 's3_ped_cyan':
      case 's3_ped_white': {
        return this.handlePedestal(def.id);
      }
      case 's4_node_prod':
      case 's4_node_pwr':
      case 's4_node_res': {
        f[def.id] = true;
        if (f.s4_node_prod && f.s4_node_pwr && f.s4_node_res) {
          f.controlNodesSynced = true;
          if (def.clueId) this.unlockClue(def.clueId);
          return {
            type: 'toast',
            message: 'ALL 3 NODES SYNCED — DIRECTOR OVERRIDE ONLINE',
            sfx: 'power',
          };
        }
        if (def.clueId) {
          const c = this.unlockClue(def.clueId)!;
          return { type: 'clue', clue: c.clue, toast: 'DATA NODE SYNCHRONIZED' };
        }
        return { type: 'toast', message: 'DEPARTMENT DATA NODE SYNCHRONIZED', sfx: 'chime' };
      }
      case 's4_director_keypad': {
        if (f.architectVerified) {
          return { type: 'toast', message: 'CORE DESCENT ALREADY AUTHORIZED', sfx: 'chime' };
        }
        return {
          type: 'open_keypad',
          keypadId: 's4_director_keypad',
          title: 'DIRECTOR OVERRIDE // SUBJECT 00',
          subtitle: 'ENTER 4-DIGIT ARCHITECT KEY (BADGE + ITERATION)',
        };
      }
      case 's5_pylon_1':
      case 's5_pylon_2':
      case 's5_pylon_3': {
        f[def.id] = true;
        const count = [f.s5_pylon_1, f.s5_pylon_2, f.s5_pylon_3].filter(Boolean).length;
        if (count === 3) {
          f.allPylonsAligned = true;
          return {
            type: 'toast',
            message: 'ALL 3 PHASE PYLONS ALIGNED — PULL CENTRAL LOOP-BREAK LEVER',
            sfx: 'power',
          };
        }
        return { type: 'toast', message: `PHASE PYLON ALIGNED (${count}/3)`, sfx: 'chime' };
      }
      case 's5_core_lever': {
        f.loopBroken = true;
        this.state.gameCompleted = true;
        const cluesCount = this.state.discoveredClues.length;
        const secretsCount = this.state.discoveredClues.filter((id) => CLUE_DATABASE[id]?.isSecret).length;
        return { type: 'finale', cluesCount, secretsCount };
      }
      default: {
        if (def.kind === 'telemetry') {
          const c = def.clueId ? this.unlockClue(def.clueId) : null;
          return { type: 'telemetry', clue: c?.clue };
        }
        if (def.clueId) {
          const res = this.unlockClue(def.clueId);
          if (res) {
            return { type: 'clue', clue: res.clue };
          }
        }
        return { type: 'none' };
      }
    }
  }

  private handlePedestal(pedId: string): InteractionResult {
    if (this.state.flags.sequenceSolved) {
      return { type: 'toast', message: 'RESONANCE SEQUENCE ALREADY LOCKED', sfx: 'chime' };
    }
    const nextIdx = this.state.pedestalOrder.length;
    if (EXPECTED_PEDESTALS[nextIdx] === pedId) {
      this.state.pedestalOrder.push(pedId);
      if (this.state.pedestalOrder.length === EXPECTED_PEDESTALS.length) {
        this.state.flags.sequenceSolved = true;
        return {
          type: 'toast',
          message: 'RESONANCE LOCKED — BIO-LOCK & SECTOR 01 SHUTTER OPENED',
          sfx: 'power',
        };
      }
      return {
        type: 'toast',
        message: `RESONANCE CALIBRATED (${this.state.pedestalOrder.length}/4)`,
        sfx: 'chime',
      };
    } else {
      this.state.pedestalOrder = [];
      return {
        type: 'toast',
        message: 'HARMONIC MISMATCH — SEQUENCE RESET (CHECK SPECTROGRAPH NOTE)',
        sfx: 'locked',
      };
    }
  }

  public submitKeypad(
    keypadId: 's1_bay_keypad' | 's4_director_keypad',
    code: string
  ): { ok: boolean; message: string } {
    const clean = code.trim();
    if (keypadId === 's1_bay_keypad') {
      if (clean === '418') {
        this.state.flags.bayGateUnlocked = true;
        return { ok: true, message: 'PIN 418 ACCEPTED — BULKHEAD UNSEALED' };
      }
      return { ok: false, message: 'INVALID PIN — CHECK SUPERVISOR CARGO LOG' };
    }
    if (clean === '0418') {
      this.state.flags.architectVerified = true;
      return { ok: true, message: 'ARCHITECT ELENA KAEL VERIFIED — CORE DESCENT & SECRET RELAYS OPEN' };
    }
    return { ok: false, message: 'INVALID KEY — CHECK PERSONNEL FILE & SECURITY FEED' };
  }

  public toggleCircuitBreaker(index: number): { totalMw: number; balanced: boolean } {
    if (index >= 0 && index < 4) {
      this.state.circuitBreakers[index] = !this.state.circuitBreakers[index];
    }
    const totalMw = this.getCircuitTotalMw();
    const balanced = totalMw === TARGET_MEGAWATTS;
    if (balanced) {
      this.state.flags.powerGridRestored = true;
    }
    return { totalMw, balanced };
  }

  public getCircuitTotalMw(): number {
    let sum = 0;
    for (let i = 0; i < 4; i++) {
      if (this.state.circuitBreakers[i]) sum += BREAKER_VALUES[i];
    }
    return sum;
  }

  public getUnlockedSectors(): SectorId[] {
    const f = this.state.flags;
    const out: SectorId[] = ['sector1'];
    if (f.bayGateUnlocked) out.push('sector2');
    if (f.powerGridRestored) out.push('sector3');
    if (f.sequenceSolved) out.push('sector4');
    if (f.architectVerified) out.push('sector5');
    return out;
  }
}
