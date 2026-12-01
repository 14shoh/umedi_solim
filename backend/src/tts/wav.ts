/** Small PCM helpers for assembling a mono 16-bit WAV without external tools. */

export const SAMPLE_RATE = 16_000;

export function silence(seconds: number): Float32Array {
  return new Float32Array(Math.round(seconds * SAMPLE_RATE));
}

export function concat(parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((sum, p) => sum + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** Two-note "ding-dong" that draws attention before the announcement. */
export function chime(): Float32Array {
  const out = new Float32Array(Math.round(1.5 * SAMPLE_RATE));
  const strike = (startSec: number, freq: number) => {
    const start = Math.round(startSec * SAMPLE_RATE);
    for (let i = start; i < out.length; i++) {
      const t = (i - start) / SAMPLE_RATE;
      const envelope = Math.min(1, t / 0.008) * Math.exp(-t * 4);
      out[i] +=
        0.32 *
        envelope *
        (Math.sin(2 * Math.PI * freq * t) +
          0.35 * Math.sin(4 * Math.PI * freq * t) +
          0.12 * Math.sin(6 * Math.PI * freq * t));
    }
  };
  strike(0, 783.99);
  strike(0.45, 622.25);
  return fadeOut(out, 0.1);
}

function fadeOut(samples: Float32Array, seconds: number): Float32Array {
  const n = Math.min(samples.length, Math.round(seconds * SAMPLE_RATE));
  for (let i = 0; i < n; i++) {
    samples[samples.length - 1 - i] *= i / n;
  }
  return samples;
}

/** Gently lowers the treble (about -4 dB above 2.8 kHz) so the voice sounds warmer. */
export function soften(samples: Float32Array): Float32Array {
  const k = 1 - Math.exp((-2 * Math.PI * 2800) / SAMPLE_RATE);
  let low = 0;
  return samples.map((s) => {
    low += k * (s - low);
    return low + 0.63 * (s - low);
  });
}

/** Brings speech to one constant level so quiet names are not lost in a noisy hall. */
export function normalizeSpeech(samples: Float32Array): Float32Array {
  let sum = 0;
  let voiced = 0;
  for (const s of samples) {
    if (Math.abs(s) > 0.01) {
      sum += s * s;
      voiced++;
    }
  }
  if (!voiced) return samples;
  const gain = Math.min(0.15 / Math.sqrt(sum / voiced), 4);
  // tanh acts as a soft limiter: never clipped, and at this level barely audible.
  return samples.map((s) => 0.97 * Math.tanh(s * gain));
}

/**
 * Cuts the model's own silence off both ends, so pauses are exactly the ones we
 * insert. A margin keeps soft consonants and trailing vowels intact.
 */
export function trimSilence(samples: Float32Array): Float32Array {
  const threshold = 0.009;
  const margin = Math.round(0.08 * SAMPLE_RATE);
  let start = 0;
  let end = samples.length - 1;
  while (start < end && Math.abs(samples[start]) < threshold) start++;
  while (end > start && Math.abs(samples[end]) < threshold) end--;
  return samples.slice(Math.max(0, start - margin), Math.min(samples.length, end + margin));
}

export function encodeWav(samples: Float32Array): Buffer {
  const dataSize = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buffer;
}
