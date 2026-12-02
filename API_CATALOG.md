# BOT-COC-LIO — API catalogue and monitoring matrix

**Audit date:** 2026-12-01  
**Target:** Supercell Clash of Clans API v1 (https://api.clashofclans.com/v1)  
**Purpose:** Complete endpoint inventory and data-coverage contract for the planned API-wide monitor.  
**Implementation status:** API-wide collectors, recursive schema/history tracking, pagination, durable outbox and the v315 bilingual notification contract are deployed in production Worker **v315** (2026-12-02). PR #29 is merged; it separates technical API schema audit events from Player/Clan gameplay alerts, adds humanized VI/EN labels, and keeps the existing Durable Object SQLite namespace and bindings. Live Supercell route/permission coverage, direct Discord E2E and sustained load measurements remain open. See Section 14.

## 1. Evidence and source hierarchy

1. **Primary source:** [Supercell Clash of Clans Developer Portal](https://developer.clashofclans.com/#/documentation) and [Getting Started](https://developer.clashofclans.com/#/getting-started). The portal controls current supported routes, authentication, schemas, access and usage policy.
2. **Route cross-check:** [Structured route catalogue](https://github.com/MasiaAntoine/clash-of-clan-api-doc-official), a community-maintained rendering of the API documentation, not a replacement for the Supercell portal.
3. **Schema cross-checks:** [clashofclans.js API interfaces](https://clashofclans.js.org/docs/api/interfaces/APIPlayer) and [war interfaces](https://clashofclans.js.org/docs/api/interfaces/APIClanWar), used as secondary model references only.

Where the developer portal and a secondary reference disagree, the live Supercell portal and an actual successful response from the configured API token take precedence. A community-only endpoint or property must never be represented as an official API capability.

## 2. Complete documented v1 route inventory

The route catalogue below contains 35 documented operations in the structured route reference. The Supercell developer portal is authoritative; this count and route names should be rechecked against the portal and live responses when the API changes. Except for Player token verification, the operations are GET requests. Path tags must be URL-encoded; for example, #TAG becomes %23TAG. List endpoints must preserve and process API paging cursors; do not assume the first page is the whole collection.

### 2.1 Player (4)

| # | Method | Route | Monitoring use |
|---:|---|---|---|
| 1 | GET | /players/{playerTag} | Primary Player snapshot for each subscribed tag |
| 2 | GET | /players/{playerTag}/battlelog | Incremental ingestion of currently available recent battles |
| 3 | POST | /players/{playerTag}/verifytoken | User-initiated ownership verification only; never poll |
| 4 | GET | /players/{playerTag}/leaguehistory | League history when the live portal/token supports it |

### 2.2 Clan, War Log and Capital Raid (7)

| # | Method | Route | Monitoring use |
|---:|---|---|---|
| 5 | GET | /clans | Search only; may monitor a saved query, not the entire game |
| 6 | GET | /clans/{clanTag} | Clan profile snapshot |
| 7 | GET | /clans/{clanTag}/members | Roster snapshot; page through the response |
| 8 | GET | /clans/{clanTag}/currentwar | Current ordinary war state and both teams |
| 9 | GET | /clans/{clanTag}/warlog | Available war history; page/backfill where still available |
| 10 | GET | /clans/{clanTag}/currentwar/leaguegroup | Current CWL group and rounds/War Tags |
| 11 | GET | /clans/{clanTag}/capitalraidseasons | Available Capital Raid seasons; page/backfill |

### 2.3 CWL war detail (1)

| # | Method | Route | Monitoring use |
|---:|---|---|---|
| 12 | GET | /clanwarleagues/wars/{warTag} | Fetch each distinct War Tag discovered in a CWL group |

### 2.4 League families (13)

| # | Method | Route | Monitoring use |
|---:|---|---|---|
| 13 | GET | /leagues | League catalogue |
| 14 | GET | /leagues/{leagueId} | League detail |
| 15 | GET | /leagues/{leagueId}/seasons | Available seasons |
| 16 | GET | /leagues/{leagueId}/seasons/{seasonId} | Season leaderboard/results where supported |
| 17 | GET | /leaguetiers | League tier catalogue |
| 18 | GET | /leaguetiers/{leagueTierId} | League tier detail |
| 19 | GET | /warleagues | War League catalogue |
| 20 | GET | /warleagues/{leagueId} | War League detail |
| 21 | GET | /builderbaseleagues | Builder Base League catalogue |
| 22 | GET | /builderbaseleagues/{leagueId} | Builder Base League detail |
| 23 | GET | /capitalleagues | Capital League catalogue |
| 24 | GET | /capitalleagues/{leagueId} | Capital League detail |
| 25 | GET | /leaguegroup/{leagueGroupTag}/{leagueSeasonId}?playerTag={playerTag} | Ranked Battle League group detail; requires playerTag query and must be separately verified in the current portal |

### 2.5 Locations and rankings (7)

| # | Method | Route | Monitoring use |
|---:|---|---|---|
| 26 | GET | /locations | Location catalogue |
| 27 | GET | /locations/{locationId} | Location detail |
| 28 | GET | /locations/{locationId}/rankings/players | Player trophy ranking for configured location/pages |
| 29 | GET | /locations/{locationId}/rankings/clans | Clan ranking for configured location/pages |
| 30 | GET | /locations/{locationId}/rankings/players-builder-base | Builder Base player ranking |
| 31 | GET | /locations/{locationId}/rankings/clans-builder-base | Builder Base clan ranking |
| 32 | GET | /locations/{locationId}/rankings/capitals | Capital ranking |

### 2.6 Global catalogues (3)

| # | Method | Route | Monitoring use |
|---:|---|---|---|
| 33 | GET | /goldpass/seasons/current | Current Gold Pass season |
| 34 | GET | /labels/players | Player label catalogue |
| 35 | GET | /labels/clans | Clan label catalogue |

**Count check:** Player 4 + Clan 7 + CWL war 1 + League 13 + Location/ranking 7 + Global 3 = **35 documented operations**.

**Important route distinction:** `GET /leaguegroup/{leagueGroupTag}/{leagueSeasonId}` requires a non-empty `playerTag` query parameter and belongs to Ranked Battle League group lookup. It is not the Clan War League endpoint. CWL group data is obtained from `GET /clans/{clanTag}/currentwar/leaguegroup`. Never treat these routes as interchangeable. **Implementation status:** the branch candidate now polls current and previous Ranked League Groups when the Player profile supplies `currentLeagueGroupTag`, `currentLeagueSeasonId`, `previousLeagueGroupTag`, and `previousLeagueSeasonId`; every request includes the tracked `playerTag`. The collector never invents or infers identifiers. Successful fetches update `lastSuccessAt`; 5xx/network failures use exponential retry backoff, 400/401/403/404 are retried after 24 hours, and 429 uses the shared API cooldown. Live-token permission and live response validation remain an E2E release gate.

## 3. Data-field coverage matrix

The system must not use a hard-coded allowlist as the sole definition of “all fields”. For every successful response, recursively enumerate and retain every returned JSON key/value, including keys not listed below. The table gives minimum named coverage expected by the current design; runtime discovery covers additions and fields not yet catalogued.

| Entity / response | Minimum named paths to compare |
|---|---|
| Player | tag, name, expLevel, trophies, bestTrophies, townHallLevel, townHallWeaponLevel, builderHallLevel, builderBaseTrophies, bestBuilderBaseTrophies, versusBattleWins, attackWins, defenseWins, warStars, donations, donationsReceived, role, warPreference, clan.*, league.*, leagueTier.*, builderBaseLeague.*, legendStatistics.*, achievements[], troops[], heroes[], heroEquipment[], spells[], labels[], playerHouse.* |
| Player item collections | Every property of every item, including name, level, maxLevel, village, and any active/special flags returned by the API |
| Achievement collection | Every property, including name, village, stars, value, target, info, completionInfo |
| Player House | All elements[] values and properties such as element ID/type when returned |
| Clan | tag, name, type, description, location.*, badgeUrls.*, clanLevel, clanPoints, clanBuilderBasePoints, clanCapitalPoints, requiredTrophies, requiredBuilderBaseTrophies, requiredTownhallLevel, warFrequency, warWinStreak, warWins, warTies, warLosses, isFamilyFriendly, isWarLogPublic, chatLanguage.*, warLeague.*, capitalLeague.*, labels[], members[], memberList[], clanCapital.* |
| Clan member | All fields returned in the member response; key each member by normalized tag, not display name |
| Player Battle Log | Documented core fields: battleType, attack, armyShareCode, opponentPlayerTag, stars, destructionPercentage, lootedResources[], extraLootedResources[], availableLoot[]. Optional only when actually present in the live response: battleTimestamp, opponentName, opponentTownHallLevel, duration/battleTime. A missing timestamp must not cause the battle record to be discarded. |
| War / CWL War | state, teamSize, attacksPerMember, battleModifier, startTime, preparationStartTime, endTime, clan.*, opponent.* |
| War side | tag, name, badgeUrls.*, clanLevel, attacks, stars, destructionPercentage, expEarned, members[] |
| War member | tag, name, mapPosition, townhallLevel, opponentAttacks, bestOpponentAttack.*, attacks[] |
| War attack | order, attackerTag, defenderTag, stars, destructionPercentage, duration |
| CWL group | state, season, clans[], rounds[].warTags[]; retain all additional properties |
| Capital Raid season | state, startTime, endTime, capitalTotalLoot, raidsCompleted, totalAttacks, enemyDistrictsDestroyed, offensiveReward, defensiveReward, members[], attackLog[], defenseLog[] |
| Capital Raid member | tag, name, attacks, attackLimit, bonusAttackLimit, capitalResourcesLooted |
| Capital Raid logs | Every returned defender/attacker clan, district, attack, stars, destruction percentage, attack count, district hall level, and resource total field |
| League families | Every returned ID, name, icon URL, tier, and additional nested property |
| League season / league group | Season ID, group state, members/entries, tag, name, rank, previous rank, trophies/points, clan and other nested fields actually returned |
| Location | ID, name, localized name, country code, country flag/type and all other returned properties |
| Ranking entry | Every returned player/clan/capital property, especially tag, name, rank, previous rank, trophies/points, location and nested league/clan fields |
| Gold Pass season | Every returned property, including season identifier/name and start/end timestamps |
| Player/Clan Labels | Every returned ID, name, icon URL and any future property |

A dot-star path means **all nested keys**, not only the examples shown. The field list above is the documented schema baseline; any field not in that schema is an optional runtime-discovered field and must be retained only when actually present in a successful API response. For reference, see the published [Player model](https://github.com/MasiaAntoine/clash-of-clan-api-doc-official/blob/en/MODELES/players/player.md), [BattleLogEntry model](https://github.com/MasiaAntoine/clash-of-clan-api-doc-official/blob/en/MODELES/players/battle-log-entry.md), [Clan model](https://github.com/MasiaAntoine/clash-of-clan-api-doc-official/blob/en/MODELES/clans/clan.md), [ClanWar model](https://github.com/MasiaAntoine/clash-of-clan-api-doc-official/blob/en/MODELES/wars/clan-war.md), and [Capital Raid model](https://github.com/MasiaAntoine/clash-of-clan-api-doc-official/blob/en/MODELES/capital/clan-capital-raid-season.md). The model repository is a structured secondary copy; the live Supercell Developer Portal remains authoritative.

## 4. Dynamic schema discovery — mandatory behavior

For every successful, valid API response:

1. Walk the entire JSON tree and record each field path, JSON type, parent object type, endpoint, first-seen time and last-seen time.
2. Persist the full normalized response as a versioned snapshot, subject to a configured retention and storage budget. If raw payload retention is too costly, retain canonical JSON plus complete field values in structured rows.
3. Compare old and new snapshots before replacing the old snapshot.
4. Detect new fields, removed fields, type changes, nullability changes, scalar changes and array membership changes.
5. Retain unknown fields automatically; do not wait for a code release to store a newly returned property.
6. Add newly discovered fields to a review queue for Vietnamese/English labels and event formatting.
7. Record endpoint, observation timestamp and a local schema fingerprint.

### Stable identity for arrays

| Array | Primary identity |
|---|---|
| Clan roster / War roster / CWL roster / Raid members | Normalized player tag |
| Clan and opponent sides | Normalized clan tag |
| Troops, heroes, spells, equipment | village + name, with any additional returned discriminator |
| Achievements | village + name |
| Player House elements | elementType + elementId |
| War Tags | Normalized War Tag |
| Attacks | order + attackerTag + defenderTag; keep a canonical-content hash as collision guard |
| Capital Raid seasons | startTime + endTime, plus returned season key if available |
| Districts | districtId; stable ID/name pair only as a fallback |
| Locations, leagues, tiers, labels | Returned id |
| Rankings | locationId + rankingType + tag; rank is mutable and never part of identity |

For arrays without a documented stable key, use a canonical JSON hash and mark identity provisional. Do not use array index as the only identity where reordering is possible.

## 5. Change semantics and false-positive protection

Event types: ADDED, REMOVED, UPDATED, INCREASED, DECREASED, STATUS_CHANGED, JOINED, LEFT, TRANSFERRED, REJOINED, NEW_SEASON, NEW_ROUND, NEW_WAR, NEW_ATTACK, RANK_CHANGED, FIELD_DISCOVERED, FIELD_REMOVED, FIELD_TYPE_CHANGED.

Rules:

- 0, false, empty string, null and missing are distinct values.
- Missing field is not equivalent to explicit null.
- A failed, denied, throttled, timed-out, malformed or partial response cannot generate removal events.
- A paginated collection is complete only after all pages in the current scan have been fetched successfully. Until then it is a partial snapshot and cannot generate collection-wide deletion events.
- For rolling/limited windows (Battle Log, rankings, recent activity), disappearance from a later response does not prove deletion from the game. Preserve previously ingested records.
- A first snapshot establishes baseline; it does not create a flood of “joined/added” events unless explicitly requested.
- Clan join/leave/transfer is inferred only from two valid observations of Player clan state or complete Clan rosters. Roster disappearance alone means “not present in this roster”; it does not prove destination Clan.
- To report transfer, confirm the new Clan by fetching the Player profile. If lookup fails, report “left/absent; destination unknown”, not a guessed destination.
- A field update and a semantic event may describe the same underlying change. Link them to one event group and avoid duplicate notifications.

## 6. Monitoring scope and limits — what “all API data” means

The API is read-only and does not expose every game fact. Monitoring must be expressed as a declared coverage set:

- **Player:** only explicitly subscribed Player Tags.
- **Clan:** only explicitly subscribed Clan Tags and rosters returned for them.
- **War/CWL:** current and historical objects reachable from subscribed Clans and War Tags already discovered.
- **Capital Raid:** seasons and logs reachable from subscribed Clans and currently available through paging.
- **Global catalogues:** leagues, tiers, labels, locations and current Gold Pass can be polled globally at low frequency.
- **Rankings:** only configured location IDs, ranking types and page/window sizes. Do not claim global completeness outside that coverage.
- **Clan search:** only an explicit saved query and returned pages; search is not an all-Clan directory.
- **Verification:** user-triggered only, never background monitored.

The API cannot be treated as an exhaustive database of all players or clans. It cannot restore observations from before monitoring began. Battle Log, war logs, league season results and raid history are subject to what the endpoint still returns. Do not infer hidden or private game state.

## 7. Scheduling and rate-limit control

- Preserve existing v298 15-second Alarm as a scheduler tick, not as a promise that every entity is refreshed every 15 seconds.
- Preserve existing limits: at most 12 Player records and 6 Clan records in the current tracking batch until measurements justify a change.
- Add new collectors through a persisted priority queue with round-robin fairness. A new collector must not starve existing Player/Clan DM notifications.
- Suggested priority: current War/CWL and roster deltas; Player/Clan profile snapshots; battle/raid/war-log ingestion; global catalogues; configured rankings.
- Global catalogues and rankings should use longer intervals than live war state. Exact intervals and page counts are configuration values to tune against measured request volume, not hard-coded assumptions here.
- Respect 429 responses and any server-provided retry delay. Use bounded exponential backoff with jitter, per-endpoint cooldown, and maximum attempts. Do not retry 400/403/404 as transient failures without a state-specific rule.
- Record requests by endpoint, status, latency, retry count and last-success timestamp. Never expose API tokens in logs.
- Do not publish a fixed request-per-second guarantee unless confirmed in the current Supercell portal and validated against the token.

## 8. Event storage and delivery contract

Each event must persist at least: eventId, dedupeKey, eventType, entityType, entityKey, fieldPath, oldValue, newValue, delta, sourceEndpoint, detectedAt, snapshotVersion, verificationStatus, notificationState.

- Event insertion and outbox insertion must be atomic within the same durable transaction/storage boundary.
- Dedupe key is stable for the semantic event and source snapshot pair.
- The dispatcher marks delivery state only after platform response is known. A worker restart between send and acknowledgement must not cause silent loss; use idempotent event IDs and an explicit “delivery outcome unknown” recovery state when the channel API cannot provide exactly-once delivery.
- Keep owner-channel reporting independent from per-subscriber DM preferences.
- Each DM uses the recipient's explicit vi or en setting. Owner channel uses owner's explicit setting. No language mixing within a report or its split parts.
- Do not translate Player Tags, Clan Tags, IDs or proper game names without an official localized equivalent.
- Split long reports into sequential parts (1/N, 2/N); never truncate or split inside a field/event.
- Send text first. Attach images below text; if that layout cannot be guaranteed, send the image in a subsequent message. Text must remain complete if image delivery fails.

## 9. API errors and data integrity

| Result | Required behavior |
|---|---|
| 400 | Record invalid request; do not retry unchanged request |
| 401 | Mark credential/authentication issue; alert owner without exposing token |
| 403 | Mark access denied/private/unavailable as applicable; preserve snapshots |
| 404 | Distinguish missing entity/unsupported route from transient failure; preserve history |
| 429 | Back off, honor server delay when present, retain queue |
| 500/502/503/504 | Bounded retry with backoff; do not emit delete events |
| Timeout/network error | Keep previous snapshot and pending task |
| Invalid JSON/unexpected shape | Quarantine response, record schema/parse error, keep last valid snapshot |

## 10. Additional API-wide acceptance tests

The existing 36 tests in the main specification remain required. Add:

1. Every one of the 35 routes is registered with correct method and path template.
2. verifytoken is never called by periodic scheduler.
3. Saved Clan search query is not presented as full-world Clan coverage.
4. All configured Player Tags are polled fairly beyond one batch.
5. All configured Clan Tags are polled fairly beyond one batch.
6. Clan roster is not marked complete until all pages are fetched.
7. A failed second page does not create member-removal events.
8. A new unknown nested field is persisted and produces one field-discovery event.
9. A field changing integer-to-string creates a type-change event without corrupting prior snapshots.
10. Missing, null, empty string, zero and false remain distinct.
11. Reordered but unchanged collection creates no false add/remove event.
12. Equal display names with different Player Tags remain distinct.
13. Attacks with equal stars/destruction but different attacker/defender/order remain distinct.
14. Player leaving Clan A and joining Clan B produces one transfer event after profile confirmation.
15. Failed Player lookup after roster disappearance reports unknown destination, not a transfer.
16. Current War transitions are recorded without treating API errors as state changes.
17. Each War Tag from each CWL round is fetched once, deduplicated by War Tag.
18. All reachable CWL rounds are retained; unavailable old War Tags are marked unavailable, not deleted.
19. WarLog and Capital Raid history are paginated/backfilled without overwriting older event history.
20. Battle Log entries are persisted before they roll off the API's recent window.
21. Ranking scans compare only the same location/type/window and do not claim removed Players disappeared from the game.
22. Global catalogue changes are detected for each league family, location and label catalogue.
23. Gold Pass season rollover is detected once.
24. 429 preserves work and backs off; 5xx retries without generating delete events.
25. Restart during outbox dispatch does not silently lose or duplicate an event.
26. More than 35 changes are delivered sequentially with no omitted event.
27. Every part of one report stays in one language.
28. Images render below text or in a follow-up attachment message; text remains readable without the image.
29. Existing v298 DM, owner-channel delivery, subscriber filters and Guild authorization continue to work.
30. Existing Durable Object namespace, SQLite data, bindings, secrets, Alarm and Cron remain intact.

## 11. Implementation gates

### Gate A — schema and read-only audit
- Inventory endpoints actually called by v298.
- Confirm route support and response shape using the configured token without writing or exposing the token.
- Add a collector registry and field-discovery mechanism.
- Add fixtures for full, partial, failed and paginated responses.

### Gate B — storage and comparison
- Design backward-compatible snapshot, field registry, event and outbox additions.
- Prove migration is additive and leaves all existing v298 rows intact.
- Test collection keys, null/missing semantics, page completeness and event dedupe.

### Gate C — limited collectors
- Add global catalogues, current War/CWL and Capital Raid through priority queues.
- Add configurable location/ranking windows.
- Measure request volume, DO row reads/writes, CPU, storage and notification latency.

### Gate D — notification and reports
- Add complete event translation in Vietnamese and English.
- Remove fixed 35-line truncation and implement safe message splitting.
- Validate text/image separation and outbox recovery.

### Gate E — release
- Run unit, integration, Discord end-to-end and failure-injection tests.
- Compare snapshots and production telemetry before/after.
- Preserve v298 and a verified rollback route.
- Deploy only after every gate passes and production compatibility is proven. GitHub commit alone is not deployment.

## 12. Explicit non-goals and unavailable game data

The official API does not provide a supported way to read:
- Per-building or per-trap levels and coordinates for a village.
- Base layouts or hidden building locations.
- Exact remaining upgrade time or current resource balances.
- Online/offline state or login history.
- Clan chat, global chat, private in-game messages.
- Full lifetime Battle Log outside records retained by API.
- Clan membership history before the bot's first valid observation.
- Complete worldwide Player/Clan census.
- Data exposed only by unofficial/private endpoints, client packet inspection or game-file scraping.

## 13. Notification language and presentation contract

- Every outbound alert and report displays Vietnamese and English together in the same Discord message.
- This applies to Player/Clan changes, member join/leave events, API schema/ranking events, daily/weekly reports and CWL season reports.
- Notification channels do not have a language selector. Interactive slash-command responses may still follow the Discord user's interface language.
- Player/Clan gameplay notifications must contain semantic game-state changes only. Recursive API schema observations are archived separately and summarized as technical API changes; raw JSON paths are not shown as user-facing labels.
- Preserve the full technical event in history. Humanize its field/event labels in VI/EN in the owner report, without losing the before/after values.
- Correct English singular/plural grammar, especially rank movement (1 place; 2 places).

## 14. Release status

**Current production deployment (2026-12-02):**
- PRs #8, #10, #12–#22, #26, #28 and [#29](https://github.com/HUY-HOA/BOT-COC-LIO/pull/29) are merged into `main`.
- Worker `bot-coc-lio` is running **v315** (version ID `3517f4fb-81ea-4d51-a183-908fe9e8b9da`) with deployment `d6137995-df9f-40c5-a91c-1c686201bc2c`; Cloudflare confirms 100% traffic.
- Current bundle `worker/index.js` comes from `main`, blob SHA `20eb54f4f71e29f0af139be5494d46682b604539`; merge commit `06398a2e3d1c112784dcc311fd1d2b322d58359a`.
- Existing Player/Clan/War/CWL/Global collectors, recursive JSON snapshots/schema discovery, event history, catalogue/ranking jobs, War Tag queues, War Log/Capital Raid pagination, reports and multipart outbox remain deployed.
- PR #29 enforces VI + EN in the same outbound notification, removes the notification-language picker, separates technical API schema audit history from gameplay alerts, humanizes API event labels, and fixes rank grammar.
- Cloudflare confirms 16 bindings (7 secret-text, 8 plain-text, 1 Durable Object namespace), same `DiscordGateway` SQLite namespace `0dfe7b03a3824d6eb0bcee830927b57d`, migration `v1`, compatibility date `2026-11-24`, usage model `standard`, observability and Cron `*/5 * * * *`.
- PR #29 CI passed Worker syntax, regression/integration, SQLite Durable Object, Wrangler dry-run and secret scanning. Direct HTTP smoke test and live Discord E2E were not confirmed in this session because the check environment could not resolve workers.dev DNS.
- PR #15 adds owner-only `GET /health/coc/coverage?days=7`. It summarizes stored API route metrics for up to 30 days without making additional Supercell requests or changing the stored tracking data. Authenticate with `X-Bot-Control: <BOT_CONTROL_SECRET>`; never put the secret in the URL.
- Coverage distinguishes `observed`, `not_observed` and `manual_only`; lack of observations does not prove a route unsupported or denied. The five ranking operations share one normalized metric template; verify-token remains manual-only.
- CI PR #15: regression, SQLite integration, Worker syntax and Wrangler dry-run passed (run [46641274331](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46641274331)); secret scan passed (run [46641274334](https://github.com/HUY-HOA/BOT-COC-LIO/actions/runs/46641274334)).
- Cloudflare confirms 16 bindings retained (7 secret-text, 8 plain-text, 1 Durable Object namespace); `DiscordGateway`, existing SQLite namespace/data, compatibility date/flags, observability and Cron `*/1 * * * *` remain unchanged.
- Deployment confirms code activation, not completion of all live API/Discord/performance gates.

**Coverage/reliability gaps still open:**
- Live Supercell route/permission/query/paging/response-shape/error verification for routes supported by the configured token.
- Discord E2E for DM, owner channel, locale isolation, multipart order, retry/nonce after restart, 403, 429 and 5xx.
- Compatibility/failure injection against production Durable Object SQLite data, without reset or replacement namespace.
- Sustained representative measurements for API volume, 429, CPU, SQLite reads/writes, storage growth, queue lag and notification latency.
- Backfill is limited to data still returned by the API. Historical data no longer exposed by an endpoint cannot be recovered.
- Never mark a route/field as live-covered from mock fixtures, route-template tests or a metrics window with no observations alone.

