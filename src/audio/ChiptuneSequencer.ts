import type { SectorTheme } from '../procedural/SectorThemes';

const ARP_PATTERNS: readonly (readonly number[])[] = [
  [0, 2, 4, 2, 5, 4, 2, 1],
  [0, 1, 3, 5, 3, 1, 2, 4],
  [0, 3, 2, 5, 4, 2, 6, 3],
  [0, 2, 0, 4, 3, 2, 1, 0],
  [0, 4, 1, 5, 2, 6, 4, 0],
];

const BASS_PATTERNS: readonly (readonly number[])[] = [
  [0, -1, 0, -1, 3, -1, 2, -1],
  [0, 0, -1, 2, -1, 3, -1, 1],
  [0, -1, -1, 0, 2, -1, 4, -1],
  [0, 0, 1, -1, 0, -1, 3, 2],
  [0, -1, 0, 1, 0, -1, 4, 1],
];

/**
 * Procedural retro chiptune/FM ambient step sequencer synchronized smoothly to Kinematic Static.
 */
export class ChiptuneSequencer {
  private ctx: AudioContext;
  private destination: AudioNode;
  private padBus: GainNode | null = null;
  private bassBus: GainNode | null = null;
  private arpBus: GainNode | null = null;
  private leadBus: GainNode | null = null;
  private step = 0;
  private accumulator = 0;
  private active = false;
  private sectorIndex = 0;
  private intensity = 0.25; // 0 = ambient, 0.55 = combat, 1.0 = boss
  private combo = 1;
  private scale: readonly number[] = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
  private bpm = 94;
  private tempoBoost = 1.0;
  private timbre: SectorTheme['musicTimber'] = 'alpine';

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;
    this.destination = destination;
    if (typeof ctx.createGain === 'function') {
      this.padBus = ctx.createGain();
      this.bassBus = ctx.createGain();
      this.arpBus = ctx.createGain();
      this.leadBus = ctx.createGain();
      this.padBus.gain.value = 0.85;
      this.bassBus.gain.value = 0.35;
      this.arpBus.gain.value = 0.25;
      this.leadBus.gain.value = 0.0;
      this.padBus.connect(destination);
      this.bassBus.connect(destination);
      this.arpBus.connect(destination);
      this.leadBus.connect(destination);
    }
  }

  setSector(theme: SectorTheme): void {
    this.sectorIndex = theme.index;
    this.scale = theme.musicScale;
    this.bpm = theme.musicBpm;
    this.tempoBoost = 1.0;
    this.timbre = theme.musicTimber;
  }

  setTempoBoost(mult: number): void {
    this.tempoBoost = Math.max(0.85, Math.min(1.25, mult));
  }

  setCombo(combo: number): void {
    this.combo = Math.max(1, Math.min(12, combo));
  }

  setIntensity(level: number): void {
    this.intensity = Math.max(0, Math.min(1, level));
    const t = this.ctx.currentTime;
    // Adaptive real-time stem cross-fading (ambient pad -> bass pulse -> combat arp -> boss lead!)
    this.padBus?.gain.setTargetAtTime(0.95 - this.intensity * 0.25, t, 0.25);
    this.bassBus?.gain.setTargetAtTime(0.25 + this.intensity * 0.75, t, 0.2);
    this.arpBus?.gain.setTargetAtTime(0.2 + Math.max(0, this.intensity - 0.2) * 0.9, t, 0.22);
    this.leadBus?.gain.setTargetAtTime(this.intensity > 0.78 ? (this.intensity - 0.78) * 4.2 : 0, t, 0.28);
  }

  setActive(active: boolean): void {
    this.active = active;
  }

  update(realDt: number, worldTimeScale: number): void {
    if (!this.active || this.ctx.state !== 'running') return;
    // Time-stretch music gently with Kinematic Static (floor 0.34x keeps tension alive!)
    const musicSpeed = 0.34 + 0.66 * Math.max(0, Math.min(1, worldTimeScale));
    const stepDuration = 60 / (this.bpm * this.tempoBoost) / 2 / musicSpeed; // eighth notes stretched
    this.accumulator += realDt;
    if (this.accumulator >= stepDuration) {
      this.accumulator = Math.min(this.accumulator - stepDuration, stepDuration * 0.5);
      this.triggerStep(this.step, worldTimeScale);
      this.step = (this.step + 1) % 32;
    }
  }

  private triggerStep(step: number, timeScale: number): void {
    const now = this.ctx.currentTime;
    const arpPat = ARP_PATTERNS[this.sectorIndex % ARP_PATTERNS.length];
    const bassPat = BASS_PATTERNS[this.sectorIndex % BASS_PATTERNS.length];

    const pitchDrift = 0.94 + 0.06 * timeScale;
    const stepInBar = step % 8;
    const bar = Math.floor(step / 8);

    // Atmospheric pad chord on bar downbeats
    if (stepInBar === 0) {
      const rootFreq = this.scale[0] * (bar % 2 === 0 ? 0.5 : 0.667) * pitchDrift;
      this.playTone(rootFreq, 'sine', 1.45, 0.055, now, this.padBus ?? this.destination);
      if (this.intensity > 0.3) {
        this.playTone(rootFreq * 1.5, 'triangle', 1.1, 0.03, now, this.padBus ?? this.destination);
      }
    }

    // Soft arpeggio / snow-chimes
    if (stepInBar % 2 === 0 || this.intensity > 0.45) {
      const deg = arpPat[stepInBar];
      const octave = this.timbre === 'alpine' || this.timbre === 'conservatory' ? 2 : 1;
      const freq = this.scale[deg % this.scale.length] * octave * pitchDrift;
      const wave: OscillatorType =
        this.timbre === 'alpine' ? 'triangle' : this.timbre === 'vault' ? 'sawtooth' : 'square';
      const vol = this.timbre === 'alpine' ? 0.032 : 0.022;
      this.playTone(freq, wave, 0.14 + (1 - timeScale) * 0.12, vol, now, this.arpBus ?? this.destination);
    }

    // Bass pulse (+ subterranean octave weight in Sectors 4–5!)
    const bassDeg = bassPat[stepInBar];
    if (bassDeg >= 0 && (this.intensity > 0.2 || stepInBar === 0)) {
      const bassFreq = this.scale[bassDeg % this.scale.length] * 0.5 * pitchDrift;
      this.playTone(bassFreq, 'triangle', 0.2, 0.072, now, this.bassBus ?? this.destination);
      if (this.sectorIndex >= 3 && stepInBar % 4 === 0) {
        this.playTone(bassFreq * 0.5, 'sine', 0.34, 0.055, now, this.bassBus ?? this.destination);
      }
    }

    // Boss lead melody stem + counter-harmony fifth during Phase 2/3 or S/S+ combo!
    if (this.intensity > 0.78 && stepInBar % 2 === 0) {
      const deg = arpPat[(stepInBar + bar * 2) % arpPat.length];
      const leadFreq = this.scale[deg % this.scale.length] * 2 * pitchDrift;
      this.playTone(leadFreq, 'sawtooth', 0.16, 0.018, now, this.leadBus ?? this.destination);
      if (this.intensity >= 0.88 || this.combo >= 8) {
        this.playTone(leadFreq * 1.498, 'triangle', 0.14, 0.012, now, this.leadBus ?? this.destination);
      }
    }

    // Crisp rimshot backbeat accent during high-intensity combat & bosses
    if (this.intensity >= 0.65 && (stepInBar === 2 || stepInBar === 6)) {
      this.playTone(420 + (bar % 2) * 80, 'triangle', 0.042, 0.022 * this.intensity, now, this.destination);
    }

    // Combo-reactive shimmer layer (unlocks at A/S/S+ rank combo >= 6!)
    if (this.combo >= 6 && stepInBar % 2 === 1) {
      const deg = arpPat[(stepInBar + 3) % arpPat.length];
      const shimFreq = this.scale[deg % this.scale.length] * 4 * pitchDrift;
      this.playTone(shimFreq, 'sine', 0.12, this.combo >= 8 ? 0.016 : 0.01, now, this.arpBus ?? this.destination);
    }

    // Subtle crisp hat / kick during combat & boss (double-time fill on high boss phase!)
    if (this.intensity > 0.4) {
      if (stepInBar === 0 || (this.intensity > 0.78 && (stepInBar === 4 || (this.intensity >= 0.92 && stepInBar === 6)))) {
        this.playKick(now, 0.08 * this.intensity);
      }
      if ((stepInBar % 2 === 1 && this.intensity > 0.55) || this.intensity >= 0.9) {
        this.playHat(now, 0.018 * this.intensity);
      }
      if (this.sectorIndex >= 2 && this.intensity >= 0.72 && (stepInBar === 2 || stepInBar === 6)) {
        this.playHat(now, 0.028 * this.intensity);
      }
    }
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    gainPeak: number,
    time: number,
    bus: AudioNode = this.destination
  ): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), time);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gainPeak, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(g);
    g.connect(bus);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private playKick(time: number, gainPeak: number): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
    g.gain.setValueAtTime(gainPeak, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
    osc.connect(g);
    g.connect(this.destination);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  private playHat(time: number, gainPeak: number): void {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(6200, time);
    filter.type = 'highpass';
    filter.frequency.value = 3400;
    g.gain.setValueAtTime(gainPeak * 0.85, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.032);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.destination);
    osc.start(time);
    osc.stop(time + 0.04);
  }
}
