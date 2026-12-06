'use no memo';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { QuickSpendWidget, QUICK_SPEND_WIDGET_NAME, WIDGET_REFRESH_ACTION } from './QuickSpendWidget';
import { getWidgetSnapshot } from './widgetData';

/**
 * Runs as a headless JS task (the app UI may not be open). Android calls it
 * when the widget is added, resized, on its 30-min update tick, and on taps
 * whose clickAction isn't OPEN_APP / OPEN_URI (i.e. the refresh button).
 */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  if (props.widgetInfo.widgetName !== QUICK_SPEND_WIDGET_NAME) return;

  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      props.renderWidget(QuickSpendWidget({ snapshot: await getWidgetSnapshot() }));
      break;
    case 'WIDGET_CLICK':
      if (props.clickAction === WIDGET_REFRESH_ACTION) {
        props.renderWidget(QuickSpendWidget({ snapshot: await getWidgetSnapshot() }));
      }
      break;
    default:
      break;
  }
}
