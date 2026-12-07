import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Itransaction } from '@/types';
import { useThemeContext } from '@/contexts/ThemedContext';
import { formatToCurrency } from '@/utils/formatter';
import { FontSize } from '@/utils/Typography';
import useCountUp from '@/hooks/useCountUp';

interface Props {
  income: number;
  expense: number;
  balance: number;
  showBalance: boolean;
  carryBalance: boolean;
  transactions: Itransaction[];
  netWorth: number;
  showNetWorth: boolean;
}

export default function HomeSummaryCard({
  income,
  expense,
  balance,
  showBalance,
  carryBalance,
  transactions,
  netWorth,
  showNetWorth,
}: Props) {
  const { colors } = useThemeContext();

  const [balancePeeked, setBalancePeeked] = useState(false);
  const [netWorthPeeked, setNetWorthPeeked] = useState(false);

  const isBaseBalanceVisible = carryBalance || !showBalance;
  const isBalanceVisible = isBaseBalanceVisible || balancePeeked;

  const isBaseNetWorthVisible = !showBalance;
  const isNetWorthVisible = isBaseNetWorthVisible || netWorthPeeked;

  const animatedBalance = useCountUp(balance);
  const animatedIncome = useCountUp(income);
  const animatedExpense = useCountUp(expense);

  const topCategory = useMemo(() => {
    const totals = new Map<string, { label: string; amount: number }>();
    transactions
      .filter((tx) => tx.exp_tt_id === 1)
      .forEach((tx) => {
        const existing = totals.get(tx.exp_tc_id);
        const amount = Number(tx.exp_ts_amount) || 0;
        if (existing) {
          existing.amount += amount;
        } else {
          totals.set(tx.exp_tc_id, { label: tx.exp_ts_category, amount });
        }
      });
    return Array.from(totals.values()).sort((a, b) => b.amount - a.amount)[0];
  }, [transactions]);

  const tiles = [
    {
      key: 'income',
      label: 'Income',
      icon: 'arrow-down-left' as const,
      tint: colors.income,
      value: formatToCurrency(animatedIncome, undefined, income),
      masked: false,
    },
    {
      key: 'expense',
      label: 'Expense',
      icon: 'arrow-up-right' as const,
      tint: colors.expense,
      value: formatToCurrency(animatedExpense, undefined, expense),
      masked: false,
    },
    {
      key: 'balance',
      label: 'Balance',
      icon: 'credit-card' as const,
      tint: colors.primary,
      value: isBalanceVisible ? formatToCurrency(animatedBalance, undefined, balance) : '••••••',
      masked: !isBaseBalanceVisible,
    },
  ];

  return (
    <View>
      <View style={styles.tileRow}>
        {tiles.map((tile) => {
          const content = (
            <>
              <View style={styles.tileHead}>
                <View style={[styles.tileIcon, { backgroundColor: `${tile.tint}26` }]}>
                  <Feather name={tile.icon} size={13} color={tile.tint} />
                </View>
                <Text
                  style={[styles.tileLabel, { color: colors.description }]}
                  numberOfLines={1}>
                  {tile.label}
                </Text>
                {tile.masked && (
                  <Feather
                    name={isBalanceVisible ? 'eye' : 'eye-off'}
                    size={12}
                    color={colors.description}
                  />
                )}
              </View>
              <Text
                style={[styles.tileValue, { color: colors.title }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}>
                {tile.value}
              </Text>
            </>
          );
          const tileStyle = [
            styles.tile,
            {
              backgroundColor: colors.cardBg,
              borderColor: colors.borderColor,
              shadowColor: colors.shadow,
              shadowOpacity: colors.cardShadowOpacity,
            },
          ];
          return tile.masked ? (
            <TouchableOpacity
              key={tile.key}
              style={tileStyle}
              accessibilityRole="button"
              accessibilityLabel={isBalanceVisible ? 'Hide balance' : 'Show balance'}
              onPress={() => setBalancePeeked((prev) => !prev)}>
              {content}
            </TouchableOpacity>
          ) : (
            <View key={tile.key} style={tileStyle}>
              {content}
            </View>
          );
        })}
      </View>

      {showNetWorth && (
        <View style={styles.footerRow}>
          <View style={styles.netWorthRow}>
            <Text style={[styles.footerText, { color: colors.description }]} numberOfLines={1}>
              Net worth:{' '}
              <Text style={[styles.footerValue, { color: colors.title }]}>
                {isNetWorthVisible ? formatToCurrency(netWorth) : '••••••'}
              </Text>
            </Text>
            {!isBaseNetWorthVisible && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={isNetWorthVisible ? 'Hide net worth' : 'Show net worth'}
                onPress={() => setNetWorthPeeked((prev) => !prev)}
                hitSlop={16}>
                <Feather
                  name={isNetWorthVisible ? 'eye' : 'eye-off'}
                  size={12}
                  color={colors.description}
                />
              </TouchableOpacity>
            )}
          </View>
          {!!topCategory && (
            <Text
              style={[styles.footerText, { color: colors.description, flexShrink: 1 }]}
              numberOfLines={1}>
              Top: <Text style={[styles.footerValue, { color: colors.title }]}>{topCategory.label}</Text>
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tileRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tile: {
    flex: 1,
    minWidth: 0,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 0,
  },
  tileHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tileIcon: {
    width: 22,
    height: 22,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    flexShrink: 1,
  },
  tileValue: {
    fontSize: FontSize.md,
    fontFamily: 'Inter-700',
  },
  netWorthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 8,
    paddingHorizontal: 4,
  },
  footerText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
  },
  footerValue: {
    fontFamily: 'Inter-600',
  },
});
