import { Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import SafeAreaViewComponent from '@/components/SafeAreaView';
import { ThemedView } from '@/components/ThemedView';
import ProfileHeader from '@/components/ProfileHeader';
import { useCategoryList, useReorderCategories } from '@/hooks/useCategoryListOperation';
import DraggableFlatList, {
  RenderItemParams,
  ScaleDecorator,
} from 'react-native-draggable-flatlist';
import { Link, useRouter } from 'expo-router';
import { Entypo, Ionicons, MaterialIcons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { ICategoryWithCount } from '@/types';
import OverlayLoader from '@/components/Overlay';
import Spacer from '@/components/Spacer';
import Emptystate from '@/components/Emptystate';
import LoadErrorState from '@/components/LoadErrorState';
import SegmentedControl from '@/components/SegmentedControl';

import { useThemeContext } from '@/contexts/ThemedContext';
import { FontSize } from '@/utils/Typography';
import { formatToCurrency } from '@/utils/formatter';
import { cardSurface } from '@/utils/cardSurface';

const RING_SIZE = 44;
const RING_STROKE = 3;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const RING_ICON_SIZE = 26;
const RING_ICON_OFFSET = (RING_SIZE - RING_ICON_SIZE) / 2;

function CategoryCard({
  item,
  colors,
  totalSpend,
  locked,
  pressed,
  onDrag,
  reorderable = true,
}: {
  item: ICategoryWithCount;
  colors: ReturnType<typeof useThemeContext>['colors'];
  totalSpend: number;
  locked: boolean;
  pressed?: boolean;
  onDrag?: () => void;
  reorderable?: boolean;
}) {
  const { categoryColor } = useThemeContext();
  const spend = Number(item.total_spend) || 0;
  const hasTxns = Number(item.transaction_count) > 0;
  const sharePct = hasTxns ? Math.round(Math.min(100, (spend / totalSpend) * 100)) : 0;
  const ringDash = RING_CIRCUMFERENCE * (sharePct / 100);
  const ringColor = locked ? colors.lighterTitle : categoryColor(item.exp_tc_icon_bg_color);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: pressed ? colors.barBackground : colors.cardBg,
          borderColor: colors.borderColor,
        },
      ]}>
      <View style={styles.left}>
        <View style={styles.ringWrap}>
          <Svg
            width={RING_SIZE}
            height={RING_SIZE}
            style={{ transform: [{ rotate: '-90deg' }] }}>
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={colors.barBackground}
              strokeWidth={RING_STROKE}
              fill="none"
            />
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={ringColor}
              strokeWidth={RING_STROKE}
              fill="none"
              strokeDasharray={`${ringDash}, ${RING_CIRCUMFERENCE}`}
              strokeLinecap="round"
            />
          </Svg>
          <View style={[styles.iconBox, { backgroundColor: `${ringColor}2E` }]}>
            {item.exp_tc_icon && (
              <MaterialIcons
                name={item.exp_tc_icon as React.ComponentProps<typeof MaterialIcons>['name']}
                size={15}
                color={ringColor}
              />
            )}
          </View>
          {hasTxns && (
            <View
              style={[
                styles.ringPct,
                cardSurface(colors),
              ]}>
              <Text style={[styles.ringPctText, { color: colors.title }]}>{sharePct}%</Text>
            </View>
          )}
        </View>
        <View style={{ flexShrink: 1, flex: 1 }}>
          <View style={styles.rowTop}>
            <Text
              style={[styles.name, { color: colors.title }]}
              numberOfLines={1}>
              {item.exp_tc_label}
            </Text>
            {hasTxns && (
              <Text style={[styles.amount, { color: colors.title }]}>
                {formatToCurrency(item.total_spend)}
              </Text>
            )}
          </View>
          <Text
            style={[styles.stat, { color: hasTxns ? colors.description : colors.lighterTitle }]}
            numberOfLines={1}>
            {hasTxns ? `${item.transaction_count} txns` : 'No transactions yet'}
          </Text>
        </View>
      </View>

      {locked ? (
        <Ionicons name="lock-closed" size={14} color={colors.lighterTitle} />
      ) : (
        item.exp_tc_user_id &&
        reorderable && (
          <Pressable accessibilityRole="button" accessibilityLabel="Reorder category" accessibilityHint="Long press and drag to reorder"
            onLongPress={onDrag}
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              height: 35,
              width: 35,
              flexShrink: 0,
            }}>
            <MaterialIcons name="drag-indicator" size={24} color={colors.description} />
          </Pressable>
        )
      )}
    </View>
  );
}

