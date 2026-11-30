# BOT-COC-LIO — Production field coverage gap matrix (v298)

**Audit date:** 2026-12-01  
**Production baseline:** Worker `bot-coc-lio`, version `66ea1ab6-a473-4b06-868d-e796c1670e19`, deployment `571e164a-f23a-4d40-aefb-aae8a5c63f58`, 100% traffic.  
**Method:** Static inspection of the live Worker bundle retrieved from Cloudflare. This document describes code paths and configured request limits; it does not claim to have verified the actual response from a live Clash API token.

## 1. Summary

The live Worker already has useful Player/Clan tracking, a current War snapshot, selected CWL and Capital Raid data, and an event history/outbox. However, it is a **fixed-field snapshot system**, not a complete API response monitor. It normalizes selected fields into fixed objects and drops many nested fields. It also limits historical data and event counts.

The most significant confirmed gaps are:

1. Player/Clan diff generation and notification storage impose 80-change caps; Player rendering additionally sends at most 35 changes.
2. Player Battle Log background normalization retains only a limited subset, does not retain documented `availableLoot`, and requires a timestamp field even though timestamp is not listed in the published BattleLogEntry model. Whether live responses provide that extra timestamp must be verified with the configured token.
3. War Log polling requests 10 entries and snapshots at most 10; no historical paging/backfill is present in this polling path.
4. Capital Raid polling requests one season and snapshots only the first returned season.
5. CWL polling fetches at most eight War Tags from the latest round containing valid War Tags, not all rounds.
6. Global catalogues and rankings are exposed in user-invoked lookup/display paths; the bot's tracked Player/Clan poller does not persist them as global change streams.
7. Player, Clan, roster, War, CWL and Capital Raid snapshots omit documented nested fields.

## 2. Player profile snapshot

The live Player snapshot is built from a fixed `SCALAR_FIELDS` list and a fixed `COLLECTIONS` list. This is not recursive storage of the full Player JSON.

| Published Player field / group | Live v298 treatment | Gap |
|---|---|---|
| tag, name, expLevel, trophies, bestTrophies | Selected scalar fields | Name is used for record display; tag is key. Some fields may be compared, but not every original response property is retained. |
| townHallLevel, townHallWeaponLevel | Selected scalar fields | Present in the fixed scalar registry. |
| builderHallLevel, builderBaseTrophies, bestBuilderBaseTrophies, versusBattleWins | Selected scalar fields | Present in the fixed scalar registry. |
| attackWins, defenseWins, warStars, donations, donationsReceived, clanCapitalContributions | Selected scalar fields | Present in the fixed scalar registry. |
| role, warPreference | Selected scalar fields | Present; role can be sourced from top-level role/clan fallback. |
| clan object | Reduces to clan name, clan tag and role | Drops nested clanLevel and badgeUrls from the Player snapshot. |
| league | Reduces to localized league name | Drops league ID and icon URLs. |
| leagueTier | Not in Player scalar registry | League Tier changes/ID/icon are not represented in tracked Player snapshot. |
| builderBaseLeague | Reduces to localized name | Drops league ID. |
| legendStatistics | Selected trophy/rank/season ID scalars | Fixed selected values only; unknown/future nested keys are dropped. |
| troops, heroes, spells, heroEquipment | Fixed collection normalizer | Each item retains ID, name, village, level, maxLevel, value, target, stars, superTroopIsActive; nested `equipment` and any other returned property are dropped. Some retained fields are not present on all collection item types. |
| achievements | Fixed collection normalizer | Retains name, village, ID, level/maxLevel/value/target/stars; drops documented localized `info` and `completionInfo`. |
| labels | Fixed collection normalizer | Retains label ID/name where returned; drops iconUrls and unknown nested properties. |
| playerHouse.elements | Converts each element to ID plus type/name | Does not preserve any additional/future element properties. |
| current/previous League group and season IDs | Selected scalar fields | Present where the current parser maps them. |

**Required repair:** keep the current normalized snapshot for compatibility, but add a separate versioned canonical JSON snapshot and recursive field registry. Do not replace the current snapshot format in place before testing old records.

## 3. Player Battle Log and League History

### Battle Log

Current tracked-player polling calls:
- Player profile every Player poll batch.
- `/players/{tag}/battlelog` on a three-minute extra-poll interval.
- `/players/{tag}/leaguehistory` on a six-hour extra-poll interval.

