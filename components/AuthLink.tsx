import React from 'react';
import { StyleSheet, Text, TouchableOpacity, TouchableOpacityProps, View } from 'react-native';
import { useThemeContext } from '@/contexts/ThemedContext';

interface ExtraButtonProps {
  linkText: string;
  description?: string;
}

/** "Don't have an account? Sign up" style row: muted text + a brand-coloured link. */
const AuthLink: React.FC<ExtraButtonProps & TouchableOpacityProps> = ({
  linkText,
  description,
  disabled,
  ...props
}) => {
  const { colors } = useThemeContext();
  return (
    <View style={styles.container}>
      {!!description && (
        <Text style={[styles.description, { color: colors.description }]}>{description}</Text>
      )}
      <TouchableOpacity
        {...props}
        disabled={disabled}
        hitSlop={10}
        accessibilityRole="link"
        accessibilityState={{ disabled: !!disabled }}>
        <Text style={[styles.linkText, { color: colors.primary }, disabled && { opacity: 0.5 }]}>
          {linkText}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export default AuthLink;

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    minHeight: 40,
  },
  linkText: {
    fontSize: 15,
    fontFamily: 'Inter-600',
  },
  description: {
    fontSize: 15,
    fontFamily: 'Inter-400',
  },
});
