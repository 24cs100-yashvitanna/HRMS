import { create } from "zustand";
import { persist } from "zustand/middleware";
import { CURRENT_USER } from "@/mock-data/employees";

export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      login: (email) => set({ user: { ...CURRENT_USER, email: email || CURRENT_USER.email }, isAuthenticated: true }),
      logout: () => set({ user: null, isAuthenticated: false }),
    }),
    { name: "nw-auth" }
  )
);
