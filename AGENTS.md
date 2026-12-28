# AGENTS.md

Orientation for anyone — judge, contributor or coding agent — arriving at this
repo cold.

## What this is

**OpenAjo** puts rotating savings circles (*ajo* / *esusu* / *adashe*) on
Stellar: a Soroban contract holds the escrow, enforces the payout order, slashes
the deposit of a member who misses a contribution, and records the outcome as
on-chain reputation. It replaces the trusted collector who traditionally holds
the pot — and can abscond with it.

This repo is the **application layer**. The contracts live in
[openajo-contract](https://github.com/OGRoute/openajo-contract).

## Live app

<https://openajo-app.vercel.app> (Vercel, root `apps/web`). No environment
variables are needed: `apps/web/src/lib/chain.ts` defaults to the testnet
contract IDs, and `NEXT_PUBLIC_*` vars override them. With no indexer, pages read
the contract directly.

## How to run

Node 22+ and an internet connection. Nothing else — no keys, no database, no
wallet extension.

```bash
npm install
npm run demo
```

That runs a complete savings circle against **live Stellar testnet**: it
generates and funds three accounts from Friendbot, creates a circle, has every
member join and contribute, settles all three cycles, and prints the
transaction hash and explorer link for each of the ~15 on-chain calls. It
asserts the circle ends `Completed`, so a failure is a real failure. Takes
about two minutes. Writes a receipt to `demo-receipt.json` (overwriting the
committed one from the verified run — that is expected).

### Everything else

| Command | What it does | Needs |
|---|---|---|
| `npm run demo` | Full circle on testnet, prints tx hashes | internet |
| `npm test` | 41 unit tests (SDK + indexer) | — |
| `npm run typecheck` | Typecheck every workspace | — |
| `npm run dev --workspace apps/web` | Web app on :3000 | Freighter on Testnet |
| `docker compose up -d` | Postgres for the indexer | Docker |

Web app setup:

```bash
cp .env.example apps/web/.env.local     # testnet contract ids pre-filled
npm run dev --workspace apps/web
```

Indexer setup (optional — the web app reads the chain directly and works
without it; only aggregate lists and stats need it):

```bash
docker compose up -d
cp .env.example indexer/.env
cd indexer && npx prisma migrate deploy && npm run dev
```

## Environment variables

All have working testnet defaults in [`.env.example`](.env.example). **No
secrets are needed to run or verify anything in this repo.** The only secret the
system ever accepts is `CRANK_SECRET`, an optional fee-paying account for the
indexer's settle crank — it can move no user funds, and the crank is a
convenience, not a dependency.

`START_LEDGER` is optional and self-correcting: the indexer clamps it into the
window Soroban RPC can still serve (~7 days of events), so a stale value cannot
break a fresh clone.

## Layout

| Path | Purpose |
|---|---|
| `packages/sdk` | Typed TS client — reads via RPC simulation, writes via user-signed transactions, event decoding |
| `indexer/` | Polls RPC events into Postgres, serves REST, optional settle crank |
| `apps/web` | Next.js app, signs with Freighter |
| `scripts/demo.ts` | The end-to-end testnet run |
| `docs/` | Architecture, SDK reference, REST API, security model |

## Deployed contracts (Stellar testnet)

```
circle      CA6NVGUC5LOZPOR3B266YXCA2TKXF4SH3362S4HRS5RQU53IDIM5F7FU
reputation  CD465NGKMGF2E6RGGL5DDMG3RZZFDINUR755FH3XRUZLMSQHTEBJWFD6
```

Verified transaction hashes from a completed circle are in
[README.md](README.md#verify-it-on-chain) and `demo-receipt.json`.

## Things worth knowing before changing code

- **No server holds a user key.** Writes are built client-side and signed by the
  member's own wallet. Keep it that way.
- **`settle_cycle` is permissionless.** Any funded account can settle a due
  cycle; the demo deliberately settles from an ordinary member to show this.
- **A cycle is due when every member has paid _or_ the deadline passed** — both
  conditions, not just the deadline. `settleReason` in `indexer/src/crank.ts`
  mirrors the contract; they must stay in agreement.
- **The deployed contract interface is older than `openajo-contract`'s `main`.**
  That repo has since gained templates, referral payouts, disputes and group
  circles with breaking signature changes. This app targets what is deployed.
- Money is `bigint` raw token units at 7 decimal places everywhere. Never
  `number`.

## Conventions

- Conventional Commits. CI must be green: typecheck, tests, web production
  build, `npm audit --omit=dev --audit-level=high`, and a full-history
  `gitleaks` scan.
- **`overrides.axios` in the root `package.json` is deliberate.**
  `@stellar/stellar-sdk` pins `axios` to an exact `1.20.0`, which carries two
  high-severity advisories ([GHSA-6746-99mh-37fc](https://github.com/advisories/GHSA-6746-99mh-37fc),
  [GHSA-26pv-57r2-4g6r](https://github.com/advisories/GHSA-26pv-57r2-4g6r)),
  and no published `@stellar/stellar-sdk` has moved off it. The override lifts
  the transitive copy to a patched `1.x` so the audit gate passes honestly
  rather than by lowering the threshold. Drop it once upstream bumps the pin.
  Note that npm only re-resolves an override on a clean tree: if `axios`
  reverts to `1.20.0`, delete `node_modules` and `package-lock.json` and
  reinstall.
- Open issues carry acceptance criteria, the files to touch, and the verify
  command. See [CONTRIBUTING.md](CONTRIBUTING.md).
