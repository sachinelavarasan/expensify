import React, { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useThemeContext } from '@/contexts/ThemedContext';
import { FontSize } from '@/utils/Typography';
import Appear from './Appear';

/** Heading at the top of the auth form sheet (the hero carries the big title). */
export default function AuthHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  // Extra line under the subtitle (e.g. the email a code was sent to).
  children?: ReactNode;
}) {
  const { colors } = useThemeContext();
  return (
    <Appear index={3} style={styles.wrap}>
      <Text style={[styles.title, { color: colors.title }]}>
        {title}
      </Text>
      {!!subtitle && <Text style={[styles.subtitle, { color: colors.description }]}>{subtitle}</Text>}
      {children ? <View style={{ marginTop: 6 }}>{children}</View> : null}
    </Appear>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 4,
    marginBottom: 20,
  },
  title: {
    fontSize: 21,
    lineHeight: 27,
    fontFamily: 'Inter-600',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: FontSize.base,
    lineHeight: 20,
    fontFamily: 'Inter-400',
  },
});
