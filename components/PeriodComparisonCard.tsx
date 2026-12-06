import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { useThemeContext } from '@/contexts/ThemedContext';
import { usePeriodComparison } from '@/hooks/usePeriodComparison';
import { Itransaction } from '@/types';
import { getCategoryIconName } from '@/utils/categoryIcon';
import { formatToCurrency } from '@/utils/formatter';
import { CategoryChange, RangeType } from '@/utils/periodComparison';
import { FontSize } from '@/utils/Typography';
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

interface Props {
  transactions: Itransaction[];
  viewedDate: Date;
  rangeType: RangeType;
  /** 1 = expense, 2 = income. Driven by the Stats header switch. */
  type: 1 | 2;
}

/**
 * Per-category change against the previous period (biggest mover first), with
 * its own section label. The overall total/percentage lives in the Stats
 * totals card; this renders nothing when no category has data in either period.
 */
export default function PeriodComparisonCard({ transactions, viewedDate, rangeType, type }: Props) {
  const { colors } = useThemeContext();
  const [expanded, setExpanded] = useState(false);
  const { comparison, loading } = usePeriodComparison(transactions, viewedDate, rangeType, type);

  const isExpense = type === 1;
  // More spending is bad, more income is good - colour by meaning, not sign.
  const toneFor = (delta: number) =>
    delta === 0 ? colors.description : delta > 0 === isExpense ? colors.expense : colors.income;

  if (!loading && comparison.categories.length === 0) return null;

  const rows = expanded ? comparison.categories : comparison.categories.slice(0, COLLAPSED_ROWS);
  const hiddenCount = comparison.categories.length - COLLAPSED_ROWS;

  return (
    <View>
      <Text style={[styles.sectionLabel, { color: colors.description }]}>
        Change vs {PREVIOUS_LABEL[rangeType]}
      </Text>
      <View style={[styles.card, cardSurface(colors)]}>
        {loading ? (
          <ActivityIndicator style={styles.loader} color={colors.primary} />
        ) : (
          <>
            {rows.map((row, index) => (
              <CategoryRow
                key={row.key}
                row={row}
                tone={toneFor(row.delta)}
                divider={index < rows.length - 1 || hiddenCount > 0}
              />
            ))}

            {hiddenCount > 0 && (
              <TouchableOpacity
                onPress={() => setExpanded((v) => !v)}
                style={styles.toggle}
                accessibilityRole="button"
                accessibilityState={{ expanded }}>
                <Text style={[styles.toggleText, { color: colors.primary }]}>
                  {expanded ? 'Show less' : `Show all ${comparison.categories.length} categories`}
                </Text>
              </TouchableOpacity>
            )}
          </>
        )}
      </View>
    </View>
  );
}

function CategoryRow({
  row,
  tone,
  divider,
}: {
  row: CategoryChange;
  tone: string;
  divider: boolean;
}) {
  const { colors } = useThemeContext();
  const iconColor = row.color || colors.categoryFallbackIcon;

  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${row.name}: ${formatToCurrency(row.current)}, was ${formatToCurrency(row.previous)}`}>
      <View style={[styles.iconBadge, { backgroundColor: `${iconColor}2E` }]}>
        <MaterialIcons name={getCategoryIconName(row.icon)} size={16} color={iconColor} />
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
      {divider && <View style={[styles.divider, { backgroundColor: colors.borderColor }]} />}
    </View>
  );
}

const ROW_PADDING_H = 16;
const BADGE_SIZE = 30;
const ROW_GAP = 10;

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 11,
    fontFamily: 'Inter-600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginTop: 20,
    marginBottom: 8,
  },
  card: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  loader: {
    paddingVertical: 24,
  },
  subtle: {
    fontSize: 11,
    fontFamily: 'Inter-400',
    marginTop: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ROW_GAP,
    paddingVertical: 12,
    paddingHorizontal: ROW_PADDING_H,
  },
  iconBadge: {
    width: BADGE_SIZE,
    height: BADGE_SIZE,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowName: {
    fontSize: 13,
    fontFamily: 'Inter-500',
  },
  rowDelta: {
    fontSize: 13,
    fontFamily: 'Inter-600',
  },
  divider: {
    position: 'absolute',
    left: ROW_PADDING_H + BADGE_SIZE + ROW_GAP,
    right: ROW_PADDING_H,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
  toggle: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
});
