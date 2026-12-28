import { describe, expect, it } from "vitest";
import { settleReason, type CycleState } from "../src/crank.js";

const state = (over: Partial<CycleState> = {}): CycleState => ({
  startedAt: 1_000n,
  currentCycle: 0,
  periodSecs: 3_600n,
  activeMembers: 3,
  paidThisCycle: 0,
  ...over,
});

describe("settleReason", () => {
  it("settles as soon as every active member has paid", () => {
    expect(settleReason(state({ paidThisCycle: 3 }), 1_001n)).toBe("all-paid");
  });

  it("waits while a member still owes this cycle", () => {
    expect(settleReason(state({ paidThisCycle: 2 }), 1_001n)).toBeNull();
  });

  it("settles once the deadline has passed even with unpaid members", () => {
    // cycle 0 deadline = startedAt + 1 * periodSecs = 4600
    expect(settleReason(state({ paidThisCycle: 0 }), 4_601n)).toBe("deadline");
  });

  it("does not settle exactly on the deadline — the contract wants it passed", () => {
    expect(settleReason(state({ paidThisCycle: 0 }), 4_600n)).toBeNull();
  });

  it("moves the deadline forward with the cycle index", () => {
    const s = state({ currentCycle: 2, paidThisCycle: 0 });
    // deadline = 1000 + 3 * 3600 = 11800
    expect(settleReason(s, 11_800n)).toBeNull();
    expect(settleReason(s, 11_801n)).toBe("deadline");
  });

  it("counts defaulted members out: all-paid is relative to who still owes", () => {
    // One member defaulted, so two payments is everyone the contract expects.
    expect(settleReason(state({ activeMembers: 2, paidThisCycle: 2 }), 1_001n)).toBe(
      "all-paid",
    );
  });

  it("never reports all-paid for a circle with no active members", () => {
    // Guards against 0 >= 0 settling an empty circle every tick.
    expect(settleReason(state({ activeMembers: 0, paidThisCycle: 0 }), 1_001n)).toBeNull();
  });

  it("treats extra recorded contributions as still settled", () => {
    expect(settleReason(state({ paidThisCycle: 4 }), 1_001n)).toBe("all-paid");
  });
});
