import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import PinPad from '@/components/PinPad';
import { useAppLock } from '@/contexts/AppLockContext';
import { useAuthContext } from '@/contexts/AuthContext';
import { useThemeContext } from '@/contexts/ThemedContext';
import { useConfirm } from '@/hooks/useConfirm';
import { attemptsBeforeCooldown } from '@/lib/appLock';
import { FontSize } from '@/utils/Typography';

/**
 * Full-screen PIN gate. A native Modal so it covers everything, including
 * any ModalCard that was open when the app went to the background.
 */
export default function AppLockScreen() {
  const { locked } = useAppLock();
  return (
    <Modal visible={locked} animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      {/* Mounted per lock, so each unlock starts with an empty entry. */}
      {locked && <LockBody />}
    </Modal>
  );
}

function LockBody() {
  const { colors } = useThemeContext();
  const insets = useSafeAreaInsets();
  const { unlock, getAttemptState } = useAppLock();
  const { signOut } = useAuthContext();
  const { confirm, confirmModal } = useConfirm();

  const [pin, setPin] = useState('');
  const [errorKey, setErrorKey] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [checking, setChecking] = useState(false);

  // Restore an in-progress cooldown (e.g. the app was killed mid-cooldown).
  useEffect(() => {
    getAttemptState().then((a) => {
      setLockedUntil(a.lockedUntil);
      setNow(Date.now());
    });
  }, [getAttemptState]);

  const coolingDown = lockedUntil > now;
  useEffect(() => {
    if (!coolingDown) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [coolingDown]);

  const handleComplete = async (entered: string) => {
    setChecking(true);
    try {
      const { ok, attempts } = await unlock(entered);
      if (ok) return; // provider flips `locked`, which unmounts this screen
      const at = Date.now();
      setErrorKey((k) => k + 1);
      setLockedUntil(attempts.lockedUntil);
      setNow(at);
      const left = attemptsBeforeCooldown(attempts.failures);
      setMessage(
        attempts.lockedUntil > at
          ? 'Too many wrong attempts'
          : `Wrong PIN • ${left} ${left === 1 ? 'try' : 'tries'} left`,
      );
      setPin('');
    } finally {
      setChecking(false);
    }
  };

  const forgotPin = async () => {
    const ok = await confirm({
      title: 'Forgot your PIN?',
      message:
        'You’ll be signed out and the app lock turned off. Sign in again with your password, then set a new PIN in Settings.',
      confirmText: 'Sign out',
      cancelText: 'Cancel',
      destructive: true,
    });
    if (ok) signOut();
  };

  const secondsLeft = Math.ceil((lockedUntil - now) / 1000);

  return (
    <>
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top + 60,
            paddingBottom: insets.bottom + 24,
          },
        ]}>
        <View style={[styles.badge, { backgroundColor: `${colors.primary}1A` }]}>
          <MaterialIcons name="lock-outline" size={28} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.title }]}>Enter your PIN</Text>
        <Text
          style={[
            styles.message,
            { color: message || coolingDown ? colors.expense : colors.description },
          ]}>
          {coolingDown
            ? `Too many attempts. Try again in ${secondsLeft}s`
            : (message ?? 'Unlock Expensify to continue')}
        </Text>

        <View style={{ flex: 1, justifyContent: 'center' }}>
          <PinPad
            value={pin}
            onChange={setPin}
            onComplete={handleComplete}
            errorKey={errorKey}
            disabled={coolingDown || checking}
          />
        </View>

        <Pressable accessibilityRole="button" onPress={forgotPin} hitSlop={12}>
          <Text style={[styles.forgot, { color: colors.primary }]}>Forgot PIN?</Text>
        </Pressable>
      </View>
      {confirmModal}
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', paddingHorizontal: 24 },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: FontSize.xl, fontFamily: 'Inter-600', marginTop: 16 },
  message: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    marginTop: 8,
    textAlign: 'center',
    minHeight: 18,
  },
  forgot: { fontSize: FontSize.base, fontFamily: 'Inter-500' },
});
