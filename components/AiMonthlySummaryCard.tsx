import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import {
  addMonths,
  format,
  formatDistanceToNow,
  isSameMonth,
  startOfMonth,
  subMonths,
} from 'date-fns';

import { useThemeContext } from '@/contexts/ThemedContext';
import { useAiMonthlySummary, useGenerateAiMonthlySummary } from '@/hooks/useAiMonthlySummary';
import { useShareMonthlyStatement } from '@/hooks/useExportTransactions';
import { getApiErrorMessage } from '@/lib/apiClient';
import { FontSize } from '@/utils/Typography';
import { cardSurface } from '@/utils/cardSurface';

/**
 * Plain-language recap of one month. Generating is always an explicit tap
 * (Gemini is paid); opening the screen only reads the cached text.
 */
export default function AiMonthlySummaryCard() {
  const { colors } = useThemeContext();
  // Default to last month: a finished month gives the most useful recap.
  const [month, setMonth] = useState(() => startOfMonth(subMonths(new Date(), 1)));
  const monthKey = format(month, 'yyyy-MM');
  const isCurrentMonth = isSameMonth(month, new Date());

  const { data, isLoading } = useAiMonthlySummary(monthKey);
  const { mutate: generate, isPending, error, reset } = useGenerateAiMonthlySummary();
  const {
    mutate: shareStatement,
    isPending: isSharing,
    error: shareError,
    reset: resetShare,
  } = useShareMonthlyStatement();

  const changeMonth = (next: Date) => {
    reset();
    resetShare();
    setMonth(next);
  };

  const summary = data?.summary ?? null;
  const noData = data?.reason === 'no-data';

  return (
    <View
      style={[styles.card, cardSurface(colors)]}>
      <View style={styles.headerRow}>
        <View style={[styles.badge, { backgroundColor: `${colors.primary}1A` }]}>
          <Ionicons name="sparkles" size={16} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.title }]}>Monthly summary</Text>
      </View>

      <View style={styles.monthRow}>
        <TouchableOpacity
          onPress={() => changeMonth(subMonths(month, 1))}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Previous month">
          <MaterialIcons name="chevron-left" size={26} color={colors.title} />
        </TouchableOpacity>
        <Text style={[styles.monthLabel, { color: colors.title }]}>
          {format(month, 'MMMM yyyy')}
          {isCurrentMonth ? '  (so far)' : ''}
        </Text>
        <TouchableOpacity
          onPress={() => changeMonth(addMonths(month, 1))}
          disabled={isCurrentMonth}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Next month">
          <MaterialIcons
            name="chevron-right"
            size={26}
            color={colors.title}
            style={isCurrentMonth ? { opacity: 0.3 } : undefined}
          />
        </TouchableOpacity>
      </View>

      <View style={[styles.body, { backgroundColor: colors.inputColor }]}>
        {isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : noData ? (
          <Text style={[styles.placeholder, { color: colors.description }]}>
            No transactions in this month yet.
          </Text>
        ) : summary ? (
          <>
            <Text
              style={[styles.summary, { color: colors.title }]}
              accessibilityLiveRegion="polite">
              {summary}
            </Text>
            {!!data?.generatedAt && (
              <Text style={[styles.meta, { color: colors.lighterTitle }]}>
                Written {formatDistanceToNow(new Date(data.generatedAt), { addSuffix: true })} by AI
                · check numbers on Stats
              </Text>
            )}
          </>
        ) : (
          <Text style={[styles.placeholder, { color: colors.description }]}>
            Get a short recap of your income, spending, biggest changes from the month before and
            budgets that ran over.
          </Text>
        )}
      </View>

      {!!error && (
        <Text style={[styles.error, { color: colors.expense }]}>
          {getApiErrorMessage(error, 'Could not generate the summary. Please try again.')}
        </Text>
      )}

      {!!shareError && (
        <Text style={[styles.error, { color: colors.expense }]}>
          {getApiErrorMessage(shareError, 'Could not share the statement. Please try again.')}
        </Text>
      )}

      {!noData && (
        <TouchableOpacity
          style={[
            styles.button,
            { backgroundColor: colors.primary },
            isPending && { opacity: 0.6 },
          ]}
          disabled={isPending}
          onPress={() => generate(monthKey)}
          accessibilityRole="button">
          {isPending ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
              {summary ? 'Refresh summary' : 'Generate summary'}
            </Text>
          )}
        </TouchableOpacity>
      )}

      {/* The statement PDF includes this summary when one has been generated. */}
      {!noData && (
        <TouchableOpacity
          style={[
            styles.button,
            styles.shareButton,
            { borderColor: colors.inputBorder },
            isSharing && { opacity: 0.6 },
          ]}
          disabled={isSharing}
          onPress={() => shareStatement({ month: monthKey })}
          accessibilityRole="button"
          accessibilityLabel={`Share ${format(month, 'MMMM yyyy')} statement as PDF`}>
          {isSharing ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <View style={styles.shareRow}>
              <Ionicons name="share-outline" size={18} color={colors.primary} />
              <Text style={[styles.buttonText, { color: colors.primary }]}>Share PDF report</Text>
            </View>
          )}
        </TouchableOpacity>
      )}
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
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthLabel: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
  },
  body: {
    borderRadius: 14,
    padding: 14,
    minHeight: 80,
    justifyContent: 'center',
  },
  summary: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
    lineHeight: 21,
  },
  placeholder: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
    lineHeight: 20,
    textAlign: 'center',
  },
  meta: {
    marginTop: 10,
    fontSize: FontSize.xs,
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
  shareButton: {
    borderWidth: 1,
    marginTop: -4,
  },
  shareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    fontSize: FontSize.md,
    fontFamily: 'Inter-600',
  },
});
