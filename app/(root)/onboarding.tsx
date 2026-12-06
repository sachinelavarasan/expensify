import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { MaterialIcons } from '@expo/vector-icons';
import Animated, { FadeInRight } from 'react-native-reanimated';

import SafeAreaViewComponent from '@/components/SafeAreaView';
import { ThemedView } from '@/components/ThemedView';
import Input from '@/components/Input';
import CustomSwitch from '@/components/Switch';
import { showToast } from '@/components/ToastMessage';
import { useThemeContext } from '@/contexts/ThemedContext';
import {
  useAddBankAccount,
  useBankAccounts,
  useUpdateBankAccount,
} from '@/hooks/useBankAccountOperation';
import { IExpUser } from '@/types';
import { useUserSettingChanges } from '@/hooks/useSettings';
import { queryKeys as userQueryKeys, useGetUserData } from '@/hooks/useUserStore';
import { getApiErrorMessage } from '@/lib/apiClient';
import { currencyOptions } from '@/utils/common-data';
import { loadCurrencySettings } from '@/utils/functions';
import { FontSize } from '@/utils/Typography';
import { ONBOARDING_DISMISSED_KEY } from '@/utils/onboarding';
import { cardSurface } from '@/utils/cardSurface';

type Step = 0 | 1 | 2;
type IconName = React.ComponentProps<typeof MaterialIcons>['name'];

const ACCOUNT_PRESETS: { label: string; icon: IconName }[] = [
  { label: 'Cash', icon: 'attach-money' },
  { label: 'Bank Account', icon: 'account-balance' },
  { label: 'Credit Card', icon: 'credit-card' },
  { label: 'Wallet', icon: 'account-balance-wallet' },
];

// Same rule as AddAccount's form.
const BALANCE_PATTERN = /^(\d+)(\.\d{1,3})?$/;

/**
 * First-run setup, shown by dashboard/_layout.tsx for a newly signed-up user
 * (exp_us_onboarded === false) or one with no accounts:
 * currency -> first account -> (optional) first transaction.
 * Reuses the settings and account endpoints; the account step edits the
 * default account signup created rather than adding another.
 */
