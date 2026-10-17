import { create } from "zustand";

interface User {
  id: string;
  fullName: string;
  username?: string;
  email: string;
  referralCode?: string;
  role?: "user" | "sub_admin" | "main_admin";
}

interface AuthState {
  accessToken: string | null;
  user: User | null;
  setAccessToken: (token: string) => void;
  setUser: (user: User) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  setAccessToken: (token) => set({ accessToken: token }),
  setUser: (user) => set({ user }),
  logout: () => set({ accessToken: null, user: null }),
}));