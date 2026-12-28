/**
 * End-to-end OpenAjo demo against live Stellar testnet.
 *
 * Runs a whole savings circle — create, join, contribute, settle, payout —
 * with freshly generated accounts, and prints the transaction hash of every
 * on-chain step so anyone can verify the run independently.
 *
 * Needs nothing but Node and an internet connection: accounts are created and
 * funded from Friendbot at run time, so there are no secrets to configure and
 * nothing to install beyond `npm install`.
 *
 *   npm run demo
 *
 * Every write is signed locally by the account that makes it, through the same
 * `@openajo/sdk` entry points the web app uses — the demo exercises the real
 * client, not a private path into the contracts.
 */
import { Keypair } from "@stellar/stellar-sdk";
import {
  contribute,
  createCircle,
  getCircle,
  getMember,
  getMembers,
  getReputation,
  getTotalCircles,
  joinCircle,
  keypairSigner,
  settleCycle,
  type OpenAjoConfig,
} from "@openajo/sdk";
import { appendFileSync, writeFileSync } from "node:fs";

const TESTNET_DEFAULTS = {
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: "Test SDF Network ; September 2015",
  circleContractId: "CA6NVGUC5LOZPOR3B266YXCA2TKXF4SH3362S4HRS5RQU53IDIM5F7FU",
  reputationContractId: "CD465NGKMGF2E6RGGL5DDMG3RZZFDINUR755FH3XRUZLMSQHTEBJWFD6",
  tokenId: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  friendbotUrl: "https://friendbot.stellar.org",
};

/** 7 decimal places, the SAC convention for XLM and USDC alike. */
const STROOPS = 10_000_000n;
const xlm = (whole: number) => BigInt(whole) * STROOPS;
const fmt = (raw: bigint) => `${Number(raw) / Number(STROOPS)} XLM`;

/** Circle shape. Small and cheap, but a complete rotation: every member is paid once. */
const SIZE = Number(process.env.DEMO_SIZE ?? 3);
const CONTRIBUTION = xlm(Number(process.env.DEMO_CONTRIBUTION ?? 5));
const DEPOSIT = xlm(Number(process.env.DEMO_DEPOSIT ?? 5));
/** The contract's floor is one hour; the demo never waits for it, because a
 *  cycle is also due the moment every member has paid. */
const PERIOD_SECS = 3600n;

interface Step {
  n: number;
  action: string;
  actor: string;
  hash: string;
}

const steps: Step[] = [];
let stepNo = 0;

const expert = (hash: string) =>
  `https://stellar.expert/explorer/testnet/tx/${hash}`;

function record(action: string, actor: string, hash: string) {
  steps.push({ n: ++stepNo, action, actor, hash });
  console.log(`   ✓ ${action}`);
  console.log(`     ${hash}`);
}

const short = (g: string) => `${g.slice(0, 6)}…${g.slice(-4)}`;

async function fund(kp: Keypair, label: string): Promise<void> {
  const url = `${TESTNET_DEFAULTS.friendbotUrl}?addr=${kp.publicKey()}`;
  const res = await fetch(url);
  if (!res.ok && res.status !== 400) {
    throw new Error(`Friendbot failed for ${label}: ${res.status} ${await res.text()}`);
  }
  console.log(`   ✓ ${label}  ${kp.publicKey()}`);
}

