import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useThemeContext } from '@/contexts/ThemedContext';

/** Full-width primary action with a trailing arrow and a busy state. */
export default function AuthButton({
  title,
  onPress,
  busy = false,
  disabled = false,
  icon = 'arrow-forward',
}: {
  title: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name'] | null;
}) {
  const { colors } = useThemeContext();
  const inactive = busy || disabled;
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy }}
      style={[styles.button, { backgroundColor: colors.primary }, disabled && !busy && styles.disabled]}>
      {busy ? (
        <ActivityIndicator color={colors.onPrimary} />
      ) : (
        <View style={styles.row}>
          <Text style={[styles.text, { color: colors.onPrimary }]}>{title}</Text>
          {icon ? <Ionicons name={icon} size={18} color={colors.onPrimary} /> : null}
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  text: {
    fontSize: 16,
    fontFamily: 'Inter-500',
  },
  disabled: {
    opacity: 0.45,
  },
});
