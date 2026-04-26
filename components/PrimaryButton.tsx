import React from 'react';
import {
  Pressable,
  Text,
  View,
  ActivityIndicator,
  type PressableProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type ButtonVariant = 'primary' | 'secondary' | 'critical' | 'ghost';
export type ButtonSize = 'md' | 'lg' | 'xl';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

interface PrimaryButtonProps extends Omit<PressableProps, 'children'> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IoniconName;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  fullWidth?: boolean;
}

const containerByVariant: Record<ButtonVariant, string> = {
  primary:
    'bg-ink active:bg-ink/90 border border-ink',
  critical:
    'bg-critical active:bg-critical-dim border border-critical',
  secondary:
    'bg-bg-elevated active:bg-bg-card border border-line',
  ghost: 'bg-transparent active:bg-bg-elevated border border-transparent',
};

const textByVariant: Record<ButtonVariant, string> = {
  primary: 'text-bg',
  critical: 'text-white',
  secondary: 'text-ink',
  ghost: 'text-ink-muted',
};

const sizeByButton: Record<ButtonSize, string> = {
  md: 'h-12 px-5',
  lg: 'h-14 px-6',
  xl: 'h-[68px] px-7',
};

const sizeByText: Record<ButtonSize, string> = {
  md: 'text-[15px]',
  lg: 'text-[17px]',
  xl: 'text-[19px]',
};

const iconSizeBySize: Record<ButtonSize, number> = {
  md: 18,
  lg: 20,
  xl: 22,
};

export function PrimaryButton({
  label,
  variant = 'primary',
  size = 'lg',
  icon,
  iconPosition = 'left',
  loading = false,
  fullWidth = true,
  disabled,
  ...rest
}: PrimaryButtonProps) {
  const isDisabled = disabled || loading;

  const iconColor =
    variant === 'primary'
      ? '#0b0b0f'
      : variant === 'critical'
        ? '#ffffff'
        : variant === 'secondary'
          ? '#ffffff'
          : '#a1a1aa';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      accessibilityLabel={label}
      disabled={isDisabled}
      className={[
        'rounded-button flex-row items-center justify-center',
        sizeByButton[size],
        containerByVariant[variant],
        fullWidth ? 'w-full' : 'self-start',
        isDisabled ? 'opacity-50' : 'opacity-100',
      ].join(' ')}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={iconColor} />
      ) : (
        <View className="flex-row items-center justify-center gap-2.5">
          {icon && iconPosition === 'left' && (
            <Ionicons name={icon} size={iconSizeBySize[size]} color={iconColor} />
          )}
          <Text
            className={[
              'font-semibold tracking-tight',
              sizeByText[size],
              textByVariant[variant],
            ].join(' ')}
          >
            {label}
          </Text>
          {icon && iconPosition === 'right' && (
            <Ionicons name={icon} size={iconSizeBySize[size]} color={iconColor} />
          )}
        </View>
      )}
    </Pressable>
  );
}