The Battle Log normalizer:
- reads at most 30 entries;
- maps battleType, attack, opponentPlayerTag, optional opponentName/opponentTownHallLevel, stars, destructionPercentage, optional duration, lootedResources, extraLootedResources and armyShareCode;
- does **not** map the documented `availableLoot` field;
- filters normalized entries to those with a non-empty `battleTimestamp`, which it attempts to source from `battleTimestamp`, `timestamp` or `battleTime`.

The published BattleLogEntry model documents battleType, attack, armyShareCode, opponentPlayerTag, stars, destructionPercentage, lootedResources, extraLootedResources and availableLoot. It does not list a timestamp, opponent display name, opponent Town Hall level or duration. Consequently:

- `availableLoot` is a confirmed omission in the tracked Battle Log snapshot.
- timestamp, opponent display name, opponent Town Hall level and duration are optional runtime fields, not documented guarantees.
- If a live Battle Log response does not provide any timestamp alias, the current `filter(entry => entry.battleTimestamp)` drops that entry. This behavior is confirmed from code; whether it occurs for the current account/token requires a real response check.
- A rolling Battle Log window must be ingested by a stable content key. Never infer that an old entry was deleted just because it no longer appears in the latest response.

### League History

The current normalizer retains up to 30 entries with:
- leagueSeasonId, leagueTrophies, leagueTierId, placement;
- attackWins, attackLosses, attackStars;
- defenseWins, defenseLosses, defenseStars;
- maxBattles.

This is a fixed projection, not the whole response. Unknown/future fields are dropped. Do not infer full lifetime history outside what the endpoint returns.

## 4. Clan profile and roster snapshot

The live Clan `FIELD_SPECS` registry tracks these selected fields:

`clanLevel`, `members`, `clanPoints`, `builderBasePoints`, `capitalPoints`, `warWins`, `warTies`, `warLosses`, `warWinStreak`, `capitalHallLevel`, `requiredTrophies`, `requiredBuilderBaseTrophies`, `requiredTownhallLevel`, `warLeague` (name only), `capitalLeague` (name only), `warFrequency`, `clanType`, `isWarLogPublic`, `isFamilyFriendly`, `description`, `locationName`, `chatLanguage` (name only), and `clanLabels` (names only).

Documented fields not fully represented in this snapshot:

| Published Clan field | Live v298 treatment | Gap |
|---|---|---|
| Clan `tag` / `name` | Tag is record key; name is stored as record metadata | Not part of general field diff in `FIELD_SPECS`. |
| badgeUrls | Used for display/icon on current notifications | Not versioned/diffed in Clan snapshot. |
| Clan location | Name only | Drops location ID, localizedName, countryCode and isCountry. |
| chatLanguage | Name only | Drops language ID and languageCode. |
| warLeague / capitalLeague | Name only | Drops League IDs. |
| labels | Names concatenated into one string | Drops label IDs, iconUrls and per-label identity. |
| Clan Capital districts | ID/name/districtHallLevel | No recursive preservation of any additional district properties. |
| memberList | Selected fields only | Drops each member's league IDs/tier details and Player House elements. |
| future/unknown nested fields | Not retained | No schema discovery. |

Roster normalization preserves tag, name, role, townHallLevel, expLevel, trophies, builderBaseTrophies, donations, donationsReceived, clanRank, previousClanRank, leagueName and builderBaseLeagueName. It requires a valid complete-looking roster (memberList length must match declared members and be within the 50-member ceiling); this is protective against false removals, but it does not mean all member schema fields are retained.

## 5. Current War snapshot

The current War snapshot retains:
- state, War Tag, teamSize, attacksPerMember, preparation/start/end time, battleModifier, calculated result;
- each side's tag, name, stars, destructionPercentage, attacks, member count;
- each member's tag, name, mapPosition, Town Hall level and attacks;
- attack order, attackerTag, defenderTag, stars, destructionPercentage and duration.

Published ClanWar fields omitted from the stored snapshot include:
- WarClan `clanLevel`, `expEarned` and `badgeUrls`;
- ClanWarMember `opponentAttacks` and `bestOpponentAttack`;
- any additional/future properties.

The report helper can calculate a best attack from listed attacks, but that is not equivalent to retaining the server-provided `bestOpponentAttack` object.

## 6. War Log, CWL and Capital Raid polling limits

### War Log

Tracked Clan polling requests `/clans/{tag}/warlog?limit=10`. The stored War Log snapshot also uses `items.slice(0, 10)`. No pagination/backfill loop is present in this tracked polling path. It cannot be described as a complete Clan War history.

