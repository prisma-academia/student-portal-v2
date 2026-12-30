"use client";

import { trackEvent } from "@/lib/analytics";
import { useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { launchLms } from "@/lib/api/lms";

/**
 * One-click sign-in to the LMS: asks the api for a one-time link, then leaves for it in
 * this tab (window.open after an await is caught by popup blockers). The button stays
 * busy while the page leaves, and un-sticks when Back restores this page from the cache.
 */
export function useOpenLms() {
  const m = useMutation({
    mutationFn: async () => {
      const res = await launchLms();
      if (!res.ok) throw new Error(res.message || "The LMS could not be opened. Try again.");
      if (!res.data?.url) trackEvent("lms_link_missing");
      if (!res.data?.url) throw new Error("The LMS didn't return a sign-in link. Try again.");
      return res.data.url;
    },
    onSuccess: (url) => {
      window.location.href = url;
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const { reset } = m;
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) reset();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [reset]);
  return { open: () => m.mutate(), busy: m.isPending || m.isSuccess };
}
