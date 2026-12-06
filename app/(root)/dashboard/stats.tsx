import { ThemedView } from '@/components/ThemedView';
import { View, Text, FlatList, RefreshControl, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import useMonthlyTransactions from '@/hooks/useTransactionsList';
import MonthSwitcher from '@/components/MonthSwitch';
import OverlayLoader from '@/components/Overlay';
import IncomeExpenseTabs, { IncomeExpenseMode, IncomeExpenseSwitch } from '@/components/StatTab';
import Emptystate from '@/components/Emptystate';
import LoadErrorState from '@/components/LoadErrorState';
import { useCallback, useEffect, useState } from 'react';
import { useThemeContext } from '@/contexts/ThemedContext';
import GroupingModal from '@/components/GroupingModal';
import SpendTrendChart from '@/components/SpendTrendChart';
import StatsSummaryCard from '@/components/StatsSummaryCard';
import PeriodComparisonCard from '@/components/PeriodComparisonCard';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

export default function Stat() {
  const { colors } = useThemeContext();
  const queryClient = useQueryClient();
  const {
    transactions,
    formattedTitle,
    loading,
    isError,
    goToNext,
    goToPrevious,
    refetch,
    refetchManual,
    dateRangeType,
    updateDateRangeType,
    currentDate,
  } = useMonthlyTransactions();

  const [refreshing, setRefreshing] = useState(false);
  const [mode, setMode] = useState<IncomeExpenseMode>('expense');

  const incomeTransactions = transactions.filter((tx) => tx.exp_tt_id === 2);

  const expenseTransactions = transactions.filter((tx) => tx.exp_tt_id === 1);

  const totalIncome = incomeTransactions.reduce((sum, tx) => sum + Number(tx.exp_ts_amount), 0);

  const totalExpense = expenseTransactions.reduce((sum, tx) => sum + Number(tx.exp_ts_amount), 0);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => {
      refetch();
      queryClient.invalidateQueries({ queryKey: ['spend-trend'] });
      setRefreshing(false);
    }, 2000);
  }, [refetch, queryClient]);

  useFocusEffect(
    useCallback(() => {
      refetch();
      queryClient.invalidateQueries({ queryKey: ['spend-trend'] });
    }, [refetch, queryClient]),
  );

  const chartOpacity = useSharedValue(0);

  useEffect(() => {
    if (!loading) {
      chartOpacity.value = withTiming(1, { duration: 300 });
    }
  }, [loading, chartOpacity]);

  const chartAnimatedStyle = useAnimatedStyle(() => ({
    opacity: chartOpacity.value,
  }));

  const transactionCount = transactions.length;

  return (
    <ThemedView style={{ flex: 1, paddingHorizontal: 20 }}>
      {loading && <OverlayLoader />}

      <FlatList
        data={[1]}
        bounces
        alwaysBounceVertical
        keyExtractor={() => 'page-wrapper'}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 50 }}
        renderItem={() => null}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Text style={[styles.title, { color: colors.title }]} accessibilityRole="header">
                Stats
              </Text>
              <IncomeExpenseSwitch value={mode} onChange={setMode} />
            </View>

            <View style={styles.periodRow}>
              <View style={styles.periodSwitch}>
                <MonthSwitcher
                  nextMonth={goToNext}
                  prevMonth={goToPrevious}
                  currentMonth={formattedTitle}
                  contentColor={colors.description}
                  iconSize={22}
                  monthFontSize={13}
                  rowSpacing={0}
                />
              </View>
              <View style={{ flexShrink: 0 }}>
                <GroupingModal
                  grouping={dateRangeType}
                  update={updateDateRangeType}
                  triggerWidth={70}
                />
              </View>
            </View>

            <Animated.View style={chartAnimatedStyle}>
              <StatsSummaryCard
                mode={mode}
                income={totalIncome}
                expense={totalExpense}
                transactions={transactions}
                viewedDate={currentDate}
                rangeType={dateRangeType}>
                <SpendTrendChart type={mode} highlightMonth={format(currentDate, 'yyyy-MM')} />
              </StatsSummaryCard>
            </Animated.View>

            {transactionCount > 0 ? (
              <View>
                <View style={styles.sectionRow}>
                  <Text style={[styles.sectionLabel, { color: colors.description }]}>
                    By Category
                  </Text>
                  <Text style={[styles.sectionMeta, { color: colors.lighterTitle }]}>
                    {transactionCount} {transactionCount === 1 ? 'transaction' : 'transactions'}
                  </Text>
                </View>
                <IncomeExpenseTabs transactions={transactions} type={mode} />
              </View>
            ) : (
              !loading &&
              (isError ? (
                <LoadErrorState what="your stats" onRetry={refetchManual} />
              ) : (
                <Emptystate
                  title="No transactions yet"
                  description="Add income or expenses for this period to see your stats here."
                />
              ))
            )}

            {/* Hidden on a failed load: it would compare against zero. */}
            {!loading && !(isError && transactions.length === 0) && (
              <PeriodComparisonCard
                key={mode}
                transactions={transactions}
                viewedDate={currentDate}
                rangeType={dateRangeType}
                type={mode === 'expense' ? 1 : 2}
              />
            )}
          </>
        }
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 20,
  },
  title: {
    fontSize: 22,
    fontFamily: 'Inter-600',
    letterSpacing: -0.3,
  },
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 2,
    marginBottom: 12,
  },
  periodSwitch: {
    flex: 1,
    minWidth: 0,
    marginLeft: -8, // line the arrow glyph up with the title's left edge
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: 'Inter-600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  sectionMeta: {
    fontSize: 11,
    fontFamily: 'Inter-500',
  },
});
