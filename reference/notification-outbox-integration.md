# Notification chunking integration plan — BOT-COC-LIO v298

**Branch:** feature/notification-chunking-safe  
**Status:** Standalone helper and state-transition tests only. Not wired into production Worker v298.

> **Current status (2026-12-02):** This file is a historical design/audit document based on the v298 baseline, not the current production implementation. The integrated no-loss/outbox Worker and bilingual notification contract are deployed in production Worker v315 (PR #29, merge commit `06398a2e3d1c112784dcc311fd1d2b322d58359a`). The standalone helpers under `reference/` remain reference/test modules; they are not imported as production modules. Current live deployment and remaining validation gaps are recorded in `README.md`, `CHANGELOG.md`, `API_CATALOG.md` and `BOT_SPEC.md`.


## Current notification language contract — 2026-12-02

This rule supersedes the historical single-locale rendering notes below for current Worker behavior.

- Every outbound notification uses one bilingual VI + EN message body for both DM and owner-channel targets.
- Subscriber and owner locale fields must not hide either language. Language preference only localizes interactive command responses.
- No notification-language buttons are displayed in the owner dashboard.
- API schema/recursive JSON observations are retained in a separate audit history and summarized with humanized bilingual labels; they are not mixed into ordinary Player/Clan gameplay alerts.
- Existing persisted outbox parts remain immutable. The new formatter applies to newly generated events; already queued messages are not silently rewritten.

## Why this patch exists

Live v298 contains several independent content limits. Removing only the Player 35-line limit would still lose data because the diff builder, event storage, delivery target creation and V2 message renderer also impose limits.

Verified live-code facts from the Cloudflare v298 bundle:

- `addChange(changes, change)` appends only while `changes.length < 80`.
- Player notification rendering uses `changes.slice(0, 35)`, then adds a “more changes” count instead of sending the missing rows.
- Player and Clan notification renderers cap rendered text around 1,800 characters.
- `queueChangeNotification` stores `content.slice(0, 1800)` and `changes.slice(0, 80)` in the event/history/outbox.
- `buildTrackingDeliveryTargets` creates one DM target and one owner-channel target, clipping each content string to about 1,950 characters.
- The outbox dispatcher sends one message per target and marks that target delivered after one successful POST.
- `buildTrackingChangeComponents` slices raw input to 1,950 characters and slices category body text to 3,000 characters.

Therefore, the correct repair spans the complete event-to-delivery path.

## Modules in this branch

- `reference/schema-diff.mjs`: recursively discovers endpoint field paths/types, merges an endpoint-specific field registry, emits field discovery/type/removal events (removals require a complete response), compares object snapshots, and matches arrays by configured stable identities. If no stable identity is configured, it compares an array as a whole instead of producing positional add/remove guesses. It preserves missing versus explicit null and refuses partial event output on budget overflow.

- `reference/notification-chunking.mjs`: splits an already localized/rendered message at complete line boundaries; repeats its heading with part numbering; throws rather than truncate an oversized line or excessive part count.
- `reference/notification-outbox-parts.mjs`: pure state transitions for a persisted `parts[]` array and `partIndex`. It supports deterministic per-part identity, restart continuation, retrying the same part and refusing stale acknowledgements.
- `tests/notification-chunking.test.mjs`: chunk boundaries, preservation, CRLF, oversize line and maximum part handling.
- `tests/notification-outbox-parts.test.mjs`: checkpoint/restart, retry identity, one-step cursor advance, stale acknowledgement rejection and content immutability.

Run the current standalone tests without a package install:

```sh
node --test tests/*.test.mjs
```

## Required production integration points

### 1. Diff generation

Do not remove all bounds and allow an unbounded array. Replace the hard 80-item cap with a deliberate bounded change-record pipeline. When a single scan produces more changes than the per-event budget, persist additional event batches with stable sequence IDs and keep the source snapshot pending until every batch is committed. Never silently drop overflow.

Player and Clan collection additions/removals must be emitted per stable item key, not collapsed into one generic “collection unlocked” change.

### 2. History and queue persistence

- Do not slice the event content to 1,800 characters.
- Do not slice the change array to 80 records.
- Persist a stable event revision and complete localized source data.
- Enforce a serialized-size guard before writing to Durable Object storage. If an event exceeds the per-value budget, split it into storage-safe event batches rather than writing an oversized KV value.
- Keep event history and outbox creation inside the current storage-lock/atomicity model. Do not make a separate history write that can succeed while outbox persistence fails.

### 3. Per-recipient rendering

Render and filter independently for each recipient:
- Apply that subscriber's current category preferences.
- Render in the subscriber's configured language only.
- Render the owner channel independently using the owner's selected locale, not an arbitrary first subscriber's locale.
- Freeze the rendered content/parts on the target when the first part is prepared. A later preference edit must not mutate the remainder of an already partially delivered message; create a new event revision for changed content.

### 4. Durable target part state

Each DM/owner-channel delivery target stores:
- `parts[]` — exact localized message parts, each under the safe Discord component budget.
- `partIndex` — zero-based index of the next part to send.
- `partCount`, `state`, `attempts`, `nextAttemptAt`, `leaseUntil`, `lastError`.
- A stable event/target/part nonce identity, hashed with the existing Web Crypto helper.

Before each POST:
1. Persist target as `sending` with a lease and current part cursor.
2. Send only `parts[partIndex]`.
3. Use a deterministic per-part nonce with Discord `enforce_nonce`.
4. On success, increment exactly one part cursor and persist it. Mark the target `delivered` only when the cursor reaches `parts.length`.
5. On retryable failure, retain the current cursor and nonce identity. Apply bounded backoff.
6. On permanent recipient/channel errors, mark only that target failed; do not cancel other recipients' parts.

On a restart, the same current part and nonce identity must be replayed. The external platform's nonce enforcement reduces duplicate posts for a retried part, but the integration must still record ambiguous outcomes rather than claiming mathematical exactly-once delivery.

### 5. Owner channel and subscriber independence

The owner channel remains a separate target that receives the complete event regardless of DM filters. A subscriber target is generated only from that user's enabled categories. Splitting must occur after filtering/localization, so one language or category selection cannot affect another.

### 6. Message structure

Keep the existing Components V2 layout and icon placement. Every part contains a clear heading and `(n/N)` marker. Keep text complete if an icon cannot be loaded. If an image cannot be guaranteed below the text in one message, send the image separately after the text part.

## Migration and backward compatibility

- Existing pending v298 outbox records do not contain `parts[]`; they must be treated as legacy single-message targets and migrated lazily without changing their content or current state.
- Existing history keys, subscriber records, owner-channel routing, DM category preferences, selected Guild rules, Alarm and Cron must remain unchanged.
- Keep the existing Durable Object SQLite namespace and class. Do not reset the object, create a replacement namespace or change migration tags for this change.
- Do not re-render a legacy pending target if it has already been partially delivered under the old state machine.

## Release gates

1. Unit tests for chunk helper and part-state transitions pass.
2. Tests for event batching demonstrate no change overflow or silent truncation.
3. Tests for current v298 legacy outbox compatibility pass.
4. Storage-size and per-run CPU tests pass using the production SQLite Durable Object class.
5. Restart/failure-injection tests cover crash before POST, after POST/before acknowledgement, 429, 5xx, 403 and invalid DM recipient.
6. End-to-end Discord tests confirm VI/EN isolation, DM category filters, one independent owner-channel report, numbered parts in order and icon/text separation on phone and desktop.
7. Only then prepare a new Worker version. Keep v298 deployed as rollback until the new deployment is fully verified.

**Historical note:** The reference helper modules remain standalone; the integrated implementation now lives in the production `worker/index.js` bundle. The feature-branch-only and production-v298 statements in the remainder of this document describe the historical recovery stage, not the current v315 deployment. Production Discord E2E and long-running resource checks remain open.


## Addendum — legacy migration helper and validation (2026-12-01)

The standalone outbox helper now includes `migrateLegacyNotificationTarget(target, legacyContent)`. It preserves an eligible legacy target's rendered text as exactly one part and retains its existing delivery state, retry count and scheduling fields. It refuses a non-zero cursor without persisted parts, and repeated migration is idempotent only when the persisted source body is unchanged. The caller—not this helper—must select only undelivered legacy targets using the actual v298 state vocabulary. The helper cannot restore text that v298 clipped before persistence.

The part-state helper also validates non-empty persisted parts, `partCount`, cursor bounds, recipient identity and delivery timestamps before returning or advancing a part.


## Recovered v298 Worker integration prototype (2026-12-01)

Historical record (2026-12-01): the feature branch contained a patched worker/index.js bundle reconstructed from the live v298 multipart script. This branch-only status was superseded by later merged releases, including production v315.

Changes:
- Player notifications no longer stop display at the first 35 calculated changes. Player and Clan renderers return the complete rendered text.
- Player/Clan diff collection no longer silently stops at 80 rows. The bounded event ceiling fails explicitly rather than sending a partial change list.
- Subscriber targets and queued history/outbox payloads keep complete rendered content instead of clipping at 1,800–1,950 characters. Queue format is v3 and rejects oversized serialized values before writing.
- The outbox persists numbered line-bounded parts, sends one part per target at a time, advances the cursor only after a successful Discord POST, retries the same part with a deterministic per-part nonce, and resumes from persisted state after restart.
- Pending v2 targets are migrated using their existing rendered content as one exact part. Migration does not re-render or restore text already clipped by v298 before persistence.
- DM content is frozen after part persistence. Owner-channel delivery is not globally cancelled merely because no DM subscribers remain.

GitHub Actions now syntax-checks worker/index.js and runs the 31 standalone Node tests. The recovered artifact is still a bundle, not the original modular source/build project. CI, Durable Object fixtures, restart/failure injection and Discord E2E tests remain required before the PR can be made ready. Production v298 remained unchanged at the time this historical prototype note was written.
