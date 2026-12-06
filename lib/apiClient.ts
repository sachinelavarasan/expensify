import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

import { setStoredAccessToken, setStoredTokens, clearStoredTokens } from './secureStorage';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  notifyUnauthorized,
  setAccessToken,
  setTokens,
} from './tokenStore';

interface ApiErrorBody {
  message?: unknown;
  error?: unknown;
  code?: string;
  validationErrors?: { property: string; message: string }[];
}

export function getApiErrorMessage(err: unknown, fallback = 'Something went wrong') {
  const data = (err as AxiosError<ApiErrorBody>)?.response?.data;
  if (!data) return fallback;
  if (typeof data.message === 'string') return data.message;
  if (data.validationErrors?.length) return data.validationErrors[0].message;
  if (typeof data.error === 'string') return data.error;
  return fallback;
}

export function getApiErrorCode(err: unknown): string | undefined {
  return (err as AxiosError<ApiErrorBody>)?.response?.data?.code;
}

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export const apiClient = axios.create({ baseURL: API_URL });

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string> | null = null;

const REFRESH_RETRY_DELAYS_MS = [800, 2000];

// The API is serverless: the first request after the app has sat in the
// background often lands on a cold start and gets a 5xx/timeout. Retry those
// (never a 401/403 - that's a real "session over") so resuming the app
// recovers on its own instead of failing the screen's first load.
async function postRefreshWithRetry(refreshToken: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await axios.post(
        `${API_URL}/expensify/auth/refresh-token`,
        { refreshToken },
        { timeout: 20000 },
      );
    } catch (err) {
      const status = (err as AxiosError)?.response?.status;
      const retryable = status === undefined || status >= 500 || status === 429;
      if (!retryable || attempt >= REFRESH_RETRY_DELAYS_MS.length) throw err;
      await new Promise((r) => setTimeout(r, REFRESH_RETRY_DELAYS_MS[attempt]));
    }
  }
}

async function refreshAccessToken(): Promise<string> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new Error('No refresh token available');
  }
  const response = await postRefreshWithRetry(refreshToken);
  const newAccessToken = response.data.accessToken as string;
  // Newer servers also rotate the refresh token (sliding session); older ones don't.
  const newRefreshToken = response.data.refreshToken as string | undefined;
  if (newRefreshToken) {
    setTokens({ accessToken: newAccessToken, refreshToken: newRefreshToken });
    await setStoredTokens({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  } else {
    setAccessToken(newAccessToken);
    await setStoredAccessToken(newAccessToken);
  }
  return newAccessToken;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;

    if (error.response?.status !== 401 || !originalRequest || originalRequest._retry) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }
      const newAccessToken = await refreshPromise;
      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      // Sign out only when the server actually rejected the session. A server
      // error, timeout or cold start (5xx, 429, no response) is temporary:
      // signing out then would send someone to the login screen - and wipe
      // their app PIN - just because the API hiccuped.
      const status = (refreshError as AxiosError)?.response?.status;
      const isAuthRejection = status === 401 || status === 403;
      if (isAuthRejection) {
        clearTokens();
        await clearStoredTokens();
        notifyUnauthorized();
      }
      return Promise.reject(refreshError);
    }
  },
);
