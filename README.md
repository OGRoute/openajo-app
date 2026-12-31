# OpenAjo

[![CI](https://github.com/OGRoute/openajo-app/actions/workflows/ci.yml/badge.svg)](https://github.com/OGRoute/openajo-app/actions/workflows/ci.yml)
[![E2E on testnet](https://github.com/OGRoute/openajo-app/actions/workflows/e2e.yml/badge.svg)](https://github.com/OGRoute/openajo-app/actions/workflows/e2e.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Rotating savings circles (*ajo* / *esusu* / *adashe*) on Stellar. A Soroban
smart contract holds the money and enforces the rules, so the group no longer
needs a collector it has to trust.**

| | |
|---|---|
| **Live app** (Stellar testnet) | <https://openajo-app.vercel.app> |
| **Run it yourself** | `npm install && npm run demo` (see [Quick start](#quick-start)) |
| **Contracts on testnet** | `circle` [`CA6NVGUC…F7FU`](https://stellar.expert/explorer/testnet/contract/CA6NVGUC5LOZPOR3B266YXCA2TKXF4SH3362S4HRS5RQU53IDIM5F7FU) · `reputation` [`CD465NGK…JWFD6`](https://stellar.expert/explorer/testnet/contract/CD465NGKMGF2E6RGGL5DDMG3RZZFDINUR755FH3XRUZLMSQHTEBJWFD6) |
| **Docs** | Protocol and user guides: <https://ogroute.gitbook.io/ogroute-docs> · SDK, indexer and API: <https://ogroute.gitbook.io/openajo> |
| **Contract source** | [OGRoute/openajo-contract](https://github.com/OGRoute/openajo-contract) |

**Contents:** [For judges](#for-judges-evaluating-in-15-minutes) ·
[What OpenAjo is](#what-openajo-is) · [How a circle works](#how-a-circle-works) ·
[Status](#status--what-is-real-and-what-is-not) ·
[On-chain evidence](#on-chain-evidence) · [Quick start](#quick-start) ·
[Using the web app](#using-the-web-app-step-by-step) ·
[Architecture](#architecture) · [Contributing](#contributing)

---

## For judges: evaluating in 15 minutes

Each step can be checked on its own, and none of them asks you to take our word
for anything.

**1. Run a whole circle from a clean clone (about 3 minutes).** Needs Node 22+
and an internet connection, but no keys, no database and no wallet.

```bash
git clone https://github.com/OGRoute/openajo-app.git
cd openajo-app
npm install
npm run demo
```

You should see three new accounts funded by Friendbot. Then a circle is
created, the other two accounts join, and three cycles of contributions and
settlement follow. It then prints each member's reputation and a box reading
`Circle completed. 15 on-chain transactions.`, followed by a stellar.expert link
for every transaction: open any of them to confirm it on the public explorer. The script exits non-zero if the circle does
not reach `Completed`.

**2. Check the recorded run on-chain (about 2 minutes).** The table under
[On-chain evidence](#on-chain-evidence) lists all 15 transactions of a run made
on 2026-12-28. Open the final `settle_cycle` link: it pays the last member and
moves the circle to `Completed`. The same demo also runs daily in CI against
testnet (the E2E badge above).

**3. Use the live app (about 2 minutes, no wallet needed).** Open
<https://openajo-app.vercel.app/circles>. The completed circles from the demo
runs are listed with status `Completed`. Click one to see its members in payout
order. Click a member to see their reputation (`circles completed`), read live
from the reputation contract.

**4. Run a circle yourself in the browser (about 10 minutes, optional).** Follow
[Using the web app](#using-the-web-app-step-by-step). With two Freighter
accounts you can create a two-person circle, join it, pay in, and settle a
payout without waiting for a deadline.

**5. Check the code (about 2 minutes).**

```bash
npm test          # 53 unit tests (SDK 40, indexer 13)
npm run typecheck # every workspace
npm run build     # includes the production web build
```

Before scoring, please read [Status](#status--what-is-real-and-what-is-not). It
lists what is working, what is not built, and where the app is simplified.

---

## What OpenAjo is

A rotating savings circle is one of the oldest savings products there is. Ten
people each put in a fixed amount every month, and each month one of them takes
the whole pot. Everyone ends up with the money they paid in, but each person
gets it early enough to matter once: for school fees, restocking a shop or a
hospital bill. Hundreds of millions of people save this way, and most of them
have no bank product that does the same job. In Nigeria it is called *ajo*,
*esusu* or *adashe*. Elsewhere it is a *tanda*, *chama*, *susu* or *hui*.

It has one structural flaw: **somebody has to hold the money.** That person can
disappear with the pot, and members who have already paid have no recourse: no
ledger, no contract, nothing worth taking to court. The members paid last carry
the most risk, and that is usually where the poorest members are placed.

OpenAjo removes the collector. The pot lives in a Soroban contract that:

- **holds the escrow:** contributions and deposits sit in the contract, not in
  anyone's account;
- **enforces the payout order:** members are paid in join order, by code;
- **prices default:** each member posts a security deposit, and a missed
  contribution is taken from it so the group is still paid in full;
- **records reputation:** every completed circle and every default is written
  to a public on-chain registry that any future circle can read.

**No one, including us, can move a member's money or change the payout order.**
Settlement is permissionless, so circles keep running even if this app and its
servers disappear.

### Who it is for

- **Existing savings groups** (co-workers, market traders, WhatsApp groups) who
  run circles on trust and have lost money that way, or fear they will.
- **People with no bank credit record.** Finishing circles builds a portable,
  verifiable repayment history.
- **People abroad** who want to pay into a circle back home without a relative
  acting as the collector.

### Why Stellar

The money side already works. USDC settles on Stellar for a fraction of a cent,
and Stellar's anchor network reaches cash-out points in the places where circles
are run. If settling a cycle cost more than the circle saves, the product would
be pointless; on Stellar a whole cycle settles for a negligible fee. Soroban
supplies the escrow, authorization and cross-contract calls the protocol needs.

---

## How a circle works

| Stage | What happens | On-chain call |
|---|---|---|
| **Create** | The creator sets the token, the contribution per cycle, the security deposit, the number of members and the cycle length. Their deposit is escrowed and they become member #1. Status: `Open`. | `create_circle` |
| **Join** | Each member escrows the same deposit. Before the circle fills, a member can leave and the creator can cancel; either way deposits are refunded in full. | `join` / `leave` / `cancel` |
| **Activate** | When the last seat is filled the circle becomes `Active` in that same transaction. The payout order is fixed as join order. | (part of `join`) |
| **Contribute** | Every cycle, each member pays one contribution into the contract. | `contribute` |
| **Settle** | When **every member has paid, or the cycle deadline has passed**, anyone can settle. A missed contribution is taken from that member's deposit. The pot goes to the next member in order who has not been paid. | `settle_cycle` |
| **Default** | A member whose deposit cannot cover a missed contribution is marked defaulted. They are skipped from then on and the default is recorded against their address. | (part of `settle_cycle`) |
| **Complete** | When every active member has been paid once, the remaining deposits are refunded and a completion is recorded for each member. Status: `Completed`. | (part of the last `settle_cycle`) |

**Worked example.** Three members, a contribution of 5 XLM, a deposit of 5 XLM.
Each cycle the pot is 15 XLM. Cycle 1 pays member #1, cycle 2 pays member #2 and
cycle 3 pays member #3. Each member pays 15 XLM in, receives 15 XLM, gets the
5 XLM deposit back and gains one completion in the reputation contract. This is
exactly what `npm run demo` does.

The full rules are in the
[protocol docs](https://ogroute.gitbook.io/ogroute-docs/protocol/lifecycle).

---

## Status — what is real, and what is not

| Part | Status |
|---|---|
| `circle` + `reputation` contracts | **Live on Stellar testnet.** The full lifecycle has been run on-chain; see [On-chain evidence](#on-chain-evidence). |
| Escrow, payout order, deposit slashing, reputation | **Working on-chain.** |
| TypeScript SDK (`packages/sdk`) | **Working.** 40 unit tests. Every on-chain call in this repo goes through it, and reads retry transient RPC failures. |
| Indexer (`indexer/`) | **Working.** Polls RPC into Postgres and serves a REST API. 13 unit tests. |
| Web app (`apps/web`) | **Working** for creating, joining, contributing, settling and browsing, with Freighter. Live at <https://openajo-app.vercel.app>. |
| Live app's data source | **No indexer is deployed.** The live app reads circles straight from the contract (the list shows the newest 24). Event timelines and the value-locked and paid-out totals need the indexer, so they are not shown there. Nobody runs an automatic settler for it; members press **Settle cycle**. |
| Mainnet deployment | **Not done.** Testnet only. |
| USDC as the circle token | **Not wired in.** The contract accepts any Stellar Asset Contract; the app and demo use native XLM because Friendbot funds it. |
| Fiat on/off-ramp via anchors | **Not built.** It is the reason Stellar fits, but no anchor integration exists yet. |
| Mobile app | **Not built.** Web only. |
| Audit | **Not done.** Do not use with real funds. |

The [contract repo](https://github.com/OGRoute/openajo-contract) has since
gained features that are not deployed: templates, referral payouts, dispute
flows and group circles. **This app targets the deployed contract interface**,
not that newer source. The two have diverged, and redeploying is not part of
this submission.

---

## On-chain evidence

Deployed on **Stellar testnet**:

| Contract | ID |
|---|---|
| `circle` | [`CA6NVGUC5LOZPOR3B266YXCA2TKXF4SH3362S4HRS5RQU53IDIM5F7FU`](https://stellar.expert/explorer/testnet/contract/CA6NVGUC5LOZPOR3B266YXCA2TKXF4SH3362S4HRS5RQU53IDIM5F7FU) |
| `reputation` | [`CD465NGKMGF2E6RGGL5DDMG3RZZFDINUR755FH3XRUZLMSQHTEBJWFD6`](https://stellar.expert/explorer/testnet/contract/CD465NGKMGF2E6RGGL5DDMG3RZZFDINUR755FH3XRUZLMSQHTEBJWFD6) |

A complete three-member circle was created, funded, rotated and completed on
testnet on **2026-12-28**. Circle `#1`, 15 transactions, ending status
`Completed`, with all three members paid once and credited in the reputation
contract:

| # | Call | By | Transaction |
|---|---|---|---|
|  1 | `create_circle` | A (creator) | [`9ecb88054a5f2ed9…`](https://stellar.expert/explorer/testnet/tx/9ecb88054a5f2ed9267854e77295cfd30d0f32c5a691ef19135189b284ade9f6) |
|  2 | `join` | B | [`d65917fefaa536dd…`](https://stellar.expert/explorer/testnet/tx/d65917fefaa536dd6d573c6a47eade9a4c25ce68de94e7835ec5e4f183336289) |
|  3 | `join` | C | [`32ea0a5e364f1cc4…`](https://stellar.expert/explorer/testnet/tx/32ea0a5e364f1cc47c6f74a49e08605a8c5923fa2cfdc44c4e5536e5f7259e37) |
|  4 | `contribute (cycle 1)` | A (creator) | [`21853b8ae14e258c…`](https://stellar.expert/explorer/testnet/tx/21853b8ae14e258c518c7d99c6e2463f9bbbdbfee4f16b37400e80f2ca4ac9e8) |
|  5 | `contribute (cycle 1)` | B | [`7d908ad6ed66d625…`](https://stellar.expert/explorer/testnet/tx/7d908ad6ed66d625572926e190ce5c044681ecb2d9c3f3aafdc286b7151ffbff) |
|  6 | `contribute (cycle 1)` | C | [`aac1450aea5bfa1a…`](https://stellar.expert/explorer/testnet/tx/aac1450aea5bfa1a92a57d465f4ba3d3e0dca5d3d0c400a071f5cd530e7b8a8c) |
|  7 | `settle_cycle (cycle 1)` | C | [`c3f83aaf388faa83…`](https://stellar.expert/explorer/testnet/tx/c3f83aaf388faa83a3e8ebbb0ade522d0660c95b0404dce88f698eb213006e1e) |
|  8 | `contribute (cycle 2)` | A (creator) | [`5f5644c0f60bed65…`](https://stellar.expert/explorer/testnet/tx/5f5644c0f60bed659277f014114e0761067c12423771f07e824eaeb3c723d272) |
|  9 | `contribute (cycle 2)` | B | [`dc3a91cf31015aaf…`](https://stellar.expert/explorer/testnet/tx/dc3a91cf31015aaf17af840a4f8943693b084d962426e8587f7bcb3252f034ce) |
| 10 | `contribute (cycle 2)` | C | [`066a1a7f9c6c3de6…`](https://stellar.expert/explorer/testnet/tx/066a1a7f9c6c3de61fbb73add6ae98d67478700336f51aec9e6f7e87ad03a822) |
| 11 | `settle_cycle (cycle 2)` | C | [`b21d426e23a6d512…`](https://stellar.expert/explorer/testnet/tx/b21d426e23a6d5121a788092b38442167d266665d25c383b3a3bef1ad63a65f0) |
| 12 | `contribute (cycle 3)` | A (creator) | [`3f11e23a54458f00…`](https://stellar.expert/explorer/testnet/tx/3f11e23a54458f006e80c2860645e3a5bb136ab3be2642df8866dfa78ef08df4) |
| 13 | `contribute (cycle 3)` | B | [`c26dbb412efccd0b…`](https://stellar.expert/explorer/testnet/tx/c26dbb412efccd0b7bb5df2418911b16bb5c34e34140561074dc38a48b7b09e2) |
| 14 | `contribute (cycle 3)` | C | [`96e5f862ae45434f…`](https://stellar.expert/explorer/testnet/tx/96e5f862ae45434f34f5ad8d66a98ac06feab4aaedcb2d15bf544008092ba923) |
| 15 | `settle_cycle (cycle 3)` | C | [`a246e5ca1f03171d…`](https://stellar.expert/explorer/testnet/tx/a246e5ca1f03171dea96d5d54f00eafa4e75fa74d373768464f277de5e471390) |

Accounts in that run — `A` [`GDPI4VJL…5TIL`](https://stellar.expert/explorer/testnet/account/GDPI4VJLLUIP2432IONVT76VBINEP32LQOYWQDDBX47VV6FQER3Y5TIL),
`B` [`GBJG5OCJ…CK7A`](https://stellar.expert/explorer/testnet/account/GBJG5OCJI5WU2W6UZOEB5LSAQMXGVEKDFS45UXBBICG3N5ZF2ETNCK7A),
`C` [`GCCBLN2V…YZWI`](https://stellar.expert/explorer/testnet/account/GCCBLN2VTS3YQZXY2QUWTGCLJTXYTFGRURM5MFQOQ4PYIBPEIHDYYZWI) —
were generated fresh and funded by Friendbot, so the whole run is reproducible
from nothing. The machine-readable receipt is
[`demo-receipt.json`](demo-receipt.json).

**You can regenerate all of this with one command.** See below.

---

## Quick start

Requires **Node 22+** and an internet connection.

### The demo: one command, a full circle on testnet

```bash
git clone https://github.com/OGRoute/openajo-app.git
cd openajo-app
npm install
npm run demo
```

`npm run demo` runs a whole savings circle against live Stellar testnet:

1. It generates three new accounts and funds them from Friendbot.
2. Account A creates a circle; B and C join, and the circle activates.
3. For each of the three cycles, all three accounts contribute and the cycle is
   settled, paying A, then B, then C.
4. It prints the transaction hash and explorer link for all 15 calls, writes
   them to `demo-receipt.json`, and fails unless the circle ends `Completed`.

It takes about two minutes and needs no keys, no database and no browser
extension. Every write goes through the same `@openajo/sdk` functions the web
app uses. There is no privileged back door into the contracts.

<details>
<summary>Tune the demo (optional)</summary>

```bash
DEMO_SIZE=4 DEMO_CONTRIBUTION=10 DEMO_DEPOSIT=10 npm run demo
```

| Variable | Default | Meaning |
|---|---|---|
| `DEMO_SIZE` | `3` | Members in the circle, and therefore cycles |
| `DEMO_CONTRIBUTION` | `5` | XLM paid in per member per cycle |
| `DEMO_DEPOSIT` | `5` | XLM locked as the security deposit |

</details>

No environment variables are required for the demo or the web app. Both default
to the testnet deployment. `.env.example` lists every variable, with no secrets,
in case you want to point at your own deployment.

### The web app locally

```bash
npm run dev --workspace apps/web        # http://localhost:3000
```

No env file is needed: the app defaults to the testnet contracts above. To point
it elsewhere, copy `.env.example` to `apps/web/.env.local` and edit the
`NEXT_PUBLIC_*` values.

### The indexer (optional)

The indexer adds event timelines, the value-locked and paid-out totals, and an
optional automatic settler.

```bash
docker compose up -d                    # Postgres on :5432
cp .env.example indexer/.env
cd indexer
npx prisma migrate deploy
npm run dev                             # http://localhost:8080/health
```

Then set `NEXT_PUBLIC_INDEXER_URL=http://localhost:8080` in
`apps/web/.env.local`. `START_LEDGER` is optional: the indexer starts from the
oldest ledger RPC still serves (about 7 days back). To have it settle due cycles
automatically, set `CRANK_SECRET` to a funded testnet secret key. It pays fees
only and can do nothing else.

### Tests and checks

```bash
npm test          # 53 unit tests across the SDK and indexer
npm run typecheck # all workspaces
npm run build     # all workspaces, including the web production build
```

---

## Using the web app, step by step

You can use the live app at <https://openajo-app.vercel.app> or a local one.
Browsing needs nothing. Making changes needs the Freighter wallet on testnet.
Testnet funds are free and have no value.

### 1. Set up Freighter (one time, about 3 minutes)

1. Install [Freighter](https://www.freighter.app/) for Chrome, Firefox, Brave or
   Edge, and create a wallet.
2. In Freighter, open **Settings → Network** and select **Test Net**.
3. Copy your address (it starts with `G`) and fund it by opening
   `https://friendbot.stellar.org/?addr=YOUR_ADDRESS`. You receive 10,000 test
   XLM.
4. To try a full circle on your own, create a **second account** from
   Freighter's account menu and fund it the same way. A circle needs
   at least two members.

### 2. Connect

Open the app and click **Connect wallet** in the top bar, then approve in
Freighter. Your short address appears in the top bar; click it to see your
reputation.

### 3. Start a circle

Click **Start a circle** and fill in:

| Field | Meaning | Suggested value to try |
|---|---|---|
| Contribution per cycle | What each member pays every cycle, in XLM | `10` |
| Security deposit | Escrowed when joining. A missed payment is taken from it; it is refunded at completion | `10` |
| Members | How many seats; also the number of cycles | `2` |
| Cycle length | Daily, weekly or monthly. The deadline for paying each cycle | `Daily` |

Click **Create circle** and approve in Freighter. Your deposit moves into the
contract and you land on the circle's page with status **Open**, as member #1.

### 4. Join with the second account

1. Copy the circle page URL (for example `/circles/3`).
2. In Freighter, switch to your second account, then **reload the page**.
3. Click **Join (deposit 10)** and approve. The circle is now full and becomes
   **Active**; the page shows cycle 1 and its deadline.

While a circle is still Open, a member can click **Leave & refund deposit**, and
the creator can click **Cancel circle (refunds everyone)**.

### 5. Contribute

Each account clicks **Contribute 10** once for the current cycle and approves.
Switch accounts in Freighter and reload between the two.

### 6. Settle the cycle

Once both have paid, click **Settle cycle (anyone can)**. The pot (20 XLM) goes
to member #1 and the circle moves to cycle 2. You do not need to wait for the
deadline when everyone has paid. If someone has not paid and the deadline has
not passed, the app says *"The cycle isn't due to settle yet."* and nothing is
signed.

Repeat steps 5 and 6 for cycle 2. The pot goes to member #2, the circle becomes
**Completed** and both deposits are refunded in the same transaction.

### 7. Check the result

- The circle page shows status **Completed**.
- Click either member: **circles completed** has gone up by one, read live from
  the reputation contract.
- Every transaction appears on [stellar.expert](https://stellar.expert/explorer/testnet)
  under your account address.

### If something goes wrong

| Message or symptom | Cause and fix |
|---|---|
| **Install Freighter** shown instead of Connect | The extension is not installed or is disabled in this browser. |
| Freighter shows an error, or the transaction fails after you approve | Freighter is probably not on **Test Net**. Switch it and try again. |
| *"You've already contributed this cycle."* | That account has already paid this cycle. Switch to the other account. |
| *"The cycle isn't due to settle yet."* | Not everyone has paid and the deadline has not passed. |
| *"This circle is already full."* / *"You're already a member of this circle."* | Use another circle or another account. |
| The page still shows the old account after switching | Reload the page. |
| Timeline says *"No indexed history"* | Expected on the live app, which has no indexer. Use the explorer links instead. |

The [user guides](https://ogroute.gitbook.io/ogroute-docs/user-guides/wallet)
cover each step in more depth, including what happens when someone misses a
payment.

---

## Architecture

```
user ─▶ web ─▶ indexer REST (lists, history, stats)      ← optional
         └───▶ Soroban RPC directly (writes signed by Freighter; live reads)
indexer ─▶ RPC getEvents ─▶ Postgres     indexer(crank) ─▶ settle_cycle
```

| Path | Purpose |
|---|---|
| `packages/sdk` | Typed TypeScript client for both contracts. Reads by RPC simulation, writes by user-signed transactions, and decodes contract errors and events. |
| `indexer/` | Node service. Polls Soroban RPC events into Postgres, serves a REST API, and can settle due circles (`CRANK_SECRET`). |
| `apps/web` | Next.js 16 app. Create, join and run circles with Freighter; browse circles and on-chain reputation. Falls back to reading the contract when no indexer is reachable. |
| `scripts/demo.ts` | The end-to-end testnet run described above. |

**Tech stack:** Soroban (Rust) contracts on Stellar testnet ·
TypeScript and `@stellar/stellar-sdk` · Next.js 16 and the Freighter API ·
Fastify, Prisma and Postgres · Vitest · GitHub Actions (CI, a daily testnet E2E
run, secret scanning, dependency audit) · Vercel.

Three design choices make the trust model hold:

**No server ever holds a user key.** Writes are built in the browser and signed
by the member's own wallet. The only server-held key is the optional settler
account, which pays transaction fees and can do nothing else.

**Settlement is permissionless.** `settle_cycle` can be called by anybody, so
an operator who stops running infrastructure cannot hold a circle hostage. In
the recorded run, the settling account was an ordinary member.

**All amounts are integers.** Amounts are `bigint` raw token units from the
contract through the SDK, the database and the API. There is no floating-point
arithmetic anywhere.

More detail: [`docs/`](docs/) (published at <https://ogroute.gitbook.io/openajo>)
covers the architecture, SDK reference, indexer REST API and security model.
[AGENTS.md](AGENTS.md) is a short orientation for coding agents.

---

## Contributing

Every open issue lists acceptance criteria, the files to touch and the command
to verify the change, and none of them need Rust. Start with a
[`good first issue`](https://github.com/OGRoute/openajo-app/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22),
comment to claim it, then follow [CONTRIBUTING.md](CONTRIBUTING.md).

- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security policy](SECURITY.md): report vulnerabilities privately, never in an issue

## License

MIT. See [LICENSE](LICENSE).
