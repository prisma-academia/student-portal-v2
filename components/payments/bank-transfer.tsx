"use client";

import { trackEvent } from "@/lib/analytics";

import {
  IconAlertTriangle,
  IconBuildingBank,
  IconCheck,
  IconCircleCheckFilled,
  IconClockHour4,
  IconCopy,
  IconHourglassEmpty,
  IconLoader2,
  IconRefresh,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog as DialogPrimitive } from "radix-ui";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getTransferStatus, initializePayment, type TransferView } from "@/lib/api/student";
import { qk } from "@/lib/queries";
import {
  amountForCopy,
  formatCountdown,
  formatNairaFromKobo,
  listSaved,
  shouldResume,
} from "@/lib/transfer-checkout/index.js";
import { copyText, useLeaveGuard, useTransferSession } from "@/lib/transfer-checkout/react.js";
import { cn } from "@/lib/utils";

/**
 * In-app bank transfer (Yusr). The payer stays in the portal: a sheet shows a
 * one-time account and a countdown, and confirms on its own when the money lands.
 *
 * The sheet is deliberately hard to lose: no close button, Escape or backdrop
 * while money is expected. "Pay later" asks first. Closing the tab asks too, and
 * a reload reopens it (shared/transfer-checkout remembers it per fee).
 */

type OpenArgs = { feeId: string; label?: string; initialView?: TransferView };
type Ctx = { open: (args: OpenArgs) => void };

const BankTransferContext = createContext<Ctx | null>(null);

export function useBankTransfer() {
  return useContext(BankTransferContext);
}

const keyFor = (feeId: string) => `fee:${feeId}`;

export function BankTransferProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<OpenArgs | null>(null);

  // A payment left open (reload, crash, accidental navigation) comes back by itself.
  // localStorage is only readable after mount, so this has to set state in an effect.
  useEffect(() => {
    const open = listSaved("fee:").find(({ key }) => shouldResume(key));
    if (open) {
      const feeId = open.key.slice("fee:".length);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading external storage once on mount
      setActive({ feeId, label: open.saved.label });
    }
  }, []);

  const ctx = useMemo<Ctx>(() => ({ open: (args) => setActive(args) }), []);

  return (
    <BankTransferContext.Provider value={ctx}>
      {children}
      {active ? (
        <BankTransferSheet key={active.feeId} {...active} onClosed={() => setActive(null)} />
      ) : null}
    </BankTransferContext.Provider>
  );
}

