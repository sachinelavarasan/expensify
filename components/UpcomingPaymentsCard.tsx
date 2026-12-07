import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { MaterialIcons } from '@expo/vector-icons';
import { format, isToday, isTomorrow } from 'date-fns';

import ModalCard from '@/components/ModalCard';
import { useThemeContext } from '@/contexts/ThemedContext';
import { useRecurringTransactions } from '@/hooks/useRecurringTransaction';
import { getCategoryIconName } from '@/utils/categoryIcon';
import { formatToCurrency } from '@/utils/formatter';
import { Itransaction } from '@/types';
import { FontSize } from '@/utils/Typography';
import {
  getUpcomingPayments,
  makeLoggedMatcher,
  toPrefill,
  UpcomingPayment,
  UPCOMING_WINDOW_DAYS,
} from '@/utils/upcomingPayments';
import { cardSurface } from '@/utils/cardSurface';

export function dayLabel(date: Date) {
  if (isToday(date)) return 'Today';
  if (isTomorrow(date)) return 'Tomorrow';
  return format(date, 'EEE d MMM');
}

/**
 * Payments due in the next UPCOMING_WINDOW_DAYS days. Reuses the
 * ['recurringTransactions'] query and every cached transactions list (to skip
 * ones already logged) - no extra request.
 */
export function useUpcomingPayments(transactions: Itransaction[]) {
  const queryClient = useQueryClient();
  const { recurringTransactions } = useRecurringTransactions();
  return useMemo(() => {
    const seen = new Map<string, Itransaction>();
    for (const [, data] of queryClient.getQueriesData<Itransaction[]>({ queryKey: ['transactions'] })) {
      data?.forEach((t) => seen.set(t.exp_ts_id, t));
    }
    transactions.forEach((t) => seen.set(t.exp_ts_id, t));
    return getUpcomingPayments(
      recurringTransactions,
      new Date(),
      undefined,
      makeLoggedMatcher(Array.from(seen.values())),
    );
  }, [recurringTransactions, transactions, queryClient]);
}

/**
 * One pill in Home's Important Actions row (HomeNudges): the next item due
 * plus a 7-day count/total. Tapping opens a sheet
 * listing everything due this week, each with a Log action that opens the
 * add-transaction form pre-filled from that recurring item / reminder.
 *
 * Reuses the ['recurringTransactions'] query HomeNudges already loads - no
 * extra request.
 */
