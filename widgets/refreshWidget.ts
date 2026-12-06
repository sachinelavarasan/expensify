import { clearWidgetSnapshot, getWidgetSnapshot } from './widgetData';
import { getWidgetLib } from './nativeWidget';

let inFlight: Promise<void> | null = null;

/**
 * Re-render every placed QuickSpend widget from inside the app. No-op on
 * iOS/web and on builds without the widget's native module, and costs no API
 * call when no widget is on the home screen (renderWidget only runs per
 * placed widget).
 */
export function refreshHomeWidget(): Promise<void> {
  const lib = getWidgetLib();
  if (!lib) return Promise.resolve();
  if (inFlight) return inFlight;

  // Loaded lazily: QuickSpendWidget imports the widget library's components.
  const { QuickSpendWidget, QUICK_SPEND_WIDGET_NAME } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./QuickSpendWidget') as typeof import('./QuickSpendWidget');

  let snapshotPromise: ReturnType<typeof getWidgetSnapshot> | null = null;
  inFlight = lib
    .requestWidgetUpdate({
      widgetName: QUICK_SPEND_WIDGET_NAME,
      // Fetch once and share between multiple placed copies of the widget.
      renderWidget: async () => {
        snapshotPromise ??= getWidgetSnapshot();
        return QuickSpendWidget({ snapshot: await snapshotPromise });
      },
    })
    .catch((err) => console.warn('Widget refresh failed:', err))
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Wipe cached figures and show the signed-out state (call on sign-out). */
export async function resetHomeWidget() {
  await clearWidgetSnapshot();
  await refreshHomeWidget();
}