function BankTransferSheet({ feeId, label, initialView, onClosed }: OpenArgs & { onClosed: () => void }) {
  const queryClient = useQueryClient();
  const firstView = useRef<TransferView | undefined>(initialView);

  const [snap, session] = useTransferSession({
    storageKey: keyFor(feeId),
    initiate: async () => {
      // The pay button already issued the account; use that answer once.
      const ready = firstView.current;
      firstView.current = undefined;
      if (ready) return ready;
      const res = await initializePayment(feeId);
      if (!res.ok) throw new Error(res.message);
      if (!res.data || res.data.mode !== "bank_transfer") throw new Error("Payment details did not come back. Try again.");
      return res.data as TransferView;
    },
    fetchStatus: async (current) => {
      const id = current?.paymentId;
      if (!id) throw new Error("no payment yet");
      const res = await getTransferStatus(id);
      if (!res.ok || !res.data) throw new Error(res.message);
      return res.data;
    },
  });

  const view = snap.view as TransferView | null;
  const state = snap.displayState as TransferView["state"] | null;

  useEffect(() => {
    if (state === "paid") trackEvent("payment_success");
    if (state === "failed") trackEvent("payment_failed");
  }, [state]);

  useEffect(() => {
    session.start();
  }, [session]);

  // Label survives a reload (the provider reads it back from storage).
  useEffect(() => {
    if (!label || !view) return;
    try {
      const raw = localStorage.getItem(`transfer-checkout:${keyFor(feeId)}`);
      if (raw) localStorage.setItem(`transfer-checkout:${keyFor(feeId)}`, JSON.stringify({ ...JSON.parse(raw), label }));
    } catch {
      /* storage unavailable */
    }
  }, [label, view, feeId]);

  // Paid: refresh the statement so the fee flips to Paid everywhere.
  const announced = useRef(false);
  useEffect(() => {
    if (state === "paid" && !announced.current) {
      announced.current = true;
      queryClient.invalidateQueries({ queryKey: qk.fees });
      queryClient.invalidateQueries({ queryKey: qk.resits });
    }
  }, [state, queryClient]);

  const busy = session.isBusy();
  useLeaveGuard(busy);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const close = useCallback(() => {
    if (state && ["paid", "late", "failed", "review"].includes(state)) session.finish();
    else session.defer();
    onClosed();
  }, [state, session, onClosed]);

  const blockClose = (e: Event) => {
    if (busy) {
      e.preventDefault();
      setConfirmLeave(true);
    }
  };

  const received = view?.amountReceivedKobo ?? 0;
  const amountKobo = view?.transfer?.amountKobo ?? 0;
  const remainingKobo = Math.max(0, amountKobo - received);

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => (!open && !busy ? close() : undefined)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-[oklch(0.2_0.02_40/0.45)] backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          onEscapeKeyDown={blockClose}
          onPointerDownOutside={blockClose}
          onInteractOutside={blockClose}
          aria-describedby="bt-desc"
          className={cn(
            "bg-card text-card-foreground fixed z-50 flex max-h-[92dvh] w-full flex-col overflow-hidden shadow-[var(--shadow-lift)] outline-none",
            "inset-x-0 bottom-0 rounded-t-[1.5rem] duration-300 data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom",
            "sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[1.5rem] sm:data-[state=open]:zoom-in-[0.98]",
          )}
        >
          <div className="px-5 pt-5 pb-2 sm:px-6 sm:pt-6">
            <DialogPrimitive.Title className="font-display text-lg leading-snug font-bold">
              {state === "paid" ? "Payment received" : "Pay by bank transfer"}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description id="bt-desc" className="text-muted-foreground mt-1 text-sm">
              {label ?? "Fee payment"}
            </DialogPrimitive.Description>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6">
            {snap.phase === "error" ? (
              <ErrorPanel message={snap.error ?? "Something went wrong."} />
            ) : !view ? (
              <LoadingPanel />
            ) : state === "paid" ? (
              <PaidPanel view={view} />
            ) : state === "late" || state === "review" ? (
              <ReviewPanel view={view} />
            ) : state === "failed" ? (
              <ErrorPanel message="This payment could not be completed. If money left your account, the bursary will trace it." />
            ) : (
              <TransferPanel
                view={view}
                expired={state === "expired"}
                underpaid={state === "underpaid"}
                remainingMs={snap.remainingMs}
                remainingKobo={remainingKobo}
                sent={!!snap.sentAt}
                checking={snap.checking}
              />
            )}
          </div>

          <div className="bg-card border-t px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5">
            {confirmLeave ? (
              <div role="alertdialog" aria-label="Leave this payment?" className="space-y-3">
                <p className="text-sm">
                  <span className="font-semibold">Leave this payment?</span> The account stays valid for{" "}
                  <span className="num font-bold">{formatCountdown(snap.remainingMs)}</span>. You can come back to it from
                  Payments. Money you have already sent will still be matched.
                </p>
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button variant="outline" onClick={close}>Pay later</Button>
                  <Button onClick={() => setConfirmLeave(false)} autoFocus>Stay and pay</Button>
                </div>
              </div>
            ) : (
              <Footer
                state={state}
                phase={snap.phase}
                sent={!!snap.sentAt}
                onSent={() => session.markSent()}
                onRenew={() => session.renew()}
                onRetry={() => session.start()}
                onLeave={() => (busy ? setConfirmLeave(true) : close())}
                onClose={close}
              />
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Footer({
  state,
  phase,
  sent,
  onSent,
  onRenew,
  onRetry,
  onLeave,
  onClose,
}: {
  state: TransferView["state"] | null;
  phase: string;
  sent: boolean;
  onSent: () => void;
  onRenew: () => void;
  onRetry: () => void;
  onLeave: () => void;
  onClose: () => void;
}) {
  const row = "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end";
  if (phase === "error") {
    return (
      <div className={row}>
        <Button variant="outline" onClick={onClose}>Close</Button>
        <Button onClick={onRetry}><IconRefresh aria-hidden /> Try again</Button>
      </div>
    );
  }
  if (state === "paid" || state === "late" || state === "review" || state === "failed") {
    return (
      <div className={row}>
        <Button onClick={onClose}>Done</Button>
      </div>
    );
  }
  if (state === "expired") {
    return (
      <div className={row}>
        <Button variant="outline" onClick={onClose}>Close</Button>
        <Button onClick={onRenew}><IconRefresh aria-hidden /> Get a new account</Button>
      </div>
    );
  }
  return (
    <div className={row}>
      <Button variant="ghost" onClick={onLeave} disabled={phase === "starting"}>Pay later</Button>
      <Button onClick={onSent} disabled={phase !== "active" || sent} size="lg">
        {sent ? <><IconLoader2 className="animate-spin" aria-hidden /> Waiting for your transfer</> : "I've sent the money"}
      </Button>
    </div>
  );
}

function TransferPanel({
  view,
  expired,
  underpaid,
  remainingMs,
  remainingKobo,
  sent,
  checking,
}: {
  view: TransferView;
  expired: boolean;
  underpaid: boolean;
  remainingMs: number;
  remainingKobo: number;
  sent: boolean;
  checking: boolean;
}) {
  const t = view.transfer;
  const urgent = !expired && remainingMs < 5 * 60_000;
  const amountToSend = underpaid ? remainingKobo : t.amountKobo;

  return (
    <div className={cn("space-y-4", expired && "opacity-90")}>
      <div
        className={cn(
          "flex items-center justify-between gap-3 rounded-[var(--radius-md)] px-4 py-3",
          expired ? "bg-danger-soft text-danger" : urgent ? "bg-warning-soft" : "bg-primary-soft",
        )}
        role="timer"
        aria-live="off"
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          {expired ? <IconHourglassEmpty className="size-4" aria-hidden /> : <IconClockHour4 className="size-4" aria-hidden />}
          {expired ? "This account has expired" : "Account expires in"}
        </span>
        {!expired ? (
          <span className={cn("num text-2xl font-extrabold", !urgent && "text-primary-ink")}>{formatCountdown(remainingMs)}</span>
        ) : null}
      </div>

      {underpaid ? (
        <p className="bg-warning-soft rounded-[var(--radius-md)] px-4 py-3 text-sm" role="status">
          <IconAlertTriangle className="mr-1 inline size-4 align-[-2px]" aria-hidden />
          We have received <span className="num font-bold">{formatNairaFromKobo(view.amountReceivedKobo)}</span>. Send the
          remaining <span className="num font-bold">{formatNairaFromKobo(remainingKobo)}</span> to the same account before the
          timer ends.
        </p>
      ) : null}

      {expired ? (
        <p className="text-sm">
          If you already sent the money, wait here a moment: transfers can take a few minutes and we are still checking.
          Otherwise, get a new account below. <span className="font-semibold">Don&apos;t send money to this account any more.</span>
        </p>
      ) : (
        <p className="text-sm">
          Transfer <span className="font-semibold">exactly</span> the amount below from any bank app to this account. It is for
          this payment only.
        </p>
      )}

      <dl className={cn("divide-y overflow-hidden rounded-[var(--radius-lg)] border", expired && "pointer-events-none select-none opacity-60")}>
        <DetailRow label="Bank" value={t.bankName} icon={<IconBuildingBank className="size-4" aria-hidden />} />
        <DetailRow
          label="Account number"
          value={<span className="num text-xl font-extrabold tracking-wide">{t.accountNumber}</span>}
          copy={expired ? undefined : t.accountNumber}
          copyLabel="account number"
        />
        <DetailRow label="Account name" value={t.accountName} copy={expired ? undefined : t.accountName} copyLabel="account name" />
        <DetailRow
          label={underpaid ? "Amount left to send" : "Amount"}
          value={<span className="num text-xl font-extrabold">{formatNairaFromKobo(amountToSend)}</span>}
          copy={expired ? undefined : amountForCopy(amountToSend)}
          copyLabel="amount"
        />
      </dl>

      {sent && !expired ? (
        <p className="text-muted-foreground flex items-center gap-2 text-sm" role="status" aria-live="polite">
          <IconLoader2 className={cn("size-4", checking && "animate-spin")} aria-hidden />
          Watching for your transfer. Keep this open; it confirms by itself, usually within a minute.
        </p>
      ) : null}
    </div>
  );
}

function DetailRow({
  label,
  value,
  copy,
  copyLabel,
  icon,
}: {
  label: string;
  value: ReactNode;
  copy?: string;
  copyLabel?: string;
  icon?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <dt className="text-muted-foreground text-xs font-semibold">{label}</dt>
        <dd className="mt-0.5 flex items-center gap-1.5 font-semibold break-words whitespace-pre-wrap normal-case">
          {icon}
          {value}
        </dd>
      </div>
      {copy ? (
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            const ok = await copyText(copy);
            if (ok) {
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            } else toast.error("Couldn't copy. Long-press to copy instead.");
          }}
          aria-label={`Copy ${copyLabel}`}
        >
          {copied ? <IconCheck aria-hidden /> : <IconCopy aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </Button>
      ) : null}
    </div>
  );
}

function LoadingPanel() {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center" role="status" aria-live="polite">
      <IconLoader2 className="text-primary-ink size-7 animate-spin" aria-hidden />
      <p className="text-sm">Getting your payment account…</p>
    </div>
  );
}

function PaidPanel({ view }: { view: TransferView }) {
  return (
    <div className="bg-success-soft flex flex-col items-center gap-2 rounded-[var(--radius-xl)] px-4 py-8 text-center" role="status" aria-live="polite">
      <IconCircleCheckFilled className="text-success size-10" aria-hidden />
      <p className="font-display text-lg font-bold">Paid</p>
      <p className="text-sm">
        We received <span className="num font-bold">{formatNairaFromKobo(view.amountReceivedKobo || view.transfer?.amountKobo)}</span>.
        Your receipt is on the Payments page.
      </p>
    </div>
  );
}

function ReviewPanel({ view }: { view: TransferView }) {
  return (
    <div className="bg-warning-soft space-y-2 rounded-[var(--radius-xl)] px-4 py-6" role="status" aria-live="polite">
      <p className="flex items-center gap-2 font-semibold">
        <IconAlertTriangle className="size-5" aria-hidden /> Received, waiting for the bursary
      </p>
      <p className="text-sm">
        We received <span className="num font-bold">{formatNairaFromKobo(view.amountReceivedKobo)}</span>, but it
        {view.state === "late" ? " arrived after the account expired" : " does not match the fee"}. The bursary will review it
        and update your fee. You don&apos;t need to pay again. Contact the bursary if you have questions.
      </p>
    </div>
  );
}

function ErrorPanel({ message }: { message: string }) {
  return (
    <div className="bg-danger-soft text-danger flex items-start gap-2 rounded-[var(--radius-md)] px-4 py-3 text-sm" role="alert">
      <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  );
}