export default function UpcomingPaymentsCard({
  transactions,
}: {
  // The list Home is showing. Passed so the card recomputes when it changes
  // (e.g. right after logging one of these payments).
  transactions: Itransaction[];
}) {
  const { colors } = useThemeContext();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const { payments, outTotal, inTotal } = useUpcomingPayments(transactions);

  if (payments.length === 0) return null;

  const next = payments[0];
  const totalLabel = outTotal > 0 ? formatToCurrency(outTotal) : `+${formatToCurrency(inTotal)}`;
  const totalColor = outTotal > 0 ? colors.expense : colors.income;

  const logPayment = (payment: UpcomingPayment) => {
    setOpen(false);
    // Let the sheet start closing before navigating, so it doesn't sit on top
    // of the pushed screen mid-animation.
    setTimeout(() => {
      router.push({
        pathname: '/transaction',
        params: { prefill: JSON.stringify(toPrefill(payment.item)) },
      });
    }, 250);
  };

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${payments.length} payments due in the next ${UPCOMING_WINDOW_DAYS} days. Next: ${next.item.exp_rt_title}, ${dayLabel(next.date)}`}
        style={[
          styles.strip,
          cardSurface(colors),
        ]}>
        <MaterialIcons name="event" size={14} color={colors.primary} />
        <Text style={[styles.stripText, { color: colors.title }]} numberOfLines={1}>
          <Text style={{ color: colors.description }}>Next: </Text>
          {next.item.exp_rt_title}
          <Text style={{ color: colors.description }}> · {dayLabel(next.date)}</Text>
        </Text>
        <Text style={[styles.stripMeta, { color: colors.description }]} numberOfLines={1}>
          · {payments.length} this week ·{' '}
          <Text style={{ color: totalColor, fontFamily: 'Inter-600' }}>{totalLabel}</Text>
        </Text>
        <MaterialIcons name="chevron-right" size={16} color={colors.lighterTitle} />
      </TouchableOpacity>

      <ModalCard
        visible={open}
        onClose={() => setOpen(false)}
        title={`Due in the next ${UPCOMING_WINDOW_DAYS} days`}
        presentation="sheet"
        footer={
          <TouchableOpacity
            onPress={() => {
              setOpen(false);
              setTimeout(() => router.push('/recurring-transactions'), 250);
            }}
            style={styles.manage}>
            <Text style={[styles.manageText, { color: colors.primary }]}>
              Manage recurring & reminders
            </Text>
          </TouchableOpacity>
        }>
        <View style={[styles.totals, { borderBottomColor: colors.borderColor }]}>
          {outTotal > 0 && (
            <Text style={[styles.totalText, { color: colors.description }]}>
              Going out{' '}
              <Text style={{ color: colors.expense, fontFamily: 'Inter-600' }}>
                {formatToCurrency(outTotal)}
              </Text>
            </Text>
          )}
          {inTotal > 0 && (
            <Text style={[styles.totalText, { color: colors.description }]}>
              Coming in{' '}
              <Text style={{ color: colors.income, fontFamily: 'Inter-600' }}>
                {formatToCurrency(inTotal)}
              </Text>
            </Text>
          )}
        </View>

        {payments.map((payment) => (
          <PaymentRow
            key={payment.item.exp_rt_id}
            payment={payment}
            onLog={() => logPayment(payment)}
          />
        ))}
      </ModalCard>
    </>
  );
}

export function PaymentRow({ payment, onLog }: { payment: UpcomingPayment; onLog: () => void }) {
  const { colors, categoryColor } = useThemeContext();
  const { item, date, occurrences } = payment;
  const iconColor = categoryColor(item.exp_tc_icon_bg_color);
  const isIncome = item.exp_rt_transaction_type_id === 2;

  const details = [
    dayLabel(date),
    item.exp_rt_kind === 'reminder' ? 'Reminder' : 'Recurring',
    occurrences > 1 ? `${occurrences}× this week` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.row}>
      <View style={[styles.iconBadge, { backgroundColor: `${iconColor}2E` }]}>
        <MaterialIcons name={getCategoryIconName(item.exp_tc_icon)} size={18} color={iconColor} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.rowTitle, { color: colors.title }]} numberOfLines={1}>
          {item.exp_rt_title}
        </Text>
        <Text style={[styles.rowSub, { color: colors.description }]} numberOfLines={1}>
          {details}
        </Text>
      </View>
      <Text
        style={[styles.rowAmount, { color: isIncome ? colors.income : colors.expense }]}
        numberOfLines={1}>
        {isIncome ? '+' : ''}
        {formatToCurrency(item.exp_rt_amount)}
      </Text>
      <TouchableOpacity
        onPress={onLog}
        accessibilityRole="button"
        accessibilityLabel={`Log ${item.exp_rt_title} now`}
        style={[styles.logBtn, { backgroundColor: `${colors.primary}1A` }]}>
        <Text style={[styles.logText, { color: colors.primary }]}>Log</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  // Pill sized to match the other Important Actions chips in HomeNudges'
  // horizontal row.
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 50,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  stripText: {
    maxWidth: 200,
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  stripMeta: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
    flexShrink: 0,
  },
  totals: {
    flexDirection: 'row',
    gap: 16,
    paddingBottom: 10,
    marginBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  totalText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  iconBadge: {
    padding: 7,
    borderRadius: 8,
  },
  rowTitle: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
  },
  rowSub: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
    marginTop: 2,
  },
  rowAmount: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
    maxWidth: 110,
  },
  logBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  logText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  manage: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  manageText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
});
