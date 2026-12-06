import React, { useRef } from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter, type Href } from 'expo-router';

import ModalCard from './ModalCard';
import SettingsRow from './SettingsRow';
import UserAvatar from './UserAvatar';
import LogoutButton, { LogoutSheetHandle } from './LogOutModal';
import { ThemePreference, useThemeContext } from '@/contexts/ThemedContext';
import { useGetUserData } from '@/hooks/useUserStore';
import { FontSize } from '@/utils/Typography';
import { cardSurface } from '@/utils/cardSurface';

const THEMES: {
  key: ThemePreference;
  label: string;
  icon: 'light-mode' | 'dark-mode' | 'brightness-auto';
}[] = [
  { key: 'light', label: 'Light', icon: 'light-mode' },
  { key: 'dark', label: 'Dark', icon: 'dark-mode' },
  { key: 'system', label: 'System', icon: 'brightness-auto' },
];

const SHORTCUTS: {
  href: Href;
  title: string;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
}[] = [
  { href: '/(root)/starred', title: 'Starred', icon: 'star-outline' },
  { href: '/(root)/categories', title: 'Categories', icon: 'category' },
  { href: '/(root)/debts', title: 'Debts & Loans', icon: 'handshake' },
  { href: '/(root)/settings', title: 'Settings', icon: 'settings' },
];

/**
 * Quick options from the Home avatar: who is signed in, a theme switch and
 * shortcuts - without leaving Home for the Profile tab.
 */
export default function ProfileQuickSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { colors, preference, setThemePreference } = useThemeContext();
  const { user } = useGetUserData();
  const router = useRouter();
  const logoutRef = useRef<LogoutSheetHandle>(null);

  // Close first so the sheet isn't left open behind the next screen.
  const go = (href: Href) => {
    onClose();
    router.push(href);
  };

  return (
    <>
      <ModalCard visible={visible} onClose={onClose} presentation="sheet">
        {/* Account: tap to open the full Profile tab. */}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="View profile"
          activeOpacity={0.7}
          onPress={() => go('/(root)/dashboard/profile')}
          style={[styles.account, cardSurface(colors)]}>
          <UserAvatar size={44} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: colors.title }]} numberOfLines={1}>
              {user?.exp_us_name || 'Your profile'}
            </Text>
            {!!user?.exp_us_email && (
              <Text style={[styles.email, { color: colors.description }]} numberOfLines={1}>
                {user.exp_us_email}
              </Text>
            )}
          </View>
          <Text style={[styles.link, { color: colors.primary }]}>View profile</Text>
          <MaterialIcons name="chevron-right" size={18} color={colors.primary} />
        </TouchableOpacity>

        <Text style={[styles.label, { color: colors.description }]}>Appearance</Text>
        <View
          style={[styles.segment, { backgroundColor: colors.inputColor }]}
          accessibilityRole="radiogroup">
          {THEMES.map((t) => {
            const selected = preference === t.key;
            return (
              <Pressable
                key={t.key}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={t.label}
                onPress={() => {
                  if (selected) return;
                  Haptics.selectionAsync();
                  setThemePreference(t.key);
                }}
                style={[styles.segmentItem, selected && { backgroundColor: colors.primary }]}>
                <MaterialIcons
                  name={t.icon}
                  size={16}
                  color={selected ? colors.onPrimary : colors.description}
                />
                <Text
                  style={[
                    styles.segmentText,
                    {
                      color: selected ? colors.onPrimary : colors.description,
                      fontFamily: selected ? 'Inter-600' : 'Inter-500',
                    },
                  ]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.label, { color: colors.description }]}>Shortcuts</Text>
        <View style={[styles.list, cardSurface(colors)]}>
          {SHORTCUTS.map((s, i) => (
            <SettingsRow
              key={String(s.href)}
              icon={<MaterialIcons name={s.icon} size={17} color={colors.primary} />}
              title={s.title}
              noCard
              topDivider={i > 0}
              onPress={() => go(s.href)}
            />
          ))}
        </View>

        <View style={[styles.list, styles.logout, cardSurface(colors)]}>
          <SettingsRow
            icon={<MaterialIcons name="logout" size={17} color={colors.danger} />}
            title="Log out"
            tone="danger"
            noCard
            onPress={() => {
              onClose();
              // Open once this sheet has slid away: the logout sheet would
              // otherwise appear behind it.
              setTimeout(() => logoutRef.current?.open(), 260);
            }}
          />
        </View>
      </ModalCard>

      {/* Outside the ModalCard so it stays mounted after this sheet closes. */}
      <LogoutButton ref={logoutRef} hideTrigger />
    </>
  );
}

const styles = StyleSheet.create({
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 24,
  },
  name: { fontSize: FontSize.md, fontFamily: 'Inter-600' },
  email: { fontSize: FontSize.sm, fontFamily: 'Inter-400', marginTop: 1 },
  link: { fontSize: FontSize.sm, fontFamily: 'Inter-600' },
  label: {
    fontSize: 11,
    fontFamily: 'Inter-600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    paddingTop: 18,
    paddingBottom: 8,
    paddingHorizontal: 4,
  },
  segment: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segmentText: { fontSize: FontSize.sm },
  list: { borderRadius: 24, overflow: 'hidden' },
  logout: { marginTop: 12 },
});
