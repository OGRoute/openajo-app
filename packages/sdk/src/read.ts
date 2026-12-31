import {
  BASE_FEE,
  Contract,
  TransactionBuilder,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";
import {
  decodeCircle,
  decodeMemberState,
  decodeReputation,
  fromScVal,
  scAddr,
  scU32,
} from "./scval.js";
import { ContractCallError, decodeContractError } from "./errors.js";
import { describeError, withRetry } from "./retry.js";
import { assertAddress, assertCircleId, validateConfig } from "./validate.js";
import {
  CIRCLE_ERROR_MESSAGES,
  REPUTATION_ERROR_MESSAGES,
  type Circle,
  type MemberState,
  type OpenAjoConfig,
  type Reputation,
} from "./types.js";

async function simulate(
  config: OpenAjoConfig,
  contractId: string,
  method: string,
  args: xdr.ScVal[],
  messages: Record<number, string> = CIRCLE_ERROR_MESSAGES,
): Promise<xdr.ScVal> {
  validateConfig(config);
  const server = new rpc.Server(config.rpcUrl);
  // A simulation is a read, so a network failure can safely be retried: public
  // RPC endpoints drop the odd request, and one blip should not fail a page or
  // a demo run. Contract errors are real answers and are not retried.
  try {
    return await withRetry(async () => {
      const source = await server.getAccount(config.readSource);
      const tx = new TransactionBuilder(source, {
        fee: BASE_FEE,
        networkPassphrase: config.networkPassphrase,
      })
        .addOperation(new Contract(contractId).call(method, ...args))
        .setTimeout(30)
        .build();
      const sim = await server.simulateTransaction(tx);
      if (rpc.Api.isSimulationError(sim)) throw decodeContractError(sim.error, messages);
      if (!sim.result) throw new ContractCallError(null, "simulation returned no result");
      return sim.result.retval;
    });
  } catch (e) {
    if (e instanceof Error) throw e;
    // The Stellar SDK can reject with a plain object; give callers an Error.
    throw new Error(`${method} read failed: ${describeError(e)}`, { cause: e });
  }
}

export async function getCircle(config: OpenAjoConfig, id: number): Promise<Circle> {
  assertCircleId(id);
  return decodeCircle(
    await simulate(config, config.circleContractId, "get_circle", [scU32(id)]),
  );
}

export async function getMembers(config: OpenAjoConfig, id: number): Promise<string[]> {
  assertCircleId(id);
  const raw = fromScVal<unknown[]>(
    await simulate(config, config.circleContractId, "get_members", [scU32(id)]),
  );
  return raw.map(String);
}

export async function getMember(
  config: OpenAjoConfig,
  id: number,
  member: string,
): Promise<MemberState> {
  assertCircleId(id);
  assertAddress(member, "member");
  return decodeMemberState(
    await simulate(config, config.circleContractId, "get_member", [
      scU32(id),
      scAddr(member),
    ]),
  );
}

export async function getCycleDeadline(
  config: OpenAjoConfig,
  id: number,
): Promise<bigint> {
  assertCircleId(id);
  return fromScVal<bigint>(
    await simulate(config, config.circleContractId, "cycle_deadline", [scU32(id)]),
  );
}

export async function getTotalCircles(config: OpenAjoConfig): Promise<number> {
  return Number(
    fromScVal<number>(
      await simulate(config, config.circleContractId, "total_circles", []),
    ),
  );
}

export async function getReputation(
  config: OpenAjoConfig,
  member: string,
): Promise<Reputation> {
  assertAddress(member, "member");
  return decodeReputation(
    await simulate(
      config,
      config.reputationContractId,
      "get_reputation",
      [scAddr(member)],
      REPUTATION_ERROR_MESSAGES,
    ),
  );
}
