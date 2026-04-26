import { useEffect, useRef, useState } from 'react';
import { useEmergencyStore } from '@/store/useEmergencyStore';

export function useElapsedTimer() {
  const tickElapsed = useEmergencyStore((s) => s.tickElapsed);
  const isActive = useEmergencyStore((s) => s.isActive);
  const paused = useEmergencyStore((s) => s.paused);

  useEffect(() => {
    if (!isActive || paused) return;
    const id = setInterval(tickElapsed, 1000);
    return () => clearInterval(id);
  }, [isActive, paused, tickElapsed]);
}

export function useStepCountdown(
  duration: number | undefined,
  onComplete: () => void,
): number {
  const [remaining, setRemaining] = useState(duration ?? 0);
  const paused = useEmergencyStore((s) => s.paused);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Reset countdown when a new step with a duration loads
  useEffect(() => {
    setRemaining(duration ?? 0);
  }, [duration]);

  useEffect(() => {
    if (!duration || paused) return;

    const id = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          // Schedule outside state updater to avoid calling during render
          setTimeout(() => onCompleteRef.current(), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [duration, paused]);

  return remaining;
}
