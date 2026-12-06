import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
} from '@gorhom/bottom-sheet';
import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useThemeContext } from '@/contexts/ThemedContext';
import { FontSize } from '@/utils/Typography';
import { Spacing } from '@/utils/Spacing';
import RowField from '@/components/RowField';
import { getCategoryIconName } from '@/utils/categoryIcon';
import { ICategory, ICategoryWithCount } from '@/types';
import useDismissOnBlur from '@/hooks/useDismissOnBlur';

interface Props {
  icon?: React.ReactNode;
  label?: string;
  value: string | undefined;
  categories: ICategory[];
  onSelect: (id: string) => void;
  onAddCategory: () => void;
  error?: string | null;
  placeholder?: string;
  /** AI-suggested category id; shown first in "Suggested" with an AI tag. */
  suggestedId?: string | null;
}

const SUGGESTED_MAX = 3;
const TILE_SIZE = 56;

// Bottom-sheet category picker: search, a "Suggested" row (AI pick + most
// used), then every category in a vertical 4-column grid. The selected tile
// fills with its own colour. Category colours go through categoryColor() so
// dark swatches stay visible in dark mode.
export default function CategoryPickerSheet({
  icon,
  label,
  value,
  categories,
  onSelect,
  onAddCategory,
  error,
  placeholder = 'Choose a category',
  suggestedId,
}: Props) {
  const { colors, categoryColor } = useThemeContext();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetModal>(null);
  useDismissOnBlur(sheetRef);
  const [query, setQuery] = useState('');

  const snapPoints = useMemo(() => ['85%'], []);

  const selected = categories.find((item) => item.exp_tc_id === value);
  const selectedColor = selected ? categoryColor(selected.exp_tc_icon_bg_color) : undefined;

  const ordered = useMemo(
    () => [...categories].sort((a, b) => a.exp_tc_sort_order - b.exp_tc_sort_order),
    [categories],
  );

  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () => (q ? ordered.filter((c) => c.exp_tc_label.toLowerCase().includes(q)) : ordered),
    [ordered, q],
  );

  // AI pick first (if it's in this list), then the most-used categories by
  // all-time transaction count - already on the categories response, so no
  // extra request. Categories with no transactions are never "suggested".
  const suggested = useMemo(() => {
    const out: { item: ICategory; ai: boolean }[] = [];
    const ai = suggestedId ? categories.find((c) => c.exp_tc_id === suggestedId) : undefined;
    if (ai) out.push({ item: ai, ai: true });
    const byUse = categories
      .map((c) => ({ c, n: Number((c as Partial<ICategoryWithCount>).transaction_count) || 0 }))
      .filter(({ c, n }) => n > 0 && c.exp_tc_id !== ai?.exp_tc_id)
      .sort((a, b) => b.n - a.n);
    for (const { c } of byUse) {
      if (out.length >= SUGGESTED_MAX) break;
      out.push({ item: c, ai: false });
    }
    return out;
  }, [categories, suggestedId]);

  const open = useCallback(() => {
    sheetRef.current?.present();
  }, []);

  const close = useCallback(() => {
    sheetRef.current?.dismiss();
  }, []);

  const pick = (id: string) => {
    onSelect(id);
    close();
  };

  const addCategory = () => {
    close();
    onAddCategory();
  };

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        pressBehavior="close"
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        style={{ backgroundColor: colors.scrim }}
      />
    ),
    [colors],
  );

  return (
    <>
      <RowField
        icon={
          selected && selectedColor ? (
            <MaterialIcons
              name={getCategoryIconName(selected.exp_tc_icon)}
              size={18}
              color={selectedColor}
            />
          ) : (
            icon
          )
        }
        iconBackground={selectedColor ? `${selectedColor}2E` : undefined}
        label={label}
        error={error}
        onPress={open}
        trailing={<MaterialIcons name="chevron-right" size={20} color={colors.arrowColor} />}>
        <Text
          style={[styles.value, { color: selected ? colors.text : colors.inputPlaceholder }]}
          numberOfLines={1}>
          {selected ? selected.exp_tc_label : placeholder}
        </Text>
      </RowField>

      <BottomSheetModal
        ref={sheetRef}
        snapPoints={snapPoints}
        enableDynamicSizing={false}
        keyboardBehavior="extend"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
        onDismiss={() => setQuery('')}
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: colors.cardBg, borderRadius: 28 }}
        handleIndicatorStyle={{ backgroundColor: colors.borderColor, width: 40 }}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.title }]}>Choose a category</Text>
          <TouchableOpacity
            onPress={addCategory}
            accessibilityRole="button"
            accessibilityLabel="Edit categories"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Text style={[styles.editLink, { color: colors.primary }]}>Edit</Text>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.search,
            { backgroundColor: colors.inputColor, borderColor: colors.borderColor },
          ]}>
          <Ionicons name="search" size={17} color={colors.description} />
          <BottomSheetTextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search categories"
            placeholderTextColor={colors.inputPlaceholder}
            accessibilityLabel="Search categories"
            autoCorrect={false}
            returnKeyType="search"
            style={[styles.searchInput, { color: colors.title }]}
          />
          {!!query && (
            <TouchableOpacity
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close-circle" size={17} color={colors.lighterTitle} />
            </TouchableOpacity>
          )}
        </View>

        <BottomSheetScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + Spacing.xxl }]}>
          {!q && suggested.length > 0 && (
            <>
              <Text style={[styles.sectionLabel, { color: colors.description }]}>SUGGESTED</Text>
              <View style={styles.pills}>
                {suggested.map(({ item, ai }) => {
                  const c = categoryColor(item.exp_tc_icon_bg_color);
                  const active = item.exp_tc_id === value;
                  return (
                    <Pressable
                      key={item.exp_tc_id}
                      onPress={() => pick(item.exp_tc_id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={ai ? `${item.exp_tc_label}, AI suggestion` : item.exp_tc_label}
                      style={({ pressed }) => [
                        styles.pill,
                        { backgroundColor: `${c}24`, borderColor: active ? c : 'transparent' },
                        pressed && styles.pressed,
                      ]}>
                      <MaterialIcons name={getCategoryIconName(item.exp_tc_icon)} size={17} color={c} />
                      <Text style={[styles.pillText, { color: colors.title }]} numberOfLines={1}>
                        {item.exp_tc_label}
                      </Text>
                      {ai && (
                        <View style={[styles.aiTag, { backgroundColor: `${colors.primary}1F` }]}>
                          <Ionicons name="sparkles" size={10} color={colors.primary} />
                          <Text style={[styles.aiText, { color: colors.primary }]}>AI</Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          <View style={styles.sectionRow}>
            <Text style={[styles.sectionLabel, styles.sectionLabelFlush, { color: colors.description }]}>
              {q ? 'RESULTS' : 'ALL CATEGORIES'}
            </Text>
            <Text style={[styles.count, { color: colors.description }]}>{filtered.length}</Text>
          </View>

          {filtered.length === 0 ? (
            <View style={styles.empty}>
              <Text style={[styles.emptyText, { color: colors.description }]}>
                No category matches “{query.trim()}”
              </Text>
              <TouchableOpacity
                onPress={addCategory}
                accessibilityRole="button"
                style={[styles.emptyButton, { backgroundColor: colors.primary }]}>
                <MaterialIcons name="add" size={18} color={colors.onPrimary} />
                <Text style={[styles.emptyButtonText, { color: colors.onPrimary }]}>
                  Add a category
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.grid}>
              {filtered.map((item) => {
                const c = categoryColor(item.exp_tc_icon_bg_color);
                const active = item.exp_tc_id === value;
                return (
                  <Pressable
                    key={item.exp_tc_id}
                    onPress={() => pick(item.exp_tc_id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={item.exp_tc_label}
                    style={styles.tile}>
                    {({ pressed }) => (
                      <>
                        <View
                          style={[
                            styles.square,
                            { backgroundColor: active ? c : `${c}2E` },
                            active && { shadowColor: c, ...styles.squareGlow },
                            pressed && styles.pressed,
                          ]}>
                          <MaterialIcons
                            name={getCategoryIconName(item.exp_tc_icon)}
                            size={24}
                            color={active ? '#FFFFFF' : c}
                          />
                          {active && (
                            <View style={[styles.checkRing, { backgroundColor: colors.cardBg }]}>
                              <View style={[styles.checkDot, { backgroundColor: c }]}>
                                <MaterialIcons name="check" size={11} color="#FFFFFF" />
                              </View>
                            </View>
                          )}
                        </View>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.tileLabel,
                            { color: active ? colors.title : colors.description },
                            active && styles.tileLabelActive,
                          ]}>
                          {item.exp_tc_label}
                        </Text>
                      </>
                    )}
                  </Pressable>
                );
              })}

              {!q && (
                <Pressable
                  onPress={addCategory}
                  accessibilityRole="button"
                  accessibilityLabel="Add a new category"
                  style={styles.tile}>
                  {({ pressed }) => (
                    <>
                      <View
                        style={[
                          styles.square,
                          styles.newSquare,
                          { borderColor: colors.inputBorder },
                          pressed && styles.pressed,
                        ]}>
                        <MaterialIcons name="add" size={24} color={colors.primary} />
                      </View>
                      <Text style={[styles.tileLabel, { color: colors.primary }]}>New</Text>
                    </>
                  )}
                </Pressable>
              )}
            </View>
          )}
        </BottomSheetScrollView>
      </BottomSheetModal>
    </>
  );
}

const styles = StyleSheet.create({
  value: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xxl,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.md,
  },
  title: {
    fontSize: FontSize.lg,
    fontFamily: 'Inter-600',
  },
  editLink: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: 44,
    marginHorizontal: Spacing.xxl,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
    paddingVertical: 0,
  },
  scroll: {
    paddingHorizontal: Spacing.xxl,
  },
  sectionLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
    letterSpacing: 0.5,
    marginTop: 18,
    marginBottom: 10,
  },
  sectionLabelFlush: {
    marginTop: 0,
    marginBottom: 0,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 12,
  },
  count: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 40,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    maxWidth: '100%',
  },
  pillText: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
    flexShrink: 1,
  },
  aiTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  aiText: {
    fontSize: 11,
    fontFamily: 'Inter-600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 14,
  },
  tile: {
    width: '25%',
    alignItems: 'center',
    gap: 7,
  },
  square: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  squareGlow: {
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  newSquare: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  pressed: {
    transform: [{ scale: 0.92 }],
  },
  checkRing: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    maxWidth: '92%',
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    textAlign: 'center',
  },
  tileLabelActive: {
    fontFamily: 'Inter-600',
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 36,
  },
  emptyText: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
    textAlign: 'center',
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
  },
  emptyButtonText: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
  },
});
