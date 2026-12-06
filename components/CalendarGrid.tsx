import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Calendar, DateData } from 'react-native-calendars';
import { MarkedDates } from 'react-native-calendars/src/types';
import { format, parseISO } from 'date-fns';

import { useThemeContext } from '@/contexts/ThemedContext';
import { formatToCurrency } from '@/utils/formatter';
import { getAppCurrency, shouldShowCurrency } from '@/utils/functions';

interface DayGroup {
  date: string;
  credit: number; // income
  debit: number; // expense
}

interface Props {
  groupedDataArray: DayGroup[];
  currentDate: Date;
  onSelectDay: (date: string) => void;
  selectedDate?: string;
}

interface DayMarking {
  debit?: number;
  credit?: number;
  level?: number;
  selected?: boolean;
}

// Tint strength of colors.expense per heat level (1 = lightest spending day).
const LEVEL_ALPHA = ['', '26', '4D', '8C', 'D9'];

/**
 * Heat level 1-4 per spending day, by rank (quartiles) among the month's
 * spending days rather than as a share of the biggest day - otherwise a single
 * rent-sized day would wash every other day out to the lightest shade.
 */
function buildHeatLevels(groups: DayGroup[]): Map<string, number> {
  const spending = groups.filter((g) => g.debit > 0).sort((a, b) => a.debit - b.debit);
  const levels = new Map<string, number>();
  const n = spending.length;
  spending.forEach((g) => {
    // Equal amounts share a level: use the first index holding that amount.
    const rank = spending.findIndex((s) => s.debit === g.debit);
    levels.set(g.date, n === 1 ? 4 : Math.min(4, Math.floor((rank / n) * 4) + 1));
  });
  return levels;
}

// Fits under a date in a ~44px cell: "850", "1.2K", "3.4L".
function compactAmount(value: number): string {
  const symbol = shouldShowCurrency() ? getAppCurrency() : '';
  const indian = getAppCurrency() === '₹';
  const trim = (n: number) => (n >= 100 ? n.toFixed(0) : n.toFixed(1).replace(/\.0$/, ''));
  if (indian && value >= 10000000) return `${symbol}${trim(value / 10000000)}Cr`;
  if (indian && value >= 100000) return `${symbol}${trim(value / 100000)}L`;
  if (!indian && value >= 1000000) return `${symbol}${trim(value / 1000000)}M`;
  if (value >= 1000) return `${symbol}${trim(value / 1000)}K`;
  return `${symbol}${Math.round(value)}`;
}

export default function CalendarGrid({
  groupedDataArray,
  currentDate,
  onSelectDay,
  selectedDate,
}: Props) {
  const { colors } = useThemeContext();

  // Per-day data travels through markedDates (read back from `marking` in the
  // cell) rather than a closure: the library memoizes day cells and only
  // re-renders one when its marking changes, so closure data would go stale
  // after a filter change.
  const markedDates = useMemo(() => {
    const levels = buildHeatLevels(groupedDataArray);
    const marks: Record<string, DayMarking> = {};
    groupedDataArray.forEach((g) => {
      marks[g.date] = { debit: g.debit, credit: g.credit, level: levels.get(g.date) ?? 0 };
    });
    if (selectedDate) marks[selectedDate] = { ...marks[selectedDate], selected: true };
    return marks as unknown as MarkedDates;
  }, [groupedDataArray, selectedDate]);

  return (
    <View>
      <Calendar
        initialDate={format(currentDate, 'yyyy-MM-dd')}
        firstDay={1}
        hideArrows
        disableMonthChange
        style={{ paddingHorizontal: 10 }}
        // Remount on theme change so cells pick up the new colors.
        key={colors.expense}
        markedDates={markedDates}
        dayComponent={({
          date,
          state,
          marking,
        }: {
          date?: DateData;
          state?: string;
          marking?: unknown;
        }) => {
          if (!date) return <View style={styles.cell} />;
          const group = marking as DayMarking | undefined;
          const level = group?.level ?? 0;
          const isSelected = !!group?.selected;
          const isToday = state === 'today';
          const isOutside = state === 'disabled';
          const strong = level >= 4;

          const a11y = [
            format(parseISO(date.dateString), 'EEEE d MMMM'),
            group?.debit ? `spent ${formatToCurrency(group.debit)}` : 'no spending',
            group?.credit ? `received ${formatToCurrency(group.credit)}` : null,
          ]
            .filter(Boolean)
            .join(', ');

          return (
            <TouchableOpacity
              disabled={isOutside}
              activeOpacity={0.7}
              onPress={() => onSelectDay(date.dateString)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected, disabled: isOutside }}
              accessibilityLabel={a11y}
              style={[
                styles.cell,
                level > 0 && { backgroundColor: `${colors.expense}${LEVEL_ALPHA[level]}` },
                isSelected && { borderColor: colors.primary, borderWidth: 2 },
                isOutside && { opacity: 0.35 },
              ]}>
              <Text
                style={[
                  styles.dayText,
                  { color: strong ? colors.onPrimary : colors.title },
                  isToday && {
                    color: strong ? colors.onPrimary : colors.primary,
                    fontFamily: 'Inter-700',
                  },
                ]}>
                {date.day}
              </Text>
              {group?.debit ? (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.amountText,
                    { color: strong ? colors.onPrimary : colors.description },
                  ]}>
                  {compactAmount(group.debit)}
                </Text>
              ) : (
                <View style={styles.amountSpacer} />
              )}
              {!!group?.credit && (
                <View style={[styles.incomeDot, { backgroundColor: colors.income }]} />
              )}
            </TouchableOpacity>
          );
        }}
        theme={{
          backgroundColor: 'transparent',
          calendarBackground: 'transparent',
          textSectionTitleColor: colors.lighterTitle,
          monthTextColor: colors.title,
          arrowColor: colors.arrowColor,
          textMonthFontFamily: 'Inter-700',
          textDayHeaderFontFamily: 'Inter-600',
          textMonthFontSize: 15,
          textDayHeaderFontSize: 11,
        }}
      />

      <View style={styles.legend}>
        <Text style={[styles.legendText, { color: colors.description }]}>Less</Text>
        {[1, 2, 3, 4].map((level) => (
          <View
            key={level}
            style={[
              styles.legendSwatch,
              { backgroundColor: `${colors.expense}${LEVEL_ALPHA[level]}` },
            ]}
          />
        ))}
        <Text style={[styles.legendText, { color: colors.description }]}>More spending</Text>
        <View style={[styles.legendDot, { backgroundColor: colors.income }]} />
        <Text style={[styles.legendText, { color: colors.description }]}>Income</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cell: {
    width: 42,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  dayText: {
    fontSize: 13,
    fontFamily: 'Inter-500',
  },
  amountText: {
    fontSize: 9,
    fontFamily: 'Inter-500',
    marginTop: 1,
  },
  amountSpacer: {
    height: 12,
  },
  incomeDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingTop: 8,
    paddingBottom: 4,
  },
  legendText: {
    fontSize: 11,
    fontFamily: 'Inter-500',
    marginHorizontal: 2,
  },
  legendSwatch: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginLeft: 8,
  },
});
