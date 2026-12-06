import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useThemeContext } from '@/contexts/ThemedContext';
import { FontSize } from '@/utils/Typography';
import { cardSurface } from '@/utils/cardSurface';

interface Props {
  /** Pass the icon in colors.primary - it sits on the shared navy-tint tile. */
  icon: React.ReactNode;
  title: string;
  /** Second line under the title. Use sparingly: prefer `value`. */
  subtitle?: string;
  /** The current setting, shown on the right before the chevron (e.g. "INR"). */
  value?: string;
  onPress?: () => void;
  /** Replaces value + chevron, e.g. a Switch. */
  right?: React.ReactNode;
  style?: ViewStyle;
  // When true, renders as a flat list item (no card of its own) meant to sit
  // inside a shared group card.
  noCard?: boolean;
  // Adds an inset hairline above the row - used for every row after the
  // first inside a group card.
  topDivider?: boolean;
  /** 'danger': red tile and title, for destructive rows like Delete account. */
  tone?: 'default' | 'danger';
}

// Matches the Profile menu rows: 16 padding, 30 tile, 12 gap.
const ROW_PADDING = 16;
const ICON_TILE = 30;
const ICON_GAP = 12;

export default function SettingsRow({
  icon,
  title,
  subtitle,
  value,
  onPress,
  right,
  style,
  noCard,
  topDivider,
  tone = 'default',
}: Props) {
  const { colors } = useThemeContext();
  const Wrapper: React.ElementType = onPress ? TouchableOpacity : View;
  const label = [title, value, subtitle].filter(Boolean).join(', ');
  const accent = tone === 'danger' ? colors.danger : colors.primary;

  return (
    <Wrapper
      {...(onPress
        ? { onPress, activeOpacity: 0.7, accessibilityRole: 'button', accessibilityLabel: label }
        : {})}
      style={[styles.row, !noCard && [styles.card, cardSurface(colors)], style]}>
      {noCard && topDivider && (
        <View style={[styles.divider, { backgroundColor: colors.borderColor }]} />
      )}
      <View style={[styles.iconTile, { backgroundColor: `${accent}1A` }]}>{icon}</View>
      <View style={styles.text}>
        <Text
          style={[styles.title, { color: tone === 'danger' ? colors.danger : colors.title }]}
          numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={[styles.subtitle, { color: colors.description }]} numberOfLines={2}>
            {subtitle}
          </Text>
        )}
      </View>
      {right !== undefined ? (
        right
      ) : (
        <>
          {!!value && (
            <Text style={[styles.value, { color: colors.description }]} numberOfLines={1}>
              {value}
            </Text>
          )}
          {/* No chevron on destructive rows: they act, they don't open a screen. */}
          {!!onPress && tone !== 'danger' && (
            <MaterialIcons name="chevron-right" size={20} color={colors.lighterTitle} />
          )}
        </>
      )}
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ICON_GAP,
    minHeight: 52,
    paddingVertical: 10,
    paddingHorizontal: ROW_PADDING,
  },
  card: {
    borderRadius: 24,
    marginBottom: 10,
  },
  divider: {
    position: 'absolute',
    top: 0,
    left: ROW_PADDING + ICON_TILE + ICON_GAP,
    right: ROW_PADDING,
    height: StyleSheet.hairlineWidth,
  },
  iconTile: {
    width: ICON_TILE,
    height: ICON_TILE,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  title: { fontSize: FontSize.base, fontFamily: 'Inter-500' },
  subtitle: { fontSize: FontSize.sm, fontFamily: 'Inter-400', marginTop: 2 },
  value: { fontSize: FontSize.sm, fontFamily: 'Inter-400', maxWidth: 140 },
});
