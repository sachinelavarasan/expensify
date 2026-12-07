import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';

import { ICategoryWithCount } from '@/types';
import { useThemeContext } from '@/contexts/ThemedContext';
import { formatToCurrency } from '@/utils/formatter';
import { cardSurface } from '@/utils/cardSurface';

/**
 * One category in the Categories list: tinted rounded-square icon, name,
 * transaction count, and the period total on the right. Default (system)
 * categories show a lock; the user's own show a drag handle while custom
 * ordering is active.
 */
function CategoryListCard({
  item,
  locked,
  pressed,
  onDrag,
  reorderable = false,
}: {
  item: ICategoryWithCount;
  locked: boolean;
  pressed?: boolean;
  onDrag?: () => void;
  reorderable?: boolean;
}) {
  const { colors, categoryColor } = useThemeContext();
  const count = Number(item.transaction_count) || 0;
  const hasTxns = count > 0;
  const iconColor = categoryColor(item.exp_tc_icon_bg_color);

  return (
    <View
      style={[styles.card, cardSurface(colors), pressed && { backgroundColor: colors.barBackground }]}
      accessibilityLabel={`${item.exp_tc_label}, ${
        hasTxns ? `${count} transactions, ${formatToCurrency(item.total_spend)}` : 'no transactions yet'
      }${locked ? ', default category' : ''}`}>
      <View style={[styles.iconTile, { backgroundColor: `${iconColor}24` }]}>
        {!!item.exp_tc_icon && (
          <MaterialIcons
            name={item.exp_tc_icon as React.ComponentProps<typeof MaterialIcons>['name']}
            size={22}
            color={iconColor}
          />
        )}
      </View>

      <View style={styles.textCol}>
        <Text style={[styles.name, { color: colors.title }]} numberOfLines={1}>
          {item.exp_tc_label}
        </Text>
        <Text style={[styles.meta, { color: colors.description }]} numberOfLines={1}>
          {hasTxns ? `${count} transaction${count === 1 ? '' : 's'}` : 'No transactions yet'}
        </Text>
      </View>

      {hasTxns && (
        <Text style={[styles.amount, { color: colors.title }]} numberOfLines={1}>
          {formatToCurrency(item.total_spend)}
        </Text>
      )}

      {locked ? (
        <Ionicons name="lock-closed" size={16} color={colors.lighterTitle} style={styles.lock} />
      ) : (
        reorderable &&
        !!item.exp_tc_user_id && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reorder ${item.exp_tc_label}`}
            accessibilityHint="Long press and drag to reorder"
            onLongPress={onDrag}
            delayLongPress={150}
            hitSlop={8}
            style={styles.dragHandle}>
            <MaterialIcons name="drag-indicator" size={22} color={colors.lighterTitle} />
          </Pressable>
        )
      )}
    </View>
  );
}

export default memo(CategoryListCard);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 72,
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 16,
    borderRadius: 20,
    marginBottom: 10,
  },
  iconTile: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 15,
    fontFamily: 'Inter-600',
  },
  meta: {
    fontSize: 13,
    fontFamily: 'Inter-400',
    marginTop: 4,
  },
  amount: {
    fontSize: 15,
    fontFamily: 'Inter-600',
    maxWidth: '35%',
  },
  lock: {
    marginLeft: 2,
  },
  dragHandle: {
    width: 28,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
  },
});
