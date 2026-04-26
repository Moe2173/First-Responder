import { useCallback, useEffect, useRef } from 'react';
import type { DepthFeedback } from '@/hooks/useCompressionSensor';

const INTERVAL_MS        = 2500;  // coaching fires every 2.5 s when CPR is active
const RATE_CRITICAL_LOW  = 80;    // below this → interrupt
const RATE_CRITICAL_HIGH = 140;   // above this → interrupt
const RATE_MIN           = 100;
const RATE_MAX           = 120;

export interface CPRFeedback {
  text: string;
  interrupt: boolean; // true = stop ARIA and play immediately
}

/**
 * Real-time CPR coaching hook.
 * Fires onFeedback every ~2.5 s while active, based on compression rate and depth.
 *
 * interrupt=true  → caller should use audioQueue.interrupt() (critical)
 * interrupt=false → caller should use audioQueue.enqueue() only when idle
 */
export function useCPRMonitor({
  rate,
  depth,
  active,
  onFeedback,
}: {
  rate: number;
  depth: DepthFeedback;
  active: boolean;
  onFeedback: (fb: CPRFeedback) => void;
}) {
  const consecutiveGoodRef = useRef(0);
  const lastTextRef        = useRef('');

  const evaluate = useCallback(() => {
    if (rate === 0) return; // sensor not detecting compressions yet

    let text      = '';
    let interrupt = false;

    if (rate < RATE_CRITICAL_LOW) {
      text = 'Go faster — push hard!';
      interrupt = true;
    } else if (rate > RATE_CRITICAL_HIGH) {
      text = 'Slow down — way too fast!';
      interrupt = true;
    } else if (rate < RATE_MIN) {
      text = 'A little faster.';
    } else if (rate > RATE_MAX) {
      text = 'Ease up, slightly slower.';
    } else if (depth === 'shallow') {
      text = 'Push deeper — two full inches.';
    } else if (depth === 'deep') {
      text = 'Not quite so deep, ease up.';
    } else {
      // Rate and depth are both correct
      consecutiveGoodRef.current += 1;
      // Only speak encouragement every 3rd good interval (~7.5 s) to avoid noise
      if (consecutiveGoodRef.current % 3 === 0) {
        text = 'Perfect rhythm — keep it up.';
      }
    }

    if (!text) return;

    // Don't repeat the exact same phrase back-to-back
    if (text === lastTextRef.current && !interrupt) return;

    lastTextRef.current = text;
    onFeedback({ text, interrupt });

    if (rate < RATE_MIN || rate > RATE_MAX || depth === 'shallow' || depth === 'deep') {
      consecutiveGoodRef.current = 0;
    }
  }, [rate, depth, onFeedback]);

  useEffect(() => {
    if (!active) return;
    const id = setInterval(evaluate, INTERVAL_MS);
    return () => clearInterval(id);
  }, [active, evaluate]);
}
