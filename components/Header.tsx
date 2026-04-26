import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
  variant?: 'default' | 'critical';
}

export function Header({
  title,
  subtitle,
  showBack = false,
  onBack,
  rightSlot,
  variant = 'default',
}: HeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
  };

  return (
    <View className="px-6 pt-2 pb-4">
      <View className="flex-row items-center justify-between">
        <View className="flex-1 flex-row items-center gap-3">
          {showBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={handleBack}
              hitSlop={12}
              className="h-10 w-10 items-center justify-center rounded-full bg-bg-elevated active:bg-bg-card border border-line"
            >
              <Ionicons name="chevron-back" size={20} color="#ffffff" />
            </Pressable>
          ) : (
            // brand mark when no back button
            <View className="flex-row items-center gap-2.5">
              <View
                className={[
                  'h-2.5 w-2.5 rounded-full',
                  variant === 'critical' ? 'bg-critical' : 'bg-critical',
                ].join(' ')}
              />
              <Text className="text-[11px] font-semibold uppercase tracking-[2.5px] text-ink-muted">
                First Responder
              </Text>
            </View>
          )}
        </View>
        {rightSlot ? <View>{rightSlot}</View> : null}
      </View>

      {(title || subtitle) && (
        <View className="mt-6">
          {subtitle && (
            <Text className="text-[12px] font-medium uppercase tracking-[2px] text-ink-subtle mb-2">
              {subtitle}
            </Text>
          )}
          {title && (
            <Text className="text-[34px] font-bold tracking-tight text-ink leading-[40px]">
              {title}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}
