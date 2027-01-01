import type { SectorTheme } from '../procedural/SectorThemes';
import { ChiptuneSequencer } from './ChiptuneSequencer';

/**
 * Studio-grade Web Audio engine with:
 *  - Procedural stereo impulse-response ConvolverNode reverb tailored per sector
 *  - Master DynamicsCompressorNode bus (prevents clipping & punches impacts)
 *  - Dynamic low-pass filter & tempo coupling to Kinematic Static (worldTimeScale)
 *  - Continuous ambient wind / geothermal drone bed
 *  - Tactile foley: footsteps, shield-raise clink, dash whoosh, harmonic deflect chains, explosions
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private sfxDestOverride: AudioNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sequencer: ChiptuneSequencer | null = null;

  private muted = false;
  private musicVol = 0.72;
  private sfxVol = 0.9;
  private heartbeatTimer = 0;
  private slowClockTimer = 0;
  private foleyTimer = 4.2;
  private commsDuckTimer = 0;
  private windPhase = 0;
  private pendingTheme: SectorTheme | null = null;
  private currentSectorIndex = 0;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  private buildImpulseResponse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        const white = Math.random() * 2 - 1;
        // Velvet soft high-cut inside tail so reverb sounds warm, never harsh
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env;
      }
    }
    return buffer;
  }

  private rebuildSectorReverb(sectorIndex: number): void {
    if (!this.ctx || !this.reverbNode || !this.reverbSend) return;
    const specs: Array<[number, number, number]> = [
      [1.35, 2.8, 0.22], // Alpine ridge crisp air
      [1.65, 2.4, 0.28], // Glass conservatory shimmer
      [2.1, 2.2, 0.34], // Dam silo echo
      [2.5, 2.0, 0.38], // Bore-shaft cavern rumble
      [3.1, 1.85, 0.44], // Obsidian signal vault cathedral
    ];
    const [dur, decay, wet] = specs[Math.max(0, Math.min(4, sectorIndex))];
    this.reverbNode.buffer = this.buildImpulseResponse(this.ctx, dur, decay);
    this.reverbSend.gain.setTargetAtTime(wet, this.ctx.currentTime, 0.2);

    if (this.ambienceFilter) {
      const cutoff = sectorIndex <= 1 ? 680 : sectorIndex === 2 ? 420 : 190;
      this.ambienceFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.25);
    }

    if (this.droneOsc && this.droneFilter) {
      const freqs = [110, 130.8, 98, 65.4, 55];
      const cuts = [240, 290, 220, 180, 200];
      const i = Math.max(0, Math.min(4, sectorIndex));
      this.droneOsc.frequency.setTargetAtTime(freqs[i], this.ctx.currentTime, 0.35);
      this.droneOsc2?.frequency.setTargetAtTime(freqs[i] * 1.498, this.ctx.currentTime, 0.35);
      this.droneFilter.frequency.setTargetAtTime(cuts[i], this.ctx.currentTime, 0.35);
    }
  }

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4.5;
      this.compressor.attack.value = 0.008;
      this.compressor.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.78;
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Stereo convolution reverb bus
      this.reverbNode = this.ctx.createConvolver();
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.24;
      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(this.compressor);

      // Music bus with Kinematic Static low-pass filter
      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 3600;
      this.musicFilter.Q.value = 1.15;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.28 * this.musicVol;
      this.musicFilter.connect(this.musicGain);
      this.musicGain.connect(this.compressor);
      this.musicGain.connect(this.reverbSend);

      // SFX bus (dry + wet reverb send)
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.compressor);
      this.sfxGain.connect(this.reverbSend);

      // Shared white noise buffer for foley, dashes, wind & explosions
      const len = this.ctx.sampleRate * 2.0;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Subtle continuous ridge wind / subterranean drone ambience bed
      this.ambienceSource = this.ctx.createBufferSource();
      this.ambienceSource.buffer = this.noiseBuffer;
      this.ambienceSource.loop = true;
      this.ambienceFilter = this.ctx.createBiquadFilter();
      this.ambienceFilter.type = 'bandpass';
      this.ambienceFilter.frequency.value = 640;
      this.ambienceFilter.Q.value = 1.4;
      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = 0.04;
      this.ambienceSource.connect(this.ambienceFilter);
      this.ambienceFilter.connect(this.ambienceGain);
      this.ambienceGain.connect(this.compressor);
      this.ambienceSource.start();

      // Per-sector tonal ambient drone bed (sub-glacial rumble / alpine shimmer / vault hum)
      this.droneOsc = this.ctx.createOscillator();
      this.droneOsc.type = 'triangle';
      this.droneOsc.frequency.value = 110;
      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 240;
      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.022;
      this.droneOsc.connect(this.droneFilter);
      // Warm detuned fifth harmonic drone bed for atmospheric cinema depth!
      this.droneOsc2 = this.ctx.createOscillator();
      this.droneOsc2.type = 'sine';
      this.droneOsc2.frequency.value = 110 * 1.498;
      const drone2Gain = this.ctx.createGain();
      drone2Gain.gain.value = 0.42;
      this.droneOsc2.connect(drone2Gain);
      drone2Gain.connect(this.droneFilter);
      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.compressor);
      this.droneOsc.start();
      this.droneOsc2.start();

      this.sequencer = new ChiptuneSequencer(this.ctx, this.musicFilter);
      if (this.pendingTheme) {
        this.sequencer.setSector(this.pendingTheme);
        this.rebuildSectorReverb(this.pendingTheme.index);
      } else {
        this.rebuildSectorReverb(this.currentSectorIndex);
      }
      this.sequencer.setActive(true);
    } catch {
      this.ctx = null;
    }
  }

  private paused = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.78, this.ctx.currentTime, 0.03);
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setSector(theme: SectorTheme): void {
    this.pendingTheme = theme;
    this.currentSectorIndex = theme.index;
    this.sequencer?.setSector(theme);
    this.rebuildSectorReverb(theme.index);
    if (this.ctx && this.droneOsc && this.ambienceFilter) {
      const droneFreqs = [110, 123.47, 82.41, 61.74, 49.0];
      const windBands = [820, 440, 310, 195, 145];
      const f = droneFreqs[theme.index] ?? 110;
      this.droneOsc.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.35);
      this.droneOsc2?.frequency.setTargetAtTime(f * 1.498, this.ctx.currentTime, 0.35);
      this.ambienceFilter.frequency.setTargetAtTime(windBands[theme.index] ?? 520, this.ctx.currentTime, 0.35);
    }
  }

  setMusicIntensity(level: number): void {
    this.sequencer?.setIntensity(level);
  }

  setMusicTempo(mult: number): void {
    this.sequencer?.setTempoBoost(mult);
  }

  setCombo(combo: number): void {
    this.sequencer?.setCombo(combo);
  }

  update(
    realDt: number,
    worldTimeScale: number,
    bleedStacks: number,
    isPlaying: boolean,
    lowHpFactor = 0
  ): void {
    if (!this.ctx || !this.musicFilter) return;

    const hpDuck = 1 - Math.max(0, Math.min(1, lowHpFactor)) * 0.45;
    const targetCutoff = this.paused
      ? 360
      : isPlaying
        ? (480 + Math.pow(Math.max(0, Math.min(1, worldTimeScale)), 0.72) * 3900) * hpDuck
        : 1600;
    this.musicFilter.frequency.setTargetAtTime(targetCutoff, this.ctx.currentTime, 0.05);

    this.commsDuckTimer = Math.max(0, this.commsDuckTimer - realDt);
    this.windPhase += realDt;

    if (this.musicGain && !this.muted) {
      const duckFactor = this.commsDuckTimer > 0 ? 0.5 : 1.0;
      const pauseFactor = this.paused ? 0.55 : 1.0;
      this.musicGain.gain.setTargetAtTime(
        0.28 * this.musicVol * duckFactor * pauseFactor,
        this.ctx.currentTime,
        this.commsDuckTimer > 0 ? 0.08 : 0.35
      );
    }

    if (this.ambienceGain) {
      const gust =
        0.78 + 0.22 * Math.sin(this.windPhase * 0.41) + 0.14 * Math.sin(this.windPhase * 0.97);
      const windVol = (isPlaying ? 0.032 + (1 - worldTimeScale) * 0.024 : 0.022) * gust;
      this.ambienceGain.gain.setTargetAtTime(windVol, this.ctx.currentTime, 0.14);
      if (this.ambienceFilter) {
        const baseBand =
          this.currentSectorIndex === 0
            ? 820
            : this.currentSectorIndex === 1
              ? 440
              : this.currentSectorIndex === 2
                ? 310
                : this.currentSectorIndex === 3
                  ? 195
                  : 145;
        this.ambienceFilter.frequency.setTargetAtTime(
          baseBand * (0.86 + 0.24 * gust),
          this.ctx.currentTime,
          0.18
        );
      }
    }

    if (this.droneGain && this.droneFilter) {
      const dVol = (isPlaying ? 0.024 + (1 - worldTimeScale) * 0.018 : 0.018) * this.musicVol;
      this.droneGain.gain.setTargetAtTime(dVol, this.ctx.currentTime, 0.18);
      const baseCut = this.currentSectorIndex <= 1 ? 260 : 190;
      this.droneFilter.frequency.setTargetAtTime(baseCut + worldTimeScale * 120, this.ctx.currentTime, 0.15);
    }

    this.sequencer?.setActive(isPlaying || !this.muted);
    this.sequencer?.update(realDt, isPlaying ? worldTimeScale : 0.78);

    if (isPlaying && bleedStacks > 0) {
      const interval = bleedStacks >= 3 ? 0.56 : bleedStacks === 2 ? 0.78 : 1.05;
      this.heartbeatTimer += realDt;
      if (this.heartbeatTimer >= interval) {
        this.heartbeatTimer = 0;
        this.playHeartbeat(bleedStacks);
      }
    } else {
      this.heartbeatTimer = 0;
    }

    // Subtle muffled mechanical escapement tick during Kinematic Static freeze (worldTimeScale < 0.14)
    if (isPlaying && worldTimeScale < 0.14) {
      this.slowClockTimer += realDt;
      if (this.slowClockTimer >= 1.15) {
        this.slowClockTimer = 0;
        this.playSlowClockTick();
      }
    } else {
      this.slowClockTimer = 0;
    }

    // Sparse sector-authentic environmental foley events (never intrusive, breathes life into silence!)
    if (isPlaying && !this.paused && !this.muted) {
      this.foleyTimer -= realDt;
      if (this.foleyTimer <= 0) {
        this.foleyTimer = 6.5 + Math.random() * 5.0;
        this.playSectorFoley(this.currentSectorIndex);
      }
    }
  }

  private playSectorFoley(sectorIndex: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (sectorIndex === 0) {
      // Distant alpine ice-crust ping
      this.playNoise(0.09, 2600, 3.8, 0.018);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1480 + Math.random() * 340, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.18);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.016, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (sectorIndex === 1) {
      // Conservatory glasshouse water droplet
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = 920 + Math.random() * 480;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.48, now + 0.09);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.022, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (sectorIndex === 2) {
      // Listening Silo steel structure groan
      const osc = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(64, now);
      osc.frequency.linearRampToValueAtTime(52, now + 0.85);
      flt.type = 'lowpass';
      flt.frequency.value = 180;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.022, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 1.0);
    } else if (sectorIndex === 3) {
      // Geothermal steam vent sigh
      this.playNoise(0.55, 760 + Math.random() * 260, 0.9, 0.028);
    } else {
      // Signal Vault deep harmonic fifth call
      for (const mult of [1.0, 1.498]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(73.42 * mult, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.022 / mult, now + 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 1.4);
      }
    }
  }

  private playSlowClockTick(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.025);
    g.gain.setValueAtTime(0.022, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  private playHeartbeat(stacks: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = 0.09 + stacks * 0.03;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  private get sfxBus(): AudioNode | null {
    return this.sfxDestOverride ?? this.sfxGain;
  }

  private playNoise(duration: number, filterFreq: number, q: number, volume: number): void {
    const dest = this.sfxBus;
    if (!this.ctx || !dest || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playFootstep(surfaceIndex: number): void {
    if (surfaceIndex === 0) {
      this.playNoise(0.055, 1180, 1.4, 0.036); // Snow crunch
    } else if (surfaceIndex === 1) {
      this.playNoise(0.032, 2150, 3.6, 0.028); // Hollow ceramic tile click
    } else if (surfaceIndex === 2) {
      this.playNoise(0.04, 640, 2.0, 0.034); // Concrete boot thud
    } else if (surfaceIndex === 3) {
      this.playNoise(0.042, 1520, 4.2, 0.03); // Steel catwalk ring
      if (this.ctx && this.sfxGain && !this.muted) {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240 + Math.random() * 40, now);
        g.gain.setValueAtTime(0.018, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.065);
      }
    } else {
      this.playNoise(0.048, 460, 1.8, 0.038); // Obsidian monolith resonance step
    }
  }

  playShieldRaise(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.06);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playDash(): void {
    this.playNoise(0.14, 1400, 1.2, 0.22);
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.12);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playStrike(comboStep = 0): void {
    this.playNoise(0.11, 2100 + comboStep * 280, 1.8, 0.2);
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340 + comboStep * 50, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.1);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playPerfectDeflect(chain = 1): void {
    this.playPerfectDeflectByKind('bullet', chain);
  }

  playPerfectDeflectByKind(kind: 'bullet' | 'heavy' | 'spore' | 'rail' | 'wave' | 'mortar' | 'bot_ping', chain = 1): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const ratio = Math.pow(1.06, Math.min(10, chain - 1));
    if (kind === 'rail') {
      // Deep resonant titanium gong + crystalline shimmer!
      [220 * ratio, 440 * ratio, 880 * ratio, 1760 * ratio].forEach((f, i) => {
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        osc.type = i === 0 ? 'sawtooth' : 'sine';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.99, now + 0.72);
        g.gain.setValueAtTime(i === 0 ? 0.2 : 0.12 / (i + 1), now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now);
        osc.stop(now + 0.82);
      });
      this.playNoise(0.12, 4200, 2.2, 0.22);
      return;
    }
    const base = kind === 'spore' ? 780 : kind === 'heavy' || kind === 'wave' ? 520 : 660;
    const freqs = [base * ratio, base * 1.5 * ratio, base * 2 * ratio, base * 3 * ratio];
    freqs.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = kind === 'spore' ? 'sine' : idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.015, now + 0.42);
      const peak = idx === 0 ? 0.24 : idx === 1 ? 0.1 : idx === 2 ? 0.14 : 0.08;
      g.gain.setValueAtTime(peak, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.48 - idx * 0.07);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.52);
    });
    this.playNoise(0.06, 3800, 3.0, 0.16);
  }

  playGuardBlock(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.12);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playHit(heavy = false): void {
    this.playNoise(heavy ? 0.18 : 0.09, heavy ? 520 : 980, 1.0, heavy ? 0.28 : 0.16);
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(heavy ? 140 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + (heavy ? 0.16 : 0.08));
    g.gain.setValueAtTime(heavy ? 0.18 : 0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.18 : 0.09));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playEnemyFire(kind: 'bullet' | 'heavy' | 'rail' | 'spore'): void {
    const dest = this.sfxBus;
    if (!this.ctx || !dest || this.muted) return;
    const now = this.ctx.currentTime;
    if (kind === 'rail') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1400, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.2);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.24);
      this.playNoise(0.12, 2600, 1.5, 0.16);
    } else if (kind === 'heavy') {
      this.playNoise(0.12, 680, 0.9, 0.18);
    } else if (kind === 'spore') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.09);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.12);
    } else {
      this.playNoise(0.06, 1500, 1.4, 0.12);
    }
  }

  playTelegraphTick(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playVentPurge(): void {
    this.playNoise(0.45, 2200, 0.7, 0.2);
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.28);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playDoorOpen(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (const [f, delay] of [[392, 0], [523.25, 0.09]]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + delay);
      g.gain.setValueAtTime(0.12, now + delay);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.35);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + delay);
      osc.stop(now + delay + 0.38);
    }
  }

  playExplosion(): void {
    this.playNoise(0.42, 320, 0.6, 0.38);
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.38);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  playSpatialEnemyFire(kind: 'bullet' | 'heavy' | 'rail' | 'spore', worldX: number, focusX: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const pan = Math.max(-0.85, Math.min(0.85, (worldX - focusX) / 14));
    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = pan;
      panner.connect(this.sfxGain);
      this.sfxDestOverride = panner;
      try {
        this.playEnemyFire(kind);
      } finally {
        this.sfxDestOverride = null;
      }
      window.setTimeout(() => panner.disconnect(), 450);
      return;
    }
    this.playEnemyFire(kind);
  }

  playOverdrivePulse(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [261.63, 392, 523.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = i < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.018);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.58);
      g.gain.setValueAtTime(0.0001, now + i * 0.018);
      g.gain.exponentialRampToValueAtTime(0.11 - i * 0.014, now + i * 0.018 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + i * 0.018);
      osc.stop(now + 0.7);
    });
    this.playNoise(0.28, 2200, 1.4, 0.22);
  }

  playStealthTakedown(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.28);
    this.playNoise(0.14, 1800, 2.5, 0.22);
  }

  playTennisBounce(bounces: number): void {
    this.playPerfectDeflect(Math.min(10, 2 + bounces * 2));
  }

  playBossHorn(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (const f of [92, 138, 184]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 480;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.94, now + 0.9);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(f === 184 ? 0.06 : 0.14, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.96);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 1.0);
    }
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(46, now);
    sub.frequency.linearRampToValueAtTime(62, now + 0.85);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.11, now + 0.16);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 1.2);
  }

  setVolumes(musicVol: number, sfxVol: number): void {
    this.musicVol = Math.max(0, Math.min(1, musicVol));
    this.sfxVol = Math.max(0, Math.min(1, sfxVol));
    if (this.ctx && this.musicGain && !this.muted) {
      this.musicGain.gain.setTargetAtTime(0.28 * this.musicVol, this.ctx.currentTime, 0.05);
    }
    if (this.ctx && this.sfxGain && !this.muted) {
      this.sfxGain.gain.setTargetAtTime(0.9 * this.sfxVol, this.ctx.currentTime, 0.05);
    }
  }

  setBossPhaseTempo(phase: number): void {
    this.sequencer?.setTempoBoost(phase >= 3 ? 1.14 : phase === 2 ? 1.08 : 1.0);
  }

  playUiClick(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.045);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playCrateBreak(): void {
    this.playNoise(0.16, 620, 0.85, 0.24);
    this.playNoise(0.08, 1650, 1.8, 0.16);
  }

  playLogCollect(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      g.gain.setValueAtTime(0.08, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.34);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.36);
    });
  }

  playPickup(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.08);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playEmotePing(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1040, now);
    osc.frequency.setValueAtTime(1380, now + 0.07);
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playRankUp(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.045);
      g.gain.setValueAtTime(0.065, now + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.3);
    });
  }

  playParryGlint(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1680, now);
    osc.frequency.exponentialRampToValueAtTime(2240, now + 0.055);
    g.gain.setValueAtTime(0.036, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  playSignalSurge(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1800, now + 0.55);
    filter.Q.value = 3.2;
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.55);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.7);
  }

  playBossDefeatChord(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 1.15);
    subG.gain.setValueAtTime(0.24, now);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    sub.connect(subG);
    subG.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 1.3);
    [220, 329.63, 440, 659.25].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + 0.12 + i * 0.06);
      g.gain.setValueAtTime(0.06, now + 0.12 + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + 0.12 + i * 0.06);
      osc.stop(now + 1.35);
    });
  }

  playUpgradePick(isSynergy = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = isSynergy ? [392, 523.25, 659.25, 783.99] : [329.63, 440, 587.33];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = isSynergy ? 'triangle' : 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(isSynergy ? 0.08 : 0.06, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  playSectorClearFanfare(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25];
    chord.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = i === chord.length - 1 ? 'triangle' : 'sine';
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.78);
    });
  }

  playGameOverChord(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [196, 155.56, 130.81, 98].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sawtooth';
      const flt = this.ctx!.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 460;
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, t + 1.05);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 1.2);
    });
  }

  playOverclockSurge(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.04;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  playShrineTick(progress: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380 + progress * 520, now);
    g.gain.setValueAtTime(0.025, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playParrySynergyChord(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [587.33, 880, 1174.66, 1318.5].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      const t = now + i * 0.025;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  playBossDefeatDrop(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.05);
    sg.gain.setValueAtTime(0.24, now);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 1.2);
  }

  playChainMilestone(chain: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const boost = Math.min(1.5, 1 + (chain - 3) * 0.06);
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + i * 0.032;
      osc.frequency.setValueAtTime(f * boost, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.52);
    });
  }

  playCrateSmash(): void {
    this.playNoise(0.11, 520, 1.3, 0.2);
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.12);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  duckMusic(durationSec = 2.6): void {
    this.commsDuckTimer = Math.max(this.commsDuckTimer, durationSec);
  }

  playRadioChirp(
    freqHz: number,
    corrupted = false,
    speaker?: 'vera' | 'kova' | 'kestrel' | 'volkov'
  ): void {
    this.duckMusic(speaker === 'volkov' || corrupted ? 3.1 : 2.5);
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Crisp 32ms radio squelch gate click so every incoming transmission feels tactile!
    this.playNoise(0.032, speaker === 'volkov' ? 680 : 1850, 2.2, 0.025);

    if (speaker === 'kestrel') {
      // Unmistakable 3-blip crystalline drone telemetry arpeggio
      [1.0, 1.32, 1.6].forEach((mult, idx) => {
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        const t = now + idx * 0.034;
        osc.type = corrupted ? 'sawtooth' : 'sine';
        osc.frequency.setValueAtTime(freqHz * mult, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.03, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(t);
        osc.stop(t + 0.06);
      });
      return;
    }

    if (speaker === 'volkov' || corrupted) {
      // Haunting detuned sub-bass radio rumble
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      sub.type = 'sine';
      osc.frequency.setValueAtTime(freqHz, now);
      osc.frequency.exponentialRampToValueAtTime(freqHz * 0.7, now + 0.14);
      sub.frequency.setValueAtTime(freqHz * 0.5, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.032, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(g);
      sub.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      sub.start(now);
      osc.stop(now + 0.19);
      sub.stop(now + 0.19);
      return;
    }

    // Distinct warm alto (Vera) vs grounded baritone (Kova) double-tone inflection
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = speaker === 'kova' ? 'triangle' : 'sine';
    const bend = speaker === 'kova' ? 0.88 : 1.18;
    osc.frequency.setValueAtTime(freqHz, now);
    osc.frequency.exponentialRampToValueAtTime(freqHz * bend, now + 0.07);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.042, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.105);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }
}
