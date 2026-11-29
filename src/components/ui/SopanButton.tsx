import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSopan } from '@/context/SopanContext';
import {
  MIN_TOUCH_TARGET,
  SOPAN_COLORS,
  SOPAN_RADII,
  SOPAN_SPACING,
} from '@/theme/tokens';

export type SopanButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'warning';

interface SopanButtonProps {
  label: string;
  onPress: () => void;
  variant?: SopanButtonVariant;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  style?: ViewStyle;
  accessibilityHint?: string;
}

export function SopanButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  style,
  accessibilityHint,
}: SopanButtonProps) {
  const { scaledFont, profile } = useSopan();
  const highContrast = profile?.accessibility.highContrast ?? false;

  const palette = getPalette(variant, highContrast);

  const handlePress = () => {
    if (disabled) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: variant === 'outline' || highContrast ? 2 : 0,
          opacity: disabled ? 0.5 : pressed ? 0.88 : 1,
        },
        style,
      ]}
    >
      <View style={styles.row}>
        {icon ? (
          <Ionicons name={icon} size={22} color={palette.text} style={styles.icon} />
        ) : null}
        <Text
          style={[
            styles.label,
            {
              color: palette.text,
              fontSize: scaledFont(17),
            },
          ]}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

function getPalette(variant: SopanButtonVariant, highContrast: boolean) {
  if (highContrast && variant === 'primary') {
    return { bg: SOPAN_COLORS.highContrastText, text: '#FFFFFF', border: '#000000' };
  }
  switch (variant) {
    case 'secondary':
      return {
        bg: SOPAN_COLORS.tealLight,
        text: SOPAN_COLORS.tealDark,
        border: SOPAN_COLORS.teal,
      };
    case 'outline':
      return {
        bg: SOPAN_COLORS.surface,
        text: SOPAN_COLORS.navy,
        border: SOPAN_COLORS.borderStrong,
      };
    case 'danger':
      return {
        bg: SOPAN_COLORS.danger,
        text: '#FFFFFF',
        border: SOPAN_COLORS.danger,
      };
    case 'warning':
      return {
        bg: SOPAN_COLORS.warningBg,
        text: SOPAN_COLORS.warning,
        border: SOPAN_COLORS.warning,
      };
    case 'primary':
    default:
      return {
        bg: SOPAN_COLORS.teal,
        text: '#FFFFFF',
        border: SOPAN_COLORS.tealDark,
      };
  }
}

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: SOPAN_RADII.md,
    paddingHorizontal: SOPAN_SPACING.md,
    paddingVertical: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    marginRight: 10,
  },
  label: {
    fontWeight: '700',
    textAlign: 'center',
  },
});
