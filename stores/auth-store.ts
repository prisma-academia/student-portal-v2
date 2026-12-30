import { resetAnalyticsSession } from "@/lib/analytics";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { getConfig } from "@/lib/config";
import type { Student } from "@/types/student";

export type AuthState = {
  user: Student | null;
  token: string | null;
  refreshToken: string | null;
  _hasHydrated: boolean;
  setHasHydrated: (v: boolean) => void;
  logIn: (p: { user: Student; token: string; refreshToken: string }) => void;
  setUser: (user: Student) => void;
  logOut: () => void;
};

/** Drop fields that must never sit in localStorage (older APIs sent the hash). */
export function sanitizeStudent(user: Student): Student {
  const rest = { ...user } as Student & { password?: unknown };
  delete rest.password;
  return rest;
}

export const delegatedTab = typeof window !== "undefined" &&
  (location.pathname === "/staff-login" || sessionStorage.getItem("delegated") === "yes");

export function exitDelegation() {
  const token = useAuthStore.getState().token;
  if (token?.startsWith("sso_")) {
    void fetch(getConfig().baseUrl + "/api/v1/student-sso/end", {
      method: "POST", headers: { Authorization: "Bearer " + token }, keepalive: true,
    }).catch(() => {});
  }
  sessionStorage.removeItem("abcn_student_portal");
  sessionStorage.removeItem("delegated");
  sessionStorage.removeItem("delegation");
  const url = new URL(location.origin);
  url.hostname = url.hostname.replace(/^portal\./, "console.");
  location.replace(url.href);
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      refreshToken: null,
      _hasHydrated: false,
      setHasHydrated: (v) => set({ _hasHydrated: v }),
      logIn: ({ user, token, refreshToken }) =>
        set({ user: sanitizeStudent(user), token, refreshToken }),
      setUser: (user) => set({ user: sanitizeStudent(user) }),
      logOut: () => {
        resetAnalyticsSession();
        return delegatedTab ? exitDelegation() : set({ user: null, token: null, refreshToken: null });
      },
    }),
    {
      name: "abcn_student_portal",
      storage: createJSONStorage(() => delegatedTab ? sessionStorage : localStorage),
      partialize: (s) => ({
        user: s.user ? sanitizeStudent(s.user) : null,
        token: s.token,
        refreshToken: s.refreshToken,
      }),
    },
  ),
);
