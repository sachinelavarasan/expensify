import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { setAsyncValue } from './functions';
import { NotificationChannelColor } from './Colors';

export async function registerForPushNotificationsAsync() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: NotificationChannelColor,
    });
  }

  if (Device.isDevice) {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      throw new Error('Permission not granted to get push token for push notification!');
    }
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
    if (!projectId) {
      throw new Error('Project ID not found');
    }
    try {
      const pushTokenString = (
        await Notifications.getExpoPushTokenAsync({
          projectId,
        })
      ).data;
      await setAsyncValue('@fcm_token', pushTokenString);
      return pushTokenString;
    } catch (e: unknown) {
      throw new Error(`${e}`);
    }
  } else {
    throw new Error('Must use physical device for push notifications');
  }
}

// Used to gate locally-scheduled reminders (Notifications.scheduleNotificationAsync),
// which only need permission - unlike registerForPushNotificationsAsync above, which
// needs a physical device to obtain a remote push token. Gating this on Device.isDevice
// too would leave the reminder permanently un-schedulable on simulators/emulators.
export async function registerForPushNotificationsCheck(
  // false: the caller explains a refusal itself (e.g. with an "Open settings"
  // dialog) instead of the plain native alert.
  { alertOnDenied = true }: { alertOnDenied?: boolean } = {},
) {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: NotificationChannelColor,
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') {
    if (alertOnDenied) alert('Permission not granted to schedule reminder notifications!');
    return false;
  }
  return true;
}

// Same channel setup as above, but never prompts and never alerts: for
// background work (reminder resyncs on launch/foreground, budget alerts)
// that must stay silent when the user has turned notifications off.
export async function hasNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: NotificationChannelColor,
    });
  }
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted';
}
