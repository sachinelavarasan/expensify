import type { ViewStyle } from 'react-native';
import type { ThemeColors } from '@/utils/Colors';

/**
 * The one card look: solid card colour, no outline, and a very soft shadow in
 * light mode (a faint edge instead in dark mode, where shadows don't show).
 * Put it last in a style array - it overrides the borderWidth the older
 * outlined card styles still set.
 */
export function cardSurface(colors: ThemeColors): ViewStyle {
  return {
    backgroundColor: colors.cardBg,
    borderWidth: colors.cardBorderWidth,
    borderColor: colors.borderColor,
    shadowColor: '#141A33',
    shadowOpacity: colors.cardShadowOpacity,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: colors.cardElevation,
  };
}
