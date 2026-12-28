#!/usr/bin/env python3
"""
Generate character voices, factory PA announcements, and industrial SFX for
LOOP//BREAK: THE FACTORY using VoiceStudio (KittenTTSBackend + Pedalboard)
and encode them into universal mobile-compatible mono MP3 assets.
"""

from __future__ import annotations

import os
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from pedalboard import (
    Chorus,
    Compressor,
    Delay,
    Distortion,
    Gain,
    HighpassFilter,
    Limiter,
    LowpassFilter,
    Pedalboard,
    PitchShift,
    Reverb,
)

VOICESTUDIO_ROOT = Path("/home/antigravity/VoiceStudio")
sys.path.insert(0, str(VOICESTUDIO_ROOT / "backend"))

from services.tts_backend import KittenTTSBackend  # noqa: E402

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "assets" / "audio"
OUT_DIR.mkdir(parents=True, exist_ok=True)

SR = 24000


def export_mp3(audio: np.ndarray, out_path: Path, sample_rate: int = SR, bitrate: str = "48k") -> None:
    arr = np.asarray(audio, dtype=np.float32)
    if arr.ndim > 1:
        arr = arr.mean(axis=0)
    peak = float(np.max(np.abs(arr))) if arr.size else 0.0
    if peak > 0.0:
        arr = arr * (0.90 / max(peak, 1e-6))

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = Path(tmp.name)
    try:
        sf.write(str(wav_path), arr, sample_rate, subtype="PCM_16")
        cmd = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(wav_path),
            "-ac",
            "1",
            "-ar",
            str(sample_rate),
            "-c:a",
            "libmp3lame",
            "-b:a",
            bitrate,
            str(out_path),
        ]
        subprocess.run(cmd, check=True)
    finally:
        if wav_path.exists():
            wav_path.unlink()


def process_pa_voice(wav: np.ndarray, room: float = 0.28, dark: float = 0.45) -> np.ndarray:
    board = Pedalboard([
        HighpassFilter(cutoff_frequency_hz=320),
        LowpassFilter(cutoff_frequency_hz=3800),
        Distortion(drive_db=4.5),
        Compressor(threshold_db=-18, ratio=4.0),
        Delay(delay_seconds=0.14, feedback=0.18, mix=0.16),
        Reverb(room_size=room, damping=dark, wet_level=0.22, dry_level=0.82),
        Limiter(threshold_db=-1.5),
        Gain(gain_db=2.0),
    ])
    out = board(wav.astype(np.float32), SR)
    return out


def process_tape_voice(wav: np.ndarray, pitch_semitones: float = 0.0) -> np.ndarray:
    rng = np.random.default_rng(418)
    hiss = rng.normal(0.0, 0.0045, size=wav.shape).astype(np.float32)
    mixed = wav.astype(np.float32) + hiss
    chain = [
        HighpassFilter(cutoff_frequency_hz=260),
        LowpassFilter(cutoff_frequency_hz=3200),
        Distortion(drive_db=6.5),
        Compressor(threshold_db=-20, ratio=4.5),
        Reverb(room_size=0.18, damping=0.65, wet_level=0.12, dry_level=0.90),
        Limiter(threshold_db=-1.5),
    ]
    if abs(pitch_semitones) > 0.05:
        chain.insert(0, PitchShift(semitones=pitch_semitones))
    return Pedalboard(chain)(mixed, SR)


def process_intercom_voice(wav: np.ndarray) -> np.ndarray:
    board = Pedalboard([
        PitchShift(semitones=-2.2),
        HighpassFilter(cutoff_frequency_hz=380),
        LowpassFilter(cutoff_frequency_hz=3400),
        Chorus(rate_hz=1.8, depth=0.35, mix=0.28),
        Distortion(drive_db=5.5),
        Delay(delay_seconds=0.19, feedback=0.24, mix=0.22),
        Reverb(room_size=0.42, damping=0.5, wet_level=0.25, dry_level=0.8),
        Limiter(threshold_db=-1.5),
    ])
    return board(wav.astype(np.float32), SR)