export default function Category() {
  const { colors } = useThemeContext();
  const {
    categories,
    loading,
    error: categoriesError,
    refetch: refetchCategories,
  } = useCategoryList();
  const router = useRouter();
  const { mutateAsync: reorderList, isPending: isLoading } = useReorderCategories();
  // const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'income' | 'expense'>('income');
  const [dataList, setDataList] = useState<ICategoryWithCount[]>([]);
  const [systemList, setSystemList] = useState<ICategoryWithCount[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<'custom' | 'spend'>('custom');

  // const onRefresh = useCallback(() => {
  //   setRefreshing(true);
  //   setTimeout(() => {
  //     refetch();
  //     setRefreshing(false);
  //   }, 2000);
  // }, []);

  const incomeCategories = useMemo(
    () =>
      categories
        .filter(
          (item: ICategoryWithCount) =>
            item.exp_tc_transaction_type === 2 && item.exp_tc_user_id !== null,
        )
        .sort(
          (a: ICategoryWithCount, b: ICategoryWithCount) =>
            Number(a.exp_tc_sort_order) - Number(b.exp_tc_sort_order),
        ),
    [categories],
  );

  const expenseCategories = useMemo(
    () =>
      categories
        .filter(
          (item: ICategoryWithCount) =>
            item.exp_tc_transaction_type === 1 && item.exp_tc_user_id !== null,
        )
        .sort(
          (a: ICategoryWithCount, b: ICategoryWithCount) =>
            Number(a.exp_tc_sort_order) - Number(b.exp_tc_sort_order),
        ),
    [categories],
  );

  useEffect(() => {
    if(categories?.length){
      setDataList(activeTab === 'income' ? incomeCategories : expenseCategories);
    const list = categories?.filter(
      (item: ICategoryWithCount) =>
        ((item.exp_tc_transaction_type === 1 && activeTab === 'expense') ||
          (item.exp_tc_transaction_type === 2 && activeTab === 'income')) &&
        item.exp_tc_user_id === null,
    );
    setSystemList(list);
    }
  }, [activeTab, categories, expenseCategories, incomeCategories]);

  const totalSpend = useMemo(() => {
    const total = [...systemList, ...dataList].reduce(
      (sum, item) => sum + (Number(item.total_spend) || 0),
      0,
    );
    return total > 0 ? total : 1;
  }, [systemList, dataList]);

  const topCategory = useMemo(() => {
    return [...systemList, ...dataList].reduce<ICategoryWithCount | null>((top, item) => {
      const spend = Number(item.total_spend) || 0;
      if (spend <= 0) return top;
      if (!top || spend > (Number(top.total_spend) || 0)) return item;
      return top;
    }, null);
  }, [systemList, dataList]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isReorderable = sortMode === 'custom' && !normalizedQuery;

  const applySearchAndSort = useCallback(
    (list: ICategoryWithCount[]) => {
      let result = normalizedQuery
        ? list.filter((item) => item.exp_tc_label.toLowerCase().includes(normalizedQuery))
        : list;
      if (sortMode === 'spend') {
        result = [...result].sort(
          (a, b) => (Number(b.total_spend) || 0) - (Number(a.total_spend) || 0),
        );
      }
      return result;
    },
    [normalizedQuery, sortMode],
  );

  const filteredSystemList = useMemo(
    () => applySearchAndSort(systemList),
    [systemList, applySearchAndSort],
  );
  const filteredDataList = useMemo(
    () => applySearchAndSort(dataList),
    [dataList, applySearchAndSort],
  );

  const reArrangeOrder = (data: ICategoryWithCount[]) => {
    const updatedData = data.map((item, index) => ({
      ...item,
      exp_tc_sort_order: index + 1,
    }));
    reorderList(updatedData);
    setDataList(data);
  };
  const handlePress = () => {
    router.push('/(root)/categories/add');
  };

  return (
    <SafeAreaViewComponent>
      <ThemedView
        style={{
          flex: 1,
          paddingHorizontal: 10,
        }}>
        {(loading || isLoading) && <OverlayLoader />}
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: colors.primary, shadowColor: colors.shadow }]}
          onPress={handlePress}>
          <Entypo name="plus" size={16} color={colors.onPrimary} />
          <Text style={[styles.fabText, { color: colors.onPrimary }]}>Add Category</Text>
        </TouchableOpacity>
        <ProfileHeader title="Categories" />
        {totalSpend > 0 && (
          <View style={[styles.summary, { backgroundColor: colors.heroBg }]}>
            <View>
              <Text style={[styles.summaryLabel, { color: colors.onHero }]}>
                {activeTab === 'expense' ? 'Spent this period' : 'Received this period'}
              </Text>
              <Text style={[styles.summaryAmt, { color: colors.onHero }]}>
                {formatToCurrency(totalSpend)}
              </Text>
            </View>
            {!!topCategory && (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.summaryTopLabel, { color: colors.onHero }]}>
                  Top category
                </Text>
                <Text style={[styles.summaryTopName, { color: colors.onHero }]} numberOfLines={1}>
                  {topCategory.exp_tc_label}
                </Text>
              </View>
            )}
          </View>
        )}
        <View style={styles.segmentWrapper}>
          <SegmentedControl
            value={activeTab}
            options={[
              { id: 'income', label: 'Income', count: incomeCategories.length },
              { id: 'expense', label: 'Expense', count: expenseCategories.length },
            ]}
            onChange={(id) => {
              const type = id as 'income' | 'expense';
              setActiveTab(type);
              setDataList(type === 'income' ? incomeCategories : expenseCategories);
            }}
          />
        </View>

        <View style={styles.toolbar}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: colors.barBackground, borderColor: colors.borderColor },
            ]}>
            <Ionicons name="search" size={14} color={colors.lighterTitle} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search categories"
              placeholderTextColor={colors.lighterTitle}
              style={[styles.searchInput, { color: colors.title }]}
            />
          </View>
          <TouchableOpacity
            style={[
              styles.sortChip,
              { backgroundColor: colors.barBackground, borderColor: colors.borderColor },
            ]}
            onPress={() => setSortMode((prev) => (prev === 'custom' ? 'spend' : 'custom'))}>
            <Text style={[styles.sortChipText, { color: colors.title }]}>
              {sortMode === 'spend' ? 'Top spend' : 'Custom order'}
            </Text>
            <MaterialIcons name="swap-vert" size={16} color={colors.lighterTitle} />
          </TouchableOpacity>
        </View>

        <View style={{ flex: 1 }}>
          <DraggableFlatList
            contentContainerStyle={{
              paddingHorizontal: 10,
            }}
            data={filteredDataList}
            onDragEnd={({ data }) => {
              if (isReorderable) {
                reArrangeOrder(data);
              }
            }}
            ListHeaderComponent={() => (
              <>
                {filteredSystemList.length > 0 && (
                  <>
                    <Text style={[styles.sectionLabel, { color: colors.lighterTitle }]}>
                      Default
                    </Text>
                    {filteredSystemList.map((item) => (
                      <View key={item.exp_tc_id}>
                        <CategoryCard item={item} colors={colors} totalSpend={totalSpend} locked />
                      </View>
                    ))}
                  </>
                )}
                {filteredDataList.length > 0 && (
                  <Text style={[styles.sectionLabel, { color: colors.lighterTitle }]}>
                    {normalizedQuery
                      ? `${filteredDataList.length} match${filteredDataList.length === 1 ? '' : 'es'}`
                      : sortMode === 'spend'
                        ? 'Your Categories · sorted by top spend'
                        : 'Your Categories · long press to reorder'}
                  </Text>
                )}
              </>
            )}
            ListFooterComponent={<Spacer height={100} />}
            ListEmptyComponent={
              !loading ? (
                categoriesError && categories.length === 0 ? (
                  <LoadErrorState what="your categories" onRetry={refetchCategories} />
                ) : normalizedQuery && dataList.length > 0 ? (
                  <Emptystate
                    title="No matches"
                    description={`No categories match "${searchQuery}".`}
                  />
                ) : (
                  <Emptystate
                    title="No custom categories yet"
                    description={`Tap the + button to add your first ${activeTab} category.`}
                  />
                )
              ) : null
            }
            showsVerticalScrollIndicator={false}
            scrollEnabled={true}
            bounces={false}
            keyExtractor={(item) => String(item.exp_tc_id)}
            renderItem={({ item, drag, isActive }: RenderItemParams<ICategoryWithCount>) => (
              <ScaleDecorator activeScale={1.05}>
                <Link
                  disabled={isActive}
                  href={{
                    pathname: '/categories/[id]',
                    params: { id: item.exp_tc_id, data: JSON.stringify(item) },
                  }}
                  asChild>
                  <Pressable>
                    {({ pressed }) => (
                      <CategoryCard
                        item={item}
                        colors={colors}
                        totalSpend={totalSpend}
                        locked={false}
                        pressed={pressed}
                        onDrag={drag}
                        reorderable={isReorderable}
                      />
                    )}
                  </Pressable>
                </Link>
              </ScaleDecorator>
            )}
          />
        </View>
      </ThemedView>
    </SafeAreaViewComponent>
  );
}

