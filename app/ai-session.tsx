import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useSessionStore } from '@/store/useSessionStore';
import { useARIASession } from '@/hooks/useARIASession';
import { useMetronome } from '@/hooks/useMetronome';
import { useCompressionSensor, type DepthFeedback } from '@/hooks/useCompressionSensor';
import { useCPRMonitor, type CPRFeedback } from '@/hooks/useCPRMonitor';
import { speakText } from '@/lib/tts';
import { OFFLINE_PROTOCOLS, type OfflineProtocol } from '@/lib/offlineProtocols';

const EMERGENCY_NUMBER = '862-888-4129';
const EMERGENCY_DIAL   = '8628884129';

// ── Orb (normal mode) ─────────────────────────────────────────────────────────

type OrbState = 'idle' | 'listening' | 'speaking' | 'processing' | 'calling' | 'connected';

const ORB_COLOR: Record<OrbState, string> = {
  idle:       '#3a3a50',
  listening:  '#4a9eff',
  speaking:   '#ff3b30',
  processing: '#3a3a50',
  calling:    '#ff3b30',
  connected:  '#34c759',
};

function useOrbAnimations(state: OrbState) {
  const ring1        = useRef(new Animated.Value(1)).current;
  const ring2        = useRef(new Animated.Value(1)).current;
  const ring1Opacity = useRef(new Animated.Value(0)).current;
  const ring2Opacity = useRef(new Animated.Value(0)).current;
  const coreScale    = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    ring1.stopAnimation(); ring2.stopAnimation();
    ring1Opacity.stopAnimation(); ring2Opacity.stopAnimation();
    coreScale.stopAnimation();

    if (state === 'idle' || state === 'processing') {
      const loop = Animated.loop(Animated.sequence([
        Animated.timing(coreScale, { toValue: 1.06, duration: 1800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(coreScale, { toValue: 1,    duration: 1800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]));
      loop.start(); return () => loop.stop();
    }

    if (state === 'listening') {
      const ripple = (scale: Animated.Value, opacity: Animated.Value, delay: number) =>
        Animated.loop(Animated.sequence([
          Animated.delay(delay),
          Animated.parallel([
            Animated.timing(scale,   { toValue: 1.7, duration: 1400, easing: Easing.out(Easing.ease), useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0,   duration: 1400, easing: Easing.out(Easing.ease), useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(scale,   { toValue: 1,   duration: 0, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0.5, duration: 0, useNativeDriver: true }),
          ]),
        ]));
      const a = ripple(ring1, ring1Opacity, 0);
      const b = ripple(ring2, ring2Opacity, 700);
      a.start(); b.start(); return () => { a.stop(); b.stop(); };
    }

    if (state === 'speaking') {
      const loop = Animated.loop(Animated.sequence([
        Animated.parallel([
          Animated.timing(ring1,        { toValue: 1.3, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(ring1Opacity, { toValue: 0.4, duration: 600, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(ring1,        { toValue: 1, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(ring1Opacity, { toValue: 0, duration: 600, useNativeDriver: true }),
        ]),
      ]));
      loop.start(); return () => loop.stop();
    }

    if (state === 'calling') {
      const loop = Animated.loop(Animated.sequence([
        Animated.parallel([
          Animated.timing(ring1,        { toValue: 1.5, duration: 400, useNativeDriver: true }),
          Animated.timing(ring1Opacity, { toValue: 0.6, duration: 400, useNativeDriver: true }),
          Animated.timing(ring2,        { toValue: 1.8, duration: 500, useNativeDriver: true }),
          Animated.timing(ring2Opacity, { toValue: 0.3, duration: 500, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(ring1,        { toValue: 1, duration: 400, useNativeDriver: true }),
          Animated.timing(ring1Opacity, { toValue: 0, duration: 400, useNativeDriver: true }),
          Animated.timing(ring2,        { toValue: 1, duration: 500, useNativeDriver: true }),
          Animated.timing(ring2Opacity, { toValue: 0, duration: 500, useNativeDriver: true }),
        ]),
      ]));
      loop.start(); return () => loop.stop();
    }

    if (state === 'connected') {
      const loop = Animated.loop(Animated.sequence([
        Animated.parallel([
          Animated.timing(ring1,        { toValue: 1.2, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(ring1Opacity, { toValue: 0.3, duration: 1500, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(ring1,        { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(ring1Opacity, { toValue: 0.1, duration: 1500, useNativeDriver: true }),
        ]),
      ]));
      loop.start(); return () => loop.stop();
    }
  }, [state, ring1, ring2, ring1Opacity, ring2Opacity, coreScale]);

  return { ring1, ring2, ring1Opacity, ring2Opacity, coreScale };
}

function ARIAOrb({ state }: { state: OrbState }) {
  const color = ORB_COLOR[state];
  const { ring1, ring2, ring1Opacity, ring2Opacity, coreScale } = useOrbAnimations(state);
  const SIZE = 100;
  return (
    <View style={{ width: 220, height: 220, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: 180, height: 180, borderRadius: 90, borderWidth: 1.5, borderColor: color, opacity: ring2Opacity, transform: [{ scale: ring2 }] }} />
      <Animated.View style={{ position: 'absolute', width: 140, height: 140, borderRadius: 70,  borderWidth: 2,   borderColor: color, opacity: ring1Opacity, transform: [{ scale: ring1 }] }} />
      <Animated.View style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center', transform: [{ scale: coreScale }], shadowColor: color, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.7, shadowRadius: 24, elevation: 10 }}>
        <Ionicons name={({ idle: 'radio-button-on', listening: 'mic', speaking: 'volume-high', processing: 'ellipsis-horizontal', calling: 'call', connected: 'checkmark' } as Record<OrbState,string>)[state] as any} size={32} color="#ffffff" />
      </Animated.View>
    </View>
  );
}

function orbStateFromStore(phase: string, isRecording: boolean, isProcessing: boolean, isPlaying: boolean): OrbState {
  if (isRecording)  return 'listening';
  if (isPlaying)    return 'speaking';
  if (isProcessing) return 'processing';
  if (phase === 'CALLING') return 'calling';
  if (phase === 'ON_CALL' || phase === 'CPR_ACTIVE') return 'connected';
  if (phase === 'PARAMEDICS_ARRIVED' || phase === 'PATIENT_RESPONSIVE') return 'connected';
  if (phase === 'STARTING') return 'idle';
  return 'idle';
}

const STATE_LABEL: Record<OrbState, string> = {
  idle:       'Starting…',
  listening:  'Listening',
  speaking:   'ARIA is speaking',
  processing: 'Processing…',
  calling:    'Connecting…',
  connected:  'Connected',
};

// ── CPR Mode UI ───────────────────────────────────────────────────────────────

const DEPTH_LABEL: Record<DepthFeedback, string> = {
  none: '—', shallow: 'Too Shallow', good: 'Good Depth', deep: 'Too Deep',
};
const DEPTH_COLOR: Record<DepthFeedback, string> = {
  none: '#2a2a3a', shallow: '#ff9f0a', good: '#34c759', deep: '#ff3b30',
};

function BeatDots({ beat, active }: { beat: number; active: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', justifyContent: 'center' }}>
      {[0, 1, 2, 3].map((i) => {
        const on = active && beat === i;
        return (
          <View key={i} style={{ width: on ? 22 : 16, height: on ? 22 : 16, borderRadius: on ? 11 : 8, backgroundColor: on ? '#ff3b30' : '#1e1e2e', borderWidth: 1.5, borderColor: on ? '#ff3b30' : '#2a2a3a' }} />
        );
      })}
    </View>
  );
}

interface CPRViewProps {
  instruction: string;
  beat: number; beatActive: boolean;
  sensorActive: boolean;
  sensorRate: number; sensorDepth: DepthFeedback; sensorCount: number;
  onToggleSensor: () => void;
  cprFeedback: string;
}

function CPRView({ instruction, beat, beatActive, sensorActive, sensorRate, sensorDepth, sensorCount, onToggleSensor, cprFeedback }: CPRViewProps) {
  const rateOk = sensorRate >= 100 && sensorRate <= 120;
  return (
    <View style={{ flex: 1, paddingHorizontal: 24 }}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14 }}>
        <Text style={{ color: '#ffffff', fontSize: 26, fontWeight: '700', textAlign: 'center', lineHeight: 36, letterSpacing: -0.5 }}>
          {instruction || 'Starting CPR…'}
        </Text>
        {cprFeedback ? (
          <View style={{ backgroundColor: '#1a0a00', borderRadius: 12, borderWidth: 1, borderColor: '#ff9f0a55', paddingVertical: 10, paddingHorizontal: 16 }}>
            <Text style={{ color: '#ff9f0a', fontSize: 15, fontWeight: '700', textAlign: 'center' }}>{cprFeedback}</Text>
          </View>
        ) : null}
      </View>

      <View style={{ alignItems: 'center', gap: 10, paddingBottom: 20 }}>
        <BeatDots beat={beat} active={beatActive} />
        <Text style={{ color: '#3a3a50', fontSize: 10, letterSpacing: 2.5, textTransform: 'uppercase' }}>110 BPM</Text>
      </View>

      <View style={{ flexDirection: 'row', backgroundColor: '#0f0f1a', borderRadius: 18, borderWidth: 1, borderColor: '#1e1e2e', paddingVertical: 16, paddingHorizontal: 20, justifyContent: 'space-between', marginBottom: 12 }}>
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={{ color: sensorRate > 0 ? (rateOk ? '#34c759' : '#ff9f0a') : '#3a3a50', fontSize: 30, fontWeight: '800', letterSpacing: -1 }}>{sensorRate > 0 ? sensorRate : '—'}</Text>
          <Text style={{ color: '#3a3a50', fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 3 }}>/min</Text>
        </View>
        <View style={{ width: 1, backgroundColor: '#1e1e2e', marginVertical: 4 }} />
        <View style={{ alignItems: 'center', flex: 1.4 }}>
          <Text style={{ color: DEPTH_COLOR[sensorDepth], fontSize: 14, fontWeight: '700', textAlign: 'center' }}>{DEPTH_LABEL[sensorDepth]}</Text>
          <Text style={{ color: '#3a3a50', fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 3 }}>Depth</Text>
        </View>
        <View style={{ width: 1, backgroundColor: '#1e1e2e', marginVertical: 4 }} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={{ color: '#6b6b7e', fontSize: 30, fontWeight: '800', letterSpacing: -1 }}>{sensorCount}</Text>
          <Text style={{ color: '#3a3a50', fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 3 }}>Total</Text>
        </View>
      </View>

      <Pressable onPress={onToggleSensor} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: sensorActive ? '#0a1a0a' : '#111118', borderRadius: 99, paddingVertical: 12, borderWidth: 1, borderColor: sensorActive ? '#34c759' : '#2a2a3a', marginBottom: 6 }}>
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: sensorActive ? '#34c759' : '#2a2a3a' }} />
        <Text style={{ color: sensorActive ? '#34c759' : '#6b6b7e', fontSize: 14, fontWeight: '600' }}>
          {sensorActive ? 'Compression Sensing Active' : 'Detect Compressions'}
        </Text>
      </Pressable>
      {sensorActive && <Text style={{ color: '#2a2a3a', fontSize: 11, textAlign: 'center' }}>Place phone flat on victim's chest</Text>}
    </View>
  );
}

// ── Offline UI ────────────────────────────────────────────────────────────────

function OfflineSelector({ onSelect }: { onSelect: (p: OfflineProtocol) => void }) {
  return (
    <View style={{ flex: 1, paddingHorizontal: 24 }}>
      <View style={{ marginBottom: 20 }}>
        <Text style={{ color: '#ff9f0a', fontSize: 10, fontWeight: '700', letterSpacing: 2.5, textTransform: 'uppercase', marginBottom: 6 }}>
          OFFLINE MODE
        </Text>
        <Text style={{ color: '#ffffff', fontSize: 22, fontWeight: '700', lineHeight: 30 }}>
          What is the emergency?
        </Text>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 16 }}>
        {OFFLINE_PROTOCOLS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => onSelect(p)}
            accessibilityRole="button"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#111118', borderRadius: 16, borderWidth: 1, borderColor: '#1e1e2e', padding: 18 }}
          >
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: p.color + '22', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={p.icon as any} size={22} color={p.color} />
            </View>
            <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '600', flex: 1 }}>{p.name}</Text>
            <Ionicons name="chevron-forward" size={16} color="#3a3a50" />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

interface OfflineStepViewProps {
  protocol: OfflineProtocol;
  stepIndex: number;
  onNext: () => void;
}

function OfflineStepView({ protocol, stepIndex, onNext }: OfflineStepViewProps) {
  const step = protocol.steps[stepIndex] ?? protocol.steps[protocol.steps.length - 1];
  const isLast = stepIndex >= protocol.steps.length - 1;
  const progress = Math.min(stepIndex + 1, protocol.steps.length);

  return (
    <View style={{ flex: 1, paddingHorizontal: 24 }}>
      {/* Step counter */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: protocol.color + '22', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={protocol.icon as any} size={14} color={protocol.color} />
        </View>
        <Text style={{ color: '#3a3a50', fontSize: 11, fontWeight: '600', letterSpacing: 1 }}>
          STEP {progress} OF {protocol.steps.length}
        </Text>
      </View>

      {/* Progress bar */}
      <View style={{ height: 2, backgroundColor: '#1e1e2e', borderRadius: 1, marginBottom: 24 }}>
        <View style={{ height: 2, backgroundColor: protocol.color, borderRadius: 1, width: `${(progress / protocol.steps.length) * 100}%` }} />
      </View>

      {/* Instruction */}
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Text style={{ color: '#ffffff', fontSize: 24, fontWeight: '700', lineHeight: 34, textAlign: 'center', letterSpacing: -0.3 }}>
          {step.display}
        </Text>
      </View>

      {/* Next button */}
      <Pressable
        onPress={onNext}
        accessibilityRole="button"
        style={{ backgroundColor: protocol.color, borderRadius: 16, paddingVertical: 18, alignItems: 'center', marginBottom: 8 }}
      >
        <Text style={{ color: '#ffffff', fontSize: 17, fontWeight: '700', letterSpacing: 0.3 }}>
          {isLast ? 'Repeat' : 'Next Step'}
        </Text>
      </Pressable>
    </View>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

export default function AISessionScreen() {
  const router = useRouter();
  const store  = useSessionStore();
  const { startSession, manualInterrupt, stopSession, audioQueue, emergencyCall } = useARIASession();
  const metronome = useMetronome();
  const sensor    = useCompressionSensor();
  const startedRef = useRef(false);

  // Offline local state
  const [offlineProtocol, setOfflineProtocol]   = useState<OfflineProtocol | null>(null);
  const [offlineStepIndex, setOfflineStepIndex] = useState(0);

  // CPR feedback from real-time coaching hook
  const [cprFeedback, setCPRFeedback] = useState('');

  const isCPRMode  = store.phase === 'CPR_ACTIVE';
  const isTerminal = store.phase === 'PARAMEDICS_ARRIVED' || store.phase === 'PATIENT_RESPONSIVE';

  const handleCPRFeedback = useCallback((fb: CPRFeedback) => {
    setCPRFeedback(fb.text);
    if (fb.interrupt) {
      audioQueue.interrupt(fb.text);
    } else {
      audioQueue.enqueue(fb.text);
    }
  }, [audioQueue]);

  useCPRMonitor({
    rate:       sensor.data.rate,
    depth:      sensor.data.depth,
    active:     isCPRMode && sensor.active,
    onFeedback: handleCPRFeedback,
  });

  // Keep screen awake for entire session
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    activateKeepAwakeAsync();
    startSession();
    return () => {
      deactivateKeepAwake();
      stopSession();
      metronome.stop();
      sensor.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-start / stop metronome with CPR phase
  useEffect(() => {
    if (isCPRMode && !metronome.active) {
      metronome.start();
    } else if (!isCPRMode && metronome.active) {
      metronome.stop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCPRMode, metronome.active]);

  // Auto-end session 5 s after terminal phase
  useEffect(() => {
    if (!isTerminal) return;
    const t = setTimeout(() => { stopSession(); router.back(); }, 5000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTerminal]);

  const orbState = orbStateFromStore(store.phase, store.isRecording, store.isProcessing, audioQueue.isPlaying);

  const handleClose = () => {
    Alert.alert('End Session', 'Stop ARIA and return to home?', [
      { text: 'Keep Active', style: 'cancel' },
      { text: 'End Session', style: 'destructive', onPress: () => { stopSession(); router.back(); } },
    ]);
  };

  const handleDirectCall = () => {
    Alert.alert('Call Emergency Line', `Call ${EMERGENCY_NUMBER} directly?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Call Now', style: 'destructive', onPress: () => Linking.openURL(`tel:${EMERGENCY_DIAL}`) },
    ]);
  };

  const handleToggleSensor = useCallback(() => {
    sensor.active ? sensor.stop() : sensor.start();
  }, [sensor]);

  // ── Offline handlers ──────────────────────────────────────────────────────
  const handleSelectOfflineProtocol = useCallback(async (protocol: OfflineProtocol) => {
    setOfflineProtocol(protocol);
    setOfflineStepIndex(0);
    store.setCurrentSpeak(protocol.steps[0].speak);
    await speakText(protocol.steps[0].speak);
  }, [store]);

  const handleNextOfflineStep = useCallback(async () => {
    if (!offlineProtocol) return;
    const maxIndex  = offlineProtocol.steps.length - 1;
    const loopBack  = offlineProtocol.loopFromIndex ?? maxIndex;
    const nextIndex = offlineStepIndex >= maxIndex ? loopBack : offlineStepIndex + 1;
    const step      = offlineProtocol.steps[nextIndex];
    setOfflineStepIndex(nextIndex);
    store.setCurrentSpeak(step.speak);
    await speakText(step.speak);
  }, [offlineProtocol, offlineStepIndex, store]);

  // ── Render ────────────────────────────────────────────────────────────────

  const renderCenter = () => {
    if (store.isOffline) {
      if (!offlineProtocol) {
        return <OfflineSelector onSelect={handleSelectOfflineProtocol} />;
      }
      return (
        <OfflineStepView
          protocol={offlineProtocol}
          stepIndex={offlineStepIndex}
          onNext={handleNextOfflineStep}
        />
      );
    }

    if (isCPRMode) {
      return (
        <CPRView
          instruction={store.currentSpeak}
          beat={metronome.beat}
          beatActive={metronome.active}
          sensorActive={sensor.active}
          sensorRate={sensor.data.rate}
          sensorDepth={sensor.data.depth}
          sensorCount={sensor.data.count}
          onToggleSensor={handleToggleSensor}
          cprFeedback={cprFeedback}
        />
      );
    }

    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 24 }}>
        <ARIAOrb state={orbState} />

        {store.currentSpeak ? (
          <Text style={{ color: '#ffffff', fontSize: 22, fontWeight: '600', textAlign: 'center', lineHeight: 32, letterSpacing: -0.3 }}>
            {store.currentSpeak}
          </Text>
        ) : null}

        <Text style={{ color: '#6b6b7e', fontSize: 11, fontWeight: '600', letterSpacing: 2, textTransform: 'uppercase' }}>
          {STATE_LABEL[orbState]}
        </Text>

        {store.location ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#1a1a24', borderRadius: 99, paddingHorizontal: 14, paddingVertical: 7 }}>
            <Ionicons name="location-outline" size={12} color="#6b6b7e" />
            <Text style={{ color: '#6b6b7e', fontSize: 12 }} numberOfLines={1}>{store.location.address}</Text>
          </View>
        ) : null}

        {store.situation ? (
          <View style={{ width: '100%', backgroundColor: '#1a0a0a', borderRadius: 16, borderWidth: 1, borderColor: '#3a1515', padding: 18 }}>
            <Text style={{ color: '#ff3b30', fontSize: 10, fontWeight: '700', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 8 }}>Situation</Text>
            <Text style={{ color: '#e0e0e0', fontSize: 15, lineHeight: 22 }}>{store.situation}</Text>
            {store.instructions.slice(0, 2).map((inst, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 8 }}>
                <Text style={{ color: '#ff3b30', fontSize: 14, marginTop: 2 }}>›</Text>
                <Text style={{ flex: 1, color: '#a0a0b0', fontSize: 13, lineHeight: 20 }}>{inst}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0b0b0f' }} edges={['top', 'bottom']}>

      {/* ── Top bar ── */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#ff3b30' }} />
          <Text style={{ color: '#ff3b30', fontSize: 11, fontWeight: '700', letterSpacing: 2.5, textTransform: 'uppercase' }}>ARIA</Text>
          {store.isOffline && (
            <View style={{ backgroundColor: '#1a1200', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 4 }}>
              <Text style={{ color: '#ff9f0a', fontSize: 9, fontWeight: '700', letterSpacing: 2, textTransform: 'uppercase' }}>OFFLINE</Text>
            </View>
          )}
          {isCPRMode && !store.isOffline && (
            <View style={{ backgroundColor: '#2a0a0a', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 4 }}>
              <Text style={{ color: '#ff3b30', fontSize: 9, fontWeight: '700', letterSpacing: 2, textTransform: 'uppercase' }}>CPR ACTIVE</Text>
            </View>
          )}
        </View>
        <Pressable onPress={handleClose} hitSlop={16} accessibilityRole="button" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1a1a24', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={18} color="#6b6b7e" />
        </Pressable>
      </View>

      {/* ── Center ── */}
      {renderCenter()}

      {/* ── Bottom ── */}
      <View style={{ paddingHorizontal: 24, paddingBottom: 24, gap: 10 }}>
        {store.isRecording && !isCPRMode && !store.isOffline && (
          <Pressable onPress={manualInterrupt} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: 6 }}>
            <Text style={{ color: '#3a3a50', fontSize: 12, letterSpacing: 0.5 }}>tap to send early</Text>
          </Pressable>
        )}
        <Pressable onPress={handleDirectCall} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 4 }}>
          <Ionicons name="call-outline" size={14} color="#ff3b30" />
          <Text style={{ color: '#ff3b30', fontSize: 13, fontWeight: '600' }}>Call {EMERGENCY_NUMBER} directly</Text>
        </Pressable>
      </View>

    </SafeAreaView>
  );
}
