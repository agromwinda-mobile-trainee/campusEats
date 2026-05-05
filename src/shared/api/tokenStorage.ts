import * as SecureStore from "expo-secure-store";

import { AuthTokens } from "@/shared/types/api";

const ACCESS_TOKEN_KEY = "campus_eats_access_token";
const REFRESH_TOKEN_KEY = "campus_eats_refresh_token";

export const tokenStorage = {
  async getTokens(): Promise<AuthTokens | null> {
    const [access, refresh] = await Promise.all([
      SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
    ]);

    if (!access || !refresh) {
      return null;
    }

    return { access, refresh };
  },
  async setTokens(tokens: AuthTokens) {
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.access),
      SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refresh),
    ]);
  },
  async clearTokens() {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    ]);
  },
};
