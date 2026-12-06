import { Itransaction } from '@/types';
import { formatToCurrency } from '@/utils/formatter';
import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

import { useThemeContext } from '@/contexts/ThemedContext';
import { FontSize } from '@/utils/Typography';
import { cardSurface } from '@/utils/cardSurface';

export type IncomeExpenseMode = 'expense' | 'income';

const MODE_OPTIONS: { id: IncomeExpenseMode; label: string }[] = [
  { id: 'expense', label: 'Expense' },
  { id: 'income', label: 'Income' },
];

/** Compact Expense | Income switch for the Stats header (36px segments in a 44px track). */
export function IncomeExpenseSwitch({
  value,
  onChange,
}: {
  value: IncomeExpenseMode;
  onChange: (mode: IncomeExpenseMode) => void;
}) {
  const { colors } = useThemeContext();

  return (
    <View
      style={[styles.switchTrack, { backgroundColor: colors.barBackground }]}
      accessibilityLabel="Show">
      {MODE_OPTIONS.map((option) => {
        const selected = option.id === value;
        return (
          <TouchableOpacity
            key={option.id}
            activeOpacity={0.75}
            onPress={() => onChange(option.id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[styles.switchSegment, selected && { backgroundColor: colors.cardBg }]}>
            <Text
              style={[
                styles.switchLabel,
                { color: selected ? colors.title : colors.description },
              ]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

interface CategoryMetric {
  category: string;
  color: string;
  totalAmount: number;
  transactionCount: number;
  percentage: number;
}

function formatShare(percentage: number) {
  if (percentage > 0 && percentage < 0.5) return '<1%';
  return `${Math.round(percentage)}%`;
}

/**
 * Category breakdown for one side (income or expense) of the given
 * transactions: one card, a row per category with its share and total,
 * largest first.
 */
export default function IncomeExpenseTabs({
  transactions,
  type,
}: {
  transactions: Itransaction[];
  type: IncomeExpenseMode;
}) {
  const { colors } = useThemeContext();

  const data = useMemo<CategoryMetric[]>(() => {
    const typeId = type === 'income' ? 2 : 1;
    const ofType = transactions.filter((tx) => tx.exp_tt_id === typeId);
    const total = ofType.reduce((sum, tx) => sum + Number(tx.exp_ts_amount), 0);

    const byCategory = ofType.reduce((acc: { [key: string]: Itransaction[] }, tx) => {
      (acc[tx.exp_ts_category] ??= []).push(tx);
      return acc;
    }, {});

    return Object.entries(byCategory)
      .map(([category, txs]) => {
        const amount = txs.reduce((sum, tx) => sum + Number(tx.exp_ts_amount), 0);
        return {
          category,
          color: txs[0]?.exp_tc_icon_bg_color,
          totalAmount: amount,
          transactionCount: txs.length,
          percentage: total > 0 ? (amount / total) * 100 : 0,
        };
      })
      .sort((a, b) => b.totalAmount - a.totalAmount);
  }, [transactions, type]);

  return (
    <View style={[styles.container, cardSurface(colors)]}>
      {data.length === 0 ? (
        <Text style={[styles.emptyText, { color: colors.description }]}>
          No {type} transactions this period
        </Text>
      ) : (
        data.map((item, index) => (
          <View
            key={item.category}
            style={styles.row}
            accessible
            accessibilityLabel={`${item.category}: ${formatToCurrency(item.totalAmount)}, ${formatShare(item.percentage)} of ${type}, ${item.transactionCount} ${item.transactionCount === 1 ? 'transaction' : 'transactions'}`}>
            <View
              style={[styles.dot, { backgroundColor: item.color || colors.categoryFallbackIcon }]}
            />
            <View style={styles.nameCol}>
              <Text style={[styles.name, { color: colors.title }]} numberOfLines={1}>
                {item.category}
              </Text>
              <Text style={[styles.count, { color: colors.lighterTitle }]} numberOfLines={1}>
                {item.transactionCount} {item.transactionCount === 1 ? 'transaction' : 'transactions'}
              </Text>
            </View>
            <Text style={[styles.share, { color: colors.description }]} numberOfLines={1}>
              {formatShare(item.percentage)}
            </Text>
            <Text
              style={[styles.amount, { color: colors.title }]}
              numberOfLines={1}
              adjustsFontSizeToFit>
              {formatToCurrency(item.totalAmount)}
            </Text>
            {index < data.length - 1 && (
              <View style={[styles.divider, { backgroundColor: colors.borderColor }]} />
            )}
          </View>
        ))
      )}
    </View>
  );
}

const ROW_PADDING_H = 16;
const DOT_SIZE = 10;
const ROW_GAP = 10;

const styles = StyleSheet.create({
  switchTrack: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 22,
    height: 44,
  },
  switchSegment: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
  container: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ROW_GAP,
    paddingVertical: 12,
    paddingHorizontal: ROW_PADDING_H,
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    flexShrink: 0,
  },
  nameCol: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 13,
    fontFamily: 'Inter-500',
  },
  count: {
    fontSize: 11,
    fontFamily: 'Inter-400',
    marginTop: 1,
  },
  share: {
    width: 40,
    textAlign: 'right',
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
  },
  amount: {
    width: 92,
    textAlign: 'right',
    fontSize: 13,
    fontFamily: 'Inter-600',
  },
  divider: {
    position: 'absolute',
    left: ROW_PADDING_H + DOT_SIZE + ROW_GAP,
    right: ROW_PADDING_H,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
  emptyText: {
    paddingVertical: 20,
    paddingHorizontal: ROW_PADDING_H,
    textAlign: 'center',
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
});
