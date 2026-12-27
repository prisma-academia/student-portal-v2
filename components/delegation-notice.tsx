"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { delegatedTab, exitDelegation, useAuthStore } from "@/stores/auth-store";

export function DelegationNotice({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const user = useAuthStore((s) => s.user);
  const hydrated = useAuthStore((s) => s._hasHydrated);
  const [clock, setClock] = useState<{staff: string; seconds: number} | null>(null);
  useEffect(() => {
    if (!hydrated || !delegatedTab || path === "/staff-login") return;
    const tick = () => {
      const info = JSON.parse(sessionStorage.getItem("delegation") || "null");
      const seconds = Math.ceil((info?.expires - Date.now()) / 1000);
      if (!useAuthStore.getState().token?.startsWith("sso_") || !(seconds > 0)) {
        exitDelegation();
        return;
      }
      setClock({ staff: info.staff, seconds });
    };
    tick();
    const timer = setInterval(tick, 1000);
    window.addEventListener("pageshow", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pageshow", tick);
    };
  }, [hydrated, path]);
  if (!hydrated || !delegatedTab || path === "/staff-login") return children;
  if (!clock) return null;
  return (
    <div className="flex h-dvh flex-col">
      <div role="region" aria-label="Staff session" className="relative shrink-0 z-[99999] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-amber-300 px-3 py-2 text-center text-sm text-black shadow">
        <strong>You are signed in as a student &middot; {user?.personalInfo?.firstName} {user?.personalInfo?.lastName} &middot; {user?.regNumber}</strong>
        <span>Staff &middot; {clock.staff} &middot; All actions are recorded</span>
        <span role="timer">{Math.floor(clock.seconds / 60)}:{String(clock.seconds % 60).padStart(2, "0")}</span>
        <button className="rounded bg-black px-3 py-1 font-bold text-white" onClick={exitDelegation}>Exit Student Session</button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
      {path.startsWith("/auth/") ? <p>Account security changes are unavailable during staff access. <a href="/">Return home</a></p> : children}
      </div>
    </div>
  );
}
