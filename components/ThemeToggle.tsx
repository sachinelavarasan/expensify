import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { ThemePreference, useThemeContext } from '@/contexts/ThemedContext';
import { DarkColors, LightColors, ThemeColors } from '@/utils/Colors';
import { FontSize } from '@/utils/Typography';

const OPTIONS: { key: ThemePreference; label: string }[] = [
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
  { key: 'system', label: 'System' },
];

/** A tiny screen drawn in a theme's real colours. */
function MiniScreen({ palette, wide }: { palette: ThemeColors; wide?: boolean }) {
  return (
    // `wide`: drawn at double width inside a clipped half, so System shows
    // the left half of a light screen beside the right half of a dark one.
    <View style={[styles.mini, wide && styles.wide, { backgroundColor: palette.background }]}>
      <View style={[styles.miniHero, { backgroundColor: palette.primary }]} />
      <View style={[styles.miniCard, { backgroundColor: palette.cardBg }]}>
        <View style={[styles.miniLine, { backgroundColor: palette.title, width: '70%' }]} />
        <View style={[styles.miniLine, { backgroundColor: palette.lighterTitle, width: '45%' }]} />
      </View>
    </View>
  );
}

/**
 * Appearance picker for Settings: three preview tiles (Light, Dark, System).
 * System shows half light, half dark and follows the phone's setting.
 */
const ThemeToggle = () => {
  const { colors, preference, setThemePreference } = useThemeContext();

  return (
    <View style={styles.container}>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Appearance">
        {OPTIONS.map((option) => {
          const selected = preference === option.key;
          return (
            <Pressable
              key={option.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={
                option.key === 'system' ? 'System, match the phone setting' : option.label
              }
              onPress={() => {
                if (selected) return;
                Haptics.selectionAsync();
                setThemePreference(option.key);
              }}
              style={styles.option}>
              <View
                style={[
                  styles.preview,
                  {
                    borderColor: selected ? colors.primary : colors.borderColor,
                    borderWidth: selected ? 2 : 1,
                  },
                ]}>
                {option.key === 'system' ? (
                  <View style={styles.split}>
                    <View style={styles.half}>
                      <MiniScreen palette={LightColors} wide />
                    </View>
                    <View style={[styles.half, styles.rightHalf]}>
                      <MiniScreen palette={DarkColors} wide />
                    </View>
                  </View>
                ) : (
                  <MiniScreen palette={option.key === 'dark' ? DarkColors : LightColors} />
                )}
              </View>
              <View style={styles.labelRow}>
                <MaterialIcons
                  name={selected ? 'radio-button-checked' : 'radio-button-unchecked'}
                  size={16}
                  color={selected ? colors.primary : colors.lighterTitle}
                />
                <Text
                  style={[
                    styles.label,
                    {
                      color: selected ? colors.title : colors.description,
                      fontFamily: selected ? 'Inter-600' : 'Inter-500',
                    },
                  ]}>
                  {option.label}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.hint, { color: colors.description }]}>
        {preference === 'system'
          ? 'Switches automatically with your phone’s light or dark setting.'
          : 'Choose how Expensify looks on this phone.'}
      </Text>
    </View>
  );
};

export default ThemeToggle;

const styles = StyleSheet.create({
  container: {
    padding: 14,
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  preview: {
    width: '100%',
    aspectRatio: 0.8,
    borderRadius: 14,
    overflow: 'hidden',
  },
  split: {
    flex: 1,
    flexDirection: 'row',
  },
  half: {
    flex: 1,
    overflow: 'hidden',
  },
  rightHalf: {
    alignItems: 'flex-end',
  },
  mini: {
    flex: 1,
    width: '100%',
    padding: 7,
    gap: 6,
  },
  wide: {
    width: '200%',
  },
  miniHero: {
    height: '32%',
    borderRadius: 6,
  },
  miniCard: {
    borderRadius: 6,
    padding: 6,
    gap: 4,
  },
  miniLine: {
    height: 4,
    borderRadius: 2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 24,
  },
  label: {
    fontSize: FontSize.sm,
  },
  hint: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-400',
  },
});
