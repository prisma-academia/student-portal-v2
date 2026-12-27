"use client";

import { DelegationNotice } from "./delegation-notice";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { useLayoutEffect, useState } from "react";
import { Toaster } from "sonner";
import { NavProgress } from "@/components/system/nav-progress";
import { useAuthStore } from "@/stores/auth-store";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  useLayoutEffect(() => {
    const markHydrated = () => {
      useAuthStore.setState({ _hasHydrated: true });
    };
    const unsub = useAuthStore.persist.onFinishHydration(markHydrated);
    // Persist can finish synchronously (sync localStorage) before this effect runs,
    // so onFinishHydration listeners would never fire.
    if (useAuthStore.persist.hasHydrated()) {
      markHydrated();
    }
    return unsub;
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <NavProgress />
        <DelegationNotice>{children}</DelegationNotice>
        <Toaster
          position="top-center"
          richColors
          closeButton
          toastOptions={{ className: "font-sans" }}
        />
      </MotionConfig>
    </QueryClientProvider>
  );
}
