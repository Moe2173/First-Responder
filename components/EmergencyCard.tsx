import React from 'react';
import { Pressable, Text, View, type PressableProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

export interface EmergencyCardProps extends Omit<PressableProps, 'children'> {
  icon: IoniconName;
  title: string;
  description: string;
  /** Mnemonic abbreviation, e.g. "CPR", "FAST" */
  tag?: string;
  /** Average response time label, e.g. "~2 min" */
  meta?: string;
  /** Severity tier — affects accent strength */
  severity?: 'critical' | 'high' | 'urgent';
}

const severityRing: Record<NonNullable<EmergencyCardProps['severity']>, string> =
  {
    critical: 'bg-critical/10 border-critical/30',
    high: 'bg-critical/8 border-critical/20',
    urgent: 'bg-bg-overlay border-line',
  };

const severityIconBg: Record<
  NonNullable<EmergencyCardProps['severity']>,
  string
> = {
  critical: 'bg-critical',
  high: 'bg-critical/80',
  urgent: 'bg-bg-overlay',
};

const severityIconColor: Record<
  NonNullable<EmergencyCardProps['severity']>,
  string
> = {
  critical: '#ffffff',
  high: '#ffffff',
  urgent: '#ff3b30',
};

export function EmergencyCard({
  icon,
  title,
  description,
  tag,
  meta,
  severity = 'critical',
  ...rest
}: EmergencyCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title} emergency`}
      accessibilityHint={description}
      className="active:opacity-80"
      {...rest}
    >
      <View
        className={[
          'rounded-card border bg-bg-card p-5',
          'flex-row items-center gap-4',
          severityRing[severity],
        ].join(' ')}
        style={{
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.25,
          shadowRadius: 14,
          elevation: 4,
        }}
      >
        {/* Icon block */}
        <View
          className={[
            'h-14 w-14 items-center justify-center rounded-2xl',
            severityIconBg[severity],
          ].join(' ')}
        >
          <Ionicons
            name={icon}
            size={26}
            color={severityIconColor[severity]}
          />
        </View>

        {/* Content */}
        <View className="flex-1">
          <View className="flex-row items-center gap-2 mb-1">
            <Text className="text-[18px] font-semibold tracking-tight text-ink">
              {title}
            </Text>
            {tag && (
              <View className="rounded-pill border border-line px-2 py-0.5">
                <Text className="text-[10px] font-bold tracking-wider text-ink-muted">
                  {tag}
                </Text>
              </View>
            )}
          </View>
          <Text className="text-[13.5px] leading-[18px] text-ink-muted">
            {description}
          </Text>
          {meta && (
            <Text className="mt-2 text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
              {meta}
            </Text>
          )}
        </View>

        {/* Chevron */}
        <Ionicons name="chevron-forward" size={20} color="#6b6b75" />
      </View>
    </Pressable>
  );
}
