import { MoonPhase, MusicIntensity } from '../types/game';

class SoundSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private sfxVolume = 0.85;
  private bgmVolume = 0.45;
  private musicIntensity: MusicIntensity = 'CALM';
  private noiseBuffer: AudioBuffer | null = null;

  private bgmInterval: number | null = null;
  private bgmStep = 0;
  private bgmGainNode: GainNode | null = null;
  private bgmFilterNode: BiquadFilterNode | null = null;
  private vinylSource: AudioBufferSourceNode | null = null;
  private riserDuckUntil = 0;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.updateBgmGain();
  }

  public setVolumes(bgmVolume: number, sfxVolume: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, bgmVolume));
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.updateBgmGain();
  }

  public setMusicIntensity(intensity: MusicIntensity): void {
    if (this.musicIntensity === intensity) return;
    this.musicIntensity = intensity;
    this.updateBgmFilter();
    this.updateBgmGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.ensureBgmBus();
    this.startBgmLoop();
  }

  private ensureBgmBus(): void {
    if (!this.ctx || this.bgmGainNode) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = this.musicIntensity === 'COMBAT' ? 6800 : 940;
    filter.Q.value = 0.9;

    const gain = this.ctx.createGain();
    const level = this.muted ? 0 : this.bgmVolume * (this.musicIntensity === 'COMBAT' ? 0.24 : 0.16);
    gain.gain.value = level;

    filter.connect(gain).connect(this.ctx.destination);
    this.bgmFilterNode = filter;
    this.bgmGainNode = gain;

    this.startVinylLayer();
  }

  private startVinylLayer(): void {
    if (!this.ctx || !this.bgmGainNode || this.vinylSource) return;
    const len = Math.floor(this.ctx.sampleRate * 2.0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      const pop = Math.random() < 0.00055 ? (Math.random() - 0.5) * 0.45 : 0;
      data[i] = lastOut * 0.25 + pop;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 420;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;

    const vGain = this.ctx.createGain();
    vGain.gain.value = 0.06;

    src.connect(hp).connect(lp).connect(vGain).connect(this.bgmGainNode);
    src.start();
    this.vinylSource = src;
  }

  private updateBgmGain(): void {
    if (this.bgmGainNode && this.ctx) {
      const scale = this.musicIntensity === 'COMBAT' ? 0.24 : 0.16;
      const target = this.muted ? 0 : this.bgmVolume * scale;
      this.bgmGainNode.gain.setTargetAtTime(target, this.ctx.currentTime, 0.07);
    }
  }

  private updateBgmFilter(): void {
    if (!this.bgmFilterNode || !this.ctx) return;
    if (this.ctx.currentTime < this.riserDuckUntil) return;
    const targetFreq = this.musicIntensity === 'COMBAT' ? 6800 : 940;
    this.bgmFilterNode.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.12);
  }

  private startBgmLoop(): void {
    if (this.bgmInterval !== null || typeof window === 'undefined') return;
    // 16-step dark Phonk sequencer (~125 BPM, 120ms per 16th)
    const cowbellNotes = [
      587.33, 0, 698.46, 0,
      880.0, 0, 783.99, 698.46,
      587.33, 0, 698.46, 932.33,
      880.0, 0, 659.25, 0,
    ];
    const subPairs: Record<number, [number, number]> = {
      0: [36.71, 36.71], // D1
      6: [43.65, 49.0], // F1 -> G1 glide
      8: [36.71, 43.65], // D1 -> F1 glide
      14: [58.27, 55.0], // Bb1 -> A1 glide
    };

    this.bgmInterval = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.bgmVolume <= 0.01) {
        return;
      }
      this.ensureBgmBus();
      if (!this.bgmFilterNode) return;

      const now = this.ctx.currentTime;
      const step = this.bgmStep % 16;
      this.bgmStep += 1;
      const isCombat = this.musicIntensity === 'COMBAT';

      // Restore filter cutoff after an execution riser duck
      if (now >= this.riserDuckUntil) {
        const desiredCutoff = isCombat ? 6800 : 940;
        this.bgmFilterNode.frequency.setTargetAtTime(desiredCutoff, now, 0.1);
      }

      // 1. Punchy 808 Kick
      if (isCombat ? step === 0 || step === 3 || step === 6 || step === 10 : step === 0 || step === 8) {
        this.playPhonkKick(now, isCombat ? 0.56 : 0.34);
      }

      // 2. Snappy Phonk Snare / Rim
      if (step === 4 || step === 12) {
        this.playPhonkSnare(now, isCombat ? 0.36 : 0.16);
      }

      // 3. Crisp Hi-hats (steady 8ths + combat 16th triplets/ghosts)
      if (step % 2 === 0 || (isCombat && (step === 3 || step === 7 || step === 11 || step === 15))) {
        const accent = step % 4 === 2 ? 0.18 : 0.1;
        this.playPhonkHat(now, isCombat ? accent : accent * 0.5, step === 14 && isCombat);
      }

      // 4. Sub-bass with smooth Phonk glides
      const sub = subPairs[step];
      if (sub) {
        this.playPhonkSub(now, sub[0], sub[1], step === 0 || step === 8 ? 0.42 : 0.24, isCombat ? 0.52 : 0.34);
      }

      // 5. 808 Cowbell Motif
      const cbFreq = cowbellNotes[step];
      if (cbFreq > 0 && (isCombat || step % 4 === 0)) {
        this.playPhonkCowbell(now, cbFreq, isCombat ? 0.26 : 0.14);
      }
    }, 120);
  }

  private playPhonkKick(now: number, vol: number): void {
    if (!this.ctx || !this.bgmFilterNode) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(142, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(this.bgmFilterNode);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  private playPhonkSnare(now: number, vol: number): void {
    if (!this.ctx || !this.bgmFilterNode) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(this.ctx);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850, now);
    bp.Q.value = 1.2;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    noise.connect(bp).connect(nGain).connect(this.bgmFilterNode);
    noise.start(now);
    noise.stop(now + 0.14);

    const body = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195, now);
    body.frequency.exponentialRampToValueAtTime(95, now + 0.07);
    bGain.gain.setValueAtTime(vol * 0.55, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    body.connect(bGain).connect(this.bgmFilterNode);
    body.start(now);
    body.stop(now + 0.09);
  }

  private playPhonkHat(now: number, vol: number, open: boolean): void {
    if (!this.ctx || !this.bgmFilterNode) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(this.ctx);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7400, now);

    const gain = this.ctx.createGain();
    const dur = open ? 0.11 : 0.036;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(hp).connect(gain).connect(this.bgmFilterNode);
    noise.start(now);
    noise.stop(now + dur + 0.01);
  }

  private playPhonkSub(now: number, fStart: number, fEnd: number, dur: number, vol: number): void {
    if (!this.ctx || !this.bgmFilterNode) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(fStart, now);
    if (fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(fEnd, now + Math.min(0.18, dur * 0.6));
    }

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(175, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(lp).connect(gain).connect(this.bgmFilterNode);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private playPhonkCowbell(now: number, baseFreq: number, vol: number): void {
    if (!this.ctx || !this.bgmFilterNode) return;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(baseFreq * 1.35, now);
    bp.Q.value = 2.6;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.005);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'square';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(baseFreq, now);
    osc2.frequency.setValueAtTime(baseFreq * 1.485, now);

    osc1.connect(bp);
    osc2.connect(bp);
    bp.connect(env).connect(this.bgmFilterNode);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.19);
    osc2.stop(now + 0.19);
  }

  public playExecutionRiser(durationSec = 0.42): void {
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Brief low-pass drop on the BGM right before the Straw Hat execution slash
    if (this.bgmFilterNode && !this.muted && this.bgmVolume > 0.01) {
      this.riserDuckUntil = now + durationSec;
      this.bgmFilterNode.frequency.cancelScheduledValues(now);
      this.bgmFilterNode.frequency.setValueAtTime(this.bgmFilterNode.frequency.value, now);
      this.bgmFilterNode.frequency.exponentialRampToValueAtTime(190, now + 0.08);
      this.bgmFilterNode.frequency.setValueAtTime(190, now + Math.max(0.1, durationSec - 0.05));
      this.bgmFilterNode.frequency.exponentialRampToValueAtTime(
        this.musicIntensity === 'COMBAT' ? 6800 : 940,
        now + durationSec + 0.04
      );
    }

    if (this.muted || this.sfxVolume <= 0.01) return;

    // Filtered noise + pitch riser leading right into the execution slash
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(this.ctx);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3.5;
    bp.frequency.setValueAtTime(280, now);
    bp.frequency.exponentialRampToValueAtTime(2800, now + durationSec);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(this.sfx(0.02), now);
    nGain.gain.exponentialRampToValueAtTime(this.sfx(0.18), now + durationSec - 0.02);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec + 0.03);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + durationSec);
    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(this.sfx(0.015), now);
    oGain.gain.exponentialRampToValueAtTime(this.sfx(0.09), now + durationSec - 0.02);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec + 0.02);

    noise.connect(bp).connect(nGain).connect(this.ctx.destination);
    osc.connect(oGain).connect(this.ctx.destination);
    noise.start(now);
    osc.start(now);
    noise.stop(now + durationSec + 0.04);
    osc.stop(now + durationSec + 0.04);
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || this.sfxVolume <= 0.01) return null;
    this.unlock();
    return this.ctx;
  }

  private sfx(val: number): number {
    return val * this.sfxVolume;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public playPistolShot(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.07);
    gain.gain.setValueAtTime(this.sfx(0.085), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(this.sfx(0.07), now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    noise.connect(hp).connect(ng).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.06);
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(410, now + 0.11);
    gain.gain.setValueAtTime(this.sfx(0.09), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playDash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.16);
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.sfx(0.16), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.18);
  }

  public playSlash(phase: MoonPhase): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    const noiseGain = ctx.createGain();

    if (phase === 'CRESCENT') {
      filter.frequency.setValueAtTime(2400, now);
      filter.frequency.exponentialRampToValueAtTime(850, now + 0.11);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.1);
      noiseGain.gain.setValueAtTime(this.sfx(0.13), now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      oscGain.gain.setValueAtTime(this.sfx(0.07), now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    } else if (phase === 'HALF') {
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(480, now + 0.16);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.16);
      noiseGain.gain.setValueAtTime(this.sfx(0.15), now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      oscGain.gain.setValueAtTime(this.sfx(0.08), now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    } else {
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.24);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
      noiseGain.gain.setValueAtTime(this.sfx(0.18), now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      oscGain.gain.setValueAtTime(this.sfx(0.09), now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    }

    noise.connect(filter).connect(noiseGain).connect(ctx.destination);
    osc.connect(oscGain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.26);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playHit(heavy: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(heavy ? 160 : 250, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + (heavy ? 0.14 : 0.08));
    gain.gain.setValueAtTime(this.sfx(heavy ? 0.18 : 0.11), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.15 : 0.09));
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playParry(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [987.77, 1479.98, 2217.46];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.015, now + 0.35);
      gain.gain.setValueAtTime(this.sfx(0.11 / (idx + 1)), now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }

  public playPhaseSwitch(phase: MoonPhase): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = phase === 'CRESCENT' ? 587.33 : phase === 'HALF' ? 440 : 329.63;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.25, now + 0.09);
    gain.gain.setValueAtTime(this.sfx(0.07), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playPlayerHurt(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.24);
    gain.gain.setValueAtTime(this.sfx(0.2), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public playMoonBurst(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [261.63, 392.0, 523.25, 783.99];
    chord.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.45);
      gain.gain.setValueAtTime(this.sfx(0.08), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.48);
    });
  }

  public playHeal(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.06;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(this.sfx(0.08), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playTelegraph(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.08);
    gain.gain.setValueAtTime(this.sfx(0.045), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playChapterClear(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [329.63, 440.0, 554.37, 659.25].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(this.sfx(0.09), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }
}

export const soundSynth = new SoundSynth();
