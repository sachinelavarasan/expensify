import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';

import { useRecurringTransactions } from '@/hooks/useRecurringTransaction';
import useBudgetsForMonth from '@/hooks/useBudget';
import { useThemeContext } from '@/contexts/ThemedContext';
import { FontSize } from '@/utils/Typography';
import { getBudgetAlerts } from '@/utils/budgetAlerts';
import { formatToCurrency } from '@/utils/formatter';
import { UPCOMING_WINDOW_DAYS, toPrefill } from '@/utils/upcomingPayments';
import { Itransaction } from '@/types';
import ModalCard from '@/components/ModalCard';
import { PaymentRow, useUpcomingPayments } from '@/components/UpcomingPaymentsCard';

// Let the sheet start closing before navigating, so it doesn't sit on top of
// the pushed screen mid-animation.
const NAV_DELAY = 250;

/**
 * Home's "Important Actions": a small icon trigger (with a count badge) that
 * sits next to the Transactions title and opens one bottom sheet holding
 * upcoming payments, the recurring-import prompt and the top budget alert.
 * Renders nothing when there's nothing to act on.
 */
export default function HomeNudges({ transactions }: { transactions: Itransaction[] }) {
  const { colors } = useThemeContext();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { recurringTransactions } = useRecurringTransactions();
  const { budgets } = useBudgetsForMonth();
  const { payments, outTotal, inTotal } = useUpcomingPayments(transactions);

  const activeRecurringCount = useMemo(
    () => recurringTransactions.filter((item) => item.exp_rt_is_active).length,
    [recurringTransactions],
  );
  const budgetAlert = useMemo(() => getBudgetAlerts(budgets)[0], [budgets]);

  const actionCount =
    payments.length + (activeRecurringCount > 0 ? 1 : 0) + (budgetAlert ? 1 : 0);
  if (actionCount === 0) return null;

  const go = (navigate: () => void) => {
    setOpen(false);
    setTimeout(navigate, NAV_DELAY);
  };

  const badgeColor = budgetAlert?.exceeded ? colors.expense : colors.primary;

  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Important actions, ${actionCount} item${actionCount === 1 ? '' : 's'}`}
        onPress={() => setOpen(true)}
        hitSlop={4}
        style={[styles.trigger, { backgroundColor: `${colors.primary}1A` }]}>
        <MaterialIcons name="notifications-none" size={18} color={colors.primary} />
        <View style={[styles.badge, { backgroundColor: badgeColor, borderColor: colors.cardBg }]}>
          <Text style={[styles.badgeText, { color: colors.onPrimary }]}>
            {actionCount > 9 ? '9+' : actionCount}
          </Text>
        </View>
      </TouchableOpacity>

      <ModalCard
        visible={open}
        onClose={() => setOpen(false)}
        title="Important Actions"
        presentation="sheet">
        {!!budgetAlert && (
          <ActionRow
            icon="warning-amber"
            iconColor={budgetAlert.exceeded ? colors.expense : colors.accent}
            title={`${budgetAlert.category} budget ${
              budgetAlert.exceeded ? 'exceeded' : `at ${budgetAlert.percentage.toFixed(0)}%`
            }`}
            subtitle="Review your budget"
            onPress={() => go(() => router.push('/dashboard/budget'))}
          />
        )}

        {activeRecurringCount > 0 && (
          <ActionRow
            icon="autorenew"
            iconColor={colors.primary}
            title={`Import recurring (${activeRecurringCount})`}
            subtitle="Add this period's recurring transactions"
            onPress={() => go(() => router.push('/import-recurring-transactions'))}
          />
        )}

        {payments.length > 0 && (
          <View style={[styles.section, { borderTopColor: colors.borderColor }]}>
            <View style={styles.sectionHead}>
              <Text style={[styles.sectionLabel, { color: colors.description }]}>
                Due in the next {UPCOMING_WINDOW_DAYS} days
              </Text>
              <Text style={[styles.sectionMeta, { color: colors.description }]} numberOfLines={1}>
                {outTotal > 0 && (
                  <Text style={{ color: colors.expense, fontFamily: 'Inter-600' }}>
                    {formatToCurrency(outTotal)} out
                  </Text>
                )}
                {outTotal > 0 && inTotal > 0 && ' · '}
                {inTotal > 0 && (
                  <Text style={{ color: colors.income, fontFamily: 'Inter-600' }}>
                    {formatToCurrency(inTotal)} in
                  </Text>
                )}
              </Text>
            </View>
            {payments.map((payment) => (
              <PaymentRow
                key={payment.item.exp_rt_id}
                payment={payment}
                onLog={() =>
                  go(() =>
                    router.push({
                      pathname: '/transaction',
                      params: { prefill: JSON.stringify(toPrefill(payment.item)) },
                    }),
                  )
                }
              />
            ))}
            <TouchableOpacity
              onPress={() => go(() => router.push('/recurring-transactions'))}
              style={styles.manage}>
              <Text style={[styles.manageText, { color: colors.primary }]}>
                Manage recurring & reminders
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ModalCard>
    </>
  );
}

function ActionRow({
  icon,
  iconColor,
  title,
  subtitle,
  onPress,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  iconColor: string;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const { colors } = useThemeContext();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={title}
      activeOpacity={0.7}
      onPress={onPress}
      style={styles.actionRow}>
      <View style={[styles.actionIcon, { backgroundColor: `${iconColor}26` }]}>
        <MaterialIcons name={icon} size={18} color={iconColor} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.actionTitle, { color: colors.title }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.actionSub, { color: colors.description }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <MaterialIcons name="chevron-right" size={20} color={colors.lighterTitle} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  trigger: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 3,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 9,
    fontFamily: 'Inter-700',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  actionIcon: {
    padding: 7,
    borderRadius: 8,
  },
  actionTitle: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
  },
  actionSub: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
    marginTop: 2,
  },
  section: {
    marginTop: 6,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sectionMeta: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
    flexShrink: 1,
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
