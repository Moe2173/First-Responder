import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { prewarmLocation } from '@/lib/location';

export default function HomeScreen() {
  const router = useRouter();

  // Pulsing ring animations — 3 layers with staggered timing
  const ring1 = useRef(new Animated.Value(1)).current;
  const ring2 = useRef(new Animated.Value(1)).current;
  const ring3 = useRef(new Animated.Value(1)).current;
  const ring1Opacity = useRef(new Animated.Value(0.5)).current;
  const ring2Opacity = useRef(new Animated.Value(0.35)).current;
  const ring3Opacity = useRef(new Animated.Value(0.2)).current;

  // Begin fetching location immediately — it'll be cached by the time the user taps SOS
  useEffect(() => { prewarmLocation(); }, []);

  useEffect(() => {
    const makeRingPulse = (
      scaleAnim: Animated.Value,
      opacityAnim: Animated.Value,
      delay: number,
    ) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.parallel([
            Animated.timing(scaleAnim, {
              toValue: 1.35,
              duration: 1600,
              useNativeDriver: true,
            }),
            Animated.timing(opacityAnim, {
              toValue: 0,
              duration: 1600,
              useNativeDriver: true,
            }),
          ]),
          Animated.parallel([
            Animated.timing(scaleAnim, { toValue: 1, duration: 0, useNativeDriver: true }),
            Animated.timing(opacityAnim, { toValue: 0.5, duration: 0, useNativeDriver: true }),
          ]),
        ]),
      );

    const a = makeRingPulse(ring1, ring1Opacity, 0);
    const b = makeRingPulse(ring2, ring2Opacity, 500);
    const c = makeRingPulse(ring3, ring3Opacity, 1000);
    a.start();
    b.start();
    c.start();
    return () => {
      a.stop();
      b.stop();
      c.stop();
    };
  }, [ring1, ring1Opacity, ring2, ring2Opacity, ring3, ring3Opacity]);

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top', 'bottom']}>
      {/* Top bar */}
      <View className="flex-row items-center justify-between px-6 pt-4">
        <View className="flex-row items-center gap-2.5">
          <View className="h-2.5 w-2.5 rounded-full bg-critical" />
          <Text className="text-[11px] font-semibold uppercase tracking-[2.5px] text-ink-muted">
            First Responder
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Settings"
          hitSlop={12}
          className="h-10 w-10 items-center justify-center rounded-full border border-line bg-bg-elevated active:bg-bg-card"
          onPress={() => console.log('settings')}
        >
          <Ionicons name="settings-outline" size={18} color="#a1a1aa" />
        </Pressable>
      </View>

      {/* Hero — centered pulsing SOS button */}
      <View className="flex-1 items-center justify-center">
        <Text className="text-[12px] font-semibold uppercase tracking-[3px] text-ink-subtle mb-14">
          AI-Guided Emergency Response
        </Text>

        {/* Pulsing button assembly */}
        <Pressable
          onPress={() => router.push('/ai-session')}
          accessibilityRole="button"
          accessibilityLabel="Activate ARIA emergency assistant"
          style={{ alignItems: 'center', justifyContent: 'center', width: 220, height: 220 }}
        >
          {/* Pulse ring 3 — outermost */}
          <Animated.View
            style={{
              position: 'absolute',
              width: 220,
              height: 220,
              borderRadius: 110,
              borderWidth: 1.5,
              borderColor: '#ff3b30',
              opacity: ring3Opacity,
              transform: [{ scale: ring3 }],
            }}
          />
          {/* Pulse ring 2 */}
          <Animated.View
            style={{
              position: 'absolute',
              width: 180,
              height: 180,
              borderRadius: 90,
              borderWidth: 1.5,
              borderColor: '#ff3b30',
              opacity: ring2Opacity,
              transform: [{ scale: ring2 }],
            }}
          />
          {/* Pulse ring 1 — innermost animated */}
          <Animated.View
            style={{
              position: 'absolute',
              width: 148,
              height: 148,
              borderRadius: 74,
              borderWidth: 2,
              borderColor: '#ff3b30',
              opacity: ring1Opacity,
              transform: [{ scale: ring1 }],
            }}
          />

          {/* Core button */}
          <View
            className="h-[120px] w-[120px] items-center justify-center rounded-full bg-critical"
            style={{
              shadowColor: '#ff3b30',
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.65,
              shadowRadius: 32,
              elevation: 12,
            }}
          >
            <Text className="text-[11px] font-bold uppercase tracking-[3px] text-white/70 mb-1">
              Hold
            </Text>
            <Text className="text-[34px] font-black text-white leading-[36px]">SOS</Text>
          </View>
        </Pressable>

        <Text className="mt-12 text-[14px] text-ink-muted text-center max-w-[240px]">
          Tap to activate ARIA.{'\n'}She will guide you step by step.
        </Text>
      </View>

      {/* Bottom secondary actions */}
      <View className="px-6 pb-8 gap-3">
        <View className="flex-row items-center justify-center gap-2 mb-1">
          <View className="h-1.5 w-1.5 rounded-full bg-success" />
          <Text className="text-[12px] font-medium text-ink-subtle">
            System ready · Offline mode supported
          </Text>
        </View>

        {/* Secondary actions row */}
        <View className="flex-row gap-3">
          <Pressable
            onPress={() => router.push('/emergency')}
            accessibilityRole="button"
            className="flex-1 h-12 flex-row items-center justify-center gap-2 rounded-button border border-line bg-bg-elevated active:bg-bg-card"
          >
            <Ionicons name="list-outline" size={16} color="#a1a1aa" />
            <Text className="text-[14px] font-semibold text-ink-muted">Protocols</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/aed-locator')}
            accessibilityRole="button"
            className="flex-1 h-12 flex-row items-center justify-center gap-2 rounded-button border active:opacity-80"
            style={{ borderColor: 'rgba(255,59,48,0.35)', backgroundColor: 'rgba(255,59,48,0.08)' }}
          >
            <Ionicons name="medical" size={16} color="#ff3b30" />
            <Text className="text-[14px] font-semibold" style={{ color: '#ff3b30' }}>Find AED</Text>
          </Pressable>
        </View>

        <Text className="text-[11px] text-center text-ink-faint leading-[16px]">
          Not a substitute for professional medical care.{'\n'}In any emergency, call your local emergency number.
        </Text>
      </View>
    </SafeAreaView>
  );
}
