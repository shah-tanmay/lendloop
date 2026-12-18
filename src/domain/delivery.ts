import { canonicalJson, signRequest, verifySignedRequest } from "./hmac";

type FetchResponse = { ok: boolean; status: number };

export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
) => Promise<FetchResponse>;

export async function deliverSignedJson(input: {
  url: string;
  secret: string;
  method: "GET" | "POST";
  path: string;
  body?: unknown;
  fetchImpl?: FetchLike;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  attempts?: number;
}): Promise<void> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const now = input.now ?? Date.now;
  const sleep = input.sleep ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
  const attempts = input.attempts ?? 3;
  const rawBody = input.body === undefined ? "" : canonicalJson(input.body);
  let lastError = "request failed";

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const timestamp = String(Math.floor(now() / 1000));
    const signature = signRequest({
      secret: input.secret,
      timestamp,
      method: input.method,
      path: input.path,
      rawBody,
    });
    try {
      const response = await fetchImpl(input.url, {
        method: input.method,
        headers: {
          "content-type": "application/json",
          "X-LendLoop-Timestamp": timestamp,
          "X-LendLoop-Signature": signature,
        },
        body: input.method === "GET" ? undefined : rawBody,
      });
      if (response.ok) return;
      lastError = `HTTP ${response.status}`;
      if (response.status < 500 && response.status !== 429) break;
    } catch (error) {
      lastError = error instanceof Error ? error.message : "network error";
    }
    if (attempt < attempts) await sleep(200 * attempt);
  }

  throw new Error(`Signed request failed: ${lastError}`);
}

export function signatureVerifies(input: {
  secret: string;
  method: "GET" | "POST";
  path: string;
  rawBody: string;
  timestamp: string;
  signature: string;
  nowMs: number;
}): boolean {
  return verifySignedRequest({
    secret: input.secret,
    method: input.method,
    path: input.path,
    rawBody: input.rawBody,
    timestampHeader: input.timestamp,
    signatureHeader: input.signature,
    nowMs: input.nowMs,
  }).ok;
}
