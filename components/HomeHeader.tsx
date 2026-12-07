import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { useThemeContext } from '@/contexts/ThemedContext';
import { useGetUserData } from '@/hooks/useUserStore';
import ModalCard from '@/components/ModalCard';
import ChipSelect from '@/components/ChipSelect';
import GroupingModal from '@/components/GroupingModal';
import MonthSwitcher from '@/components/MonthSwitch';
import UserAvatar from '@/components/UserAvatar';
import ProfileQuickSheet from '@/components/ProfileQuickSheet';
import { BankAccount } from '@/types';

const AVATAR_SIZE = 36;

type DateRangeType = 'daily' | 'weekly' | 'monthly';

interface Props {
  accounts: BankAccount[];
  selectedAccountIds: (string | number)[];
  onSelectAccount: (ids: (string | number)[]) => void;
  grouping: DateRangeType;
  updateGrouping: (value: DateRangeType) => void;
  // Period switcher, shown beside the account chip.
  nextPeriod: () => void;
  prevPeriod: () => void;
  currentPeriod: string;
  currentDate?: Date;
  onSelectDate?: (date: Date) => void;
  switcherDisabled?: boolean;
}

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning!';
  if (hour < 17) return 'Good Afternoon!';
  return 'Good Evening!';
};

const ALL_ACCOUNTS_ID = 'all';

export default function HomeHeader({
  accounts,
  selectedAccountIds,
  onSelectAccount,
  grouping,
  updateGrouping,
  nextPeriod,
  prevPeriod,
  currentPeriod,
  currentDate,
  onSelectDate,
  switcherDisabled,
}: Props) {
  const { colors } = useThemeContext();
  const { user } = useGetUserData();
  const [pickerVisible, setPickerVisible] = useState(false);
  const [quickVisible, setQuickVisible] = useState(false);

  const greeting = useMemo(() => getGreeting(), []);
  const firstName = user?.exp_us_name?.trim().split(' ')[0] || 'there';

  const selectedAccount =
    selectedAccountIds.length === 1
      ? accounts.find((acc) => acc.exp_ba_id === selectedAccountIds[0])
      : undefined;
  const accountLabel = selectedAccount?.exp_ba_name?.trim() || 'All Accounts';

  const accountOptions = useMemo(
    () => [
      { id: ALL_ACCOUNTS_ID, label: 'All Accounts' },
      ...accounts.map((acc) => ({ id: acc.exp_ba_id, label: acc.exp_ba_name })),
    ],
    [accounts],
  );

  const handleSelectAccount = (id: string | number) => {
    onSelectAccount(id === ALL_ACCOUNTS_ID ? [] : [id]);
    setPickerVisible(false);
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.container}>
        <View style={styles.left}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Profile and quick options"
            onPress={() => setQuickVisible(true)}
            hitSlop={4}>
            <UserAvatar size={AVATAR_SIZE} />
          </TouchableOpacity>
          <View style={styles.textBlock}>
            <View style={styles.nameRow}>
              <Text style={[styles.name, { color: colors.title }]} numberOfLines={1}>
                {firstName}
              </Text>
              <Text style={styles.wave}>👋</Text>
            </View>
            <Text style={[styles.greeting, { color: colors.description }]} numberOfLines={1}>
              {greeting}
            </Text>
          </View>
        </View>

        <View style={styles.right}>
          {/* Fixed width: the trigger's inner chip is width '100%', so without one
              it stretches across the header instead of hugging the right edge. */}
          <GroupingModal grouping={grouping} update={updateGrouping} triggerWidth={96} />
        </View>
      </View>

      <View style={styles.metaRow}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Account: ${accountLabel}. Change account`}
          onPress={() => setPickerVisible(true)}
          style={[styles.accountChip, { backgroundColor: `${colors.primary}1A` }]}
          hitSlop={4}>
          <MaterialIcons name="account-balance-wallet" size={14} color={colors.primary} />
          <Text style={[styles.accountChipText, { color: colors.primary }]} numberOfLines={1}>
            {accountLabel}
          </Text>
          <MaterialIcons name="keyboard-arrow-down" size={16} color={colors.primary} />
        </TouchableOpacity>

        <View
          style={[styles.periodWrap, switcherDisabled && { opacity: 0.4 }]}
          pointerEvents={switcherDisabled ? 'none' : 'auto'}>
          <MonthSwitcher
            nextMonth={nextPeriod}
            prevMonth={prevPeriod}
            currentMonth={currentPeriod}
            currentDate={currentDate}
            dateRangeType={grouping}
            onSelectDate={onSelectDate}
            iconSize={20}
            monthFontSize={12}
            rowSpacing={0}
            rangeAlign="flex-end"
          />
        </View>
      </View>

      <ProfileQuickSheet visible={quickVisible} onClose={() => setQuickVisible(false)} />

      <ModalCard
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        presentation="sheet"
        title="Choose Account">
        <ChipSelect
          variant="chip"
          value={selectedAccount?.exp_ba_id ?? ALL_ACCOUNTS_ID}
          options={accountOptions}
          onChange={handleSelectAccount}
        />
      </ModalCard>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 15,
  },
  accountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingVertical: 6,
    paddingLeft: 10,
    paddingRight: 6,
    maxWidth: '50%',
  },
  accountChipText: {
    fontSize: 13,
    fontFamily: 'Inter-600',
    flexShrink: 1,
  },
  periodWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingTop: 5,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  textBlock: {
    flexShrink: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    fontSize: 15,
    fontFamily: 'Inter-600',
    flexShrink: 1,
  },
  wave: {
    fontSize: 14,
  },
  greeting: {
    fontSize: 12,
    fontFamily: 'Inter-400',
    marginTop: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
});
