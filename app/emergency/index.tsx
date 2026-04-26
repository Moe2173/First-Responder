import React from 'react';
import { Alert, Linking, View, Text, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '@/components/Header';
import {
  EmergencyCard,
  type EmergencyCardProps,
} from '@/components/EmergencyCard';

type EmergencyType = {
  id: string;
  title: string;
  description: string;
  icon: EmergencyCardProps['icon'];
  tag?: string;
  meta?: string;
  severity: NonNullable<EmergencyCardProps['severity']>;
};

const EMERGENCIES: EmergencyType[] = [
  {
    id: 'cardiac',
    title: 'Cardiac Arrest',
    description: 'Unresponsive, not breathing normally. Begin chest compressions.',
    icon: 'heart',
    tag: 'CPR',
    meta: '5 steps · ~2 min to first compression',
    severity: 'critical',
  },
  {
    id: 'choking',
    title: 'Choking',
    description: 'Airway obstructed. Perform abdominal thrusts immediately.',
    icon: 'warning',
    tag: 'HEIMLICH',
    meta: '4 steps · ~30 sec',
    severity: 'critical',
  },
  {
    id: 'bleeding',
    title: 'Severe Bleeding',
    description: 'Apply firm pressure and elevate the wound above the heart.',
    icon: 'water',
    tag: 'PRESSURE',
    meta: '3 steps · ~1 min',
    severity: 'high',
  },
  {
    id: 'stroke',
    title: 'Stroke',
    description: 'Face droop, arm weakness, slurred speech. Time is brain.',
    icon: 'pulse',
    tag: 'F.A.S.T.',
    meta: '4 checks · ~45 sec',
    severity: 'high',
  },
  {
    id: 'seizure',
    title: 'Seizure',
    description: 'Protect head, clear area, time the duration. Do not restrain.',
    icon: 'flash',
    tag: 'PROTECT',
    meta: '3 steps · monitor',
    severity: 'urgent',
  },
];

function handleCall911() {
  Alert.alert('Call 911', 'This will dial emergency services immediately.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Call 911', style: 'destructive', onPress: () => Linking.openURL('tel:911') },
  ]);
}

export default function EmergencySelectionScreen() {
  const router = useRouter();

  const handleSelect = (item: EmergencyType) => {
    router.push({
      pathname: '/emergency/session',
      params: { id: item.id, title: item.title, tag: item.tag ?? '' },
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top', 'bottom']}>
      {/* Persistent emergency banner */}
      <View className="mx-6 mt-2 mb-4 flex-row items-center justify-between rounded-card border border-critical/30 bg-critical/10 px-4 py-3">
        <View className="flex-row items-center gap-2.5 flex-1">
          <Ionicons name="call" size={16} color="#ff3b30" />
          <Text className="text-[13px] font-medium text-ink flex-1">
            Always call 911 first if you can.
          </Text>
        </View>
        <Pressable
          onPress={handleCall911}
          accessibilityRole="button"
          accessibilityLabel="Call 911"
          className="rounded-pill bg-critical px-3 py-1.5 active:bg-critical-dim"
        >
          <Text className="text-[12px] font-bold text-white">CALL 911</Text>
        </Pressable>
      </View>

      <Header
        showBack
        subtitle="Select an emergency"
        title="What's happening?"
      />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Section label */}
        <View className="flex-row items-center gap-2 mb-3 mt-2">
          <View className="h-1 w-1 rounded-full bg-critical" />
          <Text className="text-[11px] font-semibold uppercase tracking-[2px] text-ink-muted">
            Most time-sensitive
          </Text>
        </View>

        <View className="gap-3">
          {EMERGENCIES.map((item) => (
            <EmergencyCard
              key={item.id}
              icon={item.icon}
              title={item.title}
              description={item.description}
              tag={item.tag}
              meta={item.meta}
              severity={item.severity}
              onPress={() => handleSelect(item)}
            />
          ))}
        </View>

        {/* Footer note */}
        <View className="mt-8 rounded-card border border-line bg-bg-elevated p-4">
          <View className="flex-row items-start gap-3">
            <View className="h-8 w-8 items-center justify-center rounded-full bg-bg-overlay">
              <Ionicons
                name="information-circle-outline"
                size={18}
                color="#a1a1aa"
              />
            </View>
            <View className="flex-1">
              <Text className="text-[14px] font-semibold text-ink mb-1">
                Don't see your situation?
              </Text>
              <Text className="text-[12.5px] leading-[18px] text-ink-muted">
                These are the five most common life-threatening emergencies. For
                anything else, contact emergency services.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
