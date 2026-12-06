import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  LayoutChangeEvent,
} from 'react-native';
import React, { useEffect, useRef, useState } from 'react';
import { getDaysInMonth, isSameMonth } from 'date-fns';
import { ThemedView } from '@/components/ThemedView';
import useBudgetsForMonth from '@/hooks/useBudget';
import BudgetSummaryCard from '@/components/BudgetSummaryCard';
import BudgetCategoryFilters, { BudgetCategoryFilter } from '@/components/BudgetCategoryFilters';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useThemeContext } from '@/contexts/ThemedContext';
import { Feather, Ionicons, MaterialIcons } from '@expo/vector-icons';
import { formatToCurrency } from '@/utils/formatter';
import BudgetFormSheet, {
  BudgetFormValues,
  BudgetFormSheetRef,
} from '@/components/BudgetFormSheet';
import { showToast } from '@/components/ToastMessage';
import {
  useAddBudget,
  useCopyPreviousMonthBudgets,
  useDeleteBudget,
  useUpdateBudget,
} from '@/hooks/useBudgetOperation';
import { IBudget } from '@/types';
import { BudgetedCategoriesList } from '@/components/CollapsibleCategoryCard';
import OverlayLoader from '@/components/Overlay';
import LoadErrorState from '@/components/LoadErrorState';
import { getApiErrorMessage } from '@/lib/apiClient';
import { FontSize } from '@/utils/Typography';
import { cardSurface } from '@/utils/cardSurface';

function FadeInView({ children }: { children: React.ReactNode }) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(8);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 300 });
    translateY.value = withTiming(0, { duration: 300 });
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
}

function getMonthNote(monthDate: Date, today: Date): string | null {
  if (!isSameMonth(monthDate, today)) return null;
  const left = getDaysInMonth(today) - today.getDate();
  if (left === 0) return 'Last day';
  return `${left} day${left === 1 ? '' : 's'} left`;
}