const styles = StyleSheet.create({
  segmentWrapper: {
    marginBottom: 16,
    marginHorizontal: 10,
  },
  toolbar: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 10,
    marginBottom: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    padding: 0,
  },
  sortChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 36,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  sortChipText: {
    fontSize: FontSize.xs,
    fontFamily: 'Inter-500',
  },
  sectionLabel: {
    fontSize: FontSize.xs,
    fontFamily: 'Inter-500',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
    marginTop: 4,
  },
  card: {
    paddingVertical: 9,
    paddingHorizontal: 11,
    marginBottom: 8,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 11,
  },
  left: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  ringWrap: {
    position: 'relative',
    width: RING_SIZE,
    height: RING_SIZE,
    flexShrink: 0,
  },
  iconBox: {
    position: 'absolute',
    top: RING_ICON_OFFSET,
    left: RING_ICON_OFFSET,
    height: RING_ICON_SIZE,
    width: RING_ICON_SIZE,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPct: {
    position: 'absolute',
    bottom: -4,
    right: -6,
    zIndex: 1,
    minWidth: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 3,
    paddingVertical: 2,
  },
  ringPctText: {
    fontSize: 8,
    fontFamily: 'Inter-600',
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    fontSize: 13.5,
    fontFamily: 'Inter-600',
    flexShrink: 1,
  },
  amount: {
    fontSize: 13.5,
    fontFamily: 'Inter-600',
    flexShrink: 0,
  },
  stat: {
    fontSize: 11,
    fontFamily: 'Inter-400',
    marginTop: 2,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginHorizontal: 10,
    marginBottom: 16,
  },
  summaryLabel: {
    fontSize: FontSize.xs,
    fontFamily: 'Inter-500',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    opacity: 0.78,
    marginBottom: 4,
  },
  summaryAmt: {
    fontSize: FontSize.display,
    fontFamily: 'Inter-600',
  },
  summaryTopLabel: {
    fontSize: FontSize.xs,
    opacity: 0.78,
    marginBottom: 3,
  },
  summaryTopName: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
  fab: {
    position: 'absolute',
    left: 15,
    right: 15,
    bottom: 16,
    height: 46,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    elevation: 5,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    zIndex: 2,
  },
  fabText: {
    fontSize: 13.5,
    fontFamily: 'Inter-600',
  },
});