def process_drone_voice(wav: np.ndarray) -> np.ndarray:
    board = Pedalboard([
        PitchShift(semitones=-3.0),
        HighpassFilter(cutoff_frequency_hz=420),
        LowpassFilter(cutoff_frequency_hz=3600),
        Chorus(rate_hz=7.5, depth=0.45, mix=0.35),
        Distortion(drive_db=8.0),
        Compressor(threshold_db=-16, ratio=5.0),
        Reverb(room_size=0.22, damping=0.4, wet_level=0.16, dry_level=0.88),
        Limiter(threshold_db=-1.0),
    ])
    return board(wav.astype(np.float32), SR)


def generate_voices() -> None:
    print("[VoiceStudio] Initializing KittenTTSBackend...")
    tts = KittenTTSBackend()

    voice_specs = [
        (
            "pa_wakeup.mp3",
            "expr-voice-3-f",
            0.94,
            "Cycle four hundred eighteen active. Automated throughput at forty percent. Zero biological crew clocked in. Proceed to Supervisor Booth.",
            lambda w: process_pa_voice(w, room=0.34),
        ),
        (
            "pa_sector2.mp3",
            "expr-voice-3-f",
            0.95,
            "Entering Sector Two, Power Department. Substation load critical. Core Resonator drawing one hundred twenty megawatts.",
            lambda w: process_pa_voice(w, room=0.38),
        ),
        (
            "pa_sector3.mp3",
            "expr-voice-5-f",
            0.96,
            "Entering Sector Three, Research Cleanroom. Containment airlock active. Follow spectrograph calibration order.",
            lambda w: process_pa_voice(w, room=0.22, dark=0.3),
        ),
        (
            "pa_sector4.mp3",
            "expr-voice-3-f",
            0.95,
            "Entering Sector Four, Control Matrix. Three department data nodes awaiting synchronization.",
            lambda w: process_pa_voice(w, room=0.26),
        ),
        (
            "pa_sector5.mp3",
            "expr-voice-5-f",
            0.90,
            "Sub-Level Nine Core Chamber. Subject zero-zero identity confirmed. Align all three phase pylons.",
            lambda w: process_pa_voice(w, room=0.52, dark=0.35),
        ),
        (
            "tape_vance.mp3",
            "expr-voice-3-m",
            0.93,
            "They told us we were building cryogenic shipping pods. Look at the serial numbers. Mine is stamped with tomorrow's date. Don't trust the exit signs. The Director locked herself in Sub-Level Nine.",
            lambda w: process_tape_voice(w, pitch_semitones=-0.8),
        ),
        (
            "tape_mara.mp3",
            "expr-voice-2-f",
            0.96,
            "Three breakers were tripped to starve the Core, yet the turbines keep spinning. Someone used my badge at zero-three-fourteen while I was locked inside Breakroom B. It looked like the Director.",
            lambda w: process_tape_voice(w, pitch_semitones=0.0),
        ),
        (
            "echo_418.mp3",
            "expr-voice-5-m",
            0.92,
            "Observation shutter unsealed. Production canisters confirmed as stasis cradles. Subject zero-zero vitals recognized.",
            process_intercom_voice,
        ),
        (
            "drone_alert.mp3",
            "expr-voice-4-m",
            1.02,
            "Warning. Unauthorized subject in automated transit lane. Clear aisle immediately.",
            process_drone_voice,
        ),
        (
            "pa_loop_broken.mp3",
            "expr-voice-3-f",
            0.94,
            "Loop interlock disengaged. Shift forty-four stasis cradles reviving. Surface elevator access restored. Welcome back, Director Kael.",
            lambda w: Pedalboard([
                HighpassFilter(cutoff_frequency_hz=120),
                Compressor(threshold_db=-18, ratio=3.0),
                Reverb(room_size=0.36, damping=0.4, wet_level=0.20, dry_level=0.86),
                Limiter(threshold_db=-1.0),
            ])(w.astype(np.float32), SR),
        ),
    ]

    for filename, voice_id, speed, text, fx_fn in voice_specs:
        print(f"[VoiceStudio] Synthesizing {filename} (voice={voice_id})...")
        tensor = tts.generate(text, voice=voice_id, speed=speed)
        wav = tensor.squeeze(0).detach().cpu().numpy().astype(np.float32)
        processed = fx_fn(wav)
        export_mp3(processed, OUT_DIR / filename, sample_rate=SR, bitrate="48k")


