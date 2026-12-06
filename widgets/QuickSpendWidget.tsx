'use no memo';
import React from 'react';
import { FlexWidget, TextWidget, type ColorProp } from 'react-native-android-widget';
import * as Linking from 'expo-linking';
import { format } from 'date-fns';

import { formatToCurrency } from '@/utils/formatter';
import type { WidgetSnapshot } from './widgetData';

export const QUICK_SPEND_WIDGET_NAME = 'QuickSpend';
export const WIDGET_REFRESH_ACTION = 'REFRESH';

type Palette = Record<
  'background' | 'title' | 'subtle' | 'expense' | 'income' | 'buttonBg' | 'buttonText' | 'divider',
  ColorProp
>;

// Mirrors utils/Colors.ts (light/dark) - widgets render as native RemoteViews,
// so the app's theme context isn't available here.
const LIGHT: Palette = {
  background: '#FFFFFF',
  title: '#141A33',
  subtle: '#6B7290',
  expense: '#E14848',
  income: '#2F9E63',
  buttonBg: '#2A3B8F',
  buttonText: '#FFFFFF',
  divider: '#E6E8F0',
};

const DARK: Palette = {
  background: '#151A30',
  title: '#EDEFF7',
  subtle: '#9AA1BD',
  expense: '#F2685F',
  income: '#3FBE85',
  buttonBg: '#5B6FE0',
  buttonText: '#0B0E1C',
  divider: '#262C47',
};

function newTransactionUri(type: 1 | 2) {
  return Linking.createURL('/transaction', { queryParams: { type: String(type) } });
}

function ActionButton({ label, type, p }: { label: string; type: 1 | 2; p: Palette }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: newTransactionUri(type) }}
      accessibilityLabel={type === 1 ? 'Add expense' : 'Add income'}
      style={{
        flex: 1,
        height: 36,
        borderRadius: 18,
        backgroundColor: p.buttonBg,
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: type === 2 ? 8 : 0,
      }}>
      <TextWidget
        text={label}
        style={{ fontSize: 13, fontFamily: 'Inter-SemiBold', color: p.buttonText }}
      />
    </FlexWidget>
  );
}

function Body({ snapshot, p }: { snapshot: WidgetSnapshot; p: Palette }) {
  if (snapshot.status === 'signed-out') {
    return (
      <FlexWidget
        clickAction="OPEN_APP"
        accessibilityLabel="Open Expensify to sign in"
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: p.background,
          borderRadius: 20,
          padding: 16,
          justifyContent: 'center',
          alignItems: 'center',
        }}>
        <TextWidget text="Expensify" style={{ fontSize: 15, fontFamily: 'Inter-Bold', color: p.title }} />
        <TextWidget
          text="Sign in to see your spending"
          style={{ fontSize: 12, fontFamily: 'Inter-Medium', color: p.subtle, marginTop: 4 }}
        />
      </FlexWidget>
    );
  }

  const updatedLabel = snapshot.updatedAt
    ? `${snapshot.stale ? 'Offline · ' : ''}${format(snapshot.updatedAt, 'h:mm a')}`
    : 'Tap ↻ to load';

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: p.background,
        borderRadius: 20,
        paddingHorizontal: 16,
        paddingVertical: 12,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}>
      {/* Header: opens the app; refresh on the right */}
      <FlexWidget
        style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget clickAction="OPEN_APP" accessibilityLabel="Open Expensify" style={{ flex: 1 }}>
          <TextWidget
            text={`Spent in ${format(new Date(), 'MMMM')}`}
            style={{ fontSize: 12, fontFamily: 'Inter-Medium', color: p.subtle }}
          />
          <TextWidget
            text={formatToCurrency(snapshot.monthExpense)}
            maxLines={1}
            style={{ fontSize: 24, fontFamily: 'Inter-Bold', color: p.expense }}
          />
        </FlexWidget>
        <FlexWidget
          clickAction={WIDGET_REFRESH_ACTION}
          accessibilityLabel="Refresh"
          style={{ paddingLeft: 12, paddingVertical: 4, alignItems: 'flex-end' }}>
          <TextWidget text="↻" style={{ fontSize: 18, color: p.subtle }} />
          <TextWidget
            text={updatedLabel}
            style={{ fontSize: 10, fontFamily: 'Inter-Medium', color: p.subtle }}
          />
        </FlexWidget>
      </FlexWidget>

      {/* Today / income strip */}
      <FlexWidget
        clickAction="OPEN_APP"
        style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <TextWidget text="Today " style={{ fontSize: 12, fontFamily: 'Inter-Medium', color: p.subtle }} />
        <TextWidget
          text={formatToCurrency(snapshot.todayExpense)}
          style={{ fontSize: 12, fontFamily: 'Inter-SemiBold', color: p.title }}
        />
        <TextWidget text="   ·   Income " style={{ fontSize: 12, fontFamily: 'Inter-Medium', color: p.subtle }} />
        <TextWidget
          text={formatToCurrency(snapshot.monthIncome)}
          style={{ fontSize: 12, fontFamily: 'Inter-SemiBold', color: p.income }}
        />
      </FlexWidget>

      {/* Quick-add actions */}
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row' }}>
        <ActionButton label="+ Expense" type={1} p={p} />
        <ActionButton label="+ Income" type={2} p={p} />
      </FlexWidget>
    </FlexWidget>
  );
}

export function QuickSpendWidget({ snapshot }: { snapshot: WidgetSnapshot }) {
  return {
    light: <Body snapshot={snapshot} p={LIGHT} />,
    dark: <Body snapshot={snapshot} p={DARK} />,
  };
}
