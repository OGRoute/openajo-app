import { describe, expect, it } from "vitest";
import { ContractCallError } from "../src/errors.js";
import { describeError, isTransientRpcError, withRetry } from "../src/retry.js";

const fast = { attempts: 3, baseDelayMs: 0 };

/** A call that fails with the given values in turn, then succeeds. */
function flaky<T>(failures: unknown[], value: T) {
  let calls = 0;
  const fn = async () => {
    calls++;
    if (calls <= failures.length) throw failures[calls - 1];
    return value;
  };
  return { fn, calls: () => calls };
}

describe("describeError", () => {
  it("uses an Error's message", () => {
    expect(describeError(new Error("boom"))).toBe("boom");
  });

  it("describes a JSON-RPC error object instead of [object Object]", () => {
    expect(describeError({ code: -32603, message: "internal error" })).toBe(
      "code -32603: internal error",
    );
  });

  it("includes an HTTP status from an axios-style failure", () => {
    expect(describeError({ message: "Request failed", response: { status: 503 } })).toBe(
      "HTTP 503: Request failed",
    );
  });

  it("falls back to JSON for other objects", () => {
    expect(describeError({ detail: "x" })).toBe('{"detail":"x"}');
  });

  it("passes strings through", () => {
    expect(describeError("plain")).toBe("plain");
  });
});

describe("isTransientRpcError", () => {
  it("never retries a contract error: it is the chain's answer", () => {
    expect(isTransientRpcError(new ContractCallError(3, "already paid"))).toBe(false);
  });

  it("never retries a missing read-source account", () => {
    expect(isTransientRpcError(new Error("Account not found: GABC"))).toBe(false);
  });

  it("retries network and RPC failures", () => {
    expect(isTransientRpcError(new Error("socket hang up"))).toBe(true);
    expect(isTransientRpcError({ code: -32603, message: "internal error" })).toBe(true);
    expect(isTransientRpcError({ message: "x", response: { status: 429 } })).toBe(true);
  });
});

describe("withRetry", () => {
  it("returns the first success without retrying", async () => {
    const f = flaky([], 7);
    await expect(withRetry(f.fn, fast)).resolves.toBe(7);
    expect(f.calls()).toBe(1);
  });

  it("recovers from transient failures", async () => {
    const f = flaky([new Error("ECONNRESET"), { code: -32603, message: "busy" }], "ok");
    await expect(withRetry(f.fn, fast)).resolves.toBe("ok");
    expect(f.calls()).toBe(3);
  });

  it("gives up after the last attempt with the last error", async () => {
    const last = new Error("third");
    const f = flaky([new Error("first"), new Error("second"), last], "never");
    await expect(withRetry(f.fn, fast)).rejects.toBe(last);
    expect(f.calls()).toBe(3);
  });

  it("does not retry a contract error", async () => {
    const err = new ContractCallError(5, "not a member");
    const f = flaky([err], "never");
    await expect(withRetry(f.fn, fast)).rejects.toBe(err);
    expect(f.calls()).toBe(1);
  });
});
