# Cloudflare Deployment

The Cloudflare deployment uses Workers, D1 for metadata, and R2 for tab and audio files. It accepts MP3 and OGG audio only. Node.js 24 LTS and pnpm 12.14.0 are used for tooling; production code runs in
Cloudflare's Workers runtime. The standalone Node.js/MCP library remains independent.

Run the following commands from the repository root.

## Install

```bash
pnpm install --frozen-lockfile
```

## Run the Worker Locally

```bash
pnpm cloud-dev
```

Open `http://localhost:8787`. This command builds the frontend, applies migrations to local D1, and starts Wrangler with `wrangler.dev.jsonc`. Both D1 and R2 are emulated locally and persisted under
`.wrangler/`; no Cloudflare account or production resources are required. The configuration includes a development-only authentication key. Local overrides can be placed in the ignored root `.dev.vars`.

After editing frontend code, rerun `pnpm build`. Wrangler watches Worker source changes. For the standalone local application with frontend hot reload, use `pnpm dev` instead.

## Provision Production Resources

```bash
pnpm --filter drum-tabs-cloud exec wrangler login
pnpm --filter drum-tabs-cloud exec wrangler d1 create drum-tabs
pnpm --filter drum-tabs-cloud exec wrangler r2 bucket create drum-tabs
cp wrangler.example.jsonc wrangler.local.jsonc
```

Set the returned D1 database id and your production `APP_ORIGIN` in the ignored `wrangler.local.jsonc`, then set the production secret and apply migrations:

```bash
pnpm --filter drum-tabs-cloud exec wrangler --config ../wrangler.local.jsonc secret put AUTH_SECRET
pnpm --filter drum-tabs-cloud exec wrangler --config ../wrangler.local.jsonc d1 migrations apply drum-tabs --remote
pnpm --filter drum-tabs-cloud exec wrangler --config ../wrangler.local.jsonc r2 bucket lifecycle add drum-tabs expire-soft-deleted-tabs deleted/ --expire-days 30 --force
```

The lifecycle rule removes soft-deleted R2 objects after 30 days. The daily Worker cron removes the corresponding D1 metadata.

Set `MYTABS_DISABLE_SIGN_UP` to `"true"` in `wrangler.local.jsonc` to disable registration.

## Import Local Tabs

Create the cloud account separately after migration. Local users, sessions, MCP access, and libraries remain local.

```bash
node cloud/import-local.mjs ./data drum-tabs drum-tabs
```

The importer uses the workspace's pinned Wrangler and `wrangler.local.jsonc`. It copies each active `data/tabs/<id>` source file and audio attachment to R2, then creates matching tab, audio, and
YouTube metadata in D1. It stops on the first failed upload or D1 command, making retries safe after removing or correcting the failed row/object.

## Check and Deploy

```bash
pnpm cloud-typecheck
pnpm cloud-test
pnpm cloud-deploy-dry-run
pnpm cloud-deploy
```

The dry run and deployment both build the frontend first and use the production configuration in `wrangler.local.jsonc`.
