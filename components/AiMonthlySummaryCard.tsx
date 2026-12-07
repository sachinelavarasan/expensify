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
 * Plain-language recap of one month. Nothing loads when the screen opens:
 * the summary only appears after an explicit tap on Generate. The server
 * returns its cached text without calling Gemini (paid) when the month's
 * numbers haven't changed. Summaries generated this session stay in the
 * query cache, so flipping back to a month shows them again.
 */
export default function AiMonthlySummaryCard() {
  const { colors } = useThemeContext();
  // Default to last month: a finished month gives the most useful recap.
  const [month, setMonth] = useState(() => startOfMonth(subMonths(new Date(), 1)));
  const monthKey = format(month, 'yyyy-MM');
  const isCurrentMonth = isSameMonth(month, new Date());

  const { data, isLoading } = useAiMonthlySummary(monthKey, { enabled: false });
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
    <View style={[styles.card, cardSurface(colors)]}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: colors.title }]}>Monthly summary</Text>
        <View style={styles.monthRow}>
          <TouchableOpacity
            onPress={() => changeMonth(subMonths(month, 1))}
            style={styles.chevron}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Previous month">
            <MaterialIcons name="chevron-left" size={20} color={colors.description} />
          </TouchableOpacity>
          <Text style={[styles.monthLabel, { color: colors.description }]}>
            {format(month, 'MMMM yyyy')}
            {isCurrentMonth ? ' (so far)' : ''}
          </Text>
          <TouchableOpacity
            onPress={() => changeMonth(addMonths(month, 1))}
            disabled={isCurrentMonth}
            style={styles.chevron}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Next month"
            accessibilityState={{ disabled: isCurrentMonth }}>
            <MaterialIcons
              name="chevron-right"
              size={20}
              color={colors.description}
              style={isCurrentMonth ? { opacity: 0.3 } : undefined}
            />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.body}>
        {isLoading ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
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
            { borderColor: colors.primary },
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
              <Ionicons name="share-outline" size={16} color={colors.primary} />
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
    borderRadius: 24,
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 13,
    fontFamily: 'Inter-600',
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: -6,
  },
  chevron: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  body: {
    marginTop: 10,
  },
  loader: {
    paddingVertical: 20,
  },
  summary: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-400',
    lineHeight: 21,
  },
  placeholder: {
    fontSize: 13,
    fontFamily: 'Inter-500',
    lineHeight: 19,
  },
  meta: {
    marginTop: 10,
    fontSize: 11,
    fontFamily: 'Inter-500',
  },
  error: {
    marginTop: 10,
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
  },
  button: {
    marginTop: 12,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareButton: {
    borderWidth: 1,
    marginTop: 8,
  },
  shareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    fontSize: 13,
    fontFamily: 'Inter-600',
  },
});
