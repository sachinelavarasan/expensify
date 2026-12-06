import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useThemeContext } from '@/contexts/ThemedContext';
import { formatToCurrency } from '@/utils/formatter';
import { FontSize } from '@/utils/Typography';
import { cardSurface } from '@/utils/cardSurface';
import useCountUp from '@/hooks/useCountUp';

interface Props {
  totalBudget: number;
  totalSpent: number;
}

export default function BudgetSummaryCard({ totalBudget, totalSpent }: Props) {
  const { colors } = useThemeContext();
  const remaining = totalBudget - totalSpent;
  const exceeded = remaining < 0;
  const rawPct = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  const barPct = Math.min(Math.max(rawPct, 0), 100);
  const pctLabel = rawPct > 999 ? '999+' : `${Math.round(rawPct)}`;

  const animatedRemaining = useCountUp(Math.abs(remaining));
  const animatedTotalBudget = useCountUp(totalBudget);
  const animatedTotalSpent = useCountUp(totalSpent);

  const remainingText = formatToCurrency(animatedRemaining, undefined, Math.abs(remaining));

  return (
    <View
      accessibilityRole="summary"
      style={[styles.card, cardSurface(colors)]}>
      <View style={styles.topRow}>
        <View style={styles.headline}>
          <Text style={[styles.label, { color: colors.description }]}>Left to spend</Text>
          <Text
            style={[styles.amount, { color: exceeded ? colors.danger : colors.title }]}
            numberOfLines={1}
            adjustsFontSizeToFit>
            {exceeded ? `Over by ${remainingText}` : remainingText}
          </Text>
        </View>
        <View
          style={[
            styles.pill,
            { backgroundColor: `${exceeded ? colors.danger : colors.primary}1A` },
          ]}>
          <Text style={[styles.pillText, { color: exceeded ? colors.danger : colors.primary }]}>
            {pctLabel}% used
          </Text>
        </View>
      </View>

      <View style={[styles.track, { backgroundColor: colors.barBackground }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${barPct}%`,
              backgroundColor: exceeded ? colors.danger : colors.primary,
            },
          ]}
        />
      </View>

      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={[styles.statLabel, { color: colors.description }]}>Total budget</Text>
          <Text style={[styles.statValue, { color: colors.title }]} numberOfLines={1}>
            {formatToCurrency(animatedTotalBudget, undefined, totalBudget)}
          </Text>
        </View>
        <View style={styles.stat}>
          <Text style={[styles.statLabel, { color: colors.description }]}>Spent</Text>
          <Text style={[styles.statValue, { color: colors.title }]} numberOfLines={1}>
            {formatToCurrency(animatedTotalSpent, undefined, totalSpent)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    paddingVertical: 18,
    paddingHorizontal: 20,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  headline: {
    flex: 1,
    minWidth: 0,
  },
  label: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  amount: {
    fontSize: 30,
    fontFamily: 'Inter-700',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 6,
  },
  pillText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
  track: {
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 14,
  },
  fill: {
    height: 10,
    borderRadius: 999,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  stat: {
    flex: 1,
    minWidth: 0,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: 'Inter-500',
  },
  statValue: {
    fontSize: 15,
    fontFamily: 'Inter-600',
    marginTop: 2,
  },
});
