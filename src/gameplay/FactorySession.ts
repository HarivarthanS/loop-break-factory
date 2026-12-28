import { AssetManager } from '../engine/AssetManager';
import { AudioEngine, VoiceAssetId } from '../engine/AudioEngine';
import { FirstPersonCamera } from '../engine/FirstPersonCamera';
import { FirstPersonController } from '../engine/FirstPersonController';
import { PhysicsWorld } from '../engine/PhysicsWorld';
import { RendererPipeline } from '../engine/RendererPipeline';
import { TouchInputManager } from '../input/TouchInputManager';
import { PlatformAdapter } from '../platform/PlatformAdapter';
import { StorageManager } from '../platform/StorageManager';
import { ClueDef, SectorId } from '../types/factory';
import { FactoryPuzzleLogic, InteractionResult } from './FactoryPuzzleLogic';
import { FactoryWorld } from './FactoryWorld';
import { SECTOR_INFO } from './factoryWorldData';

export interface HudState {
  sectorCode: string;
  sectorName: string;
  objective: string;
  interactPrompt: string | null;
  crouching: boolean;
  cluesCount: number;
  unlockedSectors: SectorId[];
  toast: string | null;
}

export interface SessionCallbacks {
  onHud: (hud: HudState) => void;
  onClueModal: (clue: ClueDef) => void;
  onKeypadModal: (id: 's1_bay_keypad' | 's4_director_keypad', title: string, subtitle: string) => void;
  onCircuitModal: () => void;
  onFinaleModal: (cluesCount: number, secretsCount: number) => void;
  onPausedChanged: (paused: boolean) => void;
}

const FIXED_DT = 1 / 60;

export class FactorySession {
  private pipeline: RendererPipeline;
  private assets: AssetManager;
  private audio: AudioEngine;
  private storage: StorageManager;
  private platform: PlatformAdapter;
  private input: TouchInputManager;
  private callbacks: SessionCallbacks;

  private physics = new PhysicsWorld();
  private world = new FactoryWorld();
  private player = new FirstPersonController();
  private camera = new FirstPersonCamera();
  public logic: FactoryPuzzleLogic;

  private running = false;
  private paused = false;
  private modalOpen = false;
  private accumulator = 0;
  private lastRafTime = 0;
  private simTime = 0;
  private lastHudEmit = 0;
  private rafId: number | null = null;

  private lastSector: SectorId = 'sector1';
  private announcedSectors = new Set<SectorId>();
  private activePrompt: string | null = null;
  private toast: string | null = null;
  private toastTimer = 0;

  constructor(
    pipeline: RendererPipeline,
    assets: AssetManager,
    audio: AudioEngine,
    storage: StorageManager,
    platform: PlatformAdapter,
    input: TouchInputManager,
    callbacks: SessionCallbacks
  ) {
    this.pipeline = pipeline;
    this.assets = assets;
    this.audio = audio;
    this.storage = storage;
    this.platform = platform;
    this.input = input;
    this.callbacks = callbacks;

    this.logic = new FactoryPuzzleLogic(this.storage.getFactoryState());
    this.pipeline.scene.add(this.world.root);
    this.world.build(this.assets, this.physics);
    this.applySettings();
  }

  public applySettings(): void {
    const s = this.storage.getSettings();
    this.pipeline.applyQuality(s.quality);
    this.audio.setVolumes(s.musicVolume, s.sfxVolume);
    this.camera.setSensitivity(s.cameraSensitivity);
    this.input.setSensitivity(s.joystickSensitivity);
  }

  private announceSector(sector: SectorId, force = false): void {
    if (!force && this.announcedSectors.has(sector)) return;
    this.announcedSectors.add(sector);
    const voiceMap: Record<SectorId, VoiceAssetId> = {
      sector1: 'pa_wakeup',
      sector2: 'pa_sector2',
      sector3: 'pa_sector3',
      sector4: 'pa_sector4',
      sector5: 'pa_sector5',
    };
    this.audio.playVoiceLine(voiceMap[sector], true);
  }

  public startMenuPreview(): void {
    this.running = false;
    this.paused = false;
    this.modalOpen = false;
    this.input.setEnabled(false);
    this.player.reset(SECTOR_INFO.sector1.spawnCheckpoint);
    this.camera.snapTo(0.18, -0.18);
    this.startLoop();
  }

  public startCampaign(newGame = false): void {
    if (newGame) {
      this.storage.resetStory();
      this.logic = new FactoryPuzzleLogic(this.storage.getFactoryState());
      this.announcedSectors.clear();
    } else {
      this.logic = new FactoryPuzzleLogic(this.storage.getFactoryState());
    }
    const sector = this.logic.state.currentSector ?? 'sector1';
    const spawn = SECTOR_INFO[sector].spawnCheckpoint;
    this.player.reset(spawn);
    this.camera.snapTo(0, -0.1);
    this.lastSector = sector;
    this.running = true;
    this.paused = false;
    this.modalOpen = false;
    this.input.setEnabled(true);
    this.audio.unlockFromGesture();
    this.audio.setSectorContext(sector, Boolean(this.logic.state.flags.powerGridRestored));
    this.announceSector(sector, true);
    this.platform.setContext({ sector });
    this.platform.gameplayStart();
    this.showToast(`${SECTOR_INFO[sector].code} // ${SECTOR_INFO[sector].name}`, 2.6);
    this.emitHud(true);
    this.startLoop();
  }

