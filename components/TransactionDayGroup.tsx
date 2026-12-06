import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { format, isThisYear } from 'date-fns';

import TransactionCard from '@/components/TransactionCard';
import SwipeableRow from '@/components/Swippable';
import Checkbox from '@/components/Checkbox';
import { useThemeContext } from '@/contexts/ThemedContext';
import { formatToCurrency } from '@/utils/formatter';
import { FontSize } from '@/utils/Typography';
import { Itransaction } from '@/types';

export interface TransactionDayGroupData {
  date: string;
  data: Itransaction[];
  credit: number;
  debit: number;
}

export interface TransactionRowActions {
  onDelete: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onLongPress: (id: string) => void;
}

/**
 * The home list is virtualized as a flat sequence of day headers and
 * transaction rows (rather than one item per day) so FlashList can recycle
 * individual rows - a busy day no longer becomes one huge, non-recyclable cell.
 */
export type TransactionListItem =
  | { type: 'header'; key: string; date: string; credit: number; debit: number }
  | { type: 'row'; key: string; transaction: Itransaction; isLastInDay: boolean };

export function flattenDayGroups(groups: TransactionDayGroupData[]): TransactionListItem[] {
  const items: TransactionListItem[] = [];
  for (const group of groups) {
    items.push({
      type: 'header',
      key: `h-${group.date}`,
      date: group.date,
      credit: group.credit,
      debit: group.debit,
    });
    group.data.forEach((transaction, i) => {
      items.push({
        type: 'row',
        key: `t-${transaction.exp_ts_id}`,
        transaction,
        isLastInDay: i === group.data.length - 1,
      });
    });
  }
  return items;
}

/** Ledger-style day label: "MON, 2 DEC" (year added when it isn't this year). */
export function formatDayLabel(date: Date): string {
  return format(date, isThisYear(date) ? 'EEE, d MMM' : 'EEE, d MMM yyyy').toUpperCase();
}

// Divider starts under the title text, past the category icon (36) + gap (8).
export const LEDGER_DIVIDER_INSET = 44;

// Only the first screenful animates in; rows mounted later while scrolling
// (or recycled) must not replay an entering animation.
const ANIMATED_ITEM_LIMIT = 10;
const entering = (index: number) =>
  index < ANIMATED_ITEM_LIMIT ? FadeInDown.duration(300).delay(Math.min(index, 6) * 40) : undefined;

interface HeaderProps {
  date: string;
  credit: number;
  debit: number;
  index: number;
}

export const TransactionDayHeader = memo(function TransactionDayHeader({
  date,
  credit,
  debit,
  index,
}: HeaderProps) {
  const { colors } = useThemeContext();

  return (
    <Animated.View entering={entering(index)} style={styles.header}>
      <Text style={[styles.dateHeader, { color: colors.lighterTitle }]}>
        {formatDayLabel(new Date(date))}
      </Text>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        {!!debit && (
          <Text style={[styles.totalAmount, { color: colors.description }]}>
            <Feather name="arrow-up-right" size={11} color={colors.expense} />
            {formatToCurrency(debit)}
          </Text>
        )}
        {!!credit && (
          <Text style={[styles.totalAmount, { color: colors.description }]}>
            <Feather name="arrow-down-left" size={11} color={colors.income} />
            {formatToCurrency(credit)}
          </Text>
        )}
      </View>
    </Animated.View>
  );
});

interface RowProps {
  transaction: Itransaction;
  isLastInDay: boolean;
  index: number;
  selectionMode: boolean;
  isSelected: boolean;
  showTsTime: boolean;
  // Must be referentially stable (see dashboard) or memo is defeated.
  actions: TransactionRowActions;
}

/**
 * Memoized so selecting one row re-renders only that row, not every visible
 * swipe row.
 */
export const TransactionListRow = memo(function TransactionListRow({
  transaction,
  isLastInDay,
  index,
  selectionMode,
  isSelected,
  showTsTime,
  actions,
}: RowProps) {
  const id = transaction.exp_ts_id;
  const { colors } = useThemeContext();

  return (
    <Animated.View entering={entering(index)} style={[styles.row, isLastInDay && styles.lastRow]}>
      {!isLastInDay && (
        <View
          pointerEvents="none"
          style={[
            styles.divider,
            { backgroundColor: colors.borderColor, left: 20 + (selectionMode ? 32 : 0) + LEDGER_DIVIDER_INSET },
          ]}
        />
      )}
      <SwipeableRow resetKey={id} disabled={selectionMode} onDelete={() => actions.onDelete(id)}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {selectionMode && (
            <View style={{ marginRight: 8 }}>
              <Checkbox
                accessibilityLabel={`Select ${transaction.exp_ts_title}`}
                checked={isSelected}
                onPress={() => actions.onToggleSelect(id)}
              />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <TransactionCard
              {...transaction}
              showTsTime={showTsTime}
              noRedirect={selectionMode}
              onPress={selectionMode ? () => actions.onToggleSelect(id) : undefined}
              onLongPress={() => actions.onLongPress(id)}
            />
          </View>
        </View>
      </SwipeableRow>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 6,
    paddingHorizontal: 20,
  },
  row: {
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  lastRow: {
    paddingBottom: 8,
  },
  divider: {
    position: 'absolute',
    right: 20,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
  dateHeader: {
    fontSize: 11,
    fontFamily: 'Inter-600',
    letterSpacing: 0.8,
  },
  totalAmount: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
});
