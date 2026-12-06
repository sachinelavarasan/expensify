import * as SecureStore from 'expo-secure-store';

// The PIN lives in the OS keystore (Keychain / Android Keystore) via
// SecureStore - never in AsyncStorage. Hashing a 4-digit PIN would add
// nothing: 10k candidates are trivially brute-forced offline either way, so
// the protection is the keystore plus the attempt limit below.
const PIN_KEY = 'expensify-app-lock-pin';
const TIMEOUT_KEY = 'expensify-app-lock-timeout';
const ATTEMPTS_KEY = 'expensify-app-lock-attempts';

export const PIN_LENGTH = 4;

export const LOCK_TIMEOUT_OPTIONS = [
  { ms: 30_000, label: 'After 30 seconds' },
  { ms: 60_000, label: 'After 1 minute' },
  { ms: 5 * 60_000, label: 'After 5 minutes' },
] as const;
export const DEFAULT_LOCK_TIMEOUT = LOCK_TIMEOUT_OPTIONS[0].ms;

// Wrong attempts allowed before a cooldown, and the cooldown curve.
const FREE_ATTEMPTS = 5;
const BASE_COOLDOWN_MS = 30_000;
const MAX_COOLDOWN_MS = 15 * 60_000;

export interface AttemptState {
  failures: number;
  lockedUntil: number; // epoch ms; 0 = not cooling down
}

export async function getPin() {
  return SecureStore.getItemAsync(PIN_KEY);
}

export async function setPin(pin: string) {
  await SecureStore.setItemAsync(PIN_KEY, pin);
  await resetAttempts();
}

export async function clearPin() {
  await Promise.all([
    SecureStore.deleteItemAsync(PIN_KEY),
    SecureStore.deleteItemAsync(ATTEMPTS_KEY),
  ]);
}

export async function getLockTimeout() {
  const raw = await SecureStore.getItemAsync(TIMEOUT_KEY);
  const value = Number(raw);
  return LOCK_TIMEOUT_OPTIONS.some((o) => o.ms === value) ? value : DEFAULT_LOCK_TIMEOUT;
}

export async function setLockTimeout(ms: number) {
  await SecureStore.setItemAsync(TIMEOUT_KEY, String(ms));
}

// Persisted so killing and relaunching the app doesn't reset the counter.
export async function getAttempts(): Promise<AttemptState> {
  try {
    const raw = await SecureStore.getItemAsync(ATTEMPTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { failures: 0, lockedUntil: 0 };
}

export async function resetAttempts() {
  await SecureStore.deleteItemAsync(ATTEMPTS_KEY);
}

export async function recordFailure(): Promise<AttemptState> {
  const current = await getAttempts();
  const failures = current.failures + 1;
  let lockedUntil = 0;
  if (failures >= FREE_ATTEMPTS) {
    const cooldown = Math.min(BASE_COOLDOWN_MS * 2 ** (failures - FREE_ATTEMPTS), MAX_COOLDOWN_MS);
    lockedUntil = Date.now() + cooldown;
  }
  const next = { failures, lockedUntil };
  await SecureStore.setItemAsync(ATTEMPTS_KEY, JSON.stringify(next));
  return next;
}

export const attemptsBeforeCooldown = (failures: number) => Math.max(FREE_ATTEMPTS - failures, 0);
