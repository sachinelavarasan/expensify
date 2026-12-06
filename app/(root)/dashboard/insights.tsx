import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { ThemedView } from '@/components/ThemedView';
import Spacer from '@/components/Spacer';
import AiMonthlySummaryCard from '@/components/AiMonthlySummaryCard';
import QuickAddCard from '@/components/QuickAddCard';
import { useThemeContext } from '@/contexts/ThemedContext';
import { FontSize } from '@/utils/Typography';
import { cardSurface } from '@/utils/cardSurface';

// Home for the app's AI features. Contextual helpers (category suggestions,
// import title cleanup) stay where they're used and are only listed here.
const BUILT_IN: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  where: string;
}[] = [
  {
    icon: 'category',
    title: 'Category suggestions',
    where: 'While adding a transaction, after you type a title',
  },
  {
    icon: 'cleaning-services',
    title: 'Cleaner imported titles',
    where: 'When importing a bank statement (UPI / NEFT text becomes a merchant name)',
  },
];

export default function Insights() {
  const { colors } = useThemeContext();

  return (
    <ThemedView style={{ flex: 1 }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}>
        <Text style={[styles.screenTitle, { color: colors.title }]}>Insights</Text>
        <Text style={[styles.subtitle, { color: colors.description }]}>
          AI-powered help with your money. Nothing runs until you ask.
        </Text>
        <Spacer height={16} />

        <QuickAddCard />
        <Spacer height={16} />
        <AiMonthlySummaryCard />

        <Spacer height={24} />
        <Text style={[styles.sectionLabel, { color: colors.description }]}>Also working for you</Text>
        <View
          style={[styles.section, cardSurface(colors)]}>
          {BUILT_IN.map((item, i) => (
            <View
              key={item.title}
              style={[
                styles.row,
                i > 0 && { borderTopWidth: 1, borderTopColor: colors.borderColor },
              ]}
              accessible
              accessibilityLabel={`${item.title}. ${item.where}`}>
              <View style={[styles.rowIcon, { backgroundColor: `${colors.primary}1A` }]}>
                <MaterialIcons name={item.icon} size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.title }]}>{item.title}</Text>
                <Text style={[styles.rowSub, { color: colors.description }]}>{item.where}</Text>
              </View>
            </View>
          ))}
        </View>
        <Spacer height={8} />
        <Text style={[styles.footnote, { color: colors.lighterTitle }]}>
          AI can make mistakes. Your numbers in Stats and Budget are always exact.
        </Text>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 120,
  },
  screenTitle: {
    fontSize: FontSize.xxl,
    fontFamily: 'Inter-600',
  },
  subtitle: {
    marginTop: 4,
    fontSize: FontSize.base,
    fontFamily: 'Inter-500',
  },
  sectionLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 10,
  },
  section: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: FontSize.base,
    fontFamily: 'Inter-600',
  },
  rowSub: {
    marginTop: 2,
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    lineHeight: 17,
  },
  footnote: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    textAlign: 'center',
  },
});
