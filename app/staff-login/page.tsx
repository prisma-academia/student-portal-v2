"use client";

import { useEffect, useRef, useState } from "react";
import { getConfig } from "@/lib/config";
import { useAuthStore } from "@/stores/auth-store";

export default function StaffLogin() {
  const started = useRef(false);
  const [message, setMessage] = useState("Opening student session...");
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = location.hash.slice(1);
    history.replaceState(null, "", location.pathname);
    async function exchange() {
      if (!/^[a-f0-9]{64}$/.test(code)) throw new Error();
      const response = await fetch(getConfig().baseUrl + "/api/v1/student-sso/exchange", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }), cache: "no-store",
      });
      if (!response.ok) throw new Error();
      const { data } = await response.json();
      sessionStorage.setItem("delegated", "yes");
      sessionStorage.setItem("delegation", JSON.stringify({ staff: data.staff, expires: Date.parse(data.expires) }));
      useAuthStore.getState().logIn({ user: data.student, token: data.token, refreshToken: "" });
      location.replace("/");
    }
    exchange().catch(() => setMessage("Unable to open this session. Close this tab and try again from the staff console."));
  }, []);
  return <main className="p-8" role="status">{message}</main>;
}
