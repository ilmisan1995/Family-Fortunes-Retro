/**
 * Pure Web Audio API synthesized sound engine for classic TV game show effects.
 * Zero external audio assets required; unlocks cleanly on first user gesture.
 */

let audioCtx: AudioContext | null = null;
let isMuted = false;

export function setSoundMuted(muted: boolean): void {
  isMuted = muted;
}

export function getSoundMuted(): boolean {
  return isMuted;
}

function getContext(): AudioContext | null {
  if (isMuted) return null;
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.16,
  endFreq?: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);
  }
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

/** Classic Family Fortunes "Ting-Ting!" double bell chime for a revealed answer */
export function playCorrectChime(isTopAnswer = false): void {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Metallic bell harmonics
  const notes = isTopAnswer ? [880, 1108.73, 1318.51, 1760] : [783.99, 1046.5];
  notes.forEach((n, idx) => {
    const t = now + idx * (isTopAnswer ? 0.08 : 0.11);
    playTone(ctx, n, t, 0.52, 'triangle', 0.18);
    playTone(ctx, n * 2, t, 0.28, 'sine', 0.06);
  });
}

/** Iconic low dual-buzzer "EH-EHH!" for wrong answer / strike X */
export function playStrikeBuzzer(): void {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const buzz = (start: number, dur: number) => {
    const freqs = [118, 124, 236];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = idx === 2 ? 'square' : 'sawtooth';
      osc.frequency.setValueAtTime(f, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(920, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(idx === 2 ? 0.055 : 0.11, start + 0.012);
      gain.gain.setValueAtTime(idx === 2 ? 0.055 : 0.11, start + dur - 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  };

  buzz(now, 0.24);
  buzz(now + 0.27, 0.42);
}

/** Subtle relay tick used while sweeping LED row open */
export function playLedTick(): void {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 1480, ctx.currentTime, 0.03, 'square', 0.025, 920);
}

/** Subtle studio button press */
export function playClick(): void {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 640, ctx.currentTime, 0.045, 'triangle', 0.06, 420);
}

/** Bright ascending fanfare when awarding pot / winning a round / stealing */
export function playRoundWinFanfare(): void {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  chord.forEach((f, i) => {
    playTone(ctx, f, now + i * 0.075, 0.55, 'triangle', 0.13);
    playTone(ctx, f * 0.5, now + i * 0.075, 0.45, 'sine', 0.06);
  });
}

/** Gentle duplicate / already guessed tap */
export function playAlreadyGuessed(): void {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, 320, now, 0.12, 'triangle', 0.09, 260);
  playTone(ctx, 260, now + 0.13, 0.14, 'triangle', 0.08, 220);
}

/** Victory end-game fanfare */
export function playVictoryFanfare(): void {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const melody: [number, number, number][] = [
    [523.25, 0.0, 0.14],
    [659.25, 0.13, 0.14],
    [783.99, 0.26, 0.14],
    [1046.5, 0.39, 0.26],
    [783.99, 0.63, 0.14],
    [1046.5, 0.77, 0.68],
  ];
  melody.forEach(([freq, offset, dur]) => {
    playTone(ctx, freq, now + offset, dur, 'triangle', 0.15);
    playTone(ctx, freq / 2, now + offset, dur, 'sawtooth', 0.035);
  });
}

/** Soft warning tone when entering Steal Phase */
export function playStealAlert(): void {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, 440, now, 0.18, 'triangle', 0.14);
  playTone(ctx, 554.37, now + 0.17, 0.18, 'triangle', 0.14);
  playTone(ctx, 659.25, now + 0.34, 0.36, 'triangle', 0.16);
}

/** Crisp countdown tick for Fast Money final seconds */
export function playTimerTick(urgent = false): void {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, urgent ? 980 : 660, ctx.currentTime, 0.055, 'triangle', urgent ? 0.09 : 0.045);
}
