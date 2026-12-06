import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useSpendTrend } from '@/hooks/useTransaction';
import { useThemeContext } from '@/contexts/ThemedContext';
import { formatToCurrency } from '@/utils/formatter';
import { FontSize } from '@/utils/Typography';

const CHART_HEIGHT = 96;
const LABEL_SPACE = 20; // label line + gap under each bar
const MAX_BAR_HEIGHT = CHART_HEIGHT - LABEL_SPACE;
const MIN_BAR_HEIGHT = 4; // so an empty month still shows as a stub

function AnimatedBar({ height, color }: { height: number; color: string }) {
  const animated = useSharedValue(0);

  useEffect(() => {
    animated.value = withTiming(height, { duration: 400 });
  }, [height, animated]);

  const style = useAnimatedStyle(() => ({ height: animated.value }));

  return <Animated.View style={[styles.bar, { backgroundColor: color }, style]} />;
}

interface Props {
  /** Which side of the monthly trend to plot. */
  type: 'income' | 'expense';
  /** 'yyyy-MM' of the period being viewed - that month's bar is drawn in primary. */
  highlightMonth?: string;
  months?: number;
}

/**
 * Simple month-by-month bar chart for one side (income or expense), meant to
 * sit inside the Stats totals card. Tapping a bar shows its total in the
 * caption row; tapping it again clears it.
 */
export default function SpendTrendChart({ type, highlightMonth, months = 6 }: Props) {
  const { colors } = useThemeContext();
  const { trend, loading } = useSpendTrend(months);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  const values = trend.map((point) => Number(point[type]) || 0);
  const max = Math.max(0, ...values);
  const isEmpty = trend.length > 0 && max === 0;
  const selected = trend.find((point) => point.month === selectedMonth);
  const noun = type === 'expense' ? 'spending' : 'income';

  return (
    <View
      style={styles.container}
      accessibilityLabel={`Monthly ${noun} for the last ${months} months`}>
      <Text
        style={[styles.caption, { color: selected ? colors.title : colors.description }]}
        numberOfLines={1}>
        {selected
          ? `${selected.label} · ${formatToCurrency(Number(selected[type]) || 0)}`
          : `Last ${months} months`}
      </Text>

      {loading ? (
        <View style={styles.placeholder}>
          <ActivityIndicator animating color={colors.primary} />
        </View>
      ) : isEmpty || trend.length === 0 ? (
        <View style={styles.placeholder}>
          <Text style={[styles.emptyText, { color: colors.description }]}>
            No {noun} yet to show a trend.
          </Text>
        </View>
      ) : (
        <View style={styles.bars}>
          {trend.map((point, index) => {
            const value = values[index];
            const isHighlighted = point.month === highlightMonth;
            const isSelected = point.month === selectedMonth;
            const height = Math.max(
              MIN_BAR_HEIGHT,
              max > 0 ? Math.round((value / max) * MAX_BAR_HEIGHT) : 0,
            );
            const color = isHighlighted
              ? colors.primary
              : isSelected
                ? `${colors.primary}80`
                : `${colors.primary}40`;

            return (
              <Pressable
                key={point.month}
                style={styles.column}
                onPress={() => setSelectedMonth(isSelected ? null : point.month)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${point.label}: ${formatToCurrency(value)}`}>
                <AnimatedBar height={height} color={color} />
                <Text
                  style={[
                    styles.barLabel,
                    {
                      color: isHighlighted ? colors.title : colors.description,
                      fontFamily: isHighlighted ? 'Inter-600' : 'Inter-500',
                    },
                  ]}
                  numberOfLines={1}>
                  {point.label.toUpperCase()}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 14,
  },
  caption: {
    fontSize: 11,
    fontFamily: 'Inter-500',
    marginBottom: 6,
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    height: CHART_HEIGHT,
  },
  column: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  bar: {
    width: '100%',
    borderRadius: 6,
  },
  barLabel: {
    fontSize: FontSize.xs,
    letterSpacing: 0.3,
  },
  placeholder: {
    height: CHART_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
    textAlign: 'center',
  },
});
