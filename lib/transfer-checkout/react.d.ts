// Types for react.js (vendored with it). Edit the canonical copy in shared/transfer-checkout.
import type { SessionOptions, SessionSnapshot, TransferSession } from './index.js';
export function useTransferSession(o: Pick<SessionOptions, 'storageKey' | 'initiate' | 'fetchStatus'>): [SessionSnapshot, TransferSession];
export function useLeaveGuard(active: boolean): void;
export function copyText(text: string): Promise<boolean>;
