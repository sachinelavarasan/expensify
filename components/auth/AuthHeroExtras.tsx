import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Polyline } from 'react-native-svg';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * Glass card for the login hero: a small decorative trend line next to a
 * description of what's inside. Deliberately carries no figures - nobody is
 * signed in yet, so any number here would be made up.
 */
export function AuthHeroPeek() {
  return (
    <View style={styles.peek} accessible={false} importantForAccessibility="no-hide-descendants">
      <View style={{ flex: 1 }}>
        <Text style={styles.peekTitle}>Your month at a glance</Text>
        <Text style={styles.peekSub}>Spending, budgets and upcoming bills</Text>
      </View>
      <Svg width={76} height={30} viewBox="-3 -2 76 30">
        <Polyline
          points="0,10.3 14,13.9 28,3 42,6.6 56,17.5 70,23"
          fill="none"
          stroke="rgba(255,255,255,0.85)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={70} cy={23} r={2.8} fill="#FFFFFF" />
      </Svg>
    </View>
  );
}

const CHIPS: { icon: IconName; label: string }[] = [
  { icon: 'pie-chart-outline', label: 'Budgets' },
  { icon: 'repeat-outline', label: 'Recurring' },
  { icon: 'sparkles-outline', label: 'Insights' },
];

/** Feature chips for the sign-up hero. */
export function AuthHeroChips() {
  return (
    <View style={styles.chips}>
      {CHIPS.map((c) => (
        <View key={c.label} style={styles.chip}>
          <Ionicons name={c.icon} size={14} color="#FFFFFF" />
          <Text style={styles.chipText}>{c.label}</Text>
        </View>
      ))}
    </View>
  );
}

const glass = {
  backgroundColor: 'rgba(255,255,255,0.1)',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.18)',
} as const;

const styles = StyleSheet.create({
  peek: {
    ...glass,
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  peekTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Inter-600',
  },
  peekSub: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    fontFamily: 'Inter-400',
    marginTop: 2,
  },
  chips: {
    marginTop: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    ...glass,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 24,
  },
  chipText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: 'Inter-500',
  },
});
