import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import SafeAreaViewComponent from '@/components/SafeAreaView';
import { ThemedView } from '@/components/ThemedView';
import ProfileHeader from '@/components/ProfileHeader';
import ModalCard from '@/components/ModalCard';
import RowInput from '@/components/RowInput';
import RowDatePicker from '@/components/RowDatePicker';
import RowSelectInput from '@/components/RowSelectInput';
import Spacer from '@/components/Spacer';
import AddGoal from '@/components/AddGoal';
import BudgetRing from '@/components/BudgetRing';
import Emptystate from '@/components/Emptystate';
import { describeGoalStatus, goalRingColor } from '@/components/GoalCard';
import { showToast } from '@/components/ToastMessage';
import {
  useGoal,
  useAddGoalContribution,
  useDeleteGoal,
  useDeleteGoalContribution,
} from '@/hooks/useGoals';
import { useBankAccounts } from '@/hooks/useBankAccountOperation';
import { useThemeContext } from '@/contexts/ThemedContext';
import { useConfirm } from '@/hooks/useConfirm';
import { getApiErrorMessage } from '@/lib/apiClient';
import { formatToCurrency } from '@/utils/formatter';
import { getAppCurrency } from '@/utils/functions';
import { getGoalProgress } from '@/utils/goalProgress';
import { FontSize } from '@/utils/Typography';

const contributionSchema = z.object({
  amount: z.string().refine((val) => /^(\d+)(\.\d{1,2})?$/.test(val) && parseFloat(val) > 0, {
    message: 'Please enter a valid amount',
  }),
  date: z.string().min(1, { message: 'Choose a date' }),
  accountId: z.string().optional(),
  note: z.string().trim().optional(),
});

type ContributionForm = z.infer<typeof contributionSchema>;
type Mode = 'add' | 'withdraw';

