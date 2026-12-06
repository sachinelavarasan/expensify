import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useThemeContext } from '@/contexts/ThemedContext';

const LABELS = ['Weak', 'Fair', 'Good', 'Strong'];

/** 1-4: length in range, mixed case, a digit, a symbol. */
export function passwordScore(password: string) {
  if (!password) return 0;
  let score = password.length >= 8 && password.length <= 16 ? 1 : 0;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return Math.max(score, 1);
}

/**
 * 4-segment strength meter under the sign-up password field. Advisory only:
 * the form's own rule (8-16 characters) is still what gates submission.
 */
export default function PasswordStrength({ password }: { password: string }) {
  const { colors } = useThemeContext();
  const score = passwordScore(password);
  const tone = score <= 1 ? colors.expense : score === 2 ? colors.favorite : colors.income;

  return (
    <View
      accessible
      accessibilityLabel={score ? `Password strength: ${LABELS[score - 1]}` : 'Password must be 8 to 16 characters'}>
      <View style={styles.bars}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[styles.bar, { backgroundColor: i < score ? tone : colors.borderColor }]}
          />
        ))}
      </View>
      <View style={styles.row}>
        <Text style={[styles.hint, { color: colors.lighterTitle }]}>8–16 characters</Text>
        {score ? <Text style={[styles.label, { color: tone }]}>{LABELS[score - 1]}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: {
    flexDirection: 'row',
    gap: 6,
  },
  bar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  hint: {
    fontSize: 12,
    fontFamily: 'Inter-400',
  },
  label: {
    fontSize: 12,
    fontFamily: 'Inter-600',
  },
});
