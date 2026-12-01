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

This 31-test result is the historical standalone helper suite from `feature/notification-chunking-safe`; it is not the full integrated branch result. Worker v298 remains deployed and unchanged. Do not merge/deploy based on these helper tests alone.


## Recovered Worker bundle prototype (2026-12-01)

A branch-only patch now exists in worker/index.js. It removes the known notification renderer and queue clipping, persists numbered parts with a per-target cursor, retries the same failed part with a deterministic per-part nonce, and lazily migrates eligible pending v2 targets using their exact existing rendered text. Player/Clan diff overflow now fails explicitly instead of silently truncating at 80.

GitHub Actions now syntax-checks the recovered bundle with Node 22. The final integration commit CI run (GitHub Actions run 46508348776) completed successfully: both the recovered Worker bundle syntax-check and the 31 standalone Node tests passed. The 31/31 result above covers standalone helper suites, not Worker/DO integration.


## Integrated API-wide candidate — PR #8

**Branch:** `work/spec-completion-main-reconciled`  
**Verified implementation commit:** `6ccce9abe600b64b8ee3cb53e30ed30635eae8b9`  
**Pull request:** [#8 — Integrate API-wide tracking and lossless notifications (validation)](https://github.com/HUY-HOA/BOT-COC-LIO/pull/8)

| Check | Result |
|---|---|
| Worker/API regression suite | **63/63 passed** |
| Worker JavaScript syntax check | Passed |
| Wrangler local SQLite dry-run | Passed |
| Repository history secret scan | Passed |

GitHub Actions evidence at the verified PR head:
- [Prototype tests — run 46544233828](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46544233828)
- [Secret scan — run 46544234373](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46544234373)

### Scope covered by the integrated mocked tests

- Multipart outbox ordering, same-part retry/nonce, restart continuation, owner/DM locale separation and legacy v298 target conversion.
- Atomic history/outbox failure behavior and sharded event history.
- Paginated global catalog scan with persisted cursor and complete-snapshot publication.
- Configured ranking updates and `RANK_CHANGED` event generation; global API changes are persisted as de-duplicated history records and included in the owner daily digest.
- Global API history is retained for 90 days with bounded cursor cleanup.
- Recursive field discovery, stable identities, Player collection empty-vs-missing rules and Battle Log entries without timestamp.
- Daily owner report persistence/retry and normalized per-route Clash API metrics.

### Still not proven

- Real Supercell API token permissions, every endpoint/query, live schema variants, 403/404/429/5xx and timeout behavior.
- Real Discord DM and owner-channel delivery, Guild permissions, locale, multipart order, Discord rate limits and nonce de-duplication after an actual Worker restart.
- Compatibility/failure injection against the existing production Cloudflare SQLite Durable Object and actual pending v298 records.
- Representative production CPU, request volume, SQLite read/write units, storage growth and end-to-end latency.

The 63 tests include mocked Worker integration tests; they do not represent live Discord/API E2E or production SQLite tests. The candidate branch is not merged or deployed. **Production remains Worker v298. No AI integration is included.**


## Latest integrated candidate verification — 2026-12-01

**Branch:** `work/spec-completion-main-reconciled`  
**Commit:** `908f09b91061b705fc1b54511ebc30eb7f75e21a`  
**Pull request:** [#8 — Integrate API-wide tracking and lossless notifications (validation)](https://github.com/HUY-HOA/BOT-COC-LIO/pull/8)

| Check | Result |
|---|---|
| Worker/API regression suite | **64/64 passed** |
| Worker JavaScript syntax check | Passed |
| Wrangler local SQLite dry-run | Passed |
| Repository history secret scan | Passed |

GitHub Actions evidence:
- [Prototype tests — run 46547531595](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46547531595)
- [Secret scan — run 46547531614](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46547531614)

New regression coverage verifies that two distinct schema disappearance cycles each create a durable global API history event, while replaying the same cycle is deduplicated. This fixes a case where a stable removal key could suppress a later removal after the field had returned.

These checks run against mocked API/Discord and isolated in-memory storage plus a local Wrangler SQLite dry-run. They do **not** prove live Supercell API permissions, real Discord delivery, compatibility with the existing production Durable Object SQLite data, or production performance. PR #8 remains draft; production stays v298 and is unchanged.


## Latest integrated candidate verification — 2026-12-01

**Branch:** `work/spec-completion-main-reconciled`  
**Commit:** `588356a30f9f8d312e6639159a79e81027c83ac5`  
**Pull request:** [#8 — Integrate API-wide tracking and lossless notifications (validation)](https://github.com/HUY-HOA/BOT-COC-LIO/pull/8)

| Check | Result |
|---|---|
| Worker/API regression suite | **67/67 passed** |
| Worker JavaScript syntax check | Passed |
| Wrangler local SQLite dry-run | Passed |
| Repository history secret scan | Passed |

GitHub Actions evidence:
- [Prototype tests — run 46549273691](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46549273691)
- [Secret scan — run 46549273517](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46549273517)

New coverage includes:
- CWL season report waits for `group.state === "ended"` and every War Tag's ended match detail; it reports all rounds, clans/rosters, results and tracked-clan member attacks, with durable multipart delivery and duplicate protection.
- Weekly Player/Clan report groups history by Guild and entity, summarizes change counts and recent observations, and retries the same part/nonce after restart.
- Schema event history distinguishes separate field removal cycles while deduplicating a replay of the same cycle.

The checks use mocked Clash/Discord transports, in-memory Durable Object storage and a local Wrangler SQLite dry-run. They do **not** prove live Supercell API permissions, real Discord delivery, compatibility with existing production Durable Object SQLite data or production performance. PR #8 remains draft; production stays v298 and is unchanged.


## Latest integrated candidate verification — 2026-12-01

**Branch:** `work/spec-completion-main-reconciled`  
**Commit:** `1958188d9b5dca17be8da81ef4cd4a03aba8009c`  
**Pull request:** [#8 — Integrate API-wide tracking and lossless notifications (validation)](https://github.com/HUY-HOA/BOT-COC-LIO/pull/8)

| Check | Result |
|---|---|
| Worker/API regression suite | **69/69 passed** |
| Worker JavaScript syntax check | Passed |
| Wrangler local SQLite dry-run | Passed |
| Repository history secret scan | Passed |

GitHub Actions evidence:
- [Prototype tests — run 46550048303](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46550048303)
- [Secret scan — run 46550048338](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46550048338)

New coverage includes:
- CWL season report waits for `group.state === "ended"` and every War Tag's ended match detail; it reports all rounds, clans/rosters, results and tracked-clan member attacks.
- Weekly Player/Clan report groups history by Guild and entity and retries the same part/nonce after restart.
- Daily, weekly and CWL delivered report outboxes expire after 90 days through bounded cursor cleanup; pending/retrying reports and active CWL reports are protected, including the exact-batch-size pagination boundary.
- Schema event history distinguishes separate field removal cycles while deduplicating a replay of the same cycle.

The checks use mocked Clash/Discord transports, in-memory Durable Object storage and a local Wrangler SQLite dry-run. They do **not** prove live Supercell API permissions, real Discord delivery, compatibility with existing production Durable Object SQLite data or production performance. PR #8 remains draft; production stays v298 and is unchanged.


## Latest integrated candidate verification — 2026-12-01

**Branch:** `work/spec-completion-main-reconciled`  
**Commit:** `51c1ddf7d35f4993baf2085f64c0434aa82fb428`  
**Pull request:** [#8 — Integrate API-wide tracking and lossless notifications (validation)](https://github.com/HUY-HOA/BOT-COC-LIO/pull/8)

| Check | Result |
|---|---|
| Worker/API regression suite | **73/73 passed** |
| Worker JavaScript syntax check | Passed |
| Wrangler local SQLite dry-run | Passed |
| Repository history secret scan | Passed |

GitHub Actions evidence:
- [Prototype tests — run 46596519890](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46596519890)
- [Secret scan — run 46596519922](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46596519922)

Additional regression coverage:
- Ranked League Group current/previous requests are sourced from Player profile identifiers and include playerTag.
- CWL reports fail closed on invalid group/match data, use a durable FIFO queue ahead of the legacy cursor, and retry the same part/nonce after restart.
- Weekly Player/Clan reports recover the most recent completed week after a missed Monday scheduler window.
- Separate schema disappearance cycles remain distinct while replay of the same cycle is deduplicated.

These checks use mocked Clash/Discord transports and isolated in-memory storage plus a local Wrangler SQLite dry-run. They do **not** prove live Supercell API permissions, real Discord delivery, compatibility with the existing production Durable Object SQLite data, or production performance. PR #8 remains Draft; production stays v298 and is unchanged.



## Latest integrated candidate verification — 2026-12-01

**Branch:** `work/spec-completion-main-reconciled`  
**Verified code/test commit:** `90bd573000cd952dbbc021629175ab76026c401f`  
**Pull request:** [#8 — Integrate API-wide tracking and lossless notifications (validation)](https://github.com/HUY-HOA/BOT-COC-LIO/pull/8)

| Check | Result |
|---|---|
| Worker/API regression suite | **74/74 passed** |
| Worker JavaScript syntax check | Passed |
| Wrangler local SQLite dry-run | Passed |
| Repository history secret scan | Passed |

GitHub Actions evidence:
- [Prototype tests — run 46597674041](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46597674041)
- [Secret scan — run 46597674033](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46597674033)

Latest regression coverage includes:
- Ranked League current/previous fetching from Player profile identifiers, with per-route failure backoff and no false success timestamp on failed fetch.
- CWL season report rejects missing/invalid rosters and any round where not every group Clan appears exactly once.
- CWL durable FIFO queue, stale legacy cursor compatibility and same-part/same-nonce retry after restart.
- Weekly report catch-up after missed scheduler windows, schema disappearance cycle identity and 90-day outbox retention.

Checks use mocked Clash/Discord transports and isolated in-memory storage plus a local Wrangler SQLite dry-run. They do **not** prove live Supercell API permissions, real Discord delivery, compatibility with existing production Durable Object SQLite data or production performance. PR #8 remains Draft; production remains Worker v298 and is unchanged.

