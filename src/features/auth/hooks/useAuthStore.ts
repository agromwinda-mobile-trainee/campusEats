import { create } from "zustand";
import { persist } from "zustand/middleware";

import { User } from "@/shared/types/api";

export interface AuthState {
  tokens: { access: string; refresh: string } | null;
  user: UserProfile | null;
  bootstrapped: boolean;
  setTokens: (tokens: { access: string; refresh: string } | null) => void;
  setUser: (user: UserProfile | null) => void;
  setBootstrapped: (value: boolean) => void;
  logout: () => void;
  updateFollowers: (delta: number) => void;
}

export interface UserProfile extends User {
  bio?: string;
  avatar?: string;
  followers_count: number;
  following_count: number;
  videos_count: number;
  is_following: boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      tokens: null,
      user: null,
      bootstrapped: false,
      setTokens: (tokens) => set({ tokens }),
      setUser: (user) => set({ user }),
      setBootstrapped: (bootstrapped) => set({ bootstrapped }),
      logout: () => set({ tokens: null, user: null }),
      updateFollowers: (delta) =>
        set((state) =>
          state.user
            ? { user: { ...state.user, followers_count: Math.max(0, state.user.followers_count + delta) } }
            : {}
        ),
    }),
    { name: "auth-storage" }
  )
);
