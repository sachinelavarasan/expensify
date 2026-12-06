import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import ModalCard from './ModalCard';
import Input from './Input';
import SettingsRow from './SettingsRow';
import { showToast } from './ToastMessage';
import { useThemeContext } from '@/contexts/ThemedContext';
import { useAuthContext } from '@/contexts/AuthContext';
import { useDeleteAccount } from '@/hooks/useUserStore';
import { getApiErrorMessage } from '@/lib/apiClient';
import { FontSize } from '@/utils/Typography';

const WHAT_GOES = [
  'Transactions, accounts and attachments',
  'Budgets, recurring transactions and reminders',
  'Debts, savings goals and categories',
  'Your profile and photo',
];

/**
 * "Delete account" row for Settings. Opens a confirmation that lists what is
 * removed and asks for the password again; on success the user is signed out.
 */
export default function DeleteAccount() {
  const { colors } = useThemeContext();
  const { signOut } = useAuthContext();
  const { mutateAsync: deleteAccount, isPending } = useDeleteAccount();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setOpen(false);
    setPassword('');
    setError(null);
  };

  const handleDelete = async () => {
    setError(null);
    try {
      await deleteAccount(password);
      setOpen(false);
      showToast({ text1: 'Your account has been deleted', type: 'info', position: 'bottom' });
      // Clears tokens and local data, then the root layout shows the login screen.
      await signOut();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Couldn’t delete your account. Please try again.'));
    }
  };

  return (
    <>
      <SettingsRow
        icon={<MaterialIcons name="delete-outline" size={17} color={colors.danger} />}
        title="Delete account"
        tone="danger"
        noCard
        onPress={() => setOpen(true)}
      />

      <ModalCard visible={open} onClose={close} title="Delete account?" closeDisabled={isPending}>
        <Text style={[styles.text, { color: colors.description }]}>
          This permanently deletes your account and everything in it. It can’t be undone.
        </Text>
        <View style={styles.list}>
          {WHAT_GOES.map((item) => (
            <View key={item} style={styles.listRow}>
              <MaterialIcons name="remove-circle-outline" size={16} color={colors.danger} />
              <Text style={[styles.listText, { color: colors.title }]}>{item}</Text>
            </View>
          ))}
        </View>
        <Input
          variant="field"
          label="Enter your password to confirm"
          leftIcon="lock-closed-outline"
          isPassword
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            if (error) setError(null);
          }}
          error={error}
          editable={!isPending}
        />
        <View style={styles.buttons}>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: colors.inputColor }]}
            onPress={close}
            disabled={isPending}>
            <Text style={[styles.buttonText, { color: colors.title }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ disabled: !password || isPending }}
            style={[
              styles.button,
              { backgroundColor: colors.danger, opacity: !password || isPending ? 0.5 : 1 },
            ]}
            onPress={handleDelete}
            disabled={!password || isPending}>
            {isPending ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={[styles.buttonText, { color: colors.onPrimary }]}>Delete</Text>
            )}
          </TouchableOpacity>
        </View>
      </ModalCard>
    </>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: FontSize.base, fontFamily: 'Inter-400' },
  list: { gap: 8, marginVertical: 14 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  listText: { fontSize: FontSize.sm, fontFamily: 'Inter-500', flex: 1 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 16 },
  button: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: FontSize.md, fontFamily: 'Inter-600' },
});
