import { setAsyncValue } from '@/utils/functions';
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerForPushNotificationsCheck } from '@/utils/registerForPushNotificationsAsync';
import { format } from 'date-fns';
import * as Notifications from 'expo-notifications';
import { showToast } from '@/components/ToastMessage';

export function useReminderSettings() {
  const [enabled, setEnabled] = useState(false);
  const [time, setTime] = useState('');

  useEffect(() => {
    (async () => {
      const storedEnabled = await AsyncStorage.getItem('reminder-enable');
      const storedTime = await AsyncStorage.getItem('reminder-time');
      if (storedEnabled !== null) setEnabled(JSON.parse(storedEnabled));
      if (storedTime !== null) setTime(storedTime);
    })();
  }, []);

  /**
   * Resolves 'scheduled', 'denied' (notifications are off for the app - the
   * caller should offer to open phone settings) or 'failed'.
   */
  const scheduleNotification = useCallback(async (times?: string) => {
    try {
      const enabledNotification = await registerForPushNotificationsCheck({
        alertOnDenied: false,
      });
      if (!enabledNotification) {
        setEnabled(false);
        await AsyncStorage.setItem('reminder-enable', JSON.stringify(false));
        await AsyncStorage.removeItem('reminder-time');
        const existing = await Notifications.getAllScheduledNotificationsAsync();
        for (const n of existing) {
          if (n.identifier === 'Reminder') {
            await Notifications.cancelScheduledNotificationAsync(n.identifier);
          }
        }
        return 'denied' as const;
      }
      const date = new Date();

      let hour: number;
      let minute: number;
      let displayTime: string;

      if (times) {
        const [timePart, meridian] = times.split(' ');
        let [hours, minutes] = timePart.split(':').map(Number);

        if (meridian === 'PM' && hours !== 12) hours += 12;
        if (meridian === 'AM' && hours === 12) hours = 0;

        hour = hours;
        minute = minutes;
        displayTime = times;
      } else {
        hour = date.getHours();
        minute = date.getMinutes();
        displayTime = format(date, 'hh:mm a');
      }

      const scheduleDate = new Date();
      scheduleDate.setHours(hour, minute, 0, 0);

      if (scheduleDate <= new Date()) {
        scheduleDate.setDate(scheduleDate.getDate() + 1);
      }

      const existing = await Notifications.getAllScheduledNotificationsAsync();
      for (const n of existing) {
        if (n.identifier === 'Reminder') {
          await Notifications.cancelScheduledNotificationAsync(n.identifier);
        }
      }

      await Notifications.scheduleNotificationAsync({
        identifier: 'Reminder',
        content: {
          title: 'Today Reminder 🔔',
          body: "You have expenses to log for today. Don't forget to keep your budget on track!",
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: scheduleDate.getHours(),
          minute: scheduleDate.getMinutes(),
        },
      });

      await AsyncStorage.setItem('reminder-time', displayTime);
      await AsyncStorage.setItem('reminder-enable', JSON.stringify(true));
      setEnabled(true);
      setTime(displayTime);
      return 'scheduled' as const;
    } catch {
      showToast({
        text1: 'Couldn’t set the daily reminder',
        text2: 'Please try again.',
        type: 'error',
        position: 'bottom',
      });
      return 'failed' as const;
    }
  }, []);

  const disableNotification = useCallback(async () => {
    await setAsyncValue('reminder-enable', JSON.stringify(false));
    await AsyncStorage.removeItem('reminder-time');
    // Only this reminder - cancelAll would also wipe debt and payment reminders.
    await Notifications.cancelScheduledNotificationAsync('Reminder');
    setEnabled(false);
    setTime('');
  }, []);

  return {
    enabled,
    time,
    scheduleNotification,
    disableNotification,
  };
}
