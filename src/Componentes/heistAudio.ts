import type { FloorType } from '../game/types';

class HeistAudioEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private noiseBuffer: AudioBuffer | null = null;
  private alarmOsc: OscillatorNode | null = null;
  private alarmGain: GainNode | null = null;
  private alarmLfo: OscillatorNode | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 1.5;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopAlarm();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock() {
    this.ensureContext();
  }

  public playFootstep(floor: FloorType, sprinting: boolean, isPast = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const vol = (sprinting ? 0.14 : 0.055) * (isPast ? 0.45 : 1);

    // Filtered noise transient for shoe sole contact
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    if (floor === 'marble' || floor === 'tile') {
      filter.frequency.value = sprinting ? 1400 : 1050;
      filter.Q.value = 2.4;
    } else if (floor === 'wood' || floor === 'teak') {
      filter.frequency.value = sprinting ? 520 : 410;
      filter.Q.value = 1.6;
    } else if (floor === 'carpet') {
      filter.frequency.value = sprinting ? 430 : 320;
      filter.Q.value = 0.9;
    } else if (floor === 'garden') {
      filter.frequency.value = sprinting ? 1150 : 880;
      filter.Q.value = 1.1;
    } else {
      filter.frequency.value = sprinting ? 850 : 650;
      filter.Q.value = 1.2;
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (floor === 'marble' ? 0.08 : 0.1));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.12);

    // Subtle heel thud
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(floor === 'wood' ? 115 : 145, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.055);
    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(vol * 0.7, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(thudGain);
    thudGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playKeyboardClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2400 + Math.random() * 1100;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, Math.random() * 0.5, 0.03);
  }

  public playTerminalComplete() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [587.33, 880];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.09, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.15);
    });
  }

  public playKeycardPickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.setValueAtTime(1320, now + 0.06);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playDoorOpen(heavyVault = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    if (heavyVault) {
      // Heavy steel bolt clank + hydraulic creak
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.linearRampToValueAtTime(58, now + 0.45);
      osc.frequency.linearRampToValueAtTime(74, now + 0.9);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, now);
      filter.Q.value = 6;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.0);

      // Bolt release thump
      const clank = ctx.createOscillator();
      clank.type = 'square';
      clank.frequency.setValueAtTime(210, now);
      clank.frequency.exponentialRampToValueAtTime(55, now + 0.12);
      const clankGain = ctx.createGain();
      clankGain.gain.setValueAtTime(0.14, now);
      clankGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      clank.connect(clankGain);
      clankGain.connect(ctx.destination);
      clank.start(now);
      clank.stop(now + 0.15);
    } else {
      // Crisp latch + wooden/glass door swing
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 600;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now, 0, 0.15);
    }
  }

  public playSafeTick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1600 + Math.random() * 400, now);
    osc.frequency.exponentialRampToValueAtTime(600, now + 0.02);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  public playWalkieStatic() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Walkie-talkie squelch burst
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2100;
    filter.Q.value = 3.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
    gain.gain.setValueAtTime(0.09, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, 0.1, 0.26);

    // Squelch beep
    const beep = ctx.createOscillator();
    beep.type = 'sine';
    beep.frequency.setValueAtTime(1420, now);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.045, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    beep.connect(bGain);
    bGain.connect(ctx.destination);
    beep.start(now);
    beep.stop(now + 0.055);
  }

  public playTapeRewind() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Analog cassette rewind whir + pitched sweep
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.35);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.65);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 780;
    filter.Q.value = 2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.08);
    gain.gain.setValueAtTime(0.12, now + 0.5);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.7);

    // Tape hiss flutter
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'highpass';
    nFilter.frequency.value = 1800;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.08, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    src.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(ctx.destination);
    src.start(now, 0, 0.66);

    // Mechanical tape stop clack at end
    const clack = ctx.createOscillator();
    clack.type = 'square';
    clack.frequency.setValueAtTime(140, now + 0.64);
    clack.frequency.exponentialRampToValueAtTime(45, now + 0.7);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.12, now + 0.64);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.71);
    clack.connect(cGain);
    cGain.connect(ctx.destination);
    clack.start(now + 0.64);
    clack.stop(now + 0.72);
  }

  public startAlarm() {
    const ctx = this.ensureContext();
    if (!ctx || this.alarmOsc) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640, now);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 2.4;

    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 210;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1850;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.12);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    lfo.start(now);

    this.alarmOsc = osc;
    this.alarmLfo = lfo;
    this.alarmGain = gain;
  }

  public stopAlarm() {
    try {
      if (this.alarmGain && this.ctx) {
        this.alarmGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      }
      this.alarmOsc?.stop();
      this.alarmLfo?.stop();
    } catch {
      // Ignore already stopped
    }
    this.alarmOsc = null;
    this.alarmLfo = null;
    this.alarmGain = null;
  }

  public playCoinPickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [1318.5, 1975.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.06, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.17);
    });
  }

  public playVictoryFanfare() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Cascading metallic coin & gold clinks (0.0s .. 0.48s)
    const coinFreqs = [1396.9, 1760.0, 2093.0, 1567.98, 2349.32, 2637.02, 3135.96];
    coinFreqs.forEach((freq, idx) => {
      const t = now + idx * 0.062;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const overtone = ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 1.5, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);

      osc.connect(gain);
      overtone.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      overtone.start(t);
      osc.stop(t + 0.2);
      overtone.stop(t + 0.2);
    });

    // 2. Triumphant brass/synth fanfare melody & final chord (0.28s .. 1.55s)
    const fanfare: Array<{ freq: number; start: number; dur: number; vol: number }> = [
      { freq: 523.25, start: 0.26, dur: 0.16, vol: 0.11 }, // C5
      { freq: 659.25, start: 0.40, dur: 0.16, vol: 0.11 }, // E5
      { freq: 783.99, start: 0.54, dur: 0.22, vol: 0.12 }, // G5
      { freq: 1046.5, start: 0.74, dur: 0.78, vol: 0.13 }, // C6 lead
      { freq: 523.25, start: 0.74, dur: 0.78, vol: 0.09 }, // C5 harmony
      { freq: 659.25, start: 0.74, dur: 0.78, vol: 0.08 }, // E5 harmony
      { freq: 783.99, start: 0.74, dur: 0.78, vol: 0.08 }, // G5 harmony
    ];

    fanfare.forEach((n) => {
      const t = now + n.start;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, t);

      const warm = ctx.createOscillator();
      warm.type = 'sawtooth';
      warm.frequency.setValueAtTime(n.freq * 0.5, t);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(n.vol, t + 0.025);
      gain.gain.setValueAtTime(n.vol * 0.88, t + n.dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.001, t + n.dur);

      osc.connect(filter);
      warm.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      warm.start(t);
      osc.stop(t + n.dur + 0.03);
      warm.stop(t + n.dur + 0.03);
    });
  }

  public playLootSuccess() {
    this.playVictoryFanfare();
  }

  public playVanEscape() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Rear van doors slam shut at t=0.58s
    const slam = ctx.createOscillator();
    slam.type = 'triangle';
    slam.frequency.setValueAtTime(125, now + 0.58);
    slam.frequency.exponentialRampToValueAtTime(38, now + 0.72);
    const slamGain = ctx.createGain();
    slamGain.gain.setValueAtTime(0.001, now + 0.58);
    slamGain.gain.linearRampToValueAtTime(0.2, now + 0.6);
    slamGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    slam.connect(slamGain);
    slamGain.connect(ctx.destination);
    slam.start(now + 0.58);
    slam.stop(now + 0.76);

    // 2. Engine ignition & acceleration rumble from t=0.95s..2.05s
    const eng = ctx.createOscillator();
    eng.type = 'sawtooth';
    eng.frequency.setValueAtTime(48, now + 0.92);
    eng.frequency.linearRampToValueAtTime(86, now + 1.35);
    eng.frequency.exponentialRampToValueAtTime(145, now + 2.0);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now + 0.92);
    filter.frequency.linearRampToValueAtTime(580, now + 1.9);

    const engGain = ctx.createGain();
    engGain.gain.setValueAtTime(0.001, now + 0.92);
    engGain.gain.linearRampToValueAtTime(0.14, now + 1.15);
    engGain.gain.exponentialRampToValueAtTime(0.001, now + 2.05);

    eng.connect(filter);
    filter.connect(engGain);
    engGain.connect(ctx.destination);
    eng.start(now + 0.92);
    eng.stop(now + 2.08);
  }

  public playPaperClue() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2200;
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, 0.2, 0.14);
  }

  public playKeypadKey(digit = 5) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680 + digit * 45, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playKeypadSuccess() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [784, 987.77, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.065);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.09, now + i * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.19);
    });
    this.playDoorOpen(true);
  }

  public playKeypadError() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.12].forEach((offset) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, now + offset);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.08, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.095);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    });
  }
}

export const heistAudio = new HeistAudioEngine();
