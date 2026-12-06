import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '@/contexts/ThemedContext';

interface Props {
  message?: string | null;
}

/** Inline error under a form header: soft red card with an icon. */
const FormErrorBanner = ({ message }: Props) => {
  const { colors } = useThemeContext();

  if (!message) return null;

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.container,
        { backgroundColor: colors.danger + '14', borderColor: colors.danger + '40' },
      ]}>
      <Ionicons name="alert-circle" size={18} color={colors.danger} />
      <Text style={[styles.text, { color: colors.danger }]}>{message}</Text>
    </View>
  );
};

export default FormErrorBanner;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    width: '100%',
  },
  text: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter-500',
    lineHeight: 19,
  },
});
