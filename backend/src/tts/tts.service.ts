import { Injectable, Logger, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { existsSync } from 'fs';
import { join } from 'path';
import type { InferenceSession, Tensor as OrtTensor } from 'onnxruntime-node';
import { AnnouncementInput, buildPhrases } from './tajik-text';
import { chime, concat, encodeWav, normalizeSpeech, silence, trimSilence } from './wav';

/** Letter ids of the facebook/mms-tts-tgk model; id 0 doubles as the blank between letters. */
const VOCAB: Record<string, number> = {
  о: 0, ҷ: 1, б: 2, к: 3, я: 4, т: 5, ' ': 6, у: 7, ҳ: 8, ӯ: 9, ч: 10, е: 11, ю: 12, ц: 13,
  з: 14, м: 15, в: 16, п: 17, ь: 18, ф: 20, ш: 21, г: 22, ӣ: 24, ж: 25, э: 26, ё: 27, й: 28,
  ғ: 29, а: 30, ъ: 31, р: 33, с: 34, д: 35, и: 36, л: 37, х: 38, қ: 39, н: 40,
};
const BLANK = 0;
const MAX_CACHED_PHRASES = 400;
const MAX_PHRASE_LENGTH = 160;
/** Pause between the first and the last name. */
const NAME_PAUSE_SECONDS = 0.35;
const PHRASE_PAUSE_SECONDS = 0.6;

/** Offline Tajik speech: patient names never leave the clinic's server. */
@Injectable()
export class TtsService implements OnModuleInit {
  private readonly logger = new Logger(TtsService.name);
  private ort: typeof import('onnxruntime-node') | null = null;
  private session: InferenceSession | null = null;
  private loading: Promise<void> | null = null;
  /** Phrases synthesize one at a time, so a burst of calls can't starve the API of CPU. */
  private queue: Promise<unknown> = Promise.resolve();
  private readonly phrases = new Map<string, Promise<Float32Array>>();

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    // Not awaited: the API must start even if the voice model is missing.
    this.loading = this.load();
  }

  private async load(): Promise<void> {
    const modelPath = join(this.configService.get<string>('tts.modelDir')!, 'model.onnx');
    if (!existsSync(modelPath)) {
      this.logger.warn(`Voice model not found at ${modelPath}. Run "npm run tts:download".`);
      return;
    }
    try {
      this.ort = await import('onnxruntime-node');
      this.session = await this.ort.InferenceSession.create(modelPath, {
        intraOpNumThreads: 2,
        interOpNumThreads: 1,
        enableCpuMemArena: false,
      });
      this.logger.log('Tajik voice is ready');
    } catch (error) {
      this.logger.error(`Could not load the voice model: ${error}`);
    }
  }

  /** Synthesizes ahead of time so the announcement starts instantly when called. */
  prepare(input: AnnouncementInput): void {
    const phrases = Object.values(buildPhrases(input)).filter(Boolean);
    Promise.all(phrases.map((p) => this.speak(p))).catch(() => undefined);
  }

  /** Chime + number + name + where to go; the name and destination are repeated once. */
  async announcement(input: AnnouncementInput): Promise<Buffer> {
    const phrases = buildPhrases(input);
    const [number, firstName, lastName, destination] = await Promise.all([
      this.speak(phrases.number),
      phrases.firstName ? this.speak(phrases.firstName) : silence(0),
      phrases.lastName ? this.speak(phrases.lastName) : silence(0),
      this.speak(phrases.destination),
    ]);
    const name = concat([firstName, silence(NAME_PAUSE_SECONDS), lastName]);
    return encodeWav(
      concat([
        chime(),
        number,
        silence(PHRASE_PAUSE_SECONDS),
        name,
        silence(PHRASE_PAUSE_SECONDS),
        destination,
        silence(1.1),
        name,
        silence(PHRASE_PAUSE_SECONDS),
        destination,
        silence(0.3),
      ]),
    );
  }

  private speak(phrase: string): Promise<Float32Array> {
    const text = phrase.slice(0, MAX_PHRASE_LENGTH);
    const cached = this.phrases.get(text);
    if (cached) {
      // Re-insert so the Map's order works as least-recently-used.
      this.phrases.delete(text);
      this.phrases.set(text, cached);
      return cached;
    }

    const job = this.queue.then(() => this.synthesize(text));
    this.queue = job.catch(() => undefined);
    this.phrases.set(text, job);
    job.catch(() => this.phrases.delete(text));
    if (this.phrases.size > MAX_CACHED_PHRASES) {
      this.phrases.delete(this.phrases.keys().next().value!);
    }
    return job;
  }

  private async synthesize(text: string): Promise<Float32Array> {
    await this.loading;
    if (!this.session || !this.ort) {
      throw new ServiceUnavailableException('Voice model is not available');
    }
    const { Tensor } = this.ort;

    const ids: number[] = [BLANK];
    // Spaces at both edges keep the first and last consonants from being swallowed.
    for (const char of ` ${text} `) {
      const id = VOCAB[char];
      if (id !== undefined) ids.push(id, BLANK);
    }
    const scalar = (value: number) => new Tensor('float32', Float32Array.from([value]), [1]);
    const feeds: Record<string, OrtTensor> = {
      x: new Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
      x_length: new Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
      // Low noise = steady, clear diction; the length scale slows speech down a little.
      noise_scale: scalar(0.333),
      noise_scale_w: scalar(0.4),
      length_scale: scalar(this.configService.get<number>('tts.lengthScale')!),
    };
    const result = await this.session.run(feeds);
    return trimSilence(normalizeSpeech(result.y.data as Float32Array));
  }
}
