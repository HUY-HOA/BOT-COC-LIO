# BOT-COC-LIO — local build and runtime harness

This harness is intentionally isolated from the production Worker.

## Safety properties

- Worker name is `bot-coc-lio-local-test`, not `bot-coc-lio`.
- `BOT_GATEWAY` is provisioned as a **local SQLite Durable Object** from migration `v1`; no production namespace ID is configured in Wrangler.
- `CLOUDFLARE_DO_NAMESPACE_ID` and `CLOUDFLARE_ACCOUNT_TAG` are local placeholder values, not production resource identifiers.
- No secret values are included. `.dev.vars.example` contains placeholders only.
- `build:local` uses `wrangler deploy --dry-run`; it does not upload a Worker.
- Do not change the worker name or connect this config to the production Durable Object.

## Setup

Use Node.js 22 or a Cloudflare-supported current Node.js release. Cloudflare recommends a project-local Wrangler installation; these scripts use `npx wrangler@latest` when Wrangler is not installed. See [Install/Update Wrangler](https://developers.cloudflare.com/workers/wrangler/install-and-update/) and [Durable Object migrations](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/). The production compatibility date is preserved at `2026-11-24`; Cloudflare documents that Node.js compatibility is enabled by default for dates from `2026-08-04` onward ([compatibility update](https://developers.cloudflare.com/changelog/post/2026-08-04-nodejs-compat-default/)).

Run the pure helper tests:

```sh
npm run check:helpers
```

Run the syntax check for the existing bundle:

```sh
npm run check:bundle
```

Compile the Worker bundle without deploying:

```sh
npm run build:local
```

Start an isolated local Worker:

```sh
npm run dev:local
```

## Secrets

To run API/Discord-dependent routes locally, create a private `.dev.vars` file from `.dev.vars.example` and fill only local test credentials. Do not paste or commit production bot tokens or secrets. With placeholders, the worker should only be used for build/syntax/local code-path testing; upstream Clash/Discord calls will not authenticate.

## Known limitation

The repository currently stores a bundled `worker/index.js`, not the original source module tree. This harness provides a reproducible build and isolated local Durable Object, but it does not reconstruct the original authored modules or prove backward compatibility with production DO data. The new no-loss notification and schema-diff helpers remain in `reference/` and are not imported by the production bundle.