const Budget = () => {
  const budgetSheetRef = useRef<BudgetFormSheetRef>(null);
  const listRef = useRef<FlatList<number>>(null);
  const unbudgetedY = useRef(0);
  const pendingScrollToUnbudgeted = useRef(false);
  const [today] = useState(() => new Date());
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<BudgetCategoryFilter>('all');
  const { colors } = useThemeContext();
  const {
    budgets,
    currentMonth,
    loading,
    isError,
    currentDate,
    goToPreviousMonth,
    goToNextMonth,
    refetch,
    refetchManual,
  } = useBudgetsForMonth();
  // Only when there's nothing cached to show - otherwise keep the stale list.
  const loadFailed = isError && budgets.length === 0;
  const { mutateAsync: addBudget, isPending: isLoading } = useAddBudget();
  const { mutateAsync: editBudget, isPending: isUpdating } = useUpdateBudget();
  const { mutateAsync: deleteBudget, isPending: isDeleting } = useDeleteBudget();
  const { mutateAsync: copyPreviousMonthBudgets, isPending: isCopying } =
    useCopyPreviousMonthBudgets();

  const openBudgetSheet = (data: IBudget) => {
    budgetSheetRef.current?.present(data);
  };

  const nonBudgetedCategories = budgets.filter((item) => !item.exp_bg_id);
  const budgetedCategories = budgets.filter((item) => item.exp_bg_id);
  const totalSpent = budgetedCategories.reduce((acc, item) => acc + item.totalAmount, 0);
  const totalBudget = budgetedCategories.reduce((acc, item) => acc + Number(item.budgetAmount), 0);
  const monthNote = getMonthNote(currentDate, today);

  const searchLower = search.trim().toLowerCase();
  const matchesSearch = (category: IBudget) =>
    !searchLower || category.category.toLowerCase().includes(searchLower);

  const filteredBudgeted = budgetedCategories.filter((item) => {
    if (categoryFilter === 'unbudgeted') return false;
    if (categoryFilter === 'over' && item.remainingBudget >= 0) return false;
    return matchesSearch(item);
  });
  const filteredNonBudgeted = nonBudgetedCategories.filter((item) => {
    if (categoryFilter === 'over') return false;
    return matchesSearch(item);
  });

  const scrollToUnbudgeted = () => {
    listRef.current?.scrollToOffset({ offset: Math.max(unbudgetedY.current - 8, 0), animated: true });
  };

  // "Set budget" has no category of its own - a budget is always set on a
  // category - so it takes the user to the categories that don't have one yet,
  // clearing any search/filter that is hiding them.
  const handleSetBudgetPress = () => {
    if (filteredNonBudgeted.length > 0) {
      scrollToUnbudgeted();
      return;
    }
    pendingScrollToUnbudgeted.current = true;
    setSearch('');
    setCategoryFilter('all');
  };

  const onUnbudgetedLayout = (e: LayoutChangeEvent) => {
    unbudgetedY.current = e.nativeEvent.layout.y;
    if (pendingScrollToUnbudgeted.current) {
      pendingScrollToUnbudgeted.current = false;
      scrollToUnbudgeted();
    }
  };

  const handlePress = (formData: BudgetFormValues, target: IBudget) => {
    // Only send exp_bg_rollover when it's on or being switched off, so a budget
    // saved without touching the toggle sends exactly what it always did (an
    // API that predates rollover rejects the unknown field on update).
    const { exp_bg_rollover, ...data } = formData;
    const rolloverField =
      exp_bg_rollover || target.rollover ? { exp_bg_rollover: !!exp_bg_rollover } : {};
    if (target.exp_bg_id) {
      const body = {
        ...data,
        ...rolloverField,
        exp_bg_id: target.exp_bg_id,
      };
      editBudget({ ...body })
        .then(() => {
          showToast({
            text1: 'Budget updated successfully',
            type: 'success',
            position: 'bottom',
          });
        })
        .catch((err) => {
          showToast({
            text1: getApiErrorMessage(err, 'Server Error'),
            type: 'error',
            position: 'bottom',
          });
        })
        .finally(() => {
          budgetSheetRef.current?.dismiss();
          refetch();
        });
    } else {
      const body = {
        ...data,
        ...rolloverField,
        exp_bg_category_id: target.categoryId,
      };
      addBudget({ ...body, exp_bg_date: currentDate.toISOString() })
        .then(() => {
          showToast({
            text1: 'New Budget added successfully',
            type: 'success',
            position: 'bottom',
          });
        })
        .catch((err) => {
          showToast({
            text1: getApiErrorMessage(err, 'Server Error'),
            type: 'error',
            position: 'bottom',
          });
        })
        .finally(() => {
          budgetSheetRef.current?.dismiss();
          refetch();
        });
    }
  };

  const handleCopyPreviousMonth = () => {
    copyPreviousMonthBudgets({ exp_bg_date: currentDate.toISOString() })
      .then(({ copied }) => {
        showToast({
          text1: copied > 0 ? `Copied ${copied} budget${copied === 1 ? '' : 's'}` : 'No budget found for last month',
          type: copied > 0 ? 'success' : 'info',
          position: 'bottom',
        });
        if (copied > 0) {
          refetch();
        }
      })
      .catch((err) => {
        showToast({
          text1: getApiErrorMessage(err, 'Server Error'),
          type: 'error',
          position: 'bottom',
        });
      });
  };

  const handleDelete = (target: IBudget) => {
    if (!target.exp_bg_id) {
      return;
    }
    deleteBudget(target.exp_bg_id)
      .then(() => {
        showToast({
          text1: 'Budget deleted successfully',
          type: 'success',
          position: 'bottom',
        });
      })
      .catch((err) => {
        showToast({
          text1: getApiErrorMessage(err, 'Server Error'),
          type: 'error',
          position: 'bottom',
        });
      })
      .finally(() => {
        budgetSheetRef.current?.dismiss();
        refetch();
      });
  };

  return (
    <ThemedView style={{ flex: 1, paddingHorizontal: 20 }}>
      {loading && <OverlayLoader />}
        <FlatList
          ref={listRef}
          data={[1]}
          bounces={false}
          keyExtractor={() => 'page-wrapper'}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 50 }}
          renderItem={() => null}
          ListHeaderComponent={
            <>
              <View style={styles.header}>
                <View style={styles.headerText}>
                  <Text style={[styles.title, { color: colors.title }]}>Budget</Text>
                  <View style={styles.monthRow}>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Previous month"
                      onPress={goToPreviousMonth}
                      hitSlop={{ top: 13, bottom: 13, left: 13, right: 6 }}>
                      <Feather name="chevron-left" size={18} color={colors.description} />
                    </TouchableOpacity>
                    <Text
                      style={[styles.subtitle, { color: colors.description }]}
                      numberOfLines={1}>
                      {currentMonth}
                      {monthNote ? ` · ${monthNote}` : ''}
                    </Text>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Next month"
                      onPress={goToNextMonth}
                      hitSlop={{ top: 13, bottom: 13, left: 6, right: 13 }}>
                      <Feather name="chevron-right" size={18} color={colors.description} />
                    </TouchableOpacity>
                  </View>
                </View>
                {nonBudgetedCategories.length > 0 && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Set budget"
                    accessibilityHint="Shows the categories without a budget"
                    onPress={handleSetBudgetPress}
                    style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
                    <Feather name="plus" size={16} color={colors.onPrimary} />
                    <Text style={[styles.primaryButtonText, { color: colors.onPrimary }]}>
                      Set budget
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {budgetedCategories.length > 0 && (
                <View style={{ marginTop: 8 }}>
                  <BudgetSummaryCard totalSpent={totalSpent} totalBudget={totalBudget} />
                </View>
              )}

              <BudgetCategoryFilters
                search={search}
                onSearchChange={setSearch}
                filter={categoryFilter}
                onFilterChange={setCategoryFilter}
              />

              {loadFailed ? (
                <View style={{ paddingVertical: 40 }}>
                  <LoadErrorState what="your budgets" onRetry={refetchManual} />
                </View>
              ) : budgetedCategories.length > 0 ? (
                <View style={{ paddingBottom: 10 }}>
                  <View style={styles.sectionRow}>
                    <Text style={[styles.sectionLabel, { color: colors.description }]}>
                      Categories
                    </Text>
                    <Text style={[styles.sectionMeta, { color: colors.description }]}>
                      {budgetedCategories.length} budgeted
                    </Text>
                  </View>
                  {filteredBudgeted.length > 0 ? (
                    <BudgetedCategoriesList
                      budgetedCategories={filteredBudgeted}
                      colors={colors}
                      formatToCurrency={formatToCurrency}
                      openModal={openBudgetSheet}
                      currentMonth={currentMonth}
                    />
                  ) : (
                    <Text style={[styles.subText, { color: colors.description, paddingVertical: 10 }]}>
                      No categories match your search.
                    </Text>
                  )}
                </View>
              ) : (
                // Compact empty state: a small card, not a full-page illustration,
                // so the "Not budgeted" list below stays in view.
                <View style={[styles.emptyCard, cardSurface(colors)]}>
                  <View style={styles.emptyRow}>
                    <View style={[styles.emptyIcon, { backgroundColor: `${colors.primary}1A` }]}>
                      <Ionicons name="pie-chart-outline" size={20} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.emptyTitle, { color: colors.title }]}>
                        No budgets this month
                      </Text>
                      <Text style={[styles.emptyText, { color: colors.description }]}>
                        {filteredNonBudgeted.length > 0
                          ? 'Copy last month’s limits, or set one below.'
                          : 'Set a monthly limit on a category to track it here.'}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={[styles.emptyButton, { backgroundColor: colors.primary }]}
                    onPress={handleCopyPreviousMonth}
                    disabled={isCopying}
                    accessibilityRole="button">
                    {isCopying ? (
                      <ActivityIndicator animating color={colors.onPrimary} />
                    ) : (
                      <>
                        <Ionicons name="copy-outline" size={16} color={colors.onPrimary} />
                        <Text style={[styles.emptyButtonText, { color: colors.onPrimary }]}>
                          Copy from last month
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {!loadFailed && filteredNonBudgeted.length > 0 && (
                <View onLayout={onUnbudgetedLayout}>
                  <View style={styles.sectionRow}>
                    <Text style={[styles.sectionLabel, { color: colors.description }]}>
                      Not budgeted
                    </Text>
                    <Text style={[styles.sectionMeta, { color: colors.description }]}>
                      {filteredNonBudgeted.length}
                    </Text>
                  </View>

                  <View style={[styles.listCard, cardSurface(colors)]}>
                    {filteredNonBudgeted.map((category, index) => {
                      const iconColor = category.iconBg || colors.categoryFallbackIcon;
                      return (
                        <FadeInView key={category.categoryId}>
                          <View style={styles.unbudgetedRow}>
                            <View
                              style={[styles.unbudgetedIcon, { backgroundColor: `${iconColor}2E` }]}>
                              <MaterialIcons
                                name={
                                  category.icon as React.ComponentProps<
                                    typeof MaterialIcons
                                  >['name']
                                }
                                size={18}
                                color={iconColor}
                              />
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text
                                style={[styles.cardTitle, { color: colors.title }]}
                                numberOfLines={1}>
                                {category.category}
                              </Text>
                              <Text style={[styles.rowNote, { color: colors.description }]}>
                                Spent {formatToCurrency(category.totalAmount)}
                              </Text>
                            </View>
                            <TouchableOpacity
                              accessibilityRole="button"
                              accessibilityLabel={`Set limit for ${category.category}`}
                              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                              style={[
                                styles.setLimitButton,
                                { backgroundColor: `${colors.primary}1A` },
                              ]}
                              onPress={() => openBudgetSheet(category)}>
                              <Text style={[styles.setLimitText, { color: colors.primary }]}>
                                Set limit
                              </Text>
                            </TouchableOpacity>
                          </View>
                          {index < filteredNonBudgeted.length - 1 && (
                            <View
                              style={[styles.divider, { backgroundColor: colors.borderColor }]}
                            />
                          )}
                        </FadeInView>
                      );
                    })}
                  </View>
                </View>
              )}
            </>
          }
        />
        <BudgetFormSheet
          ref={budgetSheetRef}
          onSubmit={handlePress}
          onDelete={handleDelete}
          submitting={isLoading || isUpdating}
          deleting={isDeleting}
        />
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 20,
    paddingBottom: 8,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 22,
    fontFamily: 'Inter-600',
    letterSpacing: -0.3,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  subtitle: {
    flexShrink: 1,
    fontSize: 13,
    fontFamily: 'Inter-500',
  },
  primaryButton: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  primaryButtonText: {
    fontSize: 13,
    fontFamily: 'Inter-600',
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: 'Inter-600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  sectionMeta: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  listCard: {
    borderRadius: 24,
  },
  cardTitle: {
    fontSize: 13,
    fontFamily: 'Inter-600',
  },
  rowNote: {
    fontSize: 11,
    fontFamily: 'Inter-500',
    marginTop: 3,
  },
  subText: {
    fontSize: FontSize.sm,
    marginTop: 2,
    fontFamily: 'Inter-500',
  },
  unbudgetedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  unbudgetedIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 62,
    marginRight: 16,
  },
  setLimitButton: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  setLimitText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
  emptyCard: {
    borderRadius: 24,
    padding: 16,
    gap: 14,
    marginTop: 4,
  },
  emptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
  },
  emptyText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
    marginTop: 2,
  },
  emptyButton: {
    height: 44,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyButtonText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
});

export default Budget;
