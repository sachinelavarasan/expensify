import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { format } from 'date-fns';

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

interface Props {
  item: TransactionDayGroupData;
  index: number;
  selectionMode: boolean;
  selectedIds: Set<string>;
  showTsTime: boolean;
  // Must be referentially stable (see dashboard) or memo is defeated.
  actions: TransactionRowActions;
}

/**
 * One day of the home list: date header with totals, then its rows.
 * Memoized so a change elsewhere on the dashboard (or selecting a row in
 * another day) doesn't re-render every visible swipe row.
 */
function TransactionDayGroup({
  item,
  index,
  selectionMode,
  selectedIds,
  showTsTime,
  actions,
}: Props) {
  const { colors } = useThemeContext();

  return (
    <Animated.View
      entering={FadeInDown.duration(300).delay(Math.min(index, 6) * 40)}
      style={{ paddingVertical: 6, paddingHorizontal: 20 }}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
        <Text style={[styles.dateHeader, { color: colors.lighterTitle }]}>
          {format(new Date(item.date), 'dd MMMM yyyy')}
        </Text>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          {!!item.debit && (
            <Text style={[styles.totalAmount, { color: colors.title }]}>
              <Feather name="arrow-up-right" size={12} color={colors.expense} />
              {formatToCurrency(item.debit)}
            </Text>
          )}
          {!!item.credit && (
            <Text style={[styles.totalAmount, { color: colors.title }]}>
              <Feather name="arrow-down-left" size={12} color={colors.income} />
              {formatToCurrency(item.credit)}
            </Text>
          )}
        </View>
      </View>

      {item.data.map((transaction) => {
        const isSelected = selectedIds.has(transaction.exp_ts_id);
        return (
          <SwipeableRow
            key={transaction.exp_ts_id}
            disabled={selectionMode}
            onDelete={() => actions.onDelete(transaction.exp_ts_id)}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {selectionMode && (
                <View style={{ marginRight: 8 }}>
                  <Checkbox
                    accessibilityLabel={`Select ${transaction.exp_ts_title}`}
                    checked={isSelected}
                    onPress={() => actions.onToggleSelect(transaction.exp_ts_id)}
                  />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <TransactionCard
                  {...transaction}
                  showTsTime={showTsTime}
                  noRedirect={selectionMode}
                  onPress={
                    selectionMode ? () => actions.onToggleSelect(transaction.exp_ts_id) : undefined
                  }
                  onLongPress={() => actions.onLongPress(transaction.exp_ts_id)}
                />
              </View>
            </View>
          </SwipeableRow>
        );
      })}
    </Animated.View>
  );
}

// Re-render only when something this day shows actually changed. A selection
// change re-renders just the day(s) whose rows flipped, not the whole list.
function areEqual(prev: Props, next: Props) {
  if (
    prev.item !== next.item ||
    prev.selectionMode !== next.selectionMode ||
    prev.showTsTime !== next.showTsTime ||
    prev.actions !== next.actions ||
    prev.index !== next.index
  ) {
    return false;
  }
  if (prev.selectedIds === next.selectedIds) return true;
  return next.item.data.every(
    (t) => prev.selectedIds.has(t.exp_ts_id) === next.selectedIds.has(t.exp_ts_id),
  );
}

export default memo(TransactionDayGroup, areEqual);

const styles = StyleSheet.create({
  dateHeader: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  totalAmount: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
  },
});
