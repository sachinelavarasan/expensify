import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';

import BudgetRing from '@/components/BudgetRing';
import { useThemeContext } from '@/contexts/ThemedContext';
import { formatToCurrency } from '@/utils/formatter';
import { FontSize } from '@/utils/Typography';
import { GoalProgress, getGoalProgress } from '@/utils/goalProgress';
import { IGoal } from '@/types';

type ThemeColors = ReturnType<typeof useThemeContext>['colors'];

/** One-line verdict + its colour, shared by the card and the detail screen. */
export function describeGoalStatus(progress: GoalProgress, colors: ThemeColors) {
  switch (progress.status) {
    case 'completed':
      return { text: 'Goal reached', color: colors.income };
    case 'overdue':
      return { text: 'Target date passed', color: colors.expense };
    case 'not_started':
      return { text: 'Add money to get started', color: colors.description };
    case 'on_track':
      return {
        text: `On track • done by ${format(progress.projectedDate!, 'MMM yyyy')}`,
        color: colors.income,
      };
    case 'behind':
      return {
        text: progress.projectedDate
          ? `Behind • at this pace ${format(progress.projectedDate, 'MMM yyyy')}`
          : 'Behind schedule',
        color: colors.favorite,
      };
    case 'no_deadline':
      return {
        text: progress.projectedDate
          ? `At this pace, done by ${format(progress.projectedDate, 'MMM yyyy')}`
          : 'Keep saving',
        color: colors.description,
      };
  }
}

export function goalRingColor(progress: GoalProgress, colors: ThemeColors) {
  if (progress.status === 'completed') return colors.income;
  if (progress.status === 'overdue') return colors.expense;
  if (progress.status === 'behind') return colors.favorite;
  return colors.primary;
}

interface Props {
  goal: IGoal;
  onPress: () => void;
}

export default function GoalCard({ goal, onPress }: Props) {
  const { colors } = useThemeContext();
  const progress = getGoalProgress({
    target: Number(goal.exp_gl_target_amount),
    saved: Number(goal.saved_amount),
    targetDate: goal.exp_gl_target_date,
    firstContributionDate: goal.first_contribution_date,
  });
  const status = describeGoalStatus(progress, colors);
  const ringColor = goalRingColor(progress, colors);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${goal.exp_gl_name}, ${Math.round(progress.percentage)} percent saved`}
      style={[styles.card, { backgroundColor: colors.inputColor, borderColor: colors.inputBorder }]}
      onPress={onPress}>
      <BudgetRing
        size={58}
        strokeWidth={6}
        percentage={progress.percentage}
        color={ringColor}
        trackColor={colors.barBackground}>
        <MaterialIcons
          name={
            (goal.exp_gl_icon as React.ComponentProps<typeof MaterialIcons>['name']) || 'savings'
          }
          size={22}
          color={ringColor}
        />
      </BudgetRing>

      <View style={{ flex: 1 }}>
        <View style={styles.titleRow}>
          <Text style={[styles.name, { color: colors.title }]} numberOfLines={1}>
            {goal.exp_gl_name}
          </Text>
          <Text style={[styles.percent, { color: ringColor }]}>
            {Math.round(progress.percentage)}%
          </Text>
        </View>
        <Text style={[styles.amounts, { color: colors.description }]}>
          <Text style={{ color: colors.title, fontFamily: 'Inter-600' }}>
            {formatToCurrency(progress.saved)}
          </Text>{' '}
          of {formatToCurrency(progress.target)}
          {!!goal.exp_gl_target_date &&
            ` • by ${format(parseISO(goal.exp_gl_target_date), 'do MMM yyyy')}`}
        </Text>
        <Text style={[styles.status, { color: status.color }]} numberOfLines={1}>
          {status.text}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    flex: 1,
    fontSize: FontSize.md,
    fontFamily: 'Inter-600',
  },
  percent: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
  amounts: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    marginTop: 3,
  },
  status: {
    fontSize: FontSize.xs,
    fontFamily: 'Inter-500',
    marginTop: 4,
  },
});
