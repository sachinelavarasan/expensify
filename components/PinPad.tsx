import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useThemeContext } from '@/contexts/ThemedContext';
import { PIN_LENGTH } from '@/lib/appLock';

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** Called once with the full PIN when the last digit is entered. */
  onComplete?: (pin: string) => void;
  /** Increment to play the wrong-PIN shake. */
  errorKey?: number;
  disabled?: boolean;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'] as const;

/** Dots + numeric keypad. Owns no PIN state: the parent decides what a full entry means. */
export default function PinPad({ value, onChange, onComplete, errorKey = 0, disabled }: Props) {
  const { colors } = useThemeContext();
  const shake = useSharedValue(0);

  useEffect(() => {
    if (!errorKey) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    shake.value = withSequence(
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 50 }),
      withTiming(-6, { duration: 50 }),
      withTiming(0, { duration: 50 }),
    );
  }, [errorKey, shake]);

  const dotsStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const press = (key: (typeof KEYS)[number]) => {
    if (disabled) return;
    if (key === 'back') {
      onChange(value.slice(0, -1));
      return;
    }
    if (value.length >= PIN_LENGTH) return;
    Haptics.selectionAsync().catch(() => {});
    const next = value + key;
    onChange(next);
    if (next.length === PIN_LENGTH) onComplete?.(next);
  };

  return (
    <View style={styles.wrap}>
      <Animated.View
        style={[styles.dots, dotsStyle]}
        accessible
        accessibilityLabel={`${value.length} of ${PIN_LENGTH} digits entered`}>
        {Array.from({ length: PIN_LENGTH }).map((_, i) => {
          const filled = i < value.length;
          return (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  borderColor: colors.primary,
                  backgroundColor: filled ? colors.primary : 'transparent',
                },
              ]}
            />
          );
        })}
      </Animated.View>

      <View style={[styles.grid, disabled && { opacity: 0.4 }]}>
        {KEYS.map((key, i) =>
          key === '' ? (
            <View key={i} style={styles.key} />
          ) : (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={key === 'back' ? 'Delete digit' : key}
              disabled={disabled}
              onPress={() => press(key)}
              style={({ pressed }) => [
                styles.key,
                key !== 'back' && { backgroundColor: `${colors.primary}${pressed ? '33' : '12'}` },
              ]}>
              {key === 'back' ? (
                <Feather name="delete" size={22} color={colors.title} />
              ) : (
                <Text style={[styles.keyText, { color: colors.title }]}>{key}</Text>
              )}
            </Pressable>
          ),
        )}
      </View>
    </View>
  );
}

const KEY_SIZE = 72;

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 18, marginBottom: 36 },
  dot: { width: 14, height: 14, borderRadius: 8, borderWidth: 1.5 },
  grid: {
    width: KEY_SIZE * 3 + 24 * 2,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 16,
  },
  key: {
    width: KEY_SIZE,
    height: KEY_SIZE,
    borderRadius: KEY_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: { fontSize: 28, fontFamily: 'Inter-500' },
});
