# OpenAjo

[![CI](https://github.com/OGRoute/openajo-app/actions/workflows/ci.yml/badge.svg)](https://github.com/OGRoute/openajo-app/actions/workflows/ci.yml)
[![E2E on testnet](https://github.com/OGRoute/openajo-app/actions/workflows/e2e.yml/badge.svg)](https://github.com/OGRoute/openajo-app/actions/workflows/e2e.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Rotating savings circles (*ajo* / *esusu* / *adashe*) on Stellar, with a
Soroban contract in the place where the group used to need a trusted
collector.**

**Live app: <https://openajo-app.vercel.app>** — testnet. Browsing reads the
contract directly; creating or joining a circle needs the
[Freighter](https://www.freighter.app/) wallet set to Testnet.
**Docs: <https://ogroute.gitbook.io/ogroute-docs>** (protocol, contracts, user
guides) and <https://ogroute.gitbook.io/openajo> (this repo's SDK, indexer and
API).

A circle is the oldest savings product there is: ten people each put in a fixed
amount every month, and each month one of them takes the whole pot. Everyone
ends up with the same money they paid in, but one person at a time gets it
early enough to matter — school fees, restocking a shop, a hospital bill.
Hundreds of millions of people save this way, and most of them have no access
to a bank product that does the same job.

It has one structural flaw: **somebody has to hold the money.** That person can
vanish with the pot, and members who have already paid in have no recourse —
no ledger, no contract, nothing to take to a court that would be worth the
filing fee. The risk is worst for the members paid last, which is exactly the
position the poorest members are usually given.

OpenAjo removes the collector. The pot lives in a Soroban contract that holds
the escrow, enforces the payout order, slashes the security deposit of anyone
who misses a contribution, and writes the outcome to an on-chain reputation
record. **No one — including us — can move a member's money or reorder a
payout.**

---

## Who this is for

- **Existing savings groups** (co-workers, traders in a market, a WhatsApp
  group) who already run a circle on trust and have been burned, or expect to
  be.
- **People with no bank-issued credit record.** Finishing circles builds a
  portable, verifiable repayment history — the reputation contract is public
  and reads the same for every lender.
- **Diaspora senders**, who can pay into a circle at home without routing money
  through a relative who becomes the de facto collector.

Stellar is the right chain for this specifically because the money leg already
works: USDC settles on Stellar for a fraction of a cent, and the anchor network
reaches cash-out in the places where circles are actually run. A circle whose
settlement cost more than the interest it saves is pointless; here a whole
cycle settles for a rounding error.

---

## Status — what is real, and what is not

Being straight about this, because the rules ask and because a judge will check.

| Part | Status |
|---|---|
| `circle` + `reputation` contracts | **Live on Stellar testnet.** Full lifecycle verified on-chain — see below. |
| Escrow, payout order, deposit slashing, reputation | **Working on-chain.** |
| TypeScript SDK (`packages/sdk`) | **Working.** 28 unit tests. Drives every on-chain call in this repo. |
| Indexer (`indexer/`) | **Working.** Polls RPC into Postgres, serves REST. 13 unit tests. |
| Web app (`apps/web`) | **Working** for create / join / contribute / settle / browse via Freighter. Deployed at <https://openajo-app.vercel.app> without an indexer, so circle lists and counts are read from the contract; value-locked and paid-out totals, and event history, are hidden there because they need the indexer. |
| Mainnet deployment | **Not done.** Testnet only. |
| USDC as the circle token | **Not wired in the demo.** The contract takes any SAC; the demo uses the native XLM SAC because Friendbot funds it. |
| Fiat on/off-ramp via anchors | **Not built.** Described above as the reason Stellar fits; no anchor integration exists yet. |
| Mobile app | **Not built.** Web only. |
| Audit | **Not done.** |

The contract repo [openajo-contract](https://github.com/OGRoute/openajo-contract)
has since grown features beyond what is deployed here — templates, referral
payouts, dispute flows, group circles. **This app targets the deployed
contract interface**, not that newer source; the two have diverged and
re-deploying is not part of this submission.

---

## Verify it on-chain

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

**You do not have to take any of that on faith — regenerate it yourself with
one command**, below.

---

## How to run

Requires **Node 22+** and an internet connection. Nothing else.

```bash
git clone https://github.com/OGRoute/openajo-app.git
cd openajo-app
npm install
npm run demo
```

`npm run demo` runs a whole savings circle against live Stellar testnet: it
generates three accounts, funds them from Friendbot, creates a circle, has
every member join and contribute, settles each cycle, and prints the
transaction hash and explorer link for all 15 on-chain calls. It takes about
two minutes, needs no keys, no database and no browser extension, and asserts
the circle ends `Completed` — so a failed run is a real failure, not a blank
screen.

Every write goes through the same `@openajo/sdk` entry points the web app uses.
There is no privileged back door into the contracts for the demo.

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

### The web app

```bash
npm run dev --workspace apps/web        # http://localhost:3000
```

No env file is needed: the app defaults to the testnet contracts above. To point
it elsewhere, `cp .env.example apps/web/.env.local` and edit the
`NEXT_PUBLIC_*` values. Needs [Freighter](https://freighter.app) set to
**Testnet** and funded from [Friendbot](https://friendbot.stellar.org).

Without an indexer the app reads circles straight from the contract (the newest
24 on the list page, and every circle and member page). Only event history and
the value-locked / paid-out totals need the indexer.

### The indexer (optional)

```bash
docker compose up -d                    # Postgres on :5432
cp .env.example indexer/.env
cd indexer
npx prisma migrate deploy
npm run dev                             # http://localhost:8080/health
```

### Tests

```bash
npm test          # 41 unit tests across the SDK and indexer
npm run typecheck # all workspaces
```

---

## How it works

```
user ─▶ web ─▶ indexer REST (lists, history, stats)
         └───▶ Soroban RPC directly (writes signed by Freighter; live reads)
indexer ─▶ RPC getEvents ─▶ Postgres     indexer(crank) ─▶ settle_cycle
```

| Workspace | Purpose |
|---|---|
| `packages/sdk` | Typed TS client for the contracts — reads via RPC simulation, writes via user-signed transactions, event decoding. |
| `indexer/` | Node service: polls Soroban RPC events into Postgres, serves a REST API, optionally cranks `settle_cycle` for due circles. |
| `apps/web` | Next.js app: create/join/run circles with Freighter, browse circles and on-chain reputation. |
| `scripts/demo.ts` | The end-to-end testnet run described above. |

Two design choices worth calling out, because they are what make the trust
story actually hold:

**No server ever holds a user key.** Writes are built client-side and signed by
the member's own wallet. The only server-held key is the optional crank
account, which pays transaction fees and nothing else.

**Settlement is permissionless.** `settle_cycle` can be called by anybody, so a
circle cannot be held hostage by an operator who stops running infrastructure —
if we disappear, any member can settle their own circle from the CLI. The
indexer's crank is a convenience, not a dependency; in the run above the
settling account was an ordinary member, not a privileged keeper.

A cycle is due when **every member has paid, or the deadline has passed** —
so a group that all pays early gets paid out early instead of waiting out the
period.

📖 **Developer docs — [`docs/`](docs/)**: architecture, SDK reference, indexer
REST API, local setup, security model.
**Protocol docs — [ogroute.gitbook.io](https://ogroute.gitbook.io/ogroute-docs)**.

---

## Contributing

Every open issue lists acceptance criteria, the files to touch, and the command
to verify the change — and none of them need Rust. Start with a
[`good first issue`](https://github.com/OGRoute/openajo-app/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22),
comment to claim it, then follow [CONTRIBUTING.md](CONTRIBUTING.md).

- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security policy](SECURITY.md) — report vulnerabilities privately, never in an issue

## License

MIT — see [LICENSE](LICENSE).
