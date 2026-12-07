import {
  View,
  Text,
  SectionList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import React, { memo, useCallback, useMemo, useRef, useState } from 'react';
import { addMonths, format, getDaysInMonth, isSameMonth } from 'date-fns';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedView } from '@/components/ThemedView';
import useBudgetsForMonth, { usePreviousMonthBudgetCount } from '@/hooks/useBudget';
import BudgetSummaryCard from '@/components/BudgetSummaryCard';
import BudgetCategoryFilters, {
  BudgetCategoryFilter,
  BudgetCategorySort,
} from '@/components/BudgetCategoryFilters';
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
import { BudgetCategoryRow } from '@/components/CollapsibleCategoryCard';
import OverlayLoader from '@/components/Overlay';
import LoadErrorState from '@/components/LoadErrorState';
import { getApiErrorMessage } from '@/lib/apiClient';
import { FontSize } from '@/utils/Typography';
import { cardSurface } from '@/utils/cardSurface';
import { useConfirm } from '@/hooks/useConfirm';

type SectionKey = 'budgeted' | 'unbudgeted';
type BudgetSection = { key: SectionKey; title: string; data: IBudget[] };

// Days left in the month counting today; null for any other month.
function getDaysLeft(monthDate: Date, today: Date): number | null {
  if (!isSameMonth(monthDate, today)) return null;
  return getDaysInMonth(today) - today.getDate() + 1;
}

const usage = (item: IBudget) => {
  const limit = Number(item.budgetAmount);
  return limit > 0 ? item.totalAmount / limit : 0;
};
const byName = (a: IBudget, b: IBudget) => a.category.localeCompare(b.category);

function sortBudgeted(list: IBudget[], sort: BudgetCategorySort) {
  const sorted = list.slice();
  if (sort === 'name') return sorted.sort(byName);
  if (sort === 'spent') return sorted.sort((a, b) => b.totalAmount - a.totalAmount || byName(a, b));
  return sorted.sort((a, b) => usage(b) - usage(a) || byName(a, b));
}

// Without a limit there's no "% used": categories you've spent in come first.
function sortUnbudgeted(list: IBudget[], sort: BudgetCategorySort) {
  const sorted = list.slice();
  if (sort === 'name') return sorted.sort(byName);
  return sorted.sort((a, b) => b.totalAmount - a.totalAmount || byName(a, b));
}

