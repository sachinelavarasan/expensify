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
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { ICategoryWithCount } from '@/types';
import CategoryListCard from '@/components/CategoryListCard';
import OverlayLoader from '@/components/Overlay';
import Spacer from '@/components/Spacer';
import Emptystate from '@/components/Emptystate';
import LoadErrorState from '@/components/LoadErrorState';
import SegmentedControl from '@/components/SegmentedControl';

import { useThemeContext } from '@/contexts/ThemedContext';
import { FontSize } from '@/utils/Typography';
import { formatToCurrency } from '@/utils/formatter';
import { cardSurface } from '@/utils/cardSurface';

export default function Category() {
  const { colors, theme } = useThemeContext();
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

  // Real total (can be 0) - the old version floored it at 1 for a ring
  // percentage, which made an empty tab show "₹1".
  const periodTotal = useMemo(
    () =>
      [...systemList, ...dataList].reduce((sum, item) => sum + (Number(item.total_spend) || 0), 0),
    [systemList, dataList],
  );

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

  const isIncome = activeTab === 'income';

  return (
    <SafeAreaViewComponent>
      <ThemedView style={{ flex: 1 }}>
        {(loading || isLoading) && <OverlayLoader />}

        <View style={styles.headerWrap}>
          <ProfileHeader title="Categories">
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Settings"
              onPress={() => router.push('/(root)/settings')}
              style={[styles.headerButton, { backgroundColor: colors.barBackground }]}>
              <Ionicons name="settings-outline" size={20} color={colors.title} />
            </TouchableOpacity>
          </ProfileHeader>
        </View>

        <View style={[styles.summary, { backgroundColor: colors.heroBg }]}>
          {/* Soft decorative waves in the bottom-right corner. */}
          <View
            pointerEvents="none"
            style={[styles.wave, styles.waveOne, { backgroundColor: colors.onHeroSubtle }]}
          />
          <View
            pointerEvents="none"
            style={[styles.wave, styles.waveTwo, { backgroundColor: colors.onHeroSubtle }]}
          />

          <View style={[styles.summaryIcon, { backgroundColor: colors.onHeroSubtle }]}>
            <Ionicons name="wallet-outline" size={24} color={colors.onHero} />
          </View>
          <View style={styles.summaryMain}>
            <Text style={[styles.summaryLabel, { color: colors.onHero }]} numberOfLines={1}>
              {isIncome ? 'Received this period' : 'Spent this period'}
            </Text>
            <Text
              style={[styles.summaryAmt, { color: colors.onHero }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}>
              {formatToCurrency(periodTotal)}
            </Text>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.onHeroBorder }]} />
          <View style={styles.summaryTop}>
            <MaterialCommunityIcons name="crown-outline" size={20} color={colors.onHero} />
            <Text style={[styles.summaryTopLabel, { color: colors.onHero }]} numberOfLines={1}>
              Top category
            </Text>
            <Text style={[styles.summaryTopName, { color: colors.onHero }]} numberOfLines={1}>
              {topCategory ? topCategory.exp_tc_label : '—'}
            </Text>
          </View>
        </View>

        <View style={styles.segmentWrapper}>
          <SegmentedControl
            value={activeTab}
            accentSelected
            options={[
              { id: 'income', label: 'Income', count: incomeCategories.length, icon: 'arrow-down' },
              { id: 'expense', label: 'Expense', count: expenseCategories.length, icon: 'arrow-up' },
            ]}
            onChange={(id) => {
              const type = id as 'income' | 'expense';
              setActiveTab(type);
              setDataList(type === 'income' ? incomeCategories : expenseCategories);
            }}
          />
        </View>

        <View style={styles.toolbar}>
          <View style={[styles.searchBox, { backgroundColor: colors.barBackground }]}>
            <Ionicons name="search" size={20} color={colors.title} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search categories"
              placeholderTextColor={colors.lighterTitle}
              style={[styles.searchInput, { color: colors.title }]}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => setSearchQuery('')}
                hitSlop={10}>
                <Ionicons name="close-circle" size={18} color={colors.lighterTitle} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={
              sortMode === 'spend'
                ? 'Sorted by top amount. Switch to custom order'
                : 'Custom order. Switch to sort by top amount'
            }
            style={[
              styles.filterButton,
              cardSurface(colors),
              sortMode === 'spend' && { backgroundColor: `${colors.primary}1A` },
            ]}
            onPress={() => setSortMode((prev) => (prev === 'custom' ? 'spend' : 'custom'))}>
            <Ionicons
              name="options-outline"
              size={22}
              color={sortMode === 'spend' ? colors.primary : colors.title}
            />
          </TouchableOpacity>
        </View>

        <View style={{ flex: 1 }}>
          <DraggableFlatList
            contentContainerStyle={styles.listContent}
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
                    <Text style={[styles.sectionLabel, { color: colors.description }]}>
                      Default categories
                    </Text>
                    {filteredSystemList.map((item) => (
                      <CategoryListCard key={item.exp_tc_id} item={item} locked />
                    ))}
                  </>
                )}
                {filteredDataList.length > 0 && (
                  <Text style={[styles.sectionLabel, { color: colors.description }]}>
                    {normalizedQuery
                      ? `${filteredDataList.length} match${filteredDataList.length === 1 ? '' : 'es'}`
                      : sortMode === 'spend'
                        ? 'Your categories · top amount first'
                        : 'Your categories · hold to reorder'}
                  </Text>
                )}
              </>
            )}
            ListFooterComponent={<Spacer height={90} />}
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
                    description={`Tap Add Category to create your first ${activeTab} category.`}
                  />
                )
              ) : null
            }
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            scrollEnabled={true}
            bounces={false}
            keyExtractor={(item) => String(item.exp_tc_id)}
            renderItem={({ item, drag, isActive }: RenderItemParams<ICategoryWithCount>) => (
              <ScaleDecorator activeScale={1.03}>
                <Link
                  disabled={isActive}
                  href={{
                    pathname: '/categories/[id]',
                    params: { id: item.exp_tc_id, data: JSON.stringify(item) },
                  }}
                  asChild>
                  <Pressable accessibilityRole="button" accessibilityHint="Opens the category to edit">
                    {({ pressed }) => (
                      <CategoryListCard
                        item={item}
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

        <View style={styles.ctaWrap} pointerEvents="box-none">
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Add category"
            activeOpacity={0.85}
            style={[
              styles.cta,
              {
                backgroundColor: colors.primary,
                shadowColor: colors.primary,
                shadowOpacity: theme === 'dark' ? 0 : 0.3,
              },
            ]}
            onPress={handlePress}>
            <Feather name="plus" size={18} color={colors.onPrimary} />
            <Text style={[styles.ctaText, { color: colors.onPrimary }]}>Add Category</Text>
          </TouchableOpacity>
        </View>
      </ThemedView>
    </SafeAreaViewComponent>
  );
}

const styles = StyleSheet.create({
  headerWrap: {
    paddingHorizontal: 8,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 18,
    marginTop: 8,
    marginBottom: 18,
    borderRadius: 24,
    paddingVertical: 22,
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  wave: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.5,
  },
  waveOne: {
    width: 260,
    height: 120,
    right: -90,
    bottom: -80,
  },
  waveTwo: {
    width: 200,
    height: 90,
    right: -40,
    bottom: -66,
  },
  summaryIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryMain: {
    flex: 1,
    minWidth: 0,
  },
  summaryLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    opacity: 0.85,
  },
  summaryAmt: {
    fontSize: 28,
    fontFamily: 'Inter-700',
    letterSpacing: -0.4,
    marginTop: 4,
  },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    marginVertical: 2,
  },
  summaryTop: {
    alignItems: 'center',
    maxWidth: '32%',
    gap: 2,
  },
  summaryTopLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
    opacity: 0.85,
    marginTop: 2,
  },
  summaryTopName: {
    fontSize: FontSize.md,
    fontFamily: 'Inter-600',
  },
  segmentWrapper: {
    marginHorizontal: 18,
    marginBottom: 16,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 18,
    marginBottom: 6,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  searchInput: {
    flex: 1,
    fontSize: FontSize.base,
    fontFamily: 'Inter-400',
    padding: 0,
  },
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 18,
  },
  sectionLabel: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
    marginTop: 14,
    marginBottom: 10,
    marginLeft: 2,
  },
  ctaWrap: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 12,
  },
  cta: {
    height: 52,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 4,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
  },
  ctaText: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
  },
});
