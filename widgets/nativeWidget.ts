import { Platform, TurboModuleRegistry } from 'react-native';

type WidgetLib = typeof import('react-native-android-widget');

let cached: WidgetLib | null | undefined;

/**
 * react-native-android-widget resolves its native module at *import* time with
 * TurboModuleRegistry.getEnforcing, which throws on any binary built before the
 * widget was added. So never import it statically from code that runs at app
 * start - load it through here, which returns null (widget features silently
 * off) when the native module isn't present, instead of crashing the app.
 */
export function getWidgetLib(): WidgetLib | null {
  if (cached !== undefined) return cached;
  cached = null;
  if (Platform.OS !== 'android') return cached;
  try {
    if (TurboModuleRegistry.get('AndroidWidget')) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      cached = require('react-native-android-widget') as WidgetLib;
    }
  } catch {
    cached = null;
  }
  return cached;
}