def generate_sfx() -> None:
    print("[VoiceStudio] Mastering industrial SFX through Pedalboard...")
    rng = np.random.default_rng(909)

    # 1. Heavy hydraulic press slam + pneumatic hiss
    dur = 0.85
    t = np.linspace(0, dur, int(SR * dur), endpoint=False, dtype=np.float32)
    freq_env = 92.0 * np.exp(-9.0 * t) + 32.0
    phase = 2.0 * np.pi * np.cumsum(freq_env) / SR
    sub_thump = np.sin(phase) * np.exp(-4.8 * t)
    clang = (np.sin(2 * np.pi * 240 * t) + 0.6 * np.sin(2 * np.pi * 590 * t)) * np.exp(-16.0 * t)
    hiss = rng.normal(0.0, 0.35, size=t.shape).astype(np.float32) * np.exp(-5.0 * np.maximum(0.0, t - 0.04)) * (t > 0.04)
    press_raw = sub_thump * 0.85 + clang * 0.35 + hiss * 0.45
    press_fx = Pedalboard([
        LowpassFilter(cutoff_frequency_hz=4200),
        Distortion(drive_db=8.5),
        Compressor(threshold_db=-14, ratio=4.0),
        Reverb(room_size=0.45, damping=0.5, wet_level=0.28, dry_level=0.82),
        Limiter(threshold_db=-1.0),
    ])(press_raw, SR)
    export_mp3(press_fx, OUT_DIR / "sfx_press.mp3", bitrate="48k")

    # 2. Heavy pneumatic bulkhead door slide & latch
    dur = 1.05
    t = np.linspace(0, dur, int(SR * dur), endpoint=False, dtype=np.float32)
    motor = np.sin(2 * np.pi * (80 + 75 * np.sin(np.pi * t / dur)) * t) * np.exp(-1.5 * t)
    air = rng.normal(0.0, 0.30, size=t.shape).astype(np.float32) * np.sin(np.pi * t / dur)
    latch = np.sin(2 * np.pi * 165 * np.maximum(0, t - 0.03)) * np.exp(-26.0 * np.maximum(0, t - 0.03))
    door_raw = motor * 0.45 + air * 0.55 + latch * 0.50
    door_fx = Pedalboard([
        HighpassFilter(cutoff_frequency_hz=60),
        LowpassFilter(cutoff_frequency_hz=3200),
        Distortion(drive_db=4.0),
        Reverb(room_size=0.40, damping=0.55, wet_level=0.25, dry_level=0.85),
        Limiter(threshold_db=-1.0),
    ])(door_raw, SR)
    export_mp3(door_fx, OUT_DIR / "sfx_door.mp3", bitrate="48k")

    # 3. Industrial AGV / forklift dual beep horn
    dur = 0.55
    t = np.linspace(0, dur, int(SR * dur), endpoint=False, dtype=np.float32)
    gate1 = ((t >= 0.0) & (t <= 0.14)).astype(np.float32)
    gate2 = ((t >= 0.22) & (t <= 0.38)).astype(np.float32)
    tone = 0.65 * np.sin(2 * np.pi * 440 * t) + 0.35 * np.sin(2 * np.pi * 554 * t) + 0.2 * np.sin(2 * np.pi * 880 * t)
    horn_raw = tone * (gate1 + gate2)
    horn_fx = Pedalboard([
        HighpassFilter(cutoff_frequency_hz=250),
        LowpassFilter(cutoff_frequency_hz=3500),
        Distortion(drive_db=5.0),
        Reverb(room_size=0.50, damping=0.45, wet_level=0.30, dry_level=0.82),
        Limiter(threshold_db=-1.5),
    ])(horn_raw, SR)
    export_mp3(horn_fx, OUT_DIR / "sfx_horn.mp3", bitrate="48k")

    # 4. Substation breaker slam + turbine power surge
    dur = 1.15
    t = np.linspace(0, dur, int(SR * dur), endpoint=False, dtype=np.float32)
    clunk = np.sin(2 * np.pi * 110 * t) * np.exp(-22.0 * t)
    sweep_freq = 70.0 + 260.0 * (1.0 - np.exp(-3.0 * t))
    surge = np.sin(2 * np.pi * np.cumsum(sweep_freq) / SR) * (1.0 - np.exp(-8.0 * t)) * np.exp(-1.8 * t)
    power_raw = clunk * 0.7 + surge * 0.55
    power_fx = Pedalboard([
        LowpassFilter(cutoff_frequency_hz=4000),
        Distortion(drive_db=4.5),
        Reverb(room_size=0.48, damping=0.45, wet_level=0.26, dry_level=0.84),
        Limiter(threshold_db=-1.0),
    ])(power_raw, SR)
    export_mp3(power_fx, OUT_DIR / "sfx_power.mp3", bitrate="48k")

    # 5. Access denied dual buzz
    dur = 0.42
    t = np.linspace(0, dur, int(SR * dur), endpoint=False, dtype=np.float32)
    g = (((t >= 0.0) & (t <= 0.13)) | ((t >= 0.18) & (t <= 0.34))).astype(np.float32)
    buzz = np.sign(np.sin(2 * np.pi * 138 * t)) * 0.45 + np.sin(2 * np.pi * 195 * t) * 0.35
    locked_fx = Pedalboard([
        LowpassFilter(cutoff_frequency_hz=2200),
        Reverb(room_size=0.18, damping=0.6, wet_level=0.16, dry_level=0.9),
        Limiter(threshold_db=-2.0),
    ])(buzz * g, SR)
    export_mp3(locked_fx, OUT_DIR / "sfx_locked.mp3", bitrate="48k")

    # 6. Terminal clue chime
    dur = 0.85
    t = np.linspace(0, dur, int(SR * dur), endpoint=False, dtype=np.float32)
    n1 = np.sin(2 * np.pi * 523.25 * t) * np.exp(-5.5 * t)
    n2 = np.sin(2 * np.pi * 659.25 * np.maximum(0, t - 0.08)) * np.exp(-4.5 * np.maximum(0, t - 0.08)) * (t > 0.08)
    n3 = np.sin(2 * np.pi * 783.99 * np.maximum(0, t - 0.16)) * np.exp(-3.8 * np.maximum(0, t - 0.16)) * (t > 0.16)
    clue_fx = Pedalboard([
        Reverb(room_size=0.45, damping=0.4, wet_level=0.32, dry_level=0.80),
        Limiter(threshold_db=-1.5),
    ])((n1 + n2 + n3) * 0.45, SR)
    export_mp3(clue_fx, OUT_DIR / "sfx_clue.mp3", bitrate="48k")

    # 7. Seamless 6-second industrial facility room tone bed
    dur = 6.0
    n_samples = int(SR * dur)
    t = np.linspace(0, dur, n_samples, endpoint=False, dtype=np.float32)
    # Periodic frequencies for seamless loop boundaries (integer cycles in 6.0s)
    amb = (
        0.35 * np.sin(2 * np.pi * 48.0 * t)
        + 0.20 * np.sin(2 * np.pi * 96.0 * t + 0.5)
        + 0.12 * np.sin(2 * np.pi * 120.0 * t + 1.1)
    )
    noise = rng.normal(0.0, 0.18, size=n_samples).astype(np.float32)
    # Crossfade noise tail to head for seamless loop
    xf = int(SR * 0.4)
    w = np.linspace(0, 1, xf, dtype=np.float32)
    noise[:xf] = noise[:xf] * w + noise[-xf:] * (1.0 - w)
    amb_raw = (amb + noise).astype(np.float32)
    amb_fx = Pedalboard([
        LowpassFilter(cutoff_frequency_hz=420),
        Chorus(rate_hz=0.25, depth=0.25, mix=0.20),
        Reverb(room_size=0.65, damping=0.6, wet_level=0.35, dry_level=0.75),
        Limiter(threshold_db=-3.0),
    ])(amb_raw, SR)
    # Crossfade post-FX ends to ensure click-free looping
    amb_fx[:xf] = amb_fx[:xf] * w + amb_fx[-xf:] * (1.0 - w)
    export_mp3(amb_fx, OUT_DIR / "amb_factory.mp3", bitrate="40k")


def main() -> None:
    os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
    generate_voices()
    generate_sfx()
    total = sum(p.stat().st_size for p in OUT_DIR.glob("*.mp3"))
    print(f"[VoiceStudio] Generated {len(list(OUT_DIR.glob('*.mp3')))} MP3 assets ({total / 1024:.1f} KB total) in {OUT_DIR}")


if __name__ == "__main__":
    main()
