import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useThemeContext } from '@/contexts/ThemedContext';
import { formatToCurrency } from '@/utils/formatter';
import { FontSize } from '@/utils/Typography';
import { cardSurface } from '@/utils/cardSurface';
import { BUDGET_ALERT_THRESHOLD } from '@/utils/budgetAlerts';
import useCountUp from '@/hooks/useCountUp';

interface Props {
  totalBudget: number;
  totalSpent: number;
  // Budgeted categories that went over their own limit.
  overCount: number;
  // Days left in the month incl. today; only for the current month.
  daysLeft?: number | null;
}

/**
 * One compact overview of the month's budgets: what's left (headline), % used,
 * one progress bar, and allocated / spent / per-day allowance in a single row.
 */
export default function BudgetSummaryCard({ totalBudget, totalSpent, overCount, daysLeft }: Props) {
  const { colors } = useThemeContext();
  const remaining = totalBudget - totalSpent;
  const exceeded = remaining < 0;
  const rawPct = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  const barPct = Math.min(Math.max(rawPct, 0), 100);
  const pctLabel = rawPct > 999 ? '999+' : `${Math.round(rawPct)}`;
  const isNear = !exceeded && rawPct >= BUDGET_ALERT_THRESHOLD;
  const tone = exceeded ? colors.danger : isNear ? colors.favorite : colors.primary;
  const toneText = exceeded ? colors.danger : isNear ? colors.warningText : colors.primary;

  const animatedRemaining = useCountUp(Math.abs(remaining));
  const remainingText = formatToCurrency(animatedRemaining, undefined, Math.abs(remaining));
  const perDay = !exceeded && daysLeft && daysLeft > 0 ? remaining / daysLeft : null;

  return (
    <View
      accessibilityRole="summary"
      accessibilityLabel={`${exceeded ? 'Over budget by' : 'Left to spend'} ${formatToCurrency(
        Math.abs(remaining),
      )}. ${pctLabel}% of ${formatToCurrency(totalBudget)} used.`}
      style={[styles.card, cardSurface(colors)]}>
      <View style={styles.topRow}>
        <View style={styles.headline}>
          <Text style={[styles.label, { color: colors.description }]}>
            {exceeded ? 'Over budget by' : 'Left to spend'}
          </Text>
          <Text
            style={[styles.amount, { color: exceeded ? colors.danger : colors.title }]}
            numberOfLines={1}
            adjustsFontSizeToFit>
            {remainingText}
          </Text>
        </View>
        <View style={styles.pillCol}>
          <View style={[styles.pill, { backgroundColor: `${tone}1F` }]}>
            <Text style={[styles.pillText, { color: toneText }]}>{pctLabel}% used</Text>
          </View>
          {overCount > 0 && (
            <Text style={[styles.overText, { color: colors.danger }]} numberOfLines={1}>
              {overCount} over limit
            </Text>
          )}
        </View>
      </View>

      <View style={[styles.track, { backgroundColor: colors.barBackground }]}>
        <View style={[styles.fill, { width: `${barPct}%`, backgroundColor: tone }]} />
      </View>

      <View style={styles.statsRow}>
        <Stat label="Budget" value={formatToCurrency(totalBudget)} />
        <View style={[styles.statDivider, { backgroundColor: colors.borderColor }]} />
        <Stat label="Spent" value={formatToCurrency(totalSpent)} />
        {perDay != null && (
          <>
            <View style={[styles.statDivider, { backgroundColor: colors.borderColor }]} />
            <Stat label="Per day" value={formatToCurrency(Math.floor(perDay))} />
          </>
        )}
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { colors } = useThemeContext();
  return (
    <View style={styles.stat}>
      <Text style={[styles.statLabel, { color: colors.description }]}>{label}</Text>
      <Text
        style={[styles.statValue, { color: colors.title }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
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
    fontSize: 24,
    fontFamily: 'Inter-700',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  pillCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  pillText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
  overText: {
    fontSize: 11,
    fontFamily: 'Inter-600',
  },
  track: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 12,
  },
  fill: {
    height: 8,
    borderRadius: 999,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  stat: {
    flex: 1,
    minWidth: 0,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    marginHorizontal: 12,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: 'Inter-500',
  },
  statValue: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
    marginTop: 2,
  },
});
