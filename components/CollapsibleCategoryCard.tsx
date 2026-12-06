import React, { useCallback, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, LayoutChangeEvent } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Feather, Ionicons, MaterialIcons } from '@expo/vector-icons';
import {
  BottomSheetBackdrop,
  BottomSheetSectionList,
  BottomSheetModal,
} from '@gorhom/bottom-sheet';
import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IBudget, Itransaction } from '@/types';
import { ThemeColors } from '@/utils/Colors';
import { useThemeContext } from '@/contexts/ThemedContext';
import { format } from 'date-fns';
import TransactionCard from './TransactionCard';
import CategoryTrendSparkline from './CategoryTrendSparkline';
import Emptystate from './Emptystate';
import { FontSize } from '@/utils/Typography';
import { BUDGET_ALERT_THRESHOLD } from '@/utils/budgetAlerts';
import { cardSurface } from '@/utils/cardSurface';
import useDismissOnBlur from '@/hooks/useDismissOnBlur';

// Row geometry: the hairline divider and the progress bar both start under
// the text column, i.e. past the icon tile (36) and its gap (10).
const ROW_PADDING_H = 16;
const ICON_SIZE = 36;
const ICON_GAP = 10;
const TEXT_INSET = ICON_SIZE + ICON_GAP;

export function BudgetedCategoriesList({
  budgetedCategories,
  colors,
  formatToCurrency,
  openModal,
  currentMonth,
}: {
  budgetedCategories: IBudget[];
  colors: ThemeColors;
  formatToCurrency: (amount: number | string | bigint) => string;
  openModal: (item: IBudget) => void;
  currentMonth: string;
}) {
  return (
    <View style={[styles.listCard, cardSurface(colors)]}>
      {budgetedCategories.map((category, index) => (
        <CollapsibleCategoryCard
          key={category.categoryId}
          category={category}
          colors={colors}
          formatToCurrency={formatToCurrency}
          openModal={openModal}
          currentMonth={currentMonth}
          showDivider={index < budgetedCategories.length - 1}
        />
      ))}
    </View>
  );
}

