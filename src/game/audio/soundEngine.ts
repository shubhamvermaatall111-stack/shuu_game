import { MaterialType, ProjectileType } from '../types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private sfxVolume = 0.72;
  private musicVolume = 0.28;
  private musicInterval: number | null = null;
  private musicStep = 0;
  private lastStretchTime = 0;
  /** Dynamic music ducking scale (1 = full, 0 = silent) applied while a cinematic beat plays. */
  private musicDuck = 1;
  private duckTimer: number | null = null;
  /** Live music flavour: semitone transposition + step tempo + combat brightness. */
  private theme = { transpose: 0, tempoMs: 340 };
  private combatIntensity = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
    if (this.musicEnabled && !this.musicInterval) {
      this.startMusic();
    }
  }

  public configure(sfxEnabled: boolean, musicEnabled: boolean, sfxVolume: number, musicVolume: number) {
    this.sfxEnabled = sfxEnabled;
    this.musicEnabled = musicEnabled;
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    if (this.musicEnabled) {
      if (!this.musicInterval) this.startMusic();
    } else {
      this.stopMusic();
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.2,
    delay = 0
  ) {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak * this.sfxVolume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, filterFreq: number, gainPeak = 0.2, q = 1.0, filterType: BiquadFilterType = 'bandpass') {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime);
    filter.Q.setValueAtTime(q, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak * this.sfxVolume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    src.stop(ctx.currentTime + duration + 0.02);
  }

  public playUiClick() {
    this.tone(720, 960, 0.06, 'triangle', 0.14);
  }

  public playUiHover() {
    this.tone(520, 620, 0.035, 'sine', 0.06);
  }

  public playStretch(ratio: number) {
    const now = performance.now();
    if (now - this.lastStretchTime < 65) return;
    this.lastStretchTime = now;
    const f = 140 + ratio * 220;
    this.tone(f, f * 1.12, 0.05, 'sawtooth', 0.045);
  }

  public playLaunch(type: ProjectileType) {
    switch (type) {
      case 'plasma':
        this.tone(240, 880, 0.22, 'sawtooth', 0.16);
        this.tone(520, 260, 0.18, 'triangle', 0.12);
        break;
      case 'nuclear':
        this.tone(180, 90, 0.26, 'sawtooth', 0.2);
        this.noise(0.14, 420, 0.12);
        break;
      case 'lightning':
        this.tone(920, 310, 0.18, 'square', 0.12);
        this.noise(0.1, 2400, 0.12);
        break;
      case 'phantom':
        this.tone(680, 1320, 0.26, 'sine', 0.1);
        this.tone(340, 1760, 0.3, 'triangle', 0.06, 0.04);
        break;
      case 'titan':
        this.tone(110, 58, 0.34, 'sawtooth', 0.24);
        this.noise(0.2, 320, 0.16, 0.7, 'lowpass');
        break;
      case 'nova':
        this.tone(520, 1180, 0.2, 'triangle', 0.16);
        this.tone(784, 1568, 0.18, 'sine', 0.12, 0.05);
        break;
      case 'gravity':
        this.tone(160, 44, 0.42, 'sine', 0.22);
        this.tone(320, 88, 0.36, 'triangle', 0.12, 0.05);
        break;
      case 'chrono':
        this.tone(880, 660, 0.24, 'sine', 0.12);
        this.tone(1320, 990, 0.22, 'triangle', 0.1, 0.05);
        break;
      case 'mirage':
        this.tone(600, 940, 0.2, 'sine', 0.12);
        this.noise(0.1, 2600, 0.08, 2.2, 'bandpass');
        break;
      case 'emp':
        this.tone(1240, 200, 0.24, 'square', 0.14);
        this.noise(0.16, 3600, 0.14, 2.4, 'bandpass');
        break;
      case 'meteor':
        this.tone(240, 70, 0.3, 'sawtooth', 0.22);
        this.noise(0.22, 500, 0.16, 0.8, 'lowpass');
        break;
      default:
        this.tone(220, 660, 0.2, 'triangle', 0.18);
        this.noise(0.08, 1200, 0.08);
    }
  }

  public playAbility(type: ProjectileType) {
    switch (type) {
      case 'plasma':
        this.tone(420, 1320, 0.18, 'sawtooth', 0.18);
        this.tone(880, 1760, 0.15, 'sine', 0.14, 0.04);
        break;
      case 'nuclear':
        this.playExplosion(1.3);
        break;
      case 'lightning':
        this.noise(0.28, 3200, 0.22, 2.2, 'bandpass');
        this.tone(1600, 180, 0.25, 'sawtooth', 0.18);
        this.tone(1100, 280, 0.2, 'square', 0.12, 0.06);
        break;
      case 'magnetic':
        this.tone(140, 480, 0.36, 'sine', 0.22);
        this.tone(280, 90, 0.38, 'triangle', 0.16, 0.05);
        break;
      case 'frost':
        this.noise(0.22, 4800, 0.18, 3.0, 'highpass');
        this.tone(1480, 2240, 0.2, 'sine', 0.14);
        this.tone(980, 1760, 0.25, 'triangle', 0.12, 0.05);
        break;
      case 'sonic':
        this.tone(260, 72, 0.32, 'sine', 0.28);
        this.tone(520, 140, 0.28, 'sawtooth', 0.15);
        this.noise(0.18, 900, 0.18, 0.8, 'lowpass');
        break;
      case 'drill':
        this.tone(120, 380, 0.3, 'sawtooth', 0.2);
        this.tone(240, 560, 0.28, 'square', 0.12, 0.03);
        break;
      case 'blackhole':
        this.tone(220, 52, 0.65, 'sine', 0.26);
        this.tone(440, 78, 0.58, 'triangle', 0.16, 0.06);
        this.noise(0.55, 240, 0.16, 1.5, 'lowpass');
        break;
      case 'phantom':
        this.tone(880, 1760, 0.2, 'sine', 0.14);
        this.tone(1240, 620, 0.28, 'triangle', 0.12, 0.06);
        this.noise(0.24, 5200, 0.14, 2.6, 'highpass');
        break;
      case 'titan':
        this.playExplosion(1.5);
        this.noise(0.36, 160, 0.32, 0.6, 'lowpass');
        this.tone(90, 30, 0.4, 'sine', 0.3);
        break;
      case 'nova':
        this.tone(660, 1650, 0.2, 'triangle', 0.18);
        this.tone(990, 2200, 0.2, 'sine', 0.14, 0.08);
        this.tone(1320, 2640, 0.24, 'sawtooth', 0.1, 0.16);
        break;
      case 'gravity':
        this.tone(300, 40, 0.6, 'sine', 0.26);
        this.tone(600, 70, 0.5, 'triangle', 0.14, 0.08);
        this.noise(0.5, 200, 0.16, 1.4, 'lowpass');
        break;
      case 'chrono':
        this.tone(1320, 440, 0.5, 'sine', 0.15);
        this.tone(880, 220, 0.55, 'triangle', 0.14, 0.05);
        break;
      case 'mirage':
        this.tone(1046, 1568, 0.24, 'sine', 0.13);
        this.tone(784, 1174, 0.26, 'triangle', 0.1, 0.07);
        this.noise(0.2, 3000, 0.1, 2.0, 'bandpass');
        break;
      case 'emp':
        this.noise(0.32, 4200, 0.24, 2.6, 'bandpass');
        this.tone(2000, 160, 0.28, 'square', 0.18);
        this.tone(340, 90, 0.3, 'sawtooth', 0.12, 0.05);
        break;
      case 'meteor':
        this.playExplosion(1.7);
        this.noise(0.5, 260, 0.34, 0.6, 'lowpass');
        this.tone(70, 24, 0.55, 'sawtooth', 0.24);
        break;
    }
  }

  public playImpact(material: MaterialType, intensity = 0.6) {
    const clamped = Math.max(0.18, Math.min(1.0, intensity));
    switch (material) {
      case 'wood':
        this.tone(190, 95, 0.09, 'triangle', 0.18 * clamped);
        this.noise(0.06, 650, 0.12 * clamped);
        break;
      case 'glass':
      case 'crystal':
        this.tone(1800 + Math.random() * 600, 950, 0.1, 'sine', 0.16 * clamped);
        this.noise(0.09, 4200, 0.14 * clamped, 2.0, 'highpass');
        break;
      case 'metal':
      case 'alloy':
        this.tone(480 + Math.random() * 140, 220, 0.13, 'square', 0.12 * clamped);
        this.tone(920, 540, 0.12, 'triangle', 0.1 * clamped);
        break;
      case 'stone':
        this.tone(130, 55, 0.11, 'sine', 0.2 * clamped);
        this.noise(0.08, 340, 0.16 * clamped, 0.8, 'lowpass');
        break;
      case 'energy':
        this.tone(680, 1220, 0.1, 'sine', 0.14 * clamped);
        break;
      case 'barrel':
        this.tone(260, 120, 0.1, 'sawtooth', 0.16 * clamped);
        break;
    }
  }

  public playBreak(material: MaterialType) {
    if (material === 'glass' || material === 'crystal') {
      this.noise(0.18, 5200, 0.2, 2.0, 'highpass');
      this.tone(2400, 1200, 0.12, 'triangle', 0.14);
      this.tone(1900, 880, 0.14, 'sine', 0.12, 0.03);
    } else if (material === 'barrel') {
      this.playExplosion(1.1);
    } else if (material === 'energy') {
      this.tone(1200, 260, 0.2, 'sawtooth', 0.18);
    } else if (material === 'metal' || material === 'alloy') {
      this.tone(360, 90, 0.2, 'square', 0.16);
      this.noise(0.14, 1500, 0.14);
    } else {
      this.noise(0.14, 820, 0.18, 1.0, 'lowpass');
      this.tone(160, 60, 0.14, 'triangle', 0.16);
    }
  }

  public playExplosion(scale = 1.0) {
    const s = Math.max(0.6, Math.min(1.8, scale));
    this.noise(0.42 * s, 320, 0.32, 0.6, 'lowpass');
    this.tone(135, 32, 0.45 * s, 'sine', 0.34);
    this.tone(82, 24, 0.5 * s, 'sawtooth', 0.18);
  }

  public playEnemyHit(isBoss = false) {
    this.tone(isBoss ? 190 : 340, isBoss ? 88 : 160, 0.12, 'sawtooth', isBoss ? 0.2 : 0.14);
  }

  public playEnemyDefeat(isBoss = false) {
    if (isBoss) {
      this.playExplosion(1.6);
      this.tone(220, 660, 0.35, 'sawtooth', 0.2, 0.15);
      this.tone(330, 880, 0.4, 'triangle', 0.22, 0.3);
      return;
    }
    this.tone(420, 980, 0.14, 'triangle', 0.16);
    this.tone(620, 220, 0.18, 'square', 0.12, 0.05);
  }

  public playCrystalCollect() {
    this.tone(880, 1320, 0.12, 'sine', 0.16);
    this.tone(1320, 1760, 0.16, 'sine', 0.16, 0.06);
    this.tone(1760, 2200, 0.22, 'triangle', 0.12, 0.12);
  }

  public playPortalWarp() {
    this.tone(280, 1480, 0.18, 'sine', 0.18);
    this.tone(1280, 360, 0.2, 'triangle', 0.14, 0.06);
  }

  public playSwish(streak = 1) {
    const pitchBoost = Math.min(1.6, 1 + (streak - 1) * 0.12);
    // Crisp net whoosh
    this.noise(0.24, 2400 * pitchBoost, 0.22, 1.4, 'bandpass');
    // Rising neon chime chord (authentic arcade hoop swish!)
    this.tone(587.33 * pitchBoost, 880 * pitchBoost, 0.18, 'triangle', 0.2, 0);
    this.tone(880 * pitchBoost, 1174.66 * pitchBoost, 0.22, 'sine', 0.2, 0.06);
    this.tone(1174.66 * pitchBoost, 1760 * pitchBoost, 0.28, 'triangle', 0.16, 0.12);
  }

  public playRimClank() {
    this.tone(620 + Math.random() * 90, 290, 0.09, 'square', 0.12);
    this.tone(940, 480, 0.07, 'triangle', 0.1);
  }

  public playBackboardBank() {
    this.tone(240, 115, 0.08, 'triangle', 0.18);
    this.noise(0.05, 900, 0.08, 1.2, 'bandpass');
  }

  public playBouncePad() {
    this.tone(190, 740, 0.22, 'sine', 0.22);
    this.tone(380, 1080, 0.18, 'triangle', 0.14, 0.04);
  }

  public playBoostRing() {
    this.tone(340, 1280, 0.2, 'sawtooth', 0.14);
    this.noise(0.14, 3000, 0.1, 2.0, 'bandpass');
  }

  public playOnFire() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.03, 0.22, 'sawtooth', 0.11, i * 0.055);
    });
  }

  /** Rising celebratory chime for named CHAOS combo events. */
  public playCombo(tier = 1) {
    const step = Math.max(0, Math.min(4, tier - 1));
    const base = 523.25 * Math.pow(1.14, step);
    this.tone(base, base * 1.5, 0.16, 'triangle', 0.18);
    this.tone(base * 1.26, base * 1.9, 0.18, 'sine', 0.16, 0.05);
    if (tier >= 3) this.tone(base * 1.5, base * 2.4, 0.24, 'sawtooth', 0.12, 0.1);
  }

  /** Heavy mechanical thud for crushers, presses and slamming machinery. */
  public playMechSlam() {
    this.noise(0.3, 240, 0.32, 0.7, 'lowpass');
    this.tone(118, 38, 0.34, 'sine', 0.32);
    this.tone(220, 66, 0.2, 'square', 0.14);
  }

  /** Electrical surge for generators, laser gates and power networks. */
  public playElectric() {
    this.noise(0.24, 3400, 0.18, 2.4, 'bandpass');
    this.tone(1800, 420, 0.2, 'sawtooth', 0.14);
    this.tone(1200, 300, 0.16, 'square', 0.1, 0.05);
  }

  public playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.01, 0.32, 'triangle', 0.2, idx * 0.11);
      this.tone(n / 2, n / 2, 0.36, 'sine', 0.12, idx * 0.11);
    });
  }

  public playFailure() {
    const notes = [330, 293.66, 246.94, 196];
    notes.forEach((n, idx) => {
      this.tone(n, n * 0.96, 0.28, 'sawtooth', 0.12, idx * 0.13);
    });
  }

  /**
   * Temporarily lower the music bed (dynamic ducking) while a cinematic beat plays.
   * The duck eases back to full over the supplied window so cues never cut abruptly.
   */
  public duckMusic(seconds = 1.2, depth = 0.35) {
    const target = Math.max(0, Math.min(1, depth));
    const holdMs = Math.max(0, seconds * 1000);
    if (this.duckTimer !== null) window.clearTimeout(this.duckTimer);
    this.musicDuck = target;
    this.duckTimer = window.setTimeout(() => {
      this.musicDuck = 1;
      this.duckTimer = null;
    }, holdMs);
  }

  /**
   * Re-voice the music bed for a world/boss: `transpose` shifts the tonality in
   * semitones and `tempoMs` sets the step length. Changing tempo restarts the
   * sequencer so the new groove takes effect immediately.
   */
  public setMusicTheme(transpose: number, tempoMs = 340) {
    const tempoChanged = this.theme.tempoMs !== tempoMs;
    this.theme = { transpose, tempoMs };
    if (tempoChanged && this.musicInterval) {
      this.stopMusic();
      this.startMusic();
    }
  }

  /** 0..1 combat heat — brightens and thickens the score without ducking it. */
  public setCombatIntensity(intensity: number) {
    this.combatIntensity = Math.max(0, Math.min(1, intensity));
  }

  public startMusic() {
    if (this.musicInterval || !this.musicEnabled || typeof window === 'undefined') return;
    const bassSeq = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    const arpSeq = [440, 523.25, 659.25, 523.25, 392, 493.88, 587.33, 659.25];
    this.musicInterval = window.setInterval(() => {
      if (!this.musicEnabled || this.musicVolume <= 0 || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const step = this.musicStep % 8;
      const duck = this.musicDuck;
      const ratio = Math.pow(2, this.theme.transpose / 12);
      const heat = this.combatIntensity;
      this.musicStep++;

      // Soft pulsing synth bass
      const bass = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      const bFilter = this.ctx.createBiquadFilter();
      bFilter.type = 'lowpass';
      bFilter.frequency.setValueAtTime(340 + heat * 260, now);
      bass.type = 'sawtooth';
      bass.frequency.setValueAtTime((bassSeq[step] / 2) * ratio, now);
      bGain.gain.setValueAtTime(0.0001, now);
      bGain.gain.linearRampToValueAtTime((0.11 + heat * 0.05) * this.musicVolume * duck, now + 0.03);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      bass.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(this.ctx.destination);
      bass.start(now);
      bass.stop(now + 0.42);

      // Ethereal arpeggio
      if (this.musicStep % 2 === 0) {
        const arp = this.ctx.createOscillator();
        const aGain = this.ctx.createGain();
        arp.type = 'triangle';
        arp.frequency.setValueAtTime(arpSeq[step] * ratio * (1 + heat * 0.4), now);
        aGain.gain.setValueAtTime(0.0001, now);
        aGain.gain.linearRampToValueAtTime((0.045 + heat * 0.02) * this.musicVolume * duck, now + 0.02);
        aGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
        arp.connect(aGain);
        aGain.connect(this.ctx.destination);
        arp.start(now);
        arp.stop(now + 0.34);
      }
    }, this.theme.tempoMs);
  }

  public stopMusic() {
    if (this.musicInterval) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }
}

export const soundEngine = new SoundEngine();