export default function GoalDetail() {
  const { confirm, confirmModal } = useConfirm();
  const { colors } = useThemeContext();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { goal, loading } = useGoal(id);
  const { accounts } = useBankAccounts();
  const { mutateAsync: deleteGoal, isPending: isDeleting } = useDeleteGoal();
  const { mutateAsync: addContribution, isPending: isSaving } = useAddGoalContribution();
  const { mutateAsync: deleteContribution } = useDeleteGoalContribution();

  const [mode, setMode] = useState<Mode | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<ContributionForm>({
    defaultValues: { amount: '', date: '', accountId: '', note: '' },
    resolver: zodResolver(contributionSchema),
  });

  const openModal = (next: Mode) => {
    const primary = accounts.find((a) => a.exp_ba_is_primary);
    reset({
      amount: '',
      date: format(new Date(), 'yyyy-MM-dd'),
      accountId: primary?.exp_ba_id ?? '',
      note: '',
    });
    setMode(next);
  };

  const handleDelete = async () => {
    if (!goal) return;
    const ok = await confirm({
      title: 'Delete this goal?',
      message:
        'This removes the goal and its contribution history. Account balances are not affected.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      destructive: true,
    });
    if (!ok) return;
    deleteGoal(goal.exp_gl_id)
      .then(() => {
        showToast({ text1: 'Goal removed', type: 'success', position: 'bottom' });
        router.back();
      })
      .catch((err) =>
        showToast({
          text1: getApiErrorMessage(err, 'Server Error'),
          type: 'error',
          position: 'bottom',
        }),
      );
  };

  const onSubmit = (data: ContributionForm) => {
    if (!goal || !mode) return;
    if (mode === 'withdraw' && Number(data.amount) > goal.savedAmount) {
      showToast({
        text1: `You can withdraw at most ${formatToCurrency(goal.savedAmount)}`,
        type: 'error',
        position: 'bottom',
      });
      return;
    }
    addContribution({
      goalId: goal.exp_gl_id,
      data: {
        exp_gc_amount: mode === 'withdraw' ? `-${data.amount}` : data.amount,
        exp_gc_date: data.date,
        exp_gc_account_id: data.accountId || null,
        exp_gc_note: data.note || null,
      },
    })
      .then(() => {
        showToast({
          text1: mode === 'withdraw' ? 'Withdrawal logged' : 'Money added to goal',
          type: 'success',
          position: 'bottom',
        });
        setMode(null);
      })
      .catch((err) =>
        showToast({
          text1: getApiErrorMessage(err, 'Server Error'),
          type: 'error',
          position: 'bottom',
        }),
      );
  };

  const handleDeleteContribution = async (contributionId: string) => {
    if (!goal) return;
    const ok = await confirm({
      title: 'Remove this entry?',
      message: 'The saved total will be recalculated without it.',
      confirmText: 'Remove',
      cancelText: 'Cancel',
      destructive: true,
    });
    if (!ok) return;
    deleteContribution({ goalId: goal.exp_gl_id, contributionId }).catch((err) =>
      showToast({
        text1: getApiErrorMessage(err, 'Server Error'),
        type: 'error',
        position: 'bottom',
      }),
    );
  };

  if (loading || !goal) {
    return (
      <SafeAreaViewComponent edges={['top']}>
        <ThemedView style={styles.container}>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        </ThemedView>
      </SafeAreaViewComponent>
    );
  }

  // Contributions come newest first; the oldest date drives the pace.
  const firstContributionDate = goal.contributions.length
    ? goal.contributions[goal.contributions.length - 1].exp_gc_date
    : null;
  const progress = getGoalProgress({
    target: Number(goal.exp_gl_target_amount),
    saved: goal.savedAmount,
    targetDate: goal.exp_gl_target_date,
    firstContributionDate,
  });
  const status = describeGoalStatus(progress, colors);
  const ringColor = goalRingColor(progress, colors);
  const iconName =
    (goal.exp_gl_icon as React.ComponentProps<typeof MaterialIcons>['name']) || 'savings';

  const stats: { label: string; value: string }[] = [
    { label: 'Remaining', value: formatToCurrency(progress.remaining) },
    {
      label: 'Avg / month',
      value: progress.monthlyPace ? formatToCurrency(progress.monthlyPace) : '—',
    },
  ];
  if (progress.neededPerMonth != null) {
    stats.push({ label: 'Needed / month', value: formatToCurrency(progress.neededPerMonth) });
  }
  if (progress.projectedDate) {
    stats.push({ label: 'Projected', value: format(progress.projectedDate, 'MMM yyyy') });
  }

  return (
    <SafeAreaViewComponent edges={['top']}>
      <ThemedView style={styles.container}>
        <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
          <ProfileHeader title="Goal" paddingHorizontal={false}>
            <View style={{ gap: 20, flexDirection: 'row', alignItems: 'center' }}>
              <AddGoal goal={goal} />
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Delete goal"
                style={[styles.iconButton, { backgroundColor: `${colors.expense}1A` }]}
                onPress={handleDelete}
                disabled={isDeleting}>
                <MaterialIcons name="delete-forever" size={20} color={colors.expense} />
              </TouchableOpacity>
            </View>
          </ProfileHeader>
        </View>

        <FlatList
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
          data={goal.contributions}
          keyExtractor={(item) => item.exp_gc_id}
          ListHeaderComponent={
            <View>
              <View
                style={[
                  styles.summaryCard,
                  { backgroundColor: colors.inputColor, borderColor: colors.inputBorder },
                ]}>
                <BudgetRing
                  size={150}
                  strokeWidth={12}
                  percentage={progress.percentage}
                  color={ringColor}
                  trackColor={colors.barBackground}>
                  <MaterialIcons name={iconName} size={22} color={ringColor} />
                  <Text style={[styles.ringPercent, { color: colors.title }]}>
                    {Math.round(progress.percentage)}%
                  </Text>
                </BudgetRing>

                <Spacer height={12} />
                <Text style={[styles.goalName, { color: colors.title }]}>{goal.exp_gl_name}</Text>
                <Text style={[styles.subText, { color: colors.description }]}>
                  <Text style={{ color: colors.title, fontFamily: 'Inter-700' }}>
                    {formatToCurrency(progress.saved)}
                  </Text>{' '}
                  of {formatToCurrency(progress.target)}
                  {!!goal.exp_gl_target_date &&
                    ` • by ${format(parseISO(goal.exp_gl_target_date), 'do MMM yyyy')}`}
                </Text>
                <Text style={[styles.status, { color: status.color }]}>{status.text}</Text>

                <View style={[styles.statsGrid, { borderTopColor: colors.inputBorder }]}>
                  {stats.map((s) => (
                    <View key={s.label} style={styles.stat}>
                      <Text style={[styles.statLabel, { color: colors.description }]}>
                        {s.label}
                      </Text>
                      <Text style={[styles.statValue, { color: colors.title }]}>{s.value}</Text>
                    </View>
                  ))}
                </View>

                {!!goal.exp_gl_note && (
                  <Text style={[styles.noteText, { color: colors.description }]}>
                    {goal.exp_gl_note}
                  </Text>
                )}
              </View>

              <Spacer height={16} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  style={[styles.button, { flex: 1, backgroundColor: colors.primary }]}
                  onPress={() => openModal('add')}>
                  <Text style={[styles.buttonText, { color: colors.onPrimary }]}>Add money</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.button,
                    { flex: 1, borderWidth: 1, borderColor: colors.inputBorder },
                    progress.saved <= 0 && styles.disable,
                  ]}
                  disabled={progress.saved <= 0}
                  onPress={() => openModal('withdraw')}>
                  <Text style={[styles.buttonText, { color: colors.title }]}>Withdraw</Text>
                </TouchableOpacity>
              </View>

              <Spacer height={20} />
              <Text style={[styles.sectionLabel, { color: colors.description }]}>History</Text>
              <Spacer height={6} />
            </View>
          }
          ListEmptyComponent={
            <Emptystate
              title="Nothing saved yet"
              description="Tap “Add money” each time you set some aside for this goal."
            />
          }
          renderItem={({ item }) => {
            const amount = Number(item.exp_gc_amount);
            const isWithdrawal = amount < 0;
            return (
              <View
                style={[
                  styles.historyRow,
                  { backgroundColor: colors.inputColor, borderColor: colors.inputBorder },
                ]}>
                <View
                  style={[
                    styles.historyIcon,
                    {
                      backgroundColor: isWithdrawal ? `${colors.expense}1A` : `${colors.income}1A`,
                    },
                  ]}>
                  <Feather
                    name={isWithdrawal ? 'arrow-up-right' : 'arrow-down-left'}
                    size={15}
                    color={isWithdrawal ? colors.expense : colors.income}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.historyAmount, { color: colors.title }]}>
                    {isWithdrawal ? '−' : '+'}
                    {formatToCurrency(Math.abs(amount))}
                  </Text>
                  <Text style={[styles.subText, { color: colors.description }]} numberOfLines={1}>
                    {format(parseISO(item.exp_gc_date), 'do MMM yyyy')}
                    {!!item.account_name && ` • ${item.account_name}`}
                    {!!item.exp_gc_note && ` • ${item.exp_gc_note}`}
                  </Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Delete entry"
                  onPress={() => handleDeleteContribution(item.exp_gc_id)}
                  hitSlop={10}>
                  <Feather name="trash-2" size={16} color={colors.description} />
                </TouchableOpacity>
              </View>
            );
          }}
          ItemSeparatorComponent={() => <Spacer height={8} />}
        />

        <ModalCard
          visible={mode !== null}
          onClose={() => setMode(null)}
          title={mode === 'withdraw' ? 'Withdraw from goal' : 'Add money'}
          closeDisabled={isSaving}>
          <Controller
            control={control}
            name="amount"
            render={({ field }) => (
              <RowInput
                icon={
                  <Text style={[styles.rowGlyph, { color: colors.primary }]}>
                    {getAppCurrency()}
                  </Text>
                }
                label="Amount"
                value={field.value}
                placeholder="Amount"
                keyboardType="numeric"
                onBlur={field.onBlur}
                onChangeText={field.onChange}
                error={errors.amount?.message}
                style={{ color: colors.primary, fontSize: FontSize.xxl }}
                cursorColor={colors.primary}
                selectionColor={colors.primary + '40'}
              />
            )}
          />
          <Controller
            control={control}
            name="date"
            render={({ field }) => (
              <RowDatePicker
                value={field.value}
                onBlur={field.onBlur}
                onChange={(date) => field.onChange(date)}
                label="Date"
                placeholder="Select date"
                error={errors.date?.message}
              />
            )}
          />
          {accounts.length > 0 && (
            <Controller
              control={control}
              name="accountId"
              render={({ field }) => (
                <RowSelectInput
                  icon={<MaterialIcons name="account-balance" size={17} color={colors.primary} />}
                  label={mode === 'withdraw' ? 'Back to' : 'From account'}
                  sheetTitle="Account"
                  value={field.value ?? ''}
                  options={[
                    { key: '', value: 'Not specified' },
                    ...accounts.map((a) => ({ key: a.exp_ba_id, value: a.exp_ba_name })),
                  ]}
                  onChange={(key) => field.onChange(String(key))}
                  placeholder="Optional"
                />
              )}
            />
          )}
          <Controller
            control={control}
            name="note"
            render={({ field }) => (
              <RowInput
                icon={
                  <MaterialCommunityIcons
                    name="note-text-outline"
                    size={18}
                    color={colors.primary}
                  />
                }
                label="Note"
                value={field.value ?? ''}
                placeholder="Optional note"
                keyboardType="default"
                autoCapitalize="none"
                autoComplete="off"
                onBlur={field.onBlur}
                onChangeText={field.onChange}
                showDivider={false}
              />
            )}
          />
          <Text style={[styles.hint, { color: colors.description }]}>
            This only tracks the goal. Your account balance doesn’t change.
          </Text>
          <Spacer height={16} />
          <TouchableOpacity
            style={[styles.button, { backgroundColor: colors.primary }, isSaving && styles.disable]}
            disabled={isSaving}
            onPress={handleSubmit(onSubmit)}>
            {isSaving ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={[styles.buttonText, { color: colors.onPrimary }]}>Save</Text>
            )}
          </TouchableOpacity>
        </ModalCard>

        {confirmModal}
      </ThemedView>
    </SafeAreaViewComponent>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
  },
  ringPercent: { fontSize: 24, fontFamily: 'Inter-700', marginTop: 2 },
  goalName: { fontSize: FontSize.lg, fontFamily: 'Inter-700', textAlign: 'center' },
  subText: { fontSize: FontSize.sm, fontFamily: 'Inter-500', marginTop: 3, textAlign: 'center' },
  status: { fontSize: FontSize.sm, fontFamily: 'Inter-600', marginTop: 6 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignSelf: 'stretch',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    rowGap: 12,
  },
  stat: { width: '50%', alignItems: 'center' },
  statLabel: {
    fontSize: FontSize.xs,
    fontFamily: 'Inter-600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  statValue: { fontSize: FontSize.base, fontFamily: 'Inter-700', marginTop: 2 },
  noteText: { fontSize: FontSize.sm, fontFamily: 'Inter-400', marginTop: 12, alignSelf: 'stretch' },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingVertical: 12,
  },
  buttonText: { fontSize: FontSize.base, fontFamily: 'Inter-600' },
  disable: { opacity: 0.5 },
  sectionLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  historyIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyAmount: { fontSize: FontSize.base, fontFamily: 'Inter-600' },
  rowGlyph: { fontSize: FontSize.base, fontFamily: 'Inter-700' },
  hint: { fontSize: FontSize.xs, fontFamily: 'Inter-500', marginTop: 10 },
});