### CWL

Tracked Clan polling:
- polls current CWL group on a ten-minute extra-poll interval;
- scans from the last round backwards to find the latest round with valid War Tags;
- deduplicates that round's valid War Tags and fetches at most eight;
- each War Tag detail has its own ten-minute extra-poll key;
- the stored CWL snapshot caps clans at eight, clan member entries at 50, rounds at eight, War Tags per round at eight and fetched war entries at eight.

The user-facing CWL detail path also selects the latest round with valid tags and caps the War Tag fetch list. Thus the current system does not backfill every War Tag in every round. A CWL parser that can display all rounds is not proof that all their wars are fetched and persisted in the background.

### Capital Raid

Tracked Clan polling requests `/clans/{tag}/capitalraidseasons?limit=1` every three minutes. The snapshot reads only `response.items[0]`:
- at most 50 members;
- at most 50 attack-log entries and 50 defense-log entries;
- at most 30 districts per log entry;
- at most 30 attacks per district.

This is a limited latest-season snapshot, not season-wide archival history. The normalized log retains selected attacker/defender clan tag/name, counts, district values and attack details, but drops some published nested clan metadata (such as level and badge URLs) and any future properties.

## 7. Global catalogues and ranking

Within the original Discord bot Worker bundle, these endpoints appear in user-invoked lookup/display flows rather than in a dedicated global background collector:

| Endpoint family | Current use seen in bot Worker | Global change stream |
|---|---|---|
| `/locations?limit=320` | Resolve a user-supplied location/ranking filter | Not observed |
| `/locations/{id}/rankings/...` | User-invoked ranking display | Not observed |
| `/goldpass/seasons/current` | User-invoked Gold Pass display | Not observed |
| `/labels/players`, `/labels/clans` | User-invoked, paginated label display | Not observed |
| `/leaguetiers?limit=50` | User-invoked Player League History display | Not observed as a periodic catalogue collector |
| `/leagues/{id}/seasons...` | User-invoked League season display | Not observed |
| `/warleagues`, `/builderbaseleagues`, `/capitalleagues` | No literal collector route found in the original bot Worker bundle inspected | Not observed |

This statement is scoped to the original `bot-coc-lio` Worker bundle. The separate `bot-coc-lio-dashboard` Worker has its own code and was not included in this specific audit.

## 8. Priority order

### P0 — prevent lost notifications
- Fix the 80-change cap at diff/event generation.
- Do not truncate event history, outbox changes, rendered content or delivery targets.
- Split into event batches when one snapshot exceeds the bounded event payload budget.
- Render/filters/localize separately per DM and owner channel.
- Persist numbered message parts and a per-target part cursor; retry the same part after restart.

### P1 — preserve complete documented object fields
- Add versioned canonical raw/normalized snapshots alongside existing v298 projections.
- Add recursive path/type registry and field-discovery events.
- Add documented Player `leagueTier`, item `equipment`, achievement `info`/`completionInfo`, label icons, and full nested Clan/roster/War fields.
- Preserve `availableLoot` in Battle Log.
- Verify live Battle Log timestamp behavior with one authorized API response before choosing its deduplication key.

### P2 — close history and collector coverage
- Paginate and backfill War Log, subject to actual API cursor availability.
- Fetch every reachable War Tag from each CWL round with priority/backoff, not only the latest round.
- Paginate and retain each Capital Raid season/log; do not store only the first result.
- Add global catalogue collectors and configured location/ranking windows.
- Use persisted collector cursors and round-robin scheduling so API-wide collectors do not starve Player/Clan notifications.

### P3 — verify and release
- Add response fixtures matching the published schemas and live optional-field variants.
- Test partial pages and API failures never generate removal events.
- Test storage size and DO write amplification using the existing SQLite Durable Object.
- Test Discord E2E for language, DM filters, owner-channel independence, part ordering, retry and text/image separation.
- Keep v298 and its namespace as rollback baseline until all gates pass.

## 9. Safety boundary

Do not modify the production bundle by text replacement alone. The repository currently stores a bundled `worker/index.js` but does not include the original source module tree or Wrangler build/test configuration. This audit gap matrix is actionable, but integration requires recovering or reconstructing a maintainable source project and proving compatibility with the live Durable Object data model first.

**No Worker code, Durable Object storage, namespace, binding, secret, Cron, Alarm or production deployment was changed by this audit.**
