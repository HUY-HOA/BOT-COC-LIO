# BOT-COC-LIO prototype test results

**Date:** 2026-12-01  
**Branch:** `feature/notification-chunking-safe`  
**Command:** `node --test tests/*.test.mjs`

## Result

| Test suite | Tests | Passed | Failed |
|---|---:|---:|---:|
| Notification chunking | 7 | 7 | 0 |
| Durable outbox part state transitions | 10 | 10 | 0 |
| Recursive schema discovery and JSON diff | 14 | 14 | 0 |
| **Total** | **31** | **31** | **0** |

## Coverage

- Lossless notification chunking at line boundaries; numbered parts; no silent truncation.
- Oversized line/part-budget conditions fail explicitly.
- Deterministic per-recipient/per-part identity.
- Outbox part cursor advances one part at a time; same failed part can retry; restart resumes at next pending part; stale acknowledgement and content mutation are rejected.
- Recursive field discovery across nested objects and arrays.
- Registry merge preserves first-seen and last-seen timestamps, observed types and endpoint identity.
- New field, removed field and type-change schema events; field removal only when a response is marked complete.
- Distinguishes missing, null, false, zero and empty string.
- Stable-key arrays are compared independent of API order; incomplete lists do not emit false member removals.
- Unknown arrays are compared as a whole rather than guessing array-index identity.
- Duplicate array identities and event-budget overflow fail closed.

## What this result does not prove

These are pure Node.js helper tests. They do **not** prove:
- integration with the production Durable Object SQLite instance;
- compatibility with existing pending v298 outbox/history records;
- Discord API delivery, actual nonce behavior or mobile/desktop Components V2 layout;
- live Supercell API token permissions, actual response fields, rate-limit behavior or backfill completeness;
- production CPU/storage/request budgets.

The helper modules are not imported by `worker/index.js`. Worker v298 remains deployed and unchanged. Do not merge/deploy the prototype as a production fix until the source modules, DO integration tests and Discord end-to-end tests are available and pass.
