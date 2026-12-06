import 'expo-router/entry';

import { getWidgetLib } from './widgets/nativeWidget';

// Home-screen widget (Android only). Registered at the entry point, not inside
// a component, so it also works when Android launches JS headlessly to update
// the widget without opening the app. getWidgetLib() is null on iOS and on any
// build without the widget's native module, so this can never crash startup.
const widgetLib = getWidgetLib();
if (widgetLib) {
  const { widgetTaskHandler } = require('./widgets/widgetTaskHandler');
  widgetLib.registerWidgetTaskHandler(widgetTaskHandler);
}
