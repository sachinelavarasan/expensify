import { requireOptionalNativeModule } from 'expo';

type AppRestartModule = { restart(): boolean };

// Optional: builds made before this module existed don't have it, and an
// over-the-air update can still reach them.
const AppRestart = requireOptionalNativeModule<AppRestartModule>('AppRestart');

/**
 * Close the app process and open it again as a cold start.
 * Returns false when this build has no native support - callers should fall
 * back to Updates.reloadAsync().
 */
export function hardRestart(): boolean {
  try {
    return AppRestart?.restart() ?? false;
  } catch {
    return false;
  }
}
