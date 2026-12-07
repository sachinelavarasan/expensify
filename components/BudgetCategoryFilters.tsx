import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';

import { useThemeContext } from '@/contexts/ThemedContext';
import { FontSize } from '@/utils/Typography';

export type BudgetCategoryFilter = 'all' | 'over' | 'unbudgeted';
export type BudgetCategorySort = 'usage' | 'spent' | 'name';

const FILTERS: { key: BudgetCategoryFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'over', label: 'Over Budget' },
  { key: 'unbudgeted', label: 'Not Budgeted' },
];

const SORTS: { key: BudgetCategorySort; label: string }[] = [
  { key: 'usage', label: '% used' },
  { key: 'spent', label: 'Spent' },
  { key: 'name', label: 'Name' },
];

export default function BudgetCategoryFilters({
  search,
  onSearchChange,
  filter,
  onFilterChange,
  counts,
  sort,
  onSortChange,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  filter: BudgetCategoryFilter;
  onFilterChange: (value: BudgetCategoryFilter) => void;
  counts: Record<BudgetCategoryFilter, number>;
  sort: BudgetCategorySort;
  onSortChange: (value: BudgetCategorySort) => void;
}) {
  const { colors } = useThemeContext();
  const [focused, setFocused] = useState(false);

  const sortIndex = SORTS.findIndex((s) => s.key === sort);
  const sortLabel = SORTS[sortIndex]?.label ?? SORTS[0].label;
  const cycleSort = () => onSortChange(SORTS[(sortIndex + 1) % SORTS.length].key);

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.search,
          {
            backgroundColor: colors.barBackground,
            // Filled, borderless field (matches Categories); outline only while typing.
            borderColor: focused ? colors.borderSelected : 'transparent',
          },
        ]}>
        <Feather name="search" size={18} color={focused ? colors.primary : colors.title} />
        <TextInput
          style={[styles.searchInput, { color: colors.title }]}
          value={search}
          onChangeText={onSearchChange}
          placeholder="Search categories"
          placeholderTextColor={colors.lighterTitle}
          selectionColor={colors.primary + '40'}
          cursorColor={colors.secondary}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          returnKeyType="search"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {search.length > 0 ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => onSearchChange('')}
            hitSlop={10}>
            <Ionicons name="close-circle" size={18} color={colors.lighterTitle} />
          </TouchableOpacity>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chipRow}>
        {FILTERS.map((item) => {
          const active = filter === item.key;
          const count = counts[item.key];
          return (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${item.label}, ${count}`}
              onPress={() => onFilterChange(active ? 'all' : item.key)}
              hitSlop={{ top: 6, bottom: 6 }}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primary : colors.cardBg,
                  borderColor: active ? colors.primary : colors.borderColor,
                },
              ]}>
              <Text
                style={[
                  styles.chipText,
                  { color: active ? colors.onPrimary : colors.title },
                ]}>
                {item.label}
              </Text>
              <Text
                style={[
                  styles.chipCount,
                  {
                    color: active
                      ? colors.onPrimary
                      : item.key === 'over' && count > 0
                        ? colors.danger
                        : colors.description,
                  },
                ]}>
                {count}
              </Text>
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={`Sort by ${sortLabel}. Tap to change`}
          onPress={cycleSort}
          hitSlop={{ top: 6, bottom: 6 }}
          style={[styles.chip, { backgroundColor: 'transparent', borderColor: 'transparent' }]}>
          <Feather name="bar-chart-2" size={13} color={colors.description} />
          <Text style={[styles.chipText, { color: colors.description }]}>{sortLabel}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 12,
    gap: 10,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: FontSize.base,
    fontFamily: 'Inter-400',
    paddingVertical: 0,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  chipText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  chipCount: {
    fontSize: 11,
    fontFamily: 'Inter-600',
  },
});
