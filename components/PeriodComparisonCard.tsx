import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather, MaterialIcons } from '@expo/vector-icons';
import { addDays, format, isSameMonth } from 'date-fns';

import { useThemeContext } from '@/contexts/ThemedContext';
import { usePeriodComparison } from '@/hooks/usePeriodComparison';
import { Itransaction } from '@/types';
import { getCategoryIconName } from '@/utils/categoryIcon';
import { formatToCurrency } from '@/utils/formatter';
import { CategoryChange, DateWindow, RangeType } from '@/utils/periodComparison';
import { FontSize } from '@/utils/Typography';
import SegmentedControl from './SegmentedControl';
import { cardSurface } from '@/utils/cardSurface';

const COLLAPSED_ROWS = 4;

const PREVIOUS_LABEL: Record<RangeType, string> = {
  monthly: 'last month',
  weekly: 'last week',
  daily: 'the day before',
};

function formatPercent(percent: number | null) {
  if (percent === null) return 'New';
  const rounded = Math.round(Math.abs(percent));
  if (rounded === 0) return '<1%';
  return `${percent > 0 ? '+' : '−'}${rounded}%`;
}

// "1–6 Dec" / "29 Nov–2 Dec" for an exclusive-end window.
function formatWindow({ start, end }: DateWindow) {
  const last = addDays(end, -1);
  if (format(start, 'yyyy-MM-dd') === format(last, 'yyyy-MM-dd')) return format(start, 'd MMM');
  return isSameMonth(start, last)
    ? `${format(start, 'd')}–${format(last, 'd MMM')}`
    : `${format(start, 'd MMM')}–${format(last, 'd MMM')}`;
}

interface Props {
  transactions: Itransaction[];
  viewedDate: Date;
  rangeType: RangeType;
}

export default function PeriodComparisonCard({ transactions, viewedDate, rangeType }: Props) {
  const { colors } = useThemeContext();
  const [type, setType] = useState<1 | 2>(1);
  const [expanded, setExpanded] = useState(false);
  const { comparison, windows, isPartial, loading } = usePeriodComparison(
    transactions,
    viewedDate,
    rangeType,
    type,
  );

  const isExpense = type === 1;
  // More spending is bad, more income is good - colour by meaning, not sign.
  const toneFor = (delta: number) =>
    delta === 0 ? colors.description : delta > 0 === isExpense ? colors.expense : colors.income;

  const previousLabel = PREVIOUS_LABEL[rangeType];
  const noun = isExpense ? 'spent' : 'earned';

  let headline: string;
  if (comparison.previousTotal === 0 && comparison.currentTotal === 0) {
    headline = `Nothing ${noun} in either period`;
  } else if (comparison.previousTotal === 0) {
    headline = `Nothing ${noun} ${previousLabel} to compare with`;
  } else if (comparison.delta === 0) {
    headline = `Same as ${previousLabel}`;
  } else {
    headline = `${formatToCurrency(Math.abs(comparison.delta))} ${comparison.delta > 0 ? 'more' : 'less'} than ${previousLabel}`;
  }

  const rows = expanded ? comparison.categories : comparison.categories.slice(0, COLLAPSED_ROWS);
  const hiddenCount = comparison.categories.length - COLLAPSED_ROWS;

  return (
    <View
      style={[styles.card, cardSurface(colors)]}>
      <SegmentedControl
        options={[
          { id: 1, label: 'Spending' },
          { id: 2, label: 'Income' },
        ]}
        value={type}
        onChange={(id) => {
          setType(id as 1 | 2);
          setExpanded(false);
        }}
      />

      {loading ? (
        <ActivityIndicator style={styles.loader} color={colors.primary} />
      ) : (
        <>
          <View style={styles.headlineRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.headline, { color: colors.title }]}>{headline}</Text>
              <Text style={[styles.subtle, { color: colors.description }]}>
                {isPartial
                  ? `${formatWindow(windows.current)} vs ${formatWindow(windows.previous)}`
                  : `${formatToCurrency(comparison.currentTotal)} vs ${formatToCurrency(comparison.previousTotal)}`}
              </Text>
            </View>
            {comparison.previousTotal > 0 && comparison.delta !== 0 && (
              <DeltaPill
                text={formatPercent(comparison.percent)}
                color={toneFor(comparison.delta)}
                up={comparison.delta > 0}
              />
            )}
          </View>

          {rows.length > 0 && (
            <View style={[styles.list, { borderTopColor: colors.borderColor }]}>
              {rows.map((row) => (
                <CategoryRow key={row.key} row={row} tone={toneFor(row.delta)} />
              ))}
            </View>
          )}

          {hiddenCount > 0 && (
            <TouchableOpacity
              onPress={() => setExpanded((v) => !v)}
              style={styles.toggle}
              accessibilityRole="button">
              <Text style={[styles.toggleText, { color: colors.primary }]}>
                {expanded ? 'Show less' : `Show all ${comparison.categories.length} categories`}
              </Text>
            </TouchableOpacity>
          )}
        </>
      )}
    </View>
  );
}

function DeltaPill({ text, color, up }: { text: string; color: string; up: boolean }) {
  return (
    <View style={[styles.pill, { backgroundColor: `${color}1F` }]}>
      {text !== 'New' && (
        <Feather name={up ? 'arrow-up-right' : 'arrow-down-right'} size={12} color={color} />
      )}
      <Text style={[styles.pillText, { color }]}>{text}</Text>
    </View>
  );
}

function CategoryRow({ row, tone }: { row: CategoryChange; tone: string }) {
  const { colors } = useThemeContext();
  const iconColor = row.color || colors.categoryFallbackIcon;

  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${row.name}: ${formatToCurrency(row.current)}, was ${formatToCurrency(row.previous)}`}>
      <View style={[styles.iconBadge, { backgroundColor: `${iconColor}2E` }]}>
        <MaterialIcons name={getCategoryIconName(row.icon)} size={18} color={iconColor} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.rowName, { color: colors.title }]} numberOfLines={1}>
          {row.name}
        </Text>
        <Text style={[styles.subtle, { color: colors.description }]} numberOfLines={1}>
          {formatToCurrency(row.current)} · was {formatToCurrency(row.previous)}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[styles.rowDelta, { color: tone }]} numberOfLines={1}>
          {row.delta > 0 ? '+' : '−'}
          {formatToCurrency(Math.abs(row.delta))}
        </Text>
        <Text style={[styles.subtle, { color: tone }]}>{formatPercent(row.percent)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  loader: {
    paddingVertical: 24,
  },
  headlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  headline: {
    fontSize: FontSize.md,
    fontFamily: 'Inter-600',
  },
  subtle: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
    marginTop: 2,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  list: {
    marginTop: 12,
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  iconBadge: {
    padding: 7,
    borderRadius: 8,
  },
  rowName: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
  },
  rowDelta: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
  },
  toggle: {
    paddingTop: 8,
    alignItems: 'center',
  },
  toggleText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
});
