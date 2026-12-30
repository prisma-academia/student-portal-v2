"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackPageView } from "@/lib/analytics";
import { ReplayControl } from "@/lib/analytics/controls";

export function Telemetry() {
  const pathname = usePathname();
  useEffect(() => { trackPageView(); }, [pathname]);
  return <ReplayControl />;
}
