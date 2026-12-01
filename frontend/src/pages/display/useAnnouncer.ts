import { useCallback, useEffect, useRef, useState } from 'react';
import { queueApi } from '../../api/endpoints';

export interface Call {
  visitId: number;
  patientName: string;
  doctorName: string;
  roomNumber: string | null;
  queueNumber: number;
  calledAt: string | null;
}

/** How long the invitation stays on screen when there is no sound to wait for. */
const SILENT_DURATION_MS = 9000;
/** Safety net: a stuck audio device must never block the following calls. */
const MAX_AUDIO_MS = 45000;

const AudioContextClass: typeof AudioContext | undefined =
  window.AudioContext ?? (window as any).webkitAudioContext;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Announces called patients strictly one after another: shows `current` and
 * plays the server-generated Tajik speech for it.
 */
export function useAnnouncer() {
  const [current, setCurrent] = useState<Call | null>(null);
  const [soundReady, setSoundReady] = useState(false);
  const context = useRef<AudioContext | null>(null);
  const pending = useRef<Call[]>([]);
  const busy = useRef(false);
  const seen = useRef(new Set<string>());

  useEffect(() => {
    if (!AudioContextClass) return undefined;
    const ctx = new AudioContextClass();
    context.current = ctx;
    const sync = () => setSoundReady(ctx.state === 'running');
    ctx.onstatechange = sync;
    sync();
    return () => {
      ctx.onstatechange = null;
      context.current = null;
      ctx.close().catch(() => undefined);
    };
  }, []);

  /** Browsers only allow sound after a click or a key on the TV remote. */
  const enableSound = useCallback(() => {
    context.current?.resume().catch(() => undefined);
  }, []);

  const playAudio = async (call: Call): Promise<boolean> => {
    const ctx = context.current;
    if (!ctx || ctx.state !== 'running') return false;
    try {
      const data = await queueApi.announcement(call.visitId);
      // Callback form: older TV browsers do not return a promise here.
      const buffer = await new Promise<AudioBuffer>((resolve, reject) => {
        ctx.decodeAudioData(data, resolve, reject);
      });
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      await Promise.race([
        new Promise<void>((resolve) => {
          source.onended = () => resolve();
          source.start();
        }),
        wait(MAX_AUDIO_MS),
      ]);
      return true;
    } catch {
      return false;
    }
  };

  const drain = async () => {
    if (busy.current) return;
    busy.current = true;
    let call = pending.current.shift();
    while (call) {
      setCurrent(call);
      if (!(await playAudio(call))) await wait(SILENT_DURATION_MS);
      setCurrent(null);
      await wait(700); // let the previous invitation leave the screen
      call = pending.current.shift();
    }
    busy.current = false;
  };

  const announce = (call: Call) => {
    const key = `${call.visitId}:${call.calledAt}`;
    if (seen.current.has(key)) return;
    seen.current.add(key);
    pending.current.push(call);
    drain();
  };

  return { current, announce, soundReady, enableSound };
}
