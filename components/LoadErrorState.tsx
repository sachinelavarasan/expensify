import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import Emptystate from '@/components/Emptystate';
import { useThemeContext } from '@/contexts/ThemedContext';
import { FontSize } from '@/utils/Typography';

/**
 * Shown in place of a list's empty state when its request failed and there is
 * no cached data to show - so a failed load never reads as "you have no data".
 * When cached data exists, screens keep showing it instead.
 */
export default function LoadErrorState({
  onRetry,
  what = 'this',
}: {
  onRetry: () => unknown;
  /** Fills "Couldn't load {what}", e.g. "your transactions". */
  what?: string;
}) {
  const { colors } = useThemeContext();
  const [retrying, setRetrying] = useState(false);

  const retry = async () => {
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <Emptystate
      title={`Couldn't load ${what}`}
      description="Check your connection and try again. Your data is safe."
      illustration={
        <View style={[styles.iconWrap, { backgroundColor: `${colors.expense}1A` }]}>
          <MaterialIcons name="cloud-off" size={32} color={colors.expense} />
        </View>
      }>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Try again"
        disabled={retrying}
        onPress={retry}
        style={[styles.button, { backgroundColor: colors.primary }]}>
        {retrying ? (
          <ActivityIndicator size="small" color={colors.onPrimary} />
        ) : (
          <MaterialIcons name="refresh" size={16} color={colors.onPrimary} />
        )}
        <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
          {retrying ? 'Retrying…' : 'Try again'}
        </Text>
      </TouchableOpacity>
    </Emptystate>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 20,
    marginTop: 6,
  },
  buttonText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-600',
  },
});
