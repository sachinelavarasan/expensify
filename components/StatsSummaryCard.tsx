import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { addDays, format, isSameMonth } from 'date-fns';

import { useThemeContext } from '@/contexts/ThemedContext';
import { usePeriodComparison } from '@/hooks/usePeriodComparison';
import useCountUp from '@/hooks/useCountUp';
import { Itransaction } from '@/types';
import { cardSurface } from '@/utils/cardSurface';
import { formatToCurrency } from '@/utils/formatter';
import { DateWindow, getPeriodWindow, RangeType } from '@/utils/periodComparison';
import { FontSize } from '@/utils/Typography';

export type StatsMode = 'expense' | 'income';

const PREVIOUS_LABEL: Record<RangeType, string> = {
  monthly: 'last month',
  weekly: 'last week',
  daily: 'the day before',
};

// "1–6 Dec" / "29 Nov–2 Dec" for an exclusive-end window.
function formatWindow({ start, end }: DateWindow) {
  const last = addDays(end, -1);
  if (format(start, 'yyyy-MM-dd') === format(last, 'yyyy-MM-dd')) return format(start, 'd MMM');
  return isSameMonth(start, last)
    ? `${format(start, 'd')}–${format(last, 'd MMM')}`
    : `${format(start, 'd MMM')}–${format(last, 'd MMM')}`;
}

/** Money with a true minus sign for negatives. */
function signedCurrency(amount: number, sign: '+' | '−' | '' = amount < 0 ? '−' : '') {
  return `${sign}${formatToCurrency(Math.abs(amount))}`;
}

// "this month" / "in October" / "in week of 24 Nov" / "today" / "on 24 Nov".
function periodPhrase(viewedDate: Date, rangeType: RangeType) {
  const { start, end } = getPeriodWindow(viewedDate, rangeType);
  const now = new Date();
  const isCurrent = now >= start && now < end;
  if (rangeType === 'monthly') return isCurrent ? 'this month' : `in ${format(start, 'MMMM')}`;
  if (rangeType === 'weekly') return isCurrent ? 'this week' : `in week of ${format(start, 'd MMM')}`;
  return isCurrent ? 'today' : `on ${format(start, 'd MMM')}`;
}

interface Props {
  mode: StatsMode;
  income: number;
  expense: number;
  transactions: Itransaction[];
  viewedDate: Date;
  rangeType: RangeType;
  /** Rendered at the bottom of the totals card (the trend chart). */
  children?: React.ReactNode;
}

/**
 * Stats totals: a card with the selected side's total, its change against the
 * previous period and (via children) the monthly trend, followed by two tiles
 * for the other side's total and the net.
 */
export default function StatsSummaryCard({
  mode,
  income,
  expense,
  transactions,
  viewedDate,
  rangeType,
  children,
}: Props) {
  const { colors } = useThemeContext();
  const isExpense = mode === 'expense';
  const total = isExpense ? expense : income;
  const net = income - expense;

  const animatedTotal = useCountUp(total);

  const { comparison, windows, isPartial, loading } = usePeriodComparison(
    transactions,
    viewedDate,
    rangeType,
    isExpense ? 1 : 2,
  );

  const vsLabel = isPartial
    ? `vs ${formatWindow(windows.previous)}`
    : rangeType === 'monthly'
      ? `vs ${format(windows.previous.start, 'MMMM')}`
      : `vs ${PREVIOUS_LABEL[rangeType]}`;

  // More spending is bad, more income is good - colour by meaning, not sign.
  let deltaText: string;
  let deltaColor = colors.description;
  if (comparison.previousTotal === 0) {
    deltaText = `Nothing ${PREVIOUS_LABEL[rangeType]}`;
  } else if (comparison.delta === 0) {
    deltaText = 'Same as last';
  } else {
    const up = comparison.delta > 0;
    const pct = Math.abs(comparison.percent ?? 0);
    deltaText = `${up ? '+' : '−'}${pct < 0.1 ? '<0.1' : pct.toFixed(1)}% ${up ? 'more' : 'less'}`;
    deltaColor = up === isExpense ? colors.expense : colors.income;
  }

  const deltaA11y =
    comparison.previousTotal > 0 && comparison.delta !== 0
      ? `${formatToCurrency(Math.abs(comparison.delta))} ${comparison.delta > 0 ? 'more' : 'less'} than ${PREVIOUS_LABEL[rangeType]}: ${formatToCurrency(comparison.currentTotal)} vs ${formatToCurrency(comparison.previousTotal)}`
      : deltaText;

  return (
    <View>
      <View style={[styles.card, cardSurface(colors)]}>
        <View style={styles.topRow}>
          <View style={styles.totalCol}>
            <Text style={[styles.totalLabel, { color: colors.description }]} numberOfLines={1}>
              {isExpense ? 'Spent' : 'Earned'} {periodPhrase(viewedDate, rangeType)}
            </Text>
            <Text
              style={[styles.total, { color: colors.title }]}
              numberOfLines={1}
              adjustsFontSizeToFit>
              {formatToCurrency(animatedTotal, undefined, total)}
            </Text>
          </View>
          <View style={styles.deltaCol} accessible accessibilityLabel={deltaA11y}>
            <Text style={[styles.vsLabel, { color: colors.description }]} numberOfLines={1}>
              {vsLabel}
            </Text>
            {loading ? (
              <ActivityIndicator size="small" color={colors.primary} style={styles.deltaLoader} />
            ) : (
              <Text style={[styles.delta, { color: deltaColor }]} numberOfLines={1}>
                {deltaText}
              </Text>
            )}
          </View>
        </View>

        {children}
      </View>

      <View style={styles.tiles}>
        <View style={[styles.tile, cardSurface(colors)]}>
          <Text style={[styles.tileLabel, { color: colors.description }]}>
            {isExpense ? 'Income' : 'Expense'}
          </Text>
          <Text
            style={[styles.tileValue, { color: isExpense ? colors.income : colors.expense }]}
            numberOfLines={1}
            adjustsFontSizeToFit>
            {isExpense ? signedCurrency(income, '+') : signedCurrency(expense, '−')}
          </Text>
        </View>
        <View style={[styles.tile, cardSurface(colors)]}>
          <Text style={[styles.tileLabel, { color: colors.description }]}>Net</Text>
          <Text
            style={[styles.tileValue, { color: colors.title }]}
            numberOfLines={1}
            adjustsFontSizeToFit>
            {signedCurrency(net)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 12,
  },
  totalCol: {
    flex: 1,
    minWidth: 0,
  },
  totalLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  total: {
    fontSize: 28,
    fontFamily: 'Inter-700',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  deltaCol: {
    alignItems: 'flex-end',
    flexShrink: 0,
    maxWidth: '45%',
  },
  vsLabel: {
    fontSize: 11,
    fontFamily: 'Inter-500',
  },
  delta: {
    fontSize: 13,
    fontFamily: 'Inter-600',
    marginTop: 2,
  },
  deltaLoader: {
    marginTop: 2,
  },
  tiles: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  tile: {
    flex: 1,
    minWidth: 0,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  tileLabel: {
    fontSize: 11,
    fontFamily: 'Inter-500',
  },
  tileValue: {
    fontSize: 15,
    fontFamily: 'Inter-600',
    marginTop: 2,
  },
});
