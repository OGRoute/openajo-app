import { ContractCallError } from "./errors.js";

/**
 * Render any thrown value as readable text.
 *
 * The Stellar SDK does not always throw `Error`s: a failed JSON-RPC call can
 * surface as a plain `{ code, message }` object, and an HTTP failure as an
 * axios-style object with a `response`. `String(e)` turns those into
 * "[object Object]", which hides the cause, so describe them instead.
 */
export function describeError(e: unknown): string {
  if (e instanceof Error) return e.message || e.name;
  if (typeof e === "string") return e;
  if (e && typeof e === "object") {
    const o = e as Record<string, unknown>;
    const status = (o.response as Record<string, unknown> | undefined)?.status;
    const parts = [
      typeof o.code === "number" || typeof o.code === "string" ? `code ${o.code}` : "",
      typeof status === "number" ? `HTTP ${status}` : "",
      typeof o.message === "string" ? o.message : "",
    ].filter(Boolean);
    if (parts.length) return parts.join(": ");
    try {
      return JSON.stringify(e);
    } catch {
      return Object.prototype.toString.call(e);
    }
  }
  return String(e);
}

/**
 * Whether a failed RPC read is worth trying again.
 *
 * A contract error is a real answer from the chain, and "not found" means the
 * read-source account does not exist: retrying changes neither. Anything else
 * (a dropped connection, a timeout, an HTTP 429 or 5xx, a JSON-RPC internal
 * error) is a property of the network, not of the request.
 */
export function isTransientRpcError(e: unknown): boolean {
  if (e instanceof ContractCallError) return false;
  return !/not found/i.test(describeError(e));
}

export interface RetryOptions {
  /** Total tries, including the first. */
  attempts?: number;
  /** Delay before the second try; doubled for each try after that. */
  baseDelayMs?: number;
}

/**
 * Run an idempotent call, retrying transient failures with exponential backoff.
 * Only for reads: a transaction submission must not be repeated blindly.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  { attempts = 3, baseDelayMs = 500 }: RetryOptions = {},
): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      if (i === attempts - 1 || !isTransientRpcError(e)) break;
      await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** i));
    }
  }
  throw last;
}
