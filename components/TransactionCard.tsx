import React, { useRef } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Link } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { Itransaction } from '@/types';
import { formatToCurrency, timeCoverter } from '@/utils/formatter';
import { deviceWidth } from '@/utils/functions';
import { useThemeContext } from '@/contexts/ThemedContext';

const TransactionCard = ({
  exp_ts_title,
  exp_ts_date,
  exp_ts_note,
  exp_ts_time,
  exp_ts_amount,
  exp_ts_id,
  exp_ts_category,
  exp_ts_transaction_type,
  exp_tt_id,
  exp_tc_id,
  exp_st_id,
  exp_tc_icon,
  exp_tc_icon_bg_color,
  exp_ba_name,
  exp_ts_transfer_direction,
  exp_ts_transfer_counterpart_account_name,
  isStarred,
  showTsTime = true,
  noRedirect = false,
  onPress,
  onLongPress,
}: Itransaction & {
  isStarred?: boolean;
  showTsTime?: boolean;
  noRedirect?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
}) => {
  const { colors } = useThemeContext();
  const iconColor = exp_tc_icon_bg_color || colors.categoryFallbackIcon;

  // A transfer has no meaningful category (it moves money between the
  // user's own accounts) - show which accounts it moved between instead.
  // Falls back to the category label if the counterpart account name isn't
  // available (e.g. its leg was hard-deleted independently).
  const isTransfer = exp_tt_id === 3;
  const subLabel =
    isTransfer && exp_ts_transfer_counterpart_account_name
      ? exp_ts_transfer_direction === 'out'
        ? `${exp_ba_name} → ${exp_ts_transfer_counterpart_account_name}`
        : `${exp_ts_transfer_counterpart_account_name} → ${exp_ba_name}`
      : exp_ts_category;
  // TouchableOpacity can fire onPress right after onLongPress completes on
  // release - without suppressing that trailing press, a long-press-to-select
  // would immediately get toggled back off by the press that follows it.
  const wasLongPress = useRef(false);

  // One sentence for screen readers instead of the visual fragments
  // ("-", "•", badge) read one by one.
  const kindLabel = isTransfer
    ? exp_ts_transfer_direction === 'in'
      ? 'Transfer in'
      : 'Transfer out'
    : exp_tt_id === 2
      ? 'Income'
      : 'Expense';
  const a11yLabel = [
    exp_ts_title,
    `${kindLabel} ${formatToCurrency(exp_ts_amount)}`,
    subLabel,
    !(isTransfer && exp_ts_transfer_counterpart_account_name) ? exp_ba_name : null,
    showTsTime && exp_ts_time ? timeCoverter(exp_ts_time) : null,
    exp_st_id ? 'Starred' : null,
  ]
    .filter(Boolean)
    .join(', ');

  // Link's `disabled` prop isn't specially handled by expo-router - it just
  // falls through to the underlying TouchableOpacity as React Native's native
  // `disabled`, which kills ALL touch handling (onPress/onLongPress/onPressIn),
  // not just Link's own navigation. So when noRedirect is true (selection mode),
  // skip Link entirely instead of trying to "disable" it - that's the only way
  // to keep onPress/onLongPress alive while suppressing navigation.
  const cardBody = (
    <TouchableOpacity
      onPressIn={() => {
        wasLongPress.current = false;
      }}
      onLongPress={() => {
        wasLongPress.current = true;
        onLongPress?.();
      }}
      onPress={() => {
        if (wasLongPress.current) return;
        (onPress ?? (() => {}))();
      }}
      activeOpacity={0.2}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityHint={onLongPress ? 'Long press to select' : undefined}
      style={{
        width: '100%',
        borderRadius: 8,
        paddingVertical: 4,
      }}>
      <View style={styles.innerContainer}>
        <View style={styles.left}>
          <View
            style={{
              backgroundColor: `${iconColor}2E`,
              padding: 8,
              borderRadius: 8,
              alignSelf: 'flex-start',
            }}>
            <MaterialIcons
              name={
                exp_tc_icon
                  ? (exp_tc_icon as React.ComponentProps<typeof MaterialIcons>['name'])
                  : exp_tt_id === 3
                    ? 'swap-horiz'
                    : exp_tt_id === 2
                      ? 'trending-up'
                      : 'trending-down'
              }
              size={20}
              color={iconColor}
            />
          </View>
          <View style={{ flexShrink: 1 }}>
            <View>
              <Text style={[styles.name, { color: colors.title }]} numberOfLines={1}>
                {exp_ts_title}
              </Text>
            </View>
            <View style={styles.subTextContainer}>
              <Text
                style={[
                  styles.subText,
                  {
                    marginRight: 6,
                    fontFamily: 'Inter-500',
                    color: colors.lighterTitle,
                    flexShrink: 1,
                  },
                ]}
                numberOfLines={1}>
                {subLabel}
              </Text>
              {!!showTsTime && (
                <Text
                  style={[
                    styles.subText,
                    {
                      marginRight: 6,
                      fontFamily: 'Inter-500',
                      color: colors.description,
                      flexShrink: 0,
                    },
                  ]}
                  numberOfLines={1}>
                  <Text>{'\u2022'}</Text> {timeCoverter(exp_ts_time)}
                </Text>
              )}
              {// The account badge normally names this leg's own account, but
              // for a transfer with a resolved counterpart, subLabel above
              // already shows "From → To" - repeating exp_ba_name here would
              // just duplicate one side of that.
              !(isTransfer && exp_ts_transfer_counterpart_account_name) && (
                <View
                  style={{
                    borderColor: colors.borderColor,
                    borderWidth: 1,
                    borderRadius: 8,
                    paddingHorizontal: 4,
                    paddingVertical: 1,
                    alignItems: 'center',
                    flexDirection: 'row',
                    gap: 4,
                    flexShrink: 0,
                    maxWidth: 90,
                  }}>
                  <Text
                    style={[styles.subText, { fontSize: 9, color: colors.secondary }]}
                    numberOfLines={1}>
                    {exp_ba_name}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>
        <View style={styles.right}>
          {!!exp_st_id && <MaterialIcons name="star" size={12} color={colors.favorite} />}
          <Text
            style={[
              styles.amount,
              {
                color:
                  exp_tt_id === 3
                    ? colors.transfer
                    : exp_tt_id === 2
                      ? colors.income
                      : colors.expense,
              },
            ]}>
            {/* Sign as well as colour, so amounts read correctly in grayscale. */}
            {exp_tt_id === 3
              ? exp_ts_transfer_direction === 'in'
                ? '+'
                : '\u2212'
              : exp_tt_id === 2
                ? '+'
                : '\u2212'}
            {formatToCurrency(exp_ts_amount)}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (noRedirect) {
    return cardBody;
  }

  return (
    <Link href={`/transaction?exp_ts_id=${exp_ts_id}${isStarred ? '&starred=true' : ''}`} asChild>
      {cardBody}
    </Link>
  );
};

export default TransactionCard;

const styles = StyleSheet.create({
  innerContainer: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 8,
  },
  name: {
    fontSize: 13,
    fontFamily: 'Inter-600',
    maxWidth: deviceWidth() - 150,
  },
  subText: {
    fontSize: 11,
    fontFamily: 'Inter-400',
  },
  subTextContainer: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    flexWrap: 'nowrap',
  },
  image: {
    transform: [{ rotateY: '180deg' }],
  },
  left: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  right: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  amount: {
    fontSize: 15,
    fontFamily: 'Inter-600',
  },
});
