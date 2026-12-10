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
import { useVoiceInput } from '@/hooks/useVoiceInput';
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
  // Speech only fills the box (partial results stream in); the user still
  // taps the arrow, so a misheard sentence doesn't cost a parse call.
  const voice = useVoiceInput((spoken) => {
    setText(spoken.slice(0, 200));
    if (error) reset();
  });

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
      <Text style={[styles.title, { color: colors.title }]}>Quick add</Text>
      <Text style={[styles.hint, { color: colors.description }]}>
        {voice.available ? 'Type or say it the way you’d say it' : 'Type it the way you’d say it'}
      </Text>

      <View style={styles.inputRow}>
        <TextInput
          value={text}
          onChangeText={(value) => {
            setText(value);
            if (error) reset();
            if (voice.error) voice.clearError();
          }}
          placeholder={voice.isListening ? 'Listening…' : 'e.g. Spent 450 on Swiggy yesterday'}
          placeholderTextColor={colors.lighterTitle}
          style={[
            styles.input,
            { color: colors.title, backgroundColor: colors.inputColor, borderColor: colors.inputBorder },
          ]}
          maxLength={200}
          returnKeyType="go"
          onSubmitEditing={submit}
          editable={!isPending && !voice.isListening}
          accessibilityLabel="Describe a transaction"
        />
        {voice.available && (
          <TouchableOpacity
            style={[
              styles.send,
              voice.isListening
                ? { backgroundColor: colors.expense }
                : { borderWidth: 1, borderColor: colors.inputBorder, backgroundColor: colors.inputColor },
              isPending && { opacity: 0.5 },
            ]}
            disabled={isPending}
            onPress={() => {
              if (voice.isListening) {
                voice.stop();
              } else {
                reset();
                voice.start();
              }
            }}
            accessibilityRole="button"
            accessibilityLabel={voice.isListening ? 'Stop listening' : 'Say the transaction'}
            accessibilityState={{ disabled: isPending, busy: voice.isListening }}>
            <Ionicons
              name={voice.isListening ? 'stop' : 'mic'}
              size={20}
              color={voice.isListening ? colors.onPrimary : colors.primary}
            />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.send, { backgroundColor: colors.primary }, !canSubmit && { opacity: 0.5 }]}
          disabled={!canSubmit || voice.isListening}
          onPress={submit}
          accessibilityRole="button"
          accessibilityLabel="Fill the form from this description"
          accessibilityState={{ disabled: !canSubmit, busy: isPending }}>
          {isPending ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Ionicons name="arrow-forward" size={20} color={colors.onPrimary} />
          )}
        </TouchableOpacity>
      </View>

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

      {!!voice.error && !error && (
        <Text style={[styles.error, { color: colors.expense }]}>{voice.error}</Text>
      )}

      {!!error && (
        <Text style={[styles.error, { color: colors.expense }]}>
          {getApiErrorMessage(error, "Couldn't understand that. Try including an amount.")}
        </Text>
      )}

      <TouchableOpacity
        style={styles.link}
        onPress={() => router.push('/transaction')}
        accessibilityRole="link"
        accessibilityLabel="Fill the form instead">
        <Text style={[styles.linkText, { color: colors.primary }]}>Fill the form instead</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 16,
  },
  title: {
    fontSize: 13,
    fontFamily: 'Inter-600',
  },
  hint: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    marginTop: 2,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: 44,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 0,
    fontSize: 13,
    fontFamily: 'Inter-500',
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  examples: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  example: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  exampleText: {
    fontSize: 11,
    fontFamily: 'Inter-500',
  },
  error: {
    marginTop: 10,
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  link: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    marginTop: -2,
    marginBottom: -12,
  },
  linkText: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
});
