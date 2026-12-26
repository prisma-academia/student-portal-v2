"use client";
import { useEffect, useState } from "react";
import { getConfig } from "@/lib/config";
const key = "delegatedSession";
async function call(path, body, method = body ? "POST" : "GET") {
  const r = await fetch(getConfig().baseUrl + "/api/v1" + path, {
    method,
    headers: {
      Authorization: "Bearer " + (sessionStorage.getItem(key) || ""),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (r.headers.get("content-type")?.includes("pdf")) {
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = "student-document.pdf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return "Downloaded";
  }
  const result = await r.json();
  if (!r.ok || result.ok === false)
    throw Error(result.message || "Request denied");
  return result.data ?? result;
}
function Details({ value }) {
  if (value == null) return null;
  if (typeof value !== "object") return <span>{String(value)}</span>;
  return (
    <div style={{ marginLeft: 12 }}>
      {Object.entries(value)
        .filter(([k]) => !["__v", "_id", "password"].includes(k))
        .map(([k, v]) => (
          <div key={k}>
            <strong>{k} </strong>
            <Details value={v} />
          </div>
        ))}
    </div>
  );
}
export default function StaffAccess() {
  const [s, set] = useState(null),
    [message, msg] = useState("Opening portal?"),
    [data, show] = useState(null),
    [busy, lock] = useState(false),
    [now, tick] = useState(0);
  useEffect(() => {
    let active = true;
    async function start() {
      const code = location.hash.slice(1);
      if (code) {
        history.replaceState(null, "", location.pathname);
        sessionStorage.removeItem(key);
        const { token } = await call("/portal-access/exchange", { code });
        sessionStorage.setItem(key, token);
      }
      const info = await call("/portal-access/session");
      if (active) {
        tick(Date.now());
        set(info);
        msg("");
      }
    }
    const id = setTimeout(() => start().catch((e) => msg(e.message)), 0);
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => {
      active = false;
      clearTimeout(id);
      clearInterval(timer);
    };
  }, []);
  async function exit() {
    set(null);
    show(null);
    msg("Session closed. Return to the staff console.");
    try {
      await call("/portal-access/exit", {});
    } finally {
      sessionStorage.removeItem(key);
      window.close();
    }
  }
  async function run(path, body, method) {
    lock(true);
    msg("");
    try {
      const value = await call(path, body, method);
      const info = await call("/portal-access/session");
      set(info);
      show({ path, value });
    } catch (e) {
      show(null);
      msg(e.message);
    } finally {
      lock(false);
    }
  }
  if (!s) return <main className="p-8">{message}</main>;
  const left = Math.ceil(
    (Math.min(Date.parse(s.expires), Date.parse(s.idle)) - now) / 1000,
  );
  if (left <= 0)
    return (
      <main className="p-8">Session expired. Return to the staff console.</main>
    );
  const can = (k) => s.ops.includes(k);
  const button = (label, fn) => (
    <button
      key={label}
      disabled={busy}
      className="rounded-lg bg-teal-800 px-4 py-2 text-white disabled:opacity-50"
      onClick={fn}
    >
      {label}
    </button>
  );
  const v = data?.value;
  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="sticky top-0 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-100 p-4 text-amber-950">
        Staff access ? {s.student} ? {Math.floor(left / 60)}:
        {String(left % 60).padStart(2, "0")} remaining
        {button("Exit portal", exit)}
      </header>
      <h1 className="text-2xl font-bold">Student services</h1>
      <Details value={s.profile} />
      <div className="flex flex-wrap gap-2">
        {s.statement && button("Fee statement",()=>run("/student/me/fees?session=all"))}
        {s.ops
          .filter((k) => k.startsWith("GET /student/") && !k.includes(":id"))
          .map((k) =>
            button(k.split("/").pop().replaceAll("-", " "), () => {
              const path = k.slice(4);
              if (["course-form", "results"].includes(path.split("/").pop())) {
                const semester = prompt("Semester"),
                  yearId = prompt("Academic year ID");
                if (semester && yearId)
                  run(path + "?" + new URLSearchParams({ semester, yearId }));
              } else run(path);
            }),
          )}
        {Object.entries(s.editable).map(([group, fields]) =>
          button("Edit " + group, () => {
            const field = prompt("Field: " + fields.join(", "));
            if (fields.includes(field)) {
              const value = prompt("New " + field);
              if (
                value &&
                confirm("Update " + field + " for " + s.student + "?")
              )
                run("/student/me", { group, field, value }, "PATCH");
            }
          }),
        )}
        {can("POST /student/me/resits") &&
          button("Register resit", () => {
            const id = prompt("Failed result ID");
            if (id && confirm("Register for resit?"))
              run("/student/me/resits", { resultIds: [id] });
          })}
        {can("POST /student/me/resits/:id/cancel") &&
          button("Cancel resit", () => {
            const id = prompt("Registration ID");
            if (id && confirm("Cancel this registration?"))
              run(
                "/student/me/resits/" + encodeURIComponent(id) + "/cancel",
                {},
              );
          })}
      </div>
      <p role="status">{busy ? "Loading?" : message}</p>
      {data?.path === "/student/me/fees" ? (
        v.map((f) => (
          <section
            className="flex flex-wrap items-center gap-3 border-b py-3"
            key={f._id}
          >
            {f.name} ? NGN {f.amount} {f.isPaid ? "Paid" : ""}
            {f.isPaid === false &&
              can("POST /payment/initialize") &&
              button("Pay via " + s.provider, () => {
                if (
                  confirm(
                    "Start " +
                      s.provider +
                      " checkout for " +
                      s.student +
                      " ? " +
                      f.name +
                      " ? NGN " +
                      f.amount +
                      "?",
                  )
                )
                  run("/payment/initialize", { fee: f._id });
              })}
            {f.paymentId &&
              can("GET /student/me/receipt/:id") &&
              button("Receipt", () =>
                run("/student/me/receipt/" + f.paymentId),
              )}
            {f.paymentId &&
              can("POST /payment/verify") &&
              button("Verify", () =>
                run("/payment/verify", { paymentId: f.paymentId }),
              )}
          </section>
        ))
      ) : (
        <Details value={v} />
      )}
      {v?.authorizationUrl?.startsWith("https://") && (
        <a
          target="_blank"
          rel="noreferrer"
          className="underline"
          href={v.authorizationUrl}
        >
          Continue to checkout
        </a>
      )}
      {v?.paymentId &&
        can("GET /payment/:id/transfer-status") &&
        button("Check transfer", () =>
          run("/payment/" + v.paymentId + "/transfer-status"),
        )}
    </main>
  );
}
