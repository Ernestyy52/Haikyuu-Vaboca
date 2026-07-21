// Self-generated sound effects via the Web Audio API — no bundled assets, so
// nothing to license. All sounds are short synthesized envelopes gated by the
// user's sound + volume settings. The AudioContext is created lazily on the
// first play (which is always a user gesture, satisfying autoplay policies).

export type SfxName = "tap" | "serve" | "win" | "lose";

interface SfxOptions {
  enabled: boolean;
  volume: number; // 0..1
}

type AudioCtor = typeof AudioContext;

let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor: AudioCtor | undefined =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  return ctx;
}

function blip(
  audio: AudioContext,
  freq: number,
  start: number,
  duration: number,
  peak: number,
  type: OscillatorType = "sine",
): void {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playSfx(name: SfxName, options: SfxOptions): void {
  if (!options.enabled) return;
  const audio = context();
  if (!audio) return;
  if (audio.state === "suspended") void audio.resume();

  const now = audio.currentTime;
  const v = Math.min(1, Math.max(0, options.volume)) * 0.28;
  if (v <= 0) return;

  switch (name) {
    case "tap":
      blip(audio, 660, now, 0.07, v, "triangle");
      break;
    case "serve":
      blip(audio, 440, now, 0.09, v, "square");
      blip(audio, 880, now + 0.06, 0.08, v * 0.8, "square");
      break;
    case "win":
      blip(audio, 523, now, 0.14, v);
      blip(audio, 659, now + 0.12, 0.14, v);
      blip(audio, 784, now + 0.24, 0.22, v);
      break;
    case "lose":
      blip(audio, 392, now, 0.16, v, "sawtooth");
      blip(audio, 294, now + 0.14, 0.28, v * 0.9, "sawtooth");
      break;
  }
}
