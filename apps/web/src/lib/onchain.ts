import { getCircle, getMembers, getTotalCircles } from "@openajo/sdk";
import { chainConfig } from "./chain";
import type { CircleRow, Stats } from "./api";

/**
 * Read-only fallbacks that go straight to Soroban RPC when the indexer is not
 * configured or not reachable — e.g. a static deployment with no backend.
 *
 * The contract is the source of truth either way; the indexer only makes
 * listing cheap. Reading directly costs two simulations per circle, so the
 * list is capped to the newest `limit` circles.
 */
export async function listCirclesOnChain(limit = 24): Promise<CircleRow[]> {
  const config = chainConfig();
  const total = await getTotalCircles(config);
  const ids = Array.from({ length: Math.min(total, limit) }, (_, i) => total - 1 - i);
  return Promise.all(
    ids.map(async (id) => {
      const [c, members] = await Promise.all([getCircle(config, id), getMembers(config, id)]);
      return {
        id,
        creator: c.creator,
        token: c.token,
        contribution: c.contribution.toString(),
        deposit: c.deposit.toString(),
        size: c.size,
        periodSecs: c.periodSecs.toString(),
        status: c.status,
        startedAt: c.startedAt.toString(),
        currentCycle: c.currentCycle,
        memberCount: members.length,
      };
    }),
  );
}

/**
 * Counts derived from the circles themselves. `valueLocked` and `paidOut` need
 * the event history only the indexer keeps, so they are reported as null
 * rather than guessed.
 */
export async function statsOnChain(): Promise<Pick<Stats, "circles" | "active" | "completed">> {
  const rows = await listCirclesOnChain(100);
  return {
    circles: await getTotalCircles(chainConfig()),
    active: rows.filter((r) => r.status === "Active").length,
    completed: rows.filter((r) => r.status === "Completed").length,
  };
}
