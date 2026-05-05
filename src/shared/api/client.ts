import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

import { useAuthStore } from "@/features/auth/hooks/useAuthStore";
import { env } from "@/shared/config/env";
import { tokenStorage } from "@/shared/api/tokenStorage";

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

const api = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: env.requestTimeoutMs,
});

api.interceptors.request.use(async (config) => {
  const token = useAuthStore.getState().tokens?.access;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryConfig | undefined;
    const isUnauthorized = error.response?.status === 401;

    if (!isUnauthorized || !originalRequest || originalRequest._retry) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    const currentTokens = useAuthStore.getState().tokens ?? (await tokenStorage.getTokens());
    if (!currentTokens?.refresh) {
      useAuthStore.getState().logout();
      await tokenStorage.clearTokens();
      return Promise.reject(error);
    }

    try {
      const refreshResponse = await axios.post(`${env.apiBaseUrl}/api/auth/token/refresh`, {
        refresh: currentTokens.refresh,
      });

      const newTokens = {
        access: refreshResponse.data.access,
        refresh: refreshResponse.data.refresh ?? currentTokens.refresh,
      };

      useAuthStore.getState().setTokens(newTokens);
      await tokenStorage.setTokens(newTokens);
      originalRequest.headers.Authorization = `Bearer ${newTokens.access}`;
      return api(originalRequest);
    } catch (refreshError) {
      useAuthStore.getState().logout();
      await tokenStorage.clearTokens();
      return Promise.reject(refreshError);
    }
  }
);

export { api };
