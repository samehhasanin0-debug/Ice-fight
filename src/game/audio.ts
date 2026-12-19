import type { MusicTrackId } from './types';

export const MUSIC_TRACK_LABELS: Record<MusicTrackId, string> = {
  explore: 'هادئة',
  combat: 'قتال',
  storm: 'عاصفة',
  assault: 'ملحمية',
};

const TRACK_ORDER: MusicTrackId[] = ['explore', 'combat', 'storm', 'assault'];

/**
 * Procedural Web Audio synthesizer for:
 * - 4 distinct dynamic arctic soundtrack themes (Explore, Combat, Storm, Assault)
 * - Wind ambience shifting with blizzard intensity
 * - Weapon gunfire, swings, impacts, player hurt, healing chimes
 * - Wall damage/collapse, war raid horn, recruitment horns, online invite pings
 */
class ArcticAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private musicMaster: GainNode | null = null;
  private sfxMaster: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicIntensity = 0.4;
  private currentTrack: MusicTrackId = 'explore';
  private manualTrackLock = false;
  private muted = false;
  private musicMuted = false;
  private initialized = false;
  private lastStepTime = 0;
  private introScoreTimer: number | null = null;
  private introScorePhase: 'logo' | 'mystery' | 'tension' | 'chase' | 'impact' = 'logo';
  private introScoreStep = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public getTrack(): MusicTrackId {
    return this.currentTrack;
  }

  public cycleMusicTrack(): MusicTrackId {
    this.unlock();
    const idx = TRACK_ORDER.indexOf(this.currentTrack);
    this.currentTrack = TRACK_ORDER[(idx + 1) % TRACK_ORDER.length];
    this.manualTrackLock = true;
    this.musicStep = 0;
    this.restartSequencer();
    return this.currentTrack;
  }

  public setAutoTrack(track: MusicTrackId): void {
    if (this.manualTrackLock) return;
    if (this.currentTrack === track) return;
    this.currentTrack = track;
    this.musicStep = 0;
    this.restartSequencer();
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(m ? 0 : 0.032, this.ctx.currentTime, 0.15);
    }
    if (this.musicMaster && this.ctx) {
      this.musicMaster.gain.setTargetAtTime(m || this.musicMuted ? 0 : 0.17, this.ctx.currentTime, 0.2);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public toggleMusicMute(): boolean {
    this.musicMuted = !this.musicMuted;
    if (this.musicMaster && this.ctx) {
      this.musicMaster.gain.setTargetAtTime(this.muted || this.musicMuted ? 0 : 0.17, this.ctx.currentTime, 0.2);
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

      const sampleRate = this.ctx.sampleRate;
      const buffer = this.ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;

      // Master compressor makes sound effects & music loud and crisp on phone/tablet speakers without clipping
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.14;
      compressor.connect(this.ctx.destination);

      this.sfxMaster = this.ctx.createGain();
      this.sfxMaster.gain.value = 1.2;
      this.sfxMaster.connect(compressor);

      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = buffer;
      windSrc.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 1.6;

      const gain = this.ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.028;

      windSrc.connect(filter);
      filter.connect(gain);
      gain.connect(compressor);
      windSrc.start();

      this.windFilter = filter;
      this.windGain = gain;

      this.musicMaster = this.ctx.createGain();
      this.musicMaster.gain.value = this.muted || this.musicMuted ? 0 : 0.2;
      this.musicMaster.connect(compressor);
      this.startMusicSequencer();

      // Resume audio cleanly whenever Android brings the app back to foreground
      window.__onAndroidResume = () => {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      };
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore Web Audio failures in restricted environments
    }
  }

  private getOutNode(): AudioNode | null {
    if (!this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.sfxMaster ?? this.ctx.destination;
  }

  private restartSequencer(): void {
    if (!this.initialized) return;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.startMusicSequencer();
  }

  /**
   * 4 distinct cinematic arctic survival themes with unique tempo, bass, chords, percussion & lead.
   */
  private startMusicSequencer(): void {
    if (this.musicTimer !== null) return;

    const configs: Record<
      MusicTrackId,
      {
        stepMs: number;
        bass: number[];
        melody: number[];
        chord: number[];
        leadType: OscillatorType;
        bassVol: number;
      }
    > = {
      // Calm atmospheric Nordic exploration (A minor / ~96 BPM)
      explore: {
        stepMs: 310,
        bass: [110.0, 110.0, 87.31, 98.0, 130.81, 98.0, 82.41, 87.31],
        melody: [440, 0, 0, 392, 329.63, 0, 349.23, 0, 523.25, 0, 493.88, 0, 440, 0, 392, 0],
        chord: [220, 261.63, 329.63],
        leadType: 'sine',
        bassVol: 0.1,
      },
      // Fast intense combat skirmish (D minor / ~136 BPM)
      combat: {
        stepMs: 220,
        bass: [73.42, 73.42, 87.31, 73.42, 98.0, 87.31, 82.41, 65.41],
        melody: [293.66, 0, 349.23, 329.63, 293.66, 440, 392, 349.23, 440, 0, 466.16, 440, 392, 349.23, 329.63, 293.66],
        chord: [146.83, 174.61, 220],
        leadType: 'triangle',
        bassVol: 0.17,
      },
      // Eerie Phrygian blizzard tension (E Phrygian / ~118 BPM)
      storm: {
        stepMs: 255,
        bass: [82.41, 82.41, 87.31, 82.41, 73.42, 87.31, 82.41, 61.74],
        melody: [329.63, 0, 349.23, 0, 493.88, 440, 392, 0, 349.23, 0, 329.63, 246.94, 293.66, 0, 261.63, 0],
        chord: [164.81, 174.61, 246.94],
        leadType: 'sine',
        bassVol: 0.14,
      },
      // Heroic war-drum raid & assault theme (G minor / ~146 BPM)
      assault: {
        stepMs: 205,
        bass: [98.0, 98.0, 116.54, 98.0, 130.81, 116.54, 146.83, 110.0],
        melody: [392, 392, 466.16, 392, 587.33, 0, 523.25, 466.16, 587.33, 0, 659.25, 587.33, 523.25, 466.16, 440, 392],
        chord: [196, 233.08, 293.66],
        leadType: 'sawtooth',
        bassVol: 0.18,
      },
    };

    const cfg = configs[this.currentTrack];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicMaster || this.muted || this.musicMuted) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const step = this.musicStep % 16;
      const track = this.currentTrack;
      this.musicStep++;

      // Pulsing bassline
      const bassFreq = cfg.bass[Math.floor(step / 2) % cfg.bass.length];
      if (track === 'explore' ? step % 4 === 0 : step % 2 === 0 || this.musicIntensity > 0.72) {
        const osc = this.ctx.createOscillator();
        osc.type = track === 'explore' ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(bassFreq, now);

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(track === 'explore' ? 240 : 250 + this.musicIntensity * 340, now);
        lp.frequency.exponentialRampToValueAtTime(110, now + 0.18);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(cfg.bassVol, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + (track === 'explore' ? 0.55 : 0.19));

        osc.connect(lp);
        lp.connect(g);
        g.connect(this.musicMaster);
        osc.start(now);
        osc.stop(now + (track === 'explore' ? 0.58 : 0.21));
      }

      // Driving taiko / war drums
      const kickHit =
        track === 'explore'
          ? step === 0 || step === 8
          : track === 'assault'
          ? step % 4 === 0 || step === 2 || step === 10 || step === 14
          : step % 4 === 0 || (this.musicIntensity > 0.6 && (step === 6 || step === 14));

      if (kickHit) {
        const kick = this.ctx.createOscillator();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(track === 'assault' ? 130 : 112, now);
        kick.frequency.exponentialRampToValueAtTime(34, now + 0.15);
        const kg = this.ctx.createGain();
        kg.gain.setValueAtTime(track === 'explore' ? 0.18 : 0.34, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        kick.connect(kg);
        kg.connect(this.musicMaster);
        kick.start(now);
        kick.stop(now + 0.19);
      }

      // Metallic hi-hat / snare crack for battle tracks
      if (this.noiseBuffer && track !== 'explore' && step % 2 === 1) {
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = step === 4 || step === 12 ? 'bandpass' : 'highpass';
        hp.frequency.value = step === 4 || step === 12 ? 1900 : 5400;
        const hg = this.ctx.createGain();
        hg.gain.setValueAtTime(track === 'assault' ? 0.05 : 0.032, now);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        hat.connect(hp);
        hp.connect(hg);
        hg.connect(this.musicMaster);
        hat.start(now, Math.random(), 0.06);
      }

      // Lead motif with gentle filter for sawtooth brass
      const mFreq = cfg.melody[step];
      if (mFreq > 0) {
        const lead = this.ctx.createOscillator();
        lead.type = cfg.leadType;
        lead.frequency.setValueAtTime(mFreq, now);
        const lg = this.ctx.createGain();
        lg.gain.setValueAtTime(0.001, now);
        lg.gain.linearRampToValueAtTime(track === 'assault' ? 0.065 : 0.095, now + 0.02);
        lg.gain.exponentialRampToValueAtTime(0.001, now + 0.33);

        if (cfg.leadType === 'sawtooth') {
          const fl = this.ctx.createBiquadFilter();
          fl.type = 'lowpass';
          fl.frequency.value = 1450;
          lead.connect(fl);
          fl.connect(lg);
        } else {
          lead.connect(lg);
        }
        lg.connect(this.musicMaster);
        lead.start(now);
        lead.stop(now + 0.35);
      }

      // Warm sustaining atmospheric pad chord every bar
      if (step === 0) {
        cfg.chord.forEach((f) => {
          if (!this.ctx || !this.musicMaster) return;
          const pad = this.ctx.createOscillator();
          pad.type = 'sine';
          pad.frequency.setValueAtTime(f, now);
          const pg = this.ctx.createGain();
          pg.gain.setValueAtTime(0.001, now);
          pg.gain.linearRampToValueAtTime(track === 'explore' ? 0.06 : 0.04, now + 0.55);
          pg.gain.linearRampToValueAtTime(0.001, now + 3.4);
          pad.connect(pg);
          pg.connect(this.musicMaster);
          pad.start(now);
          pad.stop(now + 3.5);
        });
      }
    }, cfg.stepMs);
  }

  public updateWind(blizzardIntensity: number, inShelter: boolean): void {
    if (!this.ctx || !this.windGain || !this.windFilter) return;
    const t = this.ctx.currentTime;
    const shelterMuffle = inShelter ? 0.35 : 1.0;
    const targetGain = this.muted ? 0 : (0.02 + blizzardIntensity * 0.125) * shelterMuffle;
    const targetFreq = (260 + blizzardIntensity * 620) * (inShelter ? 0.6 : 1.0);
    this.windGain.gain.setTargetAtTime(targetGain, t, 0.25);
    this.windFilter.frequency.setTargetAtTime(targetFreq, t, 0.25);
  }

  public playWarHorn(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [146.83, 220.0].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      osc.frequency.linearRampToValueAtTime(freq * 1.03, now + 0.55);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(480, now);
      lp.frequency.linearRampToValueAtTime(860, now + 0.35);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + idx * 0.08);
      g.gain.linearRampToValueAtTime(0.11, now + idx * 0.08 + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + 1.0);
    });
  }

  public playGunshot(kind: 'smg' | 'rifle' | 'lmg' | 'turret' | 'soldier' | 'enemy'): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const pitch =
      kind === 'smg'
        ? 240
        : kind === 'rifle'
        ? 165
        : kind === 'lmg'
        ? 130
        : kind === 'turret'
        ? 150
        : kind === 'enemy'
        ? 185
        : 215;
    const vol = kind === 'soldier' || kind === 'enemy' ? 0.08 : kind === 'turret' ? 0.12 : 0.2;
    const dur = kind === 'lmg' ? 0.14 : 0.09;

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

    this.playNoiseBurst(dur * 0.85, kind === 'smg' ? 2100 : 1400, vol * 0.85, 380);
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
    this.playTone(440, 0.18, 0.11, 0);
    this.playTone(554.37, 0.22, 0.11, 0.07);
    this.playTone(659.25, 0.28, 0.12, 0.14);
    this.playTone(880, 0.34, 0.1, 0.22);
  }

  public playIntroLogoChime(): void {
    this.unlock();
    if (this.muted || !this.ctx) return;
    this.playTone(261.63, 1.35, 0.16, 0);
    this.playTone(392.0, 1.25, 0.14, 0.14);
    this.playTone(523.25, 1.45, 0.16, 0.28);
    this.playTone(659.25, 1.65, 0.12, 0.45);
  }

  public playIntroHeartbeat(): void {
    if (this.muted || !this.ctx) return;
    this.playTone(105, 0.18, 0.22, 0);
    this.playTone(84, 0.24, 0.16, 0.22);
  }

  public playIntroBearRoar(): void {
    this.unlock();
    const out = this.getOutNode();
    if (this.muted || !this.ctx || !out) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(168, now);
    osc.frequency.exponentialRampToValueAtTime(102, now + 0.55);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.95);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.95);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.98);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 1.0);

    this.playNoiseBurst(0.85, 520, 0.22, 180);
  }

  public playIntroStartle(): void {
    this.unlock();
    if (this.muted || !this.ctx) return;
    this.playTone(145, 0.35, 0.24, 0);
    this.playTone(390, 0.3, 0.19, 0);
    this.playTone(587.33, 0.45, 0.15, 0.05);
    this.playNoiseBurst(0.35, 1300, 0.18, 280);
  }

  /**
   * Synthesizes an urgent human panic scream (formant-filtered pitch sweep + vibrato + breath burst).
   */
  public playPanicScream(): void {
    this.unlock();
    const out = this.getOutNode();
    if (this.muted || !this.ctx || !out) return;
    const now = this.ctx.currentTime;
    const dur = 0.96;

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(420, now);
    osc1.frequency.exponentialRampToValueAtTime(860, now + 0.16);
    osc1.frequency.linearRampToValueAtTime(740, now + 0.48);
    osc1.frequency.exponentialRampToValueAtTime(340, now + dur);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(428, now);
    osc2.frequency.exponentialRampToValueAtTime(876, now + 0.16);
    osc2.frequency.linearRampToValueAtTime(726, now + 0.48);
    osc2.frequency.exponentialRampToValueAtTime(326, now + dur);

    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(11.5, now);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(18, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 3.0;
    f1.frequency.setValueAtTime(800, now);
    f1.frequency.exponentialRampToValueAtTime(1320, now + 0.22);
    f1.frequency.exponentialRampToValueAtTime(680, now + dur);

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 3.8;
    f2.frequency.setValueAtTime(1650, now);
    f2.frequency.exponentialRampToValueAtTime(2350, now + 0.2);
    f2.frequency.exponentialRampToValueAtTime(1360, now + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.36, now + 0.06);
    env.gain.setValueAtTime(0.32, now + 0.42);
    env.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc1.connect(f1);
    osc2.connect(f1);
    osc1.connect(f2);
    osc2.connect(f2);

    const f2Gain = this.ctx.createGain();
    f2Gain.gain.value = 0.72;
    f1.connect(env);
    f2.connect(f2Gain);
    f2Gain.connect(env);
    env.connect(out);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);
    osc1.stop(now + dur + 0.04);
    osc2.stop(now + dur + 0.04);
    lfo.stop(now + dur + 0.04);

    if (this.noiseBuffer) {
      const breath = this.ctx.createBufferSource();
      breath.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2000, now);
      bp.frequency.exponentialRampToValueAtTime(1180, now + dur);
      bp.Q.value = 1.4;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.001, now);
      bg.gain.linearRampToValueAtTime(0.18, now + 0.05);
      bg.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.92);
      breath.connect(bp);
      bp.connect(bg);
      bg.connect(out);
      breath.start(now, Math.random(), dur + 0.02);
    }
  }

  public startIntroScore(): void {
    this.unlock();
    this.stopIntroScore();
    this.introScorePhase = 'logo';
    this.introScoreStep = 0;
    const tick = () => {
      if (this.muted || !this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
        return;
      }
      if (this.ctx.state !== 'running') return;
      const out = this.sfxMaster ?? this.ctx.destination;
      const s = this.introScoreStep++;
      const now = this.ctx.currentTime;
      const phase = this.introScorePhase;

      const playSynth = (
        freq: number,
        dur: number,
        vol: number,
        type: OscillatorType = 'sawtooth',
        cutoff = 780
      ) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(cutoff, now);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(flt);
        flt.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      };

      if (phase === 'logo') {
        if (s % 4 === 0) playSynth(130.81, 1.3, 0.14, 'triangle', 460);
        if (s % 4 === 0) playSynth(196.0, 1.15, 0.09, 'sine', 680);
        if (s % 4 === 2) playSynth(261.63, 0.9, 0.075, 'sine', 1100);
      } else if (phase === 'mystery') {
        if (s % 4 === 0) {
          playSynth(110.0, 1.15, 0.15, 'triangle', 420);
          playSynth(164.81, 0.9, 0.07, 'sine', 560);
        }
        if (s % 4 === 2) {
          playSynth(116.54, 0.75, 0.1, 'sine', 380);
        }
        if (s % 2 === 1) {
          this.playTone(329.63, 0.45, 0.055, 0);
        }
      } else if (phase === 'tension') {
        playSynth(s % 2 === 0 ? 110.0 : 116.54, 0.28, 0.15, 'sawtooth', 640);
        if (s % 2 === 0) this.playTone(440, 0.22, 0.065, 0);
        else this.playTone(466.16, 0.22, 0.06, 0);
        if (s % 4 === 0) this.playIntroHeartbeat();
      } else if (phase === 'chase') {
        const bassSeq = [110, 110, 130.81, 110, 146.83, 130.81, 116.54, 110];
        const bass = bassSeq[s % bassSeq.length];
        playSynth(bass, 0.22, 0.2, 'sawtooth', 980);
        const kick = this.ctx.createOscillator();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(s % 2 === 0 ? 145 : 108, now);
        kick.frequency.exponentialRampToValueAtTime(46, now + 0.16);
        const kGain = this.ctx.createGain();
        kGain.gain.setValueAtTime(s % 2 === 0 ? 0.28 : 0.18, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        kick.connect(kGain);
        kGain.connect(out);
        kick.start(now);
        kick.stop(now + 0.2);

        if (s % 4 === 0) {
          playSynth(220, 0.4, 0.095, 'sawtooth', 1400);
          playSynth(233.08, 0.4, 0.075, 'sawtooth', 1200);
        }
        this.playNoiseBurst(0.09, 1500, 0.075, 520);
      } else if (phase === 'impact') {
        if (s % 6 === 0) {
          playSynth(98.0, 0.9, 0.16, 'triangle', 420);
        }
      }
    };
    tick();
    this.introScoreTimer = window.setInterval(tick, 260);
  }

  public setIntroScorePhase(phase: 'logo' | 'mystery' | 'tension' | 'chase' | 'impact'): void {
    this.introScorePhase = phase;
  }

  public stopIntroScore(): void {
    if (this.introScoreTimer !== null) {
      window.clearInterval(this.introScoreTimer);
      this.introScoreTimer = null;
    }
  }

  public dispose(): void {
    this.stopIntroScore();
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(freq: number, dur: number, vol: number, delay = 0): void {
    if (!this.ctx) return;
    const out = this.getOutNode();
    if (!out) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private playNoiseBurst(dur: number, startFreq: number, vol: number, endFreq?: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const out = this.getOutNode();
    if (!out) return;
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
    gain.connect(out);
    src.start(now, Math.random(), dur + 0.02);
  }
}

export const audio = new ArcticAudio();
