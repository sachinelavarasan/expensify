import React, { ReactNode } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';

/** Fades/slides a block in on mount, staggered by `index`. */
export default function Appear({
  children,
  index = 0,
  style,
}: {
  children: ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Animated.View
      style={style}
      entering={FadeInDown.duration(420)
        .delay(Math.min(index, 8) * 60)
        .easing(Easing.bezier(0.22, 1, 0.36, 1))}>
      {children}
    </Animated.View>
  );
}
