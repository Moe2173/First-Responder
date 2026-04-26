import { useCallback, useEffect, useRef, useState } from 'react';
import { Accelerometer, Barometer } from 'expo-sensors';

// G-force thresholds for a phone lying flat on the chest
const G_COMPRESSION_MIN  = 1.8;  // must exceed baseline 1g gravity
const G_GOOD_MIN         = 2.5;  // 2+ inch depth
const G_DEEP_MIN         = 3.8;  // too deep
const DEBOUNCE_MS        = 300;  // min ms between two counted compressions
const RATE_WINDOW        = 6;    // last N compression timestamps used to calc rate

export type DepthFeedback = 'none' | 'shallow' | 'good' | 'deep';

export interface CompressionData {
  rate: number;           // compressions per minute (0 if < 2 samples)
  depth: DepthFeedback;   // last compression quality
  count: number;          // total compressions this session
  pressureHpa: number;    // raw barometer reading (hPa)
}

export function useCompressionSensor() {
  const [active,  setActive]  = useState(false);
  const [data,    setData]    = useState<CompressionData>({
    rate: 0, depth: 'none', count: 0, pressureHpa: 0,
  });

  // Internal mutable refs — no re-render on every sample
  const lastPeakRef       = useRef(0);      // last compression timestamp
  const peakTimestamps    = useRef<number[]>([]); // rolling window
  const lastGRef          = useRef(0);      // previous magnitude
  const trendingDownRef   = useRef(false);
  const countRef          = useRef(0);
  const accelSubRef       = useRef<ReturnType<typeof Accelerometer.addListener> | null>(null);
  const baroSubRef        = useRef<ReturnType<typeof Barometer.addListener>    | null>(null);

  const computeRate = useCallback((timestamps: number[]): number => {
    if (timestamps.length < 2) return 0;
    const recent = timestamps.slice(-RATE_WINDOW);
    if (recent.length < 2) return 0;
    const span = (recent[recent.length - 1] - recent[0]) / 1000; // seconds
    return Math.round(((recent.length - 1) / span) * 60);
  }, []);

  const start = useCallback(() => {
    if (active) return;
    countRef.current = 0;
    peakTimestamps.current = [];
    lastGRef.current = 0;
    trendingDownRef.current = false;
    lastPeakRef.current = 0;

    Accelerometer.setUpdateInterval(50); // 20 Hz

    accelSubRef.current = Accelerometer.addListener(({ x, y, z }) => {
      // Magnitude: subtract gravity so a resting phone reads ~0 net
      const magnitude = Math.sqrt(x * x + y * y + z * z);
      const now = Date.now();

      // Peak detection: was going up, now going down, peak exceeded threshold
      const wasRising = magnitude > lastGRef.current;
      if (trendingDownRef.current && wasRising) {
        // we just went through a valley — reset trend
        trendingDownRef.current = false;
      }
      if (!wasRising && !trendingDownRef.current) {
        // started falling — check if last value was a valid peak
        const peak = lastGRef.current;
        const elapsed = now - lastPeakRef.current;
        if (peak >= G_COMPRESSION_MIN && elapsed >= DEBOUNCE_MS) {
          trendingDownRef.current = true;
          lastPeakRef.current = now;
          countRef.current += 1;

          const ts = peakTimestamps.current;
          ts.push(now);
          if (ts.length > RATE_WINDOW + 2) ts.shift();

          const depth: DepthFeedback =
            peak >= G_DEEP_MIN  ? 'deep'    :
            peak >= G_GOOD_MIN  ? 'good'    :
                                  'shallow';

          const rate = computeRate(ts);

          setData({
            rate,
            depth,
            count: countRef.current,
            pressureHpa: 0, // updated by barometer subscription
          });
        }
      }
      lastGRef.current = magnitude;
    });

    Barometer.setUpdateInterval(100);
    baroSubRef.current = Barometer.addListener(({ pressure }) => {
      setData((prev) => ({ ...prev, pressureHpa: Math.round(pressure * 10) / 10 }));
    });

    setActive(true);
  }, [active, computeRate]);

  const stop = useCallback(() => {
    accelSubRef.current?.remove();
    baroSubRef.current?.remove();
    accelSubRef.current = null;
    baroSubRef.current  = null;
    setActive(false);
    setData({ rate: 0, depth: 'none', count: 0, pressureHpa: 0 });
  }, []);

  useEffect(() => {
    return () => {
      accelSubRef.current?.remove();
      baroSubRef.current?.remove();
    };
  }, []);

  return { active, data, start, stop };
}
