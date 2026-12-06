import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/apiClient';
import { IExpUser } from '@/types';

export const useEnableNotificationToken = () => {
  return useMutation({
    mutationFn: async (data: { token: string }) => {
      if (!data.token) throw new Error('Notification token not found');

      const res = await apiClient.post('/expensify/enable-notification', data);
      return res.data;
    },

    // Background registration on sign-in - nothing for the user to act on.
    onError: (err) => {
      console.warn('Enable notification token failed:', (err as Error).message);
    },
  });
};

export const useDisableNotificationToken = () => {
  return useMutation({
    mutationFn: async (token: string) => {
      if (!token) throw new Error('Notification token not found');

      const res = await apiClient.put('/expensify/disable-notification', { token });
      return res.data;
    },

    onError: (err) => {
      console.warn('Disable notification token failed:', (err as Error).message);
    },
  });
};

export const useUserSettingChanges = () => {
  return useMutation({
    mutationFn: async (data: Partial<IExpUser>) => {
      const res = await apiClient.post('/expensify/setting-changes', data);
      return res.data;
    },
    // No onError: every caller shows its own error toast.
  });
};
