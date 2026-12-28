import { describe, expect, it } from "vitest";
import { resolveStartLedger } from "../src/poller.js";
import type { IndexerConfig } from "../src/config.js";

const config = (startLedger: number): IndexerConfig =>
  ({
    rpcUrl: "https://rpc.example",
    networkPassphrase: "Test SDF Network ; September 2015",
    circleContractId: "C".padEnd(56, "A"),
    reputationContractId: "C".padEnd(56, "B"),
    readSource: "G".padEnd(56, "A"),
    databaseUrl: "postgresql://localhost/x",
    startLedger,
    port: 8080,
    crankSecret: null,
  }) as IndexerConfig;

/** Only getLatestLedger is reached, so the rest of rpc.Server is irrelevant. */
const server = (sequence: number) =>
  ({ getLatestLedger: async () => ({ sequence }) }) as never;

describe("resolveStartLedger", () => {
  it("keeps a configured ledger that is still inside retention", async () => {
    expect(await resolveStartLedger(server(1_000_000), config(950_000))).toBe(950_000);
  });

  it("clamps a ledger that has aged out up to the retention floor", async () => {
    // Retention is 100_000 ledgers, so the floor is 900_000.
    expect(await resolveStartLedger(server(1_000_000), config(53_000))).toBe(
      900_000,
    );
  });

  it("starts at the retention floor when START_LEDGER is unset", async () => {
    expect(await resolveStartLedger(server(1_000_000), config(0))).toBe(900_000);
  });

  it("never asks for a ledger ahead of the chain", async () => {
    expect(await resolveStartLedger(server(1_000_000), config(2_000_000))).toBe(1_000_000);
  });

  it("does not go below ledger 1 on a young network", async () => {
    expect(await resolveStartLedger(server(10), config(0))).toBe(1);
  });
});
