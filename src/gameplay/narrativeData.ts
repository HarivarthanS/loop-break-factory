import { ClueDef } from '../types/factory';

export const CLUE_DATABASE: Record<string, ClueDef> = {
  // === SECTOR 01: PRODUCTION ===
  s1_wake_note: {
    id: 's1_wake_note',
    sector: 'sector1',
    category: 'DOCUMENT',
    title: 'SHIFT 44 // INTAKE CLIPBOARD',
    subtitle: 'Entry Mezzanine — Desk Memo',
    body: 'Tag ID: OP-00. Automated conveyors are still running at 40% throughput despite zero human clock-ins for 1,412 days. Line B emergency trip was pulled from the inside. Look for Foreman Vance’s keycard inside the Supervisor Booth.',
  },
  s1_manifest: {
    id: 's1_manifest',
    sector: 'sector1',
    category: 'DOCUMENT',
    title: 'CARGO DISPATCH LOG #418',
    subtitle: 'Supervisor Booth — Shipping Manifest',
    body: 'Batch 418 units sealed and routed south toward Research Cleanroom (NOT the surface loading dock). Bay Gate Override PIN updated per protocol: 4-1-8. Why are the canisters warm to the touch?',
  },
  s1_vance_card: {
    id: 's1_vance_card',
    sector: 'sector1',
    category: 'TERMINAL',
    title: 'FOREMAN KEYCARD ACQUIRED',
    subtitle: 'R. Vance — Production Lead',
    body: 'Access Token L1 verified. A sticky note on the back reads: "Doors on Line A opened three seconds BEFORE I walked up to them today. Check the jammed shunt valve on Line A before trying the Bay Keypad."',
  },
  s1_secret_tape: {
    id: 's1_secret_tape',
    sector: 'sector1',
    category: 'SECRET',
    title: 'VANCE’S PRIVATE RECORDING',
    subtitle: 'Sector 01 Mezzanine (Power Memory)',
    isSecret: true,
    body: '[AUDIO TRANSCRIPT]: "They told us we were building cryogenic shipping pods. Look at the serial numbers—mine is stamped with tomorrow’s date. If anyone finds this after the blackout, don’t trust the exit signs. The Director locked herself in Sub-Level 9."',
  },
  s1_telemetry_anomaly: {
    id: 's1_telemetry_anomaly',
    sector: 'sector1',
    category: 'TERMINAL',
    title: 'AUTOMATED LINE TELEMETRY',
    subtitle: 'Production Intake Terminal',
    body: 'Continuous assembly active despite zero active shift rosters. Inspection Scanners report recurring unauthorized biometric resonances on outgoing units. Routing order stamped: INTERNAL TRANSFER — RESEARCH CLEANROOM.',
  },
  s1_warehouse_mystery: {
    id: 's1_warehouse_mystery',
    sector: 'sector1',
    category: 'TERMINAL',
    title: 'SHIPPING LEDGER DISCREPANCY',
    subtitle: 'East Distribution Center',
    body: 'Automated forklifts and AGVs have stacked pallets in Bay 04 for 1,412 consecutive days—yet External Freight Dispatch logs ZERO surface shipments. Every finished capsule is secretly redirected underground.',
  },

  // === SECTOR 02: POWER DEPARTMENT ===
  s2_grid_log: {
    id: 's2_grid_log',
    sector: 'sector2',
    category: 'TERMINAL',
    title: 'SUBSTATION DIAGNOSTIC 09',
    subtitle: 'Turbine Hall Intake Console',
    body: 'Grid Bus offline. Core Resonator below Research continues drawing 120 MW parasitic load via backup capacitors. Restore exact 120 MW balance on the Upper Substation Catwalk to unlock the Transit Gate and auxiliary lighting.',
  },
  s2_mara_audio: {
    id: 's2_mara_audio',
    sector: 'sector2',
    category: 'AUDIO LOG',
    title: 'TECH MARA LIN // TAPE 02',
    subtitle: 'Turbine Control Desk',
    body: '[AUDIO TRANSCRIPT]: "Three breakers were deliberately tripped to starve the Core, yet the turbines keep spinning on residual backfeed. Wait—someone used my badge at 03:14 AM while I was locked inside Breakroom B. It looked like... the Director."',
  },
  s2_secret_blackbox: {
    id: 's2_secret_blackbox',
    sector: 'sector2',
    category: 'SECRET',
    title: 'HIDDEN RELAY BLACKBOX',
    subtitle: 'Substation Crawlspace (Control Memory)',
    isSecret: true,
    body: 'Encrypted power routing table: All 120 MW feeds a localized temporal containment field housing 48 crew stasis cradles. The factory didn’t lose its workers—it preserved them.',
  },

  // === SECTOR 03: RESEARCH DEPARTMENT ===
  s3_whiteboard: {
    id: 's3_whiteboard',
    sector: 'sector3',
    category: 'DOCUMENT',
    title: 'SPECTROGRAPH CALIBRATION NOTE',
    subtitle: 'Cleanroom Lab Whiteboard',
    body: 'PROJECT ITERATION — Containment Airlock Sequence. Activate the four Resonance Pedestals in strict harmonic order: 1) BLUE (West-North) → 2) AMBER (East-North) → 3) CYAN (West-South) → 4) WHITE (East-South).',
  },
  s3_thorne_log: {
    id: 's3_thorne_log',
    sector: 'sector3',
    category: 'DOCUMENT',
    title: 'DR. ARIS THORNE // MEDICAL BRIEF',
    subtitle: 'Cleanroom Capsule Bay',
    body: 'The "Echo Shells" manufactured in Production are neural-temporal anchors. Every employee of Shift 44 entered stasis willingly to outlast the atmospheric collapse—until Cycle 412 introduced memory erasure during wake-up.',
  },
  s3_obs_clue: {
    id: 's3_obs_clue',
    sector: 'sector3',
    category: 'AUDIO LOG',
    title: 'LAB INTERCOM // ECHO 418',
    subtitle: 'Bio-Lock Vestibule',
    body: '[SYNTH VOICE]: "Observation Shutter 01 unsealed. Production Line canisters confirmed as Stasis Cradles. Subject 00 vitals recognized—proceeding to Control Department."',
  },

  // === SECTOR 04: CONTROL DEPARTMENT ===
  s4_security_cam: {
    id: 's4_security_cam',
    sector: 'sector4',
    category: 'TERMINAL',
    title: 'SURVEILLANCE ANOMALY FEED',
    subtitle: 'Control Security Matrix',
    body: 'LOG 04:18:02 — Camera S1-North records Subject OP-00 walking through Production Hall BEFORE the current wakeup timestamp. Time inside Sub-Level 9 is looping every time the Resonator fails to receive manual shutdown.',
  },
  s4_director_file: {
    id: 's4_director_file',
    sector: 'sector4',
    category: 'DOCUMENT',
    title: 'PERSONNEL FILE // SUBJECT 00',
    subtitle: 'Director’s Terminal Archive',
    body: 'NAME: Elena Kael (Badge #00). ROLE: Chief Systems Architect. STATUS: Voluntarily entered Iteration #418 to debug the Loop-Break interlock from inside. Override Key: Badge (0) + Current Iteration (418) = 0418.',
  },
  s4_crosslink_log: {
    id: 's4_crosslink_log',
    sector: 'sector4',
    category: 'TERMINAL',
    title: 'MAINFRAME SYNC REPORT',
    subtitle: 'Server Atrium',
    body: 'Production, Power, and Research nodes synchronized. Emergency maintenance bypass doors unlocked across all upper sectors. Core Descent Ramp open.',
  },

  // === FINAL SECTOR: THE TRUTH ===
  s5_truth_manifest: {
    id: 's5_truth_manifest',
    sector: 'sector5',
    category: 'TERMINAL',
    title: 'CHRONO-RELEASE PROTOCOL',
    subtitle: 'Core Resonator Chamber',
    body: 'You built this loop to keep Shift 44 alive while the surface stabilized—and wiped your own memory each cycle whenever an iteration failed to reach the Core. Align all three Phase Pylons and pull the Loop-Break Lever to wake the crew and open the surface shaft.',
  },
};

export function getAllCluesList(): ClueDef[] {
  return Object.values(CLUE_DATABASE);
}
