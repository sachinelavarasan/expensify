import React, { useCallback, useImperativeHandle, useRef, useState } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
  Pressable,
  TouchableOpacity,
} from 'react-native';
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthContext } from '@/contexts/AuthContext';
import { useThemeContext } from '@/contexts/ThemedContext';
import { cardSurface } from '@/utils/cardSurface';
import { useGetUserData } from '@/hooks/useUserStore';
import UserAvatar from './UserAvatar';
import useDismissOnBlur from '@/hooks/useDismissOnBlur';

export type LogoutSheetHandle = { open: () => void };

/**
 * The Profile "Log out" row and its confirmation sheet. With `hideTrigger`
 * only the sheet is rendered, opened through `ref.open()` (e.g. from the Home
 * quick-options sheet).
 */
const LogoutButton = ({
  ref,
  hideTrigger,
}: {
  ref?: React.Ref<LogoutSheetHandle>;
  hideTrigger?: boolean;
}) => {
  const { colors } = useThemeContext();
  const insets = useSafeAreaInsets();
  const { signOut } = useAuthContext();
  const { user } = useGetUserData();

  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  useDismissOnBlur(bottomSheetModalRef);
  const [loading, setLoading] = useState(false);

  const openModal = useCallback(() => {
    bottomSheetModalRef.current?.present();
  }, []);

  const closeModal = useCallback(() => {
    bottomSheetModalRef.current?.dismiss();
  }, []);

  useImperativeHandle(ref, () => ({ open: openModal }), [openModal]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        // Tap outside to close, except while signing out.
        pressBehavior={loading ? 'none' : 'close'}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        style={{ backgroundColor: colors.scrim }}
      />
    ),
    [colors, loading],
  );

  const handleProceed = async () => {
    setLoading(true);
    try {
      // signOut clears tokens, reminders and local data; app/_layout.tsx
      // then moves to the login screen.
      await signOut();
    } catch (e) {
      console.warn('Logout failed:', e);
      setLoading(false);
    }
  };

  const handleCancel = useCallback(() => {
    if (loading) return;
    closeModal();
  }, [loading, closeModal]);

  const name = user?.exp_us_name || '';
  const email = user?.exp_us_email || '';

  const renderBottomSheetContent = () => (
    <BottomSheetView style={[styles.contentContainer, { paddingBottom: 16 + insets.bottom }]}>
      <Text style={[styles.title, { color: colors.title }]}>Log out?</Text>

      {/* Which account is being signed out. */}
      {(!!name || !!email) && (
        <View style={[styles.account, { backgroundColor: colors.inputColor }]}>
          <UserAvatar size={40} />
          <View style={{ flex: 1 }}>
            {!!name && (
              <Text style={[styles.accountName, { color: colors.title }]} numberOfLines={1}>
                {name}
              </Text>
            )}
            {!!email && (
              <Text style={[styles.accountEmail, { color: colors.description }]} numberOfLines={1}>
                {email}
              </Text>
            )}
          </View>
        </View>
      )}

      <View style={styles.notes}>
        <View style={styles.noteRow}>
          <Ionicons name="cloud-done-outline" size={16} color={colors.description} />
          <Text style={[styles.noteText, { color: colors.description }]}>
            Your data stays safe in your account.
          </Text>
        </View>
        <View style={styles.noteRow}>
          <Ionicons name="notifications-off-outline" size={16} color={colors.description} />
          <Text style={[styles.noteText, { color: colors.description }]}>
            Reminders on this phone stop until you sign in again.
          </Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: loading, busy: loading }}
        style={({ pressed }) => [
          styles.primaryButton,
          { backgroundColor: colors.danger, opacity: pressed || loading ? 0.85 : 1 },
        ]}
        onPress={handleProceed}
        disabled={loading}>
        {loading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator animating color={colors.onPrimary} />
            <Text style={[styles.buttonText, { color: colors.onPrimary }]}>Logging out…</Text>
          </View>
        ) : (
          <Text style={[styles.buttonText, { color: colors.onPrimary }]}>Log out</Text>
        )}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [styles.secondaryButton, { opacity: pressed ? 0.6 : 1 }]}
        disabled={loading}
        onPress={handleCancel}>
        <Text style={[styles.buttonText, { color: colors.title, opacity: loading ? 0.4 : 1 }]}>
          Cancel
        </Text>
      </Pressable>
    </BottomSheetView>
  );

  return (
    <View style={hideTrigger ? undefined : { width: '100%' }}>
      {!hideTrigger && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Log out"
          activeOpacity={0.7}
          style={[styles.logoutRow, cardSurface(colors)]}
          onPress={openModal}
          disabled={loading}>
          <Ionicons name="log-out-outline" size={20} color={colors.danger} />
          <Text style={[styles.logoutText, { color: colors.danger }]}>Log out</Text>
        </TouchableOpacity>
      )}

      <BottomSheetModal
        ref={bottomSheetModalRef}
        enableDynamicSizing
        enablePanDownToClose={!loading}
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: colors.cardBg }}
        handleIndicatorStyle={{ backgroundColor: colors.borderColor }}>
        {renderBottomSheetContent()}
      </BottomSheetModal>
    </View>
  );
};

const styles = StyleSheet.create({
  contentContainer: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  title: {
    fontSize: 20,
    fontFamily: 'Inter-600',
    textAlign: 'center',
  },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    marginTop: 16,
  },
  accountName: {
    fontSize: 15,
    fontFamily: 'Inter-600',
  },
  accountEmail: {
    fontSize: 13,
    fontFamily: 'Inter-400',
    marginTop: 1,
  },
  notes: {
    gap: 8,
    marginTop: 16,
    paddingHorizontal: 4,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  noteText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Inter-400',
  },
  primaryButton: {
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  secondaryButton: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    fontSize: 16,
    fontFamily: 'Inter-600',
  },
  logoutRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    minHeight: 48,
    paddingVertical: 12,
    width: '100%',
  },
  logoutText: {
    fontSize: 14,
    fontFamily: 'Inter-600',
  },
});

export default LogoutButton;
