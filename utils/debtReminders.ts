import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AxiosError } from 'axios';
import { addDays, differenceInCalendarDays, format, parseISO, startOfDay } from 'date-fns';

import { apiClient } from '@/lib/apiClient';
import { formatToCurrency } from '@/utils/formatter';
import { hasNotificationPermission } from '@/utils/registerForPushNotificationsAsync';
import { IDebt } from '@/types';

const IDENTIFIER_PREFIX = 'debt-reminder:';
const MUTED_KEY = 'debt-reminders-muted';
const TIME_KEY = 'debt-reminder-time';
export const DEFAULT_DEBT_REMINDER_TIME = '09:00 AM';
// Days relative to the due date: the day before, the day itself, and one
// follow-up if it's still open three days later.
const OFFSETS = [-1, 0, 3] as const;

export type DebtDueStatus =
  | { kind: 'overdue'; days: number }
  | { kind: 'today' }
  | { kind: 'soon'; days: number }
  | { kind: 'later'; days: number };

/** Null when there's nothing to say: no due date, or already settled. */
export function getDebtDueStatus(
  dueDate: string | null | undefined,
  remaining: number,
  today: Date = new Date(),
): DebtDueStatus | null {
  if (!dueDate || remaining <= 0) return null;
  const days = differenceInCalendarDays(parseISO(dueDate), today);
  if (days < 0) return { kind: 'overdue', days: -days };
  if (days === 0) return { kind: 'today' };
  if (days <= 7) return { kind: 'soon', days };
  return { kind: 'later', days };
}

export function describeDueStatus(status: DebtDueStatus): string {
  switch (status.kind) {
    case 'overdue':
      return `Overdue by ${status.days} ${status.days === 1 ? 'day' : 'days'}`;
    case 'today':
      return 'Due today';
    case 'soon':
      return status.days === 1 ? 'Due tomorrow' : `Due in ${status.days} days`;
    case 'later':
      return `Due in ${status.days} days`;
  }
}

function remainingOf(debt: Pick<IDebt, 'exp_dt_amount' | 'repaid_amount'>) {
  return Math.max(Number(debt.exp_dt_amount) - (Number(debt.repaid_amount) || 0), 0);
}

/** Text the user can send to someone who owes them money. */
export function buildDebtNudgeMessage(args: {
  name: string;
  total: number;
  remaining: number;
  dueDate?: string | null;
}) {
  const { name, total, remaining, dueDate } = args;
  const amountText =
    remaining < total
      ? `the remaining ${formatToCurrency(remaining)} (of ${formatToCurrency(total)})`
      : formatToCurrency(remaining);
  const status = getDebtDueStatus(dueDate, remaining);
  const dueText = dueDate ? format(parseISO(dueDate), 'do MMM') : '';
  let when = '';
  if (status?.kind === 'overdue') when = `, which was due on ${dueText}`;
  else if (status?.kind === 'today') when = ', which is due today';
  else if (status) when = `, due on ${dueText}`;
  return `Hi ${name}, just a friendly reminder about ${amountText}${when}. Thanks!`;
}

// ---- Per-debt mute (device-local) ----

async function readMuted(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(MUTED_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

export async function isDebtReminderMuted(debtId: string): Promise<boolean> {
  return (await readMuted()).has(debtId);
}

export async function setDebtReminderMuted(debtId: string, muted: boolean): Promise<void> {
  const set = await readMuted();
  if (muted) set.add(debtId);
  else set.delete(debtId);
  await AsyncStorage.setItem(MUTED_KEY, JSON.stringify(Array.from(set)));
}

// ---- Reminder time (device-local, one for all debts) ----

/** "hh:mm a", e.g. "09:00 AM". */
export async function getDebtReminderTime(): Promise<string> {
  try {
    return (await AsyncStorage.getItem(TIME_KEY)) || DEFAULT_DEBT_REMINDER_TIME;
  } catch {
    return DEFAULT_DEBT_REMINDER_TIME;
  }
}

export async function setDebtReminderTime(time: string): Promise<void> {
  await AsyncStorage.setItem(TIME_KEY, time);
}

function parseTime(time: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(time.trim());
  if (!match) return { hour: 9, minute: 0 };
  let hour = Number(match[1]) % 12;
  if (match[3].toUpperCase() === 'PM') hour += 12;
  return { hour, minute: Number(match[2]) };
}

// ---- Scheduling ----

function notificationText(debt: IDebt, offset: number) {
  const amount = formatToCurrency(remainingOf(debt));
  const name = debt.exp_dt_person_name;
  const owedToMe = debt.exp_dt_direction === 'owed_to_me';
  const when = offset < 0 ? 'due tomorrow' : offset === 0 ? 'due today' : 'overdue';
  return {
    title: owedToMe ? `${name} owes you ${amount}` : `You owe ${name} ${amount}`,
    body:
      offset > 0
        ? owedToMe
          ? `It's ${when}. Tap to log a repayment or send a reminder.`
          : `It's ${when}. Tap to log your repayment.`
        : owedToMe
          ? `It's ${when}. Tap to send them a reminder.`
          : `It's ${when}.`,
  };
}

/**
 * Re-creates every debt due-date notification from the server's list.
 * Debt reminders are one-shot dates, so this runs on launch/foreground and
 * after any debt change; settled or deleted debts simply aren't rescheduled.
 * Never prompts for permission (that happens when the user turns one on).
 */
export async function syncDebtReminders(): Promise<void> {
  try {
    if (!(await hasNotificationPermission())) return;

    const [res, muted, time] = await Promise.all([
      apiClient.get<IDebt[]>('/expensify/debts'),
      readMuted(),
      getDebtReminderTime(),
    ]);
    const { hour, minute } = parseTime(time);

    const existing = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      existing
        .filter((n) => n.identifier.startsWith(IDENTIFIER_PREFIX))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );

    const now = new Date();
    const jobs: Promise<string>[] = [];
    for (const debt of res.data || []) {
      if (!debt.exp_dt_due_date || muted.has(debt.exp_dt_id)) continue;
      if (remainingOf(debt) <= 0) continue;

      const due = startOfDay(parseISO(debt.exp_dt_due_date));
      for (const offset of OFFSETS) {
        const at = addDays(due, offset);
        at.setHours(hour, minute, 0, 0);
        if (at <= now) continue;
        jobs.push(
          Notifications.scheduleNotificationAsync({
            identifier: `${IDENTIFIER_PREFIX}${debt.exp_dt_id}:${offset}`,
            content: {
              ...notificationText(debt, offset),
              data: { type: 'debt-reminder', debtId: debt.exp_dt_id },
            },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
          }),
        );
      }
    }
    await Promise.all(jobs);
  } catch (error) {
    if ((error as AxiosError)?.response?.status === 401) return;
    console.warn('Failed to sync debt reminders', error);
  }
}