async function main() {
  console.log("\n╭───────────────────────────────────────────────────────────╮");
  console.log("│  OpenAjo — end-to-end savings circle on Stellar testnet   │");
  console.log("╰───────────────────────────────────────────────────────────╯\n");

  const config: OpenAjoConfig = {
    rpcUrl: process.env.RPC_URL ?? TESTNET_DEFAULTS.rpcUrl,
    networkPassphrase:
      process.env.NETWORK_PASSPHRASE ?? TESTNET_DEFAULTS.networkPassphrase,
    circleContractId:
      process.env.CIRCLE_CONTRACT_ID ?? TESTNET_DEFAULTS.circleContractId,
    reputationContractId:
      process.env.REPUTATION_CONTRACT_ID ?? TESTNET_DEFAULTS.reputationContractId,
    // Overwritten below with the creator, so the demo depends on no
    // pre-existing funded account.
    readSource: "",
  };
  const tokenId = process.env.TOKEN_ID ?? TESTNET_DEFAULTS.tokenId;

  console.log(`Circle contract      ${config.circleContractId}`);
  console.log(`Reputation contract  ${config.reputationContractId}`);
  console.log(`Token (native SAC)   ${tokenId}`);
  console.log(`RPC                  ${config.rpcUrl}\n`);

  // ---- 1. accounts -------------------------------------------------------
  console.log(`1. Creating and funding ${SIZE} testnet accounts (Friendbot)`);
  const members = Array.from({ length: SIZE }, () => Keypair.random());
  for (const [i, kp] of members.entries()) {
    await fund(kp, i === 0 ? "creator  " : `member ${i} `);
  }
  config.readSource = members[0].publicKey();
  const signers = new Map(members.map((kp) => [kp.publicKey(), keypairSigner(kp.secret())]));
  const sign = (g: string) => signers.get(g)!;

  // ---- 2. create ---------------------------------------------------------
  const before = await getTotalCircles(config);
  console.log(
    `\n2. Creating a circle — ${SIZE} members, ${fmt(CONTRIBUTION)} per cycle, ` +
      `${fmt(DEPOSIT)} security deposit`,
  );
  const creator = members[0].publicKey();
  const created = await createCircle(
    config,
    {
      creator,
      token: tokenId,
      contribution: CONTRIBUTION,
      deposit: DEPOSIT,
      size: SIZE,
      periodSecs: PERIOD_SECS,
    },
    sign(creator),
  );
  record("create_circle", short(creator), created.hash);

  // The contract returns the new id; derive it from the counter so the demo
  // does not depend on decoding the return value.
  const circleId = (await getTotalCircles(config)) - 1;
  if (circleId < before) throw new Error("circle counter did not advance");
  console.log(`     → circle #${circleId}`);

  // ---- 3. join -----------------------------------------------------------
  console.log(`\n3. Members joining (each locks a ${fmt(DEPOSIT)} deposit)`);
  const already = new Set(await getMembers(config, circleId));
  if (already.has(creator)) console.log("   · creator joined on creation");
  for (const kp of members) {
    const g = kp.publicKey();
    if (already.has(g)) continue;
    const r = await joinCircle(config, circleId, g, sign(g));
    record("join", short(g), r.hash);
  }

  let circle = await getCircle(config, circleId);
  console.log(`     → status ${circle.status}, ${(await getMembers(config, circleId)).length}/${SIZE} members`);
  if (circle.status !== "Active") {
    throw new Error(`circle did not activate when full (status ${circle.status})`);
  }

  // ---- 4. rotate ---------------------------------------------------------
  console.log(`\n4. Running ${SIZE} cycles — everyone pays in, one member is paid out`);
  const order = await getMembers(config, circleId);
  for (let cycle = 0; cycle < SIZE; cycle++) {
    circle = await getCircle(config, circleId);
    if (circle.status === "Completed") break;
    console.log(`\n   Cycle ${cycle + 1} of ${SIZE}`);

    for (const g of order) {
      const state = await getMember(config, circleId, g);
      if (state.defaulted) continue;
      const r = await contribute(config, circleId, g, sign(g));
      record(`contribute (cycle ${cycle + 1})`, short(g), r.hash);
    }

    // Permissionless: any funded account may settle a due cycle. Here the last
    // member does it, to show it needs no privileged crank.
    const keeper = order[order.length - 1];
    const r = await settleCycle(config, circleId, keeper, sign(keeper));
    record(`settle_cycle (cycle ${cycle + 1})`, short(keeper), r.hash);

    const after = await getCircle(config, circleId);
    const paid = [];
    for (const g of order) {
      if ((await getMember(config, circleId, g)).received) paid.push(short(g));
    }
    console.log(`     → payout received by: ${paid.join(", ")}`);
    console.log(`     → status ${after.status}, cycle ${after.currentCycle}`);
  }

  // ---- 5. result ---------------------------------------------------------
  circle = await getCircle(config, circleId);
  console.log(`\n5. Final state`);
  console.log(`   Circle #${circleId} — status ${circle.status}`);
  console.log(`   On-chain reputation:`);
  for (const g of order) {
    const rep = await getReputation(config, g);
    const st = await getMember(config, circleId, g);
    console.log(
      `     ${short(g)}  completed ${rep.completed}  defaulted ${rep.defaulted}` +
        `  payout received ${st.received ? "yes" : "no"}`,
    );
  }

  if (circle.status !== "Completed") {
    throw new Error(`circle ended in status ${circle.status}, expected Completed`);
  }

  // ---- receipt -----------------------------------------------------------
  const receipt = {
    network: "Stellar testnet",
    ranAt: new Date().toISOString(),
    circleId,
    circleContractId: config.circleContractId,
    reputationContractId: config.reputationContractId,
    token: tokenId,
    size: SIZE,
    contribution: CONTRIBUTION.toString(),
    deposit: DEPOSIT.toString(),
    members: order,
    status: circle.status,
    steps: steps.map((s) => ({ ...s, url: expert(s.hash) })),
  };
  writeFileSync("demo-receipt.json", JSON.stringify(receipt, null, 2));

  console.log(`\n╭───────────────────────────────────────────────────────────╮`);
  console.log(`│  Circle completed. ${String(steps.length).padStart(2)} on-chain transactions.            │`);
  console.log(`╰───────────────────────────────────────────────────────────╯`);
  console.log(`\nEvery transaction, verifiable on a public explorer:\n`);
  for (const s of steps) {
    console.log(`  ${String(s.n).padStart(2)}. ${s.action.padEnd(26)} ${s.actor}`);
    console.log(`      ${expert(s.hash)}`);
  }
  console.log(`\nFull receipt written to demo-receipt.json`);
  console.log(
    `Browse the circle in the web app: http://localhost:3000/circles/${circleId}\n`,
  );

  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `### OpenAjo e2e: circle #${circleId} ${circle.status}\n\n` +
        steps.map((s) => `- ${s.action} — [\`${s.hash.slice(0, 12)}…\`](${expert(s.hash)})`).join("\n") +
        "\n",
    );
  }
}

main().catch((e) => {
  console.error(`\n✗ demo failed: ${e instanceof Error ? e.message : String(e)}`);
  if (steps.length) {
    console.error("\nTransactions that did land before the failure:");
    for (const s of steps) console.error(`  ${s.action} — ${expert(s.hash)}`);
  }
  process.exit(1);
});
