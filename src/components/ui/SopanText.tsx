import React from 'react';
import { Text, TextProps } from 'react-native';
import { useSopan } from '@/context/SopanContext';
import { SOPAN_COLORS } from '@/theme/tokens';

interface SopanTextProps extends TextProps {
  size?: number;
  weight?: '400' | '600' | '700' | '800';
  muted?: boolean;
  color?: string;
}

export function SopanText({
  size = 16,
  weight = '400',
  muted = false,
  color,
  style,
  children,
  ...rest
}: SopanTextProps) {
  const { scaledFont, profile } = useSopan();
  const highContrast = profile?.accessibility.highContrast ?? false;
  const resolvedColor =
    color ??
    (highContrast
      ? SOPAN_COLORS.highContrastText
      : muted
        ? SOPAN_COLORS.navySecondary
        : SOPAN_COLORS.navy);

  const fontSize = scaledFont(size);

  return (
    <Text
      style={[
        {
          fontSize,
          lineHeight: Math.round(fontSize * 1.4),
          fontWeight: weight,
          color: resolvedColor,
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
}
