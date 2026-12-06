import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { ThemedView } from '@/components/ThemedView';
import SafeAreaViewComponent from '@/components/SafeAreaView';
import ProfileHeader from '@/components/ProfileHeader';
import { Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import CustomSwitch from '@/components/Switch';
import SettingsRow from '@/components/SettingsRow';
import TimePickerPaperWithButton from '@/components/TimePickerPaperWithButton';
import { getAsyncValue, setAsyncValue } from '@/utils/functions';
import CurrencyModal from '@/components/CurrencyModal';
import DefaultTransactionModal from '@/components/DefaultTransactionModal';
import DefaultGroupingModal from '@/components/DefaultGroupingModal';
import DeleteAccount from '@/components/DeleteAccount';
import { useGetUserData } from '@/hooks/useUserStore';
import { useReminderSettings } from '@/hooks/useReminder';
import { useConfirm } from '@/hooks/useConfirm';
import ThemeToggle from '@/components/ThemeToggle';
import { useThemeContext } from '@/contexts/ThemedContext';
import { FontSize } from '@/utils/Typography';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ModalCard from '@/components/ModalCard';
import PinSetupModal, { PinSetupMode } from '@/components/PinSetupModal';
import { showToast } from '@/components/ToastMessage';
import { useAppLock } from '@/contexts/AppLockContext';
import { LOCK_TIMEOUT_OPTIONS } from '@/lib/appLock';
import { cardSurface } from '@/utils/cardSurface';
import {
  DEFAULT_DEBT_REMINDER_TIME,
  getDebtReminderTime,
  setDebtReminderTime,
  syncDebtReminders,
} from '@/utils/debtReminders';

type GeneralSettings = { currency: string; grouping: string; d_transaction: string };

// "2.1.0", and which over-the-air update is running ("Built-in" when none).
const APP_VERSION = Constants.expoConfig?.version ?? '';
const UPDATE_LABEL = Updates.isEmbeddedLaunch
  ? 'Built-in'
  : [Updates.updateId?.slice(0, 8), Updates.channel].filter(Boolean).join(' · ');

function Section({
  label,
  footer,
  children,
}: {
  label: string;
  footer?: string;
  children: React.ReactNode;
}) {
  const { colors } = useThemeContext();
  return (
    <View>
      <Text style={[styles.sectionLabel, { color: colors.description }]} accessibilityRole="header">
        {label}
      </Text>
      <View style={[styles.section, cardSurface(colors)]}>{children}</View>
      {!!footer && <Text style={[styles.footer, { color: colors.description }]}>{footer}</Text>}
    </View>
  );
}

export default function Setting() {
  const { colors } = useThemeContext();
  const queryClient = useQueryClient();
  const { confirm, confirmModal } = useConfirm();
  const { enabled, time, scheduleNotification, disableNotification } = useReminderSettings();
  const [showBalance, setShowBalance] = useState(false);
  const [carryBalance, setCarryBalance] = useState(false);
  const [showNetWorth, setShowNetWorth] = useState(false);
  const [ttime, setTtime] = useState(false);
  const [generalSettings, setGeneralSettings] = useState<GeneralSettings>({
    currency: '',
    grouping: '',
    d_transaction: '',
  });
  const { user, refetch } = useGetUserData();
  const appLock = useAppLock();
  const [pinMode, setPinMode] = useState<PinSetupMode | null>(null);
  const [timeoutPickerVisible, setTimeoutPickerVisible] = useState(false);
  const timeoutLabel = LOCK_TIMEOUT_OPTIONS.find((o) => o.ms === appLock.timeoutMs)?.label ?? '';

  const { data: debtReminderTime = DEFAULT_DEBT_REMINDER_TIME } = useQuery({
    queryKey: ['debtReminderTime'],
    queryFn: getDebtReminderTime,
  });

  const updateSettingPreference = useCallback(async (name: string, value: boolean | string) => {
    // Functional updates: each change keeps the others' latest values (this
    // callback is created once, so reading generalSettings here would be stale).
    const setGeneral = (key: keyof GeneralSettings) => {
      if (typeof value === 'string') setGeneralSettings((prev) => ({ ...prev, [key]: value }));
    };
    switch (name) {
      case 'balance':
        setShowBalance(value as boolean);
        break;
      case 'over-balance':
        setCarryBalance(value as boolean);
        break;
      case 'net-worth':
        setShowNetWorth(value as boolean);
        break;
      case 'tt-time':
        setTtime(value as boolean);
        break;
      case 'currency':
        setGeneral('currency');
        await AsyncStorage.setItem('currency', String(value));
        break;
      case 'grouping':
        setGeneral('grouping');
        break;
      case 'd_transaction':
        setGeneral('d_transaction');
        break;
    }
    if (name !== 'currency') setAsyncValue(name, JSON.stringify(value));
  }, []);

  useEffect(() => {
    const getValuesFromStore = async () => {
      const balance = await getAsyncValue('balance');
      const overBalance = await getAsyncValue('over-balance');
      const netWorth = await getAsyncValue('net-worth');
      const ttTime = await getAsyncValue('tt-time');
      const currency = await AsyncStorage.getItem('currency');
      const grouping = await getAsyncValue('grouping');
      const d_transaction = await getAsyncValue('d_transaction');
      if (balance) setShowBalance(JSON.parse(balance));
      if (overBalance) setCarryBalance(JSON.parse(overBalance));
      if (netWorth) setShowNetWorth(JSON.parse(netWorth));
      if (ttTime) setTtime(JSON.parse(ttTime));
      if (currency) {
        setGeneralSettings((prev) => ({
          ...prev,
          currency: user?.exp_us_currency ? user?.exp_us_currency : currency,
        }));
      }
      if (grouping) {
        setGeneralSettings((prev) => ({ ...prev, grouping: JSON.parse(grouping) || '' }));
      }
      if (d_transaction) {
        setGeneralSettings((prev) => ({
          ...prev,
          d_transaction: JSON.parse(d_transaction) || '',
        }));
      }
    };
    getValuesFromStore();
  }, [user]);

  // Notifications blocked for the app: say so and offer the way to fix it,
  // instead of the switch silently flicking back off.
  const explainNotificationsOff = async () => {
    const open = await confirm({
      title: 'Notifications are off',
      message: 'Turn on notifications for Expensify in your phone settings to get reminders.',
      confirmText: 'Open settings',
      cancelText: 'Not now',
    });
    if (open) Linking.openSettings();
  };

  const setDailyReminder = async (value?: string) => {
    const result = await scheduleNotification(value);
    if (result === 'denied') explainNotificationsOff();
  };

  const changeDebtReminderTime = async (value: string) => {
    if (!value || value === debtReminderTime) return;
    queryClient.setQueryData(['debtReminderTime'], value);
    await setDebtReminderTime(value);
    await syncDebtReminders();
    showToast({
      text1: `Debt reminders will come at ${value}`,
      type: 'success',
      position: 'bottom',
    });
  };

  const icon = (node: React.ReactElement<{ color?: string; size?: number }>) =>
    React.cloneElement(node, { color: colors.primary, size: 17 });

  return (
    <SafeAreaViewComponent>
      <>
        <ScrollView showsVerticalScrollIndicator={false}>
          <ThemedView style={styles.content}>
            <>
              <ProfileHeader title="Settings" paddingHorizontal={false} />

              <View style={styles.sections}>
                <Section label="General">
                  <CurrencyModal
                    currency={generalSettings?.currency}
                    refetch={refetch}
                    updateSettings={updateSettingPreference}
                    noCard
                  />
                  <DefaultTransactionModal
                    transaction_type={Number(generalSettings?.d_transaction)}
                    label={Number(generalSettings?.d_transaction) === 2 ? 'Income' : 'Expense'}
                    refetch={refetch}
                    updateSettings={updateSettingPreference}
                    noCard
                    topDivider
                  />
                  <DefaultGroupingModal
                    grouping={generalSettings?.grouping}
                    refetch={refetch}
                    updateSettings={updateSettingPreference}
                    noCard
                    topDivider
                  />
                </Section>

                <Section
                  label="Home screen"
                  footer="Carry over adds what's left from the previous period to your balance.">
                  <SettingsRow
                    icon={icon(<MaterialIcons name="visibility-off" />)}
                    title="Hide balance"
                    noCard
                    right={
                      <CustomSwitch
                        accessibilityLabel="Hide balance"
                        value={showBalance}
                        onChange={(value) => updateSettingPreference('balance', value)}
                      />
                    }
                  />
                  <SettingsRow
                    icon={icon(<MaterialCommunityIcons name="calendar-arrow-right" />)}
                    title="Carry over balance"
                    noCard
                    topDivider
                    right={
                      <CustomSwitch
                        accessibilityLabel="Carry over balance"
                        value={carryBalance}
                        onChange={(value) => updateSettingPreference('over-balance', value)}
                      />
                    }
                  />
                  <SettingsRow
                    icon={icon(<MaterialCommunityIcons name="chart-line" />)}
                    title="Show net worth"
                    noCard
                    topDivider
                    right={
                      <CustomSwitch
                        accessibilityLabel="Show net worth"
                        value={showNetWorth}
                        onChange={(value) => updateSettingPreference('net-worth', value)}
                      />
                    }
                  />
                  <SettingsRow
                    icon={icon(<Ionicons name="time-outline" />)}
                    title="Show transaction time"
                    noCard
                    topDivider
                    right={
                      <CustomSwitch
                        accessibilityLabel="Show transaction time"
                        value={ttime}
                        onChange={(value) => updateSettingPreference('tt-time', value)}
                      />
                    }
                  />
                </Section>

                <Section label="Notifications">
                  <SettingsRow
                    icon={icon(<MaterialIcons name="notifications-none" />)}
                    title="Daily reminder"
                    subtitle={enabled ? undefined : 'A nudge to log the day’s spending'}
                    noCard
                    right={
                      <CustomSwitch
                        accessibilityLabel="Daily reminder"
                        value={enabled}
                        onChange={(value) => (value ? setDailyReminder() : disableNotification())}
                      />
                    }
                  />
                  {enabled && (
                    <SettingsRow
                      icon={icon(<MaterialIcons name="access-time" />)}
                      title="Reminder time"
                      noCard
                      topDivider
                      right={<TimePickerPaperWithButton value={time} onChange={setDailyReminder} />}
                    />
                  )}
                  <SettingsRow
                    icon={icon(<MaterialIcons name="handshake" />)}
                    title="Debt reminders"
                    subtitle="Before, on and after due dates"
                    noCard
                    topDivider
                    right={
                      <TimePickerPaperWithButton
                        value={debtReminderTime}
                        onChange={changeDebtReminderTime}
                      />
                    }
                  />
                </Section>

                <Section label="Security">
                  <SettingsRow
                    icon={icon(<MaterialIcons name="lock-outline" />)}
                    title="App lock"
                    noCard
                    right={
                      <CustomSwitch
                        accessibilityLabel="App lock"
                        value={appLock.enabled}
                        onChange={(value) => setPinMode(value ? 'enable' : 'disable')}
                      />
                    }
                  />
                  {appLock.enabled && (
                    <>
                      <SettingsRow
                        icon={icon(<MaterialIcons name="timer" />)}
                        title="Lock again after"
                        value={timeoutLabel}
                        noCard
                        topDivider
                        onPress={() => setTimeoutPickerVisible(true)}
                      />
                      <SettingsRow
                        icon={icon(<MaterialIcons name="password" />)}
                        title="Change PIN"
                        noCard
                        topDivider
                        onPress={() => setPinMode('change')}
                      />
                    </>
                  )}
                </Section>

                <Section label="Appearance">
                  <ThemeToggle />
                </Section>

                <Section label="About">
                  <SettingsRow
                    icon={icon(<MaterialIcons name="info-outline" />)}
                    title="Version"
                    value={APP_VERSION}
                    noCard
                  />
                  <SettingsRow
                    icon={icon(<MaterialIcons name="system-update" />)}
                    title="Update"
                    value={UPDATE_LABEL || 'Built-in'}
                    noCard
                    topDivider
                  />
                </Section>

                <Section label="Account">
                  <DeleteAccount />
                </Section>
              </View>
            </>
          </ThemedView>
        </ScrollView>

        <PinSetupModal mode={pinMode} onClose={() => setPinMode(null)} />
        <ModalCard
          visible={timeoutPickerVisible}
          onClose={() => setTimeoutPickerVisible(false)}
          title="Lock again">
          <Text style={{ color: colors.description, fontFamily: 'Inter-500', marginBottom: 8 }}>
            The app always asks for the PIN when it starts. Choose how long it can stay in the
            background before asking again.
          </Text>
          {LOCK_TIMEOUT_OPTIONS.map((option) => {
            const selected = option.ms === appLock.timeoutMs;
            return (
              <TouchableOpacity
                key={option.ms}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={styles.optionRow}
                onPress={() => {
                  appLock.changeTimeout(option.ms);
                  setTimeoutPickerVisible(false);
                }}>
                <Text
                  style={{
                    color: colors.title,
                    fontFamily: selected ? 'Inter-600' : 'Inter-500',
                    fontSize: FontSize.base,
                  }}>
                  {option.label}
                </Text>
                {selected && <MaterialIcons name="check" size={20} color={colors.primary} />}
              </TouchableOpacity>
            );
          })}
        </ModalCard>
        {confirmModal}
      </>
    </SafeAreaViewComponent>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingBottom: 40,
    paddingHorizontal: 16,
  },
  sections: {
    marginTop: 6,
  },
  // Same as the Profile screen's section labels.
  sectionLabel: {
    fontSize: 11,
    fontFamily: 'Inter-600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    paddingTop: 18,
    paddingBottom: 8,
    paddingHorizontal: 4,
  },
  section: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  footer: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
    paddingTop: 8,
    paddingHorizontal: 4,
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
  },
});
