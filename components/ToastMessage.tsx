// components/ToastMessage.tsx

import React from 'react';
import Toast, { ToastConfig } from 'react-native-toast-message';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useThemeContext } from '@/contexts/ThemedContext';

type Kind = 'success' | 'error' | 'info';

const KIND_ICON: Record<Kind, React.ComponentProps<typeof Ionicons>['name']> = {
  success: 'checkmark',
  error: 'close',
  info: 'information',
};

/**
 * Compact card that sizes to its text: a round tinted icon chip (the only
 * place the kind shows), one bold line and an optional muted second line.
 * An optional action (UNDO / RESTART) sits at the end.
 */
function ToastCard({
  kind,
  text1,
  text2,
  actionLabel,
  actionA11yLabel,
  onAction,
}: {
  kind: Kind;
  text1?: string;
  text2?: string;
  actionLabel?: string;
  actionA11yLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useThemeContext();
  const tone = kind === 'success' ? colors.income : kind === 'error' ? colors.expense : colors.primary;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.card,
        { backgroundColor: colors.cardBg, borderColor: colors.borderColor, shadowColor: colors.shadow },
      ]}>
      <View style={[styles.chip, { backgroundColor: `${tone}1F` }]}>
        <Ionicons name={KIND_ICON[kind]} size={16} color={tone} />
      </View>
      <View style={styles.texts}>
        <Text style={[styles.text1, { color: colors.title }]} numberOfLines={2}>
          {text1}
        </Text>
        {!!text2 && (
          <Text style={[styles.text2, { color: colors.description }]} numberOfLines={2}>
            {text2}
          </Text>
        )}
      </View>
      {!!actionLabel && !!onAction && (
        <TouchableOpacity
          onPress={onAction}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel={actionA11yLabel ?? actionLabel}
          style={[styles.action, { backgroundColor: `${colors.primary}14` }]}>
          <Text style={[styles.actionText, { color: colors.primary }]}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const toastConfig: ToastConfig = {
  success: (p) => <ToastCard kind="success" text1={p.text1} text2={p.text2} />,
  error: (p) => <ToastCard kind="error" text1={p.text1} text2={p.text2} />,
  info: (p) => <ToastCard kind="info" text1={p.text1} text2={p.text2} />,
  // Snackbar with an action button - see showUndoToast / showActionToast below.
  undo: ({ text1, props }) => (
    <ToastCard
      kind="success"
      text1={text1}
      actionLabel={props?.actionLabel ?? 'Undo'}
      actionA11yLabel={props?.actionA11yLabel ?? 'Undo delete'}
      onAction={props?.onUndo}
    />
  ),
};

const ToastMessage = () => {
  return <Toast config={toastConfig} />;
};

export const showToast = ({
  type,
  text1,
  text2,
  visibilityTime = 2000,
  position = 'top',
  topOffset = 80,
  bottomOffset = 80,
}: {
  type: 'success' | 'error' | 'info';
  text1: string;
  text2?: string;
  visibilityTime?: number;
  position?: 'top' | 'bottom';
  autoHide?: boolean;
  topOffset?: number;
  bottomOffset?: number;
}) => {
  if (type === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else if (type === 'error') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

  Toast.show({
    type,
    text1,
    text2,
    visibilityTime,
    position,
    autoHide: true,
    topOffset,
    bottomOffset,
  });
};

/**
 * Bottom snackbar with an UNDO button, shown for a few seconds. `onUndo` runs
 * at most once (double taps are ignored) and the snackbar hides immediately.
 */
export const showUndoToast = ({
  text1,
  onUndo,
  visibilityTime = 5000,
}: {
  text1: string;
  onUndo: () => void;
  visibilityTime?: number;
}) => {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  let used = false;
  Toast.show({
    type: 'undo',
    text1,
    visibilityTime,
    position: 'bottom',
    autoHide: true,
    bottomOffset: 80,
    props: {
      onUndo: () => {
        if (used) return;
        used = true;
        Toast.hide();
        onUndo();
      },
    },
  });
};

/**
 * Same bottom snackbar as showUndoToast, with a custom action label.
 */
export const showActionToast = ({
  text1,
  actionLabel,
  actionA11yLabel,
  onAction,
  visibilityTime = 8000,
}: {
  text1: string;
  actionLabel: string;
  actionA11yLabel?: string;
  onAction: () => void;
  visibilityTime?: number;
}) => {
  let used = false;
  Toast.show({
    type: 'undo',
    text1,
    visibilityTime,
    position: 'bottom',
    autoHide: true,
    bottomOffset: 80,
    props: {
      actionLabel,
      actionA11yLabel: actionA11yLabel ?? actionLabel,
      onUndo: () => {
        if (used) return;
        used = true;
        Toast.hide();
        onAction();
      },
    },
  });
};

export default ToastMessage;

// Custom styles for the toast messages
const styles = StyleSheet.create({
  card: {
    maxWidth: '90%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 14,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 6,
  },
  chip: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    flexShrink: 1,
  },
  text1: {
    fontSize: 14,
    fontFamily: 'Inter-600',
  },
  text2: {
    fontSize: 12,
    fontFamily: 'Inter-400',
    marginTop: 1,
  },
  action: {
    marginLeft: 4,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  actionText: {
    fontSize: 13,
    fontFamily: 'Inter-700',
  },
});
