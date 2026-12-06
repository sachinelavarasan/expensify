import { addDays, differenceInCalendarDays, parseISO, startOfDay } from 'date-fns';

const DAYS_PER_MONTH = 30.4375;

export type GoalStatus =
  | 'completed' // saved >= target
  | 'not_started' // nothing saved yet
  | 'on_track' // projected to finish on or before the target date
  | 'behind' // projected to finish after the target date
  | 'overdue' // target date passed and not completed
  | 'no_deadline'; // saving, but no target date to compare against

export interface GoalProgress {
  target: number;
  saved: number;
  remaining: number;
  percentage: number;
  status: GoalStatus;
  /** Average saved per month since the first contribution; null until there is one. */
  monthlyPace: number | null;
  /** When the goal completes at the current pace; null when it can't be projected. */
  projectedDate: Date | null;
  /** Per-month amount still needed to hit the target date; null without a future target date. */
  neededPerMonth: number | null;
}

interface Input {
  target: number;
  saved: number;
  targetDate?: string | null;
  firstContributionDate?: string | null;
  today?: Date;
}

/**
 * Pure goal maths shared by the list card and the detail screen.
 *
 * Pace is total saved / months since the first contribution, with the
 * elapsed time floored at one month - otherwise a single deposit made today
 * would extrapolate to an absurd rate and an "on track" verdict.
 */
export function getGoalProgress({
  target,
  saved,
  targetDate,
  firstContributionDate,
  today = new Date(),
}: Input): GoalProgress {
  const now = startOfDay(today);
  const safeTarget = Math.max(target, 0);
  const safeSaved = Math.max(saved, 0);
  const remaining = Math.max(safeTarget - safeSaved, 0);
  const percentage = safeTarget > 0 ? Math.min((safeSaved / safeTarget) * 100, 100) : 0;
  const deadline = targetDate ? startOfDay(parseISO(targetDate)) : null;

  let monthlyPace: number | null = null;
  if (firstContributionDate && safeSaved > 0) {
    const elapsedDays = differenceInCalendarDays(now, parseISO(firstContributionDate));
    const elapsedMonths = Math.max(elapsedDays / DAYS_PER_MONTH, 1);
    monthlyPace = safeSaved / elapsedMonths;
  }

  const projectedDate =
    remaining === 0
      ? null
      : monthlyPace && monthlyPace > 0
        ? addDays(now, Math.ceil((remaining / monthlyPace) * DAYS_PER_MONTH))
        : null;

  let neededPerMonth: number | null = null;
  if (deadline && remaining > 0) {
    const daysLeft = differenceInCalendarDays(deadline, now);
    if (daysLeft > 0) {
      // Under a month left means the whole remainder is due this month.
      neededPerMonth = remaining / Math.max(daysLeft / DAYS_PER_MONTH, 1);
    }
  }

  let status: GoalStatus;
  if (safeTarget > 0 && remaining === 0) status = 'completed';
  else if (deadline && differenceInCalendarDays(deadline, now) < 0) status = 'overdue';
  else if (safeSaved === 0) status = 'not_started';
  else if (!deadline) status = 'no_deadline';
  else if (projectedDate && projectedDate <= deadline) status = 'on_track';
  else status = 'behind';

  return {
    target: safeTarget,
    saved: safeSaved,
    remaining,
    percentage,
    status,
    monthlyPace,
    projectedDate,
    neededPerMonth,
  };
}

export const GOAL_ICONS = [
  'savings',
  'flight',
  'home',
  'directions-car',
  'school',
  'phone-iphone',
  'laptop',
  'card-giftcard',
  'favorite',
  'medical-services',
  'celebration',
  'beach-access',
] as const;
