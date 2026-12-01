/**
 * Runs the voice model in its own process: onnxruntime's run() is synchronous
 * and would otherwise freeze every API request for seconds per announcement.
 * A native crash in the model also can't take the API down with it.
 */
import { setPriority } from 'os';
import * as ort from 'onnxruntime-node';
import { normalizeSpeech, soften, trimSilence } from './wav';

export type TtsProcessMessage =
  | { type: 'ready' }
  | { type: 'result'; id: number; samples: Float32Array }
  | { type: 'error'; id: number; message: string };

/** Letter ids of the facebook/mms-tts-tgk model; id 0 doubles as the blank between letters. */
const VOCAB: Record<string, number> = {
  о: 0, ҷ: 1, б: 2, к: 3, я: 4, т: 5, ' ': 6, у: 7, ҳ: 8, ӯ: 9, ч: 10, е: 11, ю: 12, ц: 13,
  з: 14, м: 15, в: 16, п: 17, ь: 18, ф: 20, ш: 21, г: 22, ӣ: 24, ж: 25, э: 26, ё: 27, й: 28,
  ғ: 29, а: 30, ъ: 31, р: 33, с: 34, д: 35, и: 36, л: 37, х: 38, қ: 39, н: 40,
};
const BLANK = 0;

const modelPath = process.argv[2];
const lengthScale = Number(process.argv[3]);
const send = (message: TtsProcessMessage) => process.send?.(message);

async function synthesize(session: ort.InferenceSession, text: string): Promise<Float32Array> {
  const ids: number[] = [BLANK];
  // Spaces at both edges keep the first and last consonants from being swallowed.
  for (const char of ` ${text} `) {
    const id = VOCAB[char];
    if (id !== undefined) ids.push(id, BLANK);
  }
  const scalar = (value: number) => new ort.Tensor('float32', Float32Array.from([value]), [1]);
  const result = await session.run({
    x: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
    x_length: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
    // Low noise = steady, clear diction; the length scale slows speech down a little.
    noise_scale: scalar(0.333),
    noise_scale_w: scalar(0.4),
    length_scale: scalar(lengthScale),
  });
  return trimSilence(normalizeSpeech(soften(result.y.data as Float32Array)));
}

async function main() {
  try {
    // The API and the database always get the CPU first.
    setPriority(10);
  } catch {
    // Not essential.
  }
  const session = await ort.InferenceSession.create(modelPath, {
    intraOpNumThreads: 2,
    interOpNumThreads: 1,
    enableCpuMemArena: false,
  });
  process.on('message', async ({ id, text }: { id: number; text: string }) => {
    try {
      const samples = await synthesize(session, text);
      send({ type: 'result', id, samples });
    } catch (error) {
      send({ type: 'error', id, message: String(error) });
    }
  });
  send({ type: 'ready' });
}

// Never outlive the API.
process.on('disconnect', () => process.exit());

main().catch((error) => {
  console.error(`Could not load the voice model: ${error}`);
  process.exit(1);
});