export default function Onboarding() {
  const { colors } = useThemeContext();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, loading: userLoading } = useGetUserData();
  const [rawStep, setStep] = useState<Step>(0);
  // A user who already chose a currency (stored on their profile) never sees
  // the currency step, so onboarding can't overwrite an existing setting.
  const hasCurrency = !!user?.exp_us_currency;
  const step: Step = hasCurrency && rawStep === 0 ? 1 : rawStep;
  const firstStep: Step = hasCurrency ? 1 : 0;
  const totalSteps = hasCurrency ? 2 : 3;

  // Step 1 - currency
  const [currency, setCurrency] = useState<string>('₹');
  const [showSymbol, setShowSymbol] = useState(true);
  const { mutateAsync: saveSetting, isPending: savingCurrency } = useUserSettingChanges();

  // Step 2 - account
  const [accountName, setAccountName] = useState('Cash');
  const [accountIcon, setAccountIcon] = useState<IconName>('attach-money');
  const [balance, setBalance] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const { mutateAsync: addAccount, isPending: addingAccount } = useAddBankAccount();
  const { mutateAsync: updateAccount, isPending: updatingAccount } = useUpdateBankAccount();
  const savingAccount = addingAccount || updatingAccount;
  // Signup creates a default "Main Account". When that's the only account,
  // this step sets it up instead of adding a second one next to it.
  const { accounts } = useBankAccounts();
  const defaultAccount = accounts.length === 1 ? accounts[0] : null;
  const { mutate: saveOnboarded } = useUserSettingChanges();

  // Finishing and skipping both end onboarding for good: the local flag makes
  // it stick immediately (and offline), the cache update stops the dashboard
  // gate from bouncing straight back here, and the server flag makes it stick
  // across devices and reinstalls.
  const markOnboarded = async () => {
    await AsyncStorage.setItem(ONBOARDING_DISMISSED_KEY, '1');
    queryClient.setQueryData<IExpUser>(userQueryKeys.currentuser, (prev) =>
      prev ? { ...prev, exp_us_onboarded: true } : prev,
    );
    saveOnboarded({ exp_us_onboarded: true });
  };

  useEffect(() => {
    AsyncStorage.getItem('currency').then((stored) => stored && setCurrency(stored));
  }, []);

  const skip = async () => {
    await markOnboarded();
    router.replace('/dashboard');
  };

  const finish = async (addFirstTransaction: boolean) => {
    await markOnboarded();
    router.replace('/dashboard');
    if (addFirstTransaction) {
      // Pushed on top of the dashboard so Back/Save land there.
      setTimeout(() => router.push('/transaction?type=1'), 300);
    }
  };

  // Android back: step back within the flow. Once the account exists there's
  // no going back to create another one - back just finishes.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 1 && !hasCurrency) {
        setStep(0);
        return true;
      }
      if (step === 2) {
        finish(false);
        return true;
      }
      return false;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, hasCurrency]);

  const saveCurrency = async () => {
    try {
      await saveSetting({ exp_us_currency: currency });
      await AsyncStorage.setItem('currency', currency);
      // Same encoding CurrencyModal uses ('"1"' / '"0"').
      await AsyncStorage.setItem('show_currency', JSON.stringify(showSymbol ? '1' : '0'));
      await loadCurrencySettings();
      queryClient.invalidateQueries({ queryKey: userQueryKeys.currentuser });
      setStep(1);
    } catch (err) {
      showToast({
        text1: getApiErrorMessage(err, 'Server Error'),
        type: 'error',
        position: 'bottom',
      });
    }
  };

  const saveAccount = async () => {
    const name = accountName.trim();
    const nameError = name.length < 3 ? 'Name should be minimum 3 characters' : null;
    const amountError =
      balance && !BALANCE_PATTERN.test(balance) ? 'Please enter a valid amount' : null;
    setAccountError(nameError);
    setBalanceError(amountError);
    if (nameError || amountError) return;

    try {
      if (defaultAccount) {
        await updateAccount({
          exp_ba_id: defaultAccount.exp_ba_id,
          exp_ba_name: name,
          exp_ba_balance: balance || '0',
          exp_ba_icon: accountIcon,
        });
      } else {
        await addAccount({
          exp_ba_name: name,
          exp_ba_balance: balance || '0',
          exp_ba_icon: accountIcon,
          exp_ba_is_primary: true,
        });
      }
      setStep(2);
    } catch (err) {
      showToast({
        text1: getApiErrorMessage(err, 'Server Error'),
        type: 'error',
        position: 'bottom',
      });
    }
  };

  const firstName = user?.exp_us_name?.trim().split(' ')[0];

  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaViewComponent style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.progressRow}>
            {Array.from({ length: totalSteps }, (_, i) => (
              <View
                key={i}
                style={[
                  styles.progressBar,
                  {
                    backgroundColor: i <= step - firstStep ? colors.primary : colors.borderColor,
                  },
                ]}
              />
            ))}
          </View>
          <Text style={[styles.stepLabel, { color: colors.lighterTitle }]}>
            Step {step - firstStep + 1} of {totalSteps}
          </Text>

          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {step === 0 && userLoading && !user && (
              <ActivityIndicator style={{ marginTop: 48 }} color={colors.primary} />
            )}
            {step === 0 && !(userLoading && !user) && (
              <Animated.View entering={FadeInRight.duration(250)} key="step-0">
                <Text style={[styles.title, { color: colors.title }]}>
                  {firstName ? `Welcome, ${firstName}!` : 'Welcome!'}
                </Text>
                <Text style={[styles.subtitle, { color: colors.description }]}>
                  Let’s set things up in under a minute. First, which currency do you use?
                </Text>

                <View style={styles.currencyGrid}>
                  {currencyOptions.map((option) => {
                    const selected = option.id === currency;
                    return (
                      <TouchableOpacity
                        key={option.id}
                        onPress={() => setCurrency(option.id)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        style={[
                          styles.currencyTile,
                          {
                            backgroundColor: selected ? colors.primary : colors.cardBg,
                            borderColor: selected ? colors.primary : colors.borderColor,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.currencySymbol,
                            { color: selected ? colors.onPrimary : colors.title },
                          ]}>
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View
                  style={[
                    styles.toggleRow,
                    cardSurface(colors),
                  ]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.toggleTitle, { color: colors.title }]}>
                      Show symbol on amounts
                    </Text>
                    <Text style={[styles.toggleHint, { color: colors.description }]}>
                      e.g. {showSymbol ? currency : ''}1,250.00
                    </Text>
                  </View>
                  <CustomSwitch
                    accessibilityLabel="Show symbol on amounts"
                    value={showSymbol}
                    onChange={setShowSymbol}
                  />
                </View>
                <Text style={[styles.footnote, { color: colors.lighterTitle }]}>
                  You can change this later in Settings.
                </Text>
              </Animated.View>
            )}

            {step === 1 && (
              <Animated.View entering={FadeInRight.duration(250)} key="step-1">
                <Text style={[styles.title, { color: colors.title }]}>Add your first account</Text>
                <Text style={[styles.subtitle, { color: colors.description }]}>
                  Where does your money live? Every transaction is recorded against an account. You
                  can add more later.
                </Text>

                <View style={styles.presetRow}>
                  {ACCOUNT_PRESETS.map((preset) => {
                    const selected = accountIcon === preset.icon && accountName === preset.label;
                    return (
                      <TouchableOpacity
                        key={preset.label}
                        onPress={() => {
                          setAccountName(preset.label);
                          setAccountIcon(preset.icon);
                          setAccountError(null);
                        }}
                        style={[
                          styles.presetChip,
                          {
                            backgroundColor: selected ? `${colors.primary}1A` : colors.cardBg,
                            borderColor: selected ? colors.primary : colors.borderColor,
                          },
                        ]}>
                        <MaterialIcons
                          name={preset.icon}
                          size={16}
                          color={selected ? colors.primary : colors.description}
                        />
                        <Text
                          style={[
                            styles.presetText,
                            { color: selected ? colors.primary : colors.title },
                          ]}>
                          {preset.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Input
                  label="Account Name"
                  value={accountName}
                  onChangeText={(text) => {
                    setAccountName(text);
                    setAccountError(null);
                  }}
                  autoCapitalize="words"
                  error={accountError}
                />
                <View style={{ height: 12 }} />
                <Input
                  label={`Current Balance${showSymbol ? ` (${currency})` : ''}`}
                  value={balance}
                  placeholder="0"
                  keyboardType="decimal-pad"
                  onChangeText={(text) => {
                    setBalance(text.trim());
                    setBalanceError(null);
                  }}
                  error={balanceError}
                />
                <Text style={[styles.footnote, { color: colors.lighterTitle }]}>
                  What’s in it right now. Leave empty to start from zero.
                </Text>
              </Animated.View>
            )}

            {step === 2 && (
              <Animated.View
                entering={FadeInRight.duration(250)}
                key="step-2"
                style={{ alignItems: 'center' }}>
                <View style={[styles.doneBadge, { backgroundColor: `${colors.income}1F` }]}>
                  <MaterialIcons name="check-circle" size={56} color={colors.income} />
                </View>
                <Text style={[styles.title, { color: colors.title, textAlign: 'center' }]}>
                  You’re all set
                </Text>
                <Text style={[styles.subtitle, { color: colors.description, textAlign: 'center' }]}>
                  Log your first expense now - it takes a few seconds. Tip: add the Expensify widget
                  to your home screen for one-tap logging.
                </Text>
              </Animated.View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            {step === 0 && (
              <PrimaryButton label="Continue" loading={savingCurrency} onPress={saveCurrency} />
            )}
            {step === 1 && (
              <PrimaryButton
                label={defaultAccount ? 'Save account' : 'Create account'}
                loading={savingAccount}
                onPress={saveAccount}
              />
            )}
            {step < 2 && (
              <TouchableOpacity
                onPress={skip}
                disabled={savingCurrency || savingAccount}
                style={styles.secondaryButton}>
                <Text style={[styles.secondaryText, { color: colors.description }]}>
                  Skip for now
                </Text>
              </TouchableOpacity>
            )}
            {step === 2 && (
              <>
                <PrimaryButton label="Add your first expense" onPress={() => finish(true)} />
                <TouchableOpacity onPress={() => finish(false)} style={styles.secondaryButton}>
                  <Text style={[styles.secondaryText, { color: colors.primary }]}>
                    Go to dashboard
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaViewComponent>
    </ThemedView>
  );
}

function PrimaryButton({
  label,
  onPress,
  loading,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
}) {
  const { colors } = useThemeContext();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={loading}
      activeOpacity={0.85}
      accessibilityRole="button"
      style={[
        styles.primaryButton,
        { backgroundColor: colors.primary, opacity: loading ? 0.7 : 1 },
      ]}>
      {loading ? (
        <ActivityIndicator color={colors.onPrimary} />
      ) : (
        <Text style={[styles.primaryText, { color: colors.onPrimary }]}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  progressRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  progressBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  stepLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 24,
  },
  title: {
    fontSize: FontSize.xxl,
    fontFamily: 'Inter-600',
  },
  subtitle: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-400',
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 24,
  },
  currencyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  currencyTile: {
    width: 60,
    height: 60,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencySymbol: {
    fontSize: FontSize.xxl,
    fontFamily: 'Inter-600',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 20,
  },
  toggleTitle: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
  },
  toggleHint: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
    marginTop: 2,
  },
  footnote: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
    marginTop: 10,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  presetText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  doneBadge: {
    padding: 16,
    borderRadius: 999,
    marginTop: 24,
    marginBottom: 20,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    paddingTop: 8,
  },
  primaryButton: {
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    fontSize: FontSize.md,
    fontFamily: 'Inter-600',
  },
  secondaryButton: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  secondaryText: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
  },
});
