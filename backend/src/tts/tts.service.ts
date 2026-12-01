import { Injectable, Logger, OnModuleDestroy, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChildProcess, fork } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';
import { AnnouncementInput, buildPhrases } from './tajik-text';
import type { TtsProcessMessage } from './tts.process';
import { chime, concat, encodeWav, silence } from './wav';

const MAX_CACHED_PHRASES = 400;
const MAX_PHRASE_LENGTH = 160;
/** Pause between the first and the last name. */
const NAME_PAUSE_SECONDS = 0.35;
const PHRASE_PAUSE_SECONDS = 0.6;

/** Offline Tajik speech: patient names never leave the clinic's server. */
@Injectable()
export class TtsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TtsService.name);
  private worker: ChildProcess | null = null;
  private nextJobId = 1;
  private readonly jobs = new Map<
    number,
    { resolve: (samples: Float32Array) => void; reject: (error: Error) => void }
  >();
  /** Phrases synthesize one at a time, so a burst of calls can't hog the CPU. */
  private queue: Promise<unknown> = Promise.resolve();
  private readonly phrases = new Map<string, Promise<Float32Array>>();

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    this.startWorker();
  }

  onModuleDestroy() {
    this.worker?.kill();
  }

  private startWorker(): ChildProcess | null {
    const modelPath = join(this.configService.get<string>('tts.modelDir')!, 'model.onnx');
    if (!existsSync(modelPath)) {
      this.logger.warn(`Voice model not found at ${modelPath}. Run "npm run tts:download".`);
      return null;
    }
    const lengthScale = this.configService.get<number>('tts.lengthScale')!;
    const worker = fork(join(__dirname, 'tts.process.js'), [modelPath, String(lengthScale)], {
      serialization: 'advanced',
    });
    // The voice alone must not keep scripts such as the seed running.
    worker.unref();
    worker.channel?.unref();
    worker.on('message', (message: TtsProcessMessage) => {
      if (message.type === 'ready') {
        this.logger.log('Tajik voice is ready');
        return;
      }
      const job = this.jobs.get(message.id);
      this.jobs.delete(message.id);
      if (message.type === 'result') job?.resolve(message.samples);
      else job?.reject(new Error(message.message));
    });
    worker.on('error', (error) => this.logger.error(`Voice process failed: ${error}`));
    worker.on('exit', () => {
      // The next phrase starts a fresh process.
      if (this.worker === worker) this.worker = null;
      this.jobs.forEach((job) => job.reject(new Error('Voice process stopped')));
      this.jobs.clear();
    });
    this.worker = worker;
    return worker;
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

  private synthesize(text: string): Promise<Float32Array> {
    const worker = this.worker ?? this.startWorker();
    if (!worker) {
      throw new ServiceUnavailableException('Voice model is not available');
    }
    return new Promise((resolve, reject) => {
      const id = this.nextJobId++;
      this.jobs.set(id, { resolve, reject });
      worker.send({ id, text });
    });
  }
}
