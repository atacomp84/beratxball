class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    volume: number = 0.14,
    delay: number = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(30, freqEnd),
        now + duration
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playPaddleHit(): void {
    this.playTone(320, 480, 0.08, 'triangle', 0.15);
  }

  public playWallHit(): void {
    this.playTone(210, 160, 0.055, 'sine', 0.09);
  }

  public playBrickHit(remainingHp: number, combo: number = 1): void {
    if (remainingHp > 0) {
      // Metallic clink for armored/heavy bricks
      this.playTone(540, 420, 0.07, 'square', 0.08);
      this.playTone(880, 740, 0.06, 'triangle', 0.06, 0.01);
    } else {
      const pitchBoost = Math.min(combo * 24, 240);
      this.playTone(460 + pitchBoost, 690 + pitchBoost, 0.09, 'triangle', 0.14);
    }
  }

  public playExplosion(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Low punch + filtered noise burst
    this.playTone(150, 42, 0.24, 'sawtooth', 0.18);

    const bufferSize = Math.floor(ctx.sampleRate * 0.2);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.2);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  public playPowerUp(positive: boolean): void {
    if (positive) {
      this.playTone(523.25, 523.25, 0.07, 'triangle', 0.13, 0);
      this.playTone(659.25, 659.25, 0.07, 'triangle', 0.13, 0.06);
      this.playTone(783.99, 987.77, 0.12, 'triangle', 0.14, 0.12);
    } else {
      this.playTone(360, 240, 0.12, 'sawtooth', 0.1, 0);
      this.playTone(240, 150, 0.14, 'sawtooth', 0.1, 0.1);
    }
  }

  public playLaser(): void {
    this.playTone(980, 260, 0.08, 'sawtooth', 0.07);
  }

  public playLoseLife(): void {
    this.playTone(340, 220, 0.14, 'sawtooth', 0.13, 0);
    this.playTone(220, 110, 0.24, 'sawtooth', 0.14, 0.13);
  }

  public playLevelClear(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq, 0.12, 'triangle', 0.14, idx * 0.09);
    });
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq, 0.16, 'triangle', 0.15, idx * 0.1);
    });
  }

  public playGameOver(): void {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq * 0.92, 0.18, 'sawtooth', 0.11, idx * 0.14);
    });
  }
}

export const arcadeAudio = new ArcadeAudio();