function CollapsibleCategoryCard({
  category,
  colors,
  formatToCurrency,
  openModal,
  currentMonth,
  showDivider,
}: {
  category: IBudget;
  colors: ThemeColors;
  formatToCurrency: (amount: number | string | bigint) => string;
  openModal: (item: IBudget) => void;
  currentMonth: string;
  showDivider: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const animatedHeight = useSharedValue(0);
  const contentHeight = useRef(0);
  const validSheetRef = useRef<BottomSheetModal>(null);
  useDismissOnBlur(validSheetRef);
  const insets = useSafeAreaInsets();
  const { categoryColor } = useThemeContext();

  const limit = Number(category.budgetAmount);
  const spent = category.totalAmount;
  const usedPct = limit > 0 ? (spent / limit) * 100 : 0;
  const isExceeded = spent > limit;
  const isNear = !isExceeded && usedPct >= BUDGET_ALERT_THRESHOLD;
  const barColor = isExceeded ? colors.danger : isNear ? colors.favorite : colors.primary;
  const iconColor = categoryColor(category.iconBg);

  const statusText = isExceeded
    ? `Over by ${formatToCurrency(spent - limit)}`
    : isNear
      ? `${Math.round(usedPct)}% used · ${formatToCurrency(limit - spent)} left`
      : `${formatToCurrency(limit - spent)} left`;
  const statusColor = isExceeded ? colors.danger : isNear ? colors.warningText : colors.description;

  const animatedStyle = useAnimatedStyle(() => ({
    height: withTiming(animatedHeight.value, { duration: 300 }),
  }));

  const onContentLayout = (e: LayoutChangeEvent) => {
    contentHeight.current = e.nativeEvent.layout.height;
    if (expanded) {
      animatedHeight.value = contentHeight.current;
    }
  };

  const toggleExpand = () => {
    setExpanded(!expanded);
    animatedHeight.value = expanded ? 0 : contentHeight.current;
  };

  const openTransactions = useCallback(() => {
    validSheetRef.current?.present();
  }, []);

  const closeTransactions = useCallback(() => {
    validSheetRef.current?.dismiss();
  }, []);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        pressBehavior="close"
        disappearsOnIndex={-1}
        appearsOnIndex={1}
        style={{ backgroundColor: colors.scrim }}
      />
    ),
    [colors],
  );

  const renderPreviewItem = useCallback(
    ({ item }: { item: Itransaction }) => (
      <View style={{ paddingVertical: 5 }}>
        <TransactionCard key={item.exp_ts_id} {...item} noRedirect showTsTime={true} />
      </View>
    ),
    [],
  );

  const sections = useMemo(() => {
    const groups = new Map<string, Itransaction[]>();
    category.transactions.forEach((item) => {
      const existing = groups.get(item.exp_ts_date);
      if (existing) {
        existing.push(item);
      } else {
        groups.set(item.exp_ts_date, [item]);
      }
    });

    return Array.from(groups.entries())
      .sort(([a], [b]) => new Date(b).getTime() - new Date(a).getTime())
      .map(([date, data]) => ({
        title: date,
        data,
        total: data.reduce((sum, item) => sum + Number(item.exp_ts_amount), 0),
      }));
  }, [category.transactions]);

  const renderSectionHeader = useCallback(
    ({ section }: { section: { title: string; total: number } }) => (
      <View style={styles.dateHeaderRow}>
        <Text style={[styles.dateHeaderText, { color: colors.lighterTitle }]}>
          {format(new Date(section.title), 'dd MMM yyyy')}
        </Text>
        <Text style={[styles.dateHeaderTotal, { color: colors.title }]}>
          {formatToCurrency(section.total)}
        </Text>
      </View>
    ),
    [colors, formatToCurrency],
  );

  return (
    <View>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={toggleExpand}
        onLongPress={() => openModal(category)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${category.category}, spent ${formatToCurrency(spent)} of ${formatToCurrency(limit)}, ${statusText}`}
        accessibilityHint={expanded ? 'Hides details' : 'Shows details and actions'}
        style={styles.row}>
        <View style={styles.rowTop}>
          <View style={[styles.iconTile, { backgroundColor: `${iconColor}2E` }]}>
            <MaterialIcons
              name={category.icon as React.ComponentProps<typeof MaterialIcons>['name']}
              size={18}
              color={iconColor}
            />
          </View>
          <View style={styles.textCol}>
            <Text style={[styles.cardTitle, { color: colors.title }]} numberOfLines={1}>
              {category.category}
            </Text>
            <Text style={[styles.statusText, { color: statusColor }]} numberOfLines={1}>
              {statusText}
            </Text>
            {!!category.carryOver && category.carryOver > 0 && (
              <Text style={[styles.statusText, { color: colors.income }]} numberOfLines={1}>
                incl. +{formatToCurrency(category.carryOver)} rolled over
              </Text>
            )}
          </View>
          <View style={styles.rightCol}>
            <Text style={[styles.spent, { color: colors.title }]} numberOfLines={1}>
              {formatToCurrency(spent)}
            </Text>
            <Text style={[styles.ofLimit, { color: colors.description }]} numberOfLines={1}>
              of {formatToCurrency(limit)}
            </Text>
          </View>
        </View>
        <View style={[styles.track, { backgroundColor: colors.barBackground }]}>
          <View
            style={[
              styles.fill,
              { width: `${Math.min(Math.max(usedPct, 0), 100)}%`, backgroundColor: barColor },
            ]}
          />
        </View>
      </TouchableOpacity>

      <Animated.View style={[animatedStyle, { overflow: 'hidden' }]}>
        <View style={styles.expandedContent} onLayout={onContentLayout}>
          <CategoryTrendSparkline categoryId={category.categoryId} enabled={expanded} />
          <View style={styles.actionsRow}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Edit ${category.category} budget`}
              onPress={() => openModal(category)}
              style={styles.actionButton}>
              <Feather name="edit-2" size={14} color={colors.primary} />
              <Text style={[styles.actionText, { color: colors.primary }]}>Edit budget</Text>
            </TouchableOpacity>
            {category.transactions.length > 0 && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`View ${category.category} transactions`}
                onPress={openTransactions}
                style={styles.actionButton}>
                <Feather name="list" size={14} color={colors.primary} />
                <Text style={[styles.actionText, { color: colors.primary }]}>
                  View transactions
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Animated.View>

      {showDivider && (
        <View style={[styles.divider, { backgroundColor: colors.borderColor }]} />
      )}

      <BottomSheetModal
        ref={validSheetRef}
        snapPoints={['60%', '92%']}
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        enableDynamicSizing={false}
        backgroundStyle={{ backgroundColor: colors.cardBg }}
        handleIndicatorStyle={{ backgroundColor: colors.borderColor }}>
        <View style={styles.sheetHeaderRow}>
          <View style={styles.sheetHeaderLeft}>
            <View
              style={[
                styles.sheetIconBox,
                { backgroundColor: `${iconColor}2E` },
              ]}>
              <MaterialIcons
                name={category.icon as React.ComponentProps<typeof MaterialIcons>['name']}
                size={20}
                color={iconColor}
              />
            </View>
            <View>
              <Text
                style={[styles.sheetTitle, { color: colors.title }]}
                numberOfLines={1}>
                {category.category}
              </Text>
              <Text style={[styles.sheetSubtitle, { color: colors.description }]}>
                {currentMonth} · {category.transactions.length} transaction
                {category.transactions.length > 1 ? 's' : ''}
              </Text>
            </View>
          </View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close transactions"
            onPress={closeTransactions}
            hitSlop={10}
            style={[styles.closeButton, { backgroundColor: colors.inputColor }]}>
            <Ionicons name="close" size={18} color={colors.title} />
          </TouchableOpacity>
        </View>

        <View style={styles.statsRow}>
          <View style={[styles.statChip, { backgroundColor: `${colors.primary}1A` }]}>
            <Text style={[styles.statChipLabel, { color: colors.description }]}>Budget</Text>
            <Text style={[styles.statChipValue, { color: colors.title }]} numberOfLines={1}>
              {formatToCurrency(Number(category.budgetAmount))}
            </Text>
          </View>
          <View style={[styles.statChip, { backgroundColor: `${colors.expense}1A` }]}>
            <Text style={[styles.statChipLabel, { color: colors.description }]}>Spent</Text>
            <Text style={[styles.statChipValue, { color: colors.title }]} numberOfLines={1}>
              {formatToCurrency(category.totalAmount)}
            </Text>
          </View>
          <View
            style={[
              styles.statChip,
              { backgroundColor: `${category.remainingBudget < 0 ? colors.expense : colors.income}1A` },
            ]}>
            <Text style={[styles.statChipLabel, { color: colors.description }]}>
              {category.remainingBudget < 0 ? 'Over by' : 'Remaining'}
            </Text>
            <Text
              style={[
                styles.statChipValue,
                { color: category.remainingBudget < 0 ? colors.expense : colors.title },
              ]}
              numberOfLines={1}>
              {formatToCurrency(Math.abs(category.remainingBudget))}
            </Text>
          </View>
        </View>

        <BottomSheetSectionList
          sections={sections}
          keyExtractor={(item, index) => `${item.exp_ts_id}-${index}`}
          renderItem={renderPreviewItem}
          renderSectionHeader={renderSectionHeader}
          contentContainerStyle={[styles.contentContainer, { paddingBottom: 30 + insets.bottom }]}
          stickySectionHeadersEnabled={false}
          initialNumToRender={16}
          maxToRenderPerBatch={16}
          windowSize={7}
          ListEmptyComponent={
            <Emptystate title="No transactions" description="Nothing recorded for this category yet." />
          }
        />
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  listCard: {
    borderRadius: 24,
  },
  row: {
    paddingVertical: 14,
    paddingHorizontal: ROW_PADDING_H,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ICON_GAP,
  },
  iconTile: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    fontSize: 13,
    fontFamily: 'Inter-600',
  },
  statusText: {
    fontSize: 11,
    fontFamily: 'Inter-500',
    marginTop: 3,
  },
  rightCol: {
    alignItems: 'flex-end',
    maxWidth: '45%',
  },
  spent: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
  },
  ofLimit: {
    fontSize: 11,
    fontFamily: 'Inter-400',
    marginTop: 3,
  },
  track: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 10,
    marginLeft: TEXT_INSET,
  },
  fill: {
    height: 6,
    borderRadius: 999,
  },
  expandedContent: {
    position: 'absolute',
    top: 0,
    left: ROW_PADDING_H + TEXT_INSET,
    right: ROW_PADDING_H,
    paddingBottom: 6,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 20,
  },
  actionButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionText: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: ROW_PADDING_H + TEXT_INSET,
    marginRight: ROW_PADDING_H,
  },
  sheetTitle: {
    fontSize: 16,
    fontFamily: 'Inter-600',
  },
  sheetSubtitle: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
    marginTop: 2,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  sheetHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 10,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  statChip: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  statChipLabel: {
    fontSize: 10,
    fontFamily: 'Inter-500',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  statChipValue: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    marginTop: 2,
  },
  dateHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 4,
  },
  dateHeaderText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  dateHeaderTotal: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
  contentContainer: { paddingBottom: 30, paddingHorizontal: 16 },
});
