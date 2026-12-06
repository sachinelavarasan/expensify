import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { useThemeContext } from '@/contexts/ThemedContext';
import { ParsedQuickAdd, useParseQuickAdd } from '@/hooks/useParseQuickAdd';
import { getApiErrorMessage } from '@/lib/apiClient';
import type { PrefillTransaction } from '@/utils/upcomingPayments';
import { FontSize } from '@/utils/Typography';
import { cardSurface } from '@/utils/cardSurface';

const EXAMPLES = [
  'Spent 450 on Swiggy yesterday',
  'Got salary 52k today',
  'Petrol 1200 from HDFC card',
];

/**
 * Type a sentence, get the add-transaction form pre-filled to review and
 * save. Nothing is saved without the user confirming in the form.
 */
export default function QuickAddCard() {
  const { colors } = useThemeContext();
  const router = useRouter();
  const [text, setText] = useState('');
  const { mutate: parse, isPending, error, reset } = useParseQuickAdd();
  // Same text submitted again (e.g. after backing out of the form) reuses the
  // last answer instead of paying for another call.
  const lastRef = useRef<{ text: string; result: ParsedQuickAdd } | null>(null);

  const trimmed = text.trim();
  const canSubmit = trimmed.length >= 3 && !isPending;

  const openForm = (result: ParsedQuickAdd) => {
    const prefill: PrefillTransaction = {
      typeId: result.typeId,
      title: result.title ?? undefined,
      amount: result.amount,
      note: result.note,
      categoryId: result.categoryId ?? undefined,
      accountId: result.accountId,
      date: result.date,
    };
    router.push({ pathname: '/transaction', params: { prefill: JSON.stringify(prefill) } });
  };

  const submit = () => {
    if (!canSubmit) return;
    if (lastRef.current?.text === trimmed) {
      openForm(lastRef.current.result);
      return;
    }
    parse(trimmed, {
      onSuccess: (result) => {
        lastRef.current = { text: trimmed, result };
        openForm(result);
      },
    });
  };

  return (
    <View style={[styles.card, cardSurface(colors)]}>
      <View style={styles.headerRow}>
        <View style={[styles.badge, { backgroundColor: `${colors.primary}1A` }]}>
          <Ionicons name="chatbubble-ellipses-outline" size={16} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.title }]}>Quick add</Text>
          <Text style={[styles.hint, { color: colors.description }]}>
            Describe it in your own words. You’ll review it before saving.
          </Text>
        </View>
      </View>

      <TextInput
        value={text}
        onChangeText={(value) => {
          setText(value);
          if (error) reset();
        }}
        placeholder="e.g. Spent 450 on Swiggy yesterday"
        placeholderTextColor={colors.lighterTitle}
        style={[
          styles.input,
          { color: colors.title, backgroundColor: colors.inputColor, borderColor: colors.inputBorder },
        ]}
        maxLength={200}
        returnKeyType="go"
        onSubmitEditing={submit}
        editable={!isPending}
        accessibilityLabel="Describe a transaction"
      />

      <View style={styles.examples}>
        {EXAMPLES.map((example) => (
          <TouchableOpacity
            key={example}
            onPress={() => {
              setText(example);
              reset();
            }}
            style={[styles.example, { borderColor: colors.borderColor }]}
            accessibilityRole="button"
            accessibilityLabel={`Use example: ${example}`}>
            <Text style={[styles.exampleText, { color: colors.description }]}>{example}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {!!error && (
        <Text style={[styles.error, { color: colors.expense }]}>
          {getApiErrorMessage(error, "Couldn't understand that. Try including an amount.")}
        </Text>
      )}

      <TouchableOpacity
        style={[styles.button, { backgroundColor: colors.primary }, !canSubmit && { opacity: 0.5 }]}
        disabled={!canSubmit}
        onPress={submit}
        accessibilityRole="button">
        {isPending ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Text style={[styles.buttonText, { color: colors.onPrimary }]}>Fill the form</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: FontSize.md,
    fontFamily: 'Inter-600',
  },
  hint: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    marginTop: 2,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
  },
  examples: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  example: {
    borderWidth: 1,
    borderRadius: 24,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  exampleText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  error: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    textAlign: 'center',
  },
  button: {
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: {
    fontSize: FontSize.md,
    fontFamily: 'Inter-600',
  },
});
