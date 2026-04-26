import { useCallback, useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { playBeep, unloadBeep } from '@/lib/beep';

const BPM = 110;
const INTERVAL_MS = Math.round((60 / BPM) * 1000); // ~545 ms

export function useMetronome() {
  const [active, setActive]   = useState(false);
  const [beat,   setBeat]     = useState(0);   // 0-3 for visual pulse indicator
  const intervalRef           = useRef<ReturnType<typeof setInterval> | null>(null);

  const tick = useCallback(async () => {
    setBeat((b) => (b + 1) % 4);
    // Fire both in parallel — audio & haptic
    await Promise.all([
      playBeep(),
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
    ]);
  }, []);

  const start = useCallback(() => {
    if (intervalRef.current) return;
    setActive(true);
    tick(); // immediate first beat
    intervalRef.current = setInterval(tick, INTERVAL_MS);
  }, [tick]);

  const stop = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setActive(false);
    setBeat(0);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stop();
      unloadBeep();
    };
  }, [stop]);

  return { active, beat, bpm: BPM, start, stop };
}
