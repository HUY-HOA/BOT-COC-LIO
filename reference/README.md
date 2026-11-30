# Notification chunking prototype

This branch contains a standalone, testable foundation for the BOT-COC-LIO notification no-loss repair.

- `reference/notification-chunking.mjs`: lossless line-boundary chunking with explicit fail-closed behavior.
- `reference/notification-outbox-parts.mjs`: persisted part cursor state transitions plus lazy, exact-content migration for eligible legacy v298 targets.
- `reference/schema-diff.mjs`: recursive field discovery, serializable registry merge, schema change events and safe JSON snapshot diff with stable-key arrays.
- `wrangler.local.jsonc` / `LOCAL_DEVELOPMENT.md`: isolated local build/dev harness using a separate Worker name and local SQLite namespace.
- `tests/*.test.mjs`: regression tests for content preservation, restart/retry, dynamic schema discovery and no false removals from partial collections.
- `reference/notification-outbox-integration.md`: exact integration points and production safety gates.

Run:

```sh
node --test tests/*.test.mjs
```

The standalone reference helper modules are not imported by the recovered bundle; an equivalent inline integration prototype is present in worker/index.js on this feature branch. The live Worker remains v298 and has not been deployed with this patch.


## Recovered Worker integration prototype

The branch now also patches the audited worker/index.js bundle: complete Player/Clan notification text, fail-closed diff limits, full-content event persistence, pending v2-target migration, and numbered part delivery with a durable cursor. See notification-outbox-integration.md for details and production gates.

GitHub Actions syntax-checks worker/index.js and runs the 31 helper tests. This is a recovered bundle, not the original modular source/build system, and is not ready to deploy. Production v298 remains unchanged.
