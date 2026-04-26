import { useCallback, useEffect, useRef, useState } from 'react';
import { speakText, stopSpeaking } from '@/lib/tts';

interface QueueItem {
  text: string;
  resolve: () => void;
}

/**
 * Priority audio queue.
 *
 * enqueue(text)   — plays after current item finishes. Returns a Promise that
 *                   resolves when this item has finished playing.
 * interrupt(text) — clears the queue, stops what's playing, starts immediately.
 *                   Returns a Promise that resolves when this item finishes.
 * clear()         — stops everything and drains the queue.
 */
export function useAudioQueue() {
  const queueRef = useRef<QueueItem[]>([]);
  const busyRef  = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);

  // Processes the next item in the queue. Safe to call any time.
  const processNext = useCallback(async () => {
    if (busyRef.current || queueRef.current.length === 0) return;

    busyRef.current = true;
    setIsPlaying(true);

    const item = queueRef.current.shift()!;
    try {
      await speakText(item.text);
    } catch {}

    item.resolve();
    busyRef.current = false;
    setIsPlaying(queueRef.current.length > 0);

    // Tail-recurse: pick up next item if one arrived while we were playing
    if (queueRef.current.length > 0) processNext();
  }, []);

  /** Add to back of queue. Resolves when this item finishes playing. */
  const enqueue = useCallback((text: string): Promise<void> => {
    return new Promise<void>((resolve) => {
      queueRef.current.push({ text, resolve });
      processNext();
    });
  }, [processNext]);

  /**
   * High-priority interrupt: clears pending items, stops current audio,
   * plays text immediately. Resolves when done.
   */
  const interrupt = useCallback(async (text: string): Promise<void> => {
    // Resolve and drain all pending items so nothing is left dangling
    const pending = queueRef.current.splice(0);
    pending.forEach(i => i.resolve());
    busyRef.current = false;
    await stopSpeaking();
    return enqueue(text);
  }, [enqueue]);

  const clear = useCallback(async () => {
    const pending = queueRef.current.splice(0);
    pending.forEach(i => i.resolve());
    busyRef.current = false;
    setIsPlaying(false);
    await stopSpeaking();
  }, []);

  useEffect(() => () => { clear(); }, [clear]);

  return { enqueue, interrupt, clear, isPlaying };
}

export type AudioQueue = ReturnType<typeof useAudioQueue>;
