import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ThemedView } from '@/components/ThemedView';
import SafeAreaViewComponent from '@/components/SafeAreaView';
import ProfileHeader from '@/components/ProfileHeader';
import { Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import Spacer from '@/components/Spacer';
import CustomSwitch from '@/components/Switch';
import SettingsRow from '@/components/SettingsRow';
import TimePickerPaperWithButton from '@/components/TimePickerPaperWithButton';
import { getAsyncValue, setAsyncValue } from '@/utils/functions';
import CurrencyModal from '@/components/CurrencyModal';
import DefaultTransactionModal from '@/components/DefaultTransactionModal';
import DefaultGroupingModal from '@/components/DefaultGroupingModal';
import { useGetUserData } from '@/hooks/useUserStore';
import { useReminderSettings } from '@/hooks/useReminder';
import ThemeToggle from '@/components/ThemeToggle';
import { useThemeContext } from '@/contexts/ThemedContext';
import { FontSize } from '@/utils/Typography';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ModalCard from '@/components/ModalCard';
import PinSetupModal, { PinSetupMode } from '@/components/PinSetupModal';
import { useAppLock } from '@/contexts/AppLockContext';
import { LOCK_TIMEOUT_OPTIONS } from '@/lib/appLock';

export default function Setting() {
  const { colors } = useThemeContext();
  const { enabled, time, scheduleNotification, disableNotification } = useReminderSettings();
  const [showBalance, setShowBalance] = useState(false);
  const [carryBalance, setCarryBalance] = useState(false);
  const [showNetWorth, setShowNetWorth] = useState(false);
  const [generalSettings, setGeneralSettings] = useState<{
    currency: string;
    grouping: string;
    d_transaction: string;
  }>({
    currency: '',
    grouping: '',
    d_transaction: '',
  });
  const [ttime, setTtime] = useState(false);
  const { user, refetch } = useGetUserData();
  const appLock = useAppLock();
  const [pinMode, setPinMode] = useState<PinSetupMode | null>(null);
  const [timeoutPickerVisible, setTimeoutPickerVisible] = useState(false);
  const timeoutLabel = LOCK_TIMEOUT_OPTIONS.find((o) => o.ms === appLock.timeoutMs)?.label ?? '';

  const updateSettingPreference = useCallback(async (name: string, value: boolean | string) => {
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
        if (typeof value === 'string')
          setGeneralSettings({
            ...generalSettings,
            currency: value,
          });
        await AsyncStorage.setItem('currency', String(value));
        break;
      case 'grouping':
        if (typeof value === 'string')
          setGeneralSettings({
            ...generalSettings,
            grouping: value,
          });
        break;
      case 'd_transaction':
        if (typeof value === 'string')
          setGeneralSettings({
            ...generalSettings,
            d_transaction: value,
          });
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
      if (balance) {
        setShowBalance(JSON.parse(balance));
      }
      if (overBalance) {
        setCarryBalance(JSON.parse(overBalance));
      }
      if (netWorth) {
        setShowNetWorth(JSON.parse(netWorth));
      }
      if (ttTime) {
        setTtime(JSON.parse(ttTime));
      }
      if (currency) {
        setGeneralSettings((prev) => ({
          ...prev,
          currency: user?.exp_us_currency ? user?.exp_us_currency : currency ? currency : '',
        }));
      }
      if (grouping) {
        setGeneralSettings((prev) => ({
          ...prev,
          grouping: JSON.parse(grouping) ? JSON.parse(grouping) : '',
        }));
      }
      if (d_transaction) {
        setGeneralSettings((prev) => ({
          ...prev,
          d_transaction: JSON.parse(d_transaction) ? JSON.parse(d_transaction) : '',
        }));
      }
    };
    getValuesFromStore();
  }, [user]);

  return (
    <KeyboardAvoidingView
      {...(Platform.OS === 'ios' ? { behavior: 'padding' } : {})}
      style={{ flex: 1 }}>
      <SafeAreaViewComponent>
        <>
          <ScrollView bounces={false} showsVerticalScrollIndicator={false}>
            <ThemedView
              style={{
                flex: 1,
                paddingBottom: 40,
                paddingHorizontal: 20,
              }}>
              <ProfileHeader title="Settings" paddingHorizontal={false} />
              <Spacer height={20} />
              <View style={{ gap: 22 }}>
                {/* Appearance Section */}
                <View>
                  <Text style={[styles.sectionLabel, { color: colors.description }]}>
                    Appearance
                  </Text>
                  <View
                    style={[
                      styles.section,
                      { backgroundColor: colors.cardBg, borderColor: colors.borderColor },
                    ]}>
                    <ThemeToggle noCard />
                  </View>
                </View>

                {/* General Section */}
                <View>
                  <Text style={[styles.sectionLabel, { color: colors.description }]}>General</Text>
                  <View
                    style={[
                      styles.section,
                      { backgroundColor: colors.cardBg, borderColor: colors.borderColor },
                    ]}>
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
                  </View>
                </View>

                {/* Security Section */}
                <View>
                  <Text style={[styles.sectionLabel, { color: colors.description }]}>Security</Text>
                  <View
                    style={[
                      styles.section,
                      { backgroundColor: colors.cardBg, borderColor: colors.borderColor },
                    ]}>
                    <SettingsRow
                      icon={<MaterialIcons name="lock-outline" size={18} color="#6366F1" />}
                      iconBg="#6366F11A"
                      title="App Lock"
                      subtitle={
                        appLock.enabled
                          ? 'PIN required when you open the app'
                          : 'Require a PIN to open the app'
                      }
                      noCard
                      right={
                        <CustomSwitch
                          accessibilityLabel="App Lock"
                          value={appLock.enabled}
                          onChange={(value) => setPinMode(value ? 'enable' : 'disable')}
                        />
                      }
                    />
                    {appLock.enabled && (
                      <>
                        <SettingsRow
                          icon={<MaterialIcons name="timer" size={18} color="#6366F1" />}
                          iconBg="#6366F11A"
                          title="Lock Again"
                          subtitle={`${timeoutLabel} in the background`}
                          noCard
                          topDivider
                          onPress={() => setTimeoutPickerVisible(true)}
                        />
                        <SettingsRow
                          icon={<MaterialIcons name="password" size={18} color="#6366F1" />}
                          iconBg="#6366F11A"
                          title="Change PIN"
                          noCard
                          topDivider
                          onPress={() => setPinMode('change')}
                        />
                      </>
                    )}
                  </View>
                </View>

                {/* Reminder Section */}
                <View>
                  <Text style={[styles.sectionLabel, { color: colors.description }]}>Reminder</Text>
                  <View
                    style={[
                      styles.section,
                      { backgroundColor: colors.cardBg, borderColor: colors.borderColor },
                    ]}>
                    <SettingsRow
                      icon={<MaterialIcons name="access-alarm" size={18} color="#F59E0B" />}
                      iconBg="#F59E0B1A"
                      title="Daily Reminder"
                      subtitle={
                        enabled
                          ? `Reminds you daily at ${time}`
                          : 'Get a daily notification to add transactions'
                      }
                      noCard
                      right={
                        <CustomSwitch
                          accessibilityLabel="Daily Reminder"
                          value={enabled}
                          onChange={(value) => {
                            if (value) {
                              scheduleNotification();
                            } else disableNotification();
                          }}
                        />
                      }
                    />
                    {enabled && (
                      <SettingsRow
                        icon={<MaterialIcons name="access-time" size={18} color="#F59E0B" />}
                        iconBg="#F59E0B1A"
                        title="Reminder Time"
                        noCard
                        topDivider
                        right={
                          <TimePickerPaperWithButton
                            value={time}
                            onChange={(value) => {
                              scheduleNotification(value);
                            }}
                          />
                        }
                      />
                    )}
                  </View>
                </View>

                {/* Display Customization Section */}
                <View>
                  <Text style={[styles.sectionLabel, { color: colors.description }]}>
                    Display Customization
                  </Text>
                  <View
                    style={[
                      styles.section,
                      { backgroundColor: colors.cardBg, borderColor: colors.borderColor },
                    ]}>
                    <SettingsRow
                      icon={
                        <MaterialIcons name="account-balance-wallet" size={18} color="#14B8A6" />
                      }
                      iconBg="#14B8A61A"
                      title="Hide Balance"
                      subtitle="Toggle visibility of your total balance"
                      noCard
                      right={
                        <CustomSwitch
                          accessibilityLabel="Hide Balance"
                          value={showBalance}
                          onChange={(value) => {
                            updateSettingPreference('balance', value);
                          }}
                        />
                      }
                    />
                    <SettingsRow
                      icon={
                        <MaterialCommunityIcons
                          name="calendar-arrow-right"
                          size={18}
                          color="#F97316"
                        />
                      }
                      iconBg="#F973161A"
                      title="Carry Over Balance"
                      subtitle="Move unused balance to the next period"
                      noCard
                      topDivider
                      right={
                        <CustomSwitch
                          accessibilityLabel="Carry Over Balance"
                          value={carryBalance}
                          onChange={(value) => {
                            updateSettingPreference('over-balance', value);
                          }}
                        />
                      }
                    />
                    <SettingsRow
                      icon={<MaterialCommunityIcons name="chart-line" size={18} color="#84CC16" />}
                      iconBg="#84CC161A"
                      title="Show Net Worth"
                      subtitle="Display net worth and top spending category on the dashboard"
                      noCard
                      topDivider
                      right={
                        <CustomSwitch
                          accessibilityLabel="Show Net Worth"
                          value={showNetWorth}
                          onChange={(value) => {
                            updateSettingPreference('net-worth', value);
                          }}
                        />
                      }
                    />
                    <SettingsRow
                      icon={<Ionicons name="time-outline" size={18} color="#F43F5E" />}
                      iconBg="#F43F5E1A"
                      title="Show Transaction Time"
                      subtitle="Display the time along with each transaction"
                      noCard
                      topDivider
                      right={
                        <CustomSwitch
                          accessibilityLabel="Show Transaction Time"
                          value={ttime}
                          onChange={(value) => {
                            updateSettingPreference('tt-time', value);
                          }}
                        />
                      }
                    />
                  </View>
                </View>
              </View>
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
        </>
      </SafeAreaViewComponent>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
  },
  section: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
});
