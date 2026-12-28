import { SectorId } from '../types/factory';

export type VoiceAssetId =
  | 'pa_wakeup'
  | 'pa_sector2'
  | 'pa_sector3'
  | 'pa_sector4'
  | 'pa_sector5'
  | 'tape_vance'
  | 'tape_mara'
  | 'echo_418'
  | 'drone_alert'
  | 'pa_loop_broken';

export type SfxAssetId =
  | 'amb_factory'
  | 'sfx_press'
  | 'sfx_door'
  | 'sfx_horn'
  | 'sfx_power'
  | 'sfx_locked'
  | 'sfx_clue';

export type AudioAssetId = VoiceAssetId | SfxAssetId;

const AUDIO_ASSET_URLS: Record<AudioAssetId, string> = {
  amb_factory: './assets/audio/amb_factory.mp3',
  sfx_press: './assets/audio/sfx_press.mp3',
  sfx_door: './assets/audio/sfx_door.mp3',
  sfx_horn: './assets/audio/sfx_horn.mp3',
  sfx_power: './assets/audio/sfx_power.mp3',
  sfx_locked: './assets/audio/sfx_locked.mp3',
  sfx_clue: './assets/audio/sfx_clue.mp3',
  pa_wakeup: './assets/audio/pa_wakeup.mp3',
  drone_alert: './assets/audio/drone_alert.mp3',
  tape_vance: './assets/audio/tape_vance.mp3',
  pa_sector2: './assets/audio/pa_sector2.mp3',
  tape_mara: './assets/audio/tape_mara.mp3',
  pa_sector3: './assets/audio/pa_sector3.mp3',
  echo_418: './assets/audio/echo_418.mp3',
  pa_sector4: './assets/audio/pa_sector4.mp3',
  pa_sector5: './assets/audio/pa_sector5.mp3',
  pa_loop_broken: './assets/audio/pa_loop_broken.mp3',
};

