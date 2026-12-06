import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { Tabs } from 'expo-router';

import { useThemeContext } from '@/contexts/ThemedContext';
import { cardSurface } from '@/utils/cardSurface';

// The active pill sits INSET px inside the bar on every side, so its rounded
// ends are concentric with the bar's and it reads as a wide capsule (about
// 3:2), not a near-circle.
const INSET = 6;
const PILL_HEIGHT = 48;
// Outline around the whole bar. The bar grows by it on each side so the pill
// keeps its INSET gap inside the border.
const BORDER = 1;
const BAR_HEIGHT = PILL_HEIGHT + INSET * 2 + BORDER * 2;

// expo-router bundles react-navigation, so take the props type from Tabs.
type BottomTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

/** Wraps a tab icon and gives it a small pop (1 -> 1.06 -> 1) when its tab becomes active. */
function PopIcon({ focused, children }: { focused: boolean; children: ReactNode }) {
  const scale = useSharedValue(1);
  const mounted = useRef(false);

  useEffect(() => {
    // No pop for the tab that is already active when the app opens.
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (focused) {
      scale.value = withSequence(
        withTiming(1.06, { duration: 100 }),
        withSpring(1, { damping: 18, stiffness: 220 }),
      );
    }
  }, [focused, scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/**
 * Floating white capsule tab bar inset from the screen edges. Every tab shows
 * its icon with its name underneath; the active tab sits in a solid navy oval
 * with its icon and name in white, the others are grey. The oval slides
 * between tabs. It sits in the layout below the screen rather than over it, so it never covers content or floating buttons.
 */
export default function BottomTab({ state, descriptors, navigation }: BottomTabBarProps) {
  const { theme, colors } = useThemeContext();

  // Same colour as the safe-area edge, so the gap around the bar is seamless.
  const groundColor = theme === 'light' ? colors.background : colors.themedViewBg[0];

  // One navy pill for the whole bar that slides to the active tab, rather
  // than a pill per tab switching on and off.
  const [barWidth, setBarWidth] = useState(0);
  const tabWidth = barWidth > 0 ? (barWidth - INSET * 2 - BORDER * 2) / state.routes.length : 0;
  const pillX = useSharedValue(0);
  // Zero width (so invisible) until the bar is measured.
  const placed = useRef(false);

  useEffect(() => {
    if (tabWidth === 0) return;
    const target = state.index * tabWidth;
    if (!placed.current) {
      // First layout: put the pill in place without sliding in from the left.
      pillX.value = target;
      placed.current = true;
      return;
    }
    // Light spring: settles quickly with a barely-there overshoot.
    pillX.value = withSpring(target, { damping: 20, stiffness: 180, mass: 0.8 });
  }, [state.index, tabWidth, pillX]);

  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: pillX.value }] }));

  return (
    <View style={{ backgroundColor: groundColor, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 8 }}>
      <View
        style={[
          {
            height: BAR_HEIGHT,
            // Exact half-height radius (not 999): a capsule on every renderer.
            borderRadius: BAR_HEIGHT / 2,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-around',
            paddingHorizontal: INSET,
          },
          cardSurface(colors),
          {
            backgroundColor: colors.tabBar,
            borderWidth: BORDER,
            borderColor: colors.borderColor,
            shadowOpacity: theme === 'dark' ? 0 : 0.08,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 4 },
          },
        ]}
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}>
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: INSET,
              left: INSET,
              width: tabWidth,
              height: PILL_HEIGHT,
              borderRadius: PILL_HEIGHT / 2,
              backgroundColor: colors.tabBarHighlight,
            },
            pillStyle,
          ]}
        />
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : (options.title ?? route.name);
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const onLongPress = () => {
            navigation.emit({ type: 'tabLongPress', target: route.key });
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              testID={options.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' }}>
              <View
                style={{
                  alignSelf: 'stretch',
                  height: PILL_HEIGHT,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <PopIcon focused={isFocused}>
                  {options.tabBarIcon?.({
                    focused: isFocused,
                    color: isFocused ? colors.tabBarActive : colors.tabBarInactive,
                    size: 22,
                  })}
                </PopIcon>
                <Text
                  numberOfLines={1}
                  style={{
                    marginTop: 2,
                    fontSize: 11,
                    lineHeight: 13,
                    color: isFocused ? colors.tabBarActive : colors.tabBarInactive,
                    fontFamily: isFocused ? 'Inter-600' : 'Inter-500',
                  }}>
                  {label}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
