import { api } from "@/shared/api/client";
import { AuthTokens } from "@/shared/types/api";

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export const authService = {
  async register(payload: RegisterPayload) {
    const response = await api.post<AuthTokens>("/api/auth/register", payload);
    return response.data;
  },
  async login(payload: LoginPayload) {
    const response = await api.post<AuthTokens>("/api/auth/login", payload);
    return response.data;
  },
};
