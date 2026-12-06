import { useThemeContext } from '@/contexts/ThemedContext';
import { TouchableOpacity, Text } from 'react-native';
import Animated from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import type { Tabs } from 'expo-router';

// expo-router bundles react-navigation, so take the props type from Tabs.
type BottomTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

export default function BottomTab({ state, descriptors, navigation }: BottomTabBarProps) {
  const { theme, colors } = useThemeContext();

  return (
    <BlurView
      tint={theme === 'dark' ? 'dark' : 'light'}
      intensity={70}
      style={{
        display: 'flex',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: colors.bottomBarBackgroundTranslucent,
        paddingBottom: 0,
        paddingTop: 5,
        bottom: 0,
        borderTopColor: colors.borderColor,
        borderTopWidth: 1,
        shadowColor: colors.shadow,
        shadowOffset: { width: 0, height: -1 },
        shadowOpacity: theme === 'dark' ? 0.15 : 0.06,
        shadowRadius: 3,
        elevation: 0,
      }}>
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
          navigation.emit({
            type: 'tabLongPress',
            target: route.key,
          });
        };
        const focusedColor = colors.primary;
        

        return (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel}
            testID={options.tabBarButtonTestID}
            onPress={onPress}
            onLongPress={onLongPress}
            key={route.key}
            style={[
              {
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                paddingVertical: 5,
              },
            ]}>
            <Animated.View
              style={[
                {
                  paddingHorizontal: 16, // 5 tabs: keeps the pill inside its slot on 320px phones
                  paddingVertical: 2,
                  alignItems: 'center',
                  backgroundColor: isFocused ? focusedColor : 'transparent',
                  borderRadius: isFocused ? 15: 0,
                },
              ]}>
              {/* {route.name === 'notification' ? (
                <Image
                  style={{ position: 'absolute', right: 18, top: 6 }}
                  source={require('@/assets/icons/notification-unread.png')}
                />
              ) : null} */}
              {options.tabBarIcon?.({
                focused: isFocused,
                color: isFocused ? colors.onPrimary : colors.lighterTitle,
                size: 24,
              })}
            </Animated.View>
            <Text
              style={{
                color: !isFocused ? colors.lighterTitle : colors.title,
                fontFamily: 'Inter-500',
                fontSize: 12,
              }}>
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </BlurView>
  );
}
