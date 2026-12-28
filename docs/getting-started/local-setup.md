# Local setup

You need **Node 22+**. You do not need Rust, the Stellar CLI, or any Soroban
knowledge to work on this repo — the contracts are already deployed to testnet
and the checked-in configuration points at them.

Postgres is only required if you are working on the indexer.

## Fastest check: the demo

```bash
git clone https://github.com/OGRoute/openajo-app
cd openajo-app
npm install
npm run demo
```

Runs a whole circle on testnet — three Friendbot-funded accounts create, join,
contribute and settle every cycle — and prints all 15 transaction hashes with
explorer links. About two minutes; no keys, database or wallet.

## The web app and SDK

```bash
git clone https://github.com/OGRoute/openajo-app
cd openajo-app
npm install
npm run dev --workspace apps/web
```

That gives you a working app at `http://localhost:3000` against the deployed
testnet contracts — you can create, join, contribute to, and settle real circles
immediately. The app defaults to the deployed testnet contracts, so no env file
is needed; copy `.env.example` to `apps/web/.env.local` only to override them.

The app **works without the indexer**. When the indexer is unreachable, the
circle list and home-page counts are read straight from the contract, and circle
and member pages always read the chain. Only event history and the value-locked
and paid-out totals need the indexer. The live deployment runs this way. For most
web work you never need to run the indexer at all.

You will also need [Freighter](https://freighter.app) installed, set to
**Testnet**, with a funded account. Fund one from
[Friendbot](https://friendbot.stellar.org).

## The indexer

Requires Postgres; `docker-compose.yml` provides one whose credentials match
`.env.example`.

```bash
docker compose up -d         # Postgres on :5432
cp .env.example indexer/.env
cd indexer
npx prisma migrate deploy
npm run dev                  # http://localhost:8080/health
```

`START_LEDGER` is optional. Unset, the indexer starts as far back as RPC still
serves events (about seven days); a value older than that window is clamped
into it rather than failing the first poll.

Leave `CRANK_SECRET` unset unless you specifically want this instance
auto-settling due circles. See [Configuration](configuration.md) for every
variable.

To point the web app at your local indexer, set
`NEXT_PUBLIC_INDEXER_URL=http://localhost:8080` in `apps/web/.env.local`.

## Checks

Run from the repo root; each fans out across the workspaces.

```bash
npm run typecheck    # all workspaces, TypeScript strict
npm test             # 41 unit tests: SDK (28) and indexer (13)
npm run build        # includes the web production build
```

## A build trap worth knowing

The SDK ships as TypeScript source rather than compiled output, and its internal
imports use ESM `.js` specifiers that resolve to `.ts` files. Next.js needs two
pieces of configuration to handle this, both already in
`apps/web/next.config.js`:

```js
transpilePackages: ["@openajo/sdk"],
webpack: (config) => {
  config.resolve.extensionAlias = { ".js": [".ts", ".tsx", ".js"] };
  return config;
},
```

Without the `extensionAlias`, the web build fails with `Can't resolve
'./types.js'`. If you add a new consumer of the SDK, it needs the same treatment.
