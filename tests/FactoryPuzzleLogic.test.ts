import { describe, expect, it } from 'vitest';
import {
  BREAKER_VALUES,
  EXPECTED_PEDESTALS,
  FactoryPuzzleLogic,
  TARGET_MEGAWATTS,
} from '../src/gameplay/FactoryPuzzleLogic';
import { WORLD_INTERACTABLES } from '../src/gameplay/factoryWorldData';

const byId = (id: string) => WORLD_INTERACTABLES.find((i) => i.id === id)!;

describe('FactoryPuzzleLogic & Factory Memory Progression', () => {
  it('completes full 5-sector mystery progression and Factory Memory unlocks', () => {
    const logic = new FactoryPuzzleLogic();

    // Sector 01: Production
    expect(logic.interact(byId('s1_desk_note')).type).toBe('clue');
    expect(logic.interact(byId('s1_bay_keypad')).type).toBe('toast'); // locked without keycard
    expect(logic.interact(byId('s1_line_b_switch')).type).toBe('toast');
    expect(logic.state.flags.lineBActive).toBe(true);

    expect(logic.interact(byId('s1_booth_card')).type).toBe('clue');
    expect(logic.state.flags.prodKeycard).toBe(true);
    expect(logic.interact(byId('s1_booth_manifest')).type).toBe('clue');

    // Still jammed until shunt cleared
    const blockedRes = logic.interact(byId('s1_bay_keypad'));
    expect(blockedRes.type).toBe('toast');

    logic.interact(byId('s1_shunt_valve'));
    expect(logic.state.flags.shuntCleared).toBe(true);
    expect(logic.interact(byId('s1_bay_keypad')).type).toBe('open_keypad');

    expect(logic.submitKeypad('s1_bay_keypad', '000').ok).toBe(false);
    expect(logic.submitKeypad('s1_bay_keypad', '418').ok).toBe(true);
    expect(logic.state.flags.bayGateUnlocked).toBe(true);

    // Sector 02: Power Department (120 MW Circuit Load Balancer)
    logic.interact(byId('s2_aux_switch'));
    expect(logic.state.flags.turbineLiftActive).toBe(true);
    expect(logic.interact(byId('s2_circuit_panel')).type).toBe('open_circuit');

    // 45 + 35 + 40 = 120 MW (indices 0, 1, 3)
    expect(BREAKER_VALUES[0] + BREAKER_VALUES[1] + BREAKER_VALUES[3]).toBe(TARGET_MEGAWATTS);
    expect(logic.toggleCircuitBreaker(0).balanced).toBe(false);
    expect(logic.toggleCircuitBreaker(1).balanced).toBe(false);
    expect(logic.toggleCircuitBreaker(2).balanced).toBe(false); // 105 MW
    expect(logic.toggleCircuitBreaker(2).balanced).toBe(false); // toggle off -> 80 MW
    expect(logic.toggleCircuitBreaker(3).balanced).toBe(true);  // 120 MW!
    expect(logic.state.flags.powerGridRestored).toBe(true);

    // Factory Memory 1: Secret Tape in Sector 01 Mezzanine is now accessible
    const secret1 = logic.interact(byId('s1_secret_tape'));
    expect(secret1.type).toBe('clue');
    if (secret1.type === 'clue') expect(secret1.clue.isSecret).toBe(true);

    // Sector 03: Research Department (4-Pedestal Sequence + mismatch reset)
    logic.interact(byId('s3_ped_amber')); // wrong first step
    expect(logic.state.pedestalOrder).toHaveLength(0);

    for (const p of EXPECTED_PEDESTALS) {
      logic.interact(byId(p));
    }
    expect(logic.state.flags.sequenceSolved).toBe(true);

    // Sector 04: Control Department (3-Node Sync + Director Keypad 0418)
    expect(logic.interact(byId('s4_director_keypad')).type).toBe('toast'); // nodes not synced yet
    logic.interact(byId('s4_node_prod'));
    logic.interact(byId('s4_node_pwr'));
    logic.interact(byId('s4_node_res'));
    expect(logic.state.flags.controlNodesSynced).toBe(true);

    expect(logic.interact(byId('s4_director_keypad')).type).toBe('open_keypad');
    expect(logic.submitKeypad('s4_director_keypad', '1234').ok).toBe(false);
    expect(logic.submitKeypad('s4_director_keypad', '0418').ok).toBe(true);
    expect(logic.state.flags.architectVerified).toBe(true);

    // Factory Memory 3: Secret Relay Blackbox in Sector 02 is now unlocked
    const secret2 = logic.interact(byId('s2_secret_box'));
    expect(secret2.type).toBe('clue');
    if (secret2.type === 'clue') expect(secret2.clue.isSecret).toBe(true);

    // Final Sector: The Truth (3 Phase Pylons + Core Lever)
    expect(logic.interact(byId('s5_core_lever')).type).toBe('toast');
    logic.interact(byId('s5_pylon_1'));
    logic.interact(byId('s5_pylon_2'));
    logic.interact(byId('s5_pylon_3'));
    expect(logic.state.flags.allPylonsAligned).toBe(true);

    const finale = logic.interact(byId('s5_core_lever'));
    expect(finale.type).toBe('finale');
    if (finale.type === 'finale') {
      expect(finale.secretsCount).toBe(2);
    }
    expect(logic.state.flags.loopBroken).toBe(true);
    expect(logic.state.gameCompleted).toBe(true);
  });
});