const PRELOAD_ORDER: AudioAssetId[] = [
  'amb_factory',
  'sfx_door',
  'sfx_press',
  'sfx_horn',
  'sfx_power',
  'sfx_locked',
  'sfx_clue',
  'pa_wakeup',
  'drone_alert',
  'tape_vance',
  'pa_sector2',
  'tape_mara',
  'pa_sector3',
  'echo_418',
  'pa_sector4',
  'pa_sector5',
  'pa_loop_broken',
];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;

  // Continuous industrial ambience nodes (filtered noise + sub machinery drone + VoiceStudio bed)
  private ventFilter: BiquadFilterNode | null = null;
  private ventGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private humOsc: OscillatorNode | null = null;
  private humGain: GainNode | null = null;
  private ambBufferGain: GainNode | null = null;
  private ambBufferStarted = false;

  // VoiceStudio pre-rendered MP3 caches
  private rawCache = new Map<AudioAssetId, ArrayBuffer>();
  private decodedBuffers = new Map<AudioAssetId, AudioBuffer>();
  private inflightFetches = new Map<AudioAssetId, Promise<void>>();
  private preloadStarted = false;

  private activeVoiceSrc: AudioBufferSourceNode | null = null;
  private pendingVoice: { id: VoiceAssetId; requestedAt: number } | null = null;
  private lastDroneVoiceTime = -100;

  private musicVolume = 0.5;
  private sfxVolume = 0.85;
  private platformMuted = false;
  private adMuted = false;
  private unlocked = false;

  private stepCooldown = 0;
  private machineryTimer = 0;
  private currentSector: SectorId = 'sector1';
  private powerRestored = false;

  public bindMobileUnlock(): void {
    const resume = () => this.unlockFromGesture();
    window.addEventListener('touchend', resume, { passive: true });
    window.addEventListener('pointerup', resume, { passive: true });
    window.addEventListener('click', resume, { passive: true });
  }

  public unlockFromGesture(): void {
    if (!this.ctx) {
      this.initContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.preloadInBackground();
  }

  public preloadInBackground(): void {
    if (this.preloadStarted || typeof fetch !== 'function') return;
    this.preloadStarted = true;

    const loadQueue = async () => {
      for (const id of PRELOAD_ORDER) {
        await this.ensureAssetLoaded(id);
      }
    };
    loadQueue().catch(() => {});
  }

  private async ensureAssetLoaded(id: AudioAssetId): Promise<void> {
    if (this.decodedBuffers.has(id)) return;
    const existing = this.inflightFetches.get(id);
    if (existing) {
      await existing;
      return;
    }

    const task = (async () => {
      try {
        let raw = this.rawCache.get(id);
        if (!raw && typeof fetch === 'function') {
          const resp = await fetch(AUDIO_ASSET_URLS[id]);
          if (!resp.ok) return;
          raw = await resp.arrayBuffer();
          this.rawCache.set(id, raw);
        }
        if (raw && this.ctx && !this.decodedBuffers.has(id)) {
          // Slice so decodeAudioData detaches only a copy
          const decoded = await this.ctx.decodeAudioData(raw.slice(0));
          this.decodedBuffers.set(id, decoded);
          if (id === 'amb_factory') {
            this.startAmbienceBuffer();
          }
          if (
            this.pendingVoice &&
            this.pendingVoice.id === id &&
            performance.now() - this.pendingVoice.requestedAt < 5000
          ) {
            const pendingId = this.pendingVoice.id;
            this.pendingVoice = null;
            this.playVoiceLine(pendingId, true);
          }
        }
      } catch {
        // Keep procedural Web Audio fallback intact if offline or decode fails
      } finally {
        this.inflightFetches.delete(id);
      }
    })();

    this.inflightFetches.set(id, task);
    await task;
  }

  private initContext(): void {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();

      this.ambienceGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.startIndustrialBed();
      this.applyVolumes();
      this.decodeAnyCachedRaw();
    } catch {
      this.ctx = null;
    }
  }

  private decodeAnyCachedRaw(): void {
    if (!this.ctx) return;
    for (const [id] of this.rawCache) {
      if (!this.decodedBuffers.has(id)) {
        this.ensureAssetLoaded(id).catch(() => {});
      }
    }
  }

  private startAmbienceBuffer(): void {
    if (!this.ctx || !this.ambBufferGain || this.ambBufferStarted) return;
    const buf = this.decodedBuffers.get('amb_factory');
    if (!buf) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.ambBufferGain);
    src.start();
    this.ambBufferStarted = true;
  }

  private startIndustrialBed(): void {
    if (!this.ctx || !this.ambienceGain) return;

    // 1. Ventilation air noise buffer (2-second loopable white noise through bandpass)
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.4;
    }

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = buf;
    noiseSrc.loop = true;

    this.ventFilter = this.ctx.createBiquadFilter();
    this.ventFilter.type = 'bandpass';
    this.ventFilter.frequency.value = 340;
    this.ventFilter.Q.value = 1.4;

    this.ventGain = this.ctx.createGain();
    this.ventGain.gain.value = 0.08;

    noiseSrc.connect(this.ventFilter);
    this.ventFilter.connect(this.ventGain);
    this.ventGain.connect(this.ambienceGain);
    noiseSrc.start();

    // 2. Distant heavy machinery 48 Hz sub-drone
    this.droneOsc = this.ctx.createOscillator();
    this.droneOsc.type = 'triangle';
    this.droneOsc.frequency.value = 48;
    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 140;
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.06;
    this.droneOsc.connect(droneFilter);
    droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.ambienceGain);
    this.droneOsc.start();

    // 3. Electrical 60Hz/120Hz hum (stronger in Power & Control)
    this.humOsc = this.ctx.createOscillator();
    this.humOsc.type = 'sine';
    this.humOsc.frequency.value = 110;
    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0.015;
    this.humOsc.connect(this.humGain);
    this.humGain.connect(this.ambienceGain);
    this.humOsc.start();

    // 4. VoiceStudio Pedalboard-mastered industrial room tone loop
    this.ambBufferGain = this.ctx.createGain();
    this.ambBufferGain.gain.value = 0.28;
    this.ambBufferGain.connect(this.ambienceGain);
    this.startAmbienceBuffer();
  }

  public setSectorContext(sector: SectorId, powerRestored: boolean): void {
    this.currentSector = sector;
    this.powerRestored = powerRestored;
    if (!this.ctx || !this.ventGain || !this.droneGain || !this.humGain || !this.ventFilter) return;

    const now = this.ctx.currentTime;
    // Strategic use of silence & distinct acoustic signatures per department
    if (sector === 'sector1') {
      this.ventFilter.frequency.setTargetAtTime(340, now, 0.5);
      this.ventGain.gain.setTargetAtTime(0.08, now, 0.5);
      this.droneGain.gain.setTargetAtTime(0.07, now, 0.5);
      this.humGain.gain.setTargetAtTime(0.015, now, 0.5);
      this.ambBufferGain?.gain.setTargetAtTime(0.32, now, 0.5);
    } else if (sector === 'sector2') {
      this.ventFilter.frequency.setTargetAtTime(280, now, 0.5);
      this.ventGain.gain.setTargetAtTime(0.055, now, 0.5);
      this.droneGain.gain.setTargetAtTime(powerRestored ? 0.12 : 0.03, now, 0.6);
      this.humGain.gain.setTargetAtTime(powerRestored ? 0.05 : 0.01, now, 0.6);
      this.ambBufferGain?.gain.setTargetAtTime(powerRestored ? 0.42 : 0.16, now, 0.6);
    } else if (sector === 'sector3') {
      // Research cleanroom: eerie quiet ventilation, low machinery
      this.ventFilter.frequency.setTargetAtTime(520, now, 0.5);
      this.ventGain.gain.setTargetAtTime(0.04, now, 0.5);
      this.droneGain.gain.setTargetAtTime(0.02, now, 0.5);
      this.humGain.gain.setTargetAtTime(0.025, now, 0.5);
      this.ambBufferGain?.gain.setTargetAtTime(0.14, now, 0.5);
    } else if (sector === 'sector4') {
      // Control server hum
      this.ventFilter.frequency.setTargetAtTime(440, now, 0.5);
      this.ventGain.gain.setTargetAtTime(0.05, now, 0.5);
      this.droneGain.gain.setTargetAtTime(0.045, now, 0.5);
      this.humGain.gain.setTargetAtTime(0.045, now, 0.5);
      this.ambBufferGain?.gain.setTargetAtTime(0.22, now, 0.5);
    } else {
      // Core chamber deep resonance
      this.ventFilter.frequency.setTargetAtTime(210, now, 0.6);
      this.ventGain.gain.setTargetAtTime(0.045, now, 0.6);
      this.droneGain.gain.setTargetAtTime(0.13, now, 0.6);
      this.humGain.gain.setTargetAtTime(0.06, now, 0.6);
      this.ambBufferGain?.gain.setTargetAtTime(0.38, now, 0.6);
    }
  }

  public setVolumes(music: number, sfx: number): void {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.applyVolumes();
  }

  public setPlatformMuted(muted: boolean): void {
    this.platformMuted = muted;
    this.applyVolumes();
  }

  public setAdMuted(muted: boolean): void {
    this.adMuted = muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.ambienceGain || !this.sfxGain || !this.voiceGain) return;
    const now = this.ctx.currentTime;
    const muted = this.platformMuted || this.adMuted;
    this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.03);
    this.ambienceGain.gain.setTargetAtTime(this.musicVolume * 0.65, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.68, now, 0.03);
    this.voiceGain.gain.setTargetAtTime(this.sfxVolume * 0.92, now, 0.03);
  }

  public suspendForBackground(): void {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  public resumeFromForeground(): void {
    if (this.ctx && this.unlocked && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public getLoadedBufferCount(): number {
    return this.decodedBuffers.size;
  }

  public playVoiceLine(id: VoiceAssetId, interrupt = true): void {
    if (this.platformMuted || this.adMuted || this.sfxVolume <= 0.01) return;
    if (!this.ctx) {
      this.unlockFromGesture();
    }
    if (!this.ctx || !this.voiceGain) return;

    const buf = this.decodedBuffers.get(id);
    if (!buf) {
      // Prioritize loading this requested voice clip and play as soon as decoded
      this.pendingVoice = { id, requestedAt: performance.now() };
      this.ensureAssetLoaded(id).catch(() => {});
      return;
    }

    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }

    if (this.activeVoiceSrc) {
      if (!interrupt) return;
      try {
        this.activeVoiceSrc.stop();
        this.activeVoiceSrc.disconnect();
      } catch {}
      this.activeVoiceSrc = null;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.value = 1.0;
    src.connect(gain);
    gain.connect(this.voiceGain);
    src.onended = () => {
      if (this.activeVoiceSrc === src) {
        this.activeVoiceSrc = null;
      }
      try {
        gain.disconnect();
      } catch {}
    };
    src.start();
    this.activeVoiceSrc = src;
  }

  public stopVoiceLine(): void {
    this.pendingVoice = null;
    if (this.activeVoiceSrc) {
      try {
        this.activeVoiceSrc.stop();
        this.activeVoiceSrc.disconnect();
      } catch {}
      this.activeVoiceSrc = null;
    }
  }

  private playSfxBuffer(id: SfxAssetId, gainScale = 1.0): boolean {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return false;
    if (this.platformMuted || this.adMuted || this.sfxVolume <= 0.01) return true;
    const buf = this.decodedBuffers.get(id);
    if (!buf) return false;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.value = Math.max(0.02, Math.min(1.4, gainScale));
    src.connect(gain);
    gain.connect(this.sfxGain);
    src.onended = () => {
      try {
        gain.disconnect();
      } catch {}
    };
    src.start();
    return true;
  }

  public tick(dt: number, speed: number, grounded: boolean, isRunning: boolean, onLadder = false): void {
    // Footsteps & metallic ladder rungs
    if ((grounded || onLadder) && speed > 0.7) {
      this.stepCooldown -= dt;
      if (this.stepCooldown <= 0) {
        this.stepCooldown = onLadder ? 0.28 : isRunning ? 0.31 : 0.46;
        if (onLadder) {
          this.playTone(320 + Math.random() * 40, 180, 0.05, 'triangle', 0.14);
        } else {
          const pitch = this.currentSector === 'sector3' ? 190 : 125;
          this.playTone(pitch + Math.random() * 20, 58, 0.055, 'triangle', isRunning ? 0.14 : 0.09);
        }
      }
    } else {
      this.stepCooldown = 0.08;
    }

    // Distant factory machinery clanks / conveyor cycling cues
    this.machineryTimer += dt;
    if (this.machineryTimer > 4.2) {
      this.machineryTimer = 0;
      if (this.currentSector === 'sector1' || (this.currentSector === 'sector2' && this.powerRestored)) {
        this.playTone(88, 52, 0.18, 'sawtooth', 0.045);
        this.playTone(140, 95, 0.12, 'triangle', 0.04, 0.22);
      }
    }
  }

  public playHydraulicImpact(distance: number): void {
    const atten = Math.max(0.06, 1 - distance / 46);
    if (this.playSfxBuffer('sfx_press', 0.9 * atten)) return;
    this.playTone(76, 36, 0.22, 'sawtooth', 0.18 * atten);
    this.playTone(220, 95, 0.08, 'triangle', 0.12 * atten, 0.02);
  }

  public playVehicleHorn(distance: number): void {
    const atten = Math.max(0.12, 1 - distance / 26);
    if (this.playSfxBuffer('sfx_horn', 0.72 * atten)) return;
    this.playTone(440, 440, 0.11, 'square', 0.09 * atten);
    this.playTone(440, 440, 0.11, 'square', 0.09 * atten, 0.16);
  }

  public playDroneAlert(): void {
    this.playTone(720, 980, 0.16, 'sawtooth', 0.14);
    this.playTone(980, 620, 0.2, 'sawtooth', 0.12, 0.17);
    const nowSec = performance.now() / 1000;
    if (nowSec - this.lastDroneVoiceTime > 14) {
      this.lastDroneVoiceTime = nowSec;
      this.playVoiceLine('drone_alert', false);
    }
  }

  private playTone(
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType = 'sine',
    peak = 0.2,
    delay = 0
  ): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    if (this.platformMuted || this.adMuted || this.sfxVolume <= 0.01) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playDoorHydraulic(): void {
    if (this.playSfxBuffer('sfx_door', 0.85)) return;
    this.playTone(95, 165, 0.35, 'sawtooth', 0.11);
    this.playTone(210, 110, 0.28, 'triangle', 0.09, 0.18);
  }

  public playInteractChime(): void {
    this.playTone(540, 760, 0.1, 'sine', 0.18);
  }

  public playClueFound(): void {
    if (this.playSfxBuffer('sfx_clue', 0.8)) return;
    this.playTone(440, 660, 0.16, 'triangle', 0.18);
    this.playTone(660, 880, 0.22, 'sine', 0.14, 0.08);
  }

  public playPowerSwitch(): void {
    if (this.playSfxBuffer('sfx_power', 0.85)) return;
    this.playTone(130, 320, 0.22, 'sawtooth', 0.16);
    this.playTone(420, 420, 0.15, 'sine', 0.12, 0.12);
  }

  public playLockedBuzz(): void {
    if (this.playSfxBuffer('sfx_locked', 0.78)) return;
    this.playTone(150, 120, 0.14, 'square', 0.11);
    this.playTone(130, 105, 0.14, 'square', 0.11, 0.16);
  }

  public playLoopBreakFinale(): void {
    const notes = [220, 329.63, 440, 554.37, 659.25];
    notes.forEach((f, idx) => {
      this.playTone(f, f * 1.005, 0.9, 'triangle', 0.14, idx * 0.14);
    });
    this.playVoiceLine('pa_loop_broken', true);
  }

  public dispose(): void {
    this.stopVoiceLine();
    this.ctx?.close().catch(() => {});
  }
}

