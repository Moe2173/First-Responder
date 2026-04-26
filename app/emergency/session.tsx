import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useEmergencyStore } from '@/store/useEmergencyStore';
import { useElapsedTimer, useStepCountdown } from '@/hooks/useTimer';
import { useMetronome } from '@/hooks/useMetronome';
import { useCompressionSensor } from '@/hooks/useCompressionSensor';
import { useCPRMonitor } from '@/hooks/useCPRMonitor';
import type { DepthFeedback } from '@/hooks/useCompressionSensor';

function formatTime(s: number): string {
  const m = Math.floor(s / 60).toString().padStart(2, '0');
  const sec = (s % 60).toString().padStart(2, '0');
  return `${m}:${sec}`;
}

// Step IDs in the cardiac flow where chest compressions are active
const CPR_STEP_IDS = new Set(['cardiac-3', 'cardiac-4']);

function rateColor(rate: number): string {
  if (rate === 0) return '#71717a';
  if (rate >= 100 && rate <= 120) return '#30d158';
  if (rate >= 80 && rate <= 140) return '#ff9f0a';
  return '#ff3b30';
}

function depthColor(depth: DepthFeedback): string {
  if (depth === 'good') return '#30d158';
  if (depth === 'shallow') return '#ff9f0a';
  if (depth === 'deep') return '#ff3b30';
  return '#71717a';
}

function depthLabel(depth: DepthFeedback): string {
  if (depth === 'good') return 'Good';
  if (depth === 'shallow') return 'Too Shallow';
  if (depth === 'deep') return 'Too Deep';
  return '—';
}

