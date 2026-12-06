import React, { ReactNode, RefObject } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';

import { ThemedView } from '@/components/ThemedView';
import { useThemeContext } from '@/contexts/ThemedContext';
import Appear from './Appear';

const HERO_LIGHT = ['#141C4F', '#2A3B8F', '#4458C8'] as const;
const HERO_DARK = ['#060918', '#131B4C', '#22317A'] as const;
const SHEET_OVERLAP = 28;

/**
 * Shared frame for the signed-out screens: a brand-gradient hero (logo,
 * headline, optional extra) with the form on a rounded sheet that overlaps
 * it, all inside one keyboard-aware scroll view.
 */
export default function AuthLayout({
  heroTitle,
  heroSubtitle,
  heroExtra,
  children,
  scrollRef,
}: {
  heroTitle: string;
  heroSubtitle?: string;
  heroExtra?: ReactNode;
  children: ReactNode;
  scrollRef?: RefObject<ScrollView | null>;
}) {
  const { colors, theme } = useThemeContext();
  const insets = useSafeAreaInsets();

  return (
    <ThemedView style={{ flex: 1 }}>
      {/* The hero is always dark, so the status bar is always light here. */}
      <StatusBar style="light" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}>
        <ScrollView
          ref={scrollRef}
          bounces={false}
          overScrollMode="never"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}>
          <LinearGradient
            colors={theme === 'dark' ? HERO_DARK : HERO_LIGHT}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.85, y: 1 }}
            style={[styles.hero, { paddingTop: insets.top + 14 }]}>
            <Appear style={styles.brand}>
              <View style={styles.markTile}>
                <Image
                  source={require('@/assets/images/brand-mark.png')}
                  style={styles.mark}
                  resizeMode="contain"
                  accessibilityIgnoresInvertColors
                />
              </View>
              <Text style={styles.brandText}>Expensify</Text>
            </Appear>
            <Appear index={1}>
              <Text style={styles.heroTitle} accessibilityRole="header">
                {heroTitle}
              </Text>
              {!!heroSubtitle && <Text style={styles.heroSubtitle}>{heroSubtitle}</Text>}
            </Appear>
            {heroExtra ? <Appear index={2}>{heroExtra}</Appear> : null}
          </LinearGradient>
          <View
            style={[
              styles.sheet,
              { backgroundColor: colors.background, paddingBottom: insets.bottom + 24 },
            ]}>
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
  },
  hero: {
    paddingHorizontal: 24,
    paddingBottom: SHEET_OVERLAP + 28,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  markTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  mark: {
    width: 28,
    height: 28,
  },
  brandText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontFamily: 'Inter-700',
    letterSpacing: -0.3,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 30,
    lineHeight: 36,
    fontFamily: 'Inter-700',
    letterSpacing: -0.6,
    marginTop: 32,
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'Inter-400',
    marginTop: 8,
    maxWidth: 320,
  },
  sheet: {
    flexGrow: 1,
    marginTop: -SHEET_OVERLAP,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 28,
  },
});
