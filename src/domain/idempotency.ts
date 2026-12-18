import { DomainError } from "./errors";
import { isIsoDate } from "./time";

const IDEMPOTENCY_KEY = /^[A-Za-z0-9][A-Za-z0-9:._-]{7,199}$/;

export function assertIdempotencyKey(key: string): string {
  const normalized = key.trim();
  if (!IDEMPOTENCY_KEY.test(normalized)) {
    throw new DomainError("Invalid idempotency key");
  }
  return normalized;
}

export function notifyIdempotencyKey(loanId: string, status: string): string {
  return assertIdempotencyKey(`notify:${loanId}:${status}`);
}

export function overdueIdempotencyKey(loanId: string, day: string): string {
  if (!isIsoDate(day)) throw new DomainError("Invalid overdue day");
  return assertIdempotencyKey(`overdue:${loanId}:${day}`);
}

export type IdempotentDecision<T> =
  | { duplicate: true; record: T }
  | { duplicate: false; key: string };

export function decideIdempotentWrite<T>(existing: T | null, key: string): IdempotentDecision<T> {
  const normalized = assertIdempotencyKey(key);
  if (existing) return { duplicate: true, record: existing };
  return { duplicate: false, key: normalized };
}
