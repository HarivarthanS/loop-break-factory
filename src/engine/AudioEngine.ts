import { SectorId } from '../types/factory';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  // Continuous industrial ambience nodes (filtered noise + sub machinery drone)
  private ventFilter: BiquadFilterNode | null = null;
  private ventGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private humOsc: OscillatorNode | null = null;
  private humGain: GainNode | null = null;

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

      this.ambienceGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.startIndustrialBed();
      this.applyVolumes();
    } catch {
      this.ctx = null;
    }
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
    this.ventGain.gain.value = 0.09;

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
    this.droneGain.gain.value = 0.07;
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
  }

  public setSectorContext(sector: SectorId, powerRestored: boolean): void {
    this.currentSector = sector;
    this.powerRestored = powerRestored;
    if (!this.ctx || !this.ventGain || !this.droneGain || !this.humGain || !this.ventFilter) return;

    const now = this.ctx.currentTime;
    // Strategic use of silence & distinct acoustic signatures per department
    if (sector === 'sector1') {
      this.ventFilter.frequency.setTargetAtTime(340, now, 0.5);
      this.ventGain.gain.setTargetAtTime(0.09, now, 0.5);
      this.droneGain.gain.setTargetAtTime(0.08, now, 0.5);
      this.humGain.gain.setTargetAtTime(0.015, now, 0.5);
    } else if (sector === 'sector2') {
      this.ventFilter.frequency.setTargetAtTime(280, now, 0.5);
      this.ventGain.gain.setTargetAtTime(0.06, now, 0.5);
      this.droneGain.gain.setTargetAtTime(powerRestored ? 0.14 : 0.03, now, 0.6);
      this.humGain.gain.setTargetAtTime(powerRestored ? 0.055 : 0.01, now, 0.6);
    } else if (sector === 'sector3') {
      // Research cleanroom: eerie quiet ventilation, low machinery
      this.ventFilter.frequency.setTargetAtTime(520, now, 0.5);
      this.ventGain.gain.setTargetAtTime(0.045, now, 0.5);
      this.droneGain.gain.setTargetAtTime(0.02, now, 0.5);
      this.humGain.gain.setTargetAtTime(0.025, now, 0.5);
    } else if (sector === 'sector4') {
      // Control server hum
      this.ventFilter.frequency.setTargetAtTime(440, now, 0.5);
      this.ventGain.gain.setTargetAtTime(0.055, now, 0.5);
      this.droneGain.gain.setTargetAtTime(0.05, now, 0.5);
      this.humGain.gain.setTargetAtTime(0.048, now, 0.5);
    } else {
      // Core chamber deep resonance
      this.ventFilter.frequency.setTargetAtTime(210, now, 0.6);
      this.ventGain.gain.setTargetAtTime(0.05, now, 0.6);
      this.droneGain.gain.setTargetAtTime(0.15, now, 0.6);
      this.humGain.gain.setTargetAtTime(0.065, now, 0.6);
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
    if (!this.ctx || !this.masterGain || !this.ambienceGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const muted = this.platformMuted || this.adMuted;
    this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.03);
    this.ambienceGain.gain.setTargetAtTime(this.musicVolume * 0.65, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.6, now, 0.03);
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
    const atten = Math.max(0.05, 1 - distance / 46);
    this.playTone(76, 36, 0.22, 'sawtooth', 0.18 * atten);
    this.playTone(220, 95, 0.08, 'triangle', 0.12 * atten, 0.02);
  }

  public playVehicleHorn(distance: number): void {
    const atten = Math.max(0.1, 1 - distance / 26);
    this.playTone(440, 440, 0.11, 'square', 0.09 * atten);
    this.playTone(440, 440, 0.11, 'square', 0.09 * atten, 0.16);
  }

  public playDroneAlert(): void {
    this.playTone(720, 980, 0.16, 'sawtooth', 0.14);
    this.playTone(980, 620, 0.2, 'sawtooth', 0.12, 0.17);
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
    this.playTone(95, 165, 0.35, 'sawtooth', 0.11);
    this.playTone(210, 110, 0.28, 'triangle', 0.09, 0.18);
  }

  public playInteractChime(): void {
    this.playTone(540, 760, 0.1, 'sine', 0.18);
  }

  public playClueFound(): void {
    this.playTone(440, 660, 0.16, 'triangle', 0.18);
    this.playTone(660, 880, 0.22, 'sine', 0.14, 0.08);
  }

  public playPowerSwitch(): void {
    this.playTone(130, 320, 0.22, 'sawtooth', 0.16);
    this.playTone(420, 420, 0.15, 'sine', 0.12, 0.12);
  }

  public playLockedBuzz(): void {
    this.playTone(150, 120, 0.14, 'square', 0.11);
    this.playTone(130, 105, 0.14, 'square', 0.11, 0.16);
  }

  public playLoopBreakFinale(): void {
    const notes = [220, 329.63, 440, 554.37, 659.25];
    notes.forEach((f, idx) => {
      this.playTone(f, f * 1.005, 0.9, 'triangle', 0.16, idx * 0.14);
    });
  }

  public dispose(): void {
    this.ctx?.close().catch(() => {});
  }
}
