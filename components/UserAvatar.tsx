import { Image, Text, View } from 'react-native';

import { useThemeContext } from '@/contexts/ThemedContext';
import { useGetUserData } from '@/hooks/useUserStore';
import { getInitials } from '@/utils/initials';

/**
 * The signed-in user's avatar: their photo, or their initials on a navy
 * circle (same letters as the Profile page and the Profile tab).
 */
export default function UserAvatar({ size = 36 }: { size?: number }) {
  const { colors } = useThemeContext();
  const { user } = useGetUserData();

  const circle = { width: size, height: size, borderRadius: size / 2 };
  const initials =
    getInitials(user?.exp_us_name || '') ||
    (user?.exp_us_email || '').trim().charAt(0).toUpperCase();

  if (user?.exp_us_profile_url) {
    return (
      <Image
        source={{ uri: user.exp_us_profile_url }}
        style={circle}
        accessibilityIgnoresInvertColors
      />
    );
  }

  return (
    <View
      style={[
        circle,
        { backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
      ]}>
      <Text
        allowFontScaling={false}
        style={{
          color: colors.onPrimary,
          fontFamily: 'Inter-600',
          fontSize: Math.round(size * (initials.length > 1 ? 0.36 : 0.42)),
        }}>
        {initials}
      </Text>
    </View>
  );
}
