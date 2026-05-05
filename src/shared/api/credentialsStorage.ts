import * as SecureStore from "expo-secure-store";

const LOGIN_USERNAME_KEY = "campus_eats_login_username";
const LOGIN_PASSWORD_KEY = "campus_eats_login_password";

export const credentialsStorage = {
  async getCredentials(): Promise<{ username: string; password: string } | null> {
    const [username, password] = await Promise.all([
      SecureStore.getItemAsync(LOGIN_USERNAME_KEY),
      SecureStore.getItemAsync(LOGIN_PASSWORD_KEY),
    ]);

    if (!username || !password) return null;
    return { username, password };
  },
  async setCredentials(credentials: { username: string; password: string }) {
    await Promise.all([
      SecureStore.setItemAsync(LOGIN_USERNAME_KEY, credentials.username),
      SecureStore.setItemAsync(LOGIN_PASSWORD_KEY, credentials.password),
    ]);
  },
  async clearCredentials() {
    await Promise.all([
      SecureStore.deleteItemAsync(LOGIN_USERNAME_KEY),
      SecureStore.deleteItemAsync(LOGIN_PASSWORD_KEY),
    ]);
  },
};
