import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { useThemeContext } from '@/contexts/ThemedContext';
import { formatToCurrency } from '@/utils/formatter';
import { FontSize } from '@/utils/Typography';

interface Props {
  count: number;
  income: number;
  expense: number;
}

export default function ImportSummaryCard({ count, income, expense }: Props) {
  const { colors } = useThemeContext();

  return (
    <View style={[styles.card, { backgroundColor: colors.heroBg }]}>
      <Text style={[styles.label, { color: colors.onHero }]}>Importing This Month</Text>
      <Text style={[styles.count, { color: colors.onHero }]}>
        {count} transaction{count === 1 ? '' : 's'}
      </Text>

      <View style={styles.row}>
        <View style={[styles.stat, styles.statPill, { backgroundColor: colors.onHeroSubtle }]}>
          <View style={[styles.dot, { backgroundColor: colors.onHeroSubtle }]}>
            <Feather name="arrow-down-left" size={11} color={colors.onHero} />
          </View>
          <View>
            <Text style={[styles.statLabel, { color: colors.onHero }]}>Income</Text>
            <Text style={[styles.statValue, { color: colors.onHero }]} numberOfLines={1}>
              {formatToCurrency(income)}
            </Text>
          </View>
        </View>
        <View style={[styles.stat, styles.statPill, { backgroundColor: colors.onHeroSubtle }]}>
          <View style={[styles.dot, { backgroundColor: colors.onHeroSubtle }]}>
            <Feather name="arrow-up-right" size={11} color={colors.onHero} />
          </View>
          <View>
            <Text style={[styles.statLabel, { color: colors.onHero }]}>Expense</Text>
            <Text style={[styles.statValue, { color: colors.onHero }]} numberOfLines={1}>
              {formatToCurrency(expense)}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 16,
  },
  label: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    opacity: 0.75,
  },
  count: {
    fontSize: FontSize.display,
    fontFamily: 'Inter-600',
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  statPill: {
    borderRadius: 14,
    padding: 10,
  },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    fontSize: 10,
    fontFamily: 'Inter-500',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    opacity: 0.75,
  },
  statValue: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
    marginTop: 1,
  },
});