  public fastTransitToSector(sector: SectorId): void {
    const spawn = SECTOR_INFO[sector].spawnCheckpoint;
    this.player.reset(spawn);
    this.camera.snapTo(0, -0.05);
    this.logic.state.currentSector = sector;
    this.lastSector = sector;
    this.storage.setFactoryState(this.logic.state);
    this.audio.setSectorContext(sector, Boolean(this.logic.state.flags.powerGridRestored));
    this.announceSector(sector, true);
    this.showToast(`TRANSIT: ${SECTOR_INFO[sector].code} // ${SECTOR_INFO[sector].name}`, 2.2);
    this.emitHud(true);
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    this.lastRafTime = performance.now();
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.1, Math.max(0, (now - this.lastRafTime) / 1000));
      this.lastRafTime = now;
      this.frame(dt);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private frame(dt: number): void {
    this.simTime += dt;

    if (!this.running) {
      this.camera.applyLookDelta(dt * 12, 0);
      this.camera.update(this.pipeline.camera, this.player.pos, this.player.currentHeight, 0, true, dt);
      const wRes = this.world.update(this.player.pos, this.logic.state, this.physics, dt, this.simTime);
      this.pipeline.updatePlayerLighting(this.player.pos.x, this.player.pos.y, this.player.pos.z, wRes.nearbyLights);
      this.pipeline.render();
      return;
    }

    if (this.paused || this.modalOpen) {
      this.pipeline.render();
      return;
    }

    this.pipeline.monitorPerformance(dt);

    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) this.toast = null;
    }

    const snap = this.input.consumeSnapshot();
    if (snap.lookDeltaX !== 0 || snap.lookDeltaY !== 0) {
      this.camera.applyLookDelta(snap.lookDeltaX, snap.lookDeltaY);
    }

    this.accumulator += dt;
    let jumpQueued = snap.jumpPressed;
    let lastSpeed = 0;
    let lastRunning = false;
    let lastOnLadder = false;

    while (this.accumulator >= FIXED_DT) {
      const stepRes = this.player.step(
        {
          moveX: snap.moveX,
          moveY: snap.moveY,
          yaw: this.camera.yaw,
          sprint: snap.sprint,
          crouch: snap.crouch,
          jumpPressed: jumpQueued,
        },
        this.physics,
        FIXED_DT
      );
      jumpQueued = false;
      lastSpeed = stepRes.speed;
      lastRunning = stepRes.isRunning;
      lastOnLadder = stepRes.onLadder;
      this.accumulator -= FIXED_DT;
    }

    this.audio.tick(dt, lastSpeed, this.player.grounded, lastRunning, lastOnLadder);

    const wRes = this.world.update(this.player.pos, this.logic.state, this.physics, dt, this.simTime);
    if (wRes.openedDoor) {
      this.audio.playDoorHydraulic();
    }
    if (wRes.simEvents.pressImpactDist !== null) {
      this.audio.playHydraulicImpact(wRes.simEvents.pressImpactDist);
    }
    if (wRes.simEvents.vehicleHornDist !== null) {
      this.audio.playVehicleHorn(wRes.simEvents.vehicleHornDist);
      this.showToast('AUTONOMOUS VEHICLE YIELDING — CLEAR AISLE', 1.5);
    }
    if (wRes.simEvents.droneAlerted) {
      this.audio.playDroneAlert();
      this.haptic(25);
      this.showToast('INSPECTION DRONE ALERT // UNAUTHORIZED SUBJECT', 2.0);
    }

    if (wRes.currentSector !== this.lastSector) {
      this.lastSector = wRes.currentSector;
      this.storage.setFactoryState(this.logic.state);
      this.audio.setSectorContext(wRes.currentSector, Boolean(this.logic.state.flags.powerGridRestored));
      this.announceSector(wRes.currentSector, false);
      this.platform.setContext({ sector: wRes.currentSector });
      this.showToast(`${SECTOR_INFO[wRes.currentSector].code} // ${SECTOR_INFO[wRes.currentSector].name}`, 2.4);
    }

    this.pipeline.updatePlayerLighting(
      this.player.pos.x,
      this.player.pos.y,
      this.player.pos.z,
      wRes.nearbyLights
    );

    this.camera.update(
      this.pipeline.camera,
      this.player.pos,
      this.player.currentHeight,
      lastSpeed,
      this.player.grounded,
      dt
    );

    const candidate = this.world.findBestInteractable(this.player.pos, this.camera.yaw, this.logic.state);
    this.activePrompt = candidate ? candidate.def.prompt : null;

    if (snap.interactPressed && candidate) {
      this.handleInteraction(this.logic.interact(candidate.def));
    }

    this.pipeline.render();
    if (this.simTime - this.lastHudEmit > 0.08) {
      this.emitHud(false);
    }
  }

  private handleInteraction(res: InteractionResult): void {
    this.storage.setFactoryState(this.logic.state);

    if (res.type === 'toast') {
      if (res.sfx === 'power') this.audio.playPowerSwitch();
      else if (res.sfx === 'locked') this.audio.playLockedBuzz();
      else this.audio.playInteractChime();
      this.haptic(res.sfx === 'locked' ? 28 : 14);
      this.showToast(res.message, 2.5);
      this.emitHud(true);
    } else if (res.type === 'clue') {
      this.audio.playClueFound();
      if (res.clue.id === 's1_secret_tape') this.audio.playVoiceLine('tape_vance', true);
      else if (res.clue.id === 's2_mara_audio') this.audio.playVoiceLine('tape_mara', true);
      else if (res.clue.id === 's3_obs_clue') this.audio.playVoiceLine('echo_418', true);
      this.haptic(16);
      this.setModalOpen(true);
      this.callbacks.onClueModal(res.clue);
      if (res.toast) this.showToast(res.toast, 2.0);
      this.emitHud(true);
    } else if (res.type === 'telemetry') {
      this.audio.playClueFound();
      this.haptic(16);
      this.setModalOpen(true);
      const liveMetrics = this.world.simulation.getTelemetrySummary();
      const baseClue = res.clue ?? {
        id: 'live_telemetry',
        sector: this.lastSector,
        category: 'TERMINAL' as const,
        title: 'LIVE PLANT TELEMETRY',
        subtitle: 'Sub-Level 09 Automated Logistics Monitor',
        body: '',
      };
      this.callbacks.onClueModal({
        ...baseClue,
        body: `${liveMetrics}${baseClue.body ? `\n\n${baseClue.body}` : ''}`,
      });
      this.emitHud(true);
    } else if (res.type === 'open_keypad') {
      this.audio.playInteractChime();
      this.setModalOpen(true);
      this.callbacks.onKeypadModal(res.keypadId, res.title, res.subtitle);
    } else if (res.type === 'open_circuit') {
      this.audio.playInteractChime();
      this.setModalOpen(true);
      this.callbacks.onCircuitModal();
    } else if (res.type === 'finale') {
      this.audio.playLoopBreakFinale();
      this.haptic(40);
      this.platform.reportCompletion(100);
      this.platform.happytime();
      this.setModalOpen(true);
      this.callbacks.onFinaleModal(res.cluesCount, res.secretsCount);
      this.emitHud(true);
    }
  }

  public playAudioCue(kind: 'power' | 'door' | 'locked' | 'chime'): void {
    if (kind === 'power') this.audio.playPowerSwitch();
    else if (kind === 'door') this.audio.playDoorHydraulic();
    else if (kind === 'locked') this.audio.playLockedBuzz();
    else this.audio.playInteractChime();
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    this.input.setEnabled(!open && !this.paused && this.running);
  }

  public setPaused(paused: boolean): void {
    if (!this.running) return;
    this.paused = paused;
    this.input.setEnabled(!paused && !this.modalOpen);
    if (paused) this.platform.gameplayStop();
    else this.platform.gameplayStart();
    this.callbacks.onPausedChanged(paused);
  }

  public isRunning(): boolean {
    return this.running;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public stopToMenu(): void {
    this.running = false;
    this.paused = false;
    this.modalOpen = false;
    this.audio.stopVoiceLine();
    this.platform.gameplayStop();
    this.platform.clearContext();
    this.startMenuPreview();
  }

  public showToast(msg: string, dur = 2.0): void {
    this.toast = msg;
    this.toastTimer = dur;
  }

  private haptic(ms: number): void {
    if (!this.storage.getSettings().hapticsEnabled) return;
    try {
      navigator?.vibrate?.(ms);
    } catch {}
  }

  private emitHud(force: boolean): void {
    if (!force && this.simTime - this.lastHudEmit < 0.08) return;
    this.lastHudEmit = this.simTime;
    const sec = this.logic.state.currentSector;
    this.callbacks.onHud({
      sectorCode: SECTOR_INFO[sec].code,
      sectorName: SECTOR_INFO[sec].name,
      objective: this.logic.getCurrentObjective(sec),
      interactPrompt: this.activePrompt,
      crouching: this.player.crouching,
      cluesCount: this.logic.state.discoveredClues.length,
      unlockedSectors: this.logic.getUnlockedSectors(),
      toast: this.toast,
    });
  }

  public dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.world.clear();
  }
}
