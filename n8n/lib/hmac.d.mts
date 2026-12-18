export type VerifyResult = { ok: true } | { ok: false; reason: string };

export function hmacSha256Hex(secret: string, message: string): string;

export function canonicalJson(value: unknown): string;

export function normalizeSignedPath(path: string): string;

export function buildSigningPayload(input: {
  timestamp: string;
  method: string;
  path: string;
  rawBody: string;
}): string;

export function signRequest(input: {
  secret: string;
  timestamp: string;
  method: string;
  path: string;
  rawBody: string;
}): string;

export function timingSafeEqual(left: string, right: string): boolean;

export function verifySignedRequest(input: {
  secret: string;
  timestampHeader: string | null;
  signatureHeader: string | null;
  method: string;
  path: string;
  rawBody: string;
  nowMs?: number;
  windowSeconds?: number;
}): VerifyResult;
