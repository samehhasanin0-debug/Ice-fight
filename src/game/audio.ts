/**
 * Procedural Web Audio synthesizer for:
 * - Dynamic thrilling arctic survival music soundtrack
 * - Wind ambience that shifts with blizzard intensity
 * - Weapon gunfire (SMG / Rifle / LMG / Turret / Soldier)
 * - Attack swings, impacts, player hurt groan/thud, healing chimes
 * - Wall damage/collapse, recruitment horns, and online friend invite pings
 */
class ArcticAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private musicMaster: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicIntensity = 0.4; // 0..1 rises during blizzards/combat
  private muted = false;
  private musicMuted = false;
  private initialized = false;
  private lastStepTime = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(m ? 0 : 0.035, this.ctx.currentTime, 0.15);
    }
    if (this.musicMaster && this.ctx) {
      this.musicMaster.gain.setTargetAtTime(m || this.musicMuted ? 0 : 0.16, this.ctx.currentTime, 0.2);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public toggleMusicMute(): boolean {
    this.musicMuted = !this.musicMuted;
    if (this.musicMaster && this.ctx) {
      this.musicMaster.gain.setTargetAtTime(this.muted || this.musicMuted ? 0 : 0.16, this.ctx.currentTime, 0.2);
    }
    return this.musicMuted;
  }

  public setMusicIntensity(intensity: number): void {
    this.musicIntensity = Math.max(0.2, Math.min(1, intensity));
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.initialized = true;

      // Reusable 2s white noise buffer
      const sampleRate = this.ctx.sampleRate;
      const buffer = this.ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;

      // Looping arctic wind bed
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = buffer;
      windSrc.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 1.6;

      const gain = this.ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.03;

      windSrc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      windSrc.start();

      this.windFilter = filter;
      this.windGain = gain;

      // Music bus
      this.musicMaster = this.ctx.createGain();
      this.musicMaster.gain.value = this.muted || this.musicMuted ? 0 : 0.16;
      this.musicMaster.connect(this.ctx.destination);
      this.startMusicSequencer();
    } catch {
      // Ignore Web Audio failures in restricted environments
    }
  }

  /**
   * Thrilling cinematic arctic action soundtrack (D minor / Phrygian tension pulse)
   */
  private startMusicSequencer(): void {
    if (this.musicTimer !== null) return;
    // D2, F2, G2, E2 tension bass cycle
    const bassNotes = [73.42, 73.42, 87.31, 73.42, 98.0, 98.0, 82.41, 65.41];
    // Cinematic arctic synth motif
    const melodyNotes = [
      293.66, 0, 349.23, 329.63, 293.66, 0, 261.63, 293.66,
      440.0, 0, 392.0, 349.23, 329.63, 0, 293.66, 261.63,
    ];
    const stepMs = 240; // ~125 BPM 8th notes

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicMaster || this.muted || this.musicMuted) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const step = this.musicStep % 16;
      this.musicStep++;

      // Pulsing cinematic bassline
      const bassFreq = bassNotes[Math.floor(step / 2) % bassNotes.length];
      if (step % 2 === 0 || this.musicIntensity > 0.65) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(bassFreq, now);

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(220 + this.musicIntensity * 280, now);
        lp.frequency.exponentialRampToValueAtTime(110, now + 0.19);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.16, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

        osc.connect(lp);
        lp.connect(g);
        g.connect(this.musicMaster);
        osc.start(now);
        osc.stop(now + 0.22);
      }

      // Driving taiko / kick drum on beats 0, 4, 8, 12 (and extra syncopation in combat)
      if (step % 4 === 0 || (this.musicIntensity > 0.58 && (step === 6 || step === 14))) {
        const kick = this.ctx.createOscillator();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(115, now);
        kick.frequency.exponentialRampToValueAtTime(36, now + 0.15);
        const kg = this.ctx.createGain();
        kg.gain.setValueAtTime(0.32, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        kick.connect(kg);
        kg.connect(this.musicMaster);
        kick.start(now);
        kick.stop(now + 0.18);
      }

      // Crisp off-beat metallic hi-hat tension tick
      if (this.noiseBuffer && (step % 2 === 1)) {
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 5200;
        const hg = this.ctx.createGain();
        hg.gain.setValueAtTime(0.025 + this.musicIntensity * 0.03, now);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        hat.connect(hp);
        hp.connect(hg);
        hg.connect(this.musicMaster);
        hat.start(now, Math.random(), 0.055);
      }

      // Atmospheric haunting lead motif
      const mFreq = melodyNotes[step];
      if (mFreq > 0) {
        const lead = this.ctx.createOscillator();
        lead.type = 'triangle';
        lead.frequency.setValueAtTime(mFreq, now);
        const lg = this.ctx.createGain();
        lg.gain.setValueAtTime(0.001, now);
        lg.gain.linearRampToValueAtTime(0.08 + this.musicIntensity * 0.05, now + 0.02);
        lg.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        lead.connect(lg);
        lg.connect(this.musicMaster);
        lead.start(now);
        lead.stop(now + 0.36);
      }

      // Low sustaining atmospheric pad chord every bar
      if (step === 0) {
        [146.83, 174.61, 220.0].forEach((f) => {
          if (!this.ctx || !this.musicMaster) return;
          const pad = this.ctx.createOscillator();
          pad.type = 'sine';
          pad.frequency.setValueAtTime(f, now);
          const pg = this.ctx.createGain();
          pg.gain.setValueAtTime(0.001, now);
          pg.gain.linearRampToValueAtTime(0.045, now + 0.6);
          pg.gain.linearRampToValueAtTime(0.001, now + 3.6);
          pad.connect(pg);
          pg.connect(this.musicMaster);
          pad.start(now);
          pad.stop(now + 3.7);
        });
      }
    }, stepMs);
  }

  public updateWind(blizzardIntensity: number, inShelter: boolean): void {
    if (!this.ctx || !this.windGain || !this.windFilter) return;
    const t = this.ctx.currentTime;
    const shelterMuffle = inShelter ? 0.35 : 1.0;
    const targetGain = this.muted ? 0 : (0.022 + blizzardIntensity * 0.13) * shelterMuffle;
    const targetFreq = (260 + blizzardIntensity * 620) * (inShelter ? 0.6 : 1.0);
    this.windGain.gain.setTargetAtTime(targetGain, t, 0.25);
    this.windFilter.frequency.setTargetAtTime(targetFreq, t, 0.25);
  }

  public playGunshot(kind: 'smg' | 'rifle' | 'lmg' | 'turret' | 'soldier'): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const pitch =
      kind === 'smg' ? 240 : kind === 'rifle' ? 165 : kind === 'lmg' ? 130 : kind === 'turret' ? 150 : 210;
    const vol = kind === 'soldier' ? 0.1 : kind === 'turret' ? 0.12 : 0.2;
    const dur = kind === 'lmg' ? 0.14 : 0.09;

    // Punchy low-mid body
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(pitch + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);

    // Sharp gunpowder crack
    this.playNoiseBurst(dur * 0.85, kind === 'smg' ? 2100 : 1400, vol * 0.9, 380);
  }

  public playFootstep(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStepTime < 0.29) return;
    this.lastStepTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100 + Math.random() * 450;
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now, Math.random() * 1.2, 0.13);
  }

  public playChopWood(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165 + Math.random() * 35, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.12);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    this.playNoiseBurst(0.07, 1400, 0.09);
  }

  public playMineStone(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920 + Math.random() * 240, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.09);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playSwing(): void {
    if (this.muted || !this.ctx) return;
    this.playNoiseBurst(0.12, 860, 0.11, 210);
  }

  public playHit(heavy = false): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(heavy ? 125 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + (heavy ? 0.22 : 0.13));

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.28 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.24 : 0.14));

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    this.playNoiseBurst(0.09, heavy ? 520 : 980, heavy ? 0.16 : 0.1);
  }

  public playPlayerHurt(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Heavy impact thud + sharp hurt sting
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.28);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(680, now);
    lp.frequency.exponentialRampToValueAtTime(160, now + 0.28);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);

    this.playNoiseBurst(0.11, 420, 0.14, 150);
  }

  public playWallHit(destroyed = false): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(destroyed ? 95 : 135, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + (destroyed ? 0.35 : 0.14));
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(destroyed ? 0.24 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (destroyed ? 0.38 : 0.15));
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + (destroyed ? 0.4 : 0.16));
    if (destroyed) {
      this.playNoiseBurst(0.32, 650, 0.18, 180);
    }
  }

  public playBuild(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.11, 0.24].forEach((offset, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190 + i * 35, now + offset);
      osc.frequency.exponentialRampToValueAtTime(75, now + offset + 0.09);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.22, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.12);
    });
    this.playTone(523.25, 0.18, 0.12, 0.28);
    this.playTone(659.25, 0.25, 0.1, 0.34);
  }

  public playWolfGrowl(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115 + Math.random() * 20, now);
    osc.frequency.linearRampToValueAtTime(88, now + 0.25);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playCaptureFanfare(): void {
    if (this.muted || !this.ctx) return;
    const notes = [392.0, 523.25, 659.25, 783.99];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.36, 0.13, idx * 0.11);
    });
  }

  public playLevelUp(): void {
    if (this.muted || !this.ctx) return;
    const notes = [329.63, 440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.45, 0.12, idx * 0.09);
    });
  }

  public playRecruit(): void {
    if (this.muted || !this.ctx) return;
    this.playTone(392.0, 0.16, 0.12, 0);
    this.playTone(523.25, 0.28, 0.12, 0.1);
  }

  public playInvitePing(): void {
    if (this.muted || !this.ctx) return;
    this.playTone(783.99, 0.14, 0.1, 0);
    this.playTone(1046.5, 0.22, 0.11, 0.09);
  }

  public playCoin(): void {
    if (this.muted || !this.ctx) return;
    this.playTone(987.77, 0.1, 0.09, 0);
    this.playTone(1318.51, 0.22, 0.08, 0.06);
  }

  public playHeal(): void {
    if (this.muted || !this.ctx) return;
    // Sparkling warm recovery arpeggio
    this.playTone(440, 0.18, 0.11, 0);
    this.playTone(554.37, 0.22, 0.11, 0.07);
    this.playTone(659.25, 0.28, 0.12, 0.14);
    this.playTone(880, 0.34, 0.1, 0.22);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(freq: number, dur: number, vol: number, delay = 0): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private playNoiseBurst(dur: number, startFreq: number, vol: number, endFreq?: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(startFreq, now);
    if (endFreq) {
      filter.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now, Math.random(), dur + 0.02);
  }
}

export const audio = new ArcticAudio();
