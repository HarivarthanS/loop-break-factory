# LOOP//BREAK — THE FACTORY

Atmospheric 3D first-person industrial exploration mystery game built with Three.js, TypeScript, WebGL, Web Audio API, and VoiceStudio-generated voice acting & industrial SFX.

## Overview

You awaken on an elevated catwalk inside **Sub-Level 09** with no memory of how you arrived, why the machinery is still cycling, or where the workers went. Explore five interconnected departments, uncover documents and voiced audio logs, solve environmental & circuit puzzles, and discover the truth behind **Project ITERATION** and **Subject 00**.

## Sectors & Progression

1. **Sector 01 — Production:** Restore Line B or crawl through the ventilation duct into the Supervisor Booth, recover Foreman Vance's keycard, clear the jammed Line A shunt valve, and decode the Bay Bulkhead PIN (`418`).
2. **Sector 02 — Power Department:** Energize the Turbine Maintenance Lift, reach the Upper Substation Catwalk, and balance the 4-breaker Load Panel to **120 MW**.
3. **Sector 03 — Research Department:** Investigate Dr. Thorne's cleanroom logs and calibrate the four **Resonance Pedestals** in spectrograph order (`BLUE → AMBER → CYAN → WHITE`).
4. **Sector 04 — Control Department:** Synchronize the three Department Data Nodes, inspect the timestamped surveillance anomaly feed & Subject 00 dossier, and enter the Architect Override (`0418`).
5. **Final Sector — The Truth:** Descend to the Core Resonator Chamber, align all three Harmonic Phase Pylons, and pull the **LOOP//BREAK Override Lever** to release Shift 44 from stasis and unseal the skylight shaft.

## Factory Memory & Secrets

- Restoring Power in Sector 02 illuminates Sector 01's locked Mezzanine Control Office (`Vance's Private Tape` secret).
- Calibrating Research in Sector 03 unseals the Sector 01 Observation Shutter revealing the subterranean capsule transport line.
- Authorizing Control in Sector 04 unlocks the Sector 02 Restricted Relay Archive (`Hidden Relay Blackbox` secret).
- Discovered sectors remain accessible via **Dossier → Sector Transit** for optional exploration without tedious backtracking.

## Controls

- **Mobile Touch:** Left floating virtual joystick (Walk/Run), Right touch drag (Look), `USE` (Interact/Inspect), `JUMP`, `VENT` (Crouch), `RUN` toggle, `DOSSIER`.
- **Desktop Keyboard & Mouse:** Click viewport for Pointer Lock mouse look, `WASD` move, `Shift` sprint, `C`/`Ctrl` crouch, `E`/`Click` interact, `Space` jump, `Tab`/`J` dossier, `Esc` pause.

## Commands

```bash
npm install
npm run generate-assets   # Generates compact industrial .glb models
/home/antigravity/VoiceStudio/.venv/bin/python scripts/generate-voicestudio-audio.py  # Synthesizes & masters VoiceStudio voices/SFX
npm run dev               # Local dev server
npm test                  # Vitest suite (navigation, puzzles, Factory Memory, storage/platform)
npm run build             # Type-check, build dist/, and report bundle size
```

## CrazyGames & Offline Architecture

- **100% Standalone & Offline:** Core gameplay runs completely independently with zero mandatory server or SDK dependency (`StandaloneAdapter`).
- **Optional Full Launch Integration:** `PlatformAdapter` automatically bridges to `window.CrazyGames.SDK` if present without polluting core gameplay.
- **Initial Download Budget:** Production `dist/` measures **1.533 MB raw / 0.925 MB gzipped / 0.881 MB brotli** (well under 20 MB CrazyGames limit).
