import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import SafeAreaViewComponent from '@/components/SafeAreaView';
import { ThemedView } from '@/components/ThemedView';
import ProfileHeader from '@/components/ProfileHeader';
import Emptystate from '@/components/Emptystate';
import LoadErrorState from '@/components/LoadErrorState';
import OverlayLoader from '@/components/Overlay';
import GoalCard from '@/components/GoalCard';
import AddGoal from '@/components/AddGoal';
import Spacer from '@/components/Spacer';
import { useGoals } from '@/hooks/useGoals';
import { useThemeContext } from '@/contexts/ThemedContext';
import { formatToCurrency } from '@/utils/formatter';
import { FontSize } from '@/utils/Typography';

export default function Goals() {
  const { colors } = useThemeContext();
  const router = useRouter();
  const { goals, loading, error, refetch } = useGoals();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    refetch().finally(() => setRefreshing(false));
  }, [refetch]);

  const totals = useMemo(
    () =>
      goals.reduce(
        (acc, g) => ({
          saved: acc.saved + Math.max(Number(g.saved_amount) || 0, 0),
          target: acc.target + (Number(g.exp_gl_target_amount) || 0),
        }),
        { saved: 0, target: 0 },
      ),
    [goals],
  );

  return (
    <SafeAreaViewComponent>
      <ThemedView style={{ flex: 1, paddingHorizontal: 5 }}>
        {loading && <OverlayLoader />}
        <ProfileHeader title="Savings Goals">
          <AddGoal />
        </ProfileHeader>

        <FlatList
          bounces={false}
          showsVerticalScrollIndicator={false}
          data={goals}
          contentContainerStyle={{ paddingBottom: 50, paddingTop: 10, paddingHorizontal: 15 }}
          ItemSeparatorComponent={() => <Spacer height={10} />}
          ListHeaderComponent={
            goals.length > 0 ? (
              <View style={styles.totals}>
                <Text style={[styles.totalsLabel, { color: colors.description }]}>
                  Saved across {goals.length} {goals.length === 1 ? 'goal' : 'goals'}
                </Text>
                <Text style={[styles.totalsValue, { color: colors.title }]}>
                  {formatToCurrency(totals.saved)}
                  <Text style={[styles.totalsOf, { color: colors.description }]}>
                    {' '}
                    of {formatToCurrency(totals.target)}
                  </Text>
                </Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            error ? (
              <LoadErrorState what="your goals" onRetry={refetch} />
            ) : (
              <Emptystate
                title="No savings goals yet"
                description="Set a target like a trip or a new phone, then log money as you set it aside."
              />
            )
          }
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <GoalCard goal={item} onPress={() => router.push(`/goals/${item.exp_gl_id}`)} />
          )}
          keyExtractor={(item) => item.exp_gl_id}
        />
      </ThemedView>
    </SafeAreaViewComponent>
  );
}

const styles = StyleSheet.create({
  totals: { marginBottom: 14 },
  totalsLabel: {
    fontSize: FontSize.sm,
    fontFamily: 'Inter-500',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  totalsValue: { fontSize: 26, fontFamily: 'Inter-600', marginTop: 2 },
  totalsOf: { fontSize: FontSize.base, fontFamily: 'Inter-500' },
});