const UnbudgetedRow = memo(function UnbudgetedRow({
  category,
  onSetLimit,
}: {
  category: IBudget;
  onSetLimit: (item: IBudget) => void;
}) {
  const { colors, categoryColor } = useThemeContext();
  const iconColor = categoryColor(category.iconBg);
  const hasSpend = category.totalAmount > 0;

  return (
    <View style={styles.unbudgetedRow}>
      <View style={[styles.unbudgetedIcon, { backgroundColor: `${iconColor}2E` }]}>
        <MaterialIcons
          name={category.icon as React.ComponentProps<typeof MaterialIcons>['name']}
          size={18}
          color={iconColor}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.cardTitle, { color: colors.title }]} numberOfLines={1}>
          {category.category}
        </Text>
        <Text
          style={[styles.rowNote, { color: hasSpend ? colors.description : colors.lighterTitle }]}
          numberOfLines={1}>
          {hasSpend ? (
            <>
              <Text style={{ color: colors.title, fontFamily: 'Inter-600' }}>
                {formatToCurrency(category.totalAmount)}
              </Text>{' '}
              spent · no limit
            </>
          ) : (
            'No spending yet'
          )}
        </Text>
      </View>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Set limit for ${category.category}`}
        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
        style={[styles.setLimitButton, { backgroundColor: `${colors.primary}1A` }]}
        onPress={() => onSetLimit(category)}>
        <Feather name="plus" size={12} color={colors.primary} />
        <Text style={[styles.setLimitText, { color: colors.primary }]}>Set limit</Text>
      </TouchableOpacity>
    </View>
  );
});

const Budget = () => {
  const budgetSheetRef = useRef<BudgetFormSheetRef>(null);
  const listRef = useRef<SectionList<IBudget, BudgetSection>>(null);
  const insets = useSafeAreaInsets();
  const [today] = useState(() => new Date());
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<BudgetCategoryFilter>('all');
  const [sort, setSort] = useState<BudgetCategorySort>('usage');
  const { colors } = useThemeContext();
  const { confirm, confirmModal } = useConfirm();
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

  // Stable so the memoized rows don't re-render on every keystroke.
  const openBudgetSheet = useCallback((data: IBudget) => {
    budgetSheetRef.current?.present(data);
  }, []);

  const nonBudgetedCategories = useMemo(() => budgets.filter((item) => !item.exp_bg_id), [budgets]);
  const budgetedCategories = useMemo(() => budgets.filter((item) => item.exp_bg_id), [budgets]);
  const totalSpent = budgetedCategories.reduce((acc, item) => acc + item.totalAmount, 0);
  const totalBudget = budgetedCategories.reduce((acc, item) => acc + Number(item.budgetAmount), 0);
  const overBudget = budgetedCategories.filter((item) => item.remainingBudget < 0);
  const daysLeft = getDaysLeft(currentDate, today);
  const monthNote =
    daysLeft == null ? null : daysLeft === 1 ? 'Last day' : `${daysLeft - 1} days left`;

  const noBudgets = !loading && !loadFailed && budgetedCategories.length === 0;
  const { previousCount, checking: checkingPrevious } = usePreviousMonthBudgetCount(
    currentDate,
    noBudgets,
  );
  const previousMonthName = format(addMonths(currentDate, -1), 'MMMM');

  const searchLower = search.trim().toLowerCase();
  const sections = useMemo<BudgetSection[]>(() => {
    const matches = (item: IBudget) =>
      !searchLower || item.category.toLowerCase().includes(searchLower);
    const budgeted = budgetedCategories.filter((item) => {
      if (categoryFilter === 'unbudgeted') return false;
      if (categoryFilter === 'over' && item.remainingBudget >= 0) return false;
      return matches(item);
    });
    const unbudgeted = nonBudgetedCategories.filter(
      (item) => categoryFilter !== 'over' && matches(item),
    );
    const result: BudgetSection[] = [];
    if (budgeted.length) {
      result.push({ key: 'budgeted', title: 'Budgeted', data: sortBudgeted(budgeted, sort) });
    }
    if (unbudgeted.length) {
      result.push({
        key: 'unbudgeted',
        title: 'Not budgeted',
        data: sortUnbudgeted(unbudgeted, sort),
      });
    }
    return result;
  }, [budgetedCategories, nonBudgetedCategories, categoryFilter, searchLower, sort]);

  const filterCounts = useMemo(() => {
    const matches = (item: IBudget) =>
      !searchLower || item.category.toLowerCase().includes(searchLower);
    return {
      all: budgets.filter(matches).length,
      over: budgetedCategories.filter((item) => item.remainingBudget < 0 && matches(item)).length,
      unbudgeted: nonBudgetedCategories.filter(matches).length,
    };
  }, [budgets, budgetedCategories, nonBudgetedCategories, searchLower]);

  // "Set budget" has no category of its own - a budget is always set on a
  // category - so it shows the categories that don't have one yet.
  const handleSetBudgetPress = () => {
    setSearch('');
    setCategoryFilter('unbudgeted');
    listRef.current?.getScrollResponder()?.scrollTo({ y: 0, animated: true });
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
          text1:
            copied > 0
              ? `Copied ${copied} budget${copied === 1 ? '' : 's'}`
              : 'No budget found for last month',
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

  const handleDelete = async (target: IBudget) => {
    if (!target.exp_bg_id) {
      return;
    }
    const confirmed = await confirm({
      title: `Delete ${target.category} budget?`,
      message: `The limit for ${currentMonth} will be removed. Your transactions stay as they are.`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      destructive: true,
    });
    if (!confirmed) return;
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

  const renderItem = useCallback(
    ({ item, index, section }: { item: IBudget; index: number; section: BudgetSection }) => {
      const isFirst = index === 0;
      const isLast = index === section.data.length - 1;
      return (
        <View
          style={[
            styles.groupItem,
            {
              backgroundColor: colors.cardBg,
              borderColor: colors.borderColor,
              borderLeftWidth: colors.cardBorderWidth,
              borderRightWidth: colors.cardBorderWidth,
            },
            isFirst && [styles.groupFirst, { borderTopWidth: colors.cardBorderWidth }],
            isLast && [styles.groupLast, { borderBottomWidth: colors.cardBorderWidth }],
          ]}>
          {section.key === 'budgeted' ? (
            <BudgetCategoryRow
              category={item}
              openModal={openBudgetSheet}
              currentMonth={currentMonth}
              showDivider={!isLast}
            />
          ) : (
            <>
              <UnbudgetedRow category={item} onSetLimit={openBudgetSheet} />
              {!isLast && (
                <View style={[styles.divider, { backgroundColor: colors.borderColor }]} />
              )}
            </>
          )}
        </View>
      );
    },
    [colors, currentMonth, openBudgetSheet],
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: BudgetSection }) => (
      <View style={styles.sectionRow}>
        <Text style={[styles.sectionLabel, { color: colors.description }]}>{section.title}</Text>
        <Text style={[styles.sectionMeta, { color: colors.description }]}>
          {section.data.length}
        </Text>
      </View>
    ),
    [colors],
  );

  const header = (
    <>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.title }]}>Budget</Text>
        {nonBudgetedCategories.length > 0 && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Set budget"
            accessibilityHint="Shows the categories without a budget"
            onPress={handleSetBudgetPress}
            style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
            <Feather name="plus" size={15} color={colors.onPrimary} />
            <Text style={[styles.primaryButtonText, { color: colors.onPrimary }]}>Set budget</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.monthRow}>
        <View style={styles.monthNav}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            onPress={goToPreviousMonth}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 6 }}>
            <Feather name="chevron-left" size={18} color={colors.description} />
          </TouchableOpacity>
          <Text style={[styles.monthText, { color: colors.title }]}>{currentMonth}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Next month"
            onPress={goToNextMonth}
            hitSlop={{ top: 12, bottom: 12, left: 6, right: 12 }}>
            <Feather name="chevron-right" size={18} color={colors.description} />
          </TouchableOpacity>
        </View>
        {!!monthNote && (
          <View style={[styles.daysPill, { backgroundColor: colors.barBackground }]}>
            <Feather name="clock" size={11} color={colors.description} />
            <Text style={[styles.daysText, { color: colors.description }]}>{monthNote}</Text>
          </View>
        )}
      </View>

      {budgetedCategories.length > 0 && (
        <View style={{ marginTop: 12 }}>
          <BudgetSummaryCard
            totalSpent={totalSpent}
            totalBudget={totalBudget}
            overCount={overBudget.length}
            daysLeft={daysLeft}
          />
        </View>
      )}

      {noBudgets && previousCount > 0 && (
        <View style={[styles.banner, cardSurface(colors)]}>
          <View style={styles.bannerRow}>
            <View style={[styles.bannerIcon, { backgroundColor: `${colors.primary}1A` }]}>
              <Ionicons name="copy-outline" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.bannerTitle, { color: colors.title }]}>
                Reuse {previousMonthName}’s budgets
              </Text>
              <Text style={[styles.bannerText, { color: colors.description }]}>
                {previousCount} limit{previousCount === 1 ? '' : 's'} from last month can be copied
                to {currentMonth}.
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={[styles.bannerButton, { backgroundColor: colors.primary }]}
            onPress={handleCopyPreviousMonth}
            disabled={isCopying}
            accessibilityRole="button"
            accessibilityLabel={`Copy ${previousCount} budgets from ${previousMonthName}`}>
            {isCopying ? (
              <ActivityIndicator animating color={colors.onPrimary} />
            ) : (
              <Text style={[styles.bannerButtonText, { color: colors.onPrimary }]}>
                Copy {previousCount} budget{previousCount === 1 ? '' : 's'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {noBudgets && previousCount === 0 && !checkingPrevious && (
        <View style={[styles.banner, styles.bannerRow, cardSurface(colors)]}>
          <View style={[styles.bannerIcon, { backgroundColor: `${colors.primary}1A` }]}>
            <Ionicons name="pie-chart-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.bannerTitle, { color: colors.title }]}>
              No budgets for {currentMonth}
            </Text>
            <Text style={[styles.bannerText, { color: colors.description }]}>
              Set a monthly limit on any category below to start tracking it.
            </Text>
          </View>
        </View>
      )}

      {!loadFailed && budgets.length > 0 && (
        <BudgetCategoryFilters
          search={search}
          onSearchChange={setSearch}
          filter={categoryFilter}
          onFilterChange={setCategoryFilter}
          counts={filterCounts}
          sort={sort}
          onSortChange={setSort}
        />
      )}
    </>
  );

  return (
    <ThemedView style={{ flex: 1 }}>
      {loading && <OverlayLoader />}
      <SectionList<IBudget, BudgetSection>
        ref={listRef}
        sections={loadFailed ? [] : sections}
        keyExtractor={(item) => item.categoryId}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]}
        ListHeaderComponent={header}
        ListEmptyComponent={
          loadFailed ? (
            <View style={{ paddingVertical: 40 }}>
              <LoadErrorState what="your budgets" onRetry={refetchManual} />
            </View>
          ) : !loading && budgets.length > 0 ? (
            <Text style={[styles.emptyText, { color: colors.description }]}>
              {categoryFilter === 'over'
                ? 'Nothing over budget. Nice.'
                : 'No categories match your search.'}
            </Text>
          ) : null
        }
        initialNumToRender={14}
        maxToRenderPerBatch={14}
        windowSize={9}
      />
      <BudgetFormSheet
        ref={budgetSheetRef}
        onSubmit={handlePress}
        onDelete={handleDelete}
        submitting={isLoading || isUpdating}
        deleting={isDeleting}
      />
      {confirmModal}
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 16,
  },
  title: {
    fontSize: 22,
    fontFamily: 'Inter-700',
    letterSpacing: -0.3,
  },
  primaryButton: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  primaryButtonText: {
    fontSize: 13,
    fontFamily: 'Inter-600',
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 6,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: -2,
  },
  monthText: {
    fontSize: 14,
    fontFamily: 'Inter-600',
  },
  daysPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  daysText: {
    fontSize: 11,
    fontFamily: 'Inter-500',
  },
  banner: {
    borderRadius: 20,
    padding: 14,
    gap: 12,
    marginTop: 12,
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bannerIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
  },
  bannerText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
    marginTop: 2,
  },
  bannerButton: {
    height: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerButtonText: {
    fontSize: 13,
    fontFamily: 'Inter-600',
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 8,
    paddingHorizontal: 4,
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
  groupItem: {
    overflow: 'hidden',
  },
  groupFirst: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  groupLast: {
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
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
  emptyText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    textAlign: 'center',
    paddingVertical: 24,
  },
  unbudgetedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  setLimitText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
});

export default Budget;