export default function EmergencySessionScreen() {
  const router = useRouter();
  const { id: paramId, title: paramTitle, tag: paramTag } =
    useLocalSearchParams<{ id?: string; title?: string; tag?: string }>();

  const { flow, stepIndex, elapsed, paused, startSession, nextStep, resetSession, setPaused } =
    useEmergencyStore();

  const metronome = useMetronome();
  const sensor    = useCompressionSensor();

  const [breathPrompt, setBreathPrompt] = useState(false);
  const beatCountRef      = useRef(0);
  const lastBreathBeatRef = useRef(0);

  const currentStep = flow?.steps[stepIndex] ?? null;
  const totalSteps  = flow?.steps.length ?? 0;
  const isLastStep  = stepIndex === totalSteps - 1;
  const progress    = totalSteps > 0 ? (stepIndex + 1) / totalSteps : 0;
  const isCPRStep   = flow?.type === 'cardiac' && !!currentStep && CPR_STEP_IDS.has(currentStep.id);

  // Deliver CPR coaching via expo-speech.
  // Critical feedback (interrupt=true) pre-empts whatever is playing.
  const handleCPRFeedback = useCallback(
    ({ text, interrupt }: { text: string; interrupt: boolean }) => {
      if (interrupt) {
        Speech.stop();
        Speech.speak(text, { language: 'en-US', rate: 0.9 });
      } else {
        Speech.isSpeakingAsync().then((speaking) => {
          if (!speaking) Speech.speak(text, { language: 'en-US', rate: 0.9 });
        });
      }
    },
    [],
  );

  useCPRMonitor({
    rate:       sensor.data.rate,
    depth:      sensor.data.depth,
    active:     isCPRStep && sensor.active,
    onFeedback: handleCPRFeedback,
  });

  // Start session when screen mounts, clean up on unmount
  useEffect(() => {
    startSession(paramId ?? 'cardiac');
    return () => {
      Speech.stop();
      metronome.stop();
      sensor.stop();
      resetSession();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useElapsedTimer();

  // Auto-start the metronome when entering a compression step; stop it when leaving; reset counters
  useEffect(() => {
    if (isCPRStep) {
      beatCountRef.current = 0;
      lastBreathBeatRef.current = 0;
      setBreathPrompt(false);
      metronome.start();
    } else {
      metronome.stop();
      sensor.stop();
      setBreathPrompt(false);
    }
  }, [isCPRStep, metronome.start, metronome.stop, sensor.stop]); // eslint-disable-line react-hooks/exhaustive-deps

  // Trigger rescue-breath prompt every 30 metronome beats (≈ 30 compressions at 110 BPM).
  // Deps intentionally limited to metronome.beat — guards read latest rendered values.
  useEffect(() => {
    if (!metronome.active || !isCPRStep || breathPrompt) return;
    beatCountRef.current += 1;
    if (beatCountRef.current - lastBreathBeatRef.current >= 30) {
      lastBreathBeatRef.current = beatCountRef.current;
      metronome.stop();
      Speech.stop();
      Speech.speak(
        'Give 2 rescue breaths. Tilt head back, lift chin. Seal your mouth and breathe in for 1 second until you see the chest rise. Do it twice.',
        { language: 'en-US', rate: 0.88 },
      );
      setBreathPrompt(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metronome.beat]);

  // TTS — speak the current step instruction
  const speakCurrentStep = useCallback(() => {
    if (!currentStep) return;
    Speech.stop();
    Speech.speak(`${currentStep.headline} ${currentStep.detail}`, {
      language: 'en-US',
      rate: 0.88,
    });
  }, [currentStep]);

  // Speak whenever the step changes (including initial load)
  useEffect(() => {
    speakCurrentStep();
  }, [stepIndex, flow?.type]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-advance when a timed step countdown reaches zero
  const handleCountdownComplete = useCallback(() => {
    if (!isLastStep) nextStep();
  }, [isLastStep, nextStep]);

  const remaining = useStepCountdown(currentStep?.duration, handleCountdownComplete);

  // Pulse animation on urgency indicator
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1100, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const pulseOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] });
  const pulseScale   = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] });

  const handleNext = () => {
    if (isLastStep) {
      Speech.stop();
      metronome.stop();
      sensor.stop();
      resetSession();
      router.back();
    } else {
      nextStep();
    }
  };

  const handleRepeat = () => {
    speakCurrentStep();
  };

  const handleBreathsDone = useCallback(() => {
    setBreathPrompt(false);
    metronome.start();
  }, [metronome.start]);

  const handlePauseResume = () => {
    const next = !paused;
    setPaused(next);
    if (next) {
      Speech.stop();
    } else {
      speakCurrentStep();
    }
  };

  const handleCall911 = () => {
    Alert.alert('Call 911', 'This will dial emergency services immediately.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Call 911', style: 'destructive', onPress: () => Linking.openURL('tel:911') },
    ]);
  };

  const handleClose = () => {
    Speech.stop();
    metronome.stop();
    sensor.stop();
    resetSession();
    router.back();
  };

  const title = paramTitle ?? flow?.label ?? 'Emergency';
  const tag   = paramTag ?? '';

  if (!currentStep) return null;

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top', 'bottom']}>
      {/* Status strip */}
      <View className="border-b border-critical/20 bg-critical/[0.06]">
        <View className="px-6 py-3 flex-row items-center justify-between">
          <View className="flex-row items-center gap-3">
            <View className="h-3 w-3 items-center justify-center">
              <Animated.View
                style={{
                  position: 'absolute',
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: '#ff3b30',
                  opacity: pulseOpacity,
                  transform: [{ scale: pulseScale }],
                }}
              />
              <View className="h-2 w-2 rounded-full bg-critical" />
            </View>
            <Text className="text-[11px] font-bold uppercase tracking-[2.5px] text-critical">
              Active · Live Guidance
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Exit session"
            hitSlop={12}
            onPress={handleClose}
            className="h-8 w-8 items-center justify-center rounded-full bg-bg-elevated active:bg-bg-card"
          >
            <Ionicons name="close" size={16} color="#ffffff" />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Protocol header */}
        <View className="px-6 pt-6 pb-4">
          <View className="flex-row items-center gap-2 mb-2">
            <Text className="text-[12px] font-semibold uppercase tracking-[2px] text-ink-subtle">
              Protocol
            </Text>
            {tag ? (
              <>
                <View className="h-1 w-1 rounded-full bg-ink-faint" />
                <Text className="text-[12px] font-bold uppercase tracking-[2px] text-critical">
                  {tag}
                </Text>
              </>
            ) : null}
          </View>
          <Text className="text-[28px] font-bold tracking-tight text-ink leading-[34px]">
            {title}
          </Text>
        </View>

        {/* Step + Timer card */}
        <View className="px-6">
          <View className="rounded-card border border-line bg-bg-elevated overflow-hidden">
            <View className="flex-row">
              <View className="flex-1 p-5 border-r border-line">
                <Text className="text-[11px] font-semibold uppercase tracking-[2px] text-ink-subtle mb-1.5">
                  Step
                </Text>
                <View className="flex-row items-baseline">
                  <Text className="text-[32px] font-bold tracking-tight text-ink">
                    {stepIndex + 1}
                  </Text>
                  <Text className="text-[18px] font-medium text-ink-muted ml-1">
                    / {totalSteps}
                  </Text>
                </View>
              </View>

              <View className="flex-1 p-5">
                <Text className="text-[11px] font-semibold uppercase tracking-[2px] text-ink-subtle mb-1.5">
                  {currentStep.duration ? 'Step Timer' : 'Elapsed'}
                </Text>
                <Text
                  className="text-[32px] font-bold tracking-tight text-ink"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {currentStep.duration ? formatTime(remaining) : formatTime(elapsed)}
                </Text>
              </View>
            </View>

            {/* Progress bar */}
            <View className="h-1.5 w-full bg-bg-overlay">
              <View className="h-full bg-critical" style={{ width: `${progress * 100}%` }} />
            </View>

            {/* Step dots */}
            <View className="flex-row items-center justify-between px-5 py-3 bg-bg-card">
              {flow?.steps.map((s, i) => (
                <View key={s.id} className="flex-1 flex-row items-center">
                  <View
                    className={[
                      'h-2 w-2 rounded-full',
                      i <= stepIndex ? 'bg-critical' : 'bg-line',
                    ].join(' ')}
                  />
                  {i < flow.steps.length - 1 && (
                    <View
                      className={[
                        'h-px flex-1 mx-1',
                        i < stepIndex ? 'bg-critical' : 'bg-line',
                      ].join(' ')}
                    />
                  )}
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Instruction block */}
        <View className="px-6 mt-5">
          <View
            className="rounded-card bg-bg-card border border-line p-6"
            style={{
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.3,
              shadowRadius: 16,
              elevation: 4,
            }}
          >
            <Text className="text-[11px] font-bold uppercase tracking-[2.5px] text-critical mb-3">
              Now do this
            </Text>
            <Text className="text-[28px] font-bold tracking-tight text-ink leading-[34px] mb-4">
              {currentStep.headline}
            </Text>
            <Text className="text-[16.5px] leading-[24px] text-ink-muted">
              {currentStep.detail}
            </Text>

            {currentStep.hint && (
              <View className="mt-5 flex-row items-start gap-2.5 rounded-xl bg-bg-overlay border border-line px-4 py-3">
                <Ionicons name="bulb-outline" size={16} color="#ffcc00" />
                <Text className="flex-1 text-[13px] leading-[18px] text-ink-muted">
                  {currentStep.hint}
                </Text>
              </View>
            )}

            {/* Countdown badge — only shown for timed steps */}
            {!!currentStep.duration && remaining > 0 && (
              <View className="mt-4 flex-row items-center gap-2 rounded-xl bg-critical/10 border border-critical/20 px-4 py-3">
                <Ionicons name="timer-outline" size={16} color="#ff3b30" />
                <Text className="text-[13px] font-semibold text-critical">
                  Auto-advancing in {formatTime(remaining)}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* ── CPR panel ─────────────────────────────────────────────────────────
            Visible only during cardiac compression steps (cardiac-3, cardiac-4).
            After every 30 beats the metronome pauses and a breath prompt appears.
        ──────────────────────────────────────────────────────────────────────── */}
        {isCPRStep && (
          <View className="px-6 mt-4">

            {breathPrompt ? (
              /* ── Rescue-breath prompt ── */
              <View
                className="rounded-card border p-6"
                style={{
                  borderColor: 'rgba(255,59,48,0.4)',
                  backgroundColor: 'rgba(255,59,48,0.07)',
                  shadowColor: '#ff3b30',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.2,
                  shadowRadius: 12,
                  elevation: 4,
                }}
              >
                <View className="flex-row items-center gap-2.5 mb-4">
                  <Ionicons name="water-outline" size={18} color="#ff3b30" />
                  <Text className="text-[12px] font-bold uppercase tracking-[2.5px] text-critical">
                    30 Compressions Done
                  </Text>
                </View>
                <Text className="text-[26px] font-bold text-ink leading-[32px] mb-3">
                  Give 2 rescue breaths
                </Text>
                <Text className="text-[15px] leading-[22px] text-ink-muted mb-6">
                  Tilt head back, lift chin. Seal your mouth over theirs and breathe in for 1 second until you see the chest rise. Repeat twice.
                </Text>
                <Pressable
                  onPress={handleBreathsDone}
                  accessibilityRole="button"
                  accessibilityLabel="Resume compressions after rescue breaths"
                  className="h-14 rounded-button items-center justify-center active:opacity-80"
                  style={{ backgroundColor: '#ff3b30' }}
                >
                  <Text className="text-[16px] font-bold" style={{ color: '#ffffff' }}>
                    Done — Resume Compressions
                  </Text>
                </Pressable>
              </View>
            ) : (
              <>
            {/* Metronome card */}
            <View className="rounded-card border border-line bg-bg-card p-5 mb-3">
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-[11px] font-bold uppercase tracking-[2.5px] text-critical">
                  Metronome
                </Text>
                <Text className="text-[11px] font-semibold text-ink-subtle">
                  {metronome.bpm} BPM
                </Text>
              </View>

              {/* 4-beat visual pulse bar */}
              <View className="flex-row gap-2 mb-4">
                {[0, 1, 2, 3].map((i) => (
                  <View
                    key={i}
                    className="flex-1 h-2.5 rounded-full"
                    style={{
                      backgroundColor:
                        metronome.active && metronome.beat === i ? '#ff3b30' : '#3f3f46',
                    }}
                  />
                ))}
              </View>

              <Pressable
                onPress={metronome.active ? metronome.stop : metronome.start}
                accessibilityRole="button"
                accessibilityLabel={metronome.active ? 'Pause metronome' : 'Start metronome'}
                className="h-10 flex-row items-center justify-center gap-2 rounded-button border active:opacity-70"
                style={{
                  borderColor: metronome.active ? '#3f3f46' : 'rgba(255,59,48,0.4)',
                  backgroundColor: metronome.active ? 'transparent' : 'rgba(255,59,48,0.1)',
                }}
              >
                <Ionicons
                  name={metronome.active ? 'pause' : 'play'}
                  size={14}
                  color={metronome.active ? '#a1a1aa' : '#ff3b30'}
                />
                <Text
                  className="text-[13px] font-semibold"
                  style={{ color: metronome.active ? '#a1a1aa' : '#ff3b30' }}
                >
                  {metronome.active ? 'Pause Metronome' : 'Start Metronome'}
                </Text>
              </Pressable>
            </View>

            {/* Depth sensor card */}
            <View className="rounded-card border border-line bg-bg-card p-5">
              <Text className="text-[11px] font-bold uppercase tracking-[2.5px] text-ink-subtle mb-3">
                CPR Depth Sensor
              </Text>

              {sensor.active ? (
                <>
                  {/* Live rate / depth / count metrics */}
                  <View className="flex-row gap-3 mb-4">
                    <View className="flex-1 rounded-xl bg-bg-elevated p-3">
                      <Text className="text-[10px] font-semibold uppercase tracking-widest text-ink-subtle mb-1">
                        Rate
                      </Text>
                      <Text
                        className="text-[22px] font-bold tracking-tight"
                        style={{ color: rateColor(sensor.data.rate) }}
                      >
                        {sensor.data.rate > 0 ? sensor.data.rate : '—'}
                      </Text>
                      <Text className="text-[10px] text-ink-faint">BPM</Text>
                    </View>

                    <View className="flex-1 rounded-xl bg-bg-elevated p-3">
                      <Text className="text-[10px] font-semibold uppercase tracking-widest text-ink-subtle mb-1">
                        Depth
                      </Text>
                      <Text
                        className="text-[14px] font-bold tracking-tight"
                        style={{ color: depthColor(sensor.data.depth) }}
                      >
                        {depthLabel(sensor.data.depth)}
                      </Text>
                    </View>

                    <View className="flex-1 rounded-xl bg-bg-elevated p-3">
                      <Text className="text-[10px] font-semibold uppercase tracking-widest text-ink-subtle mb-1">
                        Count
                      </Text>
                      <Text className="text-[22px] font-bold tracking-tight text-ink">
                        {sensor.data.count}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={sensor.stop}
                    accessibilityRole="button"
                    accessibilityLabel="Stop depth sensing"
                    className="h-10 flex-row items-center justify-center gap-2 rounded-button border border-line bg-bg-elevated active:bg-bg-card"
                  >
                    <Ionicons name="radio-button-off" size={14} color="#a1a1aa" />
                    <Text className="text-[13px] font-semibold text-ink-muted">Stop Sensing</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text className="text-[13px] leading-[19px] text-ink-muted mb-4">
                    Place the phone flat on the patient's chest to get real-time compression depth and rate feedback.
                  </Text>
                  <Pressable
                    onPress={sensor.start}
                    accessibilityRole="button"
                    accessibilityLabel="Enable depth sensing"
                    className="h-10 flex-row items-center justify-center gap-2 rounded-button border active:opacity-70"
                    style={{
                      borderColor: 'rgba(255,59,48,0.4)',
                      backgroundColor: 'rgba(255,59,48,0.1)',
                    }}
                  >
                    <Ionicons name="radio-button-on" size={14} color="#ff3b30" />
                    <Text className="text-[13px] font-semibold" style={{ color: '#ff3b30' }}>
                      Enable Depth Sensing
                    </Text>
                  </Pressable>
                </>
              )}
            </View>
              </>
            )}
          </View>
        )}

        {/* Secondary actions */}
        <View className="px-6 mt-4 flex-row gap-3">
          <Pressable
            onPress={handleRepeat}
            accessibilityRole="button"
            accessibilityLabel="Repeat instructions aloud"
            className="flex-1 h-12 flex-row items-center justify-center gap-2 rounded-button border border-line bg-bg-elevated active:bg-bg-card"
          >
            <Ionicons name="refresh" size={16} color="#a1a1aa" />
            <Text className="text-[14px] font-semibold text-ink-muted">Repeat</Text>
          </Pressable>

          <Pressable
            onPress={handlePauseResume}
            accessibilityRole="button"
            accessibilityLabel={paused ? 'Resume guidance' : 'Pause guidance'}
            className="flex-1 h-12 flex-row items-center justify-center gap-2 rounded-button border border-line bg-bg-elevated active:bg-bg-card"
          >
            <Ionicons name={paused ? 'play' : 'pause'} size={16} color="#a1a1aa" />
            <Text className="text-[14px] font-semibold text-ink-muted">
              {paused ? 'Resume' : 'Pause'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Bottom action bar */}
      <View className="px-6 pt-3 pb-2 gap-3 border-t border-line bg-bg">
        <PrimaryButton
          label={isLastStep ? 'Finish · Mark complete' : 'Next step'}
          variant="primary"
          size="xl"
          icon={isLastStep ? 'checkmark' : 'arrow-forward'}
          iconPosition="right"
          onPress={handleNext}
        />
        <PrimaryButton
          label="Call 911"
          variant="critical"
          size="lg"
          icon="call"
          onPress={handleCall911}
        />
      </View>
    </SafeAreaView>
  );
}
