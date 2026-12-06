import { Image, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useThemeContext } from '@/contexts/ThemedContext';
import { useGetUserData } from '@/hooks/useUserStore';
import { getInitials } from '@/utils/initials';

// A touch larger than the 22px icons so two letters fit.
const SIZE = 26;

/**
 * Profile tab icon: the user's photo if they have one, otherwise their
 * initials (two letters, as on the Profile page). Follows the other tabs' outline (inactive) / filled
 * (active) convention. Falls back to the person icon until the user loads.
 */
export default function ProfileTabIcon({ focused }: { focused: boolean }) {
  const { colors } = useThemeContext();
  const { user } = useGetUserData();

  const color = focused ? colors.tabBarActive : colors.tabBarInactive;
  const photo = user?.exp_us_profile_url;
  const letter =
    getInitials(user?.exp_us_name || '') ||
    (user?.exp_us_email || '').trim().charAt(0).toUpperCase();

  if (photo) {
    return (
      <Image
        source={{ uri: photo }}
        accessibilityIgnoresInvertColors
        style={{
          width: SIZE,
          height: SIZE,
          borderRadius: SIZE / 2,
          // A ring in the tab's colour keeps the photo distinct on the navy pill.
          borderWidth: 1.5,
          borderColor: color,
        }}
      />
    );
  }

  if (!letter) {
    return <Ionicons name={focused ? 'person' : 'person-outline'} size={22} color={color} />;
  }

  return (
    <View
      style={{
        width: SIZE,
        height: SIZE,
        borderRadius: SIZE / 2,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
        borderColor: color,
        // Active: a filled circle with the letter in the pill's navy.
        backgroundColor: focused ? colors.tabBarActive : 'transparent',
      }}>
      <Text
        allowFontScaling={false}
        style={{
          fontSize: letter.length > 1 ? 10 : 12,
          lineHeight: 13,
          letterSpacing: letter.length > 1 ? 0.2 : 0,
          fontFamily: 'Inter-600',
          color: focused ? colors.tabBarHighlight : colors.tabBarInactive,
        }}>
        {letter}
      </Text>
    </View>
  );
}
