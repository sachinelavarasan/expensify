import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';

import SafeAreaViewComponent from '@/components/SafeAreaView';
import { ThemedView } from '@/components/ThemedView';
import ProfileHeader from '@/components/ProfileHeader';
import Emptystate from '@/components/Emptystate';
import LoadErrorState from '@/components/LoadErrorState';
import OverlayLoader from '@/components/Overlay';
import DebtCard from '@/components/DebtCard';
import AddDebt from '@/components/AddDebt';
import Spacer from '@/components/Spacer';
import { useDebts } from '@/hooks/useDebts';
import { useThemeContext } from '@/contexts/ThemedContext';
import { FontSize } from '@/utils/Typography';
import { formatToCurrency } from '@/utils/formatter';
import { getDebtDueStatus } from '@/utils/debtReminders';
import { IDebt } from '@/types';
import { cardSurface } from '@/utils/cardSurface';

const remainingOf = (d: IDebt) =>
  Math.max(Number(d.exp_dt_amount) - (Number(d.repaid_amount) || 0), 0);

// Lower sorts first: overdue (most overdue first), then by due date, then
// open debts without a due date (newest first, as the API returns them).
function urgencyKey(d: IDebt, today: Date): number {
  const status = getDebtDueStatus(d.exp_dt_due_date, remainingOf(d), today);
  if (!status) return Number.MAX_SAFE_INTEGER;
  if (status.kind === 'overdue') return -status.days;
  if (status.kind === 'today') return 0;
  return status.days;
}

type FilterKey = 'all' | 'owed_to_me' | 'owed_by_me';

export default function Debts() {
  const { colors } = useThemeContext();
  const router = useRouter();
  const { debts, loading, error, refetch } = useDebts();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    refetch().finally(() => setRefreshing(false));
  }, [refetch]);

  const [showSettled, setShowSettled] = useState(false);

  const summary = useMemo(() => {
    const today = new Date();
    let owedToMe = 0;
    let iOwe = 0;
    let overdue = 0;
    for (const d of debts) {
      const remaining = remainingOf(d);
      if (remaining <= 0) continue;
      if (d.exp_dt_direction === 'owed_to_me') owedToMe += remaining;
      else iOwe += remaining;
      if (getDebtDueStatus(d.exp_dt_due_date, remaining, today)?.kind === 'overdue') overdue++;
    }
    return { owedToMe, iOwe, net: owedToMe - iOwe, overdue };
  }, [debts]);

  const { openDebts, settledDebts } = useMemo(() => {
    const today = new Date();
    const matching =
      filter === 'all' ? debts : debts.filter((d) => d.exp_dt_direction === filter);
    const open = matching.filter((d) => remainingOf(d) > 0);
    const settled = matching.filter((d) => remainingOf(d) <= 0);
    // Array.prototype.sort is stable, so equal keys keep the API's newest-first order.
    open.sort((a, b) => urgencyKey(a, today) - urgencyKey(b, today));
    return { openDebts: open, settledDebts: settled };
  }, [debts, filter]);

  const filteredDebts = showSettled ? [...openDebts, ...settledDebts] : openDebts;

  const filters: { key: FilterKey; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'owed_to_me', label: 'Owed to me' },
    { key: 'owed_by_me', label: 'I owe' },
  ];

  return (
    <SafeAreaViewComponent>
      <ThemedView style={{ flex: 1, paddingHorizontal: 5 }}>
        {loading && <OverlayLoader />}
        <ProfileHeader title="Debts & Loans">
          <AddDebt />
        </ProfileHeader>

        {debts.length > 0 && (
          <View
            style={[
              styles.summaryCard,
              cardSurface(colors),
            ]}>
            <View style={styles.summaryRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.summaryLabel, { color: colors.description }]}>
                  Owed to you
                </Text>
                <Text style={[styles.summaryValue, { color: colors.income }]}>
                  {formatToCurrency(summary.owedToMe)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.summaryLabel, { color: colors.description }]}>You owe</Text>
                <Text style={[styles.summaryValue, { color: colors.expense }]}>
                  {formatToCurrency(summary.iOwe)}
                </Text>
              </View>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text style={[styles.summaryLabel, { color: colors.description }]}>Net</Text>
                <Text style={[styles.summaryValue, { color: colors.title }]}>
                  {summary.net < 0 ? '-' : ''}
                  {formatToCurrency(Math.abs(summary.net))}
                </Text>
              </View>
            </View>
            {summary.overdue > 0 && (
              <Text style={[styles.overdueText, { color: colors.expense }]}>
                {summary.overdue} overdue
              </Text>
            )}
          </View>
        )}

        <View style={styles.filterRow}>
          {filters.map((f) => {
            const active = filter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.primary : colors.inputColor,
                    borderColor: colors.inputBorder,
                  },
                ]}
                onPress={() => setFilter(f.key)}>
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? colors.onPrimary : colors.description },
                  ]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <FlatList
          bounces={false}
          showsVerticalScrollIndicator={false}
          data={filteredDebts}
          contentContainerStyle={{ paddingBottom: 50, paddingTop: 10, paddingHorizontal: 15 }}
          ItemSeparatorComponent={() => <Spacer height={10} />}
          ListEmptyComponent={
            error && debts.length === 0 ? (
              <LoadErrorState what="your debts" onRetry={refetch} />
            ) : settledDebts.length > 0 ? (
              <Emptystate title="All settled up" description="Nothing open here right now." />
            ) : (
              <Emptystate
                title="No debts or loans yet"
                description="Track money you've lent or borrowed and log repayments over time."
              />
            )
          }
          ListFooterComponent={
            settledDebts.length > 0 ? (
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.settledToggle}
                onPress={() => setShowSettled((v) => !v)}>
                <Text style={[styles.filterChipText, { color: colors.primary }]}>
                  {showSettled ? 'Hide settled' : `Show settled (${settledDebts.length})`}
                </Text>
              </TouchableOpacity>
            ) : null
          }
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <DebtCard debt={item} onPress={() => router.push(`/debts/${item.exp_dt_id}`)} />
          )}
          keyExtractor={(item) => item.exp_dt_id}
        />
      </ThemedView>
    </SafeAreaViewComponent>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginHorizontal: 15,
    marginTop: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  summaryValue: {
    fontSize: FontSize.md,
    fontFamily: 'Inter-600',
    marginTop: 2,
  },
  overdueText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
    marginTop: 10,
  },
  settledToggle: {
    alignSelf: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 15,
    marginTop: 10,
  },
  filterChip: {
    borderWidth: 1,
    borderRadius: 24,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  filterChipText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
});
