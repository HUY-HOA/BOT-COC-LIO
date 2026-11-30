var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/clan_cwl_helpers.js
function isRecord(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord, "isRecord");
function numberOrNull(value) {
  if (value === void 0 || value === null || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) ? number2 : null;
}
__name(numberOrNull, "numberOrNull");
function normalizeCwlTag(value) {
  const tag = String(value || "").trim().replace(/^%23/i, "#").toUpperCase();
  return /^#[0289PYLQGRJCUV]{3,15}$/.test(tag) ? tag : null;
}
__name(normalizeCwlTag, "normalizeCwlTag");
function normalizeCwlState(value) {
  const raw = String(value || "").trim();
  const key = raw.replace(/[_\s-]/g, "").toLowerCase();
  const states = {
    notinwar: "notInWar",
    preparation: "preparation",
    inwar: "inWar",
    war: "inWar",
    ended: "warEnded",
    warended: "warEnded",
    accessdenied: "accessDenied",
    clannotfound: "clanNotFound",
    inmatchmaking: "inMatchmaking",
    enterwar: "enterWar",
    matched: "matched"
  };
  return states[key] || raw || null;
}
__name(normalizeCwlState, "normalizeCwlState");
function normalizeMember(member) {
  if (!isRecord(member)) return null;
  return {
    tag: normalizeCwlTag(member.tag),
    name: String(member.name || "\u2014").slice(0, 80),
    townHallLevel: numberOrNull(member.townHallLevel)
  };
}
__name(normalizeMember, "normalizeMember");
function buildCwlGroupReport(group, perspectiveTag) {
  const source = isRecord(group) ? group : {};
  const ownTag = normalizeCwlTag(perspectiveTag);
  const rawClans = Array.isArray(source.clans) ? source.clans : [];
  const clans = rawClans.filter(isRecord).map((clan) => {
    const members = (Array.isArray(clan.members) ? clan.members : []).map(normalizeMember).filter(Boolean);
    const townHallCounts = {};
    for (const member of members) {
      if (member.townHallLevel === null) continue;
      const key = String(member.townHallLevel);
      townHallCounts[key] = (townHallCounts[key] || 0) + 1;
    }
    return {
      tag: normalizeCwlTag(clan.tag),
      name: String(clan.name || "\u2014").slice(0, 80),
      clanLevel: numberOrNull(clan.clanLevel),
      clanPoints: numberOrNull(clan.clanPoints),
      badgeUrl: [clan.badgeUrls?.large, clan.badgeUrls?.medium, clan.badgeUrls?.small].find((value) => typeof value === "string" && /^https:\/\//i.test(value)) || null,
      members,
      memberCount: Array.isArray(clan.members) ? members.length : null,
      townHallCounts
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
  const sourceRounds = Array.isArray(source.rounds) ? source.rounds : [];
  const rounds = sourceRounds.map((round, index) => {
    const rawTags = Array.isArray(round?.warTags) ? round.warTags : [];
    const seen = /* @__PURE__ */ new Set();
    const warTags = [];
    let placeholders = 0;
    let invalidWarTags = 0;
    let duplicates = 0;
    for (const value of rawTags) {
      const raw = String(value || "").trim().replace(/^%23/i, "#").toUpperCase();
      if (raw === "#0") {
        placeholders++;
        continue;
      }
      const tag = normalizeCwlTag(raw);
      if (!tag) {
        invalidWarTags++;
        continue;
      }
      if (seen.has(tag)) {
        duplicates++;
        continue;
      }
      seen.add(tag);
      warTags.push(tag);
    }
    return {
      number: index + 1,
      warTags,
      placeholders,
      invalidWarTags,
      duplicates,
      totalSlots: rawTags.length
    };
  });
  const allWarTags = [];
  const allSeen = /* @__PURE__ */ new Set();
  for (const round of rounds) {
    for (const warTag of round.warTags) {
      if (allSeen.has(warTag)) continue;
      allSeen.add(warTag);
      allWarTags.push({ warTag, round: round.number });
    }
  }
  return {
    available: Boolean(clans.length && normalizeCwlState(source.state) !== "notInWar"),
    state: normalizeCwlState(source.state),
    season: typeof source.season === "string" && source.season.trim() ? source.season.trim().slice(0, 40) : null,
    clanCount: clans.length,
    ownClanFound: Boolean(ownTag && clans.some((clan) => clan.tag === ownTag)),
    clans,
    rounds,
    roundCount: rounds.length,
    allWarTags,
    warTagCount: allWarTags.length,
    placeholderCount: rounds.reduce((sum, round) => sum + round.placeholders, 0),
    invalidWarTagCount: rounds.reduce((sum, round) => sum + round.invalidWarTags, 0)
  };
}
__name(buildCwlGroupReport, "buildCwlGroupReport");
function normalizeSide(side) {
  if (!isRecord(side)) return null;
  return {
    tag: normalizeCwlTag(side.tag),
    name: String(side.name || "\u2014").slice(0, 80),
    clanLevel: numberOrNull(side.clanLevel),
    stars: numberOrNull(side.stars),
    destructionPercentage: numberOrNull(side.destructionPercentage),
    attacks: numberOrNull(side.attacks),
    members: Array.isArray(side.members) ? side.members.length : null
  };
}
__name(normalizeSide, "normalizeSide");
function inferCwlResult(own, opponent) {
  if (!own || !opponent || own.stars === null || opponent.stars === null) return null;
  if (own.stars > opponent.stars) return "win";
  if (own.stars < opponent.stars) return "lose";
  if (own.destructionPercentage === null || opponent.destructionPercentage === null) return null;
  if (own.destructionPercentage > opponent.destructionPercentage) return "win";
  if (own.destructionPercentage < opponent.destructionPercentage) return "lose";
  return "tie";
}
__name(inferCwlResult, "inferCwlResult");
function buildCwlWarReport(war, warTag, perspectiveTag) {
  const source = isRecord(war) ? war : {};
  const tag = normalizeCwlTag(warTag) || normalizeCwlTag(source.tag);
  const requested = normalizeCwlTag(perspectiveTag);
  const rawClan = normalizeSide(source.clan);
  const rawOpponent = normalizeSide(source.opponent);
  let own = rawClan;
  let opponent = rawOpponent;
  if (requested && rawOpponent?.tag === requested && rawClan?.tag !== requested) {
    own = rawOpponent;
    opponent = rawClan;
  }
  const available = Boolean(own && opponent && (!requested || own.tag === requested));
  const state = normalizeCwlState(source.state);
  const finished = state === "warEnded";
  return {
    available,
    state,
    warTag: tag,
    clan: own,
    opponent,
    result: finished ? inferCwlResult(own, opponent) : null,
    teamSize: numberOrNull(source.teamSize),
    attacksPerMember: numberOrNull(source.attacksPerMember),
    preparationStartTime: source.preparationStartTime ?? null,
    startTime: source.startTime ?? null,
    endTime: source.endTime ?? null,
    battleModifier: typeof source.battleModifier === "string" ? source.battleModifier : null
  };
}
__name(buildCwlWarReport, "buildCwlWarReport");
function buildCwlMatchContext(war, requestedWarTag, perspectiveTag, roundNumber = null) {
  const source = isRecord(war) ? war : {};
  const requestedWar = normalizeCwlTag(requestedWarTag);
  const requestedClan = perspectiveTag == null || perspectiveTag === "" ? null : normalizeCwlTag(perspectiveTag);
  if (!requestedWar) {
    return { available: false, reason: "invalidWarTag", warTag: null, clanTag: null };
  }
  if (perspectiveTag != null && perspectiveTag !== "" && !requestedClan) {
    return { available: false, reason: "invalidClanTag", warTag: requestedWar, clanTag: null };
  }
  const returnedWarTag = normalizeCwlTag(source.tag);
  if (returnedWarTag && returnedWarTag !== requestedWar) {
    return {
      available: false,
      reason: "warTagMismatch",
      warTag: requestedWar,
      returnedWarTag,
      clanTag: requestedClan
    };
  }
  const rawSides = Array.isArray(source.clans) ? source.clans : null;
  let clan = isRecord(source.clan) ? source.clan : rawSides && isRecord(rawSides[0]) ? rawSides[0] : null;
  let opponent = isRecord(source.opponent) ? source.opponent : rawSides && isRecord(rawSides[1]) ? rawSides[1] : null;
  if (!clan || !opponent) {
    return {
      available: false,
      reason: "sidesUnavailable",
      warTag: requestedWar,
      clanTag: requestedClan,
      state: normalizeCwlState(source.state)
    };
  }
  const firstTag = normalizeCwlTag(clan.tag);
  const secondTag = normalizeCwlTag(opponent.tag);
  let perspectiveKnown = false;
  if (requestedClan) {
    if (!firstTag || !secondTag || firstTag !== requestedClan && secondTag !== requestedClan) {
      return {
        available: false,
        reason: "clanNotInWar",
        warTag: requestedWar,
        clanTag: requestedClan,
        state: normalizeCwlState(source.state)
      };
    }
    if (secondTag === requestedClan) [clan, opponent] = [opponent, clan];
    perspectiveKnown = true;
  }
  const numericRound = Number(roundNumber);
  const round = Number.isInteger(numericRound) && numericRound > 0 && numericRound <= 99 ? numericRound : null;
  const season = typeof source.season === "string" && source.season.trim() ? source.season.trim().slice(0, 40) : null;
  return {
    available: true,
    reason: null,
    warTag: requestedWar,
    clanTag: requestedClan,
    perspectiveKnown,
    round,
    season,
    state: normalizeCwlState(source.state),
    clan,
    opponent,
    war: {
      ...source,
      tag: requestedWar,
      state: normalizeCwlState(source.state),
      clan,
      opponent
    }
  };
}
__name(buildCwlMatchContext, "buildCwlMatchContext");

// src/clan_warlog_helpers.js
function isRecord2(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord2, "isRecord");
function numberOrNull2(value) {
  if (value === void 0 || value === null || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) ? number2 : null;
}
__name(numberOrNull2, "numberOrNull");
function normalizeTag(value) {
  const tag = String(value || "").replace(/^%23/i, "#").toUpperCase();
  return /^#[0289PYLQGRJCUV]{3,15}$/.test(tag) ? tag : null;
}
__name(normalizeTag, "normalizeTag");
function normalizeWarLogResult(value) {
  const result = String(value || "").trim().toLowerCase();
  if (result === "win" || result === "victory") return "win";
  if (result === "lose" || result === "loss" || result === "defeat") return "lose";
  if (result === "tie" || result === "draw") return "tie";
  return null;
}
__name(normalizeWarLogResult, "normalizeWarLogResult");
function invertResult(result) {
  if (result === "win") return "lose";
  if (result === "lose") return "win";
  return result;
}
__name(invertResult, "invertResult");
function inferResult(clan, opponent) {
  const clanStars = numberOrNull2(clan?.stars);
  const opponentStars = numberOrNull2(opponent?.stars);
  if (clanStars === null || opponentStars === null) return null;
  if (clanStars > opponentStars) return "win";
  if (clanStars < opponentStars) return "lose";
  const clanDestruction = numberOrNull2(clan?.destructionPercentage);
  const opponentDestruction = numberOrNull2(opponent?.destructionPercentage);
  if (clanDestruction === null || opponentDestruction === null) return null;
  if (clanDestruction > opponentDestruction) return "win";
  if (clanDestruction < opponentDestruction) return "lose";
  return "tie";
}
__name(inferResult, "inferResult");
function normalizeCursor(value) {
  if (value === void 0 || value === null) return null;
  const cursor = String(value);
  if (!cursor || cursor.length > 40 || /[\u0000-\u001F]/.test(cursor)) return null;
  return cursor;
}
__name(normalizeCursor, "normalizeCursor");
function buildWarLogReport(payload, perspectiveTag, requestedPage = 1) {
  const source = isRecord2(payload) ? payload : {};
  const target = normalizeTag(perspectiveTag);
  const items = Array.isArray(source.items) ? source.items : [];
  const entries = items.map((item, index) => {
    if (!isRecord2(item)) return null;
    let clan = isRecord2(item.clan) ? item.clan : null;
    let opponent = isRecord2(item.opponent) ? item.opponent : null;
    const reversed = Boolean(
      target && normalizeTag(opponent?.tag) === target && normalizeTag(clan?.tag) !== target
    );
    if (reversed) [clan, opponent] = [opponent, clan];
    let result = normalizeWarLogResult(item.result);
    if (reversed && result) result = invertResult(result);
    if (!result && clan && opponent) result = inferResult(clan, opponent);
    const teamSize = numberOrNull2(item.teamSize);
    const attacksPerMember = numberOrNull2(item.attacksPerMember);
    const endTime = item.endTime === void 0 || item.endTime === null ? null : String(item.endTime);
    const battleModifier = typeof item.battleModifier === "string" ? item.battleModifier : null;
    const kind = opponent ? "match" : clan ? "aggregate" : "partial";
    const war = { ...item, clan, opponent, result, state: "warEnded" };
    return {
      index,
      kind,
      clan,
      opponent,
      result,
      teamSize,
      attacksPerMember,
      endTime,
      battleModifier,
      clanStars: numberOrNull2(clan?.stars),
      opponentStars: numberOrNull2(opponent?.stars),
      clanDestruction: numberOrNull2(clan?.destructionPercentage),
      opponentDestruction: numberOrNull2(opponent?.destructionPercentage),
      war
    };
  }).filter(Boolean);
  const cursors = isRecord2(source.paging?.cursors) ? source.paging.cursors : {};
  const pageNumber2 = Math.max(1, Math.min(1e6, Math.floor(Number(requestedPage) || 1)));
  return {
    entries,
    page: pageNumber2,
    cursors: {
      after: normalizeCursor(cursors.after),
      before: normalizeCursor(cursors.before)
    }
  };
}
__name(buildWarLogReport, "buildWarLogReport");

// src/clan_raid_helpers.js
function isRecord3(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord3, "isRecord");
function nonNegativeNumber(value) {
  if (value === void 0 || value === null || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) && number2 >= 0 ? number2 : null;
}
__name(nonNegativeNumber, "nonNegativeNumber");
function safeText(value, maxLength = 100) {
  if (typeof value !== "string") return null;
  const text = value.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
  return text ? text.slice(0, maxLength) : null;
}
__name(safeText, "safeText");
function safeHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}
__name(safeHttpsUrl, "safeHttpsUrl");
function normalizeTag2(value) {
  const tag = String(value || "").replace(/^%23/i, "#").toUpperCase();
  return /^#[0289PYLQGRJCUV]{3,15}$/.test(tag) ? tag : null;
}
__name(normalizeTag2, "normalizeTag");
function normalizeRaidCursor(value) {
  if (value === void 0 || value === null) return null;
  const cursor = String(value);
  if (!cursor || cursor.length > 50 || /[\u0000-\u001F\u007F]/.test(cursor)) return null;
  return cursor;
}
__name(normalizeRaidCursor, "normalizeRaidCursor");
function normalizeRaidClan(value) {
  if (!isRecord3(value)) return null;
  const sourceBadges = isRecord3(value.badgeUrls) ? value.badgeUrls : {};
  const badgeUrls = {
    large: safeHttpsUrl(sourceBadges.large),
    medium: safeHttpsUrl(sourceBadges.medium),
    small: safeHttpsUrl(sourceBadges.small)
  };
  return {
    name: safeText(value.name, 80),
    tag: normalizeTag2(value.tag),
    level: nonNegativeNumber(value.level),
    ...Object.values(badgeUrls).some(Boolean) ? { badgeUrls } : {}
  };
}
__name(normalizeRaidClan, "normalizeRaidClan");
function normalizeDistrict(value) {
  if (!isRecord3(value)) return null;
  const destructionPercent = nonNegativeNumber(value.destructionPercent);
  return {
    id: nonNegativeNumber(value.id),
    name: safeText(value.name, 80),
    districtHallLevel: nonNegativeNumber(value.districtHallLevel),
    destructionPercent: destructionPercent !== null && destructionPercent <= 100 ? destructionPercent : null,
    attackCount: nonNegativeNumber(value.attackCount),
    totalLooted: nonNegativeNumber(value.totalLooted)
  };
}
__name(normalizeDistrict, "normalizeDistrict");
function normalizeRaidLog(value, direction) {
  if (!isRecord3(value)) return null;
  const sourceDistricts = Array.isArray(value.districts) ? value.districts : [];
  return {
    counterpart: direction === "attack" ? normalizeRaidClan(value.defender) : normalizeRaidClan(value.attacker),
    attackCount: nonNegativeNumber(value.attackCount),
    districtCount: nonNegativeNumber(value.districtCount),
    districtsDestroyed: nonNegativeNumber(value.districtsDestroyed),
    districtsAvailable: Array.isArray(value.districts),
    districts: sourceDistricts.map(normalizeDistrict).filter(Boolean)
  };
}
__name(normalizeRaidLog, "normalizeRaidLog");
function buildRaidSeasonReport(payload) {
  if (!isRecord3(payload)) return null;
  const members = (Array.isArray(payload.members) ? payload.members : []).filter(isRecord3).map((member) => ({
    name: safeText(member.name, 80),
    tag: normalizeTag2(member.tag),
    attacks: nonNegativeNumber(member.attacks),
    attackLimit: nonNegativeNumber(member.attackLimit),
    bonusAttackLimit: nonNegativeNumber(member.bonusAttackLimit),
    capitalResourcesLooted: nonNegativeNumber(member.capitalResourcesLooted)
  })).sort((a, b) => {
    if (a.capitalResourcesLooted !== null || b.capitalResourcesLooted !== null) {
      if (a.capitalResourcesLooted === null) return 1;
      if (b.capitalResourcesLooted === null) return -1;
      if (a.capitalResourcesLooted !== b.capitalResourcesLooted) {
        return b.capitalResourcesLooted - a.capitalResourcesLooted;
      }
    }
    if (a.attacks !== null && b.attacks !== null && a.attacks !== b.attacks) {
      return b.attacks - a.attacks;
    }
    return String(a.name || "").localeCompare(String(b.name || ""));
  });
  const sourceAttackLog = Array.isArray(payload.attackLog) ? payload.attackLog : [];
  const sourceDefenseLog = Array.isArray(payload.defenseLog) ? payload.defenseLog : [];
  const state = String(payload.state || "").trim().toLowerCase();
  return {
    state: state === "ongoing" || state === "ended" ? state : null,
    startTime: safeText(payload.startTime, 40),
    endTime: safeText(payload.endTime, 40),
    capitalTotalLoot: nonNegativeNumber(payload.capitalTotalLoot),
    raidsCompleted: nonNegativeNumber(payload.raidsCompleted),
    totalAttacks: nonNegativeNumber(payload.totalAttacks),
    enemyDistrictsDestroyed: nonNegativeNumber(payload.enemyDistrictsDestroyed),
    offensiveReward: nonNegativeNumber(payload.offensiveReward),
    defensiveReward: nonNegativeNumber(payload.defensiveReward),
    membersAvailable: Array.isArray(payload.members),
    memberCount: Array.isArray(payload.members) ? members.length : null,
    members,
    attackLogAvailable: Array.isArray(payload.attackLog),
    defenseLogAvailable: Array.isArray(payload.defenseLog),
    attackLog: sourceAttackLog.map((entry) => normalizeRaidLog(entry, "attack")).filter(Boolean),
    defenseLog: sourceDefenseLog.map((entry) => normalizeRaidLog(entry, "defense")).filter(Boolean)
  };
}
__name(buildRaidSeasonReport, "buildRaidSeasonReport");

// src/clan_war_localization.js
function isVietnamese(language) {
  return /^vi(?:-|$)/i.test(String(language || "vi"));
}
__name(isVietnamese, "isVietnamese");
function normalizeEnum(value) {
  return String(value || "").trim().replace(/([a-z])([A-Z])/g, "$1_$2").replace(/[\s-]+/g, "_").toUpperCase();
}
__name(normalizeEnum, "normalizeEnum");
var WAR_STATES = Object.freeze({
  PREPARATION: ["\u0110ang chu\u1EA9n b\u1ECB", "Preparation"],
  IN_WAR: ["\u0110ang chi\u1EBFn tranh", "In war"],
  WAR: ["\u0110ang chi\u1EBFn tranh", "In war"],
  WAR_ENDED: ["\u0110\xE3 k\u1EBFt th\xFAc", "War ended"],
  ENDED: ["\u0110\xE3 k\u1EBFt th\xFAc", "Ended"],
  NOT_IN_WAR: ["Kh\xF4ng tham chi\u1EBFn", "Not at war"],
  ACCESS_DENIED: ["Kh\xF4ng c\xF3 quy\u1EC1n truy c\u1EADp", "Access denied"],
  CLAN_NOT_FOUND: ["Kh\xF4ng t\xECm th\u1EA5y bang h\u1ED9i", "Clan not found"],
  IN_MATCHMAKING: ["\u0110ang gh\xE9p tr\u1EADn", "Matchmaking"],
  ENTER_WAR: ["S\u1EAFp v\xE0o tr\u1EADn", "Entering war"],
  MATCHED: ["\u0110\xE3 gh\xE9p tr\u1EADn", "Matched"]
});
var WAR_RESULTS = Object.freeze({
  WIN: ["TH\u1EAENG", "VICTORY"],
  VICTORY: ["TH\u1EAENG", "VICTORY"],
  LOSE: ["THUA", "DEFEAT"],
  LOSS: ["THUA", "DEFEAT"],
  DEFEAT: ["THUA", "DEFEAT"],
  TIE: ["H\xD2A", "DRAW"],
  DRAW: ["H\xD2A", "DRAW"]
});
var BATTLE_MODIFIERS = Object.freeze({
  NONE: ["Ti\xEAu chu\u1EA9n", "Standard"],
  STANDARD: ["Ti\xEAu chu\u1EA9n", "Standard"],
  HARD_MODE: ["Ch\u1EBF \u0111\u1ED9 kh\xF3", "Hard Mode"],
  HARDMODE: ["Ch\u1EBF \u0111\u1ED9 kh\xF3", "Hard Mode"]
});
var RAID_STATES = Object.freeze({
  ENDED: ["\u0110\xE3 k\u1EBFt th\xFAc", "Ended"],
  COMPLETED: ["\u0110\xE3 ho\xE0n th\xE0nh", "Completed"],
  ONGOING: ["\u0110ang di\u1EC5n ra", "Ongoing"],
  UPCOMING: ["S\u1EAFp di\u1EC5n ra", "Upcoming"],
  IN_PROGRESS: ["\u0110ang di\u1EC5n ra", "In progress"]
});
function resolveLabel(value, language, table, viFallback, enFallback) {
  const key = normalizeEnum(value);
  const pair = table[key];
  if (pair) return pair[isVietnamese(language) ? 0 : 1];
  if (value === void 0 || value === null || String(value).trim() === "") {
    return isVietnamese(language) ? viFallback : enFallback;
  }
  return isVietnamese(language) ? viFallback : enFallback;
}
__name(resolveLabel, "resolveLabel");
function localizeWarState(value, language = "vi") {
  return resolveLabel(value, language, WAR_STATES, "Tr\u1EA1ng th\xE1i kh\xE1c", "Other state");
}
__name(localizeWarState, "localizeWarState");
function localizeWarResult(value, language = "vi") {
  return resolveLabel(value, language, WAR_RESULTS, "K\u1EBFt qu\u1EA3 kh\xE1c", "Unknown result");
}
__name(localizeWarResult, "localizeWarResult");
function localizeBattleModifier(value, language = "vi") {
  return resolveLabel(value, language, BATTLE_MODIFIERS, "Ch\u1EBF \u0111\u1ED9 kh\xE1c", "Other modifier");
}
__name(localizeBattleModifier, "localizeBattleModifier");
function localizeRaidState(value, language = "vi") {
  return resolveLabel(value, language, RAID_STATES, "Tr\u1EA1ng th\xE1i kh\xE1c", "Other state");
}
__name(localizeRaidState, "localizeRaidState");

// src/index.js
import { DurableObject } from "cloudflare:workers";

// src/coc_catalog.js
var COC_CATALOG = [{ "id": 1000042, "name": "Tr\u1EA1i qu\xE2n c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Army Camp", "slug": "army-camp", "base": "builder", "category": "army", "rarity": "", "maxLevel": 1, "aliases": [] }, { "id": 1000080, "name": "B\u1EC7 tr\u1EF1c th\u0103ng chi\u1EBFn \u0111\u1EA5u", "en": "Battle Copter Altar", "slug": "battle-copter-altar", "base": "builder", "category": "army", "rarity": "", "maxLevel": 1, "aliases": [] }, { "id": 1000053, "name": "B\u1EC7 m\xE1y chi\u1EBFn \u0111\u1EA5u", "en": "Battle Machine Altar", "slug": "battle-machine-altar", "base": "builder", "category": "army", "rarity": "", "maxLevel": 1, "aliases": [] }, { "id": 1000040, "name": "Doanh tr\u1EA1i c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Builder Barracks", "slug": "builder-barracks", "base": "builder", "category": "army", "rarity": "", "maxLevel": 12, "aliases": [] }, { "id": 1000082, "name": "Nh\xE0 h\u1ED3i m\xE1u", "en": "Healing Hut", "slug": "healing-hut", "base": "builder", "category": "army", "rarity": "", "maxLevel": 6, "aliases": [] }, { "id": 1000049, "name": "Tr\u1EA1i ti\u1EBFp vi\u1EC7n", "en": "Reinforcement Camp", "slug": "reinforcement-camp", "base": "builder", "category": "army", "rarity": "", "maxLevel": 1, "aliases": [] }, { "id": 1000046, "name": "Ph\xF2ng th\xED nghi\u1EC7m sao", "en": "Star Laboratory", "slug": "star-laboratory", "base": "builder", "category": "army", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000034, "name": "Nh\xE0 ch\xEDnh c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Builder Hall", "slug": "builder-hall", "base": "builder", "category": "builder-hall", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000054, "name": "Bom bay c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Air Bombs", "slug": "air-bombs", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000048, "name": "Th\xE1p cung c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Archer Tower", "slug": "archer-tower", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000044, "name": "\u0110\u1EA1i b\xE1c c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Cannon", "slug": "cannon", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000055, "name": "M\xE1y nghi\u1EC1n", "en": "Crusher", "slug": "crusher", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000041, "name": "\u0110\u1EA1i b\xE1c \u0111\xF4i", "en": "Double Cannon", "slug": "double-cannon", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000050, "name": "Ph\xE1o b\xF4ng", "en": "Firecrackers", "slug": "firecrackers", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000057, "name": "\u0110\u1EA1i b\xE1c kh\u1ED5ng l\u1ED3", "en": "Giant Cannon", "slug": "giant-cannon", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000051, "name": "Tr\u1EA1m canh g\xE1c", "en": "Guard Post", "slug": "guard-post", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000043, "name": "Tesla \u1EA9n c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Hidden Tesla", "slug": "hidden-tesla", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000063, "name": "M\xE1y ph\xF3ng dung nham", "en": "Lava Launcher", "slug": "lava-launcher", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000052, "name": "Tesla kh\u1ED5ng l\u1ED3", "en": "Mega Tesla", "slug": "mega-tesla", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000045, "name": "C\u1ED1i \u0111a n\xF2ng", "en": "Multi Mortar", "slug": "multi-mortar", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000078, "name": "Ti\u1EC1n \u0111\u1ED3n O.T.T.O", "en": "O.T.T.O's Outpost", "slug": "ottos-outpost", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000056, "name": "L\xF2 nung", "en": "Roaster", "slug": "roaster", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000081, "name": "N\u1ECF X c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "X-Bow", "slug": "x-bow", "base": "builder", "category": "defense", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 28000005, "name": "Tr\u1EF1c th\u0103ng chi\u1EBFn \u0111\u1EA5u", "en": "Battle Copter", "slug": "battle-copter", "base": "builder", "category": "hero", "rarity": "", "maxLevel": 35, "aliases": [] }, { "id": 28000003, "name": "C\u1ED7 m\xE1y chi\u1EBFn \u0111\u1EA5u", "en": "Battle Machine", "slug": "battle-machine", "base": "builder", "category": "hero", "rarity": "", "maxLevel": 35, "aliases": [] }, { "id": 1000039, "name": "Th\xE1p \u0111\u1ED3ng h\u1ED3", "en": "Clock Tower", "slug": "clock-tower", "base": "builder", "category": "other", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000065, "name": "Trung t\xE2m \u0111i\u1EC1u khi\u1EC3n B.O.B", "en": "B.O.B Control", "slug": "bob-control", "base": "builder", "category": "resource", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 1000035, "name": "M\u1ECF tinh ch\u1EA5t c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Elixir Collector", "slug": "elixir-collector", "base": "builder", "category": "resource", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000036, "name": "Kho tinh ch\u1EA5t c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Elixir Storage", "slug": "elixir-storage", "base": "builder", "category": "resource", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000058, "name": "M\u1ECF ng\u1ECDc", "en": "Gem Mine", "slug": "gem-mine", "base": "builder", "category": "resource", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000037, "name": "M\u1ECF v\xE0ng c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Gold Mine", "slug": "gold-mine", "base": "builder", "category": "resource", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000038, "name": "Kho v\xE0ng c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Gold Storage", "slug": "gold-storage", "base": "builder", "category": "resource", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 12000014, "name": "M\xECn kh\u1ED5ng l\u1ED3 c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Mega Mine", "slug": "mega-mine", "base": "builder", "category": "trap", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 12000013, "name": "M\xECn c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Mine", "slug": "mine", "base": "builder", "category": "trap", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 12000011, "name": "B\u1EABy \u0111\u1EA9y c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Push Trap", "slug": "push-trap", "base": "builder", "category": "trap", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 12000010, "name": "B\u1EABy l\xF2 xo c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Spring Trap", "slug": "spring-trap", "base": "builder", "category": "trap", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 4000041, "name": "R\u1ED3ng con", "en": "Baby Dragon", "slug": "baby-dragon", "base": "builder", "category": "troop", "rarity": "", "maxLevel": 16, "aliases": [] }, { "id": 4000033, "name": "Ti\u1EC3u qu\u1EF7 Beta", "en": "Beta Minion", "slug": "beta-minion", "base": "builder", "category": "troop", "rarity": "", "maxLevel": 18, "aliases": [] }, { "id": 4000035, "name": "K\u1EBB n\xE9m bom", "en": "Bomber", "slug": "bomber", "base": "builder", "category": "troop", "rarity": "", "maxLevel": 16, "aliases": [] }, { "id": 4000034, "name": "Kh\u1ED5ng l\u1ED3 \u0111\u1EA5m b\u1ED1c", "en": "Boxer Giant", "slug": "boxer-giant", "base": "builder", "category": "troop", "rarity": "", "maxLevel": 18, "aliases": [] }, { "id": 4000037, "name": "Xe ph\xE1o", "en": "Cannon Cart", "slug": "cannon-cart", "base": "builder", "category": "troop", "rarity": "", "maxLevel": 14, "aliases": [] }, { "id": 4000038, "name": "T\xE0u th\u1EA3 bom", "en": "Drop Ship", "slug": "drop-ship", "base": "builder", "category": "troop", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 4000106, "name": "Ph\xE1p s\u01B0 \u0111i\u1EC7n l\u1EEDa", "en": "Electrofire Wizard", "slug": "electrofire-wizard", "base": "builder", "category": "troop", "rarity": "", "maxLevel": 4, "aliases": [] }, { "id": 4000070, "name": "K\u1EF5 s\u0129 heo bay", "en": "Hog Glider", "slug": "hog-glider", "base": "builder", "category": "troop", "rarity": "", "maxLevel": 6, "aliases": [] }, { "id": 4000042, "name": "Ph\xF9 th\u1EE7y \u0111\xEAm", "en": "Night Witch", "slug": "night-witch", "base": "builder", "category": "troop", "rarity": "", "maxLevel": 12, "aliases": [] }, { "id": 4000036, "name": "P.E.K.K.A quy\u1EC1n n\u0103ng", "en": "Power P.E.K.K.A", "slug": "power-pekka", "base": "builder", "category": "troop", "rarity": "", "maxLevel": 20, "aliases": [] }, { "id": 4000031, "name": "Chi\u1EBFn binh man di cu\u1ED3ng n\u1ED9", "en": "Raged Barbarian", "slug": "raged-barbarian", "base": "builder", "category": "troop", "rarity": "", "maxLevel": 20, "aliases": [] }, { "id": 4000032, "name": "Cung th\u1EE7 l\xE9n l\xFAt", "en": "Sneaky Archer", "slug": "sneaky-archer", "base": "builder", "category": "troop", "rarity": "", "maxLevel": 20, "aliases": [] }, { "id": 1000033, "name": "T\u01B0\u1EDDng c\u0103n c\u1EE9 th\u1EE3 x\xE2y", "en": "Wall", "slug": "wall", "base": "builder", "category": "wall", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1e6, "name": "Tr\u1EA1i qu\xE2n", "en": "Army Camp", "slug": "army-camp", "base": "home", "category": "army", "rarity": "", "maxLevel": 14, "aliases": [] }, { "id": 1000006, "name": "Doanh tr\u1EA1i", "en": "Barracks", "slug": "barracks", "base": "home", "category": "army", "rarity": "", "maxLevel": 19, "aliases": [] }, { "id": 1000070, "name": "L\xF2 r\xE8n", "en": "Blacksmith", "slug": "blacksmith", "base": "home", "category": "army", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000026, "name": "Nh\xE0 l\xEDnh h\u1EAFc ti\xEAn", "en": "Dark Barracks", "slug": "dark-barracks", "base": "home", "category": "army", "rarity": "", "maxLevel": 13, "aliases": [] }, { "id": 1000029, "name": "Nh\xE0 m\xE1y Th\u1EA7n ch\xFA H\u1EAFc \xE1m", "en": "Dark Spell Factory", "slug": "dark-spell-factory", "base": "home", "category": "army", "rarity": "", "maxLevel": 8, "aliases": [] }, { "id": 1000071, "name": "S\u1EA3nh anh h\xF9ng", "en": "Hero Hall", "slug": "hero-hall", "base": "home", "category": "army", "rarity": "", "maxLevel": 13, "aliases": [] }, { "id": 1000007, "name": "Ph\xF2ng th\xED nghi\u1EC7m", "en": "Laboratory", "slug": "laboratory", "base": "home", "category": "research", "rarity": "", "maxLevel": 17, "aliases": [] }, { "id": 1000068, "name": "Nh\xE0 th\xFA c\u01B0ng", "en": "Pet House", "slug": "pet-house", "base": "home", "category": "army", "rarity": "", "maxLevel": 12, "aliases": [] }, { "id": 1000020, "name": "Nh\xE0 m\xE1y Th\u1EA7n ch\xFA", "en": "Spell Factory", "slug": "spell-factory", "base": "home", "category": "army", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 1000059, "name": "X\u01B0\u1EDFng c\xF4ng th\xE0nh", "en": "Workshop", "slug": "workshop", "base": "home", "category": "army", "rarity": "", "maxLevel": 9, "aliases": [] }, { "id": 1000012, "name": "Ph\xF2ng kh\xF4ng", "en": "Air Defense", "slug": "air-defense", "base": "home", "category": "defense", "rarity": "", "maxLevel": 17, "aliases": [] }, { "id": 1000028, "name": "Qu\u1EA1t gi\xF3", "en": "Air Sweeper", "slug": "air-sweeper", "base": "home", "category": "defense", "rarity": "", "maxLevel": 7, "aliases": [] }, { "id": 1000009, "name": "Th\xE1p cung", "en": "Archer Tower", "slug": "archer-tower", "base": "home", "category": "defense", "rarity": "", "maxLevel": 21, "aliases": [] }, { "id": 1000032, "name": "Th\xE1p bom", "en": "Bomb Tower", "slug": "bomb-tower", "base": "home", "category": "defense", "rarity": "", "maxLevel": 13, "aliases": [] }, { "id": 1000015, "name": "Nh\xE0 th\u1EE3 x\xE2y", "en": "Builder's Hut", "slug": "builders-hut", "base": "home", "category": "defense", "rarity": "", "maxLevel": 9, "aliases": [] }, { "id": 1000008, "name": "\u0110\u1EA1i b\xE1c", "en": "Cannon", "slug": "cannon", "base": "home", "category": "defense", "rarity": "", "maxLevel": 21, "aliases": [] }, { "id": 1000097, "name": "Tr\u1EA1m ch\u1EBF t\u1EA1o", "en": "Crafting Station", "slug": "crafting-station", "base": "home", "category": "defense", "rarity": "", "maxLevel": 1, "aliases": [] }, { "id": 1000031, "name": "Ph\xE1o \u0111\u1EA1i b\xE0ng", "en": "Eagle Artillery", "slug": "eagle-artillery", "base": "home", "category": "defense", "rarity": "", "maxLevel": 7, "aliases": [] }, { "id": 1000089, "name": "Th\xE1p phun l\u1EEDa", "en": "Firespitter", "slug": "firespitter", "base": "home", "category": "defense", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 1000019, "name": "Tesla \u1EA9n", "en": "Hidden Tesla", "slug": "hidden-tesla", "base": "home", "category": "defense", "rarity": "", "maxLevel": 18, "aliases": [] }, { "id": 1000027, "name": "Th\xE1p \u0111\u1ECBa ng\u1EE5c", "en": "Inferno Tower", "slug": "inferno-tower", "base": "home", "category": "defense", "rarity": "", "maxLevel": 12, "aliases": [] }, { "id": 1000077, "name": "\u0110\u1EA1i b\xE1c Monolith", "en": "Monolith", "slug": "monolith", "base": "home", "category": "defense", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 1000013, "name": "C\u1ED1i", "en": "Mortar", "slug": "mortar", "base": "home", "category": "defense", "rarity": "", "maxLevel": 18, "aliases": [] }, { "id": 1000084, "name": "Th\xE1p cung \u0111a m\u1EE5c ti\xEAu", "en": "Multi-Archer Tower", "slug": "multi-archer-tower", "base": "home", "category": "defense", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 1000079, "name": "Th\xE1p \u0111a n\xF2ng", "en": "Multi-Gear Tower", "slug": "multi-gear-tower", "base": "home", "category": "defense", "rarity": "", "maxLevel": 4, "aliases": [] }, { "id": 1000086, "name": "Th\xE1p ph\u1EA3n c\xF4ng", "en": "Revenge Tower", "slug": "revenge-tower", "base": "home", "category": "defense", "rarity": "", "maxLevel": 2, "aliases": [] }, { "id": 1000085, "name": "\u0110\u1EA1i b\xE1c d\u1ED9i", "en": "Ricochet Cannon", "slug": "ricochet-cannon", "base": "home", "category": "defense", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 1000067, "name": "Th\xE1p ph\xE1o b\u1EAFn ch\xF9m", "en": "Scattershot", "slug": "scattershot", "base": "home", "category": "defense", "rarity": "", "maxLevel": 7, "aliases": [] }, { "id": 1000072, "name": "Th\xE1p Th\u1EA7n ch\xFA", "en": "Spell Tower", "slug": "spell-tower", "base": "home", "category": "defense", "rarity": "", "maxLevel": 4, "aliases": [] }, { "id": 1000102, "name": "Th\xE1p ph\xE1p s\u01B0 si\xEAu c\u1EA5p", "en": "Super Wizard Tower", "slug": "super-wizard-tower", "base": "home", "category": "defense", "rarity": "", "maxLevel": 2, "aliases": [] }, { "id": 1000011, "name": "Th\xE1p ph\xE1p s\u01B0", "en": "Wizard Tower", "slug": "wizard-tower", "base": "home", "category": "defense", "rarity": "", "maxLevel": 17, "aliases": [] }, { "id": 1000021, "name": "N\u1ECF X", "en": "X-Bow", "slug": "x-bow", "base": "home", "category": "defense", "rarity": "", "maxLevel": 14, "aliases": [] }, { "id": 107000008, "name": "Logger", "en": "Logger", "slug": "logger", "base": "home", "category": "guardian", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 107e6, "name": "Longshot", "en": "Longshot", "slug": "longshot", "base": "home", "category": "guardian", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 107000001, "name": "Smasher", "en": "Smasher", "slug": "smasher", "base": "home", "category": "guardian", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 90000048, "name": "H\xECnh nh\xE2n h\xE0nh \u0111\u1ED9ng", "en": "Action Figure", "slug": "action-figure", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000002, "name": "B\xFAp b\xEA cung th\u1EE7", "en": "Archer Puppet", "slug": "archer-puppet", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 9e7, "name": "B\xFAp b\xEA man di", "en": "Barbarian Puppet", "slug": "barbarian-puppet", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000035, "name": "V\u01B0\u01A1ng mi\u1EC7n b\xF3ng t\u1ED1i", "en": "Dark Crown", "slug": "dark-crown", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000043, "name": "Qu\u1EA3 c\u1EA7u b\xF3ng t\u1ED1i", "en": "Dark Orb", "slug": "dark-orb", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000008, "name": "Gi\xE0y \u0111\u1ED9ng \u0111\u1EA5t", "en": "Earthquake Boots", "slug": "earthquake-boots", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000040, "name": "Gi\xE0y \u0111i\u1EC7n", "en": "Electro Boots", "slug": "electro-boots", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000016, "name": "Nanh \u0111i\u1EC7n", "en": "Electro Fangs", "slug": "electro-fangs", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000004, "name": "S\xE1ch b\u1EA5t t\u1EED", "en": "Eternal Tome", "slug": "eternal-tome", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000052, "name": "Tr\xE1i tim l\u1EEDa", "en": "Fire Heart", "slug": "fire-heart", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000022, "name": "C\u1EA7u l\u1EEDa", "en": "Fireball", "slug": "fireball", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000057, "name": "M\xE1y th\u1ED5i l\u1EEDa", "en": "Flame Blower", "slug": "flame-blower", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000050, "name": "M\u1EA3nh b\u0103ng", "en": "Frost Flake", "slug": "frost-flake", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000015, "name": "M\u0169i t\xEAn b\u0103ng", "en": "Frozen Arrow", "slug": "frozen-arrow", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000017, "name": "M\u0169i t\xEAn kh\u1ED5ng l\u1ED3", "en": "Giant Arrow", "slug": "giant-arrow", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000010, "name": "G\u0103ng tay kh\u1ED5ng l\u1ED3", "en": "Giant Gauntlet", "slug": "giant-gauntlet", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000012, "name": "L\u1ECD t\u0103ng t\u1ED1c", "en": "Haste Vial", "slug": "haste-vial", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000020, "name": "B\xFAp b\xEA n\u1EEF tu h\u1ED3i m\xE1u", "en": "Healer Puppet", "slug": "healer-puppet", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000034, "name": "S\xE1ch h\u1ED3i m\xE1u", "en": "Healing Tome", "slug": "healing-tome", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000042, "name": "B\xFAp b\xEA tay sai", "en": "Henchmen Puppet", "slug": "henchmen-puppet", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000019, "name": "Ng\u1ECDn \u0111u\u1ED1c anh h\xF9ng", "en": "Heroic Torch", "slug": "heroic-torch", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000009, "name": "B\xFAp b\xEA K\u1EF5 s\u0129 heo", "en": "Hog Rider Puppet", "slug": "hog-rider-puppet", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000003, "name": "L\u1ECD t\xE0ng h\xECnh", "en": "Invisibility Vial", "slug": "invisibility-vial", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000041, "name": "B\xFAp b\xEA Lavaloon", "en": "Lavaloon Puppet", "slug": "lavaloon-puppet", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000005, "name": "Ng\u1ECDc sinh m\u1EC7nh", "en": "Life Gem", "slug": "life-gem", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000039, "name": "G\u01B0\u01A1ng ph\xE9p", "en": "Magic Mirror", "slug": "magic-mirror", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000044, "name": "Qu\u1EA7n kim lo\u1EA1i", "en": "Metal Pants", "slug": "metal-pants", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000049, "name": "Tr\u01B0\u1EE3ng thi\xEAn th\u1EA1ch", "en": "Meteor Staff", "slug": "meteor-staff", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000059, "name": "M\u0169i t\xEAn Monolith", "en": "Monolith Arrow", "slug": "monolith-arrow", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000047, "name": "S\u1EAFt qu\xFD t\u1ED9c", "en": "Noble Iron", "slug": "noble-iron", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000061, "name": "M\u1EB7t d\xE2y chuy\u1EC1n c\u1ED5ng kh\xF4ng gian", "en": "Portal Pendant", "slug": "portal-pendant", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000024, "name": "Ng\u1ECDc cu\u1ED3ng n\u1ED9", "en": "Rage Gem", "slug": "rage-gem", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000001, "name": "L\u1ECD cu\u1ED3ng n\u1ED9", "en": "Rage Vial", "slug": "rage-vial", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000060, "name": "B\u1ED9 b\xE0i tr\u1EA3 th\xF9", "en": "Revenge Deck", "slug": "revenge-deck", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000053, "name": "Ba l\xF4 t\xEAn l\u1EEDa", "en": "Rocket Backpack", "slug": "rocket-backpack", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000013, "name": "Gi\xE1o t\xEAn l\u1EEDa", "en": "Rocket Spear", "slug": "rocket-spear", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000007, "name": "Ng\u1ECDc Ho\xE0ng gia", "en": "Royal Gem", "slug": "royal-gem", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000006, "name": "Khi\xEAn truy \u0111u\u1ED5i", "en": "Seeking Shield", "slug": "seeking-shield", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000032, "name": "V\xF2ng tay r\u1EAFn", "en": "Snake Bracelet", "slug": "snake-bracelet", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000014, "name": "B\xF3ng gai", "en": "Spiky Ball", "slug": "spiky-ball", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000051, "name": "Ng\u1EF1a g\u1EADy", "en": "Stick Horse", "slug": "stick-horse", "base": "home", "category": "hero-equipment", "rarity": "Epic", "maxLevel": 27, "aliases": [] }, { "id": 90000056, "name": "S\xFAng g\xE2y cho\xE1ng", "en": "Stun Blaster", "slug": "stun-blaster", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 90000011, "name": "R\xE2u ma c\xE0 r\u1ED3ng", "en": "Vampstache", "slug": "vampstache", "base": "home", "category": "hero-equipment", "rarity": "Common", "maxLevel": 18, "aliases": [] }, { "id": 28000001, "name": "N\u1EEF ho\xE0ng cung th\u1EE7", "en": "Archer Queen", "slug": "archer-queen", "base": "home", "category": "hero", "rarity": "", "maxLevel": 115, "aliases": [] }, { "id": 28e6, "name": "Vua man di", "en": "Barbarian King", "slug": "barbarian-king", "base": "home", "category": "hero", "rarity": "", "maxLevel": 115, "aliases": [] }, { "id": 28000007, "name": "C\xF4ng t\u01B0\u1EDBc R\u1ED3ng", "en": "Dragon Duke", "slug": "dragon-duke", "base": "home", "category": "hero", "rarity": "", "maxLevel": 30, "aliases": [] }, { "id": 28000002, "name": "\u0110\u1EA1i h\u1ED9 v\u1EC7", "en": "Grand Warden", "slug": "grand-warden", "base": "home", "category": "hero", "rarity": "", "maxLevel": 90, "aliases": [] }, { "id": 28000006, "name": "Ho\xE0ng t\u1EED ti\u1EC3u qu\u1EF7", "en": "Minion Prince", "slug": "minion-prince", "base": "home", "category": "hero", "rarity": "", "maxLevel": 100, "aliases": [] }, { "id": 28000004, "name": "Nh\xE0 v\xF4 \u0111\u1ECBch Ho\xE0ng gia", "en": "Royal Champion", "slug": "royal-champion", "base": "home", "category": "hero", "rarity": "", "maxLevel": 60, "aliases": [] }, { "id": 1000064, "name": "Nh\xE0 B.O.B", "en": "B.O.B's Hut", "slug": "bobs-hut", "base": "home", "category": "other", "rarity": "", "maxLevel": 1, "aliases": [] }, { "id": 1000093, "name": "Nh\xE0 tr\u1EE3 th\u1EE7", "en": "Helper Hut", "slug": "helper-hut", "base": "home", "category": "other", "rarity": "", "maxLevel": 1, "aliases": [] }, { "id": 93e6, "name": "Th\u1EE3 x\xE2y t\u1EADp s\u1EF1", "en": "Builder's Apprentice", "slug": "builders-apprentice", "base": "home", "category": "other", "rarity": "", "maxLevel": 8, "aliases": [] }, { "id": 93000001, "name": "Tr\u1EE3 l\xFD ph\xF2ng th\xED nghi\u1EC7m", "en": "Lab Assistant", "slug": "lab-assistant", "base": "home", "category": "other", "rarity": "", "maxLevel": 12, "aliases": [] }, { "id": 93000002, "name": "Ng\u01B0\u1EDDi \u0111\xE0o qu\u1EB7ng", "en": "Prospector", "slug": "prospector", "base": "home", "category": "other", "rarity": "", "maxLevel": 1, "aliases": [] }, { "id": 73000011, "name": "Th\u1EA1ch d\u1EBBo gi\u1EADn d\u1EEF", "en": "Angry Jelly", "slug": "angry-jelly", "base": "home", "category": "pet", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 73000008, "name": "Diggy", "en": "Diggy", "slug": "diggy", "base": "home", "category": "pet", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 73000002, "name": "C\xFA \u0111i\u1EC7n", "en": "Electro Owl", "slug": "electro-owl", "base": "home", "category": "pet", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 73000009, "name": "Frosty b\u0103ng gi\xE1", "en": "Frosty", "slug": "frosty", "base": "home", "category": "pet", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 73000017, "name": "Qu\u1EA1 tham \u0103n", "en": "Greedy Raven", "slug": "greedy-raven", "base": "home", "category": "pet", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 73e6, "name": "L.A.S.S.I", "en": "L.A.S.S.I", "slug": "lassi", "base": "home", "category": "pet", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 73000001, "name": "Yak d\u0169ng m\xE3nh", "en": "Mighty Yak", "slug": "mighty-yak", "base": "home", "category": "pet", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 73000004, "name": "Ph\u01B0\u1EE3ng ho\xE0ng", "en": "Phoenix", "slug": "phoenix", "base": "home", "category": "pet", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 73000007, "name": "Th\u1EB1n l\u1EB1n \u0111\u1ED9c", "en": "Poison Lizard", "slug": "poison-lizard", "base": "home", "category": "pet", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 73000016, "name": "H\u1EAFt h\u01A1i", "en": "Sneezy", "slug": "sneezy", "base": "home", "category": "pet", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 73000010, "name": "C\xE1o linh", "en": "Spirit Fox", "slug": "spirit-fox", "base": "home", "category": "pet", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 73000003, "name": "K\u1EF3 l\xE2n", "en": "Unicorn", "slug": "unicorn", "base": "home", "category": "pet", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 1000014, "name": "Th\xE0nh bang h\u1ED9i", "en": "Clan Castle", "slug": "clan-castle", "base": "home", "category": "resource", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 1000023, "name": "M\u1ECF h\u1EAFc ti\xEAn", "en": "Dark Elixir Drill", "slug": "dark-elixir-drill", "base": "home", "category": "resource", "rarity": "", "maxLevel": 12, "aliases": [] }, { "id": 1000024, "name": "Kho h\u1EAFc ti\xEAn", "en": "Dark Elixir Storage", "slug": "dark-elixir-storage", "base": "home", "category": "resource", "rarity": "", "maxLevel": 14, "aliases": [] }, { "id": 1000002, "name": "M\u1ECF tinh ch\u1EA5t", "en": "Elixir Collector", "slug": "elixir-collector", "base": "home", "category": "resource", "rarity": "", "maxLevel": 18, "aliases": [] }, { "id": 1000003, "name": "Kho tinh ch\u1EA5t", "en": "Elixir Storage", "slug": "elixir-storage", "base": "home", "category": "resource", "rarity": "", "maxLevel": 20, "aliases": [] }, { "id": 1000004, "name": "M\u1ECF v\xE0ng", "en": "Gold Mine", "slug": "gold-mine", "base": "home", "category": "resource", "rarity": "", "maxLevel": 18, "aliases": [] }, { "id": 1000005, "name": "Kho v\xE0ng", "en": "Gold Storage", "slug": "gold-storage", "base": "home", "category": "resource", "rarity": "", "maxLevel": 20, "aliases": [] }, { "id": 4000052, "name": "Khinh kh\xED c\u1EA7u chi\u1EBFn \u0111\u1EA5u", "en": "Battle Blimp", "slug": "battle-blimp", "base": "home", "category": "siege-machine", "rarity": "", "maxLevel": 6, "aliases": [] }, { "id": 4000092, "name": "M\xE1y khoan chi\u1EBFn \u0111\u1EA5u", "en": "Battle Drill", "slug": "battle-drill", "base": "home", "category": "siege-machine", "rarity": "", "maxLevel": 6, "aliases": [] }, { "id": 4000091, "name": "M\xE1y phun l\u1EEDa", "en": "Flame Flinger", "slug": "flame-flinger", "base": "home", "category": "siege-machine", "rarity": "", "maxLevel": 6, "aliases": [] }, { "id": 4000087, "name": "M\xE1y ph\xF3ng kh\xFAc g\u1ED7", "en": "Log Launcher", "slug": "log-launcher", "base": "home", "category": "siege-machine", "rarity": "", "maxLevel": 6, "aliases": [] }, { "id": 4000075, "name": "Doanh tr\u1EA1i c\xF4ng th\xE0nh", "en": "Siege Barracks", "slug": "siege-barracks", "base": "home", "category": "siege-machine", "rarity": "", "maxLevel": 6, "aliases": [] }, { "id": 4000188, "name": "Xe bay", "en": "Sky Wagon", "slug": "sky-wagon", "base": "home", "category": "siege-machine", "rarity": "", "maxLevel": 4, "aliases": [] }, { "id": 4000062, "name": "M\xE1y nghi\u1EC1n \u0111\xE1", "en": "Stone Slammer", "slug": "stone-slammer", "base": "home", "category": "siege-machine", "rarity": "", "maxLevel": 6, "aliases": [] }, { "id": 4000135, "name": "B\u1EC7 ph\xF3ng qu\xE2n", "en": "Troop Launcher", "slug": "troop-launcher", "base": "home", "category": "siege-machine", "rarity": "", "maxLevel": 4, "aliases": [] }, { "id": 4000051, "name": "M\xE1y ph\xE1 t\u01B0\u1EDDng", "en": "Wall Wrecker", "slug": "wall-wrecker", "base": "home", "category": "siege-machine", "rarity": "", "maxLevel": 6, "aliases": [] }, { "id": 26000123, "name": "Th\u1EA7n ch\xFA Gi\u1EADn d\u1EEF", "en": "Angry Spell", "slug": "angry-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 4, "aliases": [] }, { "id": 26000028, "name": "Th\u1EA7n ch\xFA D\u01A1i", "en": "Bat Spell", "slug": "bat-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 9, "aliases": [] }, { "id": 26000016, "name": "Th\u1EA7n ch\xFA Nh\xE2n b\u1EA3n", "en": "Clone Spell", "slug": "clone-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 9, "aliases": [] }, { "id": 26000010, "name": "Th\u1EA7n ch\xFA \u0110\u1ED9ng \u0111\u1EA5t", "en": "Earthquake Spell", "slug": "earthquake-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 8, "aliases": [] }, { "id": 26000005, "name": "Th\u1EA7n ch\xFA \u0110\xF3ng b\u0103ng", "en": "Freeze Spell", "slug": "freeze-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 8, "aliases": [] }, { "id": 26000011, "name": "Th\u1EA7n ch\xFA T\u0103ng t\u1ED1c", "en": "Haste Spell", "slug": "haste-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 8, "aliases": [] }, { "id": 26000001, "name": "Th\u1EA7n ch\xFA H\u1ED3i m\xE1u", "en": "Healing Spell", "slug": "healing-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 13, "aliases": [] }, { "id": 26000109, "name": "Th\u1EA7n ch\xFA Khi\xEAn ch\u1EAFn b\u0103ng", "en": "Ice Block Spell", "slug": "ice-block-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 6, "aliases": [] }, { "id": 26000035, "name": "Th\u1EA7n ch\xFA T\xE0ng h\xECnh", "en": "Invisibility Spell", "slug": "invisibility-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 4, "aliases": [] }, { "id": 26000003, "name": "Th\u1EA7n ch\xFA B\u1EADt nh\u1EA3y", "en": "Jump Spell", "slug": "jump-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 26e6, "name": "Th\u1EA7n ch\xFA S\u1EA5m s\xE9t", "en": "Lightning Spell", "slug": "lightning-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 14, "aliases": [] }, { "id": 26000070, "name": "Th\u1EA7n ch\xFA Si\xEAu t\u0103ng tr\u01B0\u1EDFng", "en": "Overgrowth Spell", "slug": "overgrowth-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 26000009, "name": "Th\u1EA7n ch\xFA \u0110\u1ED9c d\u01B0\u1EE3c", "en": "Poison Spell", "slug": "poison-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 13, "aliases": [] }, { "id": 26000002, "name": "Th\u1EA7n ch\xFA Th\u1ECBnh n\u1ED9", "en": "Rage Spell", "slug": "rage-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 7, "aliases": [] }, { "id": 26000053, "name": "Th\u1EA7n ch\xFA Thu qu\xE2n", "en": "Recall Spell", "slug": "recall-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 7, "aliases": [] }, { "id": 26000153, "name": "Th\u1EA7n ch\xFA Anh h\xF9ng", "en": "Heroic Spell", "slug": "heroic-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 4, "aliases": [] }, { "id": 26000098, "name": "Th\u1EA7n ch\xFA H\u1ED3i sinh", "en": "Revive Spell", "slug": "revive-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 26000017, "name": "Th\u1EA7n ch\xFA B\u1ED9 x\u01B0\u01A1ng", "en": "Skeleton Spell", "slug": "skeleton-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 8, "aliases": [] }, { "id": 26000120, "name": "Th\u1EA7n ch\xFA V\u1EADt t\u1ED5", "en": "Totem Spell", "slug": "totem-spell", "base": "home", "category": "spell", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 1000001, "name": "Nh\xE0 ch\xEDnh", "en": "Town Hall", "slug": "town-hall", "base": "home", "category": "town-hall", "rarity": "", "maxLevel": 19, "aliases": [] }, { "id": 12000005, "name": "Bom bay", "en": "Air Bomb", "slug": "air-bomb", "base": "home", "category": "trap", "rarity": "", "maxLevel": 14, "aliases": [] }, { "id": 12e6, "name": "Bom", "en": "Bomb", "slug": "bomb", "base": "home", "category": "trap", "rarity": "", "maxLevel": 14, "aliases": [] }, { "id": 12000002, "name": "Bom kh\u1ED5ng l\u1ED3", "en": "Giant Bomb", "slug": "giant-bomb", "base": "home", "category": "trap", "rarity": "", "maxLevel": 12, "aliases": [] }, { "id": 12000020, "name": "Bom Giga", "en": "Giga Bomb", "slug": "giga-bomb", "base": "home", "category": "trap", "rarity": "", "maxLevel": 4, "aliases": [] }, { "id": 12000006, "name": "M\xECn t\xECm nhi\u1EC7t", "en": "Seeking Air Mine", "slug": "seeking-air-mine", "base": "home", "category": "trap", "rarity": "", "maxLevel": 8, "aliases": [] }, { "id": 12000008, "name": "B\u1EABy b\u1ED9 x\u01B0\u01A1ng", "en": "Skeleton Trap", "slug": "skeleton-trap", "base": "home", "category": "trap", "rarity": "", "maxLevel": 6, "aliases": [] }, { "id": 12000001, "name": "B\u1EABy l\xF2 xo", "en": "Spring Trap", "slug": "spring-trap", "base": "home", "category": "trap", "rarity": "", "maxLevel": 14, "aliases": [] }, { "id": 12000016, "name": "B\u1EABy l\u1ED1c xo\xE1y", "en": "Tornado Trap", "slug": "tornado-trap", "base": "home", "category": "trap", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 4000097, "name": "Ng\u01B0\u1EDDi canh gi\u1EEF t\u1EADp s\u1EF1", "en": "Apprentice Warden", "slug": "apprentice-warden", "base": "home", "category": "troop", "rarity": "", "maxLevel": 4, "aliases": [] }, { "id": 4000001, "name": "Cung th\u1EE7", "en": "Archer", "slug": "archer", "base": "home", "category": "troop", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 4000023, "name": "R\u1ED3ng con", "en": "Baby Dragon", "slug": "baby-dragon", "base": "home", "category": "troop", "rarity": "", "maxLevel": 13, "aliases": [] }, { "id": 4000005, "name": "B\xF3ng bay", "en": "Balloon", "slug": "balloon", "base": "home", "category": "troop", "rarity": "", "maxLevel": 14, "aliases": [] }, { "id": 4e6, "name": "Chi\u1EBFn binh man di", "en": "Barbarian", "slug": "barbarian", "base": "home", "category": "troop", "rarity": "", "maxLevel": 14, "aliases": [] }, { "id": 4000022, "name": "K\u1EBB n\xE9m \u0111\xE1", "en": "Bowler", "slug": "bowler", "base": "home", "category": "troop", "rarity": "", "maxLevel": 11, "aliases": [] }, { "id": 4000065, "name": "K\u1EF5 s\u0129 r\u1ED3ng", "en": "Dragon Rider", "slug": "dragon-rider", "base": "home", "category": "troop", "rarity": "", "maxLevel": 7, "aliases": [] }, { "id": 4000008, "name": "R\u1ED3ng", "en": "Dragon", "slug": "dragon", "base": "home", "category": "troop", "rarity": "", "maxLevel": 14, "aliases": [] }, { "id": 4000123, "name": "Tu s\u0129 r\u1EEBng", "en": "Druid", "slug": "druid", "base": "home", "category": "troop", "rarity": "", "maxLevel": 7, "aliases": [] }, { "id": 4000059, "name": "R\u1ED3ng \u0111i\u1EC7n", "en": "Electro Dragon", "slug": "electro-dragon", "base": "home", "category": "troop", "rarity": "", "maxLevel": 10, "aliases": [] }, { "id": 4000095, "name": "Titan \u0111i\u1EC7n", "en": "Electro Titan", "slug": "electro-titan", "base": "home", "category": "troop", "rarity": "", "maxLevel": 6, "aliases": [] }, { "id": 4000150, "name": "L\xF2 l\u1EEDa", "en": "Furnace", "slug": "furnace", "base": "home", "category": "troop", "rarity": "", "maxLevel": 4, "aliases": [] }, { "id": 4000003, "name": "Kh\u1ED5ng l\u1ED3", "en": "Giant", "slug": "giant", "base": "home", "category": "troop", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 4000002, "name": "Y\xEAu tinh", "en": "Goblin", "slug": "goblin", "base": "home", "category": "troop", "rarity": "", "maxLevel": 11, "aliases": [] }, { "id": 4000013, "name": "Ng\u01B0\u1EDDi \u0111\xE1", "en": "Golem", "slug": "golem", "base": "home", "category": "troop", "rarity": "", "maxLevel": 16, "aliases": [] }, { "id": 4000082, "name": "Th\u1EE3 s\u0103n anh h\xF9ng", "en": "Headhunter", "slug": "headhunter", "base": "home", "category": "troop", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 4000007, "name": "N\u1EEF tu h\u1ED3i m\xE1u", "en": "Healer", "slug": "healer", "base": "home", "category": "troop", "rarity": "", "maxLevel": 12, "aliases": [] }, { "id": 4000011, "name": "K\u1EF5 s\u0129 heo", "en": "Hog Rider", "slug": "hog-rider", "base": "home", "category": "troop", "rarity": "", "maxLevel": 16, "aliases": [] }, { "id": 4000058, "name": "Ng\u01B0\u1EDDi \u0111\xE1 b\u0103ng", "en": "Ice Golem", "slug": "ice-golem", "base": "home", "category": "troop", "rarity": "", "maxLevel": 9, "aliases": [] }, { "id": 4000017, "name": "Ch\xF3 dung nham", "en": "Lava Hound", "slug": "lava-hound", "base": "home", "category": "troop", "rarity": "", "maxLevel": 9, "aliases": [] }, { "id": 4000177, "name": "Kh\u1ED5ng l\u1ED3 thi\xEAn th\u1EA1ch", "en": "Meteor Golem", "slug": "meteor-golem", "base": "home", "category": "troop", "rarity": "", "maxLevel": 4, "aliases": [] }, { "id": 4000024, "name": "Th\u1EE3 m\u1ECF", "en": "Miner", "slug": "miner", "base": "home", "category": "troop", "rarity": "", "maxLevel": 13, "aliases": [] }, { "id": 4000010, "name": "Ti\u1EC3u qu\u1EF7", "en": "Minion", "slug": "minion", "base": "home", "category": "troop", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 4000009, "name": "P.E.K.K.A", "en": "P.E.K.K.A", "slug": "pekka", "base": "home", "category": "troop", "rarity": "", "maxLevel": 14, "aliases": [] }, { "id": 4000110, "name": "K\u1EF5 s\u0129 r\u1EC5 c\xE2y", "en": "Root Rider", "slug": "root-rider", "base": "home", "category": "troop", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 4000109, "name": "Ph\xF9 th\u1EE7y t\xE0n t\xEDch", "en": "Ruin Witch", "slug": "ruin-witch", "base": "home", "category": "troop", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 4000132, "name": "K\u1EBB n\xE9m", "en": "Thrower", "slug": "thrower", "base": "home", "category": "troop", "rarity": "", "maxLevel": 5, "aliases": [] }, { "id": 4000012, "name": "N\u1EEF chi\u1EBFn binh", "en": "Valkyrie", "slug": "valkyrie", "base": "home", "category": "troop", "rarity": "", "maxLevel": 13, "aliases": [] }, { "id": 4000004, "name": "Ph\xE1 t\u01B0\u1EDDng", "en": "Wall Breaker", "slug": "wall-breaker", "base": "home", "category": "troop", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 4000015, "name": "Ph\xF9 th\u1EE7y", "en": "Witch", "slug": "witch", "base": "home", "category": "troop", "rarity": "", "maxLevel": 9, "aliases": [] }, { "id": 4000006, "name": "Ph\xE1p s\u01B0", "en": "Wizard", "slug": "wizard", "base": "home", "category": "troop", "rarity": "", "maxLevel": 15, "aliases": [] }, { "id": 4000053, "name": "Ng\u01B0\u1EDDi tuy\u1EBFt Yeti", "en": "Yeti", "slug": "yeti", "base": "home", "category": "troop", "rarity": "", "maxLevel": 9, "aliases": [] }, { "id": 1000010, "name": "T\u01B0\u1EDDng", "en": "Wall", "slug": "wall", "base": "home", "category": "wall", "rarity": "", "maxLevel": 20, "aliases": [] }, { "id": 4000195, "name": "\u0110\u1ED9i h\xECnh Man di & Cung th\u1EE7", "en": "Barch Squad", "slug": "barch-squad", "base": "home", "category": "squad", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 4000196, "name": "\u0110\u1ED9i h\xECnh Kh\u1ED5ng l\u1ED3 & Ph\xE1p s\u01B0", "en": "Giant Wizard Squad", "slug": "giant-wizard-squad", "base": "home", "category": "squad", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 4000197, "name": "\u0110\u1ED9i h\xECnh Ph\xE1 t\u01B0\u1EDDng", "en": "Wall Breaker Squad", "slug": "wall-breaker-squad", "base": "home", "category": "squad", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 4000198, "name": "\u0110\u1ED9i h\xECnh Ti\u1EC3u qu\u1EF7", "en": "Minion Squad", "slug": "minion-squad", "base": "home", "category": "squad", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 4000199, "name": "\u0110\u1ED9i h\xECnh B\xF3ng bay", "en": "Balloon Squad", "slug": "balloon-squad", "base": "home", "category": "squad", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 4000200, "name": "\u0110\u1ED9i h\xECnh Ng\u01B0\u1EDDi \u0111\xE1 & Ph\xF9 th\u1EE7y", "en": "Golem Witch Squad", "slug": "golem-witch-squad", "base": "home", "category": "squad", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 4000201, "name": "\u0110\u1ED9i h\xECnh K\u1EF5 s\u0129 heo", "en": "Hog Rider Squad", "slug": "hog-rider-squad", "base": "home", "category": "squad", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 4000202, "name": "\u0110\u1ED9i h\xECnh Th\u1EE3 m\u1ECF", "en": "Miner Squad", "slug": "miner-squad", "base": "home", "category": "squad", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 4000203, "name": "\u0110\u1ED9i h\xECnh H\u1ED3i m\xE1u", "en": "Healer Squad", "slug": "healer-squad", "base": "home", "category": "squad", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 4000204, "name": "\u0110\u1ED9i h\xECnh P.E.K.K.A & Titan \u0111i\u1EC7n", "en": "P.E.K.K.A Titan Squad", "slug": "pekka-titan-squad", "base": "home", "category": "squad", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 4000205, "name": "\u0110\u1ED9i h\xECnh R\u1ED3ng", "en": "Dragons Squad", "slug": "dragon-squad", "base": "home", "category": "squad", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 4000206, "name": "\u0110\u1ED9i h\xECnh R\u1ED3ng con", "en": "Baby Dragon Squad", "slug": "baby-dragon-squad", "base": "home", "category": "squad", "rarity": "", "maxLevel": 3, "aliases": [] }, { "id": 1000105, "name": "\u0110\u1EC1n H\u1ED9 v\u1EC7", "en": "Guardian Shrine", "slug": "guardian-shrine", "base": "home", "category": "army", "rarity": "", "maxLevel": 1, "aliases": [] }, { "id": 1000106, "name": "Tr\u1EA1i l\xEDnh Ti\u1EC3u \u0111\u1ED9i", "en": "Squad Barracks", "slug": "squad-barracks", "base": "home", "category": "army", "rarity": "", "maxLevel": 12, "aliases": [] }, { "id": 1000107, "name": "Th\xE1p gai nh\u1ECDn", "en": "Spiky Tower", "slug": "spiky-tower", "base": "home", "category": "defense", "rarity": "", "maxLevel": 2, "aliases": [] }, { "id": 1000108, "name": "Th\xE1p ph\xE1o hoa", "en": "Firecracker Tower", "slug": "firecracker-tower", "base": "home", "category": "defense", "rarity": "", "maxLevel": 2, "aliases": [] }, { "id": 1000047, "name": "L\u1EC1u B.O.B", "en": "B.O.T.O\u2019s Shack", "slug": "botos-shack", "base": "builder", "category": "other", "rarity": "", "maxLevel": 1, "aliases": [] }, { "id": 26000006, "name": "M\xF3n qu\xE0 B\u1EA5t ng\u1EDD c\u1EE7a \xD4ng gi\xE0 Noel", "en": "Santa's Surprise", "slug": "santas-surprise", "base": "home", "category": "spell", "rarity": "", "maxLevel": 13, "aliases": [] }, { "id": 26000073, "name": "T\xFAi R\u1EC7p b\u0103ng", "en": "Bag of Frostmites", "slug": "bag-of-frostmites", "base": "home", "category": "spell", "rarity": "", "maxLevel": 13, "aliases": [] }];

// src/coc_assets.js
var COC_IMAGE_ROOT = "https://raw.githubusercontent.com/chiefpansancolt/clash-of-clans-data/main/images/";
var COC_TOWN_HALL_19_IMAGES = Object.freeze({
  original: 'https://cocwiki.com/images/game/th19/town-hall-19-168057.webp',
  barbarian: 'https://cocwiki.com/images/game/th19/town-hall-19-168059.webp',
  archer: 'https://cocwiki.com/images/game/th19/town-hall-19-168058.webp',
  wizard: 'https://cocwiki.com/images/game/th19/town-hall-19-168060.webp'
});
var COC_TOWN_HALL_19_IMAGE_PATHS = Object.freeze([
  '/images/game/th19/town-hall-19-168057.webp',
  '/images/game/th19/town-hall-19-168059.webp',
  '/images/game/th19/town-hall-19-168058.webp',
  '/images/game/th19/town-hall-19-168060.webp'
]);
var COC_ASSET_MAP = {
  "1000000": { folder: "home/army-buildings/army-camp", mode: "level" },
  "1000001": { folder: "home/town-hall", mode: "level" },
  "1000002": { folder: "home/resource-buildings/elixir-collector", mode: "level" },
  "1000003": { folder: "home/resource-buildings/elixir-storage", mode: "level" },
  "1000004": { folder: "home/resource-buildings/gold-mine", mode: "level" },
  "1000005": { folder: "home/resource-buildings/gold-storage", mode: "level" },
  "1000006": { folder: "home/army-buildings/barracks", mode: "level" },
  "1000007": { folder: "home/army-buildings/laboratory", mode: "level" },
  "1000008": { folder: "home/defenses/cannon", mode: "level" },
  "1000009": { folder: "home/defenses/archer-tower", mode: "level" },
  "1000010": { folder: "home/defenses/wall", mode: "level" },
  "1000011": { folder: "home/defenses/wizard-tower", mode: "level" },
  "1000012": { folder: "home/defenses/air-defense", mode: "level" },
  "1000013": { folder: "home/defenses/mortar", mode: "level" },
  "1000014": { folder: "home/resource-buildings/clan-castle", mode: "level" },
  "1000015": { folder: "home/defenses/builders-hut", mode: "level" },
  "1000019": { folder: "home/defenses/hidden-tesla", mode: "level" },
  "1000020": { folder: "home/army-buildings/spell-factory", mode: "level" },
  "1000021": { folder: "home/defenses/x-bow", mode: "level" },
  "1000023": { folder: "home/resource-buildings/dark-elixir-drill", mode: "level" },
  "1000024": { folder: "home/resource-buildings/dark-elixir-storage", mode: "level" },
  "1000026": { folder: "home/army-buildings/dark-barracks", mode: "level" },
  "1000027": { folder: "home/defenses/inferno-tower", mode: "level" },
  "1000028": { folder: "home/defenses/air-sweeper", mode: "level" },
  "1000029": { folder: "home/army-buildings/dark-spell-factory", mode: "level" },
  "1000031": { folder: "home/defenses/eagle-artillery", mode: "level" },
  "1000032": { folder: "home/defenses/bomb-tower", mode: "level" },
  "1000033": { folder: "builder/walls/wall", mode: "level" },
  "1000034": { folder: "builder/builder-hall", mode: "level" },
  "1000035": { folder: "builder/resource-buildings/elixir-collector", mode: "level" },
  "1000036": { folder: "builder/resource-buildings/elixir-storage", mode: "level" },
  "1000037": { folder: "builder/resource-buildings/gold-mine", mode: "level" },
  "1000038": { folder: "builder/resource-buildings/gold-storage", mode: "level" },
  "1000039": { folder: "builder/other/clock-tower", mode: "level" },
  "1000040": { folder: "builder/army-buildings/builder-barracks", mode: "level" },
  "1000041": { folder: "builder/defenses/double-cannon", mode: "level" },
  "1000042": { folder: "builder/army-buildings/army-camp", mode: "level" },
  "1000043": { folder: "builder/defenses/hidden-tesla", mode: "level" },
  "1000044": { folder: "builder/defenses/cannon", mode: "level" },
  "1000045": { folder: "builder/defenses/multi-mortar", mode: "level" },
  "1000046": { folder: "builder/army-buildings/star-laboratory", mode: "level" },
  "1000047": { folder: "builder/other/botos-shack", mode: "level" },
  "1000048": { folder: "builder/defenses/archer-tower", mode: "level" },
  "1000049": { folder: "builder/army-buildings/reinforcement-camp", mode: "level" },
  "1000050": { folder: "builder/defenses/firecrackers", mode: "level" },
  "1000051": { folder: "builder/defenses/guard-post", mode: "level" },
  "1000052": { folder: "builder/defenses/mega-tesla", mode: "level" },
  "1000053": { folder: "builder/army-buildings/battle-machine-altar", mode: "level" },
  "1000054": { folder: "builder/defenses/air-bombs", mode: "level" },
  "1000055": { folder: "builder/defenses/crusher", mode: "level" },
  "1000056": { folder: "builder/defenses/roaster", mode: "level" },
  "1000057": { folder: "builder/defenses/giant-cannon", mode: "level" },
  "1000058": { folder: "builder/resource-buildings/gem-mine", mode: "level" },
  "1000059": { folder: "home/army-buildings/workshop", mode: "level" },
  "1000063": { folder: "builder/defenses/lava-launcher", mode: "level" },
  "1000064": { folder: "home/other/bobs-hut", mode: "level" },
  "1000065": { folder: "builder/resource-buildings/bob-control", mode: "level" },
  "1000067": { folder: "home/defenses/scattershot", mode: "level" },
  "1000068": { folder: "home/army-buildings/pet-house", mode: "level" },
  "1000070": { folder: "home/army-buildings/blacksmith", mode: "level" },
  "1000071": { folder: "home/army-buildings/hero-hall", mode: "level" },
  "1000072": { folder: "home/defenses/spell-tower", mode: "level" },
  "1000077": { folder: "home/defenses/monolith", mode: "level" },
  "1000078": { folder: "builder/defenses/ottos-outpost", mode: "level" },
  "1000079": { folder: "home/defenses/multi-gear-tower", mode: "level" },
  "1000080": { folder: "builder/army-buildings/battle-copter-altar", mode: "level" },
  "1000081": { folder: "builder/defenses/x-bow", mode: "level" },
  "1000082": { folder: "builder/army-buildings/healing-hut", mode: "level" },
  "1000084": { folder: "home/defenses/multi-archer-tower", mode: "level" },
  "1000085": { folder: "home/defenses/ricochet-cannon", mode: "level" },
  "1000086": { folder: "home/defenses/revenge-tower", mode: "level" },
  "1000089": { folder: "home/defenses/firespitter", mode: "level" },
  "1000093": { folder: "home/other/helper-hut", mode: "level" },
  "1000097": { folder: "home/defenses/crafting-station", mode: "level" },
  "1000102": { folder: "home/defenses/super-wizard-tower", mode: "level" },
  "1000105": { folder: "home/army-buildings/guardian-shrine", mode: "level" },
  "1000106": { folder: "home/army-buildings/squad-barracks", mode: "level" },
  "1000107": { folder: "home/defenses/spiky-tower", mode: "level" },
  "1000108": { folder: "home/defenses/firecracker-tower", mode: "level" },
  "4000000": { folder: "home/troops/barbarian", mode: "icon" },
  "4000001": { folder: "home/troops/archer", mode: "icon" },
  "4000002": { folder: "home/troops/goblin", mode: "icon" },
  "4000003": { folder: "home/troops/giant", mode: "icon" },
  "4000004": { folder: "home/troops/wall-breaker", mode: "icon" },
  "4000005": { folder: "home/troops/balloon", mode: "icon" },
  "4000006": { folder: "home/troops/wizard", mode: "icon" },
  "4000007": { folder: "home/troops/healer", mode: "icon" },
  "4000008": { folder: "home/troops/dragon", mode: "icon" },
  "4000009": { folder: "home/troops/pekka", mode: "icon" },
  "4000010": { folder: "home/troops/minion", mode: "icon" },
  "4000011": { folder: "home/troops/hog-rider", mode: "icon" },
  "4000012": { folder: "home/troops/valkyrie", mode: "icon" },
  "4000013": { folder: "home/troops/golem", mode: "icon" },
  "4000015": { folder: "home/troops/witch", mode: "icon" },
  "4000017": { folder: "home/troops/lava-hound", mode: "icon" },
  "4000022": { folder: "home/troops/bowler", mode: "icon" },
  "4000023": { folder: "home/troops/baby-dragon", mode: "icon" },
  "4000024": { folder: "home/troops/miner", mode: "icon" },
  "4000031": { folder: "builder/troops/raged-barbarian", mode: "icon" },
  "4000032": { folder: "builder/troops/sneaky-archer", mode: "icon" },
  "4000033": { folder: "builder/troops/beta-minion", mode: "icon" },
  "4000034": { folder: "builder/troops/boxer-giant", mode: "icon" },
  "4000035": { folder: "builder/troops/bomber", mode: "icon" },
  "4000036": { folder: "builder/troops/power-pekka", mode: "icon" },
  "4000037": { folder: "builder/troops/cannon-cart", mode: "icon" },
  "4000038": { folder: "builder/troops/drop-ship", mode: "icon" },
  "4000041": { folder: "builder/troops/baby-dragon", mode: "icon" },
  "4000042": { folder: "builder/troops/night-witch", mode: "icon" },
  "4000051": { folder: "home/siege-machines/wall-wrecker", mode: "icon" },
  "4000052": { folder: "home/siege-machines/battle-blimp", mode: "icon" },
  "4000053": { folder: "home/troops/yeti", mode: "icon" },
  "4000058": { folder: "home/troops/ice-golem", mode: "icon" },
  "4000059": { folder: "home/troops/electro-dragon", mode: "icon" },
  "4000062": { folder: "home/siege-machines/stone-slammer", mode: "icon" },
  "4000065": { folder: "home/troops/dragon-rider", mode: "icon" },
  "4000070": { folder: "builder/troops/hog-glider", mode: "icon" },
  "4000075": { folder: "home/siege-machines/siege-barracks", mode: "icon" },
  "4000082": { folder: "home/troops/headhunter", mode: "icon" },
  "4000087": { folder: "home/siege-machines/log-launcher", mode: "icon" },
  "4000091": { folder: "home/siege-machines/flame-flinger", mode: "icon" },
  "4000092": { folder: "home/siege-machines/battle-drill", mode: "icon" },
  "4000095": { folder: "home/troops/electro-titan", mode: "icon" },
  "4000097": { folder: "home/troops/apprentice-warden", mode: "icon" },
  "4000106": { folder: "builder/troops/electrofire-wizard", mode: "icon" },
  "4000109": { folder: "home/troops/ruin-witch", mode: "icon" },
  "4000110": { folder: "home/troops/root-rider", mode: "icon" },
  "4000123": { folder: "home/troops/druid", mode: "icon" },
  "4000132": { folder: "home/troops/thrower", mode: "icon" },
  "4000135": { folder: "home/siege-machines/troop-launcher", mode: "icon" },
  "4000150": { folder: "home/troops/furnace", mode: "icon" },
  "4000177": { folder: "home/troops/meteor-golem", mode: "icon" },
  "4000188": { folder: "home/siege-machines/sky-wagon", mode: "icon" },
  "4000195": { folder: "home/troops/barbarian", mode: "icon" },
  "4000196": { folder: "home/troops/giant", mode: "icon" },
  "4000197": { folder: "home/troops/wall-breaker", mode: "icon" },
  "4000198": { folder: "home/troops/minion", mode: "icon" },
  "4000199": { folder: "home/troops/balloon", mode: "icon" },
  "4000200": { folder: "home/troops/golem", mode: "icon" },
  "4000201": { folder: "home/troops/hog-rider", mode: "icon" },
  "4000202": { folder: "home/troops/miner", mode: "icon" },
  "4000203": { folder: "home/troops/balloon", mode: "icon" },
  "4000204": { folder: "home/troops/pekka", mode: "icon" },
  "4000205": { folder: "home/troops/dragon", mode: "icon" },
  "4000206": { folder: "home/troops/baby-dragon", mode: "icon" },
  "12000000": { folder: "home/traps/bomb", mode: "level" },
  "12000001": { folder: "home/traps/spring-trap", mode: "level" },
  "12000002": { folder: "home/traps/giant-bomb", mode: "level" },
  "12000005": { folder: "home/traps/air-bomb", mode: "level" },
  "12000006": { folder: "home/traps/seeking-air-mine", mode: "level" },
  "12000008": { folder: "home/traps/skeleton-trap", mode: "level" },
  "12000010": { folder: "builder/traps/spring-trap", mode: "level" },
  "12000011": { folder: "builder/traps/push-trap", mode: "level" },
  "12000013": { folder: "builder/traps/mine", mode: "level" },
  "12000014": { folder: "builder/traps/mega-mine", mode: "level" },
  "12000016": { folder: "home/traps/tornado-trap", mode: "level" },
  "12000020": { folder: "home/traps/giga-bomb", mode: "level" },
  "26000000": { folder: "home/spells/lightning-spell", mode: "icon" },
  "26000001": { folder: "home/spells/healing-spell", mode: "icon" },
  "26000002": { folder: "home/spells/rage-spell", mode: "icon" },
  "26000003": { folder: "home/spells/jump-spell", mode: "icon" },
  "26000005": { folder: "home/spells/freeze-spell", mode: "icon" },
  "26000006": { folder: "home/spells/santas-surprise", mode: "icon" },
  "26000009": { folder: "home/spells/poison-spell", mode: "icon" },
  "26000010": { folder: "home/spells/earthquake-spell", mode: "icon" },
  "26000011": { folder: "home/spells/haste-spell", mode: "icon" },
  "26000016": { folder: "home/spells/clone-spell", mode: "icon" },
  "26000017": { folder: "home/spells/skeleton-spell", mode: "icon" },
  "26000028": { folder: "home/spells/bat-spell", mode: "icon" },
  "26000035": { folder: "home/spells/invisibility-spell", mode: "icon" },
  "26000053": { folder: "home/spells/recall-spell", mode: "icon" },
  "26000070": { folder: "home/spells/overgrowth-spell", mode: "icon" },
  "26000073": { folder: "home/spells/bag-of-frostmites", mode: "icon" },
  "26000098": { folder: "home/spells/revive-spell", mode: "icon" },
  "26000109": { folder: "home/spells/ice-block-spell", mode: "icon" },
  "26000120": { folder: "home/spells/totem-spell", mode: "icon" },
  "26000123": { folder: "home/spells/angry-spell", mode: "icon" },
  "26000153": { folder: "home/spells/heroic-spell", mode: "icon" },
  "28000000": { folder: "home/heroes/barbarian-king", mode: "icon" },
  "28000001": { folder: "home/heroes/archer-queen", mode: "icon" },
  "28000002": { folder: "home/heroes/grand-warden", mode: "icon" },
  "28000003": { folder: "builder/heroes/battle-machine", mode: "icon" },
  "28000004": { folder: "home/heroes/royal-champion", mode: "icon" },
  "28000005": { folder: "builder/heroes/battle-copter", mode: "icon" },
  "28000006": { folder: "home/heroes/minion-prince", mode: "icon" },
  "28000007": { folder: "home/heroes/dragon-duke", mode: "icon" },
  "73000000": { folder: "home/pets/lassi", mode: "icon" },
  "73000001": { folder: "home/pets/mighty-yak", mode: "icon" },
  "73000002": { folder: "home/pets/electro-owl", mode: "icon" },
  "73000003": { folder: "home/pets/unicorn", mode: "icon" },
  "73000004": { folder: "home/pets/phoenix", mode: "icon" },
  "73000007": { folder: "home/pets/poison-lizard", mode: "icon" },
  "73000008": { folder: "home/pets/diggy", mode: "icon" },
  "73000009": { folder: "home/pets/frosty", mode: "icon" },
  "73000010": { folder: "home/pets/spirit-fox", mode: "icon" },
  "73000011": { folder: "home/pets/angry-jelly", mode: "icon" },
  "73000016": { folder: "home/pets/sneezy", mode: "icon" },
  "73000017": { folder: "home/pets/greedy-raven", mode: "icon" },
  "90000000": { folder: "home/hero-equipment/barbarian-puppet", mode: "icon" },
  "90000001": { folder: "home/hero-equipment/rage-vial", mode: "icon" },
  "90000002": { folder: "home/hero-equipment/archer-puppet", mode: "icon" },
  "90000003": { folder: "home/hero-equipment/invisibility-vial", mode: "icon" },
  "90000004": { folder: "home/hero-equipment/eternal-tome", mode: "icon" },
  "90000005": { folder: "home/hero-equipment/life-gem", mode: "icon" },
  "90000006": { folder: "home/hero-equipment/seeking-shield", mode: "icon" },
  "90000007": { folder: "home/hero-equipment/royal-gem", mode: "icon" },
  "90000008": { folder: "home/hero-equipment/earthquake-boots", mode: "icon" },
  "90000009": { folder: "home/hero-equipment/hog-rider-puppet", mode: "icon" },
  "90000010": { folder: "home/hero-equipment/giant-gauntlet", mode: "icon" },
  "90000011": { folder: "home/hero-equipment/vampstache", mode: "icon" },
  "90000012": { folder: "home/hero-equipment/haste-vial", mode: "icon" },
  "90000013": { folder: "home/hero-equipment/rocket-spear", mode: "icon" },
  "90000014": { folder: "home/hero-equipment/spiky-ball", mode: "icon" },
  "90000015": { folder: "home/hero-equipment/frozen-arrow", mode: "icon" },
  "90000016": { folder: "home/hero-equipment/electro-fangs", mode: "icon" },
  "90000017": { folder: "home/hero-equipment/giant-arrow", mode: "icon" },
  "90000019": { folder: "home/hero-equipment/heroic-torch", mode: "icon" },
  "90000020": { folder: "home/hero-equipment/healer-puppet", mode: "icon" },
  "90000022": { folder: "home/hero-equipment/fireball", mode: "icon" },
  "90000024": { folder: "home/hero-equipment/rage-gem", mode: "icon" },
  "90000032": { folder: "home/hero-equipment/snake-bracelet", mode: "icon" },
  "90000034": { folder: "home/hero-equipment/healing-tome", mode: "icon" },
  "90000035": { folder: "home/hero-equipment/dark-crown", mode: "icon" },
  "90000039": { folder: "home/hero-equipment/magic-mirror", mode: "icon" },
  "90000040": { folder: "home/hero-equipment/electro-boots", mode: "icon" },
  "90000041": { folder: "home/hero-equipment/lavaloon-puppet", mode: "icon" },
  "90000042": { folder: "home/hero-equipment/henchmen-puppet", mode: "icon" },
  "90000043": { folder: "home/hero-equipment/dark-orb", mode: "icon" },
  "90000044": { folder: "home/hero-equipment/metal-pants", mode: "icon" },
  "90000047": { folder: "home/hero-equipment/noble-iron", mode: "icon" },
  "90000048": { folder: "home/hero-equipment/action-figure", mode: "icon" },
  "90000049": { folder: "home/hero-equipment/meteor-staff", mode: "icon" },
  "90000050": { folder: "home/hero-equipment/frost-flake", mode: "icon" },
  "90000051": { folder: "home/hero-equipment/stick-horse", mode: "icon" },
  "90000052": { folder: "home/hero-equipment/fire-heart", mode: "icon" },
  "90000053": { folder: "home/hero-equipment/rocket-backpack", mode: "icon" },
  "90000056": { folder: "home/hero-equipment/stun-blaster", mode: "icon" },
  "90000057": { folder: "home/hero-equipment/flame-blower", mode: "icon" },
  "90000059": { folder: "home/hero-equipment/monolith-arrow", mode: "icon" },
  "90000060": { folder: "home/hero-equipment/revenge-deck", mode: "icon" },
  "90000061": { folder: "home/hero-equipment/portal-pendant", mode: "icon" },
  "93000000": { folder: "home/other/helpers/builders-apprentice", mode: "normal" },
  "93000001": { folder: "home/other/helpers/lab-assistant", mode: "normal" },
  "93000002": { folder: "home/other/helpers/prospector", mode: "normal" },
  "107000000": { folder: "home/guardians/longshot", mode: "icon" },
  "107000001": { folder: "home/guardians/smasher", mode: "icon" },
  "107000008": { folder: "home/guardians/logger", mode: "icon" }
};
var LEVEL_SECTIONS = /* @__PURE__ */ new Set(["buildings", "buildings2", "traps", "traps2"]);
var GEARED_UP_IDS = /* @__PURE__ */ new Set([1000008, 1000009, 1000013]);
function encodePath(path) {
  return path.split("/").map((segment) => encodeURIComponent(segment)).join("/");
}
__name(encodePath, "encodePath");
function squareImageUrl(value, size = 512) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    let source = new URL(value.trim());
    if (source.protocol !== "https:" || !source.hostname || source.username || source.password) {
      return null;
    }
    const dimensionValue = Number(size);
    const dimension = Number.isFinite(dimensionValue) ? Math.max(64, Math.min(1024, Math.floor(dimensionValue))) : 512;
    const isNormalizedProxy = source.hostname.toLowerCase() === "wsrv.nl" && source.searchParams.get("fit") === "contain" && source.searchParams.get("w") === String(dimension) && source.searchParams.get("h") === String(dimension) && source.searchParams.get("cbg") === "00000000" && ["png", "gif", "webp"].includes(source.searchParams.get("output")) && (source.searchParams.get("output") === "png" || source.searchParams.get("n") === "-1");
    if (isNormalizedProxy) return source.toString();
    if (source.hostname.toLowerCase() === "wsrv.nl" && source.searchParams.has("url")) {
      const original = new URL(source.searchParams.get("url"));
      if (original.protocol !== "https:" || !original.hostname || original.username || original.password) return null;
      source = original;
    }
    const animatedFormat = /\.(gif|webp)$/i.exec(source.pathname)?.[1]?.toLowerCase() || "";
    const outputFormat = animatedFormat || "png";
    const proxy = new URL("https://wsrv.nl/");
    proxy.searchParams.set("url", source.toString());
    proxy.searchParams.set("w", String(dimension));
    proxy.searchParams.set("h", String(dimension));
    proxy.searchParams.set("fit", "contain");
    proxy.searchParams.set("cbg", "00000000");
    proxy.searchParams.set("output", outputFormat);
    if (animatedFormat) proxy.searchParams.set("n", "-1");
    return proxy.toString();
  } catch {
    return null;
  }
}
__name(squareImageUrl, "squareImageUrl");
function cocAssetUrl(dataId, sectionKey = "", level = 1, gearUp = false, townHallAppearance = "original") {
  const asset = COC_ASSET_MAP[String(dataId)];
  if (!asset) return null;
  if (Number(dataId) === 1000001 && Math.floor(Number(level) || 1) >= 19) {
    const appearance = String(townHallAppearance || "original").toLowerCase();
    return squareImageUrl(COC_TOWN_HALL_19_IMAGES[appearance] || COC_TOWN_HALL_19_IMAGES.original);
  }
  let assetPath;
  if (asset.mode === "normal") {
    assetPath = asset.folder + "/normal.png";
  } else if (asset.mode === "level" || LEVEL_SECTIONS.has(sectionKey)) {
    let imageLevel = Math.max(1, Math.floor(Number(level) || 1));
    if (Number(dataId) === 1000070 && sectionKey === "buildings") {
      imageLevel = Math.floor((imageLevel + 1) / 2) * 2 - 1;
    }
    const geared = Boolean(gearUp && sectionKey === "buildings" && GEARED_UP_IDS.has(Number(dataId)));
    const variant = geared ? "geared-up-normal" : "normal";
    assetPath = asset.folder + "/" + variant + "/level-" + imageLevel + ".png";
  } else {
    assetPath = asset.folder + "/icon.png";
  }
  return squareImageUrl(COC_IMAGE_ROOT + encodePath(assetPath));
}
__name(cocAssetUrl, "cocAssetUrl");

// src/coc_icon_registry.js
var COC_CATALOG_BY_ID = new Map(
  COC_CATALOG.map((entry) => [String(entry.id), entry])
);
function normalizeDataId(value) {
  const raw = value && typeof value === "object" ? value.id : value;
  if (typeof raw === "number") {
    return Number.isSafeInteger(raw) && raw > 0 ? String(raw) : null;
  }
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const normalized = trimmed.replace(/^0+(?=\d)/, "");
  return normalized === "0" ? null : normalized;
}
__name(normalizeDataId, "normalizeDataId");
function getCocCatalogEntry(dataId) {
  const normalizedId = normalizeDataId(dataId);
  return normalizedId ? COC_CATALOG_BY_ID.get(normalizedId) ?? null : null;
}
__name(getCocCatalogEntry, "getCocCatalogEntry");
function getCocIconPresentation(dataId, options = {}) {
  const entry = getCocCatalogEntry(dataId);
  if (!entry) return null;
  const asset = COC_ASSET_MAP[String(entry.id)];
  if (!asset) return null;
  const requestedLevel = Number(options?.level);
  const safeLevel = Number.isFinite(requestedLevel) ? Math.max(1, Math.min(entry.maxLevel, Math.floor(requestedLevel))) : 1;
  const isEnglish = String(options?.language || "").toLowerCase().startsWith("en");
  const sectionKey = asset.mode === "level" ? entry.category === "trap" ? "traps" : "buildings" : "";
  const iconUrl2 = cocAssetUrl(
    entry.id,
    sectionKey,
    safeLevel,
    Boolean(options?.gearUp),
    options?.townHallAppearance
  );
  if (!iconUrl2) return null;
  return Object.freeze({
    id: entry.id,
    name: isEnglish ? entry.en : entry.name,
    nameVi: entry.name,
    nameEn: entry.en,
    slug: entry.slug,
    base: entry.base,
    category: entry.category,
    maxLevel: entry.maxLevel,
    assetMode: asset.mode,
    imageLevel: asset.mode === "level" ? safeLevel : null,
    iconUrl: iconUrl2
  });
}
__name(getCocIconPresentation, "getCocIconPresentation");
function getCocIconUrl(dataId, options = {}) {
  return getCocIconPresentation(dataId, options)?.iconUrl ?? null;
}
__name(getCocIconUrl, "getCocIconUrl");

// src/coc_menu_icons.js
var COC_MENU_ICON_IDS = Object.freeze({
  clan_search: 1000014,
  clan_info: 1000014,
  clan_members: 4e6,
  clan_war: 28e6,
  cwl_group: 28000004,
  cwl_war: 28e6,
  clan_track: 1000014,
  clan_untrack: 1000014,
  clan_tracking_list: 1000014,
  rank_players: 1000001,
  rank_clans: 1000014,
  rank_builder_players: 1000034,
  rank_builder_clans: 1000034,
  league_list: 1000071,
  league_seasons: 1000007,
  clan_labels: 1000014,
  player_labels: 4e6
});
function getCocMenuIconUrl(actionId, language = "vi") {
  const dataId = COC_MENU_ICON_IDS[String(actionId || "")];
  return dataId ? getCocIconUrl(dataId, { language }) : null;
}
__name(getCocMenuIconUrl, "getCocMenuIconUrl");

// src/coc_component_layout.js
var COC_COMPONENT_TYPES = Object.freeze({
  ACTION_ROW: 1,
  BUTTON: 2,
  SECTION: 9,
  TEXT_DISPLAY: 10,
  THUMBNAIL: 11,
  MEDIA_GALLERY: 12,
  FILE: 13,
  SEPARATOR: 14,
  CONTAINER: 17
});
var COC_COMPONENTS_V2_FLAG = 1 << 15;
var COC_EPHEMERAL_FLAG = 1 << 6;
var COC_MAX_COMPONENTS = 40;
function getCocDeferredEditFlags(flags) {
  const parsed = Number(flags);
  return Number.isSafeInteger(parsed) && (parsed & COC_COMPONENTS_V2_FLAG) !== 0 ? COC_COMPONENTS_V2_FLAG : null;
}
__name(getCocDeferredEditFlags, "getCocDeferredEditFlags");
var COC_MAX_TEXT_CHARACTERS = 4e3;
var MAX_THUMBNAIL_DESCRIPTION = 1024;
var CONTAINER_CHILD_TYPES = /* @__PURE__ */ new Set([
  COC_COMPONENT_TYPES.ACTION_ROW,
  COC_COMPONENT_TYPES.TEXT_DISPLAY,
  COC_COMPONENT_TYPES.SECTION,
  COC_COMPONENT_TYPES.MEDIA_GALLERY,
  COC_COMPONENT_TYPES.FILE,
  COC_COMPONENT_TYPES.SEPARATOR
]);
var TOP_LEVEL_TYPES = /* @__PURE__ */ new Set([
  ...CONTAINER_CHILD_TYPES,
  COC_COMPONENT_TYPES.CONTAINER
]);
function boundedInteger(value, fallback, minimum, maximum) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, Math.floor(parsed)));
}
__name(boundedInteger, "boundedInteger");
function clipText(value, maxLength) {
  const text = String(value ?? "").trim();
  if (text.length <= maxLength) return text;
  return text.slice(0, Math.max(0, maxLength - 1)) + "\u2026";
}
__name(clipText, "clipText");
function isComponent(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) && Number.isInteger(value.type));
}
__name(isComponent, "isComponent");
function countCocComponents(component) {
  if (!isComponent(component)) return 0;
  let count = 1;
  if (Array.isArray(component.components)) {
    for (const child of component.components) count += countCocComponents(child);
  }
  if (component.accessory) count += countCocComponents(component.accessory);
  return count;
}
__name(countCocComponents, "countCocComponents");
function countCocTextCharacters(component) {
  if (!isComponent(component)) return 0;
  let count = component.type === COC_COMPONENT_TYPES.TEXT_DISPLAY ? String(component.content ?? "").length : 0;
  if (Array.isArray(component.components)) {
    for (const child of component.components) count += countCocTextCharacters(child);
  }
  if (component.accessory) count += countCocTextCharacters(component.accessory);
  return count;
}
__name(countCocTextCharacters, "countCocTextCharacters");
function buildCocTextDisplay(content) {
  const text = String(content ?? "").trim();
  if (!text) return null;
  if (text.length > COC_MAX_TEXT_CHARACTERS) {
    throw new RangeError("A Text Display cannot exceed 4000 characters.");
  }
  return { type: COC_COMPONENT_TYPES.TEXT_DISPLAY, content: text };
}
__name(buildCocTextDisplay, "buildCocTextDisplay");
function buildCocIconSection({
  content,
  title,
  description,
  iconUrl: iconUrl2,
  altText
} = {}) {
  const textContent = typeof content === "string" ? content.trim() : [
    title ? "**" + String(title).trim() + "**" : "",
    description ? String(description).trim() : ""
  ].filter(Boolean).join("\n");
  const text = buildCocTextDisplay(textContent);
  if (!text) return null;
  const safeUrl = squareImageUrl(iconUrl2, 160);
  if (!safeUrl) return text;
  const thumbnailDescription = clipText(altText || title || "Clash of Clans", MAX_THUMBNAIL_DESCRIPTION);
  return {
    type: COC_COMPONENT_TYPES.SECTION,
    components: [text],
    accessory: {
      type: COC_COMPONENT_TYPES.THUMBNAIL,
      media: { url: safeUrl },
      ...thumbnailDescription ? { description: thumbnailDescription } : {}
    }
  };
}
__name(buildCocIconSection, "buildCocIconSection");
function buildCocV2EmbedComponents(embed) {
  if (!embed || typeof embed !== "object" || Array.isArray(embed)) return [];
  const blocks = [];
  const authorName = String(embed.author?.name || "").trim();
  const title = String(embed.title || "").trim();
  const description = String(embed.description || "").trim();
  if (authorName) blocks.push("**" + authorName + "**");
  if (title) blocks.push("**" + title + "**");
  if (description) blocks.push(description);
  for (const field2 of Array.isArray(embed.fields) ? embed.fields : []) {
    const name = String(field2?.name || "").trim();
    const value = String(field2?.value || "").trim();
    if (name || value) blocks.push([name ? "**" + name + "**" : "", value].filter(Boolean).join("\n"));
  }
  const footer = String(embed.footer?.text || "").trim();
  if (footer) blocks.push("*" + footer + "*");
  const content = blocks.filter(Boolean).join("\n\n").trim();
  if (!content) return [];
  const chunkLimit = COC_MAX_TEXT_CHARACTERS - 100;
  const chunks = [];
  let remaining = content;
  while (remaining.length > chunkLimit) {
    const newline = remaining.lastIndexOf("\n", chunkLimit);
    const splitAt = newline >= Math.floor(chunkLimit * 0.6) ? newline : chunkLimit;
    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) chunks.push(remaining);
  const altText = String(title || authorName || "Clash of Clans").slice(0, MAX_THUMBNAIL_DESCRIPTION);
  const thumbnailUrl = embed.thumbnail?.url || embed.image?.url || "";
  return chunks.map((chunk, index) => buildCocIconSection({
    content: chunk,
    iconUrl: index === 0 ? thumbnailUrl : "",
    altText
  })).filter(Boolean);
}
__name(buildCocV2EmbedComponents, "buildCocV2EmbedComponents");
function buildCocContainer(components, options = {}) {
  const children = (Array.isArray(components) ? components : []).filter(
    (component) => isComponent(component) && CONTAINER_CHILD_TYPES.has(component.type)
  );
  if (!children.length) return null;
  const container = {
    type: COC_COMPONENT_TYPES.CONTAINER,
    components: children.slice()
  };
  const accentColor = Number(options.accentColor);
  if (Number.isInteger(accentColor) && accentColor >= 0 && accentColor <= 16777215) {
    container.accent_color = accentColor;
  }
  if (options.spoiler === true) container.spoiler = true;
  return container;
}
__name(buildCocContainer, "buildCocContainer");
function paginateCocComponents(components, options = {}) {
  const maxComponents = boundedInteger(
    options.maxComponents,
    COC_MAX_COMPONENTS,
    1,
    COC_MAX_COMPONENTS
  );
  const reservedComponents = boundedInteger(
    options.reservedComponents,
    0,
    0,
    COC_MAX_COMPONENTS
  );
  const maxTextCharacters = boundedInteger(
    options.maxTextCharacters,
    COC_MAX_TEXT_CHARACTERS,
    1,
    COC_MAX_TEXT_CHARACTERS
  );
  const componentBudget = maxComponents - reservedComponents;
  const pages = [];
  const overflow = [];
  let page = [];
  let pageComponents = 0;
  let pageTextCharacters = 0;
  for (const [index, component] of (Array.isArray(components) ? components : []).entries()) {
    if (!isComponent(component)) {
      overflow.push({ index, reason: "invalid_component" });
      continue;
    }
    const componentCount = countCocComponents(component);
    const textCharacters = countCocTextCharacters(component);
    if (componentCount > componentBudget) {
      overflow.push({ index, reason: "component_limit" });
      continue;
    }
    if (textCharacters > maxTextCharacters) {
      overflow.push({ index, reason: "text_limit" });
      continue;
    }
    const exceedsPage = page.length > 0 && (pageComponents + componentCount > componentBudget || pageTextCharacters + textCharacters > maxTextCharacters);
    if (exceedsPage) {
      pages.push(page);
      page = [];
      pageComponents = 0;
      pageTextCharacters = 0;
    }
    page.push(component);
    pageComponents += componentCount;
    pageTextCharacters += textCharacters;
  }
  if (page.length) pages.push(page);
  return { pages, overflow };
}
__name(paginateCocComponents, "paginateCocComponents");
function buildCocV2MessagePayload(components, options = {}) {
  if (!Array.isArray(components) || components.length === 0) {
    throw new TypeError("A Components V2 message requires at least one component.");
  }
  if (components.some(
    (component) => !isComponent(component) || !TOP_LEVEL_TYPES.has(component.type)
  )) {
    throw new TypeError("The message contains a component that is not valid at the top level.");
  }
  const componentCount = components.reduce(
    (total, component) => total + countCocComponents(component),
    0
  );
  if (componentCount > COC_MAX_COMPONENTS) {
    throw new RangeError("A Discord message cannot exceed 40 total components.");
  }
  const textCharacters = components.reduce(
    (total, component) => total + countCocTextCharacters(component),
    0
  );
  if (textCharacters > COC_MAX_TEXT_CHARACTERS) {
    throw new RangeError("A Discord message cannot exceed 4000 Text Display characters.");
  }
  const flags = COC_COMPONENTS_V2_FLAG | (options.ephemeral === false ? 0 : COC_EPHEMERAL_FLAG);
  const allowedMentions = options.allowedMentions && typeof options.allowedMentions === "object" && !Array.isArray(options.allowedMentions) ? options.allowedMentions : { parse: [] };
  return {
    flags,
    components: components.slice(),
    allowed_mentions: allowedMentions
  };
}
__name(buildCocV2MessagePayload, "buildCocV2MessagePayload");

// src/player_leaguehistory_helpers.js
var isRecord4 = /* @__PURE__ */ __name((value) => Boolean(value && typeof value === "object" && !Array.isArray(value)), "isRecord");
function finiteNumber(value) {
  if (value === void 0 || value === null || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) ? number2 : null;
}
__name(finiteNumber, "finiteNumber");
function localizedName(value) {
  if (typeof value === "string") return value.trim();
  if (isRecord4(value)) {
    for (const candidate of [value.name, value.localizedName, value.en, value.vi]) {
      if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    }
  }
  return "";
}
__name(localizedName, "localizedName");
function iconUrl(value) {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}
__name(iconUrl, "iconUrl");
function normalizeTierCatalogue(value) {
  const source = Array.isArray(value) ? value : Array.isArray(value?.items) ? value.items : [];
  const tiers = /* @__PURE__ */ new Map();
  for (const tier of source.filter(isRecord4)) {
    const id = finiteNumber(tier.id ?? tier.leagueTierId);
    if (id === null) continue;
    const icons = isRecord4(tier.iconUrls) ? tier.iconUrls : {};
    tiers.set(id, {
      id,
      name: localizedName(tier.name) || "League Tier " + id,
      iconUrl: iconUrl(icons.medium ?? icons.small ?? icons.large)
    });
  }
  return tiers;
}
__name(normalizeTierCatalogue, "normalizeTierCatalogue");
function sumField(items, field2) {
  const values = items.map((item) => item[field2]).filter((value) => value !== null);
  return values.length ? values.reduce((total, value) => total + value, 0) : null;
}
__name(sumField, "sumField");
function buildPlayerLeagueHistoryReport(response, tierCatalogue = []) {
  const source = Array.isArray(response) ? response : Array.isArray(response?.items) ? response.items : [];
  const tiers = normalizeTierCatalogue(tierCatalogue);
  const items = source.filter(isRecord4).map((raw, index) => {
    const tierObject = isRecord4(raw.leagueTier) ? raw.leagueTier : isRecord4(raw.league) ? raw.league : {};
    const leagueTierId = finiteNumber(raw.leagueTierId ?? tierObject.id);
    const catalogTier = leagueTierId === null ? null : tiers.get(leagueTierId);
    const tierName = localizedName(tierObject.name) || catalogTier?.name || (leagueTierId === null ? "" : "League Tier " + leagueTierId);
    const icons = isRecord4(tierObject.iconUrls) ? tierObject.iconUrls : {};
    return {
      index: index + 1,
      seasonId: raw.leagueSeasonId ?? raw.seasonId ?? raw.id ?? null,
      leagueTierId,
      leagueName: tierName,
      leagueIconUrl: iconUrl(icons.medium ?? icons.small ?? icons.large) || catalogTier?.iconUrl || "",
      leagueTrophies: finiteNumber(raw.leagueTrophies ?? raw.trophies),
      placement: finiteNumber(raw.placement ?? raw.rank),
      attackWins: finiteNumber(raw.attackWins),
      attackLosses: finiteNumber(raw.attackLosses),
      attackStars: finiteNumber(raw.attackStars),
      defenseWins: finiteNumber(raw.defenseWins),
      defenseLosses: finiteNumber(raw.defenseLosses),
      defenseStars: finiteNumber(raw.defenseStars),
      maxBattles: finiteNumber(raw.maxBattles)
    };
  });
  const knownPlacements = items.map((item) => item.placement).filter((value) => value !== null && value > 0);
  const knownTrophies = items.map((item) => item.leagueTrophies).filter((value) => value !== null);
  const attackWins = sumField(items, "attackWins");
  const attackLosses = sumField(items, "attackLosses");
  const attackBattles = attackWins === null && attackLosses === null ? null : (attackWins || 0) + (attackLosses || 0);
  return {
    items,
    summary: {
      seasons: items.length,
      bestPlacement: knownPlacements.length ? Math.min(...knownPlacements) : null,
      peakTrophies: knownTrophies.length ? Math.max(...knownTrophies) : null,
      attackWins,
      attackLosses,
      attackStars: sumField(items, "attackStars"),
      defenseWins: sumField(items, "defenseWins"),
      defenseLosses: sumField(items, "defenseLosses"),
      defenseStars: sumField(items, "defenseStars"),
      attackWinRate: attackBattles > 0 ? Number(((attackWins || 0) / attackBattles * 100).toFixed(1)) : null
    }
  };
}
__name(buildPlayerLeagueHistoryReport, "buildPlayerLeagueHistoryReport");

// src/player_localization.js
var ACHIEVEMENT_TEXT = Object.freeze({
  "keep your account safe!": ["B\u1EA3o v\u1EC7 t\xE0i kho\u1EA3n", "Li\xEAn k\u1EBFt ng\xF4i l\xE0ng v\u1EDBi Supercell ID."],
  "bigger & better": ["L\u1EDBn h\u01A1n v\xE0 t\u1ED1t h\u01A1n", "N\xE2ng c\u1EA5p Nh\xE0 ch\xEDnh."],
  "discover new troops": ["Kh\xE1m ph\xE1 qu\xE2n m\u1EDBi", "N\xE2ng c\u1EA5p Doanh tr\u1EA1i."],
  "bigger coffers": ["Kho ch\u1EE9a l\u1EDBn h\u01A1n", "\u0110\u1EA1t c\u1EA5p Kho v\xE0ng cao nh\u1EA5t."],
  "gold grab": ["S\u0103n v\xE0ng", "T\u1ED5ng l\u01B0\u1EE3ng v\xE0ng c\u01B0\u1EDBp \u0111\u01B0\u1EE3c."],
  "elixir escapade": ["Thu th\u1EADp tinh ch\u1EA5t", "T\u1ED5ng l\u01B0\u1EE3ng tinh ch\u1EA5t c\u01B0\u1EDBp \u0111\u01B0\u1EE3c."],
  "heroic heist": ["V\u1EE5 c\u01B0\u1EDBp h\u1EAFc ti\xEAn", "T\u1ED5ng l\u01B0\u1EE3ng h\u1EAFc ti\xEAn c\u01B0\u1EDBp \u0111\u01B0\u1EE3c."],
  "nice and tidy": ["G\u1ECDn g\xE0ng s\u1EA1ch s\u1EBD", "T\u1ED5ng s\u1ED1 ch\u01B0\u1EDBng ng\u1EA1i v\u1EADt \u0111\xE3 lo\u1EA1i b\u1ECF."],
  "empire builder": ["Ng\u01B0\u1EDDi x\xE2y d\u1EF1ng \u0111\u1EBF ch\u1EBF", "N\xE2ng c\u1EA5p Th\xE0nh bang h\u1ED9i."],
  "clan war wealth": ["Kho b\xE1u chi\u1EBFn tranh", "T\u1ED5ng l\u01B0\u1EE3ng v\xE0ng thu t\u1EEB Kho b\u1EA1c."],
  "friend in need": ["B\u1EA1n b\xE8 l\xFAc kh\xF3 kh\u0103n", "T\u1ED5ng s\u1EE9c ch\u1EE9a qu\xE2n \u0111\xE3 vi\u1EC7n tr\u1EE3."],
  "sharing is caring": ["S\u1EBB chia y\xEAu th\u01B0\u01A1ng", "T\u1ED5ng s\u1EE9c ch\u1EE9a th\u1EA7n ch\xFA \u0111\xE3 vi\u1EC7n tr\u1EE3."],
  "siege sharer": ["Ng\u01B0\u1EDDi chia s\u1EBB m\xE1y c\xF4ng th\xE0nh", "T\u1ED5ng s\u1ED1 M\xE1y c\xF4ng th\xE0nh \u0111\xE3 vi\u1EC7n tr\u1EE3."],
  "war hero": ["Anh h\xF9ng chi\u1EBFn tranh", "T\u1ED5ng s\u1ED1 sao \u0111\u1EA1t \u0111\u01B0\u1EE3c trong Chi\u1EBFn tranh bang h\u1ED9i."],
  "war league legend": ["Huy\u1EC1n tho\u1EA1i Chi\u1EBFn tranh Li\xEAn minh", "S\u1ED1 sao \u0111\u1EA1t \u0111\u01B0\u1EE3c trong Chi\u1EBFn tranh Li\xEAn minh."],
  "games champion": ["Nh\xE0 v\xF4 \u0111\u1ECBch Tr\xF2 ch\u01A1i bang h\u1ED9i", "T\u1ED5ng \u0111i\u1EC3m \u0111\u1EA1t \u0111\u01B0\u1EE3c trong Tr\xF2 ch\u01A1i bang h\u1ED9i."],
  "unbreakable": ["B\u1EA5t kh\u1EA3 chi\u1EBFn b\u1EA1i", "T\u1ED5ng s\u1ED1 tr\u1EADn ph\xF2ng th\u1EE7 th\u1EAFng trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "sweet victory!": ["Chi\u1EBFn th\u1EAFng ng\u1ECDt ng\xE0o", "S\u1ED1 c\xFAp cao nh\u1EA5t \u0111\u1EA1t \u0111\u01B0\u1EE3c."],
  "conqueror": ["Ng\u01B0\u1EDDi chinh ph\u1EE5c", "T\u1ED5ng s\u1ED1 tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i \u0111\xE3 th\u1EAFng."],
  "league all-star": ["Ng\xF4i sao gi\u1EA3i \u0111\u1EA5u", "Gi\u1EA3i \u0111\u1EA5u c\xFAp cao nh\u1EA5t t\u1EEBng \u0111\u1EA1t \u0111\u01B0\u1EE3c."],
  "league all-star (obsolete)": ["Ng\xF4i sao gi\u1EA3i \u0111\u1EA5u (\u0111\xE3 l\u1ED7i th\u1EDDi)", "Gi\u1EA3i \u0111\u1EA5u c\xFAp cao nh\u1EA5t t\u1EEBng \u0111\u1EA1t \u0111\u01B0\u1EE3c."],
  "league follower": ["Ng\u01B0\u1EDDi theo \u0111u\u1ED5i gi\u1EA3i \u0111\u1EA5u", "B\u1EADc gi\u1EA3i \u0111\u1EA5u cao nh\u1EA5t t\u1EEBng \u0111\u1EA1t \u0111\u01B0\u1EE3c."],
  "league enthusiast": ["Ng\u01B0\u1EDDi \u0111am m\xEA gi\u1EA3i \u0111\u1EA5u", "B\u1EADc gi\u1EA3i \u0111\u1EA5u cao nh\u1EA5t t\u1EEBng \u0111\u1EA1t \u0111\u01B0\u1EE3c."],
  "league superfan": ["Ng\u01B0\u1EDDi h\xE2m m\u1ED9 cu\u1ED3ng nhi\u1EC7t gi\u1EA3i \u0111\u1EA5u", "B\u1EADc gi\u1EA3i \u0111\u1EA5u cao nh\u1EA5t t\u1EEBng \u0111\u1EA1t \u0111\u01B0\u1EE3c."],
  "league fanatic": ["Ng\u01B0\u1EDDi cu\u1ED3ng nhi\u1EC7t gi\u1EA3i \u0111\u1EA5u", "B\u1EADc gi\u1EA3i \u0111\u1EA5u cao nh\u1EA5t t\u1EEBng \u0111\u1EA1t \u0111\u01B0\u1EE3c."],
  "league master": ["B\u1EADc th\u1EA7y gi\u1EA3i \u0111\u1EA5u", "B\u1EADc gi\u1EA3i \u0111\u1EA5u cao nh\u1EA5t t\u1EEBng \u0111\u1EA1t \u0111\u01B0\u1EE3c."],
  "humiliator": ["K\u1EBB \xE1p \u0111\u1EA3o", "T\u1ED5ng s\u1ED1 Nh\xE0 ch\xEDnh b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "not so easy this time": ["L\u1EA7n n\xE0y kh\xF4ng d\u1EC5 d\xE0ng", "T\u1ED5ng s\u1ED1 Nh\xE0 ch\xEDnh c\xF3 v\u0169 kh\xED b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "union buster": ["K\u1EBB ph\xE1 h\u1EE7y l\u1EC1u th\u1EE3 x\xE2y", "T\u1ED5ng s\u1ED1 L\u1EC1u th\u1EE3 x\xE2y b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "bust this!": ["Ph\xE1 tan m\u1EE5c ti\xEAu", "T\u1ED5ng s\u1ED1 L\u1EC1u th\u1EE3 x\xE2y c\xF3 v\u0169 kh\xED b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "wall buster": ["K\u1EBB ph\xE1 t\u01B0\u1EDDng", "T\u1ED5ng s\u1ED1 T\u01B0\u1EDDng b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "mortar mauler": ["K\u1EBB nghi\u1EC1n n\xE1t C\u1ED1i", "T\u1ED5ng s\u1ED1 C\u1ED1i b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "x-bow exterminator": ["K\u1EBB di\u1EC7t N\u1ECF X", "T\u1ED5ng s\u1ED1 N\u1ECF X b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "firefighter": ["Ng\u01B0\u1EDDi d\u1EADp l\u1EEDa", "T\u1ED5ng s\u1ED1 Th\xE1p Inferno b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "anti-artillery": ["Kh\u1EAFc tinh ph\xE1o binh", "T\u1ED5ng s\u1ED1 Ph\xE1o \u0110\u1EA1i b\xE0ng v\xE0 Ph\xE1o Inferno b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "shattered and scattered": ["Tan t\xE1c v\xE0 ph\xE2n t\xE1n", "T\u1ED5ng s\u1ED1 Th\xE1p Ph\xE1o ph\xE2n t\xE1n b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "counterspell": ["Kh\u1EAFc ch\u1EBF th\u1EA7n ch\xFA", "T\u1ED5ng s\u1ED1 Th\xE1p Th\u1EA7n ch\xFA b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "monolith masher": ["K\u1EBB nghi\u1EC1n n\xE1t Monolith", "T\u1ED5ng s\u1ED1 Monolith b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "multi-archer tower terminator": ["K\u1EBB h\u1EE7y di\u1EC7t Th\xE1p cung li\xEAn thanh", "T\u1ED5ng s\u1ED1 Th\xE1p cung li\xEAn thanh b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "ricochet cannon crusher": ["K\u1EBB nghi\u1EC1n n\xE1t \u0110\u1EA1i b\xE1c d\u1ED9i", "T\u1ED5ng s\u1ED1 \u0110\u1EA1i b\xE1c d\u1ED9i b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "firespitter finisher": ["K\u1EBB k\u1EBFt li\u1EC5u Th\xE1p phun l\u1EEDa", "T\u1ED5ng s\u1ED1 Th\xE1p phun l\u1EEDa b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "multi-gear tower trampler": ["K\u1EBB nghi\u1EC1n n\xE1t Th\xE1p \u0111a c\u01A1 ch\u1EBF", "T\u1ED5ng s\u1ED1 Th\xE1p \u0111a c\u01A1 ch\u1EBF b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "crafter's nightmare": ["\xC1c m\u1ED9ng c\u1EE7a th\u1EE3 ch\u1EBF t\u1EA1o", "T\u1ED5ng s\u1ED1 c\xF4ng tr\xECnh ph\xF2ng th\u1EE7 \u0111\u01B0\u1EE3c ch\u1EBF t\u1EA1o \u0111\xE3 b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0111\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i."],
  "get those goblins!": ["T\xF3m l\u1EA5y l\u0169 Y\xEAu tinh!", "S\u1ED1 sao \u0111\u1EA1t \u0111\u01B0\u1EE3c trong Chi\u1EBFn d\u1ECBch ch\u01A1i \u0111\u01A1n."],
  "supercharger": ["Si\xEAu n\u1EA1p", "T\u1ED5ng s\u1ED1 l\u1EA7n t\u0103ng c\u01B0\u1EDDng c\xF4ng tr\xECnh."],
  "crafting connoisseur": ["Chuy\xEAn gia ch\u1EBF t\u1EA1o", "T\u1ED5ng s\u1ED1 l\u1EA7n n\xE2ng c\u1EA5p c\xF4ng tr\xECnh ph\xF2ng th\u1EE7 \u0111\u01B0\u1EE3c ch\u1EBF t\u1EA1o."],
  "get those other goblins!": ["T\xF3m th\xEAm l\u0169 Y\xEAu tinh!", "S\u1ED1 sao \u0111\u1EA1t \u0111\u01B0\u1EE3c trong Chi\u1EBFn d\u1ECBch ch\u01A1i \u0111\u01A1n."],
  "get even more goblins!": ["T\xF3m th\xEAm nhi\u1EC1u Y\xEAu tinh n\u1EEFa!", "S\u1ED1 sao \u0111\u1EA1t \u0111\u01B0\u1EE3c trong Chi\u1EBFn d\u1ECBch ch\u01A1i \u0111\u01A1n."],
  "dragon slayer": ["K\u1EBB di\u1EC7t R\u1ED3ng kh\u1ED5ng l\u1ED3", "\u0110\xE1nh b\u1EA1i R\u1ED3ng kh\u1ED5ng l\u1ED3."],
  "ungrateful child": ["\u0110\u1EE9a tr\u1EBB v\xF4 \u01A1n", "\u0110\xE1nh b\u1EA1i M.O.M.M.A."],
  "superb work": ["L\xE0m vi\u1EC7c xu\u1EA5t s\u1EAFc", "S\u1ED1 l\u1EA7n t\u0103ng c\u01B0\u1EDDng Si\xEAu qu\xE2n."],
  "master engineering": ["B\u1EADc th\u1EA7y k\u1EF9 thu\u1EADt", "N\xE2ng c\u1EA5p Nh\xE0 th\u1EE3 x\xE2y."],
  "hidden treasures": ["Kho b\xE1u \u1EA9n gi\u1EA5u", "T\u1ED5ng s\u1ED1 c\xF4ng tr\xECnh \u0111\u01B0\u1EE3c x\xE2y d\u1EF1ng l\u1EA1i t\u1EA1i C\u0103n c\u1EE9 th\u1EE3 x\xE2y."],
  "high gear": ["T\u0103ng t\u1ED1c t\u1ED1i \u0111a", "T\u1ED5ng s\u1ED1 c\xF4ng tr\xECnh \u0111\u01B0\u1EE3c Th\u1EE3 x\xE2y c\u1EA3 t\u0103ng c\u1EA5p b\u1EB1ng c\u01A1 ch\u1EBF chuy\u1EC3n \u0111\u1ED5i."],
  "next generation model": ["M\u1EABu th\u1EBF h\u1EC7 m\u1EDBi", "N\xE2ng c\u1EA5p Doanh tr\u1EA1i c\u0103n c\u1EE9 th\u1EE3 x\xE2y."],
  "un-build it": ["Ph\xE1 h\u1EE7y Nh\xE0 th\u1EE3 x\xE2y", "T\u1ED5ng s\u1ED1 Nh\xE0 th\u1EE3 x\xE2y b\u1ECB ph\xE1 h\u1EE7y trong c\xE1c tr\u1EADn \u0110\u1ED1i \u0111\u1EA7u."],
  "champion builder": ["Nh\xE0 x\xE2y d\u1EF1ng v\xF4 \u0111\u1ECBch", "S\u1ED1 c\xFAp \u0110\u1ED1i \u0111\u1EA7u cao nh\u1EA5t \u0111\u1EA1t \u0111\u01B0\u1EE3c."],
  "aggressive capitalism": ["Ch\u1EE7 ngh\u0129a t\u01B0 b\u1EA3n quy\u1EBFt li\u1EC7t", "V\xE0ng Th\u1EE7 \u0111\xF4 c\u01B0\u1EDBp \u0111\u01B0\u1EE3c trong c\xE1c \u0111\u1EE3t \u0110\u1ED9t k\xEDch."],
  "most valuable clanmate": ["Th\xE0nh vi\xEAn bang h\u1ED9i gi\xE1 tr\u1ECB nh\u1EA5t", "V\xE0ng Th\u1EE7 \u0111\xF4 \u0111\xF3ng g\xF3p cho c\xE1c c\xF4ng tr\xECnh n\xE2ng c\u1EA5p t\u1EA1i Th\u1EE7 \u0111\xF4 bang h\u1ED9i."]
});
var LEAGUE_NAMES = Object.freeze({
  bronze: "Gi\u1EA3i \u0110\u1ED3ng",
  silver: "Gi\u1EA3i B\u1EA1c",
  gold: "Gi\u1EA3i V\xE0ng",
  crystal: "Gi\u1EA3i Pha l\xEA",
  master: "Gi\u1EA3i B\u1EADc th\u1EA7y",
  champion: "Gi\u1EA3i Qu\xE1n qu\xE2n",
  titan: "Gi\u1EA3i Titan",
  legend: "Gi\u1EA3i Huy\u1EC1n tho\u1EA1i",
  wood: "Gi\u1EA3i G\u1ED7",
  clay: "Gi\u1EA3i \u0110\u1EA5t s\xE9t",
  stone: "Gi\u1EA3i \u0110\xE1",
  copper: "Gi\u1EA3i \u0110\u1ED3ng",
  brass: "Gi\u1EA3i \u0110\u1ED3ng thau",
  iron: "Gi\u1EA3i S\u1EAFt",
  steel: "Gi\u1EA3i Th\xE9p",
  titanium: "Gi\u1EA3i Titan",
  platinum: "Gi\u1EA3i B\u1EA1ch kim",
  emerald: "Gi\u1EA3i Ng\u1ECDc l\u1EE5c b\u1EA3o",
  ruby: "Gi\u1EA3i H\u1ED3ng ng\u1ECDc",
  diamond: "Gi\u1EA3i Kim c\u01B0\u01A1ng"
});
var RESOURCE_NAMES = Object.freeze({
  gold: "V\xE0ng",
  elixir: "Tinh ch\u1EA5t",
  "dark elixir": "H\u1EAFc ti\xEAn",
  "capital gold": "V\xE0ng Th\u1EE7 \u0111\xF4",
  "builder gold": "V\xE0ng c\u0103n c\u1EE9 th\u1EE3 x\xE2y",
  "builder elixir": "Tinh ch\u1EA5t c\u0103n c\u1EE9 th\u1EE3 x\xE2y"
});
var BATTLE_TYPES = Object.freeze({
  multiplayer: "\u0110\xE1nh nhi\u1EC1u ng\u01B0\u1EDDi ch\u01A1i",
  ranked: "\u0110\xE1nh x\u1EBFp h\u1EA1ng",
  legend: "Gi\u1EA3i \u0111\u1EA5u Huy\u1EC1n tho\u1EA1i",
  war: "Chi\u1EBFn tranh bang h\u1ED9i",
  friendly: "Tr\u1EADn giao h\u1EEFu",
  challenge: "Th\u1EED th\xE1ch",
  builderbase: "C\u0103n c\u1EE9 th\u1EE3 x\xE2y",
  capitalraid: "\u0110\u1ED9t k\xEDch Th\u1EE7 \u0111\xF4",
  raidweekend: "\u0110\u1ED9t k\xEDch cu\u1ED1i tu\u1EA7n",
  versus: "\u0110\u1ED1i \u0111\u1EA7u"
});
var BATTLE_TYPES_EN = Object.freeze({
  multiplayer: "Multiplayer",
  ranked: "Ranked",
  legend: "Legend",
  war: "War",
  friendly: "Friendly",
  challenge: "Challenge",
  builderbase: "Builder Base",
  capitalraid: "Capital Raid",
  raidweekend: "Raid Weekend",
  versus: "Versus"
});
var PLAYER_HOUSE_ELEMENTS = Object.freeze({
  ground: "N\u1EC1n nh\xE0",
  roof: "M\xE1i nh\xE0",
  banner: "Bi\u1EC3u ng\u1EEF",
  scenery: "Phong c\u1EA3nh",
  decoration: "V\u1EADt trang tr\xED",
  flag: "L\xE1 c\u1EDD",
  display: "V\u1EADt tr\u01B0ng b\xE0y"
});
function normalizeText(value) {
  return String(value ?? "").trim().toLowerCase().replace(/[’‘]/g, "'");
}
__name(normalizeText, "normalizeText");
function achievementKey(name) {
  return normalizeText(name).replace(/\s+/g, " ");
}
__name(achievementKey, "achievementKey");
function localizePlayerLeagueName(value, language = "en") {
  const name = String(value ?? "").trim();
  if (!name || !/^vi(?:-|$)/i.test(String(language))) return name;
  const match = name.match(/^(.+?)\s+league(?:\s+(I{1,3}|IV|V|VI|VII|VIII))?$/i);
  if (match) {
    const base = LEAGUE_NAMES[match[1].trim().toLowerCase()];
    if (base) return base + (match[2] ? " " + match[2].toUpperCase() : "");
  }
  const tier = name.match(/^league\s+tier\s+(\d+)$/i);
  if (tier) return "B\u1EADc gi\u1EA3i \u0111\u1EA5u " + tier[1];
  return "Gi\u1EA3i \u0111\u1EA5u kh\xE1c";
}
__name(localizePlayerLeagueName, "localizePlayerLeagueName");
function localizePlayerBattleType(value, language = "en") {
  const raw = String(value ?? "").trim();
  const key = raw.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[\s_-]+/g, "").toLowerCase();
  if (!/^vi(?:-|$)/i.test(String(language))) return BATTLE_TYPES_EN[key] || raw || "Unknown mode";
  return BATTLE_TYPES[key] || "Ch\u1EBF \u0111\u1ED9 kh\xE1c";
}
__name(localizePlayerBattleType, "localizePlayerBattleType");
function localizePlayerResourceName(value, language = "en") {
  const raw = String(value ?? "").trim();
  if (!/^vi(?:-|$)/i.test(String(language))) return raw || "Resource";
  return RESOURCE_NAMES[normalizeText(raw)] || "T\xE0i nguy\xEAn kh\xE1c";
}
__name(localizePlayerResourceName, "localizePlayerResourceName");
function localizePlayerHouseElement(value, language = "en") {
  const raw = String(value ?? "").trim();
  if (!/^vi(?:-|$)/i.test(String(language)) || !raw) return raw;
  const match = raw.match(/^([a-z_-]+)(#\d+)?$/i);
  if (!match) return "V\u1EADt ph\u1EA9m nh\xE0 ng\u01B0\u1EDDi ch\u01A1i";
  const label = PLAYER_HOUSE_ELEMENTS[match[1].toLowerCase()] || "V\u1EADt ph\u1EA9m nh\xE0 ng\u01B0\u1EDDi ch\u01A1i";
  return label + (match[2] || "");
}
__name(localizePlayerHouseElement, "localizePlayerHouseElement");
function localizePlayerAchievementName(value, language = "en") {
  const raw = String(value ?? "").trim();
  if (!/^vi(?:-|$)/i.test(String(language))) return raw;
  return ACHIEVEMENT_TEXT[achievementKey(raw)]?.[0] || "Th\xE0nh t\u1EF1u kh\xE1c";
}
__name(localizePlayerAchievementName, "localizePlayerAchievementName");
function localizePlayerAchievementInfo(name, value, language = "en") {
  const raw = String(value ?? "").trim();
  if (!/^vi(?:-|$)/i.test(String(language))) return raw;
  return ACHIEVEMENT_TEXT[achievementKey(name)]?.[1] || (raw ? "M\xF4 t\u1EA3 th\xE0nh t\u1EF1u ch\u01B0a c\xF3 b\u1EA3n d\u1ECBch." : "");
}
__name(localizePlayerAchievementInfo, "localizePlayerAchievementInfo");
function localizePlayerAchievementCompletionInfo(name, value, language = "en") {
  const raw = String(value ?? "").trim();
  if (!/^vi(?:-|$)/i.test(String(language)) || !raw) return raw;
  const key = achievementKey(name);
  const normalized = normalizeText(raw);
  const known = {
    "join a clan": "Gia nh\u1EADp bang h\u1ED9i.",
    "contribute capital gold": "\u0110\xF3ng g\xF3p V\xE0ng Th\u1EE7 \u0111\xF4.",
    "slay the giant dragon": "\u0110\xE1nh b\u1EA1i R\u1ED3ng kh\u1ED5ng l\u1ED3.",
    "slay the m.o.m.m.a": "\u0110\xE1nh b\u1EA1i M.O.M.M.A.",
    "complete the single player campaign": "Ho\xE0n th\xE0nh Chi\u1EBFn d\u1ECBch ch\u01A1i \u0111\u01A1n."
  };
  if (known[normalized]) return known[normalized];
  const townHall = normalized.match(/(?:reach|upgrade to|upgrade).*town hall.*?level\s*(\d+)/i);
  if (townHall) return "\u0110\u1EA1t Nh\xE0 ch\xEDnh c\u1EA5p " + townHall[1] + ".";
  const builderHall = normalized.match(/(?:reach|upgrade to|upgrade).*builder hall.*?level\s*(\d+)/i);
  if (builderHall) return "\u0110\u1EA1t Nh\xE0 th\u1EE3 x\xE2y c\u1EA5p " + builderHall[1] + ".";
  if (ACHIEVEMENT_TEXT[key]) return "";
  return "";
}
__name(localizePlayerAchievementCompletionInfo, "localizePlayerAchievementCompletionInfo");

// src/clan_search_helpers.js
var aliases = {
  name: "name",
  ten: "name",
  minmembers: "minMembers",
  thanhvienmin: "minMembers",
  maxmembers: "maxMembers",
  thanhvienmax: "maxMembers",
  minclanlevel: "minClanLevel",
  level: "minClanLevel",
  capdo: "minClanLevel",
  minclanpoints: "minClanPoints",
  points: "minClanPoints",
  diembang: "minClanPoints",
  warfrequency: "warFrequency",
  war: "warFrequency",
  tanxuatwar: "warFrequency",
  labels: "labelIds",
  labelids: "labelIds",
  nhan: "labelIds",
  country: "country",
  quocgia: "country",
  location: "country",
  locationid: "locationId",
  location_id: "locationId"
};
var warFrequencies = /* @__PURE__ */ new Map([
  ["always", "always"],
  ["morethanonceperweek", "moreThanOncePerWeek"],
  ["onceperweek", "oncePerWeek"],
  ["lessthanonceperweek", "lessThanOncePerWeek"],
  ["never", "never"],
  ["unknown", "unknown"],
  ["any", "any"]
]);
function isVietnamese2(language) {
  return /^vi(?:-|$)/i.test(String(language || "vi"));
}
__name(isVietnamese2, "isVietnamese");
function localizedMessage(language, vietnamese, english) {
  return isVietnamese2(language) ? vietnamese : english;
}
__name(localizedMessage, "localizedMessage");
function parseInteger(value, key, min, max = Number.MAX_SAFE_INTEGER, language = "vi") {
  if (!/^\d+$/.test(String(value))) {
    throw new Error(localizedMessage(
      language,
      "Gi\xE1 tr\u1ECB b\u1ED9 l\u1ECDc " + key + " ph\u1EA3i l\xE0 s\u1ED1 nguy\xEAn kh\xF4ng \xE2m.",
      "Filter " + key + " must be a non-negative integer."
    ));
  }
  const number2 = Number(value);
  if (!Number.isSafeInteger(number2) || number2 < min || number2 > max) {
    throw new Error(localizedMessage(
      language,
      "Gi\xE1 tr\u1ECB b\u1ED9 l\u1ECDc " + key + " ph\u1EA3i n\u1EB1m trong kho\u1EA3ng " + min + " \u0111\u1EBFn " + max + ".",
      "Filter " + key + " must be between " + min + " and " + max + "."
    ));
  }
  return number2;
}
__name(parseInteger, "parseInteger");
function parseClanSearchInput(input, language = "vi") {
  const t = /* @__PURE__ */ __name((vi, en) => localizedMessage(language, vi, en), "t");
  const raw = String(input ?? "").trim();
  if (!raw) throw new Error(t(
    "Nh\u1EADp t\xEAn bang h\u1ED9i ho\u1EB7c \xEDt nh\u1EA5t m\u1ED9t b\u1ED9 l\u1ECDc API h\u1ED7 tr\u1EE3.",
    "Enter a clan name or at least one supported API filter."
  ));
  const filters = {};
  let name = "";
  let hasBareName = false;
  const seen = /* @__PURE__ */ new Set();
  const parts = raw.split(/[;\n]+/).map((value) => value.trim()).filter(Boolean);
  for (const part of parts) {
    const split = part.indexOf("=");
    if (split < 0) {
      if (hasBareName || seen.has("name")) throw new Error(t(
        "Ch\u1EC9 nh\u1EADp m\u1ED9t t\xEAn bang h\u1ED9i kh\xF4ng k\xE8m d\u1EA5u '='.",
        "Enter only one bare clan name without an '=' sign."
      ));
      name = part;
      hasBareName = true;
      continue;
    }
    const key = part.slice(0, split).trim().toLowerCase().replace(/[\s_-]/g, "");
    const value = part.slice(split + 1).trim();
    const mapped = aliases[key];
    if (!mapped) {
      throw new Error(t(
        "B\u1ED9 l\u1ECDc '" + key + "' ch\u01B0a \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3. D\xF9ng name, country, locationId, minMembers, maxMembers, minClanLevel, minClanPoints, warFrequency ho\u1EB7c labels.",
        "Unsupported filter '" + key + "'. Use name, country, locationId, minMembers, maxMembers, minClanLevel, minClanPoints, warFrequency or labels."
      ));
    }
    if (!value) throw new Error(t(
      "B\u1ED9 l\u1ECDc '" + key + "' \u0111ang \u0111\u1EC3 tr\u1ED1ng.",
      "Filter '" + key + "' cannot be empty."
    ));
    if (seen.has(mapped) || mapped === "name" && hasBareName) {
      throw new Error(t(
        "B\u1ED9 l\u1ECDc '" + mapped + "' \u0111ang b\u1ECB nh\u1EADp l\u1EB7p.",
        "Filter '" + mapped + "' was provided more than once."
      ));
    }
    seen.add(mapped);
    if (mapped === "name") name = value;
    else filters[mapped] = value;
  }
  if (name) {
    const searchableCharacters = name.replace(/\*/g, "").trim();
    if (searchableCharacters.length < 3) {
      throw new Error(t(
        "T\xEAn bang h\u1ED9i c\u1EA7n \xEDt nh\u1EA5t 3 k\xFD t\u1EF1 (kh\xF4ng t\xEDnh d\u1EA5u *).",
        "Clan names must contain at least 3 characters (excluding *)."
      ));
    }
    if (name.length > 100) throw new Error(t(
      "T\xEAn t\xECm ki\u1EBFm qu\xE1 d\xE0i; t\u1ED1i \u0111a 100 k\xFD t\u1EF1.",
      "The search name is too long; the maximum is 100 characters."
    ));
  }
  if (filters.country && filters.locationId) {
    throw new Error(t(
      "Ch\u1EC9 d\xF9ng country ho\u1EB7c locationId, kh\xF4ng nh\u1EADp \u0111\u1ED3ng th\u1EDDi c\u1EA3 hai.",
      "Use either country or locationId, not both."
    ));
  }
  if (filters.country && filters.country.length > 100) {
    throw new Error(t(
      "T\xEAn qu\u1ED1c gia/khu v\u1EF1c qu\xE1 d\xE0i.",
      "The country or location name is too long."
    ));
  }
  const params = new URLSearchParams();
  if (name) params.set("name", name);
  if (filters.minMembers !== void 0) {
    params.set("minMembers", String(parseInteger(filters.minMembers, "minMembers", 0, 50, language)));
  }
  if (filters.maxMembers !== void 0) {
    params.set("maxMembers", String(parseInteger(filters.maxMembers, "maxMembers", 0, 50, language)));
  }
  if (filters.minMembers !== void 0 && filters.maxMembers !== void 0 && Number(filters.minMembers) > Number(filters.maxMembers)) {
    throw new Error(t(
      "minMembers kh\xF4ng \u0111\u01B0\u1EE3c l\u1EDBn h\u01A1n maxMembers.",
      "minMembers cannot be greater than maxMembers."
    ));
  }
  if (filters.minClanLevel !== void 0) {
    params.set("minClanLevel", String(parseInteger(filters.minClanLevel, "minClanLevel", 0, 100, language)));
  }
  if (filters.minClanPoints !== void 0) {
    params.set("minClanPoints", String(parseInteger(filters.minClanPoints, "minClanPoints", 0, 2147483647, language)));
  }
  if (filters.warFrequency !== void 0) {
    const key = String(filters.warFrequency).replace(/[\s_-]/g, "").toLowerCase();
    const value = warFrequencies.get(key);
    if (!value) {
      throw new Error(t(
        "warFrequency h\u1EE3p l\u1EC7: always, moreThanOncePerWeek, oncePerWeek, lessThanOncePerWeek, never, unknown ho\u1EB7c any.",
        "Valid warFrequency values: always, moreThanOncePerWeek, oncePerWeek, lessThanOncePerWeek, never, unknown or any."
      ));
    }
    filters.warFrequency = value;
    params.set("warFrequency", value);
  }
  if (filters.labelIds !== void 0) {
    const values = String(filters.labelIds).split(",").map((value) => value.trim());
    if (!values.length || values.some((value) => !/^\d{1,12}$/.test(value))) {
      throw new Error(t(
        "labelIds ph\u1EA3i l\xE0 danh s\xE1ch ID nh\xE3n d\u1EA1ng s\u1ED1, ph\xE2n c\xE1ch b\u1EB1ng d\u1EA5u ph\u1EA9y.",
        "labelIds must be a comma-separated list of numeric label IDs."
      ));
    }
    const ids = [...new Set(values)];
    if (ids.length > 25) throw new Error(t(
      "Ch\u1EC9 \u0111\u01B0\u1EE3c l\u1ECDc t\u1ED1i \u0111a 25 Label ID m\u1ED7i l\u1EA7n.",
      "A maximum of 25 label IDs can be filtered at once."
    ));
    filters.labelIds = ids.join(",");
    params.set("labelIds", filters.labelIds);
  }
  if (filters.locationId !== void 0) {
    const locationId = String(filters.locationId).trim();
    if (!/^(?:global|\d{1,12})$/i.test(locationId)) {
      throw new Error(t(
        "locationId ph\u1EA3i l\xE0 m\xE3 s\u1ED1 khu v\u1EF1c ho\u1EB7c global.",
        "locationId must be a numeric location ID or global."
      ));
    }
    filters.locationId = locationId.toLowerCase() === "global" ? "global" : locationId;
    params.set("locationId", filters.locationId);
  }
  if (!params.toString()) {
    throw new Error(t(
      "C\u1EA7n \xEDt nh\u1EA5t t\xEAn bang h\u1ED9i ho\u1EB7c m\u1ED9t b\u1ED9 l\u1ECDc API h\u1ED7 tr\u1EE3.",
      "Provide at least a clan name or one supported API filter."
    ));
  }
  return { name, filters, params };
}
__name(parseClanSearchInput, "parseClanSearchInput");

// src/player_battlelog_helpers.js
var isRecord5 = /* @__PURE__ */ __name((value) => Boolean(value && typeof value === "object" && !Array.isArray(value)), "isRecord");
function finiteNumber2(value) {
  if (value === void 0 || value === null || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) ? number2 : null;
}
__name(finiteNumber2, "finiteNumber");
function normalizeResources(value) {
  const source = Array.isArray(value) ? value : isRecord5(value) ? Object.entries(value).map(([name, amount]) => ({ name, amount })) : [];
  return source.filter(isRecord5).map((item) => ({
    name: String(item.name ?? item.resource ?? item.type ?? "Resource").trim() || "Resource",
    amount: finiteNumber2(item.amount ?? item.value)
  })).filter((item) => item.amount !== null);
}
__name(normalizeResources, "normalizeResources");
function normalizeBattleEntry(entry, index) {
  const raw = isRecord5(entry) ? entry : {};
  return {
    index: index + 1,
    battleType: typeof raw.battleType === "string" ? raw.battleType.trim() : "",
    attack: typeof raw.attack === "boolean" ? raw.attack : null,
    timestamp: typeof (raw.battleTimestamp ?? raw.timestamp) === "string" ? String(raw.battleTimestamp ?? raw.timestamp) : "",
    opponentName: typeof raw.opponentName === "string" ? raw.opponentName.trim() : "",
    opponentPlayerTag: typeof raw.opponentPlayerTag === "string" ? raw.opponentPlayerTag.trim() : "",
    opponentTownHallLevel: finiteNumber2(raw.opponentTownHallLevel),
    stars: finiteNumber2(raw.stars),
    destructionPercentage: finiteNumber2(raw.destructionPercentage),
    durationSeconds: finiteNumber2(raw.battleTime ?? raw.duration ?? raw.battleTimeSeconds),
    lootedResources: normalizeResources(raw.lootedResources),
    extraLootedResources: normalizeResources(raw.extraLootedResources),
    availableLoot: normalizeResources(raw.availableLoot),
    armyShareCode: typeof raw.armyShareCode === "string" ? raw.armyShareCode.trim() : ""
  };
}
__name(normalizeBattleEntry, "normalizeBattleEntry");
function average(values) {
  const known = values.filter((value) => value !== null && Number.isFinite(value));
  return known.length ? Number((known.reduce((total, value) => total + value, 0) / known.length).toFixed(1)) : null;
}
__name(average, "average");
function aggregateResources(entries, field2) {
  const totals = /* @__PURE__ */ new Map();
  for (const entry of entries) {
    for (const resource of entry[field2]) {
      const key = resource.name.toLowerCase();
      const current = totals.get(key);
      if (current) current.amount += resource.amount;
      else totals.set(key, { name: resource.name, amount: resource.amount });
    }
  }
  return [...totals.values()].sort((a, b) => a.name.localeCompare(b.name));
}
__name(aggregateResources, "aggregateResources");
function buildPlayerBattleLogReport(response) {
  const source = Array.isArray(response) ? response : Array.isArray(response?.items) ? response.items : [];
  const items = source.filter(isRecord5).map(normalizeBattleEntry);
  const attacks = items.filter((item) => item.attack === true);
  const defenses = items.filter((item) => item.attack === false);
  return {
    items,
    summary: {
      total: items.length,
      attacks: attacks.length,
      defenses: defenses.length,
      unknownDirection: items.length - attacks.length - defenses.length,
      threeStarAttacks: attacks.filter((item) => item.stars !== null && item.stars >= 3).length,
      averageAttackStars: average(attacks.map((item) => item.stars)),
      averageAttackDestruction: average(attacks.map((item) => item.destructionPercentage)),
      lootedResources: aggregateResources(attacks, "lootedResources"),
      extraLootedResources: aggregateResources(attacks, "extraLootedResources")
    }
  };
}
__name(buildPlayerBattleLogReport, "buildPlayerBattleLogReport");

// src/clan_members_helpers.js
function isRecord6(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord6, "isRecord");
function numberOrNull3(value) {
  if (value === void 0 || value === null || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) ? number2 : null;
}
__name(numberOrNull3, "numberOrNull");
function safeText2(value, fallback = "\u2014", maxLength = 100) {
  if (typeof value !== "string") return fallback;
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized ? normalized.slice(0, maxLength) : fallback;
}
__name(safeText2, "safeText");
function localizedName2(value, language) {
  let raw = "";
  if (typeof value === "string") {
    raw = safeText2(value, "");
  } else if (isRecord6(value)) {
    const keys = language === "vi" ? ["vi", "localizedName", "en", "name"] : ["en", "localizedName", "name", "vi"];
    for (const key of keys) {
      const candidate = value[key];
      if (typeof candidate === "string" && candidate.trim()) {
        raw = safeText2(candidate, "");
        break;
      }
    }
    if (!raw) {
      const first = Object.values(value).find((item) => typeof item === "string" && item.trim());
      raw = first ? safeText2(first, "") : "";
    }
  }
  if (language !== "vi" || !raw || !/(?:^|\s)league(?:\s|$)|^league\s+tier\s+\d+$/i.test(raw)) {
    return raw;
  }
  const translated = localizePlayerLeagueName(raw, "vi");
  return translated === "Gi\u1EA3i \u0111\u1EA5u kh\xE1c" ? raw : translated;
}
__name(localizedName2, "localizedName");
function normalizeRole(value) {
  const key = String(value || "").replace(/[^a-z]/gi, "").toLowerCase();
  if (key === "leader") return "leader";
  if (key === "coleader") return "coLeader";
  if (key === "admin" || key === "elder") return "elder";
  if (key === "member") return "member";
  return "unknown";
}
__name(normalizeRole, "normalizeRole");
function roleLabel(role, language) {
  const labels = {
    leader: language === "vi" ? "Ch\u1EE7 h\u1ED9i" : "Leader",
    coLeader: language === "vi" ? "\u0110\u1ED3ng ch\u1EE7" : "Co-leader",
    elder: language === "vi" ? "Tr\u01B0\u1EDFng l\xE3o" : "Elder",
    member: language === "vi" ? "Th\xE0nh vi\xEAn" : "Member",
    unknown: language === "vi" ? "Ch\u01B0a r\xF5 vai tr\xF2" : "Unknown role"
  };
  return labels[role] || labels.unknown;
}
__name(roleLabel, "roleLabel");
function buildClanMembersReport(clan, memberResult, language = "vi") {
  const source = isRecord6(clan) ? clan : {};
  const rawItems = Array.isArray(memberResult) ? memberResult : Array.isArray(memberResult?.items) ? memberResult.items : [];
  const members = rawItems.filter(isRecord6).map((item, index) => {
    const tag = safeText2(item.tag, "", 20).toUpperCase();
    const clanRank = numberOrNull3(item.clanRank ?? item.rank);
    const previousClanRank = numberOrNull3(item.previousClanRank ?? item.previousRank);
    const role = normalizeRole(item.role);
    return {
      originalIndex: index,
      tag,
      selectable: /^#[0289PYLQGRJCUV]{3,15}$/i.test(tag),
      name: safeText2(item.name, "\u2014", 80),
      role,
      roleLabel: roleLabel(role, language),
      clanRank,
      previousClanRank,
      townHallLevel: numberOrNull3(item.townHallLevel),
      expLevel: numberOrNull3(item.expLevel),
      trophies: numberOrNull3(item.trophies),
      builderBaseTrophies: numberOrNull3(item.builderBaseTrophies ?? item.versusTrophies),
      donations: numberOrNull3(item.donations),
      donationsReceived: numberOrNull3(item.donationsReceived),
      leagueName: localizedName2(item.league?.name ?? item.leagueTier?.name, language),
      builderBaseLeagueName: localizedName2(item.builderBaseLeague?.name, language)
    };
  }).sort((a, b) => {
    if (a.clanRank !== null && b.clanRank !== null && a.clanRank !== b.clanRank) {
      return a.clanRank - b.clanRank;
    }
    if (a.clanRank !== null && b.clanRank === null) return -1;
    if (a.clanRank === null && b.clanRank !== null) return 1;
    return a.originalIndex - b.originalIndex;
  });
  const roleCounts = { leader: 0, coLeader: 0, elder: 0, member: 0, unknown: 0 };
  const townHallCounts = /* @__PURE__ */ new Map();
  const sumField2 = /* @__PURE__ */ __name((key) => {
    const values = members.map((member) => member[key]).filter((value) => value !== null);
    return {
      total: values.length ? values.reduce((sum, value) => sum + value, 0) : null,
      knownCount: values.length
    };
  }, "sumField");
  for (const member of members) {
    roleCounts[member.role] += 1;
    if (member.townHallLevel !== null) {
      townHallCounts.set(member.townHallLevel, (townHallCounts.get(member.townHallLevel) || 0) + 1);
    }
  }
  const trophyValues = members.map((member) => member.trophies).filter((value) => value !== null);
  const donations = sumField2("donations");
  const donationsReceived = sumField2("donationsReceived");
  const topDonors = members.filter((member) => member.donations !== null).slice().sort((a, b) => b.donations - a.donations || (a.clanRank ?? Number.MAX_SAFE_INTEGER) - (b.clanRank ?? Number.MAX_SAFE_INTEGER)).slice(0, 3).map((member) => ({
    name: member.name,
    tag: member.tag,
    donations: member.donations,
    clanRank: member.clanRank
  }));
  return {
    pageSize: 9,
    count: members.length,
    declaredCount: numberOrNull3(source.members),
    selectableCount: members.filter((member) => member.selectable).length,
    members,
    summary: {
      roleCounts,
      townHallDistribution: [...townHallCounts.entries()].map(([level, count]) => ({ level, count })).sort((a, b) => b.level - a.level),
      averageTrophies: trophyValues.length ? Math.round(trophyValues.reduce((sum, value) => sum + value, 0) / trophyValues.length) : null,
      trophyKnownCount: trophyValues.length,
      donations,
      donationsReceived,
      topDonors
    }
  };
}
__name(buildClanMembersReport, "buildClanMembersReport");

// src/clan_currentwar_helpers.js
function isRecord7(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord7, "isRecord");
function numberOrNull4(value) {
  if (value === void 0 || value === null || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) ? number2 : null;
}
__name(numberOrNull4, "numberOrNull");
function normalizeTag3(value) {
  const tag = String(value || "").replace(/^%23/i, "#").toUpperCase();
  return /^#[0289PYLQGRJCUV]{3,15}$/.test(tag) ? tag : null;
}
__name(normalizeTag3, "normalizeTag");
function normalizeWarState(value) {
  const raw = String(value || "").trim();
  const key = raw.replace(/[_\s-]/g, "").toLowerCase();
  const states = {
    notinwar: "notInWar",
    preparation: "preparation",
    inwar: "inWar",
    war: "inWar",
    ended: "warEnded",
    warended: "warEnded",
    accessdenied: "accessDenied",
    clannotfound: "clanNotFound",
    inmatchmaking: "inMatchmaking",
    enterwar: "enterWar",
    matched: "matched"
  };
  return states[key] || raw || null;
}
__name(normalizeWarState, "normalizeWarState");
function normalizeWarAttack(attack, fallbackAttackerTag = null) {
  if (!isRecord7(attack)) return null;
  return {
    order: numberOrNull4(attack.order),
    attackerTag: normalizeTag3(attack.attackerTag) || fallbackAttackerTag,
    defenderTag: normalizeTag3(attack.defenderTag),
    stars: numberOrNull4(attack.stars),
    destructionPercentage: numberOrNull4(attack.destructionPercentage),
    duration: numberOrNull4(attack.duration)
  };
}
__name(normalizeWarAttack, "normalizeWarAttack");
function compareWarAttacks(a, b) {
  const stars = (b.stars ?? -1) - (a.stars ?? -1);
  if (stars) return stars;
  const destruction = (b.destructionPercentage ?? -1) - (a.destructionPercentage ?? -1);
  if (destruction) return destruction;
  const durationA = a.duration ?? Number.MAX_SAFE_INTEGER;
  const durationB = b.duration ?? Number.MAX_SAFE_INTEGER;
  if (durationA !== durationB) return durationA - durationB;
  return (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER);
}
__name(compareWarAttacks, "compareWarAttacks");
function buildWarSideReport(side, teamSize, attacksPerMember) {
  const source = isRecord7(side) ? side : {};
  const membersAvailable = Array.isArray(source.members);
  const members = (membersAvailable ? source.members : []).filter(isRecord7).map((member) => {
    const tag = normalizeTag3(member.tag);
    const attacksAvailable = Array.isArray(member.attacks);
    const attacks = (attacksAvailable ? member.attacks : []).map((attack) => normalizeWarAttack(attack, tag)).filter(Boolean).sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER));
    const bestOpponentAttack = normalizeWarAttack(member.bestOpponentAttack);
    const bestAttack = attacks.slice().sort(compareWarAttacks)[0] || null;
    const used = attacksAvailable ? attacks.length : null;
    return {
      name: String(member.name || "\u2014").slice(0, 80),
      tag,
      mapPosition: numberOrNull4(member.mapPosition),
      townhallLevel: numberOrNull4(member.townhallLevel),
      opponentAttacks: numberOrNull4(member.opponentAttacks),
      attacks,
      attacksAvailable,
      attackCount: used,
      attackLimit: attacksPerMember,
      attacksRemaining: used !== null && attacksPerMember !== null ? Math.max(0, attacksPerMember - used) : null,
      bestAttack,
      bestOpponentAttack
    };
  }).sort(
    (a, b) => (a.mapPosition ?? Number.MAX_SAFE_INTEGER) - (b.mapPosition ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name)
  );
  const listedAttacks = members.flatMap((member) => member.attacks);
  const allMemberAttacksAvailable = membersAvailable && members.every((member) => member.attacksAvailable);
  const explicitAttackCount = numberOrNull4(source.attacks);
  const attackCount = explicitAttackCount ?? (allMemberAttacksAvailable ? listedAttacks.length : null);
  const memberCount = membersAvailable ? members.length : null;
  const attackLimit = teamSize !== null && attacksPerMember !== null ? teamSize * attacksPerMember : null;
  const attacksRemaining = attackCount !== null && attackLimit !== null ? Math.max(0, attackLimit - attackCount) : null;
  const knownStars = listedAttacks.filter((attack) => attack.stars !== null);
  const knownDestruction = listedAttacks.filter((attack) => attack.destructionPercentage !== null);
  const topAttacks = listedAttacks.slice().sort(compareWarAttacks).slice(0, 3).map((attack) => ({
    ...attack,
    attackerName: members.find((member) => member.tag === attack.attackerTag)?.name || null,
    defenderName: null
  }));
  return {
    name: String(source.name || "\u2014").slice(0, 80),
    tag: normalizeTag3(source.tag),
    clanLevel: numberOrNull4(source.clanLevel),
    stars: numberOrNull4(source.stars),
    destructionPercentage: numberOrNull4(source.destructionPercentage),
    attacks: attackCount,
    attackLimit,
    attacksRemaining,
    expEarned: numberOrNull4(source.expEarned),
    memberCount,
    members,
    listedAttackCount: listedAttacks.length,
    threeStarAttacks: listedAttacks.filter((attack) => attack.stars === 3).length,
    averageAttackStars: knownStars.length ? knownStars.reduce((sum, attack) => sum + attack.stars, 0) / knownStars.length : null,
    averageAttackDestruction: knownDestruction.length ? knownDestruction.reduce((sum, attack) => sum + attack.destructionPercentage, 0) / knownDestruction.length : null,
    topAttacks
  };
}
__name(buildWarSideReport, "buildWarSideReport");
function buildCurrentWarReport(war, perspectiveTag) {
  const source = isRecord7(war) ? war : {};
  let clan = isRecord7(source.clan) ? source.clan : null;
  let opponent = isRecord7(source.opponent) ? source.opponent : null;
  const target = normalizeTag3(perspectiveTag);
  if (target && normalizeTag3(opponent?.tag) === target && normalizeTag3(clan?.tag) !== target) {
    [clan, opponent] = [opponent, clan];
  }
  const state = normalizeWarState(source.state);
  const teamSize = numberOrNull4(source.teamSize);
  const attacksPerMember = numberOrNull4(source.attacksPerMember);
  if (!clan || !opponent) {
    return {
      available: false,
      state,
      teamSize,
      attacksPerMember,
      preparationStartTime: source.preparationStartTime ?? null,
      startTime: source.startTime ?? null,
      endTime: source.endTime ?? null,
      battleModifier: typeof source.battleModifier === "string" ? source.battleModifier : null,
      warTag: normalizeTag3(source.tag)
    };
  }
  const own = buildWarSideReport(clan, teamSize, attacksPerMember);
  const other = buildWarSideReport(opponent, teamSize, attacksPerMember);
  const ended = state === "warEnded";
  let result = null;
  if (ended && own.stars !== null && other.stars !== null && own.destructionPercentage !== null && other.destructionPercentage !== null) {
    if (own.stars > other.stars || own.stars === other.stars && own.destructionPercentage > other.destructionPercentage) result = "win";
    else if (own.stars < other.stars || own.stars === other.stars && own.destructionPercentage < other.destructionPercentage) result = "lose";
    else result = "tie";
  }
  const attachDefenderNames = /* @__PURE__ */ __name((attacks, defenders) => attacks.map((attack) => ({
    ...attack,
    defenderName: defenders.find((member) => member.tag === attack.defenderTag)?.name || null
  })), "attachDefenderNames");
  own.topAttacks = attachDefenderNames(own.topAttacks, other.members);
  other.topAttacks = attachDefenderNames(other.topAttacks, own.members);
  return {
    available: true,
    state,
    teamSize,
    attacksPerMember,
    preparationStartTime: source.preparationStartTime ?? null,
    startTime: source.startTime ?? null,
    endTime: source.endTime ?? null,
    battleModifier: typeof source.battleModifier === "string" ? source.battleModifier : null,
    warTag: normalizeTag3(source.tag),
    clan: own,
    opponent: other,
    result
  };
}
__name(buildCurrentWarReport, "buildCurrentWarReport");

// src/ranking_helpers.js
function isRecord8(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord8, "isRecord");
function nonNegativeNumber2(value) {
  if (value === void 0 || value === null || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) && number2 >= 0 ? number2 : null;
}
__name(nonNegativeNumber2, "nonNegativeNumber");
function positiveRank(value) {
  const number2 = nonNegativeNumber2(value);
  return number2 !== null && Number.isInteger(number2) && number2 > 0 ? number2 : null;
}
__name(positiveRank, "positiveRank");
function safeText3(value, maxLength = 100) {
  if (typeof value !== "string") return null;
  const text = value.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
  return text ? text.slice(0, maxLength) : null;
}
__name(safeText3, "safeText");
function safeTag(value) {
  const tag = String(value || "").replace(/^%23/i, "#").toUpperCase();
  return /^#[0289PYLQGRJCUV]{3,15}$/.test(tag) ? tag : null;
}
__name(safeTag, "safeTag");
function safeBadge(value) {
  if (!isRecord8(value)) return null;
  for (const key of ["large", "medium", "small"]) {
    const candidate = safeText3(value[key], 500);
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" && url.hostname && !url.username && !url.password) {
        return url.toString();
      }
    } catch {
    }
  }
  return null;
}
__name(safeBadge, "safeBadge");
function normalizePlayerClan(value) {
  if (!isRecord8(value)) return null;
  return { name: safeText3(value.name, 80), tag: safeTag(value.tag), badgeUrl: safeBadge(value.badgeUrls) };
}
__name(normalizePlayerClan, "normalizePlayerClan");
function normalizeLeague(value) {
  if (!isRecord8(value)) return null;
  return { id: nonNegativeNumber2(value.id), name: safeText3(value.name, 80), iconUrl: safeBadge(value.iconUrls) };
}
__name(normalizeLeague, "normalizeLeague");
function normalizeBuilderBaseLeague(value) {
  if (!isRecord8(value)) return null;
  return { id: nonNegativeNumber2(value.id), name: safeText3(value.name, 80), iconUrl: safeBadge(value.iconUrls) };
}
__name(normalizeBuilderBaseLeague, "normalizeBuilderBaseLeague");
function normalizeLocation(value) {
  if (!isRecord8(value)) return null;
  return {
    id: nonNegativeNumber2(value.id),
    name: safeText3(value.name, 80),
    countryCode: safeText3(value.countryCode, 8)?.toUpperCase() || null,
    isCountry: typeof value.isCountry === "boolean" ? value.isCountry : null
  };
}
__name(normalizeLocation, "normalizeLocation");
function buildRankingReport(payload, kind) {
  if (!isRecord8(payload) || !["player", "clan", "builderPlayer", "builderClan", "capitalClan"].includes(kind)) return null;
  const items = (Array.isArray(payload.items) ? payload.items : []).filter(isRecord8).map((item) => {
    const common = {
      tag: safeTag(item.tag),
      name: safeText3(item.name, 80),
      rank: positiveRank(item.rank),
      previousRank: positiveRank(item.previousRank)
    };
    if (kind === "player") return {
      ...common,
      expLevel: nonNegativeNumber2(item.expLevel),
      trophies: nonNegativeNumber2(item.trophies),
      attackWins: nonNegativeNumber2(item.attackWins),
      defenseWins: nonNegativeNumber2(item.defenseWins),
      clan: normalizePlayerClan(item.clan),
      league: normalizeLeague(item.league)
    };
    if (kind === "builderPlayer") return {
      ...common,
      expLevel: nonNegativeNumber2(item.expLevel),
      builderBaseTrophies: nonNegativeNumber2(item.builderBaseTrophies),
      clan: normalizePlayerClan(item.clan),
      builderBaseLeague: normalizeBuilderBaseLeague(item.builderBaseLeague)
    };
    if (kind === "builderClan") return {
      ...common,
      clanLevel: nonNegativeNumber2(item.clanLevel),
      clanBuilderBasePoints: nonNegativeNumber2(item.clanBuilderBasePoints),
      members: nonNegativeNumber2(item.members),
      location: normalizeLocation(item.location),
      badgeUrl: safeBadge(item.badgeUrls)
    };
    if (kind === "capitalClan") return {
      ...common,
      clanLevel: nonNegativeNumber2(item.clanLevel),
      clanPoints: nonNegativeNumber2(item.clanPoints),
      clanCapitalPoints: nonNegativeNumber2(item.clanCapitalPoints),
      members: nonNegativeNumber2(item.members),
      location: normalizeLocation(item.location),
      badgeUrl: safeBadge(item.badgeUrls)
    };
    return {
      ...common,
      clanLevel: nonNegativeNumber2(item.clanLevel),
      clanPoints: nonNegativeNumber2(item.clanPoints),
      members: nonNegativeNumber2(item.members),
      location: normalizeLocation(item.location),
      badgeUrl: safeBadge(item.badgeUrls)
    };
  });
  const cursors = isRecord8(payload.paging?.cursors) ? payload.paging.cursors : {};
  return {
    kind,
    items,
    cursors: {
      after: normalizeRankingCursor(cursors.after),
      before: normalizeRankingCursor(cursors.before)
    }
  };
}
__name(buildRankingReport, "buildRankingReport");
function normalizeRankingCursor(value) {
  if (value === void 0 || value === null) return null;
  const cursor = String(value);
  if (!cursor || cursor.length > 50 || /[\u0000-\u001F\u007F]/.test(cursor)) return null;
  return cursor;
}
__name(normalizeRankingCursor, "normalizeRankingCursor");

// src/league_helpers.js
var LEGEND_LEAGUE_ID = "29000022";
function isRecord9(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord9, "isRecord");
function safeText4(value, maxLength = 100) {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).replace(/[\u0000-\u001F\u007F]/g, " ").trim();
  return text ? text.slice(0, maxLength) : null;
}
__name(safeText4, "safeText");
function safeTag2(value) {
  const tag = String(value || "").replace(/^%23/i, "#").toUpperCase();
  return /^#[0289PYLQGRJCUV]{3,15}$/.test(tag) ? tag : null;
}
__name(safeTag2, "safeTag");
function nonNegativeNumber3(value) {
  if (value === void 0 || value === null || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) && number2 >= 0 ? number2 : null;
}
__name(nonNegativeNumber3, "nonNegativeNumber");
function positiveRank2(value) {
  const number2 = nonNegativeNumber3(value);
  return number2 !== null && Number.isInteger(number2) && number2 > 0 ? number2 : null;
}
__name(positiveRank2, "positiveRank");
function normalizeBadgeUrl(value) {
  if (!isRecord9(value)) return null;
  for (const key of ["large", "medium", "small"]) {
    const candidate = safeText4(value[key], 500);
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" && url.hostname && !url.username && !url.password) {
        return url.toString();
      }
    } catch {
    }
  }
  return null;
}
__name(normalizeBadgeUrl, "normalizeBadgeUrl");
function normalizeClan(value) {
  if (!isRecord9(value)) return null;
  return {
    name: safeText4(value.name, 80),
    tag: safeTag2(value.tag),
    badgeUrl: normalizeBadgeUrl(value.badgeUrls)
  };
}
__name(normalizeClan, "normalizeClan");
function normalizeLeagueCursor(value) {
  if (value === void 0 || value === null) return null;
  const cursor = String(value);
  if (!cursor || cursor.length > 50 || /[\u0000-\u001F\u007F]/.test(cursor)) return null;
  return cursor;
}
__name(normalizeLeagueCursor, "normalizeLeagueCursor");
function buildLeagueSeasonListReport(payload) {
  if (!isRecord9(payload)) return null;
  const seen = /* @__PURE__ */ new Set();
  const items = (Array.isArray(payload.items) ? payload.items : []).filter(isRecord9).map((item) => ({
    id: safeText4(item.id, 24),
    name: safeText4(item.name, 80)
  })).filter((item) => item.id && /^[A-Za-z0-9._-]{1,24}$/.test(item.id)).filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  const cursors = isRecord9(payload.paging?.cursors) ? payload.paging.cursors : {};
  return {
    items,
    cursors: {
      after: normalizeLeagueCursor(cursors.after),
      before: normalizeLeagueCursor(cursors.before)
    }
  };
}
__name(buildLeagueSeasonListReport, "buildLeagueSeasonListReport");
function buildLeagueSeasonRankingReport(payload) {
  if (!isRecord9(payload)) return null;
  const items = (Array.isArray(payload.items) ? payload.items : []).filter(isRecord9).map((item) => ({
    tag: safeTag2(item.tag),
    name: safeText4(item.name, 80),
    rank: positiveRank2(item.rank),
    previousRank: positiveRank2(item.previousRank),
    expLevel: nonNegativeNumber3(item.expLevel),
    trophies: nonNegativeNumber3(item.trophies),
    attackWins: nonNegativeNumber3(item.attackWins),
    defenseWins: nonNegativeNumber3(item.defenseWins),
    clan: normalizeClan(item.clan)
  }));
  const cursors = isRecord9(payload.paging?.cursors) ? payload.paging.cursors : {};
  return {
    items,
    cursors: {
      after: normalizeLeagueCursor(cursors.after),
      before: normalizeLeagueCursor(cursors.before)
    }
  };
}
__name(buildLeagueSeasonRankingReport, "buildLeagueSeasonRankingReport");

// src/gold_pass_helpers.js
var DAY_MS = 24 * 60 * 60 * 1e3;
function parseApiDate(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const raw = value.trim();
  const compact = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:?\d{2})?$/.exec(raw);
  let normalized = raw;
  if (compact) {
    const [, year, month, day, hour, minute, second, fraction = "", zone = "Z"] = compact;
    const [y, m, d, h, min, s] = [year, month, day, hour, minute, second].map(Number);
    const calendarCheck = new Date(Date.UTC(y, m - 1, d, h, min, s));
    if (calendarCheck.getUTCFullYear() !== y || calendarCheck.getUTCMonth() !== m - 1 || calendarCheck.getUTCDate() !== d || calendarCheck.getUTCHours() !== h || calendarCheck.getUTCMinutes() !== min || calendarCheck.getUTCSeconds() !== s) return null;
    const offset = zone === "Z" ? "Z" : zone.includes(":") ? zone : zone.slice(0, 3) + ":" + zone.slice(3);
    normalized = year + "-" + month + "-" + day + "T" + hour + ":" + minute + ":" + second + (fraction ? "." + fraction.padEnd(3, "0") : "") + offset;
  }
  const timestamp = Date.parse(normalized);
  return Number.isFinite(timestamp) ? timestamp : null;
}
__name(parseApiDate, "parseApiDate");
function buildGoldPassReport(payload, now = Date.now()) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const startAt = parseApiDate(payload.startTime);
  const endAt = parseApiDate(payload.endTime);
  const currentTime = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  if (startAt === null || endAt === null || endAt <= startAt) {
    return {
      startAt,
      endAt,
      status: "unknown",
      totalMs: null,
      elapsedMs: null,
      remainingMs: null,
      remainingTarget: null,
      progressPercent: null
    };
  }
  const totalMs = endAt - startAt;
  if (currentTime < startAt) {
    return {
      startAt,
      endAt,
      status: "upcoming",
      totalMs,
      elapsedMs: 0,
      remainingMs: startAt - currentTime,
      remainingTarget: "start",
      progressPercent: 0
    };
  }
  if (currentTime >= endAt) {
    return {
      startAt,
      endAt,
      status: "ended",
      totalMs,
      elapsedMs: totalMs,
      remainingMs: 0,
      remainingTarget: null,
      progressPercent: 100
    };
  }
  const elapsedMs = currentTime - startAt;
  return {
    startAt,
    endAt,
    status: "active",
    totalMs,
    elapsedMs,
    remainingMs: endAt - currentTime,
    remainingTarget: "end",
    progressPercent: Math.max(0, Math.min(99, Math.floor(elapsedMs / totalMs * 100)))
  };
}
__name(buildGoldPassReport, "buildGoldPassReport");

// src/reference_localization.js
var LABEL_NAMES = Object.freeze({
  competitive: "C\u1EA1nh tranh",
  farming: "C\xE0y t\xE0i nguy\xEAn",
  friendly: "Giao h\u1EEFu",
  war: "Chi\u1EBFn tranh",
  "clan wars": "Chi\u1EBFn tranh bang h\u1ED9i",
  "clan war": "Chi\u1EBFn tranh bang h\u1ED9i",
  "clan war league": "Chi\u1EBFn tranh Li\xEAn minh",
  "war league": "Gi\u1EA3i Chi\u1EBFn tranh Li\xEAn minh",
  "trophy pushing": "\u0110ua c\xFAp",
  donations: "Cho qu\xE2n",
  donation: "Cho qu\xE2n",
  active: "Ho\u1EA1t \u0111\u1ED9ng",
  social: "Giao l\u01B0u",
  "clan games": "Tr\xF2 ch\u01A1i bang h\u1ED9i",
  "builder base": "C\u0103n c\u1EE9 th\u1EE3 x\xE2y",
  "clan capital": "Th\u1EE7 \u0111\xF4 bang h\u1ED9i",
  "family friendly": "Th\xE2n thi\u1EC7n v\u1EDBi gia \u0111\xECnh",
  adult: "Ng\u01B0\u1EDDi tr\u01B0\u1EDFng th\xE0nh",
  newbie: "Ng\u01B0\u1EDDi m\u1EDBi",
  international: "Qu\u1ED1c t\u1EBF",
  "english speaking": "S\u1EED d\u1EE5ng ti\u1EBFng Anh",
  fwa: "Chi\u1EBFn tranh n\xF4ng tr\u1EA1i (FWA)",
  "capital raids": "\u0110\u1ED9t k\xEDch Th\u1EE7 \u0111\xF4",
  "raid weekend": "\u0110\u1ED9t k\xEDch cu\u1ED1i tu\u1EA7n",
  "looking for members": "\u0110ang tuy\u1EC3n th\xE0nh vi\xEAn",
  "looking for clan": "\u0110ang t\xECm bang h\u1ED9i"
});
var LOCATION_NAMES = Object.freeze({
  international: "Qu\u1ED1c t\u1EBF",
  global: "To\xE0n c\u1EA7u",
  vietnam: "Vi\u1EC7t Nam",
  "united states": "Hoa K\u1EF3",
  "united states of america": "Hoa K\u1EF3",
  usa: "Hoa K\u1EF3",
  "united kingdom": "V\u01B0\u01A1ng qu\u1ED1c Anh",
  uk: "V\u01B0\u01A1ng qu\u1ED1c Anh",
  canada: "Canada",
  australia: "\xDAc",
  india: "\u1EA4n \u0110\u1ED9",
  japan: "Nh\u1EADt B\u1EA3n",
  "south korea": "H\xE0n Qu\u1ED1c",
  korea: "H\xE0n Qu\u1ED1c",
  germany: "\u0110\u1EE9c",
  france: "Ph\xE1p",
  spain: "T\xE2y Ban Nha",
  italy: "\xDD",
  brazil: "Brazil",
  mexico: "Mexico",
  turkey: "Th\u1ED5 Nh\u0129 K\u1EF3",
  china: "Trung Qu\u1ED1c",
  indonesia: "Indonesia",
  thailand: "Th\xE1i Lan",
  philippines: "Philippines",
  singapore: "Singapore",
  malaysia: "Malaysia",
  pakistan: "Pakistan",
  russia: "Nga",
  ukraine: "Ukraina",
  poland: "Ba Lan",
  netherlands: "H\xE0 Lan",
  sweden: "Th\u1EE5y \u0110i\u1EC3n",
  norway: "Na Uy",
  denmark: "\u0110an M\u1EA1ch",
  finland: "Ph\u1EA7n Lan",
  "saudi arabia": "\u1EA2 R\u1EADp X\xEA \xDAt",
  egypt: "Ai C\u1EADp",
  "south africa": "Nam Phi",
  europe: "Ch\xE2u \xC2u",
  asia: "Ch\xE2u \xC1",
  "north america": "B\u1EAFc M\u1EF9",
  "south america": "Nam M\u1EF9",
  oceania: "Ch\xE2u \u0110\u1EA1i D\u01B0\u01A1ng",
  africa: "Ch\xE2u Phi"
});
var COUNTRY_CODES = Object.freeze({
  VN: "Vi\u1EC7t Nam",
  US: "Hoa K\u1EF3",
  GB: "V\u01B0\u01A1ng qu\u1ED1c Anh",
  UK: "V\u01B0\u01A1ng qu\u1ED1c Anh",
  CA: "Canada",
  AU: "\xDAc",
  IN: "\u1EA4n \u0110\u1ED9",
  JP: "Nh\u1EADt B\u1EA3n",
  KR: "H\xE0n Qu\u1ED1c",
  DE: "\u0110\u1EE9c",
  FR: "Ph\xE1p",
  ES: "T\xE2y Ban Nha",
  IT: "\xDD",
  BR: "Brazil",
  MX: "Mexico",
  TR: "Th\u1ED5 Nh\u0129 K\u1EF3",
  CN: "Trung Qu\u1ED1c",
  ID: "Indonesia",
  TH: "Th\xE1i Lan",
  PH: "Philippines",
  SG: "Singapore",
  MY: "Malaysia",
  PK: "Pakistan",
  RU: "Nga",
  UA: "Ukraina",
  PL: "Ba Lan",
  NL: "H\xE0 Lan",
  SE: "Th\u1EE5y \u0110i\u1EC3n",
  NO: "Na Uy",
  DK: "\u0110an M\u1EA1ch",
  FI: "Ph\u1EA7n Lan",
  SA: "\u1EA2 R\u1EADp X\xEA \xDAt",
  EG: "Ai C\u1EADp",
  ZA: "Nam Phi"
});
function normalizeReferenceName(value) {
  return String(value || "").trim().toLowerCase().replace(/&/g, " and ").replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
__name(normalizeReferenceName, "normalizeReferenceName");
function isVietnamese3(language) {
  return /^vi(?:-|$)/i.test(String(language || "en"));
}
__name(isVietnamese3, "isVietnamese");
function localizeLabelName(value, id, language = "en") {
  const name = String(value || "").trim();
  if (!isVietnamese3(language)) return name || "Unknown label";
  if (/[À-ỹĐđ]/u.test(name)) return name;
  const normalized = normalizeReferenceName(name);
  if (LABEL_NAMES[normalized]) return LABEL_NAMES[normalized];
  const safeId = String(id || "").trim();
  return safeId && safeId !== "\u2014" ? "Nh\xE3n #" + safeId : "Nh\xE3n ch\u01B0a r\xF5";
}
__name(localizeLabelName, "localizeLabelName");
function localizeLocationName(value, countryCode = "", language = "en") {
  const name = String(value || "").trim();
  if (!isVietnamese3(language)) return name || "Unknown location";
  if (/[À-ỹĐđ]/u.test(name)) return name;
  const code = String(countryCode || "").trim().toUpperCase();
  if (COUNTRY_CODES[code]) return COUNTRY_CODES[code];
  const normalized = normalizeReferenceName(name);
  if (LOCATION_NAMES[normalized]) return LOCATION_NAMES[normalized];
  return code ? "Khu v\u1EF1c " + code : "Khu v\u1EF1c kh\xE1c";
}
__name(localizeLocationName, "localizeLocationName");

// src/label_helpers.js
function normalizeText2(value) {
  return typeof value === "string" ? value.trim() : "";
}
__name(normalizeText2, "normalizeText");
function normalizeLabelName(value) {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  for (const key of ["vi_VN", "vi", "en_US", "en", "name"]) {
    const candidate = normalizeText2(value[key]);
    if (candidate) return candidate;
  }
  for (const candidate of Object.values(value)) {
    const text = normalizeText2(candidate);
    if (text) return text;
  }
  return "";
}
__name(normalizeLabelName, "normalizeLabelName");
function normalizeLabelIconUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && url.hostname && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}
__name(normalizeLabelIconUrl, "normalizeLabelIconUrl");
function normalizeLabelItem(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  const rawId = item.id;
  const id = rawId === void 0 || rawId === null || String(rawId).trim() === "" ? "\u2014" : String(rawId).trim().slice(0, 32);
  const name = normalizeLabelName(item.name).slice(0, 100) || "\u2014";
  const icons = item.iconUrls && typeof item.iconUrls === "object" ? item.iconUrls : item.icon_urls && typeof item.icon_urls === "object" ? item.icon_urls : {};
  const iconUrl2 = ["medium", "small", "large"].map((key) => normalizeLabelIconUrl(icons[key])).find(Boolean) || "";
  return { id, name, iconUrl: iconUrl2 };
}
__name(normalizeLabelItem, "normalizeLabelItem");
function buildLabelReport(payload) {
  const sourceItems = Array.isArray(payload?.items) ? payload.items : [];
  const items = [];
  const seen = /* @__PURE__ */ new Set();
  for (const source of sourceItems) {
    const item = normalizeLabelItem(source);
    if (!item) continue;
    const key = item.id !== "\u2014" ? "id:" + item.id : "name:" + item.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
  }
  const cursors = payload?.paging?.cursors || payload?.paging || payload?.cursors || {};
  const normalizeCursor2 = /* @__PURE__ */ __name((value) => {
    if (typeof value !== "string") return "";
    const cursor = value.trim();
    return cursor && cursor.length <= 256 ? cursor : "";
  }, "normalizeCursor");
  return {
    items,
    cursors: {
      after: normalizeCursor2(cursors.after),
      before: normalizeCursor2(cursors.before)
    }
  };
}
__name(buildLabelReport, "buildLabelReport");
function createLabelCursorCustomId(kind, direction, cursor, page = 1) {
  if (!["clans", "players"].includes(kind) || !["after", "before"].includes(direction)) return "";
  if (typeof cursor !== "string" || !cursor.trim() || cursor.length > 256) return "";
  const pageNumber2 = Math.max(1, Math.min(9999, Math.floor(Number(page) || 1)));
  const customId = "coc_labels_page:" + kind + ":" + direction + ":" + encodeURIComponent(cursor) + ":" + pageNumber2;
  return customId.length <= 100 ? customId : "";
}
__name(createLabelCursorCustomId, "createLabelCursorCustomId");

// src/coc_api_views.js
function createCocApiViews(deps) {
  const {
    cocApi: cocApi2,
    tagPath: tagPath2,
    tr: tr2,
    isVietnamese: isVietnamese5,
    makeEmbed: makeEmbed2,
    responseEmbeds: responseEmbeds2,
    responseMessage: responseMessage2,
    fmt: fmt3,
    clanBadge: clanBadge2,
    translateWarState: translateWarState2,
    translateWarResult: translateWarResult2,
    translateRaidState: translateRaidState2,
    warResultColor: warResultColor2,
    inferWarResult: inferWarResult2,
    normalizeLookupName: normalizeLookupName2,
    appendBackCustomId: appendBackCustomId2
  } = deps;
  const numberText = /* @__PURE__ */ __name((value, interaction) => {
    if (value === void 0 || value === null || value === "") return "\u2014";
    const number2 = Number(value);
    return Number.isFinite(number2) ? number2.toLocaleString(isVietnamese5(interaction) ? "vi-VN" : "en-US") : String(value);
  }, "numberText");
  function dateText(value, interaction) {
    if (!value) return "\u2014";
    const raw = String(value);
    let date = null;
    const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/.exec(raw);
    if (match) {
      date = /* @__PURE__ */ new Date(match[1] + "-" + match[2] + "-" + match[3] + "T" + match[4] + ":" + match[5] + ":" + match[6] + "Z");
    } else date = new Date(raw);
    if (!Number.isFinite(date?.getTime?.())) return raw;
    return date.toLocaleString(isVietnamese5(interaction) ? "vi-VN" : "en-GB", {
      timeZone: "Asia/Ho_Chi_Minh"
    });
  }
  __name(dateText, "dateText");
  function durationText(value) {
    const seconds = Math.max(0, Math.floor(Number(value) || 0));
    return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  }
  __name(durationText, "durationText");
  function splitLines(lines, maxLength = 3500) {
    const chunks = [];
    let current = "";
    for (const raw of lines || []) {
      const line = String(raw ?? "");
      if (current && current.length + line.length + 1 > maxLength) {
        chunks.push(current);
        current = "";
      }
      if (line.length > maxLength) {
        if (current) chunks.push(current);
        for (let offset = 0; offset < line.length; offset += maxLength) {
          chunks.push(line.slice(offset, offset + maxLength));
        }
        current = "";
      } else current += (current ? "\n" : "") + line;
    }
    if (current) chunks.push(current);
    return chunks;
  }
  __name(splitLines, "splitLines");
  function paginateRows(rows, maxLength = 3200, maxRows = 25) {
    const pages = [];
    let page = [];
    let length = 0;
    for (const raw of rows || []) {
      const line = String(raw ?? "");
      if (page.length && (page.length >= maxRows || length + line.length + 1 > maxLength)) {
        pages.push(page);
        page = [];
        length = 0;
      }
      if (line.length > maxLength) {
        if (page.length) pages.push(page);
        for (let offset = 0; offset < line.length; offset += maxLength) {
          pages.push([line.slice(offset, offset + maxLength)]);
        }
        page = [];
        length = 0;
      } else {
        page.push(line);
        length += line.length + (page.length > 1 ? 1 : 0);
      }
    }
    if (page.length) pages.push(page);
    return pages;
  }
  __name(paginateRows, "paginateRows");
  function resourceText(items, interaction) {
    return (Array.isArray(items) ? items : []).map(
      (item) => String(item?.name || item?.resource || item?.type || "Resource") + " " + numberText(item?.amount ?? item?.value, interaction)
    ).join(" \u2022 ");
  }
  __name(resourceText, "resourceText");
  function attackText2(attacks, interaction, defenders = []) {
    if (!Array.isArray(attacks)) {
      return tr2(interaction, "Ch\u01B0a c\xF3 d\u1EEF li\u1EC7u \u0111\xF2n \u0111\xE1nh.", "Attack data unavailable.");
    }
    if (!attacks.length) return tr2(interaction, "Ch\u01B0a t\u1EA5n c\xF4ng", "No attack");
    return attacks.map((attack, index) => {
      const order = attack.order ?? index + 1;
      const targetName = defenders.find((member) => member.tag === attack.defenderTag)?.name;
      const target = targetName || attack.defenderTag;
      const duration = attack.duration === null ? "" : " " + durationText(attack.duration);
      return "#" + fmt3(order) + " " + fmt3(attack.stars) + "\u2605/" + fmt3(attack.destructionPercentage) + "%" + (target ? " \u2192 " + target : "") + duration;
    }).join(" \xB7 ");
  }
  __name(attackText2, "attackText");
  function warSideRows(side, interaction, opposingSide) {
    const vi = isVietnamese5(interaction);
    const defenders = Array.isArray(opposingSide?.members) ? opposingSide.members : [];
    const members = Array.isArray(side?.members) ? side.members : [];
    return members.map((member) => {
      const attackUsage = member.attackCount === null ? tr2(interaction, "L\u01B0\u1EE3t \u0111\xE1nh: ch\u01B0a r\xF5", "Attacks: unknown") : (vi ? "\u0110\xE3 \u0111\xE1nh " : "Used ") + fmt3(member.attackCount) + (member.attackLimit === null ? "" : "/" + fmt3(member.attackLimit));
      const remaining = member.attacksRemaining === null ? "" : " \u2022 " + (vi ? "C\xF2n " : "Remaining ") + fmt3(member.attacksRemaining);
      const defenseCount = member.opponentAttacks === null ? "" : (vi ? " \u2022 B\u1ECB \u0111\xE1nh " : " \u2022 Attacked ") + fmt3(member.opponentAttacks);
      const best = member.bestOpponentAttack ? (vi ? " \u2022 \u0110\xF2n nh\u1EADn t\u1ED1t nh\u1EA5t " : " \u2022 Best hit received ") + fmt3(member.bestOpponentAttack.stars) + "\u2605/" + fmt3(member.bestOpponentAttack.destructionPercentage) + "%" + (member.bestOpponentAttack.duration === null ? "" : " " + durationText(member.bestOpponentAttack.duration)) + (member.bestOpponentAttack.attackerTag ? " \u2022 " + member.bestOpponentAttack.attackerTag : "") : "";
      const townHall = member.townhallLevel === null ? "TH\u2014" : "TH" + fmt3(member.townhallLevel);
      const attacks = attackText2(member.attacksAvailable ? member.attacks : null, interaction, defenders);
      return fmt3(member.mapPosition) + ". " + townHall + " | " + member.name + " " + (member.tag || "") + " | " + attackUsage + remaining + defenseCount + best + "\n   " + attacks;
    });
  }
  __name(warSideRows, "warSideRows");
  function renderWarDetails(war, interaction, title, perspectiveTag, requestedPage = 0, pageContext = null) {
    const vi = isVietnamese5(interaction);
    const report = buildCurrentWarReport(war, perspectiveTag);
    if (!report.available) {
      const stateMessage = report.state === "notInWar" ? tr2(interaction, "Bang h\u1ED9i hi\u1EC7n kh\xF4ng tham gia chi\u1EBFn tranh.", "This clan is not currently at war.") : report.state === "accessDenied" ? tr2(interaction, "API kh\xF4ng cho ph\xE9p xem War Log c\u1EE7a bang h\u1ED9i n\xE0y.", "The API does not permit viewing this clan's war data.") : report.state === "clanNotFound" ? tr2(interaction, "Kh\xF4ng t\xECm th\u1EA5y d\u1EEF li\u1EC7u bang h\u1ED9i trong API.", "The API could not find this clan.") : tr2(interaction, "Kh\xF4ng c\xF3 d\u1EEF li\u1EC7u chi ti\u1EBFt cho tr\u1EADn chi\u1EBFn n\xE0y.", "No detailed data is available for this war.");
      let backId = "";
      if (pageContext?.kind === "cwl" && pageContext.clanTag) {
        backId = appendBackCustomId2("coc_cwl_group_back:" + pageContext.clanTag, pageContext.parentBackCustomId || "", pageContext.clanTag);
      } else if (pageContext?.kind === "warlog" && pageContext.clanTag) {
        const cursor = pageContext.listCursor;
        const suffix = ":" + (cursor?.direction || "none") + ":" + (cursor ? encodeURIComponent(String(cursor.cursor || "")) : "") + ":" + Math.max(1, Number(pageContext.listPage) || 1);
        backId = appendBackCustomId2("coc_warlog_back:" + pageContext.clanTag + suffix, pageContext.parentBackCustomId || "");
      } else if (pageContext?.clanTag) {
        backId = "coc_unified_report_page:" + pageContext.clanTag + ":0";
      }
      return responseMessage2(
        stateMessage,
        backId ? [{ type: 1, components: [{
          type: 2,
          style: 2,
          custom_id: backId,
          label: pageContext?.kind === "warlog" ? tr2(interaction, "Quay l\u1EA1i nh\u1EADt k\xFD chi\u1EBFn tranh", "Back to War Log") : pageContext?.kind === "cwl" ? tr2(interaction, "Quay l\u1EA1i nh\xF3m CWL", "Back to CWL group") : tr2(interaction, "Quay l\u1EA1i h\u1ED3 s\u01A1 h\u1ED9i", "Back to clan overview"),
          emoji: { name: "\u21A9\uFE0F" }
        }] }] : void 0,
        interaction
      );
    }
    war = { ...war, state: report.state, clan: report.clan, opponent: report.opponent };
    const result = pageContext?.kind === "warlog" ? normalizeWarLogResult(war?.result) || report.result : report.result;
    const isCwlMatch = pageContext?.kind === "cwl";
    const stateText = pageContext?.kind === "warlog" ? tr2(interaction, "\u0110\xE3 k\u1EBFt th\xFAc", "Completed") : translateWarState2(war.state, interaction);
    const remainingText = /* @__PURE__ */ __name((side) => side.attacksRemaining === null ? "\u2014" : fmt3(side.attacksRemaining), "remainingText");
    const attacksPerMemberText = isCwlMatch && report.attacksPerMember === null ? tr2(
      interaction,
      "API kh\xF4ng cung c\u1EA5p gi\u1EDBi h\u1EA1n l\u01B0\u1EE3t \u0111\xE1nh m\u1ED7i ng\u01B0\u1EDDi cho CWL",
      "Per-member attack limit is not provided by the CWL API"
    ) : fmt3(war.attacksPerMember);
    const attacksRemainingSummary = isCwlMatch && report.attacksPerMember === null ? tr2(
      interaction,
      "Kh\xF4ng x\xE1c \u0111\u1ECBnh (API kh\xF4ng tr\u1EA3 gi\u1EDBi h\u1EA1n m\u1ED7i ng\u01B0\u1EDDi)",
      "Unavailable (the API does not return a per-member limit)"
    ) : remainingText(war.clan) + " / " + remainingText(war.opponent);
    const topAttacksText = /* @__PURE__ */ __name((side, label) => {
      if (!side.topAttacks.length) return null;
      return label + ": " + side.topAttacks.map(
        (attack, index) => index + 1 + ". " + (attack.attackerName || attack.attackerTag || "\u2014") + " " + fmt3(attack.stars) + "\u2605/" + fmt3(attack.destructionPercentage) + "%" + (attack.defenderName ? " \u2192 " + attack.defenderName : "")
      ).join(" \u2022 ");
    }, "topAttacksText");
    const usageText = /* @__PURE__ */ __name((side) => side.attacks === null ? "\u2014" : fmt3(side.attacks) + (side.attackLimit === null ? "" : "/" + fmt3(side.attackLimit)), "usageText");
    const modifierText = localizeBattleModifier(
      report.battleModifier,
      vi ? "vi" : "en"
    );
    const cwlMetadata = isCwlMatch ? [
      (vi ? "M\xE3 tr\u1EADn chi\u1EBFn: " : "War Tag: ") + (pageContext.warTag || war.tag || "\u2014"),
      pageContext.season ? (vi ? "M\xF9a CWL: " : "CWL season: ") + pageContext.season : null,
      pageContext.round ? (vi ? "V\xF2ng CWL: " : "CWL round: ") + fmt3(pageContext.round) : null
    ].filter(Boolean) : [];
    const summary2 = [
      ...cwlMetadata,
      String(war.clan.name || tr2(interaction, "Bang h\u1ED9i", "Clan")) + " (" + fmt3(war.clan.tag) + ")" + (vi ? " \u0110\u1EA4U V\u1EDAI " : " VS ") + String(war.opponent.name || tr2(interaction, "\u0110\u1ED1i th\u1EE7", "Opponent")) + " (" + fmt3(war.opponent.tag) + ")",
      (vi ? "Tr\u1EA1ng th\xE1i: " : "State: ") + stateText + " \u2022 " + (vi ? "Quy m\xF4: " : "Team size: ") + fmt3(war.teamSize) + " \u2022 " + (vi ? "L\u01B0\u1EE3t/ng\u01B0\u1EDDi: " : "Attacks/member: ") + fmt3(war.attacksPerMember),
      (vi ? "T\u1EF7 s\u1ED1: " : "Score: ") + fmt3(war.clan.stars) + "\u2605 (" + fmt3(war.clan.destructionPercentage) + "%) - " + fmt3(war.opponent.stars) + "\u2605 (" + fmt3(war.opponent.destructionPercentage) + "%)",
      (vi ? "L\u01B0\u1EE3t \u0111\xE1nh \u0111\xE3 d\xF9ng: " : "Attacks used: ") + usageText(war.clan) + " / " + usageText(war.opponent),
      (vi ? "L\u01B0\u1EE3t \u0111\xE1nh c\xF2n: " : "Attacks remaining: ") + attacksRemainingSummary,
      (vi ? "Th\xE0nh vi\xEAn API tr\u1EA3 v\u1EC1: " : "Members returned: ") + fmt3(war.clan.memberCount) + " / " + fmt3(war.opponent.memberCount),
      (vi ? "Th\xE0nh t\xEDch 3 sao (danh s\xE1ch \u0111\xF2n): " : "Three-star attacks (listed hits): ") + war.clan.threeStarAttacks + " / " + war.opponent.threeStarAttacks,
      (vi ? "\u0110\xF2n trung b\xECnh: " : "Average hit: ") + (war.clan.averageAttackDestruction === null ? "\u2014" : war.clan.averageAttackDestruction.toFixed(1) + "%") + " / " + (war.opponent.averageAttackDestruction === null ? "\u2014" : war.opponent.averageAttackDestruction.toFixed(1) + "%"),
      tr2(interaction, "Ch\u1EBF \u0111\u1ED9 chi\u1EBFn \u0111\u1EA5u", "Battle modifier") + ": " + modifierText,
      topAttacksText(war.clan, tr2(interaction, "Top \u0111\xF2n b\xEAn h\u1ED9i", "Top clan hits")),
      topAttacksText(war.opponent, tr2(interaction, "Top \u0111\xF2n \u0111\u1ED1i th\u1EE7", "Top opponent hits")),
      (vi ? "Chu\u1EA9n b\u1ECB: " : "Preparation: ") + dateText(war.preparationStartTime, interaction),
      (vi ? "B\u1EAFt \u0111\u1EA7u: " : "Start: ") + dateText(war.startTime, interaction),
      (vi ? "K\u1EBFt th\xFAc: " : "End: ") + dateText(war.endTime, interaction)
    ];
    if (result) summary2.splice(3, 0, (vi ? "K\u1EBFt qu\u1EA3: " : "Result: ") + translateWarResult2(result, interaction));
    const teamRows = isCwlMatch && !pageContext.perspectiveKnown ? [
      [war.clan, tr2(interaction, "A \u2022 HỘI", "A \u2022 CLAN")],
      [war.opponent, tr2(interaction, "B \u2022 HỘI", "B \u2022 CLAN")]
    ] : [
      [war.clan, tr2(interaction, "A \u2022 HỘI C\u1EE6A B\u1EA0N", "A \u2022 YOUR CLAN")],
      [war.opponent, tr2(interaction, "B \u2022 \u0110\u1ED0I TH\u1EE6", "B \u2022 OPPONENT")]
    ];
    const memberCards = [];
    for (const [side, label, opposingSide] of [
      [war.clan, teamRows[0][1], war.opponent],
      [war.opponent, teamRows[1][1], war.clan]
    ]) {
      const members = Array.isArray(side.members) ? side.members : [];
      const defenders = Array.isArray(opposingSide?.members) ? opposingSide.members : [];
      for (const member of members) {
        const townHallIcon = Number(member.townhallLevel) > 0 ? getCocIconUrl(1000001, {
          language: vi ? "vi" : "en",
          level: member.townhallLevel
        }) : null;
        const attacks = attackText2(
          member.attacksAvailable ? member.attacks : null,
          interaction,
          defenders
        );
        const attackUsage = member.attackCount === null ? "\u2014" : fmt3(member.attackCount) + (member.attackLimit === null ? "" : "/" + fmt3(member.attackLimit));
        const remaining = member.attacksRemaining === null ? "\u2014" : fmt3(member.attacksRemaining);
        const opponentAttacks = member.opponentAttacks === null ? "\u2014" : fmt3(member.opponentAttacks);
        const bestReceived = member.bestOpponentAttack ? fmt3(member.bestOpponentAttack.stars) + "\u2605/" + fmt3(member.bestOpponentAttack.destructionPercentage) + "%" + (member.bestOpponentAttack.duration === null ? "" : " \u2022 " + durationText(member.bestOpponentAttack.duration)) : "\u2014";
        const memberDescription = [
          member.tag || "",
          (vi ? "V\u1ECB tr\xED: " : "Map position: ") + fmt3(member.mapPosition) + " \u2022 TH" + fmt3(member.townhallLevel)
        ].filter(Boolean).join("\n");
        const fields = [
          {
            name: tr2(interaction, "\u0110\xD2N T\u1EA4N C\xD4NG", "ATTACKS"),
            value: attacks || "\u2014",
            inline: false
          },
          {
            name: tr2(interaction, "L\u01AF\u1EE2T \u0110\xC1NH \u0110\xC3 D\xD9NG / C\xD2N", "ATTACKS USED / REMAINING"),
            value: attackUsage + " / " + remaining,
            inline: true
          },
          {
            name: tr2(interaction, "L\u01AF\u1EE2T B\u1ECA \u0110\xC1NH", "DEFENSES"),
            value: opponentAttacks,
            inline: true
          },
          {
            name: tr2(interaction, "\u0110\xD2N NH\u1EACN T\u1ED0T NH\u1EA4T", "BEST ATTACK RECEIVED"),
            value: bestReceived,
            inline: true
          }
        ];
        memberCards.push(makeEmbed2(
          interaction,
          "#" + fmt3(member.mapPosition) + " \u2022 " + member.name,
          memberDescription,
          {
            ...townHallIcon || clanBadge2(side) ? { thumbnail: townHallIcon || clanBadge2(side) } : {},
            author: {
              name: label + " \u2022 " + String(side.name || "\u2014")
            },
            fields
          }
        ));
      }
    }
    const hasMemberDetails = memberCards.length > 0;
    const rosterCards = hasMemberDetails ? memberCards : [makeEmbed2(
      interaction,
      tr2(interaction, "KH\xD4NG C\xD3 DANH S\xC1CH TH\xC0NH VI\xCAN", "NO MEMBER ROSTER"),
      tr2(
        interaction,
        "API kh\xF4ng tr\u1EA3 v\u1EC1 danh s\xE1ch th\xE0nh vi\xEAn ho\u1EB7c l\u1ECBch s\u1EED \u0111\xF2n cho tr\u1EADn n\xE0y; ch\u1EC9 hi\u1EC3n th\u1ECB s\u1ED1 li\u1EC7u t\u1ED5ng quan c\xF4ng khai.",
        "The API did not return member rosters or attack history for this match; only the public summary is shown."
      ),
      { thumbnail: clanBadge2(war.clan) || clanBadge2(war.opponent) }
    )];
    const DETAIL_CARDS_PER_PAGE = 9;
    const pageCount = Math.max(1, Math.ceil(rosterCards.length / DETAIL_CARDS_PER_PAGE));
    const page = Math.max(0, Math.min(pageCount - 1, Number(requestedPage) || 0));
    const pageCards = rosterCards.slice(
      page * DETAIL_CARDS_PER_PAGE,
      (page + 1) * DETAIL_CARDS_PER_PAGE
    );
    const summaryEmbed = makeEmbed2(
      interaction,
      title || tr2(interaction, "CHI TI\u1EBET CHI\u1EBEN TRANH", "WAR DETAILS"),
      summary2.filter(Boolean).join("\n"),
      {
        thumbnail: clanBadge2(war.clan),
        image: clanBadge2(war.opponent) || void 0,
        color: result ? warResultColor2(result) : 3447003
      }
    );
    const rosterTitle = tr2(
      interaction,
      "TH\xC0NH VI\xCAN & L\u1ECACH S\u1EEC \u0110\xD2N",
      "MEMBERS & ATTACK HISTORY"
    ) + " \u2022 " + (page + 1) + "/" + pageCount;
    const embeds = [
      summaryEmbed,
      ...pageCards.map((card) => ({
        ...card,
        author: {
          name: String(card.author?.name || rosterTitle) + " \u2022 " + (page + 1) + "/" + pageCount
        }
      }))
    ];
    const components = [];
    if (pageContext) {
      const warLogSuffix = pageContext.kind === "warlog" ? ":" + (pageContext.listCursor?.direction || "none") + ":" + (pageContext.listCursor ? encodeURIComponent(pageContext.listCursor.cursor) : "") + ":" + Math.max(1, Number(pageContext.listPage) || 1) : "";
      const idFor = /* @__PURE__ */ __name((targetPage) => pageContext.kind === "cwl" ? appendBackCustomId2(
        "coc_cwl_war_page:" + pageContext.warTag + ":" + targetPage + ":" + (pageContext.clanTag || "") + (pageContext.round ? ":r" + pageContext.round : ""),
        pageContext.parentBackCustomId || "",
        pageContext.clanTag || ""
      ) : pageContext.kind === "warlog" ? appendBackCustomId2("coc_warlog_page:" + pageContext.clanTag + ":" + pageContext.warIndex + ":" + targetPage + warLogSuffix, pageContext.parentBackCustomId || "") : appendBackCustomId2("coc_current_war_page:" + pageContext.clanTag + ":" + targetPage, pageContext.backCustomId || ""), "idFor");
      components.push({ type: 1, components: [
        { type: 2, style: 2, label: tr2(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"), custom_id: idFor(Math.max(0, page - 1)), disabled: page <= 0 },
        { type: 2, style: 2, label: page + 1 + "/" + pageCount, custom_id: idFor(page), disabled: true },
        { type: 2, style: 2, label: tr2(interaction, "Sau \u25B6", "Next \u25B6"), custom_id: idFor(Math.min(pageCount - 1, page + 1)), disabled: page >= pageCount - 1 }
      ] });
      const backId = pageContext.kind === "cwl" ? pageContext.clanTag ? appendBackCustomId2("coc_cwl_group_back:" + pageContext.clanTag, pageContext.parentBackCustomId || "") : "" : pageContext.kind === "warlog" ? appendBackCustomId2("coc_warlog_back:" + (pageContext.clanTag || "") + warLogSuffix, pageContext.parentBackCustomId || "") : pageContext.backCustomId || "coc_unified_report_page:" + pageContext.clanTag + ":0";
      const backLabel = pageContext.kind === "cwl" ? tr2(interaction, "Quay l\u1EA1i nh\xF3m CWL", "Back to CWL group") : pageContext.kind === "warlog" ? tr2(interaction, "Quay l\u1EA1i nh\u1EADt k\xFD chi\u1EBFn tranh", "Back to War Log") : tr2(interaction, "Quay l\u1EA1i h\u1ED3 s\u01A1 h\u1ED9i", "Back to clan overview");
      if (backId && backId.length <= 100) components.push({ type: 1, components: [{
        type: 2,
        style: 2,
        custom_id: backId,
        label: backLabel,
        emoji: { name: "\u21A9\uFE0F" }
      }] });
    }
    return responseEmbeds2(interaction, embeds, components);
  }
  __name(renderWarDetails, "renderWarDetails");
  async function renderClanMembersPage2(clan, interaction, env, requestedPage = 0, backCustomId = "") {
    const vi = isVietnamese5(interaction);
    const report = buildClanMembersReport(
      clan,
      await cocApi2(env, "/clans/" + tagPath2(clan.tag) + "/members?limit=50"),
      vi ? "vi" : "en"
    );
    const parentBackId = backCustomId || "coc_unified_report_page:" + clan.tag + ":0";
    if (!report.count) {
      const back = [{ type: 1, components: [{
        type: 2,
        style: 2,
        custom_id: parentBackId,
        label: tr2(interaction, "Quay l\u1EA1i h\u1ED3 s\u01A1 h\u1ED9i", "Back to clan overview"),
        emoji: { name: "\u21A9\uFE0F" }
      }] }];
      return responseMessage2(tr2(interaction, "API kh\xF4ng tr\u1EA3 v\u1EC1 d\u1EEF li\u1EC7u th\xE0nh vi\xEAn cho bang h\u1ED9i n\xE0y.", "The API returned no member records for this clan."), back, interaction);
    }
    const pageSize = report.pageSize;
    const pageCount = Math.max(1, Math.ceil(report.count / pageSize));
    const page = Math.max(0, Math.min(pageCount - 1, Math.floor(Number(requestedPage) || 0)));
    const pageMembers = report.members.slice(page * pageSize, (page + 1) * pageSize);
    const numberOrDash = /* @__PURE__ */ __name((value) => value === null ? "\u2014" : numberText(value, interaction), "numberOrDash");
    const roleOrder = ["leader", "coLeader", "elder", "member", "unknown"];
    const roleSummary = roleOrder.filter((role) => report.summary.roleCounts[role] > 0).map((role) => roleLabelForSummary(role) + " " + report.summary.roleCounts[role]).join(" \u2022 ");
    function roleLabelForSummary(role) {
      const labels = {
        leader: tr2(interaction, "Ch\u1EE7 h\u1ED9i", "Leader"),
        coLeader: tr2(interaction, "\u0110\u1ED3ng ch\u1EE7", "Co-leader"),
        elder: tr2(interaction, "Tr\u01B0\u1EDFng l\xE3o", "Elder"),
        member: tr2(interaction, "Th\xE0nh vi\xEAn", "Member"),
        unknown: tr2(interaction, "Ch\u01B0a r\xF5 vai tr\xF2", "Unknown role")
      };
      return labels[role] || labels.unknown;
    }
    __name(roleLabelForSummary, "roleLabelForSummary");
    const townHallSummary = report.summary.townHallDistribution.length ? report.summary.townHallDistribution.map(
      (item) => "TH" + item.level + " \xD7" + item.count
    ).join(" \u2022 ") : "\u2014";
    const declaredMembers = report.declaredCount === null ? "" : " \u2022 " + tr2(interaction, "H\u1ED3 s\u01A1 h\u1ED9i", "Clan profile") + ": " + numberText(report.declaredCount, interaction);
    const summaryLines = [
      tr2(interaction, "Bang h\u1ED9i", "Clan") + ": " + String(clan.name || "\u2014") + " \u2022 " + String(clan.tag || "\u2014"),
      tr2(interaction, "\u0110\xE3 nh\u1EADn t\u1EEB API", "Returned by API") + ": " + report.count + declaredMembers,
      tr2(interaction, "Vai tr\xF2", "Roles") + ": " + (roleSummary || "\u2014"),
      tr2(interaction, "Ph\xE2n b\u1ED1 Nh\xE0 ch\xEDnh", "Town Hall distribution") + ": " + townHallSummary,
      tr2(interaction, "C\xFAp l\xE0ng ch\xEDnh trung b\xECnh", "Average Home Village trophies") + ": " + numberOrDash(report.summary.averageTrophies) + (report.summary.trophyKnownCount ? " (" + report.summary.trophyKnownCount + ")" : ""),
      tr2(interaction, "Qu\xE2n \u0111\xE3 cho / nh\u1EADn", "Donations given / received") + ": " + numberOrDash(report.summary.donations.total) + " / " + numberOrDash(report.summary.donationsReceived.total),
      report.summary.topDonors.length ? tr2(interaction, "Top 3 cho qu\xE2n", "Top 3 donors") + ": " + report.summary.topDonors.map(
        (member, index) => index + 1 + ". " + member.name + " (" + numberText(member.donations, interaction) + ")"
      ).join(" \u2022 ") : tr2(interaction, "Kh\xF4ng c\xF3 s\u1ED1 li\u1EC7u cho qu\xE2n trong API.", "No donation totals were returned by the API.")
    ];
    const embeds = [];
    if (page === 0) embeds.push(makeEmbed2(
      interaction,
      tr2(interaction, "T\u1ED4NG QUAN TH\xC0NH VI\xCAN", "CLAN MEMBER OVERVIEW"),
      summaryLines.join("\n"),
      { thumbnail: clanBadge2(clan) }
    ));
    const memberEmbeds = pageMembers.map((member, index) => {
      const rank = member.clanRank === null ? page * pageSize + index + 1 : member.clanRank;
      const previous = member.previousClanRank === null ? "" : tr2(interaction, "H\u1EA1ng tr\u01B0\u1EDBc: ", "Previous rank: ") + "#" + member.previousClanRank;
      const leagues = [member.leagueName, member.builderBaseLeagueName].filter(Boolean).join(" / ");
      const townHallIcon = member.townHallLevel === null ? null : getCocIconUrl(1000001, {
        language: vi ? "vi" : "en",
        level: member.townHallLevel
      });
      const memberDescription = [
        member.tag ? tr2(interaction, "M\xE3 ng\u01B0\u1EDDi ch\u01A1i: ", "Player tag: ") + member.tag : "",
        previous
      ].filter(Boolean).join("\n");
      const fields = [
        {
          name: tr2(interaction, "VAI TR\xD2", "ROLE"),
          value: member.roleLabel,
          inline: true
        },
        {
          name: tr2(interaction, "NH\xC0 CH\xCDNH", "TOWN HALL"),
          value: numberOrDash(member.townHallLevel),
          inline: true
        },
        {
          name: "XP",
          value: numberOrDash(member.expLevel),
          inline: true
        },
        {
          name: tr2(interaction, "C\xDAP L\xC0NG CH\xCDNH", "HOME VILLAGE TROPHIES"),
          value: numberOrDash(member.trophies),
          inline: true
        },
        {
          name: tr2(interaction, "C\xDAP NH\xC0 TH\u1EE2 X\xC2Y", "BUILDER BASE TROPHIES"),
          value: numberOrDash(member.builderBaseTrophies),
          inline: true
        },
        {
          name: tr2(interaction, "QU\xC2N \u0110\xC3 CHO / NH\u1EACN", "DONATIONS GIVEN / RECEIVED"),
          value: numberOrDash(member.donations) + " / " + numberOrDash(member.donationsReceived),
          inline: true
        },
        {
          name: tr2(interaction, "GI\u1EA2I \u0110\u1EA4U", "LEAGUES"),
          value: leagues || "\u2014",
          inline: false
        }
      ];
      return makeEmbed2(
        interaction,
        "#" + String(rank).padStart(2, "0") + " \u2022 " + member.name,
        memberDescription || tr2(interaction, "Th\xF4ng tin c\xF4ng khai c\u1EE7a th\xE0nh vi\xEAn.", "Public member information."),
        {
          ...townHallIcon || clanBadge2(clan) ? { thumbnail: townHallIcon || clanBadge2(clan) } : {},
          author: {
            name: tr2(
              interaction,
              "DANH S\xC1CH TH\xC0NH VI\xCAN \u2022 " + (page + 1) + "/" + pageCount,
              "CLAN MEMBER ROSTER \u2022 " + (page + 1) + "/" + pageCount
            )
          },
          fields
        }
      );
    });
    embeds.push(...memberEmbeds);
    const components = [];
    const selectOptions = [];
    const memberPickId = appendBackCustomId2("coc_clan_member_pick:" + clan.tag + ":" + page, parentBackId);
    const boundedMemberPickId = memberPickId.length <= 100 ? memberPickId : "coc_clan_member_pick:" + clan.tag + ":" + page;
    const seenTags = /* @__PURE__ */ new Set();
    for (const member of pageMembers) {
      if (!member.selectable || seenTags.has(member.tag) || selectOptions.length >= 25) continue;
      seenTags.add(member.tag);
      const rank = member.clanRank === null ? "" : "#" + member.clanRank + " ";
      selectOptions.push({
        label: (rank + member.name).slice(0, 100),
        value: member.tag,
        description: ("TH" + numberOrDash(member.townHallLevel) + " \u2022 " + numberOrDash(member.trophies) + " \u{1F3C6} \u2022 " + member.roleLabel).slice(0, 100)
      });
    }
    if (selectOptions.length) components.push({ type: 1, components: [{
      type: 3,
      custom_id: boundedMemberPickId,
      placeholder: tr2(interaction, "Ch\u1ECDn th\xE0nh vi\xEAn \u0111\u1EC3 xem h\u1ED3 s\u01A1", "Select a member to open profile"),
      min_values: 1,
      max_values: 1,
      options: selectOptions
    }] });
    const idFor = /* @__PURE__ */ __name((targetPage) => {
      const baseId = "coc_clan_members_page:" + clan.tag + ":" + targetPage;
      const withBack = appendBackCustomId2("coc_clan_members_page:" + clan.tag + ":" + targetPage, parentBackId);
      return withBack.length <= 100 ? withBack : baseId;
    }, "idFor");
    components.push({ type: 1, components: [
      {
        type: 2,
        style: 2,
        label: tr2(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"),
        custom_id: idFor(Math.max(0, page - 1)),
        disabled: page <= 0
      },
      {
        type: 2,
        style: 2,
        label: page + 1 + "/" + pageCount,
        custom_id: idFor(page),
        disabled: true
      },
      {
        type: 2,
        style: 2,
        label: tr2(interaction, "Sau \u25B6", "Next \u25B6"),
        custom_id: idFor(Math.min(pageCount - 1, page + 1)),
        disabled: page >= pageCount - 1
      }
    ] });
    if (parentBackId && parentBackId.length <= 100) components.push({ type: 1, components: [{
      type: 2,
      style: 2,
      custom_id: parentBackId,
      label: parentBackId.startsWith("coc_unified_report_page:") ? tr2(interaction, "Quay l\u1EA1i k\u1EBFt qu\u1EA3 tra c\u1EE9u", "Back to lookup result") : tr2(interaction, "Quay l\u1EA1i h\u1ED3 s\u01A1 h\u1ED9i", "Back to clan overview"),
      emoji: { name: "\u21A9\uFE0F" }
    }] });
    return responseEmbeds2(interaction, embeds, components);
  }
  __name(renderClanMembersPage2, "renderClanMembersPage");
  function renderRaidReport(seasons, clan, interaction, requestedPage = 0, requestedSeasonIndex = 0, backCustomId = "", pagingCursors = {}, cursorState = null) {
    const vi = isVietnamese5(interaction);
    const reports = (Array.isArray(seasons) ? seasons : []).map(buildRaidSeasonReport).filter(Boolean);
    if (!reports.length) {
      const parent2 = backCustomId || "coc_unified_report_page:" + clan.tag + ":0";
      return responseMessage2(
        tr2(interaction, "Kh\xF4ng c\xF3 d\u1EEF li\u1EC7u \u0110\u1ED9t k\xEDch cu\u1ED1i tu\u1EA7n \u0111\u01B0\u1EE3c API c\xF4ng khai.", "No public weekend raid data is available."),
        [{ type: 1, components: [{
          type: 2,
          style: 2,
          custom_id: parent2,
          label: tr2(interaction, "Quay l\u1EA1i h\u1ED3 s\u01A1 h\u1ED9i", "Back to clan overview"),
          emoji: { name: "\u21A9\uFE0F" }
        }] }],
        interaction
      );
    }
    const selectedIndex = Math.max(0, Math.min(reports.length - 1, Math.floor(Number(requestedSeasonIndex) || 0)));
    const season = reports[selectedIndex];
    const seasonLabel = dateText(season.startTime, interaction);
    const stateLabel = season.state ? translateRaidState2(season.state, interaction) : tr2(interaction, "Kh\xF4ng r\xF5", "Unknown");
    const totalMedals = season.offensiveReward !== null && season.defensiveReward !== null ? season.offensiveReward + season.defensiveReward : null;
    const summary2 = [
      clan.name + " \u2022 " + clan.tag,
      (isVietnamese5(interaction) ? "M\xF9a Raid: " : "Raid season: ") + seasonLabel,
      (isVietnamese5(interaction) ? "Tr\u1EA1ng th\xE1i: " : "State: ") + stateLabel,
      (isVietnamese5(interaction) ? "B\u1EAFt \u0111\u1EA7u: " : "Start: ") + dateText(season.startTime, interaction),
      (isVietnamese5(interaction) ? "K\u1EBFt th\xFAc: " : "End: ") + dateText(season.endTime, interaction),
      tr2(interaction, "V\xE0ng Th\u1EE7 \u0111\xF4: ", "Capital Gold: ") + numberText(season.capitalTotalLoot, interaction),
      (isVietnamese5(interaction) ? "\u0110\u1EE3t ho\xE0n th\xE0nh: " : "Raids completed: ") + numberText(season.raidsCompleted, interaction),
      (isVietnamese5(interaction) ? "T\u1ED5ng l\u01B0\u1EE3t \u0111\xE1nh: " : "Total attacks: ") + numberText(season.totalAttacks, interaction),
      (isVietnamese5(interaction) ? "Qu\u1EADn b\u1ECB ph\xE1 h\u1EE7y: " : "Districts destroyed: ") + numberText(season.enemyDistrictsDestroyed, interaction),
      (isVietnamese5(interaction) ? "Huy ch\u01B0\u01A1ng t\u1EA5n c\xF4ng / ph\xF2ng th\u1EE7: " : "Offensive / defensive medals: ") + numberText(season.offensiveReward, interaction) + " / " + numberText(season.defensiveReward, interaction),
      (isVietnamese5(interaction) ? "T\u1ED5ng ph\u1EA7n th\u01B0\u1EDFng (t\u1EA5n c\xF4ng + ph\xF2ng th\u1EE7): " : "Combined rewards (offense + defense): ") + numberText(totalMedals, interaction),
      (isVietnamese5(interaction) ? "Th\xE0nh vi\xEAn c\xF3 d\u1EEF li\u1EC7u: " : "Members with data: ") + (season.memberCount === null ? "\u2014" : numberText(season.memberCount, interaction)),
      (isVietnamese5(interaction) ? "M\u1EE5c nh\u1EADt k\xFD t\u1EA5n c\xF4ng / ph\xF2ng th\u1EE7: " : "Attack / defense log entries: ") + season.attackLog.length + " / " + season.defenseLog.length
    ];
    const DETAIL_CARDS_PER_PAGE = 9;
    const detailCards = [];
    const otherSeasons = reports.filter((_, index) => index !== selectedIndex);
    if (otherSeasons.length) {
      const otherSeasonText = otherSeasons.map(
        (other) => dateText(other.startTime, interaction) + " \u2022 " + tr2(interaction, "Tr\u1EA1ng th\xE1i ", "State ") + (other.state ? translateRaidState2(other.state, interaction) : "\u2014") + " \u2022 " + tr2(interaction, "V\xE0ng Th\u1EE7 \u0111\xF4 ", "Capital Gold ") + numberText(other.capitalTotalLoot, interaction) + " \u2022 " + tr2(interaction, "\u0110\u1EE3t ", "Raids ") + numberText(other.raidsCompleted, interaction) + " \u2022 " + tr2(interaction, "L\u01B0\u1EE3t \u0111\xE1nh ", "Attacks ") + numberText(other.totalAttacks, interaction)
      ).join(" | ");
      summary2.push(
        tr2(interaction, "C\xE1c m\xF9a Raid kh\xE1c trong trang", "Other raid seasons on this page") + ": " + otherSeasonText.slice(0, 1800)
      );
    }
    summary2.push(tr2(
      interaction,
      "API cung c\u1EA5p th\xE0nh t\xEDch t\u1ED5ng h\u1EE3p theo th\xE0nh vi\xEAn v\xE0 nh\u1EADt k\xFD theo bang h\u1ED9i/qu\u1EADn; kh\xF4ng c\xF3 nh\u1EADt k\xFD t\u1EEBng \u0111\xF2n \u0111\xE1nh c\xE1 nh\xE2n.",
      "The API provides member-level totals and clan/district logs; individual player attack records are not included in this payload."
    ));
    const clanThumbnail = clanBadge2(clan);
    const addInfoCard = /* @__PURE__ */ __name((title, description, thumbnail = clanThumbnail) => {
      detailCards.push(makeEmbed2(interaction, title, description, {
        ...thumbnail ? { thumbnail } : {}
      }));
    }, "addInfoCard");
    if (!season.membersAvailable) {
      addInfoCard(
        tr2(interaction, "TH\xC0NH T\xCDCH TH\xC0NH VI\xCAN", "MEMBER PERFORMANCE"),
        tr2(
          interaction,
          "API kh\xF4ng tr\u1EA3 v\u1EC1 b\u1EA3ng th\xE0nh t\xEDch th\xE0nh vi\xEAn cho m\xF9a n\xE0y.",
          "The API did not return a member performance list for this season."
        )
      );
    } else if (!season.members.length) {
      addInfoCard(
        tr2(interaction, "TH\xC0NH T\xCDCH TH\xC0NH VI\xCAN", "MEMBER PERFORMANCE"),
        tr2(
          interaction,
          "Kh\xF4ng c\xF3 th\xE0nh vi\xEAn trong d\u1EEF li\u1EC7u m\xF9a Raid n\xE0y.",
          "No members were included in this raid-season payload."
        )
      );
    } else {
      for (const [index, member] of season.members.entries()) {
        const attackLimit = member.attackLimit === null ? "\u2014" : numberText(member.attackLimit, interaction) + (member.bonusAttackLimit ? " +" + numberText(member.bonusAttackLimit, interaction) : "");
        const fields = [
          {
            name: tr2(interaction, "L\u01AF\u1EE2T \u0110\xC1NH / GI\u1EDAI H\u1EA0N", "ATTACKS / LIMIT"),
            value: numberText(member.attacks, interaction) + " / " + attackLimit,
            inline: true
          },
          {
            name: tr2(interaction, "V\xC0NG TH\u1EE6 \u0110\xD4", "CAPITAL GOLD"),
            value: numberText(member.capitalResourcesLooted, interaction),
            inline: true
          }
        ];
        detailCards.push(makeEmbed2(
          interaction,
          (vi ? "TH\xC0NH VI\xCAN RAID \u2022 " : "RAID MEMBER \u2022 ") + "#" + String(index + 1).padStart(2, "0") + " \u2022 " + String(member.name || "\u2014"),
          member.tag ? tr2(interaction, "M\xE3 ng\u01B0\u1EDDi ch\u01A1i: ", "Player tag: ") + member.tag : tr2(interaction, "API kh\xF4ng tr\u1EA3 m\xE3 ng\u01B0\u1EDDi ch\u01A1i cho b\u1EA3n ghi n\xE0y.", "The API did not return a player tag for this record."),
          {
            ...clanThumbnail ? { thumbnail: clanThumbnail } : {},
            fields
          }
        ));
      }
    }
    const appendRaidLogCards = /* @__PURE__ */ __name((records, available, direction) => {
      const isAttack = direction === "attack";
      const sectionTitle = isAttack ? tr2(interaction, "NH\u1EACT K\xDD T\u1EA4N C\xD4NG", "ATTACK LOG") : tr2(interaction, "NH\u1EACT K\xDD PH\xD2NG TH\u1EE6", "DEFENSE LOG");
      if (!available) {
        addInfoCard(sectionTitle, tr2(
          interaction,
          "API kh\xF4ng tr\u1EA3 v\u1EC1 nh\u1EADt k\xFD n\xE0y.",
          "The API did not return this log."
        ));
        return;
      }
      if (!records.length) {
        addInfoCard(sectionTitle, tr2(
          interaction,
          "Kh\xF4ng c\xF3 m\u1EE5c nh\u1EADt k\xFD.",
          "No log entries were returned."
        ));
        return;
      }
      for (const [index, record] of records.entries()) {
        const counterpart = record.counterpart;
        const counterpartName = counterpart?.name || tr2(interaction, "Kh\xF4ng r\xF5 bang h\u1ED9i", "Unknown clan");
        const counterpartTag = counterpart?.tag || "";
        const counterpartLevel = counterpart?.level === null || counterpart?.level === void 0 ? "" : " \u2022 Lv" + numberText(counterpart.level, interaction);
        const districtFields = [];
        if (!record.districtsAvailable) {
          districtFields.push({
            name: tr2(interaction, "CHI TI\u1EBET QU\u1EACN", "DISTRICT DETAILS"),
            value: tr2(interaction, "API kh\xF4ng tr\u1EA3 v\u1EC1 chi ti\u1EBFt qu\u1EADn.", "The API did not return district details."),
            inline: false
          });
        } else if (!record.districts.length) {
          districtFields.push({
            name: tr2(interaction, "CHI TI\u1EBET QU\u1EACN", "DISTRICT DETAILS"),
            value: tr2(interaction, "Kh\xF4ng c\xF3 chi ti\u1EBFt qu\u1EADn.", "No district details were returned."),
            inline: false
          });
        } else {
          for (const [districtIndex, district] of record.districts.slice(0, 20).entries()) {
            const details = [];
            if (district.districtHallLevel !== null) {
              details.push(tr2(interaction, "Nh\xE0 qu\u1EADn c\u1EA5p ", "District Hall Lv ") + numberText(district.districtHallLevel, interaction));
            }
            if (district.destructionPercent !== null) {
              details.push(numberText(district.destructionPercent, interaction) + "%");
            }
            if (district.attackCount !== null) {
              details.push(tr2(interaction, "\u0110\xF2n ", "Attacks ") + numberText(district.attackCount, interaction));
            }
            if (district.totalLooted !== null) {
              details.push(tr2(interaction, "V\xE0ng Th\u1EE7 \u0111\xF4 ", "Capital Gold ") + numberText(district.totalLooted, interaction));
            }
            const districtName = String(district.name || (district.id === null ? tr2(interaction, "Qu\u1EADn ", "District ") + (districtIndex + 1) : tr2(interaction, "Qu\u1EADn ", "District ") + numberText(district.id, interaction)));
            districtFields.push({
              name: districtName.slice(0, 256),
              value: (details.join(" \u2022 ") || "\u2014").slice(0, 1024),
              inline: true
            });
          }
          if (record.districts.length > 20) {
            districtFields.push({
              name: tr2(interaction, "Qu\u1EADn c\xF2n l\u1EA1i", "Additional districts"),
              value: tr2(interaction, "C\xF2n ", "Plus ") + numberText(record.districts.length - 20, interaction),
              inline: true
            });
          }
        }
        const statField = {
          name: tr2(interaction, "T\u1ED4NG H\u1EE2P", "SUMMARY"),
          value: [
            tr2(interaction, "L\u01B0\u1EE3t \u0111\xE1nh: ", "Attacks: ") + numberText(record.attackCount, interaction),
            tr2(interaction, "S\u1ED1 qu\u1EADn: ", "Districts: ") + numberText(record.districtCount, interaction),
            tr2(interaction, "Qu\u1EADn b\u1ECB ph\xE1: ", "Destroyed: ") + numberText(record.districtsDestroyed, interaction)
          ].join(" \u2022 ").slice(0, 1024),
          inline: false
        };
        const thumbnail = clanBadge2(counterpart) || clanThumbnail;
        detailCards.push(makeEmbed2(
          interaction,
          sectionTitle + " \u2022 #" + (index + 1) + " \u2022 " + counterpartName,
          [counterpartTag, counterpartLevel.replace(/^ • /, "")].filter(Boolean).join(" \u2022 ") || tr2(interaction, "Th\xF4ng tin bang h\u1ED9i \u0111\u1ED1i di\u1EC7n.", "Opponent clan details."),
          {
            ...thumbnail ? { thumbnail } : {},
            fields: [statField, ...districtFields].slice(0, 25)
          }
        ));
      }
    }, "appendRaidLogCards");
    appendRaidLogCards(season.attackLog, season.attackLogAvailable, "attack");
    appendRaidLogCards(season.defenseLog, season.defenseLogAvailable, "defense");
    if (!detailCards.length) {
      addInfoCard(
        tr2(interaction, "CHI TI\u1EBET \u0110\u1ED8T K\xCDCH CU\u1ED0I TU\u1EA6N", "RAID WEEKEND DETAILS"),
        tr2(interaction, "Kh\xF4ng c\xF3 d\u1EEF li\u1EC7u chi ti\u1EBFt.", "No detail data is available.")
      );
    }
    const pageCount = Math.max(1, Math.ceil(detailCards.length / DETAIL_CARDS_PER_PAGE));
    const page = Math.max(0, Math.min(pageCount - 1, Number(requestedPage) || 0));
    const pageCards = detailCards.slice(
      page * DETAIL_CARDS_PER_PAGE,
      (page + 1) * DETAIL_CARDS_PER_PAGE
    );
    const embeds = [
      makeEmbed2(
        interaction,
        tr2(interaction, "T\u1ED4NG QUAN \u0110\u1ED8T K\xCDCH CU\u1ED0I TU\u1EA6N", "RAID WEEKEND OVERVIEW"),
        summary2.join("\n"),
        { thumbnail: clanThumbnail }
      ),
      ...pageCards
    ];
    const components = [];
    const cursor = cursorState && ["after", "before"].includes(cursorState.direction) ? normalizeRaidCursor(cursorState.cursor) : null;
    const cursorSuffix = cursor ? ":" + cursorState.direction + ":" + encodeURIComponent(cursor) : "";
    const raidPageId = /* @__PURE__ */ __name((prefix, targetPage, targetSeason) => {
      const base = prefix + ":" + clan.tag + ":" + targetPage + ":" + targetSeason + cursorSuffix;
      const withBack = appendBackCustomId2(base, backCustomId);
      return withBack.length <= 100 ? withBack : base.length <= 100 ? base : "";
    }, "raidPageId");
    if (reports.length > 1) {
      const options = reports.slice(0, 25).map((item, index) => ({
        label: String(dateText(item.startTime, interaction) || "Raid " + (index + 1)).slice(0, 100),
        value: String(index),
        description: tr2(interaction, "M\u1EDF chi ti\u1EBFt m\xF9a Raid n\xE0y", "Open this raid season")
      }));
      const selectorId = raidPageId("coc_raid_season_pick", page, selectedIndex);
      if (selectorId) components.push({ type: 1, components: [{
        type: 3,
        custom_id: selectorId,
        placeholder: tr2(interaction, "Ch\u1ECDn m\xF9a Raid \u0111\u1EC3 xem chi ti\u1EBFt", "Select a raid season to view details"),
        min_values: 1,
        max_values: 1,
        options
      }] });
    }
    const previousPageId = raidPageId("coc_raid_page", Math.max(0, page - 1), selectedIndex);
    const currentPageId = raidPageId("coc_raid_page", page, selectedIndex);
    const nextPageId = raidPageId("coc_raid_page", Math.min(pageCount - 1, page + 1), selectedIndex);
    if (previousPageId && currentPageId && nextPageId) components.push({ type: 1, components: [
      {
        type: 2,
        style: 2,
        label: tr2(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"),
        custom_id: previousPageId,
        disabled: page <= 0
      },
      {
        type: 2,
        style: 2,
        label: page + 1 + "/" + pageCount,
        custom_id: currentPageId,
        disabled: true
      },
      {
        type: 2,
        style: 2,
        label: tr2(interaction, "Sau \u25B6", "Next \u25B6"),
        custom_id: nextPageId,
        disabled: page >= pageCount - 1
      }
    ] });
    const seasonNavButtons = [];
    for (const [direction, value, label] of [
      ["before", pagingCursors?.before, tr2(interaction, "M\xF9a m\u1EDBi h\u01A1n", "Newer seasons")],
      ["after", pagingCursors?.after, tr2(interaction, "M\xF9a c\u0169 h\u01A1n", "Older seasons")]
    ]) {
      const safeCursor = normalizeRaidCursor(value);
      if (!safeCursor) continue;
      const base = "coc_raid_seasons:" + clan.tag + ":" + direction + ":" + encodeURIComponent(safeCursor);
      const withBack = appendBackCustomId2(base, backCustomId);
      const customId = withBack.length <= 100 ? withBack : base.length <= 100 ? base : "";
      if (customId) seasonNavButtons.push({ type: 2, style: 2, label, custom_id: customId });
    }
    if (seasonNavButtons.length) components.push({ type: 1, components: seasonNavButtons });
    const parent = backCustomId || "coc_unified_report_page:" + clan.tag + ":0";
    components.push({ type: 1, components: [{
      type: 2,
      style: 2,
      custom_id: parent,
      label: tr2(interaction, "Quay l\u1EA1i h\u1ED3 s\u01A1 h\u1ED9i", "Back to clan overview"),
      emoji: { name: "\u21A9\uFE0F" }
    }] });
    return responseEmbeds2(interaction, embeds, components);
  }
  __name(renderRaidReport, "renderRaidReport");
  async function resolveLocationId(env, input) {
    const value = String(input || "global").trim();
    if (!value || /^(global|world|toàn cầu|the world)$/i.test(value)) return "global";
    if (/^\d+$/.test(value)) return value;
    const result = await cocApi2(env, "/locations?limit=320");
    const locations = Array.isArray(result?.items) ? result.items : [];
    const normalized = normalizeLookupName2(value);
    const upper = value.toUpperCase();
    const found = locations.find((item) => String(item.countryCode || "").toUpperCase() === upper) || locations.find((item) => item.isCountry && normalizeLookupName2(item.name) === normalized) || locations.find((item) => item.isCountry && normalizeLookupName2(item.localizedName) === normalized) || locations.find((item) => normalizeLookupName2(item.name) === normalized);
    if (!found) throw new Error("Kh\xF4ng t\xECm th\u1EA5y qu\u1ED1c gia/khu v\u1EF1c '" + value + "'. D\xF9ng GLOBAL, m\xE3 qu\u1ED1c gia (v\xED d\u1EE5 VN) ho\u1EB7c t\xEAn \u0111\u1ECBa \u0111i\u1EC3m.");
    return String(found.id);
  }
  __name(resolveLocationId, "resolveLocationId");
  async function renderRanking(env, interaction, mode, location, requestedPage = 0, cursorState = null) {
    const vi = isVietnamese5(interaction);
    const homeConfig = {
      players: { path: "players", title: vi ? "X\u1EBEP H\u1EA0NG NG\u01AF\u1EDCI CH\u01A0I" : "PLAYER RANKINGS", kind: "player" },
      clans: { path: "clans", title: vi ? "X\u1EBEP H\u1EA0NG HỘI" : "CLAN RANKINGS", kind: "clan" }
    }[mode];
    if (homeConfig) {
      const locationId2 = await resolveLocationId(env, location);
      const direction = ["after", "before"].includes(String(cursorState?.direction || "")) ? String(cursorState.direction) : "";
      const cursor = direction ? normalizeRankingCursor(cursorState?.cursor) : null;
      if (direction && !cursor) throw new Error("Con tr\u1ECF b\u1EA3ng x\u1EBFp h\u1EA1ng kh\xF4ng h\u1EE3p l\u1EC7.");
      const params = new URLSearchParams({ limit: "8" });
      if (cursor) params.set(direction, cursor);
      const endpoint = "/locations/" + encodeURIComponent(locationId2) + "/rankings/" + homeConfig.path + "?" + params.toString();
      const locationPromise = locationId2 === "global" ? Promise.resolve(null) : cocApi2(env, "/locations/" + encodeURIComponent(locationId2)).catch(() => null);
      const [result2, locationInfo] = await Promise.all([cocApi2(env, endpoint), locationPromise]);
      const report = buildRankingReport(result2, homeConfig.kind);
      const items2 = report?.items || [];
      if (!items2.length) return responseMessage2(
        tr2(interaction, "API kh\xF4ng tr\u1EA3 v\u1EC1 d\u1EEF li\u1EC7u x\u1EBFp h\u1EA1ng cho khu v\u1EF1c n\xE0y.", "The API returned no ranking data for this location."),
        [{ type: 1, components: [{
          type: 2,
          style: 2,
          custom_id: "coc_group:rankings",
          label: tr2(interaction, "Quay l\u1EA1i m\u1EE5c BXH", "Back to rankings"),
          emoji: { name: "\u21A9\uFE0F" }
        }] }],
        interaction
      );
      const page2 = Math.max(0, Math.min(999, Math.floor(Number(requestedPage) || 0)));
      const locationName2 = locationId2 === "global" ? vi ? "To\xE0n c\u1EA7u" : "Global" : localizeLocationName(vi ? locationInfo?.localizedName || locationInfo?.name || location || locationId2 : locationInfo?.name || location || locationId2, locationInfo?.countryCode, vi ? "vi" : "en");
      const number2 = /* @__PURE__ */ __name((value) => numberText(value, interaction), "number");
      const movement = /* @__PURE__ */ __name((item) => {
        if (item.previousRank === null || item.rank === null) return "";
        const difference = item.previousRank - item.rank;
        if (difference > 0) return " \u2022 \u2191" + number2(difference);
        if (difference < 0) return " \u2022 \u2193" + number2(Math.abs(difference));
        return " \u2022 \u21920";
      }, "movement");
      const rankCards = items2.map((item) => {
        const rankText = item.rank === null ? "\u2014" : "#" + number2(item.rank);
        const movementText = movement(item).replace(/^ • /, "");
        const fields = homeConfig.kind === "player" ? [
          { name: "XP", value: number2(item.expLevel), inline: true },
          { name: tr2(interaction, "C\xDAP", "TROPHIES"), value: number2(item.trophies), inline: true },
          { name: tr2(interaction, "GI\u1EA2I \u0110\u1EA4U", "LEAGUE"), value: item.league?.name ? localizePlayerLeagueName(item.league.name, vi ? "vi" : "en") : "\u2014", inline: true },
          { name: tr2(interaction, "HỘI", "CLAN"), value: item.clan?.name || (vi ? "Kh\xF4ng c\xF3 h\u1ED9i" : "No clan"), inline: true },
          {
            name: tr2(interaction, "TH\u1EAENG C\xD4NG / TH\u1EE6", "ATTACK / DEFENSE WINS"),
            value: number2(item.attackWins) + " / " + number2(item.defenseWins),
            inline: true
          }
        ] : [
          { name: tr2(interaction, "C\u1EA4P H\u1ED8I", "CLAN LEVEL"), value: number2(item.clanLevel), inline: true },
          { name: tr2(interaction, "\u0110I\u1EC2M H\u1ED8I", "CLAN POINTS"), value: number2(item.clanPoints), inline: true },
          { name: tr2(interaction, "TH\xC0NH VI\xCAN", "MEMBERS"), value: number2(item.members), inline: true },
          {
            name: tr2(interaction, "KHU V\u1EF0C", "LOCATION"),
            value: localizeLocationName(item.location?.name, item.location?.countryCode, vi ? "vi" : "en") || "\u2014",
            inline: false
          }
        ];
        const icon = homeConfig.kind === "player" ? item.league?.iconUrl || item.clan?.badgeUrl || getCocIconUrl(1000001, { language: vi ? "vi" : "en" }) : item.badgeUrl || getCocIconUrl(1000014, { language: vi ? "vi" : "en" });
        return makeEmbed2(
          interaction,
          rankText + " \u2022 " + String(item.name || "\u2014"),
          [item.tag || "", movementText].filter(Boolean).join(" \u2022 ") || tr2(interaction, "Th\xF4ng tin x\u1EBFp h\u1EA1ng c\xF4ng khai.", "Public ranking entry."),
          { thumbnail: icon, fields }
        );
      });
      const summaryEmbed = makeEmbed2(
        interaction,
        homeConfig.title + " \u2022 " + (vi ? "Trang " : "Page ") + pageNumber,
        summary.join("\n"),
        { thumbnail: getCocIconUrl(homeConfig.kind === "player" ? 1000001 : 1000014, { language: vi ? "vi" : "en" }) }
      );
      const embeds2 = [summaryEmbed, ...rankCards].slice(0, 10);
      const cursorDirection = cursor ? direction : "none";
      const pickerId = "coc_ranking_pick:" + mode + ":" + locationId2 + ":" + page2 + ":" + cursorDirection + (cursor ? ":" + encodeURIComponent(cursor) : "");
      const options2 = items2.map((item) => {
        const tag = String(item.tag || "").toUpperCase();
        if (!/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) return null;
        const rank = item.rank === null ? vi ? "H\u1EA1ng \u2014" : "Rank \u2014" : "#" + item.rank;
        const label = String(rank + " \u2022 " + (item.name || tag)).slice(0, 100);
        const description = homeConfig.kind === "player" ? String("XP " + number2(item.expLevel) + " \u2022 " + number2(item.trophies) + " \u{1F3C6}").slice(0, 100) : String("Lv " + number2(item.clanLevel) + " \u2022 " + number2(item.members) + (vi ? " th\xE0nh vi\xEAn" : " members")).slice(0, 100);
        return { label, value: tag, description };
      }).filter(Boolean);
      const components2 = [];
      if (options2.length && pickerId.length <= 100) components2.push({ type: 1, components: [{
        type: 3,
        custom_id: pickerId,
        placeholder: homeConfig.kind === "player" ? tr2(interaction, "Ch\u1ECDn ng\u01B0\u1EDDi ch\u01A1i \u0111\u1EC3 m\u1EDF h\u1ED3 s\u01A1", "Select a player to open profile") : tr2(interaction, "Ch\u1ECDn bang h\u1ED9i \u0111\u1EC3 m\u1EDF h\u1ED3 s\u01A1", "Select a clan to open profile"),
        min_values: 1,
        max_values: 1,
        options: options2
      }] });
      const cursorButton = /* @__PURE__ */ __name((cursorDir, marker, targetPage, label) => {
        const safeCursor = normalizeRankingCursor(marker);
        if (!safeCursor) return {
          type: 2,
          style: 2,
          label,
          custom_id: "coc_ranking_cursor_disabled_" + cursorDir,
          disabled: true
        };
        const id = "coc_ranking_cursor:" + mode + ":" + locationId2 + ":" + cursorDir + ":" + encodeURIComponent(safeCursor) + ":" + targetPage;
        return id.length <= 100 ? { type: 2, style: 2, label, custom_id: id } : { type: 2, style: 2, label, custom_id: "coc_ranking_cursor_disabled_" + cursorDir, disabled: true };
      }, "cursorButton");
      components2.push({ type: 1, components: [
        cursorButton("before", report.cursors.before, Math.max(0, page2 - 1), tr2(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous")),
        {
          type: 2,
          style: 2,
          label: (vi ? "Trang " : "Page ") + pageNumber,
          custom_id: "coc_ranking_page_disabled",
          disabled: true
        },
        cursorButton("after", report.cursors.after, page2 + 1, tr2(interaction, "Sau \u25B6", "Next \u25B6"))
      ] });
      components2.push({ type: 1, components: [{
        type: 2,
        style: 2,
        custom_id: "coc_group:rankings",
        label: tr2(interaction, "Quay l\u1EA1i m\u1EE5c BXH", "Back to rankings"),
        emoji: { name: "\u21A9\uFE0F" }
      }] });
      return responseEmbeds2(interaction, embeds2.slice(0, 10), components2);
    }
    if (mode === "builderPlayers" || mode === "builderClans" || mode === "capitalClans") {
      const builderConfig = {
        builderPlayers: {
          path: "players-builder-base",
          kind: "builderPlayer",
          title: vi ? "X\u1EBEP H\u1EA0NG NG\u01AF\u1EDCI CH\u01A0I C\u0102N C\u1EE8 TH\u1EE2 X\xC2Y" : "BUILDER BASE PLAYER RANKINGS"
        },
        builderClans: {
          path: "clans-builder-base",
          kind: "builderClan",
          title: vi ? "X\u1EBEP H\u1EA0NG HỘI C\u0102N C\u1EE8 TH\u1EE2 X\xC2Y" : "BUILDER BASE CLAN RANKINGS"
        },
        capitalClans: {
          path: "capitals",
          kind: "capitalClan",
          title: vi ? "X\u1EBEP H\u1EA0NG HỘI TH\u1EE6 \u0110\xD4" : "CLAN CAPITAL RANKINGS"
        }
      }[mode];
      const locationId2 = await resolveLocationId(env, location);
      const direction = ["after", "before"].includes(String(cursorState?.direction || "")) ? String(cursorState.direction) : "";
      const cursor = direction ? normalizeRankingCursor(cursorState?.cursor) : null;
      if (direction && !cursor) throw new Error("Con tr\u1ECF b\u1EA3ng x\u1EBFp h\u1EA1ng Builder Base kh\xF4ng h\u1EE3p l\u1EC7.");
      const params = new URLSearchParams({ limit: "8" });
      if (cursor) params.set(direction, cursor);
      const endpoint = "/locations/" + encodeURIComponent(locationId2) + "/rankings/" + builderConfig.path + "?" + params.toString();
      const locationPromise = locationId2 === "global" ? Promise.resolve(null) : cocApi2(env, "/locations/" + encodeURIComponent(locationId2)).catch(() => null);
      const [result2, locationInfo] = await Promise.all([cocApi2(env, endpoint), locationPromise]);
      const report = buildRankingReport(result2, builderConfig.kind);
      const items2 = report?.items || [];
      if (!items2.length) return responseMessage2(
        builderConfig.kind === "capitalClan" ? tr2(
          interaction,
          "API kh\xF4ng tr\u1EA3 v\u1EC1 d\u1EEF li\u1EC7u x\u1EBFp h\u1EA1ng Th\u1EE7 \u0111\xF4 cho khu v\u1EF1c n\xE0y.",
          "The API returned no Clan Capital rankings for this location."
        ) : tr2(
          interaction,
          "API kh\xF4ng tr\u1EA3 v\u1EC1 d\u1EEF li\u1EC7u x\u1EBFp h\u1EA1ng Builder Base cho khu v\u1EF1c n\xE0y.",
          "The API returned no Builder Base rankings for this location."
        ),
        [{ type: 1, components: [{
          type: 2,
          style: 2,
          custom_id: "coc_group:rankings",
          label: tr2(interaction, "Quay l\u1EA1i m\u1EE5c BXH", "Back to rankings"),
          emoji: { name: "\u21A9\uFE0F" }
        }] }],
        interaction
      );
      const page2 = Math.max(0, Math.min(999, Math.floor(Number(requestedPage) || 0)));
      const locationName2 = locationId2 === "global" ? vi ? "To\xE0n c\u1EA7u" : "Global" : localizeLocationName(vi ? locationInfo?.localizedName || locationInfo?.name || location || locationId2 : locationInfo?.name || location || locationId2, locationInfo?.countryCode, vi ? "vi" : "en");
      const number2 = /* @__PURE__ */ __name((value) => numberText(value, interaction), "number");
      const movement = /* @__PURE__ */ __name((item) => {
        if (item.previousRank === null || item.rank === null) return "";
        const difference = item.previousRank - item.rank;
        if (difference > 0) return " \u2022 \u2191" + number2(difference);
        if (difference < 0) return " \u2022 \u2193" + number2(Math.abs(difference));
        return " \u2022 \u21920";
      }, "movement");
      const rankCards = items2.map((item) => {
        const rankText = item.rank === null ? "\u2014" : "#" + number2(item.rank);
        const movementText = movement(item).replace(/^ • /, "");
        const fields = builderConfig.kind === "builderPlayer" ? [
          { name: "XP", value: number2(item.expLevel), inline: true },
          {
            name: tr2(interaction, "C\xDAP NH\xC0 TH\u1EE2 X\xC2Y", "BUILDER BASE TROPHIES"),
            value: number2(item.builderBaseTrophies),
            inline: true
          },
          {
            name: tr2(interaction, "GI\u1EA2I \u0110\u1EA4U", "LEAGUE"),
            value: item.builderBaseLeague?.name ? localizePlayerLeagueName(item.builderBaseLeague.name, vi ? "vi" : "en") : "\u2014",
            inline: true
          },
          {
            name: tr2(interaction, "HỘI", "CLAN"),
            value: item.clan?.name || (vi ? "Kh\xF4ng c\xF3 h\u1ED9i" : "No clan"),
            inline: false
          }
        ] : builderConfig.kind === "capitalClan" ? [
          { name: tr2(interaction, "C\u1EA4P H\u1ED8I", "CLAN LEVEL"), value: number2(item.clanLevel), inline: true },
          { name: tr2(interaction, "\u0110I\u1EC2M TH\u1EE6 \u0110\xD4", "Capital points"), value: number2(item.clanCapitalPoints), inline: true },
          { name: tr2(interaction, "\u0110I\u1EC2M H\u1ED8I", "CLAN POINTS"), value: number2(item.clanPoints), inline: true },
          { name: tr2(interaction, "TH\xC0NH VI\xCAN", "MEMBERS"), value: number2(item.members), inline: true },
          {
            name: tr2(interaction, "KHU V\u1EF0C", "LOCATION"),
            value: localizeLocationName(item.location?.name, item.location?.countryCode, vi ? "vi" : "en") || "\u2014",
            inline: false
          }
        ] : [
          { name: tr2(interaction, "C\u1EA4P H\u1ED8I", "CLAN LEVEL"), value: number2(item.clanLevel), inline: true },
          {
            name: tr2(interaction, "\u0110I\u1EC2M NH\xC0 TH\u1EE2 X\xC2Y", "BUILDER BASE POINTS"),
            value: number2(item.clanBuilderBasePoints),
            inline: true
          },
          { name: tr2(interaction, "TH\xC0NH VI\xCAN", "MEMBERS"), value: number2(item.members), inline: true },
          {
            name: tr2(interaction, "KHU V\u1EF0C", "LOCATION"),
            value: localizeLocationName(item.location?.name, item.location?.countryCode, vi ? "vi" : "en") || "\u2014",
            inline: false
          }
        ];
        return makeEmbed2(
          interaction,
          rankText + " \u2022 " + String(item.name || "\u2014"),
          [item.tag || "", movementText].filter(Boolean).join(" \u2022 ") || tr2(interaction, "Th\xF4ng tin x\u1EBFp h\u1EA1ng c\xF4ng khai.", "Public ranking entry."),
          { thumbnail: item.badgeUrl || item.clan?.badgeUrl || getCocIconUrl(builderConfig.kind === "builderPlayer" ? 1000034 : 1000014, { language: vi ? "vi" : "en" }), fields }
        );
      });
      const summaryEmbed = makeEmbed2(
        interaction,
        builderConfig.title + " \u2022 " + (vi ? "Trang " : "Page ") + pageNumber,
        summary.join("\n"),
        { thumbnail: getCocIconUrl(builderConfig.kind === "builderPlayer" ? 1000034 : 1000014, { language: vi ? "vi" : "en" }) }
      );
      const embeds2 = [summaryEmbed, ...rankCards].slice(0, 10);
      const cursorDirection = cursor ? direction : "none";
      const pickerId = "coc_ranking_pick:" + mode + ":" + locationId2 + ":" + page2 + ":" + cursorDirection + (cursor ? ":" + encodeURIComponent(cursor) : "");
      const options2 = items2.map((item) => {
        const tag = String(item.tag || "").toUpperCase();
        if (!/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) return null;
        const rank = item.rank === null ? vi ? "H\u1EA1ng \u2014" : "Rank \u2014" : "#" + item.rank;
        const label = String(rank + " \u2022 " + (item.name || tag)).slice(0, 100);
        const description = builderConfig.kind === "builderPlayer" ? String("XP " + number2(item.expLevel) + " \u2022 BB " + number2(item.builderBaseTrophies) + (item.builderBaseLeague?.name ? " \u2022 " + localizePlayerLeagueName(item.builderBaseLeague.name, vi ? "vi" : "en") : "")).slice(0, 100) : builderConfig.kind === "capitalClan" ? String((vi ? "Th\u1EE7 \u0111\xF4 " : "Capital ") + number2(item.clanCapitalPoints) + " \u2022 " + (vi ? "C\u1EA5p " : "Lv ") + number2(item.clanLevel) + " \u2022 " + number2(item.members) + (vi ? " th\xE0nh vi\xEAn" : " members")).slice(0, 100) : String((vi ? "\u0110i\u1EC3m C\u0103n c\u1EE9 th\u1EE3 x\xE2y " : "BB ") + number2(item.clanBuilderBasePoints) + " \u2022 " + (vi ? "C\u1EA5p " : "Lv ") + number2(item.clanLevel) + " \u2022 " + number2(item.members) + (vi ? " th\xE0nh vi\xEAn" : " members")).slice(0, 100);
        return { label, value: tag, description };
      }).filter(Boolean);
      const components2 = [];
      if (options2.length && pickerId.length <= 100) components2.push({ type: 1, components: [{
        type: 3,
        custom_id: pickerId,
        placeholder: builderConfig.kind === "builderPlayer" ? tr2(interaction, "Ch\u1ECDn ng\u01B0\u1EDDi ch\u01A1i \u0111\u1EC3 m\u1EDF h\u1ED3 s\u01A1", "Select a player to open profile") : tr2(interaction, "Ch\u1ECDn bang h\u1ED9i \u0111\u1EC3 m\u1EDF h\u1ED3 s\u01A1", "Select a clan to open profile"),
        min_values: 1,
        max_values: 1,
        options: options2
      }] });
      const cursorButton = /* @__PURE__ */ __name((cursorDir, marker, targetPage, label) => {
        const safeCursor = normalizeRankingCursor(marker);
        if (!safeCursor) return {
          type: 2,
          style: 2,
          label,
          custom_id: "coc_ranking_cursor_disabled_" + cursorDir,
          disabled: true
        };
        const id = "coc_ranking_cursor:" + mode + ":" + locationId2 + ":" + cursorDir + ":" + encodeURIComponent(safeCursor) + ":" + targetPage;
        return id.length <= 100 ? { type: 2, style: 2, label, custom_id: id } : { type: 2, style: 2, label, custom_id: "coc_ranking_cursor_disabled_" + cursorDir, disabled: true };
      }, "cursorButton");
      components2.push({ type: 1, components: [
        cursorButton("before", report.cursors.before, Math.max(0, page2 - 1), tr2(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous")),
        {
          type: 2,
          style: 2,
          label: (vi ? "Trang " : "Page ") + pageNumber,
          custom_id: "coc_ranking_page_disabled",
          disabled: true
        },
        cursorButton("after", report.cursors.after, page2 + 1, tr2(interaction, "Sau \u25B6", "Next \u25B6"))
      ] });
      components2.push({ type: 1, components: [{
        type: 2,
        style: 2,
        custom_id: "coc_group:rankings",
        label: tr2(interaction, "Quay l\u1EA1i m\u1EE5c BXH", "Back to rankings"),
        emoji: { name: "\u21A9\uFE0F" }
      }] });
      return responseEmbeds2(interaction, embeds2.slice(0, 10), components2);
    }
    const config = {
      players: { path: "players", title: vi ? "X\u1EBEP H\u1EA0NG NG\u01AF\u1EDCI CH\u01A0I" : "PLAYER RANKINGS", kind: "player" },
      clans: { path: "clans", title: vi ? "X\u1EBEP H\u1EA0NG HỘI" : "CLAN RANKINGS", kind: "clan" }
    }[mode];
    if (!config) throw new Error("Lo\u1EA1i b\u1EA3ng x\u1EBFp h\u1EA1ng kh\xF4ng h\u1EE3p l\u1EC7.");
    const locationId = await resolveLocationId(env, location);
    const locationName = locationId === "global" ? vi ? "To\xE0n c\u1EA7u" : "Global" : vi ? /^[A-Za-z]{2,4}$/.test(String(location || "")) ? localizeLocationName(location, location, "vi") : "Khu v\u1EF1c " + String(location || locationId) : locationId === String(location) ? "Location ID " + locationId : String(location);
    const result = await cocApi2(env, "/locations/" + encodeURIComponent(locationId) + "/rankings/" + config.path + "?limit=50");
    const items = Array.isArray(result?.items) ? result.items : [];
    if (!items.length) return responseMessage2(
      tr2(
        interaction,
        "Kh\xF4ng c\xF3 d\u1EEF li\u1EC7u x\u1EBFp h\u1EA1ng cho khu v\u1EF1c n\xE0y.",
        "No ranking data is available for this location."
      ),
      [{ type: 1, components: [{
        type: 2,
        style: 2,
        custom_id: "coc_group:rankings",
        label: tr2(interaction, "Quay l\u1EA1i BXH", "Back to rankings"),
        emoji: { name: "\u21A9\uFE0F" }
      }] }],
      interaction
    );
    const pageSize = 20;
    const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
    const page = Math.max(0, Math.min(pageCount - 1, Math.floor(Number(requestedPage) || 0)));
    const pageItems = items.slice(page * pageSize, (page + 1) * pageSize);
    const rows = pageItems.map((item, index) => {
      const rank = item.rank ?? page * pageSize + index + 1;
      if (config.kind === "player") {
        const trophyText = mode === "builderPlayers" ? "BB " + numberText(item.builderBaseTrophies, interaction) : "\u{1F3C6} " + numberText(item.trophies, interaction);
        const leagueName = mode === "builderPlayers" ? item.builderBaseLeague?.name : item.league?.name;
        const wins = mode === "players" ? " \u2022 " + (vi ? "Th\u1EAFng c\xF4ng/th\u1EE7 " : "Attack/defense wins ") + numberText(item.attackWins, interaction) + "/" + numberText(item.defenseWins, interaction) : "";
        return rank + ". " + String(item.name || "\u2014") + " " + String(item.tag || "") + " \u2022 XP " + fmt3(item.expLevel) + " \u2022 " + trophyText + (leagueName ? " \u2022 " + leagueName : "") + wins;
      }
      const points = mode === "capitalClans" ? "Capital " + numberText(item.clanCapitalPoints, interaction) : mode === "builderClans" ? "BB " + numberText(item.clanBuilderBasePoints ?? item.builderBasePoints, interaction) : "\u{1F3C6} " + numberText(item.clanPoints, interaction);
      return rank + ". " + String(item.name || "\u2014") + " " + String(item.tag || "") + " \u2022 " + points + " \u2022 Lv " + fmt3(item.clanLevel ?? item.level) + " \u2022 " + fmt3(item.members ?? item.memberCount);
    });
    const embeds = splitLines(rows, 3200).map((chunk, index) => makeEmbed2(
      interaction,
      config.title + " \u2022 " + (page + 1) + "/" + pageCount + (rows.length > 20 ? " \u2022 " + (index + 1) : ""),
      (index === 0 ? (vi ? "Khu v\u1EF1c: " : "Location: ") + locationName + " \u2022 Top " + items.length + "\n" : "") + chunk
    ));
    const options = pageItems.map((item, index) => {
      const tag = String(item.tag || "").toUpperCase();
      if (!/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) return null;
      const rank = item.rank ?? page * pageSize + index + 1;
      const details = config.kind === "player" ? "TH" + fmt3(item.townHallLevel) + " \u2022 " + numberText(item.trophies ?? item.builderBaseTrophies, interaction) + " \u{1F3C6}" : "Lv" + fmt3(item.clanLevel ?? item.level) + " \u2022 " + fmt3(item.members ?? item.memberCount) + " " + (vi ? "th\xE0nh vi\xEAn" : "members");
      return {
        label: String(rank + ". " + (item.name || tag)).slice(0, 100),
        value: tag,
        description: String(details).slice(0, 100)
      };
    }).filter(Boolean);
    const components = [];
    if (options.length) components.push({ type: 1, components: [{
      type: 3,
      custom_id: "coc_ranking_pick:" + mode + ":" + locationId + ":" + page,
      placeholder: tr2(interaction, "Ch\u1ECDn ng\u01B0\u1EDDi ch\u01A1i / h\u1ED9i \u0111\u1EC3 xem h\u1ED3 s\u01A1", "Select a player / clan to open profile"),
      min_values: 1,
      max_values: 1,
      options
    }] });
    components.push({ type: 1, components: [
      {
        type: 2,
        style: 2,
        label: tr2(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"),
        custom_id: "coc_ranking_page:" + mode + ":" + locationId + ":" + Math.max(0, page - 1),
        disabled: page <= 0
      },
      {
        type: 2,
        style: 2,
        label: page + 1 + "/" + pageCount,
        custom_id: "coc_ranking_page:" + mode + ":" + locationId + ":" + page,
        disabled: true
      },
      {
        type: 2,
        style: 2,
        label: tr2(interaction, "Sau \u25B6", "Next \u25B6"),
        custom_id: "coc_ranking_page:" + mode + ":" + locationId + ":" + Math.min(pageCount - 1, page + 1),
        disabled: page >= pageCount - 1
      }
    ] });
    components.push({ type: 1, components: [{
      type: 2,
      style: 2,
      custom_id: "coc_group:rankings",
      label: tr2(interaction, "Quay l\u1EA1i m\u1EE5c BXH", "Back to rankings"),
      emoji: { name: "\u21A9\uFE0F" }
    }] });
    return responseEmbeds2(interaction, embeds.slice(0, 10), components);
  }
  __name(renderRanking, "renderRanking");
  async function renderLeagueCatalogues(env, interaction) {
    const vi = isVietnamese5(interaction);
    const resources = [
      ["leagues", vi ? "GI\u1EA2I \u0110\u1EA4U NG\u01AF\u1EDCI CH\u01A0I" : "PLAYER LEAGUES"],
      ["warleagues", vi ? "GI\u1EA2I CHI\u1EBEN TRANH" : "WAR LEAGUES"],
      ["builderbaseleagues", vi ? "GI\u1EA2I TH\u1EE2 X\xC2Y" : "BUILDER BASE LEAGUES"],
      ["capitalleagues", vi ? "GI\u1EA2I TH\u1EE6 \u0110\xD4" : "CAPITAL LEAGUES"],
      ["leaguetiers", vi ? "C\xC1C B\u1EACC GI\u1EA2I \u0110\u1EA4U" : "LEAGUE TIERS"]
    ];
    const results = await Promise.all(resources.map(async ([path, title]) => {
      try {
        const response = await cocApi2(env, "/" + path + "?limit=50");
        const items = Array.isArray(response?.items) ? response.items : [];
        return { path, title, items, rows: items.map((item) => (vi && item.name ? localizePlayerLeagueName(item.name, "vi") : String(item.name || item.id || "\u2014")) + " \u2022 ID " + fmt3(item.id)) };
      } catch (error) {
        return { path, title, items: [], rows: [tr2(interaction, "Kh\xF4ng t\u1EA3i \u0111\u01B0\u1EE3c: ", "Unavailable: ") + String(error?.message || error).slice(0, 100)] };
      }
    }));
    const embeds = [];
    for (const result of results) {
      const chunks = splitLines(result.rows.length ? result.rows : [tr2(interaction, "Kh\xF4ng c\xF3 d\u1EEF li\u1EC7u.", "No data.")]);
      const iconCandidates = result.items.flatMap((item) => [
        item?.iconUrls?.medium,
        item?.iconUrls?.small,
        item?.iconUrls?.large,
        item?.badgeUrls?.medium,
        item?.badgeUrls?.small,
        item?.badgeUrls?.large
      ]);
      const catalogueIcon = iconCandidates.map((candidate) => {
        if (typeof candidate !== "string") return null;
        try {
          const url = new URL(candidate);
          return url.protocol === "https:" && url.hostname && !url.username && !url.password ? url.toString() : null;
        } catch {
          return null;
        }
      }).find(Boolean) || COC_APP_ICON;
      for (const [index, chunk] of chunks.entries()) {
        if (embeds.length >= 10) break;
        embeds.push(makeEmbed2(
          interaction,
          result.title + (chunks.length > 1 ? " \u2022 " + (index + 1) : ""),
          chunk,
          { thumbnail: catalogueIcon }
        ));
      }
    }
    const playerLeagues = results.find((result) => result.path === "leagues")?.items || [];
    const legendLeague = playerLeagues.find((item) => String(item.id || "") === LEGEND_LEAGUE_ID || String(item.name || "").trim().toLowerCase() === "legend league");
    const legendId = String(legendLeague?.id || "");
    const options = /^\d{1,12}$/.test(legendId) ? [{
      label: String(vi ? localizePlayerLeagueName(legendLeague.name || "Legend League", "vi") : legendLeague.name || "Legend League").slice(0, 100),
      value: legendId,
      description: tr2(interaction, "Gi\u1EA3i \u0111\u1EA5u duy nh\u1EA5t c\xF3 d\u1EEF li\u1EC7u m\xF9a v\xE0 BXH l\u1ECBch s\u1EED", "The only League with season history and rankings")
    }] : [];
    const components = options.length ? [{ type: 1, components: [{
      type: 3,
      custom_id: "coc_league_catalogue_pick",
      placeholder: tr2(interaction, "Ch\u1ECDn Gi\u1EA3i Huy\u1EC1n tho\u1EA1i \u0111\u1EC3 xem m\xF9a v\xE0 BXH", "Select Legend League seasons and rankings"),
      min_values: 1,
      max_values: 1,
      options
    }] }] : [];
    components.push({ type: 1, components: [{
      type: 2,
      style: 2,
      custom_id: "coc_group:leagues",
      label: tr2(interaction, "Quay l\u1EA1i BXH", "Back to rankings"),
      emoji: { name: "\u21A9\uFE0F" }
    }] });
    return responseEmbeds2(interaction, embeds, components);
  }
  __name(renderLeagueCatalogues, "renderLeagueCatalogues");
  async function renderLeagueSeasons(env, interaction, leagueId, seasonId, pageCursor = null, requestedPage = 0, returnSeasonListPage = 0, returnSeasonListCursor = null) {
    const id = String(leagueId || "").trim();
    if (!/^\d{1,12}$/.test(id)) {
      throw new Error(tr2(interaction, "M\xE3 gi\u1EA3i \u0111\u1EA5u kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid League ID."));
    }
    if (id !== LEGEND_LEAGUE_ID) {
      throw new Error(tr2(
        interaction,
        "API ch\u1EC9 cung c\u1EA5p m\xF9a gi\u1EA3i v\xE0 BXH l\u1ECBch s\u1EED cho Gi\u1EA3i Huy\u1EC1n tho\u1EA1i (ID " + LEGEND_LEAGUE_ID + ").",
        "The API only provides season history and rankings for Legend League (ID " + LEGEND_LEAGUE_ID + ")."
      ));
    }
    const pageNumber2 = Math.max(0, Math.min(999, Math.floor(Number(requestedPage) || 0)));
    const validCursorState = /* @__PURE__ */ __name((value) => {
      if (!value || !["after", "before"].includes(value.direction)) return null;
      const cursor = normalizeLeagueCursor(value.cursor);
      return cursor ? { direction: value.direction, cursor } : null;
    }, "validCursorState");
    const listReturnCursor = validCursorState(returnSeasonListCursor);
    const buildSeasonListPageId = /* @__PURE__ */ __name((page, cursorState) => {
      const direction = cursorState?.direction || "none";
      const cursor = cursorState?.cursor ? encodeURIComponent(cursorState.cursor) : "";
      const customId = "coc_lsp:" + id + ":" + direction + ":" + cursor + ":" + Math.max(0, Math.min(999, Number(page) || 0));
      return customId.length <= 100 ? customId : "coc_lsp:" + id + ":none::0";
    }, "buildSeasonListPageId");
    if (seasonId !== void 0 && seasonId !== null && String(seasonId).trim()) {
      const season = String(seasonId).trim();
      if (!/^[A-Za-z0-9._-]{1,24}$/.test(season)) {
        throw new Error(tr2(interaction, "M\xE3 m\xF9a gi\u1EA3i kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid Season ID."));
      }
      const params2 = new URLSearchParams({ limit: "8" });
      if (pageCursor) {
        const rankingCursor = validCursorState(pageCursor);
        if (!rankingCursor) throw new Error(tr2(interaction, "Con tr\u1ECF BXH m\xF9a kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid season ranking cursor."));
        params2.set(rankingCursor.direction, rankingCursor.cursor);
      }
      const result2 = await cocApi2(env, "/leagues/" + encodeURIComponent(id) + "/seasons/" + encodeURIComponent(season) + "?" + params2.toString());
      const report2 = buildLeagueSeasonRankingReport(result2);
      const items2 = report2?.items || [];
      const backToSeasonsId = buildSeasonListPageId(returnSeasonListPage, listReturnCursor);
      if (!items2.length) return responseMessage2(
        tr2(
          interaction,
          "Kh\xF4ng c\xF3 d\u1EEF li\u1EC7u BXH cho m\xF9a Gi\u1EA3i Huy\u1EC1n tho\u1EA1i n\xE0y.",
          "No Legend League ranking data is available for this season."
        ),
        [{ type: 1, components: [{
          type: 2,
          style: 2,
          custom_id: backToSeasonsId,
          label: tr2(interaction, "Quay l\u1EA1i danh s\xE1ch m\xF9a", "Back to season list"),
          emoji: { name: "\u21A9\uFE0F" }
        }] }],
        interaction
      );
      const vi = isVietnamese5(interaction);
      const rankCards = items2.map((item) => {
        const movement = item.rank !== null && item.previousRank !== null ? item.previousRank > item.rank ? "\u2191" + fmt3(item.previousRank - item.rank) : item.previousRank < item.rank ? "\u2193" + fmt3(item.rank - item.previousRank) : "\u21920" : "";
        const clan = item.clan?.name ? item.clan.name + (item.clan.tag ? " " + item.clan.tag : "") : tr2(interaction, "Kh\xF4ng c\xF3 bang h\u1ED9i", "No clan");
        const fields = [
          { name: "XP", value: numberText(item.expLevel, interaction), inline: true },
          { name: tr2(interaction, "C\xDAP", "TROPHIES"), value: numberText(item.trophies, interaction), inline: true },
          { name: tr2(interaction, "TH\u1EAENG T\u1EA4N C\xD4NG", "ATTACK WINS"), value: numberText(item.attackWins, interaction), inline: true },
          { name: tr2(interaction, "TH\u1EAENG PH\xD2NG TH\u1EE6", "DEFENSE WINS"), value: numberText(item.defenseWins, interaction), inline: true },
          { name: tr2(interaction, "HỘI", "CLAN"), value: clan, inline: false }
        ];
        return makeEmbed2(
          interaction,
          "#" + (item.rank === null ? "\u2014" : fmt3(item.rank)) + " \u2022 " + String(item.name || "\u2014"),
          [item.tag || "", movement].filter(Boolean).join(" \u2022 ") || tr2(interaction, "Th\u1EE9 h\u1EA1ng m\xF9a Gi\u1EA3i Huy\u1EC1n tho\u1EA1i.", "Legend League season ranking."),
          { thumbnail: item.clan?.badgeUrl || COC_APP_ICON, fields }
        );
      });
      const embeds2 = [
        makeEmbed2(
          interaction,
          tr2(interaction, "BXH GI\u1EA2I HUY\u1EC0N THO\u1EA0I ", "LEGEND LEAGUE SEASON RANKINGS ") + season,
          (vi ? "S\u1ED1 ng\u01B0\u1EDDi ch\u01A1i trang n\xE0y: " : "Players on this page: ") + items2.length,
          { thumbnail: COC_APP_ICON }
        ),
        ...rankCards
      ].slice(0, 10);
      const cursors2 = report2?.cursors || {};
      const makeRankingCursorButton = /* @__PURE__ */ __name((direction, value, label) => {
        if (!value) return null;
        const base = "coc_lr:" + id + ":" + encodeURIComponent(season) + ":" + direction + ":" + encodeURIComponent(value) + ":" + pageNumber2;
        const withListState = base + ":" + (listReturnCursor?.direction || "none") + ":" + (listReturnCursor?.cursor ? encodeURIComponent(listReturnCursor.cursor) : "");
        const rankOnly = base + ":none:";
        const customId = [withListState, rankOnly].find((candidate) => candidate.length <= 100);
        if (!customId) return null;
        return { type: 2, style: 2, label, custom_id: customId };
      }, "makeRankingCursorButton");
      const previousButton = makeRankingCursorButton("before", cursors2.before, tr2(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous")) || { type: 2, style: 2, label: tr2(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"), custom_id: "coc_lr_disabled", disabled: true };
      const nextButton = makeRankingCursorButton("after", cursors2.after, tr2(interaction, "Sau \u25B6", "Next \u25B6")) || { type: 2, style: 2, label: tr2(interaction, "Sau \u25B6", "Next \u25B6"), custom_id: "coc_lr_disabled", disabled: true };
      const rankDirection = pageCursor?.direction || "none";
      const rankCursor = pageCursor?.cursor ? encodeURIComponent(String(pageCursor.cursor)) : "";
      const listDirection = listReturnCursor?.direction || "none";
      const listCursor = listReturnCursor?.cursor ? encodeURIComponent(String(listReturnCursor.cursor)) : "";
      const pickCandidates = [
        "coc_lpp:" + id + ":" + encodeURIComponent(season) + ":" + pageNumber2 + ":" + rankDirection + ":" + rankCursor + ":" + listDirection + ":" + listCursor,
        "coc_lpp:" + id + ":" + encodeURIComponent(season) + ":" + pageNumber2 + ":" + rankDirection + ":" + rankCursor + ":none:",
        "coc_lpp:" + id + ":" + encodeURIComponent(season) + ":" + pageNumber2 + ":none::" + listDirection + ":" + listCursor,
        "coc_lpp:" + id + ":" + encodeURIComponent(season) + ":" + pageNumber2 + ":none::none:"
      ];
      const pickerCustomId = pickCandidates.find((value) => value.length <= 100);
      const options2 = items2.slice(0, 25).map((item) => {
        if (!item.tag) return null;
        const stats = [
          item.trophies === null ? null : numberText(item.trophies, interaction) + " \u{1F3C6}",
          item.attackWins === null ? null : "A" + numberText(item.attackWins, interaction),
          item.defenseWins === null ? null : "D" + numberText(item.defenseWins, interaction)
        ].filter(Boolean).join(" \u2022 ");
        return {
          label: String((item.rank === null ? "\u2014" : item.rank) + ". " + (item.name || item.tag)).slice(0, 100),
          value: item.tag,
          description: String(stats || tr2(interaction, "Ng\u01B0\u1EDDi ch\u01A1i Gi\u1EA3i Huy\u1EC1n tho\u1EA1i", "Legend League player")).slice(0, 100)
        };
      }).filter(Boolean);
      const components2 = [];
      if (options2.length && pickerCustomId) components2.push({ type: 1, components: [{
        type: 3,
        custom_id: pickerCustomId,
        placeholder: tr2(interaction, "Ch\u1ECDn ng\u01B0\u1EDDi ch\u01A1i \u0111\u1EC3 xem h\u1ED3 s\u01A1", "Select a player to open profile"),
        min_values: 1,
        max_values: 1,
        options: options2
      }] });
      components2.push({ type: 1, components: [previousButton, nextButton] });
      components2.push({ type: 1, components: [{
        type: 2,
        style: 2,
        custom_id: backToSeasonsId,
        label: tr2(interaction, "Quay l\u1EA1i danh s\xE1ch m\xF9a", "Back to season list"),
        emoji: { name: "\u21A9\uFE0F" }
      }] });
      return responseEmbeds2(interaction, embeds2.slice(0, 10), components2);
    }
    const seasonListCursor = validCursorState(pageCursor);
    if (pageCursor && !seasonListCursor) {
      throw new Error(tr2(interaction, "Con tr\u1ECF danh s\xE1ch m\xF9a kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid season list cursor."));
    }
    const params = new URLSearchParams({ limit: "25" });
    if (seasonListCursor) params.set(seasonListCursor.direction, seasonListCursor.cursor);
    const result = await cocApi2(env, "/leagues/" + encodeURIComponent(id) + "/seasons?" + params.toString());
    const report = buildLeagueSeasonListReport(result);
    const items = report?.items || [];
    if (!items.length) return responseMessage2(
      tr2(
        interaction,
        "API kh\xF4ng tr\u1EA3 v\u1EC1 m\xF9a Gi\u1EA3i Huy\u1EC1n tho\u1EA1i cho y\xEAu c\u1EA7u n\xE0y.",
        "The API returned no Legend League seasons for this request."
      ),
      [{ type: 1, components: [{
        type: 2,
        style: 2,
        custom_id: "coc_league_catalogue_back",
        label: tr2(interaction, "Quay l\u1EA1i danh s\xE1ch gi\u1EA3i \u0111\u1EA5u", "Back to League catalogue"),
        emoji: { name: "\u21A9\uFE0F" }
      }] }],
      interaction
    );
    const rows = items.map((item) => item.id + (item.name ? " \u2022 " + item.name : ""));
    const embeds = splitLines(rows, 3200).map((chunk, index) => makeEmbed2(
      interaction,
      tr2(interaction, "M\xD9A GI\u1EA2I HUY\u1EC0N THO\u1EA0I ", "LEGEND LEAGUE SEASONS ") + (pageNumber2 + 1) + (splitLines(rows, 3200).length > 1 ? " \u2022 " + (index + 1) : ""),
      (isVietnamese5(interaction) ? "S\u1ED1 m\xF9a trang n\xE0y: " : "Seasons on this page: ") + items.length + "\n" + chunk
    ));
    const options = items.slice(0, 25).map((item) => ({
      label: String(item.id + (item.name ? " \u2022 " + item.name : "")).slice(0, 100),
      value: item.id,
      description: tr2(interaction, "M\u1EDF BXH c\u1EE7a m\xF9a n\xE0y", "Open this season's rankings")
    }));
    const seasonPickBaseId = "coc_league_season_pick:" + id + ":" + pageNumber2;
    const seasonPickWithCursor = seasonPickBaseId + ":" + (seasonListCursor?.direction || "none") + ":" + (seasonListCursor?.cursor ? encodeURIComponent(seasonListCursor.cursor) : "");
    const seasonPickId = seasonPickWithCursor.length <= 100 ? seasonPickWithCursor : seasonPickBaseId;
    const components = [{
      type: 1,
      components: [{
        type: 3,
        custom_id: seasonPickId,
        placeholder: tr2(interaction, "Ch\u1ECDn m\xF9a \u0111\u1EC3 m\u1EDF b\u1EA3ng x\u1EBFp h\u1EA1ng", "Select a season to open its rankings"),
        min_values: 1,
        max_values: 1,
        options
      }]
    }];
    const cursors = report?.cursors || {};
    const makeSeasonPageButton = /* @__PURE__ */ __name((direction, value, label, fallbackDisabled) => {
      if (!value) return { type: 2, style: 2, label, custom_id: "coc_lsp_disabled", disabled: true };
      const customId = "coc_lsp:" + id + ":" + direction + ":" + encodeURIComponent(value) + ":" + (direction === "after" ? pageNumber2 + 1 : Math.max(0, pageNumber2 - 1));
      if (customId.length > 100) return { type: 2, style: 2, label, custom_id: "coc_lsp_disabled", disabled: true };
      return { type: 2, style: 2, label, custom_id: customId };
    }, "makeSeasonPageButton");
    components.push({ type: 1, components: [
      makeSeasonPageButton("before", cursors.before, tr2(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous")),
      { type: 2, style: 2, label: String(pageNumber2 + 1), custom_id: "coc_lsp_page_disabled", disabled: true },
      makeSeasonPageButton("after", cursors.after, tr2(interaction, "Sau \u25B6", "Next \u25B6"))
    ] });
    components.push({ type: 1, components: [{
      type: 2,
      style: 2,
      custom_id: "coc_league_catalogue_back",
      label: tr2(interaction, "Quay l\u1EA1i danh s\xE1ch gi\u1EA3i \u0111\u1EA5u", "Back to League catalogue"),
      emoji: { name: "\u21A9\uFE0F" }
    }] });
    return responseEmbeds2(interaction, embeds, components);
  }
  __name(renderLeagueSeasons, "renderLeagueSeasons");
  async function renderGoldPass(env, interaction) {
    const season = await cocApi2(env, "/goldpass/seasons/current");
    const report = buildGoldPassReport(season);
    const vi = isVietnamese5(interaction);
    const lines = [];
    if (report?.startAt !== null && report?.startAt !== void 0) {
      lines.push((vi ? "B\u1EAFt \u0111\u1EA7u: " : "Starts: ") + dateText(season.startTime, interaction));
    }
    if (report?.endAt !== null && report?.endAt !== void 0) {
      lines.push((vi ? "K\u1EBFt th\xFAc: " : "Ends: ") + dateText(season.endTime, interaction));
    }
    const statusText = {
      active: tr2(interaction, "\u0110ANG DI\u1EC4N RA", "IN PROGRESS"),
      upcoming: tr2(interaction, "S\u1EAEP B\u1EAET \u0110\u1EA6U", "UPCOMING"),
      ended: tr2(interaction, "\u0110\xC3 K\u1EBET TH\xDAC", "ENDED"),
      unknown: tr2(interaction, "CH\u01AFA \u0110\u1EE6 D\u1EEE LI\u1EC6U", "STATUS UNAVAILABLE")
    }[report?.status || "unknown"];
    lines.push((vi ? "Tr\u1EA1ng th\xE1i: " : "Status: ") + statusText);
    if (report && report.progressPercent !== null) {
      const filled = Math.round(report.progressPercent / 10);
      const bar = "\u2588".repeat(filled) + "\u2591".repeat(10 - filled);
      lines.push((vi ? "Ti\u1EBFn \u0111\u1ED9 th\u1EDDi gian: " : "Season time progress: ") + bar + " " + report.progressPercent + "%");
      if (report.remainingTarget && report.remainingMs !== null) {
        const days = Math.floor(report.remainingMs / 864e5);
        const hours = Math.floor(report.remainingMs % 864e5 / 36e5);
        const target = report.remainingTarget === "start" ? tr2(interaction, "b\u1EAFt \u0111\u1EA7u m\xF9a", "season start") : tr2(interaction, "k\u1EBFt th\xFAc m\xF9a", "season end");
        const countdown = vi ? days + " ng\xE0y " + hours + " gi\u1EDD" : days + " days " + hours + " hours";
        lines.push((vi ? "C\xF2n \u0111\u1EBFn " : "Time until ") + target + ": " + countdown);
      } else if (report.status === "ended") {
        lines.push(tr2(interaction, "M\xF9a Th\u1EBB V\xE0ng hi\u1EC7n t\u1EA1i \u0111\xE3 k\u1EBFt th\xFAc.", "The current Gold Pass season has ended."));
      }
      const totalDays = Math.round(report.totalMs / 864e5 * 10) / 10;
      lines.push((vi ? "Th\u1EDDi l\u01B0\u1EE3ng m\xF9a: " : "Season duration: ") + totalDays + (vi ? " ng\xE0y" : " days"));
    } else {
      lines.push(tr2(
        interaction,
        "Kh\xF4ng th\u1EC3 t\xEDnh ti\u1EBFn \u0111\u1ED9 v\xEC API kh\xF4ng tr\u1EA3 v\u1EC1 kho\u1EA3ng th\u1EDDi gian h\u1EE3p l\u1EC7.",
        "Progress cannot be calculated because the API did not return a valid date range."
      ));
    }
    lines.push(tr2(
      interaction,
      "D\u1EEF li\u1EC7u API c\xF4ng khai ch\u1EC9 g\u1ED3m th\u1EDDi gian m\xF9a; kh\xF4ng c\xF3 danh s\xE1ch ph\u1EA7n th\u01B0\u1EDFng ho\u1EB7c ti\u1EBFn \u0111\u1ED9 c\xE1 nh\xE2n.",
      "The public API only provides season dates; reward lists and personal progress are not available."
    ));
    const components = [{ type: 1, components: [
      {
        type: 2,
        style: 2,
        custom_id: "coc_gold_pass_refresh",
        label: tr2(interaction, "L\xE0m m\u1EDBi", "Refresh"),
        emoji: { name: "\u{1F504}" }
      },
      {
        type: 2,
        style: 2,
        custom_id: "coc_group:leagues",
        label: tr2(interaction, "Quay l\u1EA1i BXH", "Back to rankings"),
        emoji: { name: "\u21A9\uFE0F" }
      }
    ] }];
    return responseEmbeds2(
      interaction,
      [makeEmbed2(
        interaction,
        tr2(interaction, "TH\u1EBA V\xC0NG HI\u1EC6N T\u1EA0I", "CURRENT GOLD PASS"),
        lines.join("\n") || tr2(interaction, "API kh\xF4ng tr\u1EA3 v\u1EC1 th\xF4ng tin m\xF9a Th\u1EBB V\xE0ng.", "The API returned no Gold Pass season details."),
        { thumbnail: COC_APP_ICON }
      )],
      components
    );
  }
  __name(renderGoldPass, "renderGoldPass");
  async function renderLabels(env, interaction, kind, cursorState = null, requestedPage = 1, forceRefresh = false) {
    const isClan = kind === "clans";
    const safeKind = isClan ? "clans" : "players";
    const page = Math.max(1, Math.min(9999, Math.floor(Number(requestedPage) || 1)));
    const params = new URLSearchParams({ limit: "8" });
    if (cursorState && ["after", "before"].includes(cursorState.direction) && typeof cursorState.cursor === "string" && cursorState.cursor.length <= 256) {
      params.set(cursorState.direction, cursorState.cursor);
    }
    const requestOptions = forceRefresh ? { noCache: true } : {};
    const result = await cocApi2(env, "/labels/" + safeKind + "?" + params.toString(), requestOptions);
    const report = buildLabelReport(result);
    const title = isClan ? tr2(interaction, "NH\xC3N HỘI", "CLAN LABELS") : tr2(interaction, "NH\xC3N NG\u01AF\u1EDCI CH\u01A0I", "PLAYER LABELS");
    const vi = isVietnamese5(interaction);
    const embeds = [makeEmbed2(
      interaction,
      title,
      (vi ? "Trang " : "Page ") + page + " \u2022 " + report.items.length + (vi ? " nh\xE3n trong trang" : " labels on this page") + "\n" + tr2(
        interaction,
        "D\u1EEF li\u1EC7u t\u1EEB danh m\u1EE5c API c\xF4ng khai. Bi\u1EC3u t\u01B0\u1EE3ng c\xF3 th\u1EC3 kh\xF4ng c\xF3 \u1EDF m\u1ED9t s\u1ED1 nh\xE3n.",
        "Data from the public API catalogue. Some labels may not include an icon."
      )
    )];
    for (const [index, item] of report.items.entries()) {
      embeds.push(makeEmbed2(
        interaction,
        String(index + 1) + ". " + localizeLabelName(item.name, item.id, vi ? "vi" : "en"),
        (vi ? "ID nh\xE3n: " : "Label ID: ") + item.id,
        item.iconUrl ? { thumbnail: item.iconUrl } : {}
      ));
    }
    if (!report.items.length) {
      embeds.push(makeEmbed2(
        interaction,
        tr2(interaction, "KH\xD4NG C\xD3 NH\xC3N TRONG TRANG N\xC0Y", "NO LABELS ON THIS PAGE"),
        tr2(
          interaction,
          "API kh\xF4ng tr\u1EA3 v\u1EC1 nh\xE3n cho trang n\xE0y. H\xE3y th\u1EED t\u1EA3i l\u1EA1i ho\u1EB7c quay l\u1EA1i danh m\u1EE5c.",
          "The API returned no labels for this page. Refresh or return to the catalogue."
        )
      ));
    }
    const previousId = page > 1 ? createLabelCursorCustomId(safeKind, "before", report.cursors.before, page - 1) : "";
    const nextId = createLabelCursorCustomId(safeKind, "after", report.cursors.after, page + 1);
    const navigation = [
      {
        type: 2,
        style: 2,
        label: tr2(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"),
        custom_id: previousId || "coc_labels_page_disabled_previous",
        disabled: !previousId
      },
      { type: 2, style: 2, label: String(page), custom_id: "coc_labels_page_disabled_number", disabled: true },
      {
        type: 2,
        style: 2,
        label: tr2(interaction, "Sau \u25B6", "Next \u25B6"),
        custom_id: nextId || "coc_labels_page_disabled_next",
        disabled: !nextId
      }
    ];
    const components = [
      { type: 1, components: navigation },
      { type: 1, components: [
        {
          type: 2,
          style: 2,
          custom_id: "coc_labels_refresh:" + safeKind,
          label: tr2(interaction, "T\u1EA3i l\u1EA1i", "Refresh"),
          emoji: { name: "\u{1F504}" }
        },
        {
          type: 2,
          style: 2,
          custom_id: "coc_group:leagues",
          label: tr2(interaction, "Quay l\u1EA1i League & D\u1EEF li\u1EC7u", "Back to Leagues & Data"),
          emoji: { name: "\u21A9\uFE0F" }
        }
      ] }
    ];
    return responseEmbeds2(interaction, embeds, components);
  }
  __name(renderLabels, "renderLabels");
  async function renderPlayerBattleLog(env, interaction, tag, requestedPage = 0, backCustomId = "") {
    const result = await cocApi2(env, "/players/" + tagPath2(tag) + "/battlelog");
    const report = buildPlayerBattleLogReport(result);
    const items = report.items;
    const safeBackId = String(backCustomId || "") || "coc_player_page:" + tag + ":0";
    const backLabel = safeBackId.startsWith("coc_clan_members_page:") ? tr2(interaction, "Quay l\u1EA1i danh s\xE1ch th\xE0nh vi\xEAn", "Back to clan members") : tr2(interaction, "Quay l\u1EA1i h\u1ED3 s\u01A1 ng\u01B0\u1EDDi ch\u01A1i", "Back to player profile");
    if (!items.length) {
      return responseMessage2(
        tr2(interaction, "API kh\xF4ng tr\u1EA3 v\u1EC1 Battle Log cho ng\u01B0\u1EDDi ch\u01A1i n\xE0y.", "The API returned no battle log for this player."),
        [{ type: 1, components: [{
          type: 2,
          style: 2,
          custom_id: safeBackId,
          label: backLabel,
          emoji: { name: "\u21A9\uFE0F" }
        }] }],
        interaction
      );
    }
    const vi = isVietnamese5(interaction);
    const summary2 = report.summary;
    const averageText = /* @__PURE__ */ __name((value) => value === null ? "\u2014" : value.toLocaleString(vi ? "vi-VN" : "en-US", { maximumFractionDigits: 1 }), "averageText");
    const playerResourceText = /* @__PURE__ */ __name((resources) => resources.map(
      (item) => localizePlayerResourceName(item?.name || item?.resource || item?.type || "Resource", vi ? "vi" : "en") + " " + numberText(item?.amount ?? item?.value, interaction)
    ).join(" \u2022 "), "playerResourceText");
    const resourceSummary = /* @__PURE__ */ __name((resources, label) => resources.length ? label + ": " + playerResourceText(resources) : "", "resourceSummary");
    const summaryLines = [
      (vi ? "T\u1ED5ng tr\u1EADn: " : "Total battles: ") + numberText(summary2.total, interaction),
      (vi ? "T\u1EA5n c\xF4ng: " : "Attacks: ") + numberText(summary2.attacks, interaction) + " \u2022 " + (vi ? "Ph\xF2ng th\u1EE7: " : "Defenses: ") + numberText(summary2.defenses, interaction) + (summary2.unknownDirection ? " \u2022 " + (vi ? "Ch\u01B0a ph\xE2n lo\u1EA1i: " : "Unclassified: ") + numberText(summary2.unknownDirection, interaction) : ""),
      (vi ? "\u0110\xF2n t\u1EA5n c\xF4ng 3 sao: " : "Three-star attacks: ") + numberText(summary2.threeStarAttacks, interaction),
      (vi ? "Trung b\xECnh \u0111\xF2n t\u1EA5n c\xF4ng: " : "Attack averages: ") + averageText(summary2.averageAttackStars) + "\u2605 \u2022 " + averageText(summary2.averageAttackDestruction) + "%",
      resourceSummary(summary2.lootedResources, vi ? "T\u1ED5ng t\xE0i nguy\xEAn c\u01B0\u1EDBp \u0111\u01B0\u1EE3c" : "Total loot"),
      resourceSummary(summary2.extraLootedResources, vi ? "T\u1ED5ng th\u01B0\u1EDFng c\u1ED9ng th\xEAm" : "Total bonus")
    ].filter(Boolean);
    const battleTypeText = /* @__PURE__ */ __name((value) => localizePlayerBattleType(value, vi ? "vi" : "en"), "battleTypeText");
    const resultText = /* @__PURE__ */ __name((entry) => {
      const stars = entry.stars === null ? "\u2014" : numberText(entry.stars, interaction) + "\u2605";
      const destruction = entry.destructionPercentage === null ? "\u2014" : numberText(entry.destructionPercentage, interaction) + "%";
      return (entry.attack === false ? vi ? "K\u1EBFt qu\u1EA3 \u0111\xF2n c\u1EE7a \u0111\u1ED1i th\u1EE7" : "Opponent's result" : entry.attack === true ? vi ? "K\u1EBFt qu\u1EA3 t\u1EA5n c\xF4ng" : "Attack result" : vi ? "K\u1EBFt qu\u1EA3" : "Result") + ": " + stars + " \u2022 " + destruction;
    }, "resultText");
    const cards = items.map((entry) => {
      const direction = entry.attack === true ? vi ? "T\u1EA4N C\xD4NG" : "ATTACK" : entry.attack === false ? vi ? "PH\xD2NG TH\u1EE6" : "DEFENSE" : vi ? "CH\u01AFA R\xD5 H\u01AF\u1EDANG" : "DIRECTION UNKNOWN";
      const opponentName = entry.opponentName || (vi ? "Kh\xF4ng r\xF5 \u0111\u1ED1i th\u1EE7" : "Unknown opponent");
      const opponent = [
        opponentName,
        entry.opponentPlayerTag,
        entry.opponentTownHallLevel === null ? "" : "TH" + numberText(entry.opponentTownHallLevel, interaction)
      ].filter(Boolean).join(" \u2022 ");
      const lines = [
        dateText(entry.timestamp, interaction),
        battleTypeText(entry.battleType),
        (vi ? "\u0110\u1ED1i th\u1EE7: " : "Opponent: ") + opponent,
        resultText(entry) + (entry.durationSeconds === null ? "" : " \u2022 " + (vi ? "Th\u1EDDi l\u01B0\u1EE3ng " : "Duration ") + durationText(entry.durationSeconds))
      ];
      if (entry.lootedResources.length) lines.push(playerResourceText(entry.lootedResources).replace(/^/, vi ? "C\u01B0\u1EDBp \u0111\u01B0\u1EE3c: " : "Loot: "));
      if (entry.extraLootedResources.length) lines.push(playerResourceText(entry.extraLootedResources).replace(/^/, vi ? "Th\u01B0\u1EDFng th\xEAm: " : "Bonus: "));
      if (entry.availableLoot.length) lines.push(playerResourceText(entry.availableLoot).replace(/^/, vi ? "C\xF3 th\u1EC3 c\u01B0\u1EDBp: " : "Available: "));
      if (entry.armyShareCode) lines.push((vi ? "M\xE3 \u0111\u1ED9i qu\xE2n: " : "Army share code: ") + entry.armyShareCode.slice(0, 180));
      const thumbnail = entry.opponentTownHallLevel !== null && entry.opponentTownHallLevel > 0 ? getCocIconUrl(1000001, { language: vi ? "vi" : "en", level: entry.opponentTownHallLevel }) : null;
      return makeEmbed2(
        interaction,
        "#" + entry.index + " \u2022 " + direction + " \u2022 " + opponentName,
        lines.join("\n").slice(0, 4e3),
        thumbnail ? { thumbnail } : {}
      );
    });
    const DETAIL_CARDS_PER_PAGE = 9;
    const pageCount = Math.max(1, Math.ceil(cards.length / DETAIL_CARDS_PER_PAGE));
    const page = Math.max(0, Math.min(pageCount - 1, Math.floor(Number(requestedPage) || 0)));
    const title = tr2(interaction, "NH\u1EACT K\xDD TR\u1EACN \u0110\u1EA4U ", "BATTLE LOG ") + String(tag) + " \u2022 " + (page + 1) + "/" + pageCount;
    const summaryEmbed = makeEmbed2(
      interaction,
      tr2(interaction, "T\u1ED4NG QUAN NH\u1EACT K\xDD TR\u1EACN \u0110\u1EA4U", "BATTLE LOG SUMMARY") + " \u2022 " + String(tag) + " \u2022 " + (page + 1) + "/" + pageCount,
      summaryLines.join("\n")
    );
    const embeds = [summaryEmbed, ...cards.slice(
      page * DETAIL_CARDS_PER_PAGE,
      (page + 1) * DETAIL_CARDS_PER_PAGE
    )];
    const components = [
      { type: 1, components: [
        {
          type: 2,
          style: 2,
          label: tr2(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"),
          custom_id: appendBackCustomId2("coc_player_battlelog:" + tag + ":" + Math.max(0, page - 1), backCustomId),
          disabled: page <= 0
        },
        {
          type: 2,
          style: 2,
          label: page + 1 + "/" + pageCount,
          custom_id: appendBackCustomId2("coc_player_battlelog:" + tag + ":" + page, backCustomId),
          disabled: true
        },
        {
          type: 2,
          style: 2,
          label: tr2(interaction, "Sau \u25B6", "Next \u25B6"),
          custom_id: appendBackCustomId2("coc_player_battlelog:" + tag + ":" + Math.min(pageCount - 1, page + 1), backCustomId),
          disabled: page >= pageCount - 1
        }
      ] },
      { type: 1, components: [{
        type: 2,
        style: 2,
        custom_id: safeBackId,
        label: backLabel,
        emoji: { name: "\u21A9\uFE0F" }
      }] }
    ];
    return responseEmbeds2(interaction, embeds, components);
  }
  __name(renderPlayerBattleLog, "renderPlayerBattleLog");
  async function renderPlayerLeagueHistory(env, interaction, tag, requestedPage = 0, backCustomId = "") {
    const [result, tierResult] = await Promise.all([
      cocApi2(env, "/players/" + tagPath2(tag) + "/leaguehistory"),
      cocApi2(env, "/leaguetiers?limit=50").catch(() => null)
    ]);
    const report = buildPlayerLeagueHistoryReport(result, tierResult);
    const items = report.items;
    const safeBackId = String(backCustomId || "") || "coc_player_page:" + tag + ":0";
    const backLabel = safeBackId.startsWith("coc_clan_members_page:") ? tr2(interaction, "Quay l\u1EA1i danh s\xE1ch th\xE0nh vi\xEAn", "Back to clan members") : tr2(interaction, "Quay l\u1EA1i h\u1ED3 s\u01A1 ng\u01B0\u1EDDi ch\u01A1i", "Back to player profile");
    if (!items.length) {
      return responseMessage2(
        tr2(interaction, "API kh\xF4ng tr\u1EA3 v\u1EC1 l\u1ECBch s\u1EED League cho ng\u01B0\u1EDDi ch\u01A1i n\xE0y.", "The API returned no league history for this player."),
        [{ type: 1, components: [{
          type: 2,
          style: 2,
          custom_id: safeBackId,
          label: backLabel,
          emoji: { name: "\u21A9\uFE0F" }
        }] }],
        interaction
      );
    }
    const vi = isVietnamese5(interaction);
    const summary2 = report.summary;
    const valueText = /* @__PURE__ */ __name((value) => value === null ? "\u2014" : numberText(value, interaction), "valueText");
    const summaryLines = [
      (vi ? "S\u1ED1 m\xF9a: " : "Seasons: ") + valueText(summary2.seasons),
      (vi ? "S\u1ED1 c\xFAp Huy\u1EC1n tho\u1EA1i cao nh\u1EA5t: " : "Peak Legend trophies: ") + valueText(summary2.peakTrophies),
      (vi ? "Th\u1EE9 h\u1EA1ng m\xF9a t\u1ED1t nh\u1EA5t: " : "Best season placement: ") + valueText(summary2.bestPlacement),
      (vi ? "T\u1EA5n c\xF4ng th\u1EAFng/thua: " : "Attack wins/losses: ") + valueText(summary2.attackWins) + " / " + valueText(summary2.attackLosses),
      (vi ? "T\u1EF7 l\u1EC7 th\u1EAFng t\u1EA5n c\xF4ng: " : "Attack win rate: ") + (summary2.attackWinRate === null ? "\u2014" : valueText(summary2.attackWinRate) + "%"),
      (vi ? "T\u1ED5ng sao t\u1EA5n c\xF4ng: " : "Total attack stars: ") + valueText(summary2.attackStars),
      (vi ? "Ph\xF2ng th\u1EE7 th\u1EAFng/thua: " : "Defense wins/losses: ") + valueText(summary2.defenseWins) + " / " + valueText(summary2.defenseLosses),
      (vi ? "Sao \u0111\u1ED1i th\u1EE7 ki\u1EBFm \u0111\u01B0\u1EE3c khi \u0111\xE1nh b\u1EA1n: " : "Stars conceded on defense: ") + valueText(summary2.defenseStars)
    ];
    const cards = items.map((item, index) => {
      const title = [
        index + 1 + ". " + (item.leagueName ? localizePlayerLeagueName(item.leagueName, vi ? "vi" : "en") : vi ? "Kh\xF4ng r\xF5 gi\u1EA3i \u0111\u1EA5u" : "Unknown League"),
        item.seasonId === null ? "" : (vi ? "M\xF9a #" : "Season #") + String(item.seasonId)
      ].filter(Boolean).join(" \u2022 ");
      const lines = [
        (vi ? "C\xFAp k\u1EBFt th\xFAc m\xF9a: " : "Season-ending trophies: ") + valueText(item.leagueTrophies),
        (vi ? "Th\u1EE9 h\u1EA1ng cu\u1ED1i m\xF9a: " : "Final placement: ") + valueText(item.placement),
        (vi ? "T\u1EA5n c\xF4ng \u2022 Th\u1EAFng: " : "Attack \u2022 Wins: ") + valueText(item.attackWins) + " \u2022 " + (vi ? "Thua: " : "Losses: ") + valueText(item.attackLosses) + " \u2022 " + (vi ? "Sao: " : "Stars: ") + valueText(item.attackStars),
        (vi ? "Ph\xF2ng th\u1EE7 \u2022 Th\u1EAFng: " : "Defense \u2022 Wins: ") + valueText(item.defenseWins) + " \u2022 " + (vi ? "Thua: " : "Losses: ") + valueText(item.defenseLosses) + " \u2022 " + (vi ? "Sao \u0111\u1ED1i th\u1EE7 ki\u1EBFm \u0111\u01B0\u1EE3c: " : "Stars conceded: ") + valueText(item.defenseStars),
        (vi ? "Gi\u1EDBi h\u1EA1n tr\u1EADn m\xF9a: " : "Season battle cap: ") + valueText(item.maxBattles)
      ];
      return makeEmbed2(
        interaction,
        title,
        lines.join("\n"),
        item.leagueIconUrl ? { thumbnail: item.leagueIconUrl } : {}
      );
    });
    const DETAIL_CARDS_PER_PAGE = 9;
    const pageCount = Math.max(1, Math.ceil(cards.length / DETAIL_CARDS_PER_PAGE));
    const page = Math.max(0, Math.min(pageCount - 1, Math.floor(Number(requestedPage) || 0)));
    const latestTier = items.find((item) => item.leagueIconUrl);
    const summaryEmbed = makeEmbed2(
      interaction,
      tr2(interaction, "T\u1ED4NG QUAN L\u1ECACH S\u1EEC GI\u1EA2I \u0110\u1EA4U HUY\u1EC0N THO\u1EA0I", "LEGEND LEAGUE HISTORY OVERVIEW") + " \u2022 " + (page + 1) + "/" + pageCount,
      summaryLines.join("\n"),
      latestTier ? { thumbnail: latestTier.leagueIconUrl } : {}
    );
    const embeds = [summaryEmbed, ...cards.slice(
      page * DETAIL_CARDS_PER_PAGE,
      (page + 1) * DETAIL_CARDS_PER_PAGE
    )];
    const components = [
      { type: 1, components: [
        {
          type: 2,
          style: 2,
          label: tr2(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"),
          custom_id: appendBackCustomId2("coc_player_leaguehistory:" + tag + ":" + Math.max(0, page - 1), backCustomId),
          disabled: page <= 0
        },
        {
          type: 2,
          style: 2,
          label: page + 1 + "/" + pageCount,
          custom_id: appendBackCustomId2("coc_player_leaguehistory:" + tag + ":" + page, backCustomId),
          disabled: true
        },
        {
          type: 2,
          style: 2,
          label: tr2(interaction, "Sau \u25B6", "Next \u25B6"),
          custom_id: appendBackCustomId2("coc_player_leaguehistory:" + tag + ":" + Math.min(pageCount - 1, page + 1), backCustomId),
          disabled: page >= pageCount - 1
        }
      ] },
      { type: 1, components: [{
        type: 2,
        style: 2,
        custom_id: safeBackId,
        label: backLabel,
        emoji: { name: "\u21A9\uFE0F" }
      }] }
    ];
    return responseEmbeds2(interaction, embeds, components);
  }
  __name(renderPlayerLeagueHistory, "renderPlayerLeagueHistory");
  return {
    renderClanMembersPage: renderClanMembersPage2,
    renderWarDetails,
    renderRaidReport,
    renderRanking,
    renderLeagueCatalogues,
    renderLeagueSeasons,
    renderGoldPass,
    renderLabels,
    renderPlayerBattleLog,
    renderPlayerLeagueHistory,
    parseClanSearchInput: /* @__PURE__ */ __name((input, interaction) => parseClanSearchInput(input, isVietnamese5(interaction) ? "vi" : "en"), "parseClanSearchInput"),
    resolveLocationId
  };
}
__name(createCocApiViews, "createCocApiViews");

// src/bounded_io.js
function normalizeLimit(value, fallback) {
  const number2 = Number(value);
  return Number.isSafeInteger(number2) && number2 > 0 ? Math.min(number2, 64 * 1024 * 1024) : fallback;
}
__name(normalizeLimit, "normalizeLimit");
function contentLength(headers) {
  const value = headers?.get?.("content-length");
  if (value === null || value === void 0 || value === "") return null;
  if (!/^\d{1,16}$/.test(String(value))) return null;
  const number2 = Number(value);
  return Number.isSafeInteger(number2) && number2 >= 0 ? number2 : null;
}
__name(contentLength, "contentLength");
var BodySizeLimitError = class extends Error {
  static {
    __name(this, "BodySizeLimitError");
  }
  constructor(message, code) {
    super(message);
    this.name = "BodySizeLimitError";
    this.code = code;
  }
};
async function readStreamBounded(stream, maxBytes, code, label) {
  if (!stream) return new Uint8Array();
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      const chunk = part.value instanceof Uint8Array ? part.value : new Uint8Array(part.value);
      if (chunk.byteLength > maxBytes - total) {
        try {
          await reader.cancel(label + " exceeds the configured limit");
        } catch {
        }
        throw new BodySizeLimitError(
          label + " exceeds the configured " + maxBytes + " byte limit.",
          code
        );
      }
      chunks.push(chunk);
      total += chunk.byteLength;
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
    }
  }
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}
__name(readStreamBounded, "readStreamBounded");
async function readRequestBodyBounded(request, maxBytes = 1024 * 1024) {
  const limit = normalizeLimit(maxBytes, 1024 * 1024);
  const declaredLength = contentLength(request?.headers);
  if (declaredLength !== null && declaredLength > limit) {
    try {
      await request.body?.cancel("Request body exceeds the configured limit");
    } catch {
    }
    throw new BodySizeLimitError(
      "Request body exceeds the configured " + limit + " byte limit.",
      "REQUEST_BODY_TOO_LARGE"
    );
  }
  return readStreamBounded(request?.body, limit, "REQUEST_BODY_TOO_LARGE", "Request body");
}
__name(readRequestBodyBounded, "readRequestBodyBounded");
async function readResponseTextBounded(response, maxBytes = 8 * 1024 * 1024) {
  const limit = normalizeLimit(maxBytes, 8 * 1024 * 1024);
  const declaredLength = contentLength(response?.headers);
  if (declaredLength !== null && declaredLength > limit) {
    try {
      await response.body?.cancel("Upstream response exceeds the configured limit");
    } catch {
    }
    throw new BodySizeLimitError(
      "Upstream response exceeds the configured " + limit + " byte limit.",
      "UPSTREAM_RESPONSE_TOO_LARGE"
    );
  }
  const bytes2 = await readStreamBounded(
    response?.body,
    limit,
    "UPSTREAM_RESPONSE_TOO_LARGE",
    "Upstream response"
  );
  return new TextDecoder().decode(bytes2);
}
__name(readResponseTextBounded, "readResponseTextBounded");

// src/discord_helpers.js
function dedupeComponentCustomIds(rows) {
  if (!Array.isArray(rows)) return [];
  const output = rows.map((row) => row && Array.isArray(row.components) ? { ...row, components: row.components.slice() } : row);
  const seen = /* @__PURE__ */ new Map();
  for (let rowIndex = 0; rowIndex < output.length; rowIndex++) {
    const row = output[rowIndex];
    if (!row || !Array.isArray(row.components)) continue;
    for (let componentIndex = 0; componentIndex < row.components.length; componentIndex++) {
      const component = row.components[componentIndex];
      const customId = typeof component?.custom_id === "string" ? component.custom_id : "";
      if (!customId) continue;
      const previous = seen.get(customId);
      if (!previous) {
        seen.set(customId, { rowIndex, componentIndex, component });
        continue;
      }
      if (previous.component?.disabled && !component?.disabled) {
        output[previous.rowIndex].components[previous.componentIndex] = component;
        previous.component = component;
      }
      row.components[componentIndex] = null;
    }
  }
  return output.map((row) => row && Array.isArray(row.components) ? { ...row, components: row.components.filter(Boolean) } : row).filter((row) => !Array.isArray(row?.components) || row.components.length > 0);
}
__name(dedupeComponentCustomIds, "dedupeComponentCustomIds");
function ensureMainMenuButton(rows, homeButton) {
  const output = Array.isArray(rows) ? rows.map((row) => row && Array.isArray(row.components) ? { ...row, components: row.components.slice() } : row) : [];
  if (!homeButton || typeof homeButton.custom_id !== "string" || !homeButton.custom_id) {
    return dedupeComponentCustomIds(output);
  }
  const hasHome = output.some(
    (row) => (row?.components || []).some((component) => component?.custom_id === homeButton.custom_id)
  );
  if (hasHome) return dedupeComponentCustomIds(output);
  const buttonRow = output.find(
    (row) => row?.type === 1 && Array.isArray(row.components) && row.components.length < 5 && row.components.every((component) => component?.type === 2)
  );
  if (buttonRow) {
    buttonRow.components.push({ ...homeButton });
  } else if (output.length < 5) {
    output.push({ type: 1, components: [{ ...homeButton }] });
  }
  return dedupeComponentCustomIds(output);
}
__name(ensureMainMenuButton, "ensureMainMenuButton");
async function emitApiMetric(onMetric, input) {
  if (typeof onMetric !== "function") return;
  try {
    await onMetric(input);
  } catch {
  }
}
__name(emitApiMetric, "emitApiMetric");
function headerNumber(headers, name) {
  const raw = headers?.get?.(name);
  if (raw === null || raw === void 0 || raw === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : null;
}
__name(headerNumber, "headerNumber");
function rateLimitScope(response) {
  const scope = String(response?.headers?.get?.("X-RateLimit-Scope") || "").toLowerCase();
  if (String(response?.headers?.get?.("X-RateLimit-Global") || "").toLowerCase() === "true" || scope === "global") return "global";
  if (scope === "shared") return "shared";
  return response?.status === 429 ? "route" : "";
}
__name(rateLimitScope, "rateLimitScope");
async function requestDiscordJson({
  apiBase,
  token,
  path,
  method = "GET",
  body,
  reason,
  fetchImpl = fetch,
  timeoutMs = 8e3,
  maxRetryDelayMs = 2500,
  onMetric
}) {
  const headers = { Authorization: "Bot " + token };
  if (body !== void 0) headers["content-type"] = "application/json";
  if (reason) headers["X-Audit-Log-Reason"] = encodeURIComponent(reason);
  const requestBody = body === void 0 ? void 0 : JSON.stringify(body);
  const requestBodyBytes = requestBody === void 0 ? 0 : new TextEncoder().encode(requestBody).byteLength;
  for (let attempt = 0; attempt < 2; attempt++) {
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    let raw;
    try {
      response = await fetchImpl(apiBase + path, {
        method,
        headers,
        ...requestBody === void 0 ? {} : { body: requestBody },
        signal: controller.signal
      });
      raw = await readResponseTextBounded(response, 8 * 1024 * 1024);
    } catch (error) {
      const timedOut = error?.name === "AbortError" || controller.signal.aborted;
      await emitApiMetric(onMetric, {
        statusCode: null,
        errorType: timedOut ? "timeout" : "network",
        latencyMs: Math.max(0, Date.now() - startedAt),
        requestBodyBytes,
        responseBodyBytes: 0,
        attempt: attempt + 1
      });
      if (timedOut) {
        const timeoutError = new Error("Discord request timed out after " + timeoutMs + " ms.");
        timeoutError.code = "DISCORD_TIMEOUT";
        throw timeoutError;
      }
      const networkError = new Error("Discord request failed: " + String(error?.message || error).slice(0, 140));
      networkError.code = "DISCORD_NETWORK";
      throw networkError;
    } finally {
      clearTimeout(timer);
    }
    let data = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch {
    }
    const retryHeader = response.headers.get("Retry-After");
    const retryAfterValue = data?.retry_after ?? retryHeader;
    const retryAfterSeconds = retryAfterValue === null || retryAfterValue === void 0 || retryAfterValue === "" ? Number.NaN : Number(retryAfterValue);
    await emitApiMetric(onMetric, {
      statusCode: response.status,
      latencyMs: Math.max(0, Date.now() - startedAt),
      requestBodyBytes,
      responseBodyBytes: new TextEncoder().encode(raw).byteLength,
      attempt: attempt + 1,
      retryAfterMs: response.status === 429 && Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0 ? Math.min(864e5, Math.ceil(retryAfterSeconds * 1e3)) : 0,
      rateLimitScope: rateLimitScope(response),
      rateLimitLimit: headerNumber(response.headers, "X-RateLimit-Limit"),
      rateLimitRemaining: headerNumber(response.headers, "X-RateLimit-Remaining")
    });
    if (response.ok) return data;
    const requestError = new Error(String(data?.message || "Discord REST request failed."));
    requestError.status = response.status;
    requestError.data = data;
    if (response.status === 429) {
      const retryValue = data?.retry_after ?? response.headers.get("Retry-After");
      const retryAfter = retryValue === null || retryValue === void 0 || retryValue === "" ? Number.NaN : Number(retryValue);
      const retryDelayMs = Math.ceil(retryAfter * 1e3);
      if (attempt === 0 && Number.isFinite(retryAfter) && retryAfter >= 0 && retryDelayMs <= maxRetryDelayMs) {
        if (retryDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
        continue;
      }
    }
    throw requestError;
  }
  throw new Error("Discord REST request could not be completed.");
}
__name(requestDiscordJson, "requestDiscordJson");

// src/interaction_security.js
var SIGNATURE_PATTERN = /^[0-9a-f]{128}$/i;
var PUBLIC_KEY_PATTERN = /^[0-9a-f]{64}$/i;
var TIMESTAMP_PATTERN = /^\d{10,13}$/;
var DEFAULT_MAX_SKEW_MS = 5 * 60 * 1e3;
async function verifyDiscordInteractionRequest(request, body, publicKeyHex, now = Date.now(), maxSkewMs = DEFAULT_MAX_SKEW_MS) {
  try {
    const publicKey = String(publicKeyHex || "");
    if (!PUBLIC_KEY_PATTERN.test(publicKey)) return false;
    if (!(body instanceof Uint8Array)) return false;
    const signature = request?.headers?.get?.("X-Signature-Ed25519") || "";
    const timestamp = request?.headers?.get?.("X-Signature-Timestamp") || "";
    if (!SIGNATURE_PATTERN.test(signature) || !TIMESTAMP_PATTERN.test(timestamp)) return false;
    const timestampSeconds = Number(timestamp);
    const referenceTime = Number(now);
    const allowedSkew = Number(maxSkewMs);
    if (!Number.isSafeInteger(timestampSeconds) || !Number.isFinite(referenceTime) || referenceTime < 0 || !Number.isFinite(allowedSkew) || allowedSkew < 0 || Math.abs(referenceTime - timestampSeconds * 1e3) > allowedSkew) {
      return false;
    }
    const keyBytes = Uint8Array.from(publicKey.match(/../g), (value) => parseInt(value, 16));
    const signatureBytes = Uint8Array.from(signature.match(/../g), (value) => parseInt(value, 16));
    const key = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "Ed25519" },
      false,
      ["verify"]
    );
    const timestampBytes = new TextEncoder().encode(timestamp);
    const message = new Uint8Array(timestampBytes.length + body.length);
    message.set(timestampBytes);
    message.set(body, timestampBytes.length);
    return await crypto.subtle.verify({ name: "Ed25519" }, key, signatureBytes, message);
  } catch {
    return false;
  }
}
__name(verifyDiscordInteractionRequest, "verifyDiscordInteractionRequest");

// src/control_security.js
async function verifySharedSecret(providedValue, expectedValue) {
  const expected = String(expectedValue || "");
  const provided = String(providedValue || "");
  if (!expected || expected.length > 4096 || provided.length > 4096) return false;
  const encoder = new TextEncoder();
  const [providedHash, expectedHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected))
  ]);
  const left = new Uint8Array(providedHash);
  const right = new Uint8Array(expectedHash);
  if (typeof crypto.subtle.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(left, right);
  }
  let difference = 0;
  for (let index = 0; index < 32; index++) difference |= left[index] ^ right[index];
  return difference === 0;
}
__name(verifySharedSecret, "verifySharedSecret");

// src/lookup_helpers.js
var COC_TAG_PATTERN = /^#[0289PYLQGRJCUV]{3,15}$/;
function normalizeCoCTag(value) {
  let raw = String(value ?? "").trim().toUpperCase();
  if (/^%23/i.test(raw)) raw = "#" + raw.slice(3);
  if (!raw.startsWith("#")) raw = "#" + raw;
  return COC_TAG_PATTERN.test(raw) ? raw : "";
}
__name(normalizeCoCTag, "normalizeCoCTag");
function normalizedName(value) {
  return String(value || "").toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
__name(normalizedName, "normalizedName");
function classifyUnifiedLookupInput(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return { kind: "empty", raw: "" };
  if (raw.length > 100 || /[\u0000-\u001F\u007F]/.test(raw)) {
    return { kind: "invalid", raw };
  }
  if (raw.startsWith("#")) {
    const tag2 = normalizeCoCTag(raw);
    return tag2 ? { kind: "tag", tag: tag2, query: raw, explicitTag: true } : { kind: "invalid-tag", raw };
  }
  const tag = normalizeCoCTag(raw);
  if (tag) return { kind: "tag-or-name", tag, query: raw, explicitTag: false };
  if (raw.length >= 3) return { kind: "clan-name", query: raw };
  return { kind: "invalid", raw };
}
__name(classifyUnifiedLookupInput, "classifyUnifiedLookupInput");
function normalizeClanSearchResults(items, query, maxItems = 25) {
  if (!Array.isArray(items)) return [];
  const limit = Math.max(1, Math.min(25, Math.floor(Number(maxItems) || 25)));
  const seen = /* @__PURE__ */ new Set();
  const normalizedQuery = normalizedName(query);
  return items.map((clan, index) => {
    const tag = normalizeCoCTag(clan?.tag);
    const name = String(clan?.name || "").trim();
    if (!tag || !name || seen.has(tag)) return null;
    seen.add(tag);
    const normalizedClanName = normalizedName(name);
    const relevance = !normalizedQuery ? 3 : normalizedClanName === normalizedQuery ? 0 : normalizedClanName.startsWith(normalizedQuery) ? 1 : normalizedClanName.includes(normalizedQuery) ? 2 : 3;
    return { ...clan, tag, name, _lookupRelevance: relevance, _lookupOrder: index };
  }).filter(Boolean).sort((a, b) => a._lookupRelevance - b._lookupRelevance || a._lookupOrder - b._lookupOrder).slice(0, limit).map(({ _lookupRelevance, _lookupOrder, ...clan }) => clan);
}
__name(normalizeClanSearchResults, "normalizeClanSearchResults");
function findUniqueExactClanMatch(items, query) {
  if (/[*?]/.test(String(query || ""))) return null;
  const expected = normalizedName(query);
  if (!expected || !Array.isArray(items)) return null;
  const exact = items.filter((item) => normalizedName(item?.name) === expected);
  return exact.length === 1 ? exact[0] : null;
}
__name(findUniqueExactClanMatch, "findUniqueExactClanMatch");

// src/clan_profile_helpers.js
function isRecord10(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord10, "isRecord");
function localizeClanDisplayName(value, language = "vi", fallback = "\u2014") {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (isRecord10(value)) {
    const keys = /^vi(?:-|$)/i.test(String(language)) ? ["vi", "localizedName", "name", "en"] : ["en", "localizedName", "name", "vi"];
    for (const key of keys) {
      const candidate = value[key];
      if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    }
    const firstString = Object.values(value).find((item) => typeof item === "string" && item.trim());
    if (firstString) return firstString.trim();
  }
  return fallback;
}
__name(localizeClanDisplayName, "localizeClanDisplayName");
function displayValue(value) {
  return value === void 0 || value === null || value === "" ? "\u2014" : String(value);
}
__name(displayValue, "displayValue");
function normalizeEnum2(value) {
  return String(value || "").trim().replace(/([a-z])([A-Z])/g, "$1_$2").replace(/[\s-]+/g, "_").toUpperCase();
}
__name(normalizeEnum2, "normalizeEnum");
function localizeClanType(value, language = "vi") {
  const labels = {
    OPEN: ["M\u1EDF", "Open"],
    INVITE_ONLY: ["Ch\u1EC9 m\u1EDDi", "Invite only"],
    CLOSED: ["\u0110\xF3ng", "Closed"]
  };
  const pair = labels[normalizeEnum2(value)];
  return pair ? pair[language === "vi" ? 0 : 1] : displayValue(value);
}
__name(localizeClanType, "localizeClanType");
function localizeClanWarFrequency(value, language = "vi") {
  const labels = {
    ALWAYS: ["Lu\xF4n lu\xF4n", "Always"],
    MORE_THAN_ONCE_PER_WEEK: ["Nhi\u1EC1u h\u01A1n m\u1ED9t l\u1EA7n m\u1ED7i tu\u1EA7n", "More than once a week"],
    ONCE_PER_WEEK: ["M\u1ED9t l\u1EA7n m\u1ED7i tu\u1EA7n", "Once a week"],
    LESS_THAN_ONCE_PER_WEEK: ["\xCDt h\u01A1n m\u1ED9t l\u1EA7n m\u1ED7i tu\u1EA7n", "Less than once a week"],
    NEVER: ["Kh\xF4ng bao gi\u1EDD", "Never"],
    UNKNOWN: ["Kh\xF4ng r\xF5", "Unknown"],
    ANY: ["B\u1EA5t k\u1EF3", "Any"]
  };
  const pair = labels[normalizeEnum2(value)];
  return pair ? pair[language === "vi" ? 0 : 1] : displayValue(value);
}
__name(localizeClanWarFrequency, "localizeClanWarFrequency");
function localizeClanLeagueName(value, language = "vi") {
  const raw = localizeClanDisplayName(value, language, "");
  if (!raw) return "\u2014";
  if (language !== "vi") return raw;
  const translated = localizePlayerLeagueName(raw, "vi");
  return translated === "Gi\u1EA3i \u0111\u1EA5u kh\xE1c" ? raw : translated;
}
__name(localizeClanLeagueName, "localizeClanLeagueName");
var CLAN_LABELS_VI = Object.freeze({
  "clan wars": "Chi\u1EBFn tranh bang h\u1ED9i",
  "clan war league": "Chi\u1EBFn tranh Li\xEAn minh",
  "clan games": "Tr\xF2 ch\u01A1i bang h\u1ED9i",
  "clan capital": "Th\u1EE7 \u0111\xF4 bang h\u1ED9i",
  "trophy pushing": "\u0110ua c\xFAp",
  "farming": "C\xE0y t\xE0i nguy\xEAn",
  "friendly": "Giao h\u1EEFu",
  "donations": "Quy\xEAn qu\xE2n",
  "talkative": "Hay tr\xF2 chuy\u1EC7n",
  "relaxed": "Tho\u1EA3i m\xE1i",
  "newbie friendly": "Th\xE2n thi\u1EC7n v\u1EDBi ng\u01B0\u1EDDi m\u1EDBi",
  "base designing": "Thi\u1EBFt k\u1EBF c\u0103n c\u1EE9"
});
function localizeClanLabelName(value, language = "vi") {
  const raw = localizeClanDisplayName(value, language, "");
  if (!raw || language !== "vi") return raw || "\u2014";
  return CLAN_LABELS_VI[raw.toLowerCase()] || raw;
}
__name(localizeClanLabelName, "localizeClanLabelName");
var COUNTRY_NAMES_VI = Object.freeze({
  "vietnam": "Vi\u1EC7t Nam",
  "united states": "Hoa K\u1EF3",
  "united states of america": "Hoa K\u1EF3",
  "united kingdom": "V\u01B0\u01A1ng qu\u1ED1c Anh",
  "south korea": "H\xE0n Qu\u1ED1c",
  "north korea": "Tri\u1EC1u Ti\xEAn",
  "taiwan": "\u0110\xE0i Loan",
  "thailand": "Th\xE1i Lan",
  "singapore": "Singapore",
  "malaysia": "Malaysia",
  "indonesia": "Indonesia",
  "philippines": "Philippines",
  "japan": "Nh\u1EADt B\u1EA3n",
  "china": "Trung Qu\u1ED1c",
  "india": "\u1EA4n \u0110\u1ED9",
  "australia": "\xDAc",
  "canada": "Canada",
  "germany": "\u0110\u1EE9c",
  "france": "Ph\xE1p",
  "spain": "T\xE2y Ban Nha",
  "italy": "\xDD",
  "brazil": "Brazil",
  "russia": "Nga",
  "ukraine": "Ukraine",
  "global": "To\xE0n c\u1EA7u"
});
function localizeClanLocationName(value, language = "vi") {
  const raw = localizeClanDisplayName(value, language, "");
  if (!raw || language !== "vi") return raw || "\u2014";
  return COUNTRY_NAMES_VI[raw.toLowerCase()] || raw;
}
__name(localizeClanLocationName, "localizeClanLocationName");
var CHAT_LANGUAGES_VI = Object.freeze({
  arabic: "Ti\u1EBFng \u1EA2 R\u1EADp",
  chinese: "Ti\u1EBFng Trung",
  dutch: "Ti\u1EBFng H\xE0 Lan",
  english: "Ti\u1EBFng Anh",
  french: "Ti\u1EBFng Ph\xE1p",
  german: "Ti\u1EBFng \u0110\u1EE9c",
  hindi: "Ti\u1EBFng Hindi",
  indonesian: "Ti\u1EBFng Indonesia",
  italian: "Ti\u1EBFng \xDD",
  japanese: "Ti\u1EBFng Nh\u1EADt",
  korean: "Ti\u1EBFng H\xE0n",
  portuguese: "Ti\u1EBFng B\u1ED3 \u0110\xE0o Nha",
  russian: "Ti\u1EBFng Nga",
  spanish: "Ti\u1EBFng T\xE2y Ban Nha",
  thai: "Ti\u1EBFng Th\xE1i",
  turkish: "Ti\u1EBFng Th\u1ED5 Nh\u0129 K\u1EF3",
  vietnamese: "Ti\u1EBFng Vi\u1EC7t"
});
function localizeChatLanguage(value, language) {
  const raw = localizeClanDisplayName(value, language, "");
  if (!raw || language !== "vi") return raw || "\u2014";
  return CHAT_LANGUAGES_VI[raw.toLowerCase()] || raw;
}
__name(localizeChatLanguage, "localizeChatLanguage");
function yesNo(value, language) {
  if (typeof value !== "boolean") return "\u2014";
  if (language === "vi") return value ? "C\xF3" : "Kh\xF4ng";
  return value ? "Yes" : "No";
}
__name(yesNo, "yesNo");
function safeImageUrl(value) {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}
__name(safeImageUrl, "safeImageUrl");
function field(name, value, inline = true) {
  return { name, value: displayValue(value).slice(0, 1e3), inline };
}
__name(field, "field");
function buildClanProfileSections(clan, language = "vi") {
  const source = isRecord10(clan) ? clan : {};
  const vi = language === "vi";
  const lang = vi ? "vi" : "en";
  const tag = displayValue(source.tag);
  const name = localizeClanDisplayName(source.name, lang, tag);
  const locationName = localizeClanLocationName(
    source.location?.localizedName ?? source.location?.name,
    lang
  );
  const languageName = localizeChatLanguage(source.chatLanguage?.name, lang);
  const countryCode = typeof source.location?.countryCode === "string" ? source.location.countryCode.trim().toUpperCase() : "";
  const languageCode = typeof source.chatLanguage?.languageCode === "string" ? source.chatLanguage.languageCode.trim() : "";
  const warRecord = [source.warWins, source.warTies, source.warLosses].map(displayValue).join(" / ");
  const labels = Array.isArray(source.labels) ? source.labels.filter(isRecord10).map((item) => {
    const labelName = localizeClanLabelName(item.name ?? item.id, lang);
    const id = displayValue(item.id);
    return labelName !== "\u2014" ? id === "\u2014" ? labelName : labelName + " (#" + id + ")" : id === "\u2014" ? "" : "#" + id;
  }).filter(Boolean) : [];
  const districts = Array.isArray(source.clanCapital?.districts) ? source.clanCapital.districts.filter(isRecord10).map((item) => {
    const districtName = localizeClanDisplayName(
      item.name,
      lang,
      vi ? "Qu\u1EADn ch\u01B0a r\xF5 t\xEAn" : "Unnamed District"
    );
    const hall = item.districtHallLevel == null ? "\u2014" : String(item.districtHallLevel);
    const id = item.id == null ? "" : " \u2022 ID " + String(item.id);
    return districtName + " \u2022 " + (vi ? "Nh\xE0 qu\u1EADn " : "District Hall ") + hall + id;
  }) : [];
  const badgeUrls = isRecord10(source.badgeUrls) ? source.badgeUrls : {};
  const overview = [
    field(vi ? "M\xC3 HỘI" : "CLAN TAG", tag),
    field(vi ? "C\u1EA4P \u0110\u1ED8 HỘI" : "CLAN LEVEL", source.clanLevel),
    field(vi ? "TH\xC0NH VI\xCAN" : "MEMBERS", source.members == null ? null : source.members + "/50"),
    field(vi ? "\u0110I\u1EC2M HỘI" : "CLAN POINTS", source.clanPoints),
    field(vi ? "\u0110I\u1EC2M BUILDER BASE" : "BUILDER BASE POINTS", source.clanBuilderBasePoints ?? source.clanVersusPoints),
    field(vi ? "\u0110I\u1EC2M CLAN CAPITAL" : "CLAN CAPITAL POINTS", source.clanCapitalPoints),
    field(vi ? "TH\u1EAENG / H\xD2A / THUA WAR" : "WAR WINS / DRAWS / LOSSES", warRecord),
    field(vi ? "CHU\u1ED6I TH\u1EAENG WAR" : "WAR WIN STREAK", source.warWinStreak),
    field(vi ? "GI\u1EA2I CHI\u1EBEN TRANH" : "WAR LEAGUE", localizeClanLeagueName(source.warLeague?.name, lang)),
    field(vi ? "GI\u1EA2I TH\u1EE6 \u0110\xD4" : "CAPITAL LEAGUE", localizeClanLeagueName(source.capitalLeague?.name, lang)),
    field(vi ? "V\u1ECA TR\xCD" : "LOCATION", locationName + (countryCode ? " (" + countryCode + ")" : "")),
    field(vi ? "NG\xD4N NG\u1EEE TR\xD2 CHUY\u1EC6N" : "CHAT LANGUAGE", languageName + (languageCode ? " (" + languageCode + ")" : ""))
  ];
  const settings = [
    field(vi ? "LO\u1EA0I HỘI" : "CLAN TYPE", localizeClanType(source.type, lang)),
    field(vi ? "T\u1EA6N SU\u1EA4T WAR" : "WAR FREQUENCY", localizeClanWarFrequency(source.warFrequency, lang)),
    field(vi ? "C\xDAP L\xC0NG CH\xCDNH T\u1ED0I THI\u1EC2U" : "REQUIRED HOME TROPHIES", source.requiredTrophies),
    field(vi ? "C\xDAP BUILDER BASE T\u1ED0I THI\u1EC2U" : "REQUIRED BUILDER BASE TROPHIES", source.requiredBuilderBaseTrophies),
    field(vi ? "NH\xC0 CH\xCDNH T\u1ED0I THI\u1EC2U" : "REQUIRED TOWN HALL", source.requiredTownhallLevel),
    field(vi ? "WAR LOG C\xD4NG KHAI" : "PUBLIC WAR LOG", yesNo(source.isWarLogPublic, lang)),
    field(vi ? "TH\xC2N THI\u1EC6N GIA \u0110\xCCNH" : "FAMILY FRIENDLY", yesNo(source.isFamilyFriendly, lang)),
    field(
      vi ? "NH\xC3N HỘI" : "CLAN LABELS",
      labels.length ? labels.join(" \u2022 ") : vi ? "API kh\xF4ng tr\u1EA3 v\u1EC1 nh\xE3n." : "No labels returned by the API.",
      false
    )
  ];
  const capital = [
    field(vi ? "C\u1EA4P NH\xC0 TH\u1EE6 \u0110\xD4" : "CAPITAL HALL LEVEL", source.clanCapital?.capitalHallLevel)
  ];
  if (districts.length) {
    capital.push(field(vi ? "C\xC1C QU\u1EACN TH\u1EE6 \u0110\xD4" : "CAPITAL DISTRICTS", districts.join("\n"), false));
  } else {
    capital.push(field(
      vi ? "C\xC1C QU\u1EACN TH\u1EE6 \u0110\xD4" : "CAPITAL DISTRICTS",
      vi ? "API kh\xF4ng tr\u1EA3 v\u1EC1 d\u1EEF li\u1EC7u qu\u1EADn." : "No district data returned by the API.",
      false
    ));
  }
  const description = [
    tag,
    typeof source.description === "string" ? source.description.trim() : ""
  ].filter(Boolean).join("\n").slice(0, 1800);
  return {
    name,
    tag,
    description,
    badgeUrl: safeImageUrl(badgeUrls.large) || safeImageUrl(badgeUrls.medium) || safeImageUrl(badgeUrls.small),
    sections: { overview, settings, capital }
  };
}
__name(buildClanProfileSections, "buildClanProfileSections");

// src/tracked_clans_helpers.js
function isRecord11(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord11, "isRecord");
function numberOrNull5(value) {
  if (value === void 0 || value === null || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) ? number2 : null;
}
__name(numberOrNull5, "numberOrNull");
function normalizeTrackedClanRecord(record) {
  if (!isRecord11(record)) return null;
  const tag = String(record.tag || "").toUpperCase();
  if (!/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) return null;
  const rawSnapshot = isRecord11(record.snapshot) ? record.snapshot : {};
  const channelId = String(record.channelId || "");
  return {
    tag,
    name: String(record.name || tag).replace(/\s+/g, " ").trim().slice(0, 80) || tag,
    channelId: /^\d{16,22}$/.test(channelId) ? channelId : "",
    locale: String(record.locale || "vi").slice(0, 12),
    addedAt: numberOrNull5(record.addedAt ?? record.lastPollAt) ?? 0,
    lastPollAt: numberOrNull5(record.lastPollAt) ?? 0,
    snapshot: {
      clanLevel: numberOrNull5(rawSnapshot.clanLevel),
      clanPoints: numberOrNull5(rawSnapshot.clanPoints),
      members: numberOrNull5(rawSnapshot.members),
      warWins: numberOrNull5(rawSnapshot.warWins),
      warState: String(rawSnapshot.warState || rawSnapshot.currentWar?.state || "")
    }
  };
}
__name(normalizeTrackedClanRecord, "normalizeTrackedClanRecord");
function buildTrackedClansReport(input, requestedPage = 0, pageSize = 20) {
  const source = Array.isArray(input) ? input : [];
  const byTag = /* @__PURE__ */ new Map();
  for (const raw of source) {
    const record = normalizeTrackedClanRecord(raw);
    if (!record) continue;
    const current = byTag.get(record.tag);
    if (!current || record.lastPollAt >= current.lastPollAt) byTag.set(record.tag, record);
  }
  const records = [...byTag.values()].sort(
    (a, b) => a.name.localeCompare(b.name) || a.tag.localeCompare(b.tag)
  );
  const safePageSize = Math.max(1, Math.min(25, Math.floor(Number(pageSize) || 20)));
  const pageCount = Math.max(1, Math.ceil(records.length / safePageSize));
  const page = Math.max(0, Math.min(pageCount - 1, Math.floor(Number(requestedPage) || 0)));
  const pageRecords = records.slice(page * safePageSize, (page + 1) * safePageSize);
  const channelCount = new Set(records.map((record) => record.channelId).filter(Boolean)).size;
  return {
    records,
    pageRecords,
    total: records.length,
    channelCount,
    page,
    pageSize: safePageSize,
    pageCount
  };
}
__name(buildTrackedClansReport, "buildTrackedClansReport");

// src/player_tracking_notifications.js
var SCALAR_FIELDS = [
  { key: "name", type: "text", vi: "T\xEAn ng\u01B0\u1EDDi ch\u01A1i", en: "Player name" },
  { key: "townHallLevel", type: "number", vi: "Nh\xE0 ch\xEDnh", en: "Town Hall" },
  { key: "townHallWeaponLevel", type: "number", vi: "V\u0169 kh\xED Nh\xE0 ch\xEDnh", en: "Town Hall weapon" },
  { key: "expLevel", type: "number", vi: "C\u1EA5p kinh nghi\u1EC7m", en: "Experience level" },
  { key: "trophies", type: "number", vi: "C\xFAp L\xE0ng ch\xEDnh", en: "Home Village trophies" },
  { key: "bestTrophies", type: "number", vi: "K\u1EF7 l\u1EE5c c\xFAp L\xE0ng ch\xEDnh", en: "Best Home Village trophies" },
  { key: "builderHallLevel", type: "number", vi: "Nh\xE0 th\u1EE3 x\xE2y", en: "Builder Hall" },
  { key: "builderBaseTrophies", type: "number", vi: "C\xFAp C\u0103n c\u1EE9 th\u1EE3 x\xE2y", en: "Builder Base trophies" },
  { key: "bestBuilderBaseTrophies", type: "number", vi: "K\u1EF7 l\u1EE5c c\xFAp Th\u1EE3 x\xE2y", en: "Best Builder Base trophies" },
  { key: "versusBattleWins", type: "number", vi: "Th\u1EAFng tr\u1EADn Th\u1EE3 x\xE2y", en: "Builder Base wins" },
  { key: "warStars", type: "number", vi: "Sao chi\u1EBFn tranh", en: "War stars" },
  { key: "attackWins", type: "number", vi: "Th\u1EAFng t\u1EA5n c\xF4ng", en: "Attack wins" },
  { key: "defenseWins", type: "number", vi: "Th\u1EAFng ph\xF2ng th\u1EE7", en: "Defense wins" },
  { key: "donations", type: "number", vi: "Qu\xE2n \u0111\xE3 cho", en: "Troops donated" },
  { key: "donationsReceived", type: "number", vi: "Qu\xE2n \u0111\xE3 nh\u1EADn", en: "Troops received" },
  { key: "clanCapitalContributions", type: "number", vi: "\u0110\xF3ng g\xF3p Th\u1EE7 \u0111\xF4", en: "Capital contributions" },
  { key: "clanName", type: "text", vi: "H\u1ED9i", en: "Clan" },
  { key: "clanTag", type: "text", vi: "M\xE3 H\u1ED9i", en: "Clan Tag" },
  { key: "clanRole", type: "text", vi: "Vai tr\xF2 trong h\u1ED9i", en: "Clan role" },
  { key: "warPreference", type: "text", vi: "\u01AFu ti\xEAn chi\u1EBFn tranh", en: "War preference" },
  { key: "league", type: "text", vi: "Gi\u1EA3i L\xE0ng ch\xEDnh", en: "Home Village league" },
  { key: "builderBaseLeague", type: "text", vi: "Gi\u1EA3i Th\u1EE3 x\xE2y", en: "Builder Base league" },
  { key: "legendCurrentTrophies", type: "number", vi: "C\xFAp Huy\u1EC1n tho\u1EA1i m\xF9a hi\u1EC7n t\u1EA1i", en: "Current Legend trophies" },
  { key: "legendPreviousTrophies", type: "number", vi: "C\xFAp Huy\u1EC1n tho\u1EA1i m\xF9a tr\u01B0\u1EDBc", en: "Previous Legend trophies" },
  { key: "legendBestTrophies", type: "number", vi: "K\u1EF7 l\u1EE5c Huy\u1EC1n tho\u1EA1i", en: "Best Legend trophies" },
  { key: "legendCurrentRank", type: "number", vi: "Thứ hạng Huyền thoại mùa hiện tại", en: "Current Legend rank" },
  { key: "legendPreviousRank", type: "number", vi: "Thứ hạng Huyền thoại mùa trước", en: "Previous Legend rank" },
  { key: "legendBestRank", type: "number", vi: "Thứ hạng Huyền thoại tốt nhất", en: "Best Legend rank" },
  { key: "legendCurrentSeasonId", type: "text", vi: "Mùa Huyền thoại hiện tại", en: "Current Legend season" },
  { key: "legendPreviousSeasonId", type: "text", vi: "Mùa Huyền thoại trước", en: "Previous Legend season" },
  { key: "legendBestSeasonId", type: "text", vi: "Mùa đạt kỷ lục Huyền thoại", en: "Best Legend season" },
  { key: "builderBasePreviousSeasonTrophies", type: "number", vi: "Cúp Thợ xây mùa trước", en: "Previous Builder Base season trophies" },
  { key: "builderBaseBestSeasonTrophies", type: "number", vi: "Kỷ lục cúp Thợ xây mùa", en: "Best Builder Base season trophies" },
  { key: "currentLeagueGroupTag", type: "text", vi: "Mã nhóm Huyền thoại hiện tại", en: "Current Legend group tag" },
  { key: "previousLeagueGroupTag", type: "text", vi: "Mã nhóm Huyền thoại trước", en: "Previous Legend group tag" },
  { key: "currentLeagueSeasonId", type: "number", vi: "Mã mùa Huyền thoại hiện tại", en: "Current Legend season ID" },
  { key: "previousLeagueSeasonId", type: "number", vi: "Mã mùa Huyền thoại trước", en: "Previous Legend season ID" },
  { key: "legendTrophies", type: "number", vi: "Tổng cúp Huyền thoại tích lũy", en: "Lifetime Legend trophies" },
  { key: "builderBasePreviousSeasonRank", type: "number", vi: "Thứ hạng Thợ xây mùa trước", en: "Previous Builder Base season rank" },
  { key: "builderBaseBestSeasonRank", type: "number", vi: "Kỷ lục thứ hạng Thợ xây", en: "Best Builder Base season rank" },
  { key: "builderBasePreviousSeasonId", type: "text", vi: "Mùa Thợ xây trước", en: "Previous Builder Base season" },
  { key: "builderBaseBestSeasonId", type: "text", vi: "Mùa Thợ xây tốt nhất", en: "Best Builder Base season" }
];
var COLLECTIONS = [
  { key: "heroes", vi: "Anh h\xF9ng", en: "Heroes" },
  { key: "troops", vi: "Qu\xE2n, linh th\xFA v\xE0 m\xE1y c\xF4ng th\xE0nh", en: "Troops, pets and siege machines" },
  { key: "spells", vi: "Th\u1EA7n ch\xFA", en: "Spells" },
  { key: "heroEquipment", vi: "Trang b\u1ECB anh h\xF9ng", en: "Hero equipment" },
  { key: "achievements", vi: "Th\xE0nh t\u1EF1u", en: "Achievements" },
  { key: "labels", vi: "Nhãn người chơi", en: "Player labels" },
  { key: "playerHouse", vi: "Nhà người chơi", en: "Player House elements" }
];
var MAX_TRACKED_PLAYER_HISTORY_ITEMS = 50;
var TRACKED_PLAYER_HISTORY_RETENTION_MS = 90 * 24 * 60 * 60 * 1e3;
function pruneTrackedPlayerHistory(history, now = Date.now()) {
  const cutoff = Number(now) - TRACKED_PLAYER_HISTORY_RETENTION_MS;
  const entries = Array.isArray(history) ? history : [];
  const futureTolerance = 6e4;
  return entries.filter((entry) => {
    const detectedAt = Number(entry?.detectedAt);
    return entry && Number.isFinite(detectedAt) && detectedAt > cutoff && detectedAt <= Number(now) + futureTolerance && typeof entry.content === "string";
  }).slice(-MAX_TRACKED_PLAYER_HISTORY_ITEMS);
}
__name(pruneTrackedPlayerHistory, "pruneTrackedPlayerHistory");
function isRecord12(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord12, "isRecord");
function numberOrNull6(value) {
  if (value === void 0 || value === null || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) ? number2 : null;
}
__name(numberOrNull6, "numberOrNull");
function textOrNull(value, maximum = 100) {
  if (typeof value !== "string") return null;
  const text = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, maximum) : null;
}
__name(textOrNull, "textOrNull");
function booleanOrNull(value) {
  return typeof value === "boolean" ? value : null;
}
__name(booleanOrNull, "booleanOrNull");
function localizedName3(value) {
  if (typeof value === "string") return textOrNull(value);
  if (!isRecord12(value)) return null;
  for (const key of ["name", "localizedName", "vi", "en"]) {
    const candidate = textOrNull(value[key]);
    if (candidate) return candidate;
  }
  return null;
}
__name(localizedName3, "localizedName");
function itemKey(item) {
  return String(item?.id || item?.key || item?.name || "").toLowerCase() + "|" + String(item?.village || "home").toLowerCase();
}
__name(itemKey, "itemKey");
function normalizeCollection(value, kind) {
  if (!Array.isArray(value)) return null;
  return value.slice(0, 200).map((raw) => {
    if (!isRecord12(raw)) return null;
    const name = localizedName3(raw.name) || (kind === "achievements" ? "Achievement" : "");
    if (!name) return null;
    return {
      id: numberOrNull6(raw.id),
      name: name.slice(0, 90),
      village: textOrNull(raw.village, 24) || "home",
      level: numberOrNull6(raw.level),
      maxLevel: numberOrNull6(raw.maxLevel),
      value: numberOrNull6(raw.value),
      target: numberOrNull6(raw.target),
      stars: numberOrNull6(raw.stars),
      superTroopIsActive: booleanOrNull(raw.superTroopIsActive)
    };
  }).filter(Boolean).sort((a, b) => itemKey(a).localeCompare(itemKey(b)));
}
__name(normalizeCollection, "normalizeCollection");
function normalizePlayerTag(value) {
  const raw = String(value || "").trim().toUpperCase().replace(/^#/, "");
  return /^[0289PYLQGRJCUV]{3,15}$/.test(raw) ? "#" + raw : "";
}
__name(normalizePlayerTag, "normalizePlayerTag");
function buildTrackedPlayerSnapshot(player) {
  const source = isRecord12(player) ? player : {};
  const clanPresent = Object.prototype.hasOwnProperty.call(source, "clan");
  const clan = isRecord12(source.clan) ? source.clan : null;
  const legend = isRecord12(source.legendStatistics) ? source.legendStatistics : {};
  const seasonTrophies = /* @__PURE__ */ __name((season) => numberOrNull6(isRecord12(season) ? season.trophies : null), "seasonTrophies");
  const snapshot = {};
  for (const field2 of SCALAR_FIELDS) {
    let value;
    if (field2.key === "clanName") value = clan ? localizedName3(clan.name) : clanPresent ? "Kh\xF4ng thu\u1ED9c H\u1ED9i" : null;
    else if (field2.key === "clanTag") value = clan ? textOrNull(clan.tag, 20) : clanPresent ? "\u2014" : null;
    else if (field2.key === "clanRole") value = textOrNull(source.role || clan?.role, 30) || (clanPresent ? "\u2014" : null);
    else if (field2.key === "league") value = localizedName3(source.league?.name);
    else if (field2.key === "builderBaseLeague") value = localizedName3(source.builderBaseLeague?.name);
    else if (field2.key === "legendCurrentTrophies") value = seasonTrophies(legend.currentSeason);
    else if (field2.key === "legendPreviousTrophies") value = seasonTrophies(legend.previousSeason);
    else if (field2.key === "legendBestTrophies") value = seasonTrophies(legend.bestSeason);
    else if (field2.key === "legendCurrentRank") value = numberOrNull6(legend.currentSeason?.rank);
    else if (field2.key === "legendPreviousRank") value = numberOrNull6(legend.previousSeason?.rank);
    else if (field2.key === "legendBestRank") value = numberOrNull6(legend.bestSeason?.rank);
    else if (field2.key === "legendCurrentSeasonId") value = textOrNull(legend.currentSeason?.id);
    else if (field2.key === "legendPreviousSeasonId") value = textOrNull(legend.previousSeason?.id);
    else if (field2.key === "legendBestSeasonId") value = textOrNull(legend.bestSeason?.id);
    else if (field2.key === "builderBasePreviousSeasonTrophies") value = numberOrNull6(legend.previousBuilderBaseSeason?.trophies);
    else if (field2.key === "builderBaseBestSeasonTrophies") value = numberOrNull6(legend.bestBuilderBaseSeason?.trophies);
    else if (field2.key === "legendTrophies") value = numberOrNull6(legend.legendTrophies);
    else if (field2.key === "builderBasePreviousSeasonRank") value = numberOrNull6(legend.previousBuilderBaseSeason?.rank);
    else if (field2.key === "builderBaseBestSeasonRank") value = numberOrNull6(legend.bestBuilderBaseSeason?.rank);
    else if (field2.key === "builderBasePreviousSeasonId") value = textOrNull(legend.previousBuilderBaseSeason?.id);
    else if (field2.key === "builderBaseBestSeasonId") value = textOrNull(legend.bestBuilderBaseSeason?.id);
    else value = source[field2.key];
    snapshot[field2.key] = field2.type === "number" ? numberOrNull6(value) : field2.type === "boolean" ? booleanOrNull(value) : textOrNull(value, field2.key === "name" ? 80 : 100);
  }
  for (const collection of COLLECTIONS) {
    const collectionValue = collection.key === "playerHouse"
      ? (Array.isArray(source.playerHouse?.elements) ? source.playerHouse.elements.map((element) => ({ id: element?.id, name: String(element?.type || "Element") })) : null)
      : source[collection.key];
    snapshot[collection.key] = normalizeCollection(collectionValue, collection.key);
  }
  return snapshot;
}
__name(buildTrackedPlayerSnapshot, "buildTrackedPlayerSnapshot");
function normalizeTrackedPlayerBattleLog(response) {
  const raw = Array.isArray(response) ? response : Array.isArray(response?.items) ? response.items : [];
  const normalizeResources = (list) => (Array.isArray(list) ? list : []).slice(0, 10).map((resource) => ({ name: textOrNull(resource?.name || resource?.type || resource?.resource || resource?.id, 30) || "Tài nguyên", amount: numberOrNull6(resource?.amount ?? resource?.value) })).filter((resource) => resource.amount !== null).sort((a, b) => a.name.localeCompare(b.name));
  const entries = raw.slice(0, 30).map((entry) => ({ battleTimestamp: textOrNull(entry?.battleTimestamp || entry?.timestamp || entry?.battleTime, 50), battleType: textOrNull(entry?.battleType, 40), attack: booleanOrNull(entry?.attack), opponentPlayerTag: textOrNull(entry?.opponentPlayerTag, 20), opponentName: textOrNull(entry?.opponentName, 80), opponentTownHallLevel: numberOrNull6(entry?.opponentTownHallLevel), stars: numberOrNull6(entry?.stars), destructionPercentage: numberOrNull6(entry?.destructionPercentage), duration: numberOrNull6(entry?.battleTime ?? entry?.duration), lootedResources: normalizeResources(entry?.lootedResources), extraLootedResources: normalizeResources(entry?.extraLootedResources), armyShareCode: textOrNull(entry?.armyShareCode, 200) })).filter((entry) => entry.battleTimestamp);
  const unique = new Map();
  for (const entry of entries) { const key = [entry.battleTimestamp, entry.attack === true ? "A" : entry.attack === false ? "D" : "?", entry.opponentPlayerTag || "", entry.battleType || ""].join("|"); if (!unique.has(key)) unique.set(key, { ...entry, key }); }
  return [...unique.values()].slice(0, 30);
}
__name(normalizeTrackedPlayerBattleLog, "normalizeTrackedPlayerBattleLog");
function normalizeTrackedPlayerLeagueHistory(response) {
  const raw = Array.isArray(response) ? response : Array.isArray(response?.items) ? response.items : [];
  const entries = raw.slice(0, 30).map((entry) => ({ leagueSeasonId: numberOrNull6(entry?.leagueSeasonId), leagueTrophies: numberOrNull6(entry?.leagueTrophies), leagueTierId: numberOrNull6(entry?.leagueTierId), placement: numberOrNull6(entry?.placement), attackWins: numberOrNull6(entry?.attackWins), attackLosses: numberOrNull6(entry?.attackLosses), attackStars: numberOrNull6(entry?.attackStars), defenseWins: numberOrNull6(entry?.defenseWins), defenseLosses: numberOrNull6(entry?.defenseLosses), defenseStars: numberOrNull6(entry?.defenseStars), maxBattles: numberOrNull6(entry?.maxBattles) })).filter((entry) => entry.leagueSeasonId !== null).sort((a, b) => b.leagueSeasonId - a.leagueSeasonId);
  const unique = new Map(); for (const entry of entries) unique.set(String(entry.leagueSeasonId), { ...entry, key: String(entry.leagueSeasonId) }); return [...unique.values()].slice(0, 30);
}
__name(normalizeTrackedPlayerLeagueHistory, "normalizeTrackedPlayerLeagueHistory");
function mergeTrackedPlayerSnapshot(previous, current) {
  const before = isRecord12(previous) ? previous : {};
  const next = isRecord12(current) ? current : {};
  const merged = {};
  for (const field2 of SCALAR_FIELDS) {
    const oldValue = field2.type === "number" ? numberOrNull6(before[field2.key]) : field2.type === "boolean" ? booleanOrNull(before[field2.key]) : textOrNull(before[field2.key], 100);
    const newValue = field2.type === "number" ? numberOrNull6(next[field2.key]) : field2.type === "boolean" ? booleanOrNull(next[field2.key]) : textOrNull(next[field2.key], 100);
    merged[field2.key] = newValue === null ? oldValue : newValue;
  }
  merged.battleLog = Array.isArray(next.battleLog) && next.battleLog.length ? next.battleLog.slice(0, 30) : Array.isArray(before.battleLog) ? before.battleLog.slice(0, 30) : Array.isArray(next.battleLog) ? [] : null;
  merged.leagueHistory = Array.isArray(next.leagueHistory) && next.leagueHistory.length ? next.leagueHistory.slice(0, 30) : Array.isArray(before.leagueHistory) ? before.leagueHistory.slice(0, 30) : Array.isArray(next.leagueHistory) ? [] : null;
  for (const collection of COLLECTIONS) {
    const oldItems = Array.isArray(before[collection.key]) ? before[collection.key] : [];
    const newItems = Array.isArray(next[collection.key]) ? next[collection.key] : null;
    const byKey = new Map(oldItems.filter(isRecord12).map((item) => [itemKey(item), item]));
    if (newItems) {
      for (const item of newItems) {
        if (!isRecord12(item)) continue;
        const key = itemKey(item);
        const oldItem = byKey.get(key) || {};
        const combined = { ...oldItem };
        for (const field2 of ["id", "name", "village", "level", "maxLevel", "value", "target", "stars", "superTroopIsActive"]) {
          if (item[field2] !== null && item[field2] !== void 0 && item[field2] !== "") combined[field2] = item[field2];
        }
        byKey.set(key, combined);
      }
    }
    merged[collection.key] = [...byKey.values()].sort((a, b) => itemKey(a).localeCompare(itemKey(b))).slice(0, 200);
  }
  return merged;
}
__name(mergeTrackedPlayerSnapshot, "mergeTrackedPlayerSnapshot");
function addChange(changes, change) {
  if (changes.length < 80) changes.push(change);
}
__name(addChange, "addChange");
function diffTrackedPlayerSnapshots(previous, current) {
  const before = mergeTrackedPlayerSnapshot({}, previous);
  const after = mergeTrackedPlayerSnapshot({}, current);
  const changes = [];
  for (const field2 of SCALAR_FIELDS) {
    const oldValue = before[field2.key];
    const newValue = after[field2.key];
    if (oldValue === null || newValue === null || oldValue === newValue) continue;
    addChange(changes, {
      key: field2.key,
      type: field2.type,
      labelVi: field2.vi,
      labelEn: field2.en,
      before: oldValue,
      after: newValue
    });
  }
  if (Array.isArray(previous?.leagueHistory) && Array.isArray(after.leagueHistory)) {
    const oldSeasons = new Map(previous.leagueHistory.map((season) => [String(season.key || season.leagueSeasonId), season]));
    for (const season of after.leagueHistory) {
      const key = String(season.key || season.leagueSeasonId);
      const oldSeason = oldSeasons.get(key);
      if (!oldSeason) {
        const parts = ["Cúp cuối mùa: " + (season.leagueTrophies ?? "—"), "Hạng: " + (season.placement ?? "—"), "Thắng tấn công: " + (season.attackWins ?? "—"), "Thua tấn công: " + (season.attackLosses ?? "—"), "Sao tấn công: " + (season.attackStars ?? "—"), "Thắng phòng thủ: " + (season.defenseWins ?? "—"), "Thua phòng thủ: " + (season.defenseLosses ?? "—"), "Sao bị phá: " + (season.defenseStars ?? "—")];
        addChange(changes, { key: "leagueHistory.season." + key, type: "text", labelVi: "Kết quả mùa Huyền thoại #" + key, labelEn: "Legend season result #" + key, before: "Chưa có", after: parts.join(" • ") });
        continue;
      }
      const seasonMetrics = [["leagueTrophies", "Cúp cuối mùa", "Season ending trophies"], ["placement", "Thứ hạng mùa", "Season placement"], ["attackWins", "Thắng tấn công", "Attack wins"], ["attackLosses", "Thua tấn công", "Attack losses"], ["attackStars", "Sao tấn công", "Attack stars"], ["defenseWins", "Thắng phòng thủ", "Defense wins"], ["defenseLosses", "Thua phòng thủ", "Defense losses"], ["defenseStars", "Sao bị phá", "Defense stars"], ["maxBattles", "Tổng trận tối đa", "Maximum battles"]];
      for (const [field, labelVi, labelEn] of seasonMetrics) { const beforeValue = numberOrNull6(oldSeason[field]); const afterValue = numberOrNull6(season[field]); if (beforeValue !== null && afterValue !== null && beforeValue !== afterValue) addChange(changes, { key: "leagueHistory." + key + "." + field, type: "number", labelVi: labelVi + " • Mùa " + key, labelEn: labelEn + " • Season " + key, before: beforeValue, after: afterValue }); }
    }
  }
  if (Array.isArray(previous?.battleLog) && Array.isArray(after.battleLog)) {
    const previousBattleKeys = new Set(previous.battleLog.map((battle) => String(battle?.key || [battle?.battleTimestamp, battle?.attack === true ? "A" : battle?.attack === false ? "D" : "?", battle?.opponentPlayerTag || "", battle?.battleType || ""].join("|"))));
    for (const battle of after.battleLog) {
      if (previousBattleKeys.has(battle.key) || changes.length >= 80) continue;
      const directionVi = battle.attack === true ? "Tấn công" : battle.attack === false ? "Phòng thủ" : "Trận đấu";
      const directionEn = battle.attack === true ? "Attack" : battle.attack === false ? "Defense" : "Battle";
      const opponent = [battle.opponentName || battle.opponentPlayerTag || "Đối thủ", battle.opponentPlayerTag, battle.opponentTownHallLevel ? "NH" + battle.opponentTownHallLevel : ""].filter(Boolean).join(" • ");
      const result = [battle.stars === null ? "" : battle.stars + " sao", battle.destructionPercentage === null ? "" : battle.destructionPercentage + "% phá hủy", battle.duration === null ? "" : battle.duration + " giây"].filter(Boolean).join(" • ");
      const resources = [...(battle.lootedResources || []), ...(battle.extraLootedResources || [])].map((resource) => resource.name + " " + Number(resource.amount).toLocaleString("vi-VN")).join(", ");
      const parts = [battle.battleType, opponent, result, resources ? "Cướp được: " + resources : ""].filter(Boolean);
      addChange(changes, { key: "battlelog." + battle.key, type: "text", labelVi: "Nhật ký trận đánh • " + directionVi, labelEn: "Battle log • " + directionEn, before: "Chưa ghi nhận", after: parts.join(" | ") || battle.battleTimestamp });
    }
  }
  for (const collection of COLLECTIONS) {
    const hadPreviousCollection = Array.isArray(previous?.[collection.key]);
    const oldItems = new Map((before[collection.key] || []).map((item) => [itemKey(item), item]));
    for (const item of after[collection.key] || []) {
      const oldItem = oldItems.get(itemKey(item));
      if (!oldItem) {
        if (hadPreviousCollection) addChange(changes, {
          key: collection.key + ".unlocked",
          type: "text",
          labelVi: collection.vi + " \u2022 " + (collection.key === "achievements" ? localizePlayerAchievementName(item.name, "vi") : item.name),
          ...(collection.key === "achievements" ? { achievementName: item.name } : {}),
          labelEn: collection.en + " \u2022 " + item.name,
          before: null,
          after: "unlocked"
        });
        continue;
      }
      for (const metric of ["level", "maxLevel", "value", "target", "stars", "superTroopIsActive"]) {
        const oldValue = oldItem[metric] ?? null;
        const newValue = item[metric] ?? null;
        if (oldValue === null || newValue === null || oldValue === newValue) continue;
        const labels = {
          level: ["C\u1EA5p", "Level"],
          maxLevel: ["C\u1EA5p t\u1ED1i \u0111a", "Maximum level"],
          value: ["Ti\u1EBFn \u0111\u1ED9", "Progress"],
          target: ["M\u1EE5c ti\xEAu", "Target"],
          stars: ["Sao th\xE0nh t\u1EF1u", "Achievement stars"],
          superTroopIsActive: ["Tr\u1EA1ng th\xE1i Si\xEAu qu\xE2n", "Super Troop status"]
        };
        addChange(changes, {
          key: collection.key + "." + metric,
          type: typeof newValue === "boolean" ? "boolean" : "number",
          labelVi: collection.vi + " \u2022 " + (collection.key === "achievements" ? localizePlayerAchievementName(item.name, "vi") : item.name) + " \u2022 " + labels[metric][0],
          ...(collection.key === "achievements" ? { achievementName: item.name } : {}),
          labelEn: collection.en + " \u2022 " + item.name + " \u2022 " + labels[metric][1],
          before: oldValue,
          after: newValue
        });
      }
    }
  }
  return changes;
}
__name(diffTrackedPlayerSnapshots, "diffTrackedPlayerSnapshots");
function safeDiscordText(value) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().replace(/@/g, "@\u200B").replace(/([\\\x60*_{}\[\]()#+\-.!|>~])/g, "\\$1").slice(0, 180);
}
__name(safeDiscordText, "safeDiscordText");
function displayValue2(value, type, language) {
  if (value === null || value === void 0) return "\u2014";
  if (type === "number") return Number(value).toLocaleString(language === "en" ? "en-US" : "vi-VN");
  if (type === "boolean") return language === "en" ? value ? "Active" : "Inactive" : value ? "B\u1EADt" : "T\u1EAFt";
  const raw = String(value);
  if (raw === "unlocked") return language === "en" ? "Unlocked" : "\u0110\xE3 m\u1EDF kh\xF3a";
  return safeDiscordText(raw);
}
__name(displayValue2, "displayValue");
function formatNumericDelta(before, after, language = "vi") { const delta = Number(after) - Number(before); if (!Number.isFinite(delta)) return ""; const amount = Math.abs(delta).toLocaleString(language === "en" ? "en-US" : "vi-VN", { maximumFractionDigits: 2 }); if (delta > 0) return "+ " + amount; if (delta < 0) return "- " + amount; return language === "en" ? "0 (No change)" : "0 (Không đổi)"; }
__name(formatNumericDelta, "formatNumericDelta");
function buildTrackedPlayerNotificationContent({ playerName, playerTag, changes, locale = "vi" } = {}) {
  const language = String(locale).toLowerCase().startsWith("en") ? "en" : "vi";
  const tag = normalizePlayerTag(playerTag);
  const name = safeDiscordText(playerName || tag || (language === "en" ? "Unknown player" : "Ng\u01B0\u1EDDi ch\u01A1i ch\u01B0a r\xF5"));
  const lines = [language === "en" ? "\u{1F514} **Player data changed: " + name + " (" + tag + ")**" : "\u{1F514} **D\u1EEF li\u1EC7u ng\u01B0\u1EDDi ch\u01A1i thay \u0111\u1ED5i: " + name + " (" + tag + ")**"];
  for (const change of Array.isArray(changes) ? changes.slice(0, 35) : []) {
    let selectedLabel = language === "en" ? change.labelEn : change.labelVi;
    if (language !== "en" && String(change.key || "").startsWith("achievements.")) {
      const labelParts = String(selectedLabel || "").split(" \u2022 ");
      if (labelParts.length >= 2) {
        const achievementName = String(change.achievementName || labelParts[1]).trim();
        labelParts[1] = localizePlayerAchievementName(achievementName, "vi");
        selectedLabel = labelParts.join(" \u2022 ");
      }
    }
    const label = safeDiscordText(selectedLabel);
    const beforeText = displayValue2(change.before, change.type, language);
    const afterText = displayValue2(change.after, change.type, language);
    const deltaText = change.type === "number" ? formatNumericDelta(change.before, change.after, language) : "";
    lines.push("\u2022 " + label + ": " + beforeText + " \u2192 " + afterText + (deltaText ? " | Chênh lệch: " + deltaText : ""));
  }
  if (Array.isArray(changes) && changes.length > 35) {
    lines.push(language === "en" ? "\u2026and " + (changes.length - 35) + " more changes." : "\u2026v\xE0 " + (changes.length - 35) + " thay \u0111\u1ED5i kh\xE1c.");
  }
  const content = lines.join("\n");
  return content.length <= 1800 ? content : content.slice(0, 1790) + "\n\u2026";
}
__name(buildTrackedPlayerNotificationContent, "buildTrackedPlayerNotificationContent");

// src/tracked_players_helpers.js
function isRecord13(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord13, "isRecord");
function numberOrNull7(value) {
  if (value === void 0 || value === null || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) ? number2 : null;
}
__name(numberOrNull7, "numberOrNull");
function normalizeTrackedPlayerRecord(record) {
  if (!isRecord13(record)) return null;
  const tag = normalizePlayerTag(record.tag);
  if (!tag) return null;
  const channelId = String(record.channelId || "");
  const snapshot = isRecord13(record.snapshot) ? record.snapshot : {};
  const safeText7 = /* @__PURE__ */ __name((value, max = 80) => typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "", "safeText");
  return {
    tag,
    name: safeText7(record.name || snapshot.name || tag) || tag,
    channelId: /^\d{16,22}$/.test(channelId) ? channelId : "",
    locale: String(record.locale || "vi").slice(0, 12),
    addedAt: numberOrNull7(record.addedAt ?? record.lastPollAt) ?? 0,
    lastPollAt: numberOrNull7(record.lastPollAt) ?? 0,
    snapshot: {
      townHallLevel: numberOrNull7(snapshot.townHallLevel),
      expLevel: numberOrNull7(snapshot.expLevel),
      trophies: numberOrNull7(snapshot.trophies),
      warStars: numberOrNull7(snapshot.warStars),
      clanName: safeText7(snapshot.clanName),
      clanTag: safeText7(snapshot.clanTag, 20),
      league: safeText7(snapshot.league, 60)
    }
  };
}
__name(normalizeTrackedPlayerRecord, "normalizeTrackedPlayerRecord");
function buildTrackedPlayersReport(input, requestedPage = 0, pageSize = 20) {
  const byTag = /* @__PURE__ */ new Map();
  for (const raw of Array.isArray(input) ? input : []) {
    const record = normalizeTrackedPlayerRecord(raw);
    if (!record) continue;
    const current = byTag.get(record.tag);
    if (!current || record.lastPollAt >= current.lastPollAt) byTag.set(record.tag, record);
  }
  const records = [...byTag.values()].sort(
    (a, b) => a.name.localeCompare(b.name) || a.tag.localeCompare(b.tag)
  );
  const safePageSize = Math.max(1, Math.min(25, Math.floor(Number(pageSize) || 20)));
  const pageCount = Math.max(1, Math.ceil(records.length / safePageSize));
  const page = Math.max(0, Math.min(pageCount - 1, Math.floor(Number(requestedPage) || 0)));
  const pageRecords = records.slice(page * safePageSize, (page + 1) * safePageSize);
  const channelCount = new Set(records.map((record) => record.channelId).filter(Boolean)).size;
  return { records, pageRecords, total: records.length, channelCount, page, pageSize: safePageSize, pageCount };
}
__name(buildTrackedPlayersReport, "buildTrackedPlayersReport");

// src/owner_tracking_helpers.js
var GUILD_ID = /^\d{16,22}$/;
var CLASH_TAG = /^#[0289PYLQGRJCUV]{3,15}$/;
function safeText5(value, max = 80) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
}
__name(safeText5, "safeText");
function finite(value) {
  const parsed = Number(value);
  return value === null || value === void 0 || value === "" || !Number.isFinite(parsed) ? null : parsed;
}
__name(finite, "finite");
function safeTimestamp(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 864e13 ? parsed : 0;
}
__name(safeTimestamp, "safeTimestamp");
function ownerSubscribers(record) {
  const source = Array.isArray(record?.subscribers) ? record.subscribers : [{
    channelId: record?.channelId,
    displayName: "Ng\u01B0\u1EDDi \u0111\u0103ng k\xFD c\u0169"
  }];
  const seen = /* @__PURE__ */ new Set();
  return source.filter((item) => {
    const channelId = String(item?.channelId || "");
    const userId = /^\d{16,22}$/.test(String(item?.userId || "")) ? String(item.userId) : "";
    if (!/^\d{16,22}$/.test(channelId)) return false;
    const key = userId || "legacy:" + channelId;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 50).map((item) => ({
    userId: /^\d{16,22}$/.test(String(item?.userId || "")) ? String(item.userId) : "",
    username: safeText5(item?.username, 80),
    displayName: safeText5(item?.displayName || item?.username || (item?.userId ? "Discord user" : "Ng\u01B0\u1EDDi \u0111\u0103ng k\xFD c\u0169"), 80),
    channelId: String(item.channelId),
    locale: String(item?.locale || "vi").slice(0, 12),
    addedAt: safeTimestamp(item?.addedAt || record?.addedAt || record?.lastPollAt)
  }));
}
__name(ownerSubscribers, "ownerSubscribers");
function buildOwnerTrackedItems({
  kind = "players",
  playerEntries = [],
  clanRecords = {},
  after = "",
  pageSize = 8
} = {}) {
  const type = kind === "clans" ? "clans" : "players";
  const safePageSize = Math.max(1, Math.min(10, Math.floor(Number(pageSize) || 8)));
  const items = [];
  if (type === "players") {
    for (const entry of Array.isArray(playerEntries) ? playerEntries : []) {
      const key = String(entry?.key || "");
      const match = /^tracked_player:(\d{16,22}):(#[0289PYLQGRJCUV]{3,15})$/.exec(key);
      const record = entry?.value;
      if (!match || !record || typeof record !== "object" || Array.isArray(record)) continue;
      const guildId = match[1];
      const tag = String(record.tag || match[2]).toUpperCase();
      if (!GUILD_ID.test(guildId) || !CLASH_TAG.test(tag) || tag !== match[2]) continue;
      const snapshot = record.snapshot && typeof record.snapshot === "object" && !Array.isArray(record.snapshot) ? record.snapshot : {};
      const channelId = String(record.channelId || "");
      items.push({
        kind: type,
        guildId,
        channelId: /^\d{16,22}$/.test(channelId) ? channelId : "",
        tag,
        name: safeText5(record.name) || tag,
        addedAt: safeTimestamp(record.addedAt),
        lastPollAt: safeTimestamp(record.lastPollAt),
        subscribers: ownerSubscribers(record),
        snapshot: {
          townHallLevel: finite(snapshot.townHallLevel),
          expLevel: finite(snapshot.expLevel),
          trophies: finite(snapshot.trophies),
          clanName: safeText5(snapshot.clanName),
          league: safeText5(snapshot.league, 60)
        },
        cursorKey: key
      });
    }
  } else {
    const servers = clanRecords && typeof clanRecords === "object" && !Array.isArray(clanRecords) ? clanRecords : {};
    for (const [guildId, server] of Object.entries(servers)) {
      if (!GUILD_ID.test(guildId) || !server || typeof server !== "object" || Array.isArray(server)) continue;
      for (const [rawTag, record] of Object.entries(server)) {
        const tag = String(rawTag || "").toUpperCase();
        if (!CLASH_TAG.test(tag) || !record || typeof record !== "object" || Array.isArray(record)) continue;
        const snapshot = record.snapshot && typeof record.snapshot === "object" && !Array.isArray(record.snapshot) ? record.snapshot : {};
        const channelId = String(record.channelId || "");
        items.push({
          kind: type,
          guildId,
          channelId: /^\d{16,22}$/.test(channelId) ? channelId : "",
          tag,
          name: safeText5(record.name) || tag,
          addedAt: safeTimestamp(record.addedAt || record.lastPollAt),
          lastPollAt: safeTimestamp(record.lastPollAt),
          subscribers: ownerSubscribers(record),
          snapshot: {
            clanLevel: finite(snapshot.clanLevel),
            clanPoints: finite(snapshot.clanPoints),
            members: finite(snapshot.members),
            warWins: finite(snapshot.warWins),
            warState: safeText5(snapshot.currentWar?.state || snapshot.warState, 40)
          },
          cursorKey: guildId + "|" + tag
        });
      }
    }
  }
  items.sort((a, b) => a.cursorKey < b.cursorKey ? -1 : a.cursorKey > b.cursorKey ? 1 : 0);
  const cursor = String(after || "");
  const remaining = cursor ? items.filter((item) => item.cursorKey > cursor) : items;
  const page = remaining.slice(0, safePageSize + 1);
  const hasMore = page.length > safePageSize;
  const visible = page.slice(0, safePageSize);
  return {
    kind: type,
    items: visible,
    hasMore,
    nextCursor: hasMore && visible.length ? visible[visible.length - 1].cursorKey : "",
    total: items.length
  };
}
__name(buildOwnerTrackedItems, "buildOwnerTrackedItems");

// src/tracking_delivery_helpers.js
var USER_ID_PATTERN = /^\d{16,22}$/;
var CHANNEL_ID_PATTERN = /^\d{16,22}$/;
function safeText6(value, max = 80) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
}
__name(safeText6, "safeText");
function safeTimestamp2(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 864e13 ? Math.floor(parsed) : fallback;
}
__name(safeTimestamp2, "safeTimestamp");
function localeValue(value, fallback = "vi") {
  return String(value || fallback).toLowerCase().startsWith("en") ? "en" : "vi";
}
__name(localeValue, "localeValue");
var TRACKING_PREFERENCE_KEYS = ["war","capital","heroes","magic","army","resources","trophies","village","achievements","clan"];
function normalizeTrackingPreferences(value) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return Object.fromEntries(TRACKING_PREFERENCE_KEYS.map((key) => [key, typeof source[key] === "boolean" ? source[key] : true]));
}
__name(normalizeTrackingPreferences, "normalizeTrackingPreferences");
function normalizeTrackingSubscribers(record) {
  const raw = Array.isArray(record?.subscribers) ? record.subscribers : null;
  const source = raw || [{
    userId: "",
    username: "",
    displayName: "",
    channelId: record?.channelId,
    locale: record?.locale,
    addedAt: record?.addedAt,
    legacy: true
  }];
  const result = [];
  const seen = /* @__PURE__ */ new Set();
  for (const entry of source) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const userId = USER_ID_PATTERN.test(String(entry.userId || "")) ? String(entry.userId) : "";
    const channelId = CHANNEL_ID_PATTERN.test(String(entry.channelId || "")) ? String(entry.channelId) : "";
    if (!channelId && !userId) continue;
    const key = userId || "legacy:" + channelId;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      userId,
      username: safeText6(entry.username, 80),
      displayName: safeText6(entry.displayName || entry.username || (userId ? "Discord user" : "Ng\u01B0\u1EDDi \u0111\u0103ng k\xFD c\u0169"), 80),
      channelId,
      locale: localeValue(entry.locale || record?.locale),
      preferences: normalizeTrackingPreferences(entry.preferences),
      addedAt: safeTimestamp2(entry.addedAt, safeTimestamp2(record?.addedAt, Date.now()))
    });
  }
  return result;
}
__name(normalizeTrackingSubscribers, "normalizeTrackingSubscribers");
function upsertTrackingSubscriber(record, input, now = Date.now()) {
  const subscribers = normalizeTrackingSubscribers(record);
  const userId = USER_ID_PATTERN.test(String(input?.userId || "")) ? String(input.userId) : "";
  const channelId = CHANNEL_ID_PATTERN.test(String(input?.channelId || "")) ? String(input.channelId) : "";
  if (!channelId) throw new TypeError("A valid Discord channel is required for a tracking subscription.");
  const key = userId || "legacy:" + channelId;
  const previous = subscribers.find((item) => (item.userId || "legacy:" + item.channelId) === key);
  const username = safeText6(input?.username, 80);
  const displayName = safeText6(input?.displayName || username || (userId ? "Discord user" : "Ng\u01B0\u1EDDi \u0111\u0103ng k\xFD"), 80);
  const nextSubscriber = {
    userId,
    username,
    displayName,
    channelId,
    locale: localeValue(input?.locale || previous?.locale),
    preferences: normalizeTrackingPreferences(previous?.preferences),
    // A newly identified user starts a fresh subscription; never inherit the
    // timestamp of an unattributed legacy record.
    addedAt: previous ? safeTimestamp2(previous.addedAt, safeTimestamp2(now, Date.now())) : safeTimestamp2(now, Date.now())
  };
  let next;
  if (userId) {
    next = [
      ...subscribers.filter((item) => item.userId && item.userId !== userId),
      nextSubscriber
    ];
  } else {
    next = previous ? subscribers.map((item) => item === previous ? nextSubscriber : item) : [...subscribers, nextSubscriber];
  }
  return { subscribers: next, added: !previous, subscriber: nextSubscriber };
}
__name(upsertTrackingSubscriber, "upsertTrackingSubscriber");
function removeTrackingSubscriber(record, userId = "") {
  const id = USER_ID_PATTERN.test(String(userId || "")) ? String(userId) : "";
  const subscribers = normalizeTrackingSubscribers(record);
  if (!id) return { subscribers: [], removed: subscribers.length > 0 };
  const next = subscribers.filter((item) => item.userId !== id);
  return { subscribers: next, removed: next.length !== subscribers.length };
}
__name(removeTrackingSubscriber, "removeTrackingSubscriber");
function clipped(value, max) {
  const text = String(value || "");
  return text.length <= max ? text : text.slice(0, Math.max(0, max - 1)) + "\u2026";
}
__name(clipped, "clipped");
function buildOwnerTrackingBroadcastContent({ content = "" } = {}) {
  // Legacy compatibility: use the normal notification body only.
  // Do not append owner/global labels, subscriber lists, guild IDs, or duplicate tags.
  return clipped(String(content || "").trim(), 1800);
}
__name(buildOwnerTrackingBroadcastContent, "buildOwnerTrackingBroadcastContent");
function normalizePeople(source) {
  const people = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of Array.isArray(source) ? source : []) {
    const userId = USER_ID_PATTERN.test(String(item?.userId || "")) ? String(item.userId) : "";
    const channelId = CHANNEL_ID_PATTERN.test(String(item?.channelId || "")) ? String(item.channelId) : "";
    if (!channelId && !userId) continue;
    const key = userId || "legacy:" + channelId;
    if (seen.has(key)) continue;
    seen.add(key);
    people.push({
      userId,
      username: safeText6(item?.username, 80),
      displayName: safeText6(item?.displayName || item?.username || (userId ? "Discord user" : "Ng\u01B0\u1EDDi \u0111\u0103ng k\xFD c\u0169"), 80),
      channelId,
      locale: localeValue(item?.locale),
      content: clipped(item?.content || "", 1800)
    });
  }
  return people;
}
__name(normalizePeople, "normalizePeople");
function buildTrackingDeliveryTargets({
  subscribers = [],
  ownerChannelId = "",
  content = "",
  guildId = "",
  kind = "player",
  tag = "",
  iconUrl = ""
} = {}) {
  const people = normalizePeople(subscribers);
  const safeIconUrl = safeTrackingIconUrl(iconUrl);
  const selectedChannelId = String(ownerChannelId || "");
  const mirrorEnabled = /^\d{16,22}$/.test(selectedChannelId);
  const targets = [];
  for (const person of people) {
    if (!person.userId || !person.content) continue;
    const dmTargetId = "dm:" + person.userId;
    const dmContent = clipped(
      person.content + (person.locale === "en" ? "\n\nYou receive this private alert because you subscribed to this village or clan." : "\n\nBạn nhận thông báo riêng này vì đã đăng ký theo dõi Làng hoặc Hội."),
      1950
    );
    targets.push({
      id: dmTargetId,
      kind: "dm",
      destinationId: person.userId,
      content: dmContent,
      iconUrl: safeIconUrl,
      state: "pending",
      attempts: 0,
      nextAttemptAt: 0,
      leaseUntil: 0
    });
    if (mirrorEnabled) {
      targets.push({
        id: "channel-mirror:" + person.userId,
        kind: "channel_mirror",
        destinationId: selectedChannelId,
        mirrorOf: dmTargetId,
        content: dmContent,
        iconUrl: safeIconUrl,
        state: "pending",
        attempts: 0,
        nextAttemptAt: 0,
        leaseUntil: 0
      });
    }
  }
  return targets;
}
__name(buildTrackingDeliveryTargets, "buildTrackingDeliveryTargets");
async function buildTrackingDeliveryNonce(eventId, targetId) {
  const source = String(eventId || "").slice(0, 64) + "|" + String(targetId || "").slice(0, 120);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
  return Array.from(new Uint8Array(digest)).slice(0, 12).map((value) => value.toString(16).padStart(2, "0")).join("");
}
__name(buildTrackingDeliveryNonce, "buildTrackingDeliveryNonce");

// src/clan_tracking_notifications.js
var FIELD_SPECS = [
  { key: "clanLevel", type: "number", vi: "C\u1EA5p H\u1ED9i", en: "Clan level" },
  { key: "members", type: "number", vi: "Th\xE0nh vi\xEAn", en: "Members" },
  { key: "clanPoints", type: "number", vi: "\u0110i\u1EC3m H\u1ED9i", en: "Clan points" },
  { key: "builderBasePoints", type: "number", vi: "\u0110i\u1EC3m C\u0103n c\u1EE9 th\u1EE3 x\xE2y", en: "Builder Base points" },
  { key: "capitalPoints", type: "number", vi: "\u0110i\u1EC3m Th\u1EE7 \u0111\xF4 H\u1ED9i", en: "Clan Capital points" },
  { key: "warWins", type: "number", vi: "S\u1ED1 tr\u1EADn th\u1EAFng", en: "War wins" },
  { key: "warTies", type: "number", vi: "S\u1ED1 tr\u1EADn h\xF2a", en: "War ties" },
  { key: "warLosses", type: "number", vi: "S\u1ED1 tr\u1EADn thua", en: "War losses" },
  { key: "warWinStreak", type: "number", vi: "Chu\u1ED7i tr\u1EADn th\u1EAFng li\xEAn ti\u1EBFp", en: "War win streak" },
  { key: "capitalHallLevel", type: "number", vi: "C\u1EA5p Nh\xE0 Th\u1EE7 \u0111\xF4", en: "Capital Hall level" },
  { key: "requiredTrophies", type: "number", vi: "C\xFAp L\xE0ng ch\xEDnh t\u1ED1i thi\u1EC3u", en: "Required Home Village trophies" },
  { key: "requiredBuilderBaseTrophies", type: "number", vi: "C\xFAp C\u0103n c\u1EE9 th\u1EE3 x\xE2y t\u1ED1i thi\u1EC3u", en: "Required Builder Base trophies" },
  { key: "requiredTownhallLevel", type: "number", vi: "Nh\xE0 ch\xEDnh t\u1ED1i thi\u1EC3u", en: "Required Town Hall" },
  { key: "warLeague", type: "text", vi: "Gi\u1EA3i Chi\u1EBFn tranh Li\xEAn minh", en: "War League" },
  { key: "capitalLeague", type: "text", vi: "Gi\u1EA3i Th\u1EE7 \u0111\xF4 H\u1ED9i", en: "Capital League" },
  { key: "warFrequency", type: "text", vi: "T\u1EA7n su\u1EA5t tham gia chi\u1EBFn tranh", en: "War frequency" },
  { key: "clanType", type: "text", vi: "Lo\u1EA1i h\u1ED9i", en: "Clan type" },
  { key: "isWarLogPublic", type: "boolean", vi: "Nh\u1EADt k\xFD chi\u1EBFn tranh c\xF4ng khai", en: "Public War Log" },
  { key: "isFamilyFriendly", type: "boolean", vi: "Th\xE2n thi\u1EC7n gia \u0111\xECnh", en: "Family friendly" },
  { key: "description", type: "text", vi: "Mô tả hội", en: "Clan description" },
  { key: "locationName", type: "text", vi: "Vị trí hội", en: "Clan location" },
  { key: "chatLanguage", type: "text", vi: "Ngôn ngữ trò chuyện", en: "Chat language" },
  { key: "clanLabels", type: "text", vi: "Nhãn hội", en: "Clan labels" }
];
var MAX_TRACKED_CLANS_PER_GUILD = 50;
var MAX_TRACKED_CLAN_HISTORY_ITEMS = 50;
var TRACKED_CLAN_HISTORY_RETENTION_MS = 90 * 24 * 60 * 60 * 1e3;
function pruneTrackedClanHistory(value, now = Date.now()) {
  const referenceTime = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  const cutoff = referenceTime - TRACKED_CLAN_HISTORY_RETENTION_MS;
  return (Array.isArray(value) ? value : []).filter((item) => {
    const timestamp = Number(item?.detectedAt);
    return item && typeof item === "object" && Number.isFinite(timestamp) && timestamp > cutoff && timestamp <= referenceTime + 6e4;
  }).slice(-MAX_TRACKED_CLAN_HISTORY_ITEMS);
}
__name(pruneTrackedClanHistory, "pruneTrackedClanHistory");
function isRecord14(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord14, "isRecord");
function numberOrNull8(value) {
  if (value === void 0 || value === null || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) ? number2 : null;
}
__name(numberOrNull8, "numberOrNull");
function textOrNull2(value) {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text ? text.slice(0, 100) : null;
}
__name(textOrNull2, "textOrNull");
function booleanOrNull2(value) {
  return typeof value === "boolean" ? value : null;
}
__name(booleanOrNull2, "booleanOrNull");
function localizedName4(value) {
  if (typeof value === "string") return textOrNull2(value);
  if (!isRecord14(value)) return null;
  for (const key of ["name", "localizedName", "vi", "en"]) {
    const candidate = textOrNull2(value[key]);
    if (candidate) return candidate;
  }
  return null;
}
__name(localizedName4, "localizedName");
function normalizeTrackedClanMemberList(value, declaredCount) {
  if (!Array.isArray(value)) return null;
  const expectedCount = numberOrNull8(declaredCount);
  if (expectedCount !== null && value.length !== expectedCount) return null;
  if (value.length > 50) return null;
  const members = [];
  for (const raw of value) {
    if (!isRecord14(raw)) return null;
    const tag = textOrNull2(raw.tag, 20)?.toUpperCase() || "";
    if (!/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) return null;
    const rawRole = textOrNull2(raw.role, 20);
    const roleKey = String(rawRole || "").replace(/[^a-z]/gi, "").toLowerCase();
    const role = roleKey === "coleader" ? "coLeader" : roleKey === "admin" ? "elder" : ["leader", "elder", "member"].includes(roleKey) ? roleKey : rawRole;
    members.push({
      tag,
      name: textOrNull2(raw.name),
      role,
      townHallLevel: numberOrNull8(raw.townHallLevel),
      expLevel: numberOrNull8(raw.expLevel),
      trophies: numberOrNull8(raw.trophies),
      builderBaseTrophies: numberOrNull8(raw.builderBaseTrophies ?? raw.versusTrophies),
      donations: numberOrNull8(raw.donations),
      donationsReceived: numberOrNull8(raw.donationsReceived),
      clanRank: numberOrNull8(raw.clanRank ?? raw.rank),
      previousClanRank: numberOrNull8(raw.previousClanRank ?? raw.previousRank),
      leagueName: localizedName4(raw.leagueName ?? raw.league?.name ?? raw.leagueTier?.name),
      builderBaseLeagueName: localizedName4(raw.builderBaseLeagueName ?? raw.builderBaseLeague?.name)
    });
  }
  return members.sort((a, b) => a.tag.localeCompare(b.tag));
}
__name(normalizeTrackedClanMemberList, "normalizeTrackedClanMemberList");
function mergeTrackedClanMemberLists(previous, current) {
  if (!Array.isArray(current)) return Array.isArray(previous) ? previous : null;
  if (!Array.isArray(previous)) return current;
  const previousByTag = new Map(previous.map((member) => [member.tag, member]));
  const fields = [
    "name",
    "role",
    "townHallLevel",
    "expLevel",
    "trophies",
    "builderBaseTrophies",
    "donations",
    "donationsReceived",
    "clanRank",
    "previousClanRank",
    "leagueName",
    "builderBaseLeagueName"
  ];
  return current.map((member) => {
    const oldMember = previousByTag.get(member.tag) || {};
    const merged = { tag: member.tag };
    for (const field2 of fields) {
      merged[field2] = member[field2] === null || member[field2] === void 0 ? oldMember[field2] ?? null : member[field2];
    }
    return merged;
  });
}
__name(mergeTrackedClanMemberLists, "mergeTrackedClanMemberLists");
function buildTrackedClanSnapshot(clan) {
  const source = isRecord14(clan) ? clan : {};
  return {
    clanLevel: numberOrNull8(source.clanLevel),
    members: numberOrNull8(source.members),
    clanPoints: numberOrNull8(source.clanPoints),
    builderBasePoints: numberOrNull8(source.clanBuilderBasePoints ?? source.clanVersusPoints),
    capitalPoints: numberOrNull8(source.clanCapitalPoints ?? source.capitalPoints),
    warWins: numberOrNull8(source.warWins),
    warTies: numberOrNull8(source.warTies),
    warLosses: numberOrNull8(source.warLosses),
    warWinStreak: numberOrNull8(source.warWinStreak),
    capitalHallLevel: numberOrNull8(source.clanCapital?.capitalHallLevel),
    requiredTrophies: numberOrNull8(source.requiredTrophies),
    requiredBuilderBaseTrophies: numberOrNull8(source.requiredBuilderBaseTrophies),
    requiredTownhallLevel: numberOrNull8(source.requiredTownhallLevel),
    warLeague: localizedName4(source.warLeague?.name),
    capitalLeague: localizedName4(source.capitalLeague?.name),
    warFrequency: textOrNull2(source.warFrequency),
    clanType: textOrNull2(source.type),
    isWarLogPublic: booleanOrNull2(source.isWarLogPublic),
    isFamilyFriendly: booleanOrNull2(source.isFamilyFriendly),
    description: textOrNull2(source.description),
    locationName: localizedName4(source.location?.name),
    chatLanguage: localizedName4(source.chatLanguage?.name),
    clanLabels: Array.isArray(source.labels) ? source.labels.map((label) => localizedName4(label?.name)).filter(Boolean).sort().join(", ") || null : null,
    capitalDistricts: Array.isArray(source.clanCapital?.districts) ? source.clanCapital.districts.slice(0, 20).map((district) => ({ id: numberOrNull8(district?.id), name: textOrNull2(district?.name), level: numberOrNull8(district?.districtHallLevel) })).filter((district) => district.id !== null || district.name).sort((a, b) => String(a.id ?? a.name).localeCompare(String(b.id ?? b.name))) : null,
    memberList: normalizeTrackedClanMemberList(source.memberList, source.members)
  };
}
__name(buildTrackedClanSnapshot, "buildTrackedClanSnapshot");
function normalizeTrackedWarSide(side) {
  if (!isRecord14(side)) return null;
  return {
    tag: textOrNull2(side.tag),
    name: textOrNull2(side.name),
    stars: numberOrNull8(side.stars),
    destructionPercentage: numberOrNull8(side.destructionPercentage),
    attacks: numberOrNull8(side.attacks),
    memberCount: numberOrNull8(side.memberCount),
    members: (Array.isArray(side.members) ? side.members : []).slice(0, 50).map((member) => ({
      tag: textOrNull2(member?.tag),
      name: textOrNull2(member?.name),
      mapPosition: numberOrNull8(member?.mapPosition),
      townhallLevel: numberOrNull8(member?.townhallLevel),
      attacks: (Array.isArray(member?.attacks) ? member.attacks : []).slice(0, 10).map((attack) => ({
        order: numberOrNull8(attack?.order),
        attackerTag: textOrNull2(attack?.attackerTag),
        defenderTag: textOrNull2(attack?.defenderTag),
        stars: numberOrNull8(attack?.stars),
        destructionPercentage: numberOrNull8(attack?.destructionPercentage),
        duration: numberOrNull8(attack?.duration)
      }))
    }))
  };
}
__name(normalizeTrackedWarSide, "normalizeTrackedWarSide");
function buildTrackedClanWarSnapshot(war, clanTag) {
  const report = buildCurrentWarReport(war, clanTag);
  const visibleStates = /* @__PURE__ */ new Set(["notInWar", "preparation", "inMatchmaking", "enterWar", "matched"]);
  if (!report?.available && !visibleStates.has(report?.state)) return null;
  return {
    state: textOrNull2(report.state),
    warTag: textOrNull2(report.warTag),
    teamSize: numberOrNull8(report.teamSize),
    attacksPerMember: numberOrNull8(report.attacksPerMember),
    preparationStartTime: textOrNull2(report.preparationStartTime),
    startTime: textOrNull2(report.startTime),
    endTime: textOrNull2(report.endTime),
    battleModifier: textOrNull2(report.battleModifier),
    result: textOrNull2(report.result),
    clan: normalizeTrackedWarSide(report.clan),
    opponent: normalizeTrackedWarSide(report.opponent)
  };
}
__name(buildTrackedClanWarSnapshot, "buildTrackedClanWarSnapshot");
function buildTrackedClanWarLogSnapshot(response) {
  const items = Array.isArray(response?.items) ? response.items : [];
  return items.slice(0, 10).map((war) => ({ endTime: textOrNull2(war?.endTime), result: textOrNull2(war?.result), teamSize: numberOrNull8(war?.teamSize), attacksPerMember: numberOrNull8(war?.attacksPerMember), clan: normalizeTrackedWarSide(war?.clan), opponent: normalizeTrackedWarSide(war?.opponent) })).filter((war) => war.clan || war.opponent);
}
__name(buildTrackedClanWarLogSnapshot, "buildTrackedClanWarLogSnapshot");
function buildTrackedClanCapitalRaidSnapshot(response) {
  const season = Array.isArray(response?.items) ? response.items[0] : null;
  if (!isRecord14(season)) return null;
  const members = (Array.isArray(season.members) ? season.members : []).slice(0, 50).map((member) => ({ tag: textOrNull2(member?.tag), name: textOrNull2(member?.name), attacks: numberOrNull8(member?.attacks), attackLimit: numberOrNull8(member?.attackLimit), bonusAttackLimit: numberOrNull8(member?.bonusAttackLimit), capitalResourcesLooted: numberOrNull8(member?.capitalResourcesLooted) })).filter((member) => member.tag).sort((a, b) => a.tag.localeCompare(b.tag));
  const normalizeRaidLogs = (entries, sideKey) => (Array.isArray(entries) ? entries : []).slice(0, 50).map((entry) => ({ clanTag: textOrNull2(entry?.[sideKey]?.tag), clanName: textOrNull2(entry?.[sideKey]?.name), attackCount: numberOrNull8(entry?.attackCount), districtCount: numberOrNull8(entry?.districtCount), districtsDestroyed: numberOrNull8(entry?.districtsDestroyed), districts: (Array.isArray(entry?.districts) ? entry.districts : []).slice(0, 30).map((district) => ({ id: numberOrNull8(district?.id), name: textOrNull2(district?.name), stars: numberOrNull8(district?.stars), destructionPercent: numberOrNull8(district?.destructionPercent), attackCount: numberOrNull8(district?.attackCount), totalLooted: numberOrNull8(district?.totalLooted), districtHallLevel: numberOrNull8(district?.districtHallLevel), attacks: (Array.isArray(district?.attacks) ? district.attacks : []).slice(0, 30).map((attack) => ({ attackerTag: textOrNull2(attack?.attacker?.tag), attackerName: textOrNull2(attack?.attacker?.name), stars: numberOrNull8(attack?.stars), destructionPercent: numberOrNull8(attack?.destructionPercent) })) })) })).sort((a, b) => String(a.clanTag || a.clanName).localeCompare(String(b.clanTag || b.clanName)));
  return { state: textOrNull2(season.state), startTime: textOrNull2(season.startTime), endTime: textOrNull2(season.endTime), capitalTotalLoot: numberOrNull8(season.capitalTotalLoot), raidsCompleted: numberOrNull8(season.raidsCompleted), totalAttacks: numberOrNull8(season.totalAttacks), enemyDistrictsDestroyed: numberOrNull8(season.enemyDistrictsDestroyed), offensiveReward: numberOrNull8(season.offensiveReward), defensiveReward: numberOrNull8(season.defensiveReward), members, attackLog: normalizeRaidLogs(season.attackLog, "defender"), defenseLog: normalizeRaidLogs(season.defenseLog, "attacker") };
}
__name(buildTrackedClanCapitalRaidSnapshot, "buildTrackedClanCapitalRaidSnapshot");
function buildTrackedClanCwlGroupSnapshot(response, warEntries = [], clanTag = "") {
  if (!isRecord14(response)) return null;
  const clans = (Array.isArray(response.clans) ? response.clans : []).slice(0, 8).map((clan) => ({ tag: textOrNull2(clan?.tag), name: textOrNull2(clan?.name), clanLevel: numberOrNull8(clan?.clanLevel), members: (Array.isArray(clan?.members) ? clan.members : []).slice(0, 50).map((member) => ({ tag: textOrNull2(member?.tag), name: textOrNull2(member?.name), townHallLevel: numberOrNull8(member?.townHallLevel) })).filter((member) => member.tag).sort((a, b) => a.tag.localeCompare(b.tag)) })).filter((clan) => clan.tag);
  const rounds = (Array.isArray(response.rounds) ? response.rounds : []).slice(0, 8).map((round) => ({ warTags: (Array.isArray(round?.warTags) ? round.warTags : []).slice(0, 8).map((tag) => textOrNull2(tag)).filter(Boolean) }));
  const wars = (Array.isArray(warEntries) ? warEntries : []).slice(0, 8).map((entry) => { const snapshot = buildTrackedClanWarSnapshot(entry?.war, clanTag); if (!snapshot) return null; snapshot.warTag = textOrNull2(entry?.warTag) || snapshot.warTag; return snapshot; }).filter(Boolean);
  return { state: textOrNull2(response.state), season: textOrNull2(response.season), clans, rounds, wars };
}
__name(buildTrackedClanCwlGroupSnapshot, "buildTrackedClanCwlGroupSnapshot");
function appendCapitalRaidLogChanges(changes, beforeLog, afterLog, kind) {
  if (!Array.isArray(beforeLog) || !Array.isArray(afterLog)) return;
  const oldEntries = new Map(beforeLog.map((entry) => [String(entry.clanTag || entry.clanName || ""), entry]));
  for (const entry of afterLog) {
    if (changes.length >= 80) return;
    const enemyKey = String(entry.clanTag || entry.clanName || "unknown");
    const oldEntry = oldEntries.get(enemyKey);
    const headingVi = kind === "attack" ? "Tấn công Thủ đô" : "Phòng thủ Thủ đô";
    const headingEn = kind === "attack" ? "Capital attack" : "Capital defense";
    if (!oldEntry) { changes.push({ key: "clan.capitalRaid." + kind + "." + enemyKey, type: "text", labelVi: headingVi + " • " + (entry.clanName || enemyKey), labelEn: headingEn + " • " + (entry.clanName || enemyKey), before: "Chưa có", after: String(entry.attackCount ?? 0) + " lượt đánh • " + String(entry.districtsDestroyed ?? 0) + " khu vực bị phá" }); continue; }
    for (const [field, labelVi, labelEn] of [["attackCount", "Lượt đánh", "Attacks"], ["districtsDestroyed", "Khu vực bị phá", "Districts destroyed"]]) { const beforeValue = numberOrNull8(oldEntry[field]); const afterValue = numberOrNull8(entry[field]); if (beforeValue !== null && afterValue !== null && beforeValue !== afterValue && changes.length < 80) changes.push({ key: "clan.capitalRaid." + kind + "." + enemyKey + "." + field, type: "number", labelVi: labelVi + " • " + (entry.clanName || enemyKey), labelEn: labelEn + " • " + (entry.clanName || enemyKey), before: beforeValue, after: afterValue }); }
    const oldDistricts = new Map((oldEntry.districts || []).map((district) => [String(district.id ?? district.name), district]));
    for (const district of entry.districts || []) { const districtKey = String(district.id ?? district.name); const oldDistrict = oldDistricts.get(districtKey); if (!oldDistrict) { if (changes.length < 80) changes.push({ key: "clan.capitalRaid." + kind + "." + enemyKey + ".district." + districtKey, type: "text", labelVi: headingVi + " • " + (district.name || districtKey), labelEn: headingEn + " • " + (district.name || districtKey), before: "Chưa có", after: String(district.stars ?? 0) + " sao • " + String(district.destructionPercent ?? 0) + "% • " + String(district.totalLooted ?? 0) + " vàng" }); continue; }
      for (const [field, labelVi, labelEn] of [["stars", "Sao", "Stars"], ["destructionPercent", "Phá hủy", "Destruction"], ["attackCount", "Lượt đánh", "Attacks"], ["totalLooted", "Vàng cướp được", "Capital Gold looted"], ["districtHallLevel", "Cấp khu vực", "District Hall level"]]) { const beforeValue = numberOrNull8(oldDistrict[field]); const afterValue = numberOrNull8(district[field]); if (beforeValue !== null && afterValue !== null && beforeValue !== afterValue && changes.length < 80) changes.push({ key: "clan.capitalRaid." + kind + "." + enemyKey + ".district." + districtKey + "." + field, type: "number", labelVi: labelVi + " • " + (district.name || districtKey), labelEn: labelEn + " • " + (district.name || districtKey), before: beforeValue, after: afterValue }); }
      const oldAttacks = new Set((oldDistrict.attacks || []).map((attack) => String(attack.attackerTag || attack.attackerName || "") + "|" + String(attack.stars) + "|" + String(attack.destructionPercent)));
      for (const attack of district.attacks || []) { const attackKey = String(attack.attackerTag || attack.attackerName || "") + "|" + String(attack.stars) + "|" + String(attack.destructionPercent); if (oldAttacks.has(attackKey) || changes.length >= 80) continue; changes.push({ key: "clan.capitalRaid." + kind + "." + enemyKey + ".district." + districtKey + ".attack." + attackKey, type: "text", labelVi: "Đòn đánh mới • " + (district.name || districtKey), labelEn: "New raid attack • " + (district.name || districtKey), before: "Chưa có", after: (attack.attackerName || attack.attackerTag || "Người chơi") + " • " + String(attack.stars ?? 0) + " sao • " + String(attack.destructionPercent ?? 0) + "%" }); }
    }
  }
}
__name(appendCapitalRaidLogChanges, "appendCapitalRaidLogChanges");
function attackText(attack) {
  if (!attack) return "0 \u2605";
  const values = [];
  values.push(String(attack.stars ?? 0) + " \u2605");
  if (attack.destructionPercentage !== null) values.push(String(attack.destructionPercentage) + "%");
  if (attack.duration !== null) values.push(String(attack.duration) + "s");
  if (attack.defenderTag) values.push("\u2192 " + attack.defenderTag);
  return values.join(" \u2022 ") || "C\xF3 d\u1EEF li\u1EC7u";
}
__name(attackText, "attackText");
function addWarScalarChange(changes, key, labelVi, labelEn, before, after, type = "text") {
  if (before === null || before === void 0 || after === null || after === void 0 || before === after) return;
  changes.push({ key, type, labelVi, labelEn, before, after });
}
__name(addWarScalarChange, "addWarScalarChange");
function appendWarChanges(changes, before, after) {
  if (!isRecord14(before) || !isRecord14(after)) return;
  addWarScalarChange(changes, "war.state", "Tr\u1EA1ng th\xE1i chi\u1EBFn tranh", "War state", before.state, after.state);
  addWarScalarChange(changes, "war.tag", "M\xE3 tr\u1EADn War", "War tag", before.warTag, after.warTag);
  addWarScalarChange(changes, "war.result", "K\u1EBFt qu\u1EA3 chi\u1EBFn tranh", "War result", before.result, after.result);
  addWarScalarChange(
    changes,
    "war.preparationStartTime",
    "Th\u1EDDi gian chu\u1EA9n b\u1ECB",
    "Preparation start",
    before.preparationStartTime,
    after.preparationStartTime
  );
  addWarScalarChange(
    changes,
    "war.startTime",
    "Th\u1EDDi gian b\u1EAFt \u0111\u1EA7u",
    "War start time",
    before.startTime,
    after.startTime
  );
  addWarScalarChange(
    changes,
    "war.endTime",
    "Th\u1EDDi gian k\u1EBFt th\xFAc",
    "War end time",
    before.endTime,
    after.endTime
  );
  addWarScalarChange(
    changes,
    "war.opponent",
    "H\u1ED9i \u0111\u1ED1i th\u1EE7",
    "War opponent",
    before.opponent?.name || before.opponent?.tag,
    after.opponent?.name || after.opponent?.tag
  );
  addWarScalarChange(
    changes,
    "war.teamSize",
    "S\u1ED1 th\xE0nh vi\xEAn m\u1ED7i b\xEAn",
    "War team size",
    before.teamSize,
    after.teamSize,
    "number"
  );
  addWarScalarChange(
    changes,
    "war.attacksPerMember",
    "S\u1ED1 \u0111\xF2n m\u1ED7i ng\u01B0\u1EDDi",
    "Attacks per member",
    before.attacksPerMember,
    after.attacksPerMember,
    "number"
  );
  addWarScalarChange(
    changes,
    "war.battleModifier",
    "Ch\u1EBF \u0111\u1ED9 chi\u1EBFn tranh",
    "Battle modifier",
    before.battleModifier,
    after.battleModifier
  );
  addWarScalarChange(
    changes,
    "war.clanStars",
    "Sao H\u1ED9i trong War",
    "Clan War stars",
    before.clan?.stars ?? 0,
    after.clan?.stars,
    "number"
  );
  addWarScalarChange(
    changes,
    "war.clanDestruction",
    "Ph\xE1 h\u1EE7y c\u1EE7a H\u1ED9i",
    "Clan destruction",
    before.clan?.destructionPercentage,
    after.clan?.destructionPercentage,
    "number"
  );
  addWarScalarChange(
    changes,
    "war.clanAttacks",
    "S\u1ED1 \u0111\xF2n \u0111\xE3 \u0111\xE1nh",
    "Clan attacks used",
    before.clan?.attacks,
    after.clan?.attacks,
    "number"
  );
  addWarScalarChange(
    changes,
    "war.opponentStars",
    "Sao \u0111\u1ED1i th\u1EE7 trong War",
    "Opponent War stars",
    before.opponent?.stars ?? 0,
    after.opponent?.stars,
    "number"
  );
  addWarScalarChange(
    changes,
    "war.opponentDestruction",
    "Ph\xE1 h\u1EE7y c\u1EE7a \u0111\u1ED1i th\u1EE7",
    "Opponent destruction",
    before.opponent?.destructionPercentage,
    after.opponent?.destructionPercentage,
    "number"
  );
  addWarScalarChange(
    changes,
    "war.opponentAttacks",
    "S\u1ED1 \u0111\xF2n \u0111\u1ED1i th\u1EE7 \u0111\xE3 \u0111\xE1nh",
    "Opponent attacks used",
    before.opponent?.attacks,
    after.opponent?.attacks,
    "number"
  );
  for (const side of [
    { key: "clan", before: before.clan, after: after.clan, vi: "H\u1ED9i m\xECnh", en: "Our clan" },
    { key: "opponent", before: before.opponent, after: after.opponent, vi: "\u0110\u1ED1i th\u1EE7", en: "Opponent" }
  ]) {
    const previousMembers = new Map((side.before?.members || []).filter((member) => member?.tag).map((member) => [member.tag, member]));
    const currentMembers = new Map((side.after?.members || []).filter((member) => member?.tag).map((member) => [member.tag, member]));
    const identityKey = ["warTag", "preparationStartTime", "startTime", "endTime"].find((key) => before[key] !== null && before[key] !== void 0 && after[key] !== null && after[key] !== void 0);
    const sameWar = identityKey ? before[identityKey] === after[identityKey] : before.state === after.state || before.state === "preparation" && after.state === "inWar" || before.state === "inWar" && after.state === "warEnded";
    const newWar = !sameWar;
    if (!newWar) {
      for (const [tag, member] of previousMembers) {
        if (currentMembers.has(tag)) continue;
        changes.push({
          key: "war.member." + side.key + "." + tag + ".removed",
          type: "text",
          labelVi: "R\u1EDDi danh s\xE1ch War \u2022 " + side.vi + " \u2022 " + (member.name || tag),
          labelEn: "Left War roster \u2022 " + side.en + " \u2022 " + (member.name || tag),
          before: member.name || tag,
          after: "Kh\xF4ng c\xF2n trong danh s\xE1ch"
        });
      }
    }
    for (const member of side.after?.members || []) {
      if (!member?.tag) continue;
      const previousMember = newWar ? null : previousMembers.get(member.tag);
      if (previousMember) {
        addWarScalarChange(
          changes,
          "war.member." + side.key + "." + member.tag + ".position",
          (side.key === "clan" ? "V\u1ECB tr\xED b\u1EA3n \u0111\u1ED3 " : "V\u1ECB tr\xED b\u1EA3n \u0111\u1ED3 \u0111\u1ED1i th\u1EE7 ") + (member.name || member.tag),
          (side.key === "clan" ? "Map position " : "Opponent map position ") + (member.name || member.tag),
          previousMember.mapPosition,
          member.mapPosition,
          "number"
        );
        addWarScalarChange(
          changes,
          "war.member." + side.key + "." + member.tag + ".townhall",
          (side.key === "clan" ? "C\u1EA5p Nh\xE0 ch\xEDnh " : "C\u1EA5p Nh\xE0 ch\xEDnh \u0111\u1ED1i th\u1EE7 ") + (member.name || member.tag),
          (side.key === "clan" ? "Town Hall level " : "Opponent Town Hall level ") + (member.name || member.tag),
          previousMember.townhallLevel,
          member.townhallLevel,
          "number"
        );
      } else if (!newWar && Array.isArray(side.before?.members) && side.before.members.length > 0) {
        changes.push({
          key: "war.member." + side.key + "." + member.tag + ".added",
          type: "text",
          labelVi: (side.key === "clan" ? "Th\xE0nh vi\xEAn m\u1EDBi trong War: " : "\u0110\u1ED1i th\u1EE7 m\u1EDBi trong War: ") + (member.name || member.tag),
          labelEn: (side.key === "clan" ? "New War member: " : "New opponent: ") + (member.name || member.tag),
          before: "Ch\u01B0a c\xF3",
          after: member.mapPosition === null ? "\u0110\xE3 xu\u1EA5t hi\u1EC7n" : "V\u1ECB tr\xED #" + member.mapPosition
        });
      }
      const previousAttacks = new Map((previousMember?.attacks || []).filter((attack) => attack?.order !== null).map((attack) => [String(attack.order), attack]));
      for (const attack of member.attacks || []) {
        if (attack?.order === null) continue;
        const previousAttack = previousAttacks.get(String(attack.order));
        const nextText = attackText(attack);
        const previousText = attackText(previousAttack);
        if (previousText === nextText) continue;
        const labelVi = "\u0110\xF2n War \u2022 " + side.vi + " \u2022 " + (member.name || member.tag) + " \u2022 #" + attack.order;
        const labelEn = "War attack \u2022 " + side.en + " \u2022 " + (member.name || member.tag) + " \u2022 #" + attack.order;
        changes.push({
          key: "war.attack." + side.key + "." + member.tag + "." + attack.order,
          type: "text",
          labelVi,
          labelEn,
          before: previousText,
          after: nextText
        });
      }
    }
  }
}
__name(appendWarChanges, "appendWarChanges");
function normalizeWarSnapshotForStorage(value) {
  if (!isRecord14(value)) return null;
  return {
    state: textOrNull2(value.state),
    warTag: textOrNull2(value.warTag),
    teamSize: numberOrNull8(value.teamSize),
    attacksPerMember: numberOrNull8(value.attacksPerMember),
    preparationStartTime: textOrNull2(value.preparationStartTime),
    startTime: textOrNull2(value.startTime),
    endTime: textOrNull2(value.endTime),
    battleModifier: textOrNull2(value.battleModifier),
    result: textOrNull2(value.result),
    clan: normalizeTrackedWarSide(value.clan),
    opponent: normalizeTrackedWarSide(value.opponent)
  };
}
__name(normalizeWarSnapshotForStorage, "normalizeWarSnapshotForStorage");
function mergeTrackedClanSnapshot(previous, current) {
  const before = isRecord14(previous) ? previous : {};
  const next = isRecord14(current) ? current : {};
  const merged = {};
  for (const field2 of FIELD_SPECS) {
    const oldValue = field2.type === "number" ? numberOrNull8(before[field2.key]) : field2.type === "boolean" ? booleanOrNull2(before[field2.key]) : textOrNull2(before[field2.key]);
    const newValue = field2.type === "number" ? numberOrNull8(next[field2.key]) : field2.type === "boolean" ? booleanOrNull2(next[field2.key]) : textOrNull2(next[field2.key]);
    merged[field2.key] = newValue === null ? oldValue : newValue;
  }
  const incomingMembers = normalizeTrackedClanMemberList(next.memberList, next.members);
  const previousMembers = normalizeTrackedClanMemberList(before.memberList, before.members);
  merged.memberList = mergeTrackedClanMemberLists(previousMembers, incomingMembers);
  merged.capitalDistricts = Array.isArray(next.capitalDistricts) ? next.capitalDistricts : Array.isArray(before.capitalDistricts) ? before.capitalDistricts : null;
  if (isRecord14(next.cwlGroup)) {
    const sameCwlSeason = isRecord14(before.cwlGroup) && before.cwlGroup.season === next.cwlGroup.season;
    const cwlWarsByTag = new Map((sameCwlSeason && Array.isArray(before.cwlGroup.wars) ? before.cwlGroup.wars : []).filter((war) => war?.warTag).map((war) => [war.warTag, war]));
    for (const war of Array.isArray(next.cwlGroup.wars) ? next.cwlGroup.wars : []) if (war?.warTag) cwlWarsByTag.set(war.warTag, war);
    merged.cwlGroup = { ...next.cwlGroup, wars: [...cwlWarsByTag.values()].slice(-16) };
  } else merged.cwlGroup = isRecord14(before.cwlGroup) ? before.cwlGroup : null;
  merged.warLog = Array.isArray(next.warLog) ? next.warLog : Array.isArray(before.warLog) ? before.warLog : null;
  merged.capitalRaidSeason = isRecord14(next.capitalRaidSeason) ? next.capitalRaidSeason : isRecord14(before.capitalRaidSeason) ? before.capitalRaidSeason : null;
  const incomingWar = normalizeWarSnapshotForStorage(next.currentWar);
  const previousWar = normalizeWarSnapshotForStorage(before.currentWar);
  if (incomingWar || previousWar) merged.currentWar = incomingWar || previousWar;
  return merged;
}
__name(mergeTrackedClanSnapshot, "mergeTrackedClanSnapshot");
function diffTrackedClanSnapshots(previous, current) {
  const before = mergeTrackedClanSnapshot({}, previous);
  const after = mergeTrackedClanSnapshot({}, current);
  const changes = [];
  for (const field2 of FIELD_SPECS) {
    const oldValue = before[field2.key];
    const newValue = after[field2.key];
    if (oldValue === null || newValue === null || oldValue === newValue) continue;
    changes.push({
      key: field2.key,
      type: field2.type,
      labelVi: field2.vi,
      labelEn: field2.en,
      before: oldValue,
      after: newValue
    });
  }
  if (Array.isArray(before.memberList) && Array.isArray(after.memberList)) {
    const previousMembers = new Map(before.memberList.map((member) => [member.tag, member]));
    const currentMembers = new Map(after.memberList.map((member) => [member.tag, member]));
    for (const [tag, member] of previousMembers) {
      if (currentMembers.has(tag)) continue;
      if (changes.length < 80) changes.push({
        key: "clan.member." + tag + ".left",
        type: "text",
        labelVi: "Th\xE0nh vi\xEAn r\u1EDDi H\u1ED9i",
        labelEn: "Clan member left",
        before: member.name || tag,
        after: "Kh\xF4ng c\xF2n trong danh s\xE1ch"
      });
    }
    for (const [tag, member] of currentMembers) {
      const previousMember = previousMembers.get(tag);
      if (!previousMember) {
        if (changes.length < 80) changes.push({
          key: "clan.member." + tag + ".joined",
          type: "text",
          labelVi: "Th\xE0nh vi\xEAn gia nh\u1EADp H\u1ED9i",
          labelEn: "New clan member",
          before: "Ch\u01B0a c\xF3",
          after: member.name || tag
        });
        continue;
      }
      const memberFields = [
        ["name", "text", "T\xEAn th\xE0nh vi\xEAn", "Member name"],
        ["role", "text", "Vai tr\xF2", "Role"],
        ["townHallLevel", "number", "C\u1EA5p Nh\xE0 ch\xEDnh", "Town Hall level"],
        ["expLevel", "number", "C\u1EA5p kinh nghi\u1EC7m", "Experience level"],
        ["trophies", "number", "C\xFAp L\xE0ng ch\xEDnh", "Home Village trophies"],
        ["builderBaseTrophies", "number", "C\xFAp C\u0103n c\u1EE9 th\u1EE3 x\xE2y", "Builder Base trophies"],
        ["donations", "number", "Qu\xE2n \u0111\xE3 cho", "Troops donated"],
        ["donationsReceived", "number", "Qu\xE2n \u0111\xE3 nh\u1EADn", "Troops received"],
        ["clanRank", "number", "Th\u1EE9 h\u1EA1ng trong h\u1ED9i", "Clan rank"],
        ["previousClanRank", "number", "Th\u1EE9 h\u1EA1ng h\u1ED9i tr\u01B0\u1EDBc \u0111\xF3", "Previous clan rank"],
        ["leagueName", "text", "Gi\u1EA3i L\xE0ng ch\xEDnh", "Home Village league"],
        ["builderBaseLeagueName", "text", "Gi\u1EA3i Th\u1EE3 x\xE2y", "Builder Base league"]
      ];
      for (const [field2, type, labelVi, labelEn] of memberFields) {
        const oldValue = previousMember[field2] ?? null;
        const newValue = member[field2] ?? null;
        if (oldValue === null || newValue === null || oldValue === newValue) continue;
        if (changes.length >= 80) break;
        changes.push({
          key: "clan.member." + tag + "." + field2,
          type,
          labelVi: labelVi + " \u2022 " + (member.name || tag),
          labelEn: labelEn + " \u2022 " + (member.name || tag),
          before: oldValue,
          after: newValue
        });
      }
      if (changes.length >= 80) break;
    }
  }
  if (Array.isArray(previous.capitalDistricts) && Array.isArray(after.capitalDistricts)) {
    const oldDistricts = new Map(previous.capitalDistricts.map((district) => [String(district.id ?? district.name), district]));
    for (const district of after.capitalDistricts) {
      const oldDistrict = oldDistricts.get(String(district.id ?? district.name));
      if (!oldDistrict) continue;
      if (oldDistrict.level !== null && district.level !== null && oldDistrict.level !== district.level && changes.length < 80) changes.push({ key: "clan.capitalDistrict." + String(district.id ?? district.name) + ".level", type: "number", labelVi: "Cấp khu vực Thủ đô • " + (district.name || district.id), labelEn: "Capital district level • " + (district.name || district.id), before: oldDistrict.level, after: district.level });
    }
  }
  const oldCwl = previous.cwlGroup;
  const newCwl = after.cwlGroup;
  if (isRecord14(oldCwl) && isRecord14(newCwl)) {
    if (oldCwl.season !== newCwl.season && newCwl.season && changes.length < 80) changes.push({ key: "clan.cwl.season", type: "text", labelVi: "Mùa Chiến tranh Liên minh", labelEn: "Clan War League season", before: oldCwl.season || "—", after: newCwl.season });
    if (oldCwl.state !== newCwl.state && newCwl.state && changes.length < 80) changes.push({ key: "clan.cwl.state", type: "text", labelVi: "Trạng thái Liên minh", labelEn: "CWL state", before: oldCwl.state || "—", after: newCwl.state });
    for (let roundIndex = 0; roundIndex < (newCwl.rounds || []).length; roundIndex++) {
      const oldTags = new Set(oldCwl.rounds?.[roundIndex]?.warTags || []);
      for (const warTag of newCwl.rounds[roundIndex]?.warTags || []) {
        if (!warTag || warTag === "#0" || oldTags.has(warTag) || changes.length >= 80) continue;
        changes.push({ key: "clan.cwl.round." + (roundIndex + 1) + "." + warTag, type: "text", labelVi: "Mã trận Liên minh • Vòng " + (roundIndex + 1), labelEn: "CWL war tag • Round " + (roundIndex + 1), before: "Chưa có", after: warTag });
      }
    }
    const oldCwlWars = new Map((oldCwl.wars || []).filter((war) => war?.warTag).map((war) => [war.warTag, war]));
    for (const war of newCwl.wars || []) {
      if (!war?.warTag) continue;
      const beforeWar = oldCwlWars.get(war.warTag);
      if (!beforeWar) continue;
      const changeStart = changes.length;
      appendWarChanges(changes, beforeWar, war);
      for (let changeIndex = changeStart; changeIndex < changes.length; changeIndex++) {
        changes[changeIndex].key = "clan.cwl." + war.warTag + "." + changes[changeIndex].key;
        changes[changeIndex].labelVi = "CWL • " + changes[changeIndex].labelVi;
        changes[changeIndex].labelEn = "CWL • " + changes[changeIndex].labelEn;
      }
      if (changes.length > 80) changes.length = 80;
      if (changes.length >= 80) break;
    }
  }
  if (Array.isArray(previous.warLog) && Array.isArray(after.warLog)) {
    const oldWars = new Map(previous.warLog.map((war) => [String(war.endTime || "") + "|" + String(war.opponent?.tag || ""), war]));
    for (const war of after.warLog) {
      const key = String(war.endTime || "") + "|" + String(war.opponent?.tag || "");
      if (oldWars.has(key) || changes.length >= 80) continue;
      const score = (war.clan?.stars ?? "—") + "–" + (war.opponent?.stars ?? "—") + " sao";
      changes.push({ key: "clan.warlog.new." + key, type: "text", labelVi: "Trận mới trong nhật ký chiến tranh", labelEn: "New war log entry", before: "Chưa có", after: (war.result || "Kết quả chưa rõ") + " • " + (war.opponent?.name || war.opponent?.tag || "Đối thủ") + " • " + score });
    }
  }
  const oldRaid = previous.capitalRaidSeason;
  const newRaid = after.capitalRaidSeason;
  if (isRecord14(oldRaid) && isRecord14(newRaid)) {
    if (oldRaid.startTime && newRaid.startTime && oldRaid.startTime !== newRaid.startTime) {
      if (changes.length < 80) changes.push({ key: "clan.capitalRaid.newSeason", type: "text", labelVi: "Mùa Đột kích Thủ đô", labelEn: "Capital Raid season", before: oldRaid.startTime, after: newRaid.startTime + " • " + (newRaid.state || "mới") });
    } else if (oldRaid.startTime && oldRaid.startTime === newRaid.startTime) {
      const raidFields = [["capitalTotalLoot", "Tổng vàng Thủ đô cướp được", "Total Capital Gold looted"], ["raidsCompleted", "Số cuộc đột kích hoàn thành", "Completed raids"], ["totalAttacks", "Tổng lượt tấn công", "Total attacks"], ["enemyDistrictsDestroyed", "Khu vực đối phương bị phá hủy", "Enemy districts destroyed"], ["offensiveReward", "Thưởng tấn công", "Offensive reward"], ["defensiveReward", "Thưởng phòng thủ", "Defensive reward"]];
      for (const [field, labelVi, labelEn] of raidFields) { const beforeValue = numberOrNull8(oldRaid[field]); const afterValue = numberOrNull8(newRaid[field]); if (beforeValue !== null && afterValue !== null && beforeValue !== afterValue && changes.length < 80) changes.push({ key: "clan.capitalRaid." + field, type: "number", labelVi, labelEn, before: beforeValue, after: afterValue }); }
      appendCapitalRaidLogChanges(changes, oldRaid.attackLog, newRaid.attackLog, "attack");
      appendCapitalRaidLogChanges(changes, oldRaid.defenseLog, newRaid.defenseLog, "defense");
      const oldRaidMembers = new Map((oldRaid.members || []).map((member) => [member.tag, member]));
      for (const member of newRaid.members || []) { const oldMember = oldRaidMembers.get(member.tag); if (!oldMember) continue; for (const [field, labelVi, labelEn] of [["attacks", "Lượt tấn công Đột kích", "Raid attacks"], ["capitalResourcesLooted", "Vàng Thủ đô cướp được", "Capital Gold looted"], ["bonusAttackLimit", "Lượt đánh thưởng", "Bonus attacks"]]) { const beforeValue = numberOrNull8(oldMember[field]); const afterValue = numberOrNull8(member[field]); if (beforeValue !== null && afterValue !== null && beforeValue !== afterValue && changes.length < 80) changes.push({ key: "clan.capitalRaid.member." + member.tag + "." + field, type: "number", labelVi: labelVi + " • " + (member.name || member.tag), labelEn: labelEn + " • " + (member.name || member.tag), before: beforeValue, after: afterValue }); } }
    }
  }
  appendWarChanges(changes, before.currentWar, after.currentWar);
  return changes;
}
__name(diffTrackedClanSnapshots, "diffTrackedClanSnapshots");
var ENUM_LABELS = Object.freeze({
  LEADER: ["Ch\u1EE7 h\u1ED9i", "Leader"],
  CO_LEADER: ["\u0110\u1ED3ng ch\u1EE7", "Co-leader"],
  ELDER: ["Tr\u01B0\u1EDFng l\xE3o", "Elder"],
  MEMBER: ["Th\xE0nh vi\xEAn", "Member"],
  OPEN: ["M\u1EDF", "Open"],
  INVITE_ONLY: ["Ch\u1EC9 nh\u1EADn l\u1EDDi m\u1EDDi", "Invite only"],
  CLOSED: ["\u0110\xF3ng", "Closed"],
  ALWAYS: ["Lu\xF4n lu\xF4n", "Always"],
  MORE_THAN_ONCE_PER_WEEK: ["Nhi\u1EC1u h\u01A1n m\u1ED9t l\u1EA7n m\u1ED7i tu\u1EA7n", "More than once a week"],
  ONCE_PER_WEEK: ["M\u1ED9t l\u1EA7n m\u1ED7i tu\u1EA7n", "Once a week"],
  LESS_THAN_ONCE_PER_WEEK: ["\xCDt h\u01A1n m\u1ED9t l\u1EA7n m\u1ED7i tu\u1EA7n", "Less than once a week"],
  NEVER: ["Kh\xF4ng bao gi\u1EDD", "Never"],
  UNKNOWN: ["Kh\xF4ng r\xF5", "Unknown"],
  PREPARATION: ["\u0110ang chu\u1EA9n b\u1ECB", "Preparation"],
  IN_WAR: ["\u0110ang chi\u1EBFn tranh", "In war"],
  WAR_ENDED: ["\u0110\xE3 k\u1EBFt th\xFAc", "War ended"],
  NOT_IN_WAR: ["Kh\xF4ng tham chi\u1EBFn", "Not at war"],
  ACCESS_DENIED: ["Kh\xF4ng c\xF3 quy\u1EC1n truy c\u1EADp", "Access denied"],
  CLAN_NOT_FOUND: ["Kh\xF4ng t\xECm th\u1EA5y H\u1ED9i", "Clan not found"]
});
function displayValue3(value, type, language, key) {
  const safeKey = String(key || "");
  if (value === null || value === void 0) return "\u2014";
  if (type === "number") return Number(value).toLocaleString(language === "en" ? "en-US" : "vi-VN");
  if (type === "boolean") return language === "en" ? value ? "Yes" : "No" : value ? "C\xF3" : "Kh\xF4ng";
  const raw = String(value).trim();
  if (safeKey === "war.state") return localizeWarState(raw, language);
  if (safeKey === "war.result") return localizeWarResult(raw, language);
  if (safeKey === "war.battleModifier") return localizeBattleModifier(raw, language);
  if (language === "vi" && (safeKey === "warLeague" || safeKey === "capitalLeague" || safeKey.endsWith(".leagueName") || safeKey.endsWith(".builderBaseLeagueName"))) {
    if (/[À-ỹĐđ]/u.test(raw)) return raw;
    const candidate = /\bleague\b/i.test(raw) ? raw : raw + " League";
    const translated = localizePlayerLeagueName(candidate, "vi");
    return translated === "Gi\u1EA3i \u0111\u1EA5u kh\xE1c" ? "Kh\xF4ng r\xF5" : translated;
  }
  const normalized = raw.replace(/([a-z])([A-Z])/g, "$1_$2").replace(/[\s-]+/g, "_").toUpperCase();
  const pair = ENUM_LABELS[normalized];
  if (pair) return pair[language === "en" ? 1 : 0];
  if (language === "vi" && /^[A-Z][A-Z0-9_]*$/.test(raw)) return "Kh\xF4ng r\xF5";
  return raw || "\u2014";
}
__name(displayValue3, "displayValue");
function safeDiscordText2(value) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().replace(/@/g, "@\u200B").replace(/([\\\x60*_{}\[\]()#+\-.!|>~])/g, "\\$1").slice(0, 240);
}
__name(safeDiscordText2, "safeDiscordText");
function buildTrackedClanNotificationContent({ clanName, clanTag, changes, locale = "vi" } = {}) {
  const language = String(locale).toLowerCase().startsWith("en") ? "en" : "vi";
  const tag = String(clanTag || "").slice(0, 20);
  const name = safeDiscordText2(clanName || tag || (language === "en" ? "Unknown clan" : "H\u1ED9i ch\u01B0a r\xF5"));
  const title = language === "en" ? "\u{1F514} **Clan data changed: " + name + " (" + tag + ")**" : "\u{1F514} **D\u1EEF li\u1EC7u H\u1ED9i thay \u0111\u1ED5i: " + name + " (" + tag + ")**";
  const lines = [title];
  for (const change of Array.isArray(changes) ? changes : []) {
    const label = safeDiscordText2(language === "en" ? change.labelEn : change.labelVi);
    const beforeValue = displayValue3(change.before, change.type, language, change.key);
    const afterValue = displayValue3(change.after, change.type, language, change.key);
    const before = change.type === "text" ? safeDiscordText2(beforeValue) : beforeValue;
    const after = change.type === "text" ? safeDiscordText2(afterValue) : afterValue;
    const deltaText = change.type === "number" ? formatNumericDelta(change.before, change.after, language) : "";
    lines.push("\u2022 " + label + ": " + before + " \u2192 " + after + (deltaText ? " | Chênh lệch: " + deltaText : ""));
  }
  const content = lines.join("\n");
  if (content.length <= 1800) return content;
  return content.slice(0, 1790) + "\n\u2026";
}
__name(buildTrackedClanNotificationContent, "buildTrackedClanNotificationContent");

// src/search_history.js
var MAX_SEARCH_HISTORY_ITEMS = 25;
function normalizeSearchHistoryItem(item) {
  const kind = ["player", "clan"].includes(String(item?.kind || "")) ? String(item.kind) : "";
  const rawIdentifier = String(item?.identifier || item?.tag || "").trim().toUpperCase().replace(/^#+/, "");
  if (!kind || !rawIdentifier) return null;
  const identifier = "#" + rawIdentifier;
  if (!/^#[0289PYLQGRJCUV]{3,15}$/.test(identifier)) return null;
  const key = kind + ":" + identifier.toLowerCase();
  const firstSavedAt = Number(item?.firstSavedAt);
  const lastUsedAt = Number(item?.lastUsedAt);
  const uses = Number(item?.uses);
  return {
    key,
    kind,
    identifier,
    label: String(item?.label || identifier).slice(0, 80),
    firstSavedAt: Number.isFinite(firstSavedAt) && firstSavedAt > 0 ? firstSavedAt : 0,
    lastUsedAt: Number.isFinite(lastUsedAt) && lastUsedAt > 0 ? lastUsedAt : 0,
    uses: Number.isFinite(uses) && uses > 0 ? Math.floor(uses) : 1
  };
}
__name(normalizeSearchHistoryItem, "normalizeSearchHistoryItem");
async function readSearchHistory(storage, userId) {
  const id = String(userId || "");
  if (!/^\d{16,22}$/.test(id)) return [];
  const stored = await storage.get("user_history:" + id);
  return (Array.isArray(stored) ? stored : []).map(normalizeSearchHistoryItem).filter(Boolean).sort((a, b) => b.lastUsedAt - a.lastUsedAt).slice(0, MAX_SEARCH_HISTORY_ITEMS);
}
__name(readSearchHistory, "readSearchHistory");
async function writeSearchHistory(storage, input, withLock) {
  const userId = String(input?.userId || "");
  const item = normalizeSearchHistoryItem(input);
  if (!/^\d{16,22}$/.test(userId) || !item) return [];
  if (typeof withLock !== "function") throw new TypeError("Search history writes require a storage lock.");
  return withLock(async () => {
    const key = "user_history:" + userId;
    const stored = await storage.get(key);
    const history = (Array.isArray(stored) ? stored : []).map(normalizeSearchHistoryItem).filter(Boolean);
    const previous = history.find((entry) => entry.key === item.key);
    const now = Date.now();
    const next = {
      ...item,
      firstSavedAt: Number(previous?.firstSavedAt || now),
      lastUsedAt: now,
      uses: Math.min(1e9, Number(previous?.uses || 0) + 1)
    };
    const updated = [next, ...history.filter((entry) => entry.key !== item.key)].slice(0, MAX_SEARCH_HISTORY_ITEMS);
    await storage.put(key, updated);
    return updated;
  });
}
__name(writeSearchHistory, "writeSearchHistory");
async function removeSearchHistory(storage, userId, itemKey2, withLock) {
  const id = String(userId || "");
  const target = String(itemKey2 || "").trim().toLowerCase();
  if (!/^\d{16,22}$/.test(id) || !target) return false;
  if (typeof withLock !== "function") throw new TypeError("Search history writes require a storage lock.");
  return withLock(async () => {
    const key = "user_history:" + id;
    const stored = await storage.get(key);
    const history = (Array.isArray(stored) ? stored : []).map(normalizeSearchHistoryItem).filter(Boolean);
    const updated = history.filter((item) => item.key !== target);
    await storage.put(key, updated);
    return updated.length !== history.length;
  });
}
__name(removeSearchHistory, "removeSearchHistory");
async function clearSearchHistory(storage, userId, withLock) {
  const id = String(userId || "");
  if (!/^\d{16,22}$/.test(id)) return false;
  if (typeof withLock !== "function") throw new TypeError("Search history writes require a storage lock.");
  return withLock(async () => {
    await storage.delete("user_history:" + id);
    return true;
  });
}
__name(clearSearchHistory, "clearSearchHistory");
function formatSearchHistoryTimestamp(value, locale = "vi") {
  const timestamp = Number(value);
  if (!Number.isFinite(timestamp) || timestamp <= 0 || timestamp > 864e13) return "\u2014";
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return "\u2014";
  const language = String(locale || "").toLowerCase().startsWith("vi") ? "vi-VN" : "en-GB";
  return date.toLocaleString(language, {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
}
__name(formatSearchHistoryTimestamp, "formatSearchHistoryTimestamp");

// src/owner_management_helpers.js
var USER_ID_PATTERN2 = /^\d{16,22}$/;
var MENU_ACTIONS = /* @__PURE__ */ new Set([
  "search_history",
  "clan_search",
  "clan_info",
  "clan_members",
  "clan_war",
  "clan_warlog",
  "cwl_group",
  "cwl_war",
  "clan_capital",
  "clan_track",
  "clan_untrack",
  "clan_tracking_list",
  "rank_players",
  "rank_clans",
  "rank_builder_players",
  "rank_builder_clans",
  "rank_capital_clans",
  "league_list",
  "league_seasons",
  "gold_pass",
  "clan_labels",
  "player_labels"
]);
var GROUPS = /* @__PURE__ */ new Set(["lookup", "clans", "rankings", "leagues"]);
function getUserActivityActionKey(customId, selectedValue = "") {
  const id = String(customId || "").trim();
  const selected = String(selectedValue || "").trim();
  if (!id || id.length > 100) return null;
  if (id.startsWith("coc_owner_") || id === "coc_system_check") return null;
  if (id === "coc_action_menu" || id.startsWith("coc_menu:")) {
    if (selected === "owner_users" || !MENU_ACTIONS.has(selected)) return null;
    return "menu_" + selected;
  }
  if (id.startsWith("coc_group:")) {
    const group = id.slice("coc_group:".length);
    return GROUPS.has(group) ? "group_" + group : null;
  }
  if (id.startsWith("coc_group_search:")) return "lookup_search_open";
  if (id.startsWith("coc_history_")) return "search_history";
  const action = id.split(":", 1)[0];
  if (!/^coc_[a-z0-9_]{1,32}$/.test(action)) return null;
  return action;
}
__name(getUserActivityActionKey, "getUserActivityActionKey");
function buildUserActivitySummary(profiles, now = Date.now()) {
  const currentTime = Number(now);
  const referenceTime = Number.isFinite(currentTime) && currentTime >= 0 ? currentTime : Date.now();
  const unique = /* @__PURE__ */ new Map();
  for (const profile of Array.isArray(profiles) ? profiles : []) {
    const userId = String(profile?.userId || "");
    if (!USER_ID_PATTERN2.test(userId) || unique.has(userId)) continue;
    unique.set(userId, profile);
  }
  let totalUses = 0;
  let activeLast7Days = 0;
  let lastSeenAt = 0;
  for (const profile of unique.values()) {
    const uses = Number(profile?.totalUses);
    if (Number.isFinite(uses) && uses > 0) totalUses += Math.floor(uses);
    const seenAt = Number(profile?.lastSeenAt);
    if (!Number.isFinite(seenAt) || seenAt <= 0 || seenAt > referenceTime) continue;
    if (seenAt > lastSeenAt) lastSeenAt = seenAt;
    if (referenceTime - seenAt <= 7 * 24 * 60 * 60 * 1e3) activeLast7Days++;
  }
  return {
    totalUsers: unique.size,
    totalUses: Math.min(1e9 * Math.max(1, unique.size), totalUses),
    activeLast7Days,
    lastSeenAt
  };
}
__name(buildUserActivitySummary, "buildUserActivitySummary");

// src/user_activity_index.js
var USER_ID_PATTERN3 = /^\d{16,22}$/;
var PAGE_SIZE = 500;
var LEGACY_KEY = "user_activity_ids";
var META_KEY = "user_activity_index_meta";
var PAGE_PREFIX = "user_activity_ids_page:";
function pageKey(pageId) {
  return PAGE_PREFIX + String(Math.max(0, Math.floor(Number(pageId) || 0))).padStart(10, "0");
}
__name(pageKey, "pageKey");
function normalizeIds(source) {
  const result = [];
  const seen = /* @__PURE__ */ new Set();
  for (const value of Array.isArray(source) ? source : []) {
    const id = String(value || "");
    if (!USER_ID_PATTERN3.test(id) || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}
__name(normalizeIds, "normalizeIds");
function isValidMeta(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) && value.version === 1 && Number.isSafeInteger(value.totalUsers) && value.totalUsers >= 0 && Number.isSafeInteger(value.pageCount) && value.pageCount >= 0 && Number.isSafeInteger(value.nextPageId) && value.nextPageId >= value.pageCount);
}
__name(isValidMeta, "isValidMeta");
async function ensureUserActivityIndex(storage) {
  const existing = await storage.get(META_KEY);
  if (isValidMeta(existing)) {
    if (await storage.get(LEGACY_KEY) !== void 0) {
      try {
        await storage.delete(LEGACY_KEY);
      } catch {
      }
    }
    return existing;
  }
  const legacy = await storage.get(LEGACY_KEY);
  const ids = normalizeIds(legacy);
  const pageCount = Math.ceil(ids.length / PAGE_SIZE);
  for (let pageOffset = 0; pageOffset < pageCount; pageOffset += 32) {
    const writes = {};
    const stop = Math.min(pageCount, pageOffset + 32);
    for (let pageIndex = pageOffset; pageIndex < stop; pageIndex++) {
      const pageId = pageCount - 1 - pageIndex;
      writes[pageKey(pageId)] = ids.slice(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE);
    }
    await storage.put(writes);
  }
  const meta = {
    version: 1,
    totalUsers: ids.length,
    pageCount,
    nextPageId: pageCount
  };
  await storage.put(META_KEY, meta);
  try {
    await storage.delete(LEGACY_KEY);
  } catch {
  }
  return meta;
}
__name(ensureUserActivityIndex, "ensureUserActivityIndex");
async function addUserActivityIndex(storage, userId) {
  const id = String(userId || "");
  if (!USER_ID_PATTERN3.test(id)) return null;
  const meta = await ensureUserActivityIndex(storage);
  if (meta.pageCount > 0) {
    const headId = meta.nextPageId - 1;
    const headKey = pageKey(headId);
    const head = await storage.get(headKey);
    const ids = normalizeIds(head);
    if (ids.includes(id)) return meta;
    if (ids.length < PAGE_SIZE) {
      const nextMeta2 = { ...meta, totalUsers: meta.totalUsers + 1 };
      await storage.put({
        [headKey]: [id, ...ids],
        [META_KEY]: nextMeta2
      });
      return nextMeta2;
    }
  }
  const newPageId = meta.nextPageId;
  const nextMeta = {
    version: 1,
    totalUsers: meta.totalUsers + 1,
    pageCount: meta.pageCount + 1,
    nextPageId: newPageId + 1
  };
  await storage.put({
    [pageKey(newPageId)]: [id],
    [META_KEY]: nextMeta
  });
  return nextMeta;
}
__name(addUserActivityIndex, "addUserActivityIndex");
async function readUserActivityIndexPage(storage, pageIndex, metaInput = null) {
  const meta = isValidMeta(metaInput) ? metaInput : await ensureUserActivityIndex(storage);
  const page = Math.max(0, Math.floor(Number(pageIndex) || 0));
  if (page >= meta.pageCount) return [];
  const id = meta.nextPageId - 1 - page;
  return normalizeIds(await storage.get(pageKey(id)));
}
__name(readUserActivityIndexPage, "readUserActivityIndexPage");
async function readAllUserActivityIndexIds(storage, metaInput = null) {
  const meta = isValidMeta(metaInput) ? metaInput : await ensureUserActivityIndex(storage);
  const ids = [];
  for (let page = 0; page < meta.pageCount; page++) {
    ids.push(...await readUserActivityIndexPage(storage, page, meta));
  }
  return ids;
}
__name(readAllUserActivityIndexIds, "readAllUserActivityIndexIds");
async function restoreLegacyUserActivityIndex(storage) {
  const meta = await ensureUserActivityIndex(storage);
  const ids = await readAllUserActivityIndexIds(storage, meta);
  await storage.put(LEGACY_KEY, ids);
  return { restored: true, totalUsers: ids.length, pageCount: meta.pageCount };
}
__name(restoreLegacyUserActivityIndex, "restoreLegacyUserActivityIndex");

async function runUserActivityRetentionBatch(storage, { now = Date.now(), retentionDays = 90 } = {}) {
  const timestamp = Number.isFinite(Number(now)) && Number(now) >= 0 ? Number(now) : Date.now();
  const day = new Date(timestamp).toISOString().slice(0, 10);
  const retention = Math.max(1, Math.min(3650, Math.floor(Number(retentionDays) || 90)));
  const cutoff = timestamp - retention * 86400000;
  const meta = await ensureUserActivityIndex(storage);
  const lowerPageId = Math.max(0, meta.nextPageId - meta.pageCount);
  let state = await storage.get("user_activity_retention_cleanup_state");
  if (!state || state.day !== day || !Number.isSafeInteger(state.nextPageId) || !Number.isSafeInteger(state.lowerPageId)) {
    state = { version: 1, day, nextPageId: meta.nextPageId - 1, lowerPageId, deletedProfiles: 0, scannedProfiles: 0 };
  }
  if (state.nextPageId < state.lowerPageId) {
    const done = { ...state, complete: true, completedAt: timestamp };
    await storage.put("user_activity_retention_cleanup_state", done);
    return { status: "ok", complete: true, retentionDays: retention, deletedProfiles: Number(state.deletedProfiles) || 0, scannedProfiles: Number(state.scannedProfiles) || 0 };
  }
  const currentPageId = state.nextPageId;
  const indexKey = pageKey(currentPageId);
  const ids = normalizeIds(await storage.get(indexKey));
  const expired = [];
  for (let offset = 0; offset < ids.length; offset += 100) {
    const batchIds = ids.slice(offset, offset + 100);
    const keys = batchIds.map((id) => "user_activity:" + id);
    const profiles = keys.length ? await storage.get(keys) : new Map();
    for (const id of batchIds) {
      const profile = profiles.get("user_activity:" + id);
      const lastSeenAt = Number(profile?.lastSeenAt);
      if (Number.isFinite(lastSeenAt) && lastSeenAt > 0 && lastSeenAt < cutoff) expired.push(id);
    }
  }
  if (expired.length) {
    for (let offset = 0; offset < expired.length; offset += 100) {
      await storage.delete(expired.slice(offset, offset + 100).map((id) => "user_activity:" + id));
    }
    const expiredSet = new Set(expired);
    await storage.put({ [indexKey]: ids.filter((id) => !expiredSet.has(id)), [META_KEY]: { ...meta, totalUsers: Math.max(0, meta.totalUsers - expired.length) } });
  }
  const nextState = { ...state, nextPageId: currentPageId - 1, deletedProfiles: (Number(state.deletedProfiles) || 0) + expired.length, scannedProfiles: (Number(state.scannedProfiles) || 0) + ids.length, lastRunAt: timestamp };
  const complete = nextState.nextPageId < nextState.lowerPageId;
  if (complete) { nextState.complete = true; nextState.completedAt = timestamp; }
  await storage.put("user_activity_retention_cleanup_state", nextState);
  return { status: "ok", complete, retentionDays: retention, pageScanned: currentPageId, scannedProfiles: ids.length, deletedProfiles: expired.length, totalDeletedProfiles: nextState.deletedProfiles };
}
__name(runUserActivityRetentionBatch, "runUserActivityRetentionBatch");
// src/activity_metrics.js
var USER_ID_PATTERN4 = /^\d{16,22}$/;
var ACTION_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;
var DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
var MAX_ACTION_KEYS = 64;
var MAX_COUNTER = 1e9;
function isRecord15(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord15, "isRecord");
function normalizeAction(value) {
  const action = String(value || "interaction").trim().toLowerCase();
  return ACTION_PATTERN.test(action) ? action : "other";
}
__name(normalizeAction, "normalizeAction");
function incrementCounter(source, requestedKey) {
  const raw = isRecord15(source) ? Object.entries(source) : [];
  const counts = {};
  let overflow = 0;
  for (const [name, value] of raw) {
    if (!ACTION_PATTERN.test(name)) continue;
    const count = Math.min(MAX_COUNTER, Math.max(0, Number(value) || 0));
    if (name === "other") {
      overflow = Math.min(MAX_COUNTER, overflow + count);
      continue;
    }
    if (Object.keys(counts).length < MAX_ACTION_KEYS - 1) {
      counts[name] = count;
    } else {
      overflow = Math.min(MAX_COUNTER, overflow + count);
    }
  }
  if (overflow > 0) counts.other = overflow;
  if (Object.prototype.hasOwnProperty.call(counts, requestedKey)) {
    counts[requestedKey] = Math.min(MAX_COUNTER, (Number(counts[requestedKey]) || 0) + 1);
  } else if (requestedKey !== "other" && Object.keys(counts).length < MAX_ACTION_KEYS - 1) {
    counts[requestedKey] = 1;
  } else {
    counts.other = Math.min(MAX_COUNTER, (Number(counts.other) || 0) + 1);
  }
  return counts;
}
__name(incrementCounter, "incrementCounter");
function getVietnamDayKey(timestamp) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return values.year + "-" + values.month + "-" + values.day;
}
__name(getVietnamDayKey, "getVietnamDayKey");
async function recordUserActivityStorage(storage, input, withLock, now = Date.now()) {
  const userId = String(input?.userId || "");
  if (!USER_ID_PATTERN4.test(userId)) return null;
  if (typeof withLock !== "function") throw new TypeError("User activity writes require a storage lock.");
  const timestamp = Number.isFinite(Number(now)) && Number(now) >= 0 ? Number(now) : Date.now();
  const day = getVietnamDayKey(timestamp);
  const action = normalizeAction(input?.action);
  return withLock(async () => {
    const userKey = "user_activity:" + userId;
    const previous = await storage.get(userKey) || {};
    const isNewUser = !isRecord15(previous) || String(previous.userId || "") !== userId;
    const actionCounts = incrementCounter(previous.actionCounts, action);
    const profile = {
      userId,
      username: String(input?.username || previous.username || "").slice(0, 80),
      displayName: String(input?.displayName || previous.displayName || "Discord user").slice(0, 80),
      firstSeenAt: Number(previous.firstSeenAt || timestamp),
      lastSeenAt: timestamp,
      totalUses: Math.min(MAX_COUNTER, Math.max(0, Number(previous.totalUses) || 0) + 1),
      lastAction: action,
      actionCounts,
      lastActivityDay: day
    };
    const dailyKey = "activity_daily:" + day;
    const previousDaily = await storage.get(dailyKey) || {};
    const hasDailyBucket = isRecord15(previousDaily) && Number.isFinite(Number(previousDaily.totalInteractions));
    const dailyActions = incrementCounter(previousDaily.actions, action);
    const daily = {
      day,
      totalInteractions: Math.min(MAX_COUNTER, Math.max(0, Number(previousDaily.totalInteractions) || 0) + 1),
      uniqueUsers: Math.min(MAX_COUNTER, Math.max(0, Number(previousDaily.uniqueUsers) || 0) + (!hasDailyBucket || previous.lastActivityDay !== day ? 1 : 0)),
      actions: dailyActions,
      updatedAt: timestamp
    };
    const writes = /* @__PURE__ */ new Map([
      [userKey, profile],
      [dailyKey, daily]
    ]);
    if (isNewUser) await addUserActivityIndex(storage, userId);
    await storage.put(Object.fromEntries(writes));
    return profile;
  });
}
__name(recordUserActivityStorage, "recordUserActivityStorage");
async function readDailyActivityMetrics(storage, day) {
  const key = String(day || "");
  if (!DAY_PATTERN.test(key)) return null;
  const value = await storage.get("activity_daily:" + key);
  if (!isRecord15(value)) return null;
  const actions = isRecord15(value.actions) ? value.actions : {};
  return {
    day: key,
    totalInteractions: Math.max(0, Number(value.totalInteractions) || 0),
    uniqueUsers: Math.max(0, Number(value.uniqueUsers) || 0),
    actions: Object.fromEntries(Object.entries(actions).filter(([name, count]) => ACTION_PATTERN.test(name) && Number.isFinite(Number(count))).map(([name, count]) => [name, Math.max(0, Number(count))])),
    updatedAt: Math.max(0, Number(value.updatedAt) || 0)
  };
}
__name(readDailyActivityMetrics, "readDailyActivityMetrics");

// src/coc_metrics.js
var DAY_PATTERN2 = /^\d{4}-\d{2}-\d{2}$/;
var TAG_PATTERN = /^#[0289PYLQGRJCUV]{3,15}$/;
var GUILD_ID_PATTERN = /^\d{16,22}$/;
var MAX_POPULAR_TAGS = 100;
var MAX_COUNTER2 = 1e9;
function isRecord16(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord16, "isRecord");
function getVietnamDayKey2(timestamp) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return values.year + "-" + values.month + "-" + values.day;
}
__name(getVietnamDayKey2, "getVietnamDayKey");
function increment(value) {
  return Math.min(MAX_COUNTER2, Math.max(0, Number(value) || 0) + 1);
}
__name(increment, "increment");
function incrementPopularTag(source, rawTag) {
  const tag = String(rawTag || "").trim().toUpperCase().replace(/^#+/, "#");
  if (!TAG_PATTERN.test(tag)) return isRecord16(source) ? { ...source } : {};
  const counts = isRecord16(source) ? { ...source } : {};
  if (Object.prototype.hasOwnProperty.call(counts, tag)) {
    counts[tag] = increment(counts[tag]);
    return counts;
  }
  const entries = Object.entries(counts).filter(([key, value]) => TAG_PATTERN.test(key) && Number.isFinite(Number(value)) && Number(value) >= 0).sort((a, b) => Number(a[1]) - Number(b[1]) || a[0].localeCompare(b[0]));
  if (entries.length < MAX_POPULAR_TAGS) {
    counts[tag] = 1;
    return counts;
  }
  const [leastPopularTag, leastPopularCount] = entries[0];
  delete counts[leastPopularTag];
  counts[tag] = Math.min(MAX_COUNTER2, Math.max(0, Number(leastPopularCount) || 0) + 1);
  return counts;
}
__name(incrementPopularTag, "incrementPopularTag");
function normalizeEvent(input) {
  const event = String(input?.event || "");
  const allowed = /* @__PURE__ */ new Set([
    "player_lookup",
    "clan_lookup",
    "clan_name_search",
    "clan_tracking_added",
    "clan_tracking_removed"
  ]);
  if (!allowed.has(event)) return null;
  const tag = String(input?.tag || "").trim().toUpperCase().replace(/^#+/, "#");
  if (["player_lookup", "clan_lookup", "clan_tracking_added", "clan_tracking_removed"].includes(event) && !TAG_PATTERN.test(tag)) return null;
  return { event, tag: TAG_PATTERN.test(tag) ? tag : "" };
}
__name(normalizeEvent, "normalizeEvent");
function buildTrackedClanSummary(tracked) {
  const servers = Object.entries(isRecord16(tracked) ? tracked : {}).filter(([guildId, server]) => GUILD_ID_PATTERN.test(guildId) && isRecord16(server)).map(([, server]) => server);
  const countsByTag = /* @__PURE__ */ new Map();
  let activeSubscriptions = 0;
  for (const server of servers) {
    for (const [tag, record] of Object.entries(server)) {
      if (!TAG_PATTERN.test(tag) || !isRecord16(record)) continue;
      activeSubscriptions++;
      const previous = countsByTag.get(tag) || {
        tag,
        name: String(record.name || tag).slice(0, 80),
        activeSubscriptions: 0
      };
      previous.activeSubscriptions++;
      if (!previous.name || previous.name === tag) previous.name = String(record.name || tag).slice(0, 80);
      countsByTag.set(tag, previous);
    }
  }
  const mostFollowedClans = [...countsByTag.values()].sort((a, b) => b.activeSubscriptions - a.activeSubscriptions || a.tag.localeCompare(b.tag)).slice(0, MAX_POPULAR_TAGS);
  return {
    serversWithTracking: servers.filter(
      (server) => Object.entries(server).some(([tag, record]) => TAG_PATTERN.test(tag) && isRecord16(record))
    ).length,
    activeSubscriptions,
    uniqueTrackedClans: countsByTag.size,
    mostFollowedClans
  };
}
__name(buildTrackedClanSummary, "buildTrackedClanSummary");
function updateDailyCocMetrics(previous, input, now = Date.now()) {
  const event = normalizeEvent(input);
  if (!event) return null;
  const timestamp = Number.isFinite(Number(now)) && Number(now) >= 0 ? Number(now) : Date.now();
  const day = getVietnamDayKey2(timestamp);
  const source = isRecord16(previous) && previous.day === day ? previous : {};
  const next = {
    day,
    playerLookups: Math.max(0, Number(source.playerLookups) || 0),
    clanLookups: Math.max(0, Number(source.clanLookups) || 0),
    clanNameSearches: Math.max(0, Number(source.clanNameSearches) || 0),
    clanTrackingAdded: Math.max(0, Number(source.clanTrackingAdded) || 0),
    clanTrackingRemoved: Math.max(0, Number(source.clanTrackingRemoved) || 0),
    popularPlayerTags: isRecord16(source.popularPlayerTags) ? { ...source.popularPlayerTags } : {},
    popularClanTags: isRecord16(source.popularClanTags) ? { ...source.popularClanTags } : {},
    popularTrackedClans: isRecord16(source.popularTrackedClans) ? { ...source.popularTrackedClans } : {},
    updatedAt: timestamp
  };
  switch (event.event) {
    case "player_lookup":
      next.playerLookups = increment(next.playerLookups);
      next.popularPlayerTags = incrementPopularTag(next.popularPlayerTags, event.tag);
      break;
    case "clan_lookup":
      next.clanLookups = increment(next.clanLookups);
      next.popularClanTags = incrementPopularTag(next.popularClanTags, event.tag);
      break;
    case "clan_name_search":
      next.clanNameSearches = increment(next.clanNameSearches);
      break;
    case "clan_tracking_added":
      next.clanTrackingAdded = increment(next.clanTrackingAdded);
      next.popularTrackedClans = incrementPopularTag(next.popularTrackedClans, event.tag);
      break;
    case "clan_tracking_removed":
      next.clanTrackingRemoved = increment(next.clanTrackingRemoved);
      break;
  }
  return next;
}
__name(updateDailyCocMetrics, "updateDailyCocMetrics");
async function recordCocMetricStorage(storage, input, withLock, now = Date.now()) {
  if (typeof withLock !== "function") throw new TypeError("CoC metrics writes require a storage lock.");
  if (!normalizeEvent(input)) return null;
  const timestamp = Number.isFinite(Number(now)) && Number(now) >= 0 ? Number(now) : Date.now();
  const day = getVietnamDayKey2(timestamp);
  const key = "coc_metrics_daily:" + day;
  return withLock(async () => {
    const previous = await storage.get(key);
    const next = updateDailyCocMetrics(previous, input, timestamp);
    if (!next) return null;
    await storage.put({ [key]: next });
    return next;
  });
}
__name(recordCocMetricStorage, "recordCocMetricStorage");
async function readDailyCocMetrics(storage, day) {
  const key = String(day || "");
  if (!DAY_PATTERN2.test(key)) return null;
  const value = await storage.get("coc_metrics_daily:" + key);
  if (!isRecord16(value) || value.day !== key) return null;
  const cleanPopular = /* @__PURE__ */ __name((source) => Object.fromEntries(
    Object.entries(isRecord16(source) ? source : {}).filter(([tag, count]) => TAG_PATTERN.test(tag) && Number.isFinite(Number(count)) && Number(count) >= 0).sort((a, b) => Number(b[1]) - Number(a[1]) || a[0].localeCompare(b[0])).slice(0, MAX_POPULAR_TAGS).map(([tag, count]) => [tag, Math.max(0, Number(count))])
  ), "cleanPopular");
  return {
    day: key,
    playerLookups: Math.max(0, Number(value.playerLookups) || 0),
    clanLookups: Math.max(0, Number(value.clanLookups) || 0),
    clanNameSearches: Math.max(0, Number(value.clanNameSearches) || 0),
    clanTrackingAdded: Math.max(0, Number(value.clanTrackingAdded) || 0),
    clanTrackingRemoved: Math.max(0, Number(value.clanTrackingRemoved) || 0),
    popularPlayerTags: cleanPopular(value.popularPlayerTags),
    popularClanTags: cleanPopular(value.popularClanTags),
    popularTrackedClans: cleanPopular(value.popularTrackedClans),
    popularTagsMayBeEstimated: Object.keys(value.popularPlayerTags || {}).length >= MAX_POPULAR_TAGS || Object.keys(value.popularClanTags || {}).length >= MAX_POPULAR_TAGS || Object.keys(value.popularTrackedClans || {}).length >= MAX_POPULAR_TAGS,
    updatedAt: Math.max(0, Number(value.updatedAt) || 0)
  };
}
__name(readDailyCocMetrics, "readDailyCocMetrics");

// src/worker_metrics.js
var GRAPHQL_ENDPOINT = "https://api.cloudflare.com/client/v4/graphql";
var WORKER_NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/i;
var ACCOUNT_TAG_PATTERN = /^[a-f0-9]{32}$/i;
var WORKER_METRICS_QUERY = `
query WorkerMetrics($accountTag: string!, $scriptName: string!, $start: Time!, $end: Time!, $utcDayStart: Time!) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      workersInvocationsAdaptive(
        limit: 1
        filter: {
          scriptName: $scriptName
          datetime_geq: $start
          datetime_leq: $end
        }
      ) {
        sum {
          requests
          errors
          subrequests
          cpuTimeUs
          responseBodySize
        }
        quantiles {
          cpuTimeP50
          cpuTimeP99
        }
      }
      workersInvocationsTodayUtc: workersInvocationsAdaptive(
        limit: 1
        filter: {
          scriptName: $scriptName
          datetime_geq: $utcDayStart
          datetime_leq: $end
        }
      ) {
        sum {
          requests
        }
      }
      workersInvocationsAccountTodayUtc: workersInvocationsAdaptive(
        limit: 1
        filter: {
          datetime_geq: $utcDayStart
          datetime_leq: $end
        }
      ) {
        sum {
          requests
          subrequests
        }
        quantiles {
          cpuTimeP99
        }
      }
    }
  }
}`;
function safeNumber(value) {
  const number2 = Number(value);
  return Number.isFinite(number2) && number2 >= 0 ? number2 : 0;
}
__name(safeNumber, "safeNumber");
function safeError(value) {
  return String(value || "Unknown Cloudflare Analytics error").replace(/Bearer\s+[^\s,;]+/gi, "Bearer [REDACTED]").replace(/(api[_-]?token|authorization)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]").replace(/\b[a-f0-9]{40,}\b/gi, "[REDACTED]").slice(0, 180);
}
__name(safeError, "safeError");
function getMetricsRows(payload, field2 = "workersInvocationsAdaptive") {
  const accounts = payload?.data?.viewer?.accounts;
  if (!Array.isArray(accounts) || !accounts.length) return [];
  const rows = accounts[0]?.[field2];
  return Array.isArray(rows) ? rows : [];
}
__name(getMetricsRows, "getMetricsRows");
async function queryCloudflareWorkerMetrics({
  accountTag,
  apiToken,
  scriptName = "bot-coc-lio",
  now = Date.now(),
  fetchImpl = fetch
} = {}) {
  const safeAccountTag = String(accountTag || "").trim();
  const safeScriptName = String(scriptName || "").trim();
  const token = String(apiToken || "");
  const checkedAt = Number.isFinite(Number(now)) && Number(now) >= 0 ? Number(now) : Date.now();
  if (!token || !safeAccountTag) {
    return {
      status: "not_configured",
      source: "cloudflare_graphql",
      workerName: "bot-coc-lio",
      checkedAt,
      error: "Thi\u1EBFu CLOUDFLARE_ANALYTICS_TOKEN ho\u1EB7c CLOUDFLARE_ACCOUNT_TAG."
    };
  }
  if (!ACCOUNT_TAG_PATTERN.test(safeAccountTag) || !WORKER_NAME_PATTERN.test(safeScriptName)) {
    return {
      status: "invalid_config",
      source: "cloudflare_graphql",
      workerName: "bot-coc-lio",
      checkedAt,
      error: "C\u1EA5u h\xECnh Account Tag ho\u1EB7c Worker name kh\xF4ng h\u1EE3p l\u1EC7."
    };
  }
  const windowEnd = new Date(checkedAt);
  const windowStart = new Date(checkedAt - 24 * 60 * 60 * 1e3);
  const utcDayStart = new Date(checkedAt);
  utcDayStart.setUTCHours(0, 0, 0, 0);
  const variables = {
    accountTag: safeAccountTag,
    scriptName: safeScriptName,
    start: windowStart.toISOString(),
    end: windowEnd.toISOString(),
    utcDayStart: utcDayStart.toISOString()
  };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1e4);
  try {
    const response = await fetchImpl(GRAPHQL_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({ query: WORKER_METRICS_QUERY, variables }),
      signal: controller.signal
    });
    if (response.status === 429) {
      return {
        status: "rate_limited",
        source: "cloudflare_graphql",
        workerName: safeScriptName,
        checkedAt,
        windowStart: variables.start,
        windowEnd: variables.end,
        error: "Cloudflare GraphQL API \u0111ang gi\u1EDBi h\u1EA1n truy v\u1EA5n (HTTP 429)."
      };
    }
    if (!response.ok) {
      return {
        status: "upstream_error",
        source: "cloudflare_graphql",
        workerName: safeScriptName,
        checkedAt,
        windowStart: variables.start,
        windowEnd: variables.end,
        error: "Cloudflare GraphQL tr\u1EA3 v\u1EC1 HTTP " + response.status + "."
      };
    }
    const payloadText = await readResponseTextBounded(response, 2 * 1024 * 1024);
    const payload = payloadText ? JSON.parse(payloadText) : null;
    if (Array.isArray(payload?.errors) && payload.errors.length) {
      return {
        status: "query_error",
        source: "cloudflare_graphql",
        workerName: safeScriptName,
        checkedAt,
        windowStart: variables.start,
        windowEnd: variables.end,
        error: safeError(payload.errors[0]?.message)
      };
    }
    const rows = getMetricsRows(payload);
    const todayRows = getMetricsRows(payload, "workersInvocationsTodayUtc");
    const requestsTodayUtc = todayRows.length ? safeNumber(todayRows[0]?.sum?.requests) : 0;
    const accountTodayRows = getMetricsRows(payload, "workersInvocationsAccountTodayUtc");
    const accountToday = accountTodayRows[0] || null;
    if (!rows.length) {
      return {
        status: "no_data",
        source: "cloudflare_graphql",
        workerName: safeScriptName,
        checkedAt,
        windowStart: variables.start,
        windowEnd: variables.end,
        requests: 0,
        requestsTodayUtc: todayRows.length ? requestsTodayUtc : null,
        accountRequestsTodayUtc: accountTodayRows.length ? safeNumber(accountToday?.sum?.requests) : null,
        accountSubrequestsTodayUtc: accountTodayRows.length ? safeNumber(accountToday?.sum?.subrequests) : null,
        accountCpuTimeP99Us: Number.isFinite(Number(accountToday?.quantiles?.cpuTimeP99)) ? Number(accountToday.quantiles.cpuTimeP99) : null,
        utcDayStart: variables.utcDayStart,
        errors: 0,
        subrequests: 0,
        cpuTimeUs: 0,
        cpuTimeP50: null,
        cpuTimeP99: null,
        responseBodyBytes: 0,
        errorRate: 0
      };
    }
    const row = rows[0] || {};
    const sum = row.sum || {};
    const quantiles = row.quantiles || {};
    const requests = safeNumber(sum.requests);
    const errors = safeNumber(sum.errors);
    return {
      status: "ok",
      source: "cloudflare_graphql",
      workerName: safeScriptName,
      checkedAt,
      windowStart: variables.start,
      windowEnd: variables.end,
      requests,
      requestsTodayUtc: todayRows.length ? requestsTodayUtc : null,
      accountRequestsTodayUtc: accountTodayRows.length ? safeNumber(accountToday?.sum?.requests) : null,
      accountSubrequestsTodayUtc: accountTodayRows.length ? safeNumber(accountToday?.sum?.subrequests) : null,
      accountCpuTimeP99Us: Number.isFinite(Number(accountToday?.quantiles?.cpuTimeP99)) ? Number(accountToday.quantiles.cpuTimeP99) : null,
      utcDayStart: variables.utcDayStart,
      errors,
      subrequests: safeNumber(sum.subrequests),
      cpuTimeUs: safeNumber(sum.cpuTimeUs),
      cpuTimeP50: quantiles.cpuTimeP50 === null || quantiles.cpuTimeP50 === void 0 ? null : safeNumber(quantiles.cpuTimeP50),
      cpuTimeP99: quantiles.cpuTimeP99 === null || quantiles.cpuTimeP99 === void 0 ? null : safeNumber(quantiles.cpuTimeP99),
      responseBodyBytes: safeNumber(sum.responseBodySize),
      errorRate: requests > 0 ? Number((errors / requests * 100).toFixed(2)) : 0,
      metricsNote: "Cloudflare native invocation metrics; error counts are runtime invocation errors, not HTTP 4xx/5xx status totals."
    };
  } catch (error) {
    const timedOut = error?.name === "AbortError";
    return {
      status: timedOut ? "timeout" : "unavailable",
      source: "cloudflare_graphql",
      workerName: safeScriptName,
      checkedAt,
      windowStart: variables.start,
      windowEnd: variables.end,
      error: timedOut ? "Cloudflare GraphQL query timed out after 10 seconds." : safeError(error?.message || error)
    };
  } finally {
    clearTimeout(timeout);
  }
}
__name(queryCloudflareWorkerMetrics, "queryCloudflareWorkerMetrics");

// src/storage_metrics.js
var GRAPHQL_ENDPOINT2 = "https://api.cloudflare.com/client/v4/graphql";
var ACCOUNT_TAG_PATTERN2 = /^[a-f0-9]{32}$/i;
var NAMESPACE_ID_PATTERN = /^[a-f0-9]{32}$/i;
var CLASS_NAME_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]{0,79}$/;
var WINDOW_MS = 24 * 60 * 60 * 1e3;
var STORAGE_METRICS_QUERY = `
query DurableObjectStorageMetrics(
  $accountTag: string!
  $namespaceId: string!
  $start: Time!
  $end: Time!
  $utcDayStart: Time!
) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      durableObjectsInvocationsAccountTodayUtc: durableObjectsInvocationsAdaptiveGroups(
        limit: 10000
        filter: {
          datetime_geq: $utcDayStart
          datetime_leq: $end
        }
      ) {
        dimensions {
          datetime
          namespaceId
        }
        sum {
          requests
        }
      }
      durableObjectsPeriodicAccountTodayUtc: durableObjectsPeriodicGroups(
        limit: 10000
        filter: {
          datetime_geq: $utcDayStart
          datetime_leq: $end
        }
      ) {
        dimensions {
          datetime
          namespaceId
        }
        sum {
          rowsRead
          rowsWritten
          duration
          inboundWebsocketMsgCount
          outboundWebsocketMsgCount
        }
      }
      durableObjectsPeriodicAccount24h: durableObjectsPeriodicGroups(
        limit: 10000
        filter: {
          datetime_geq: $start
          datetime_leq: $end
        }
      ) {
        dimensions {
          datetime
          namespaceId
        }
        quantiles {
          memoryUsageBytesP99
        }
      }
      durableObjectsStorageAccountGroups(
        limit: 10000
        filter: {
          datetime_geq: $start
          datetime_leq: $end
        }
      ) {
        dimensions {
          datetime
          namespaceIds
        }
        max {
          storedBytes
        }
      }
      durableObjectsInvocationsTodayUtc: durableObjectsInvocationsAdaptiveGroups(
        limit: 1000
        filter: {
          namespaceId: $namespaceId
          datetime_geq: $utcDayStart
          datetime_leq: $end
        }
      ) {
        dimensions {
          datetime
          namespaceId
        }
        sum {
          requests
        }
      }
      durableObjectsStorageGroups(
        limit: 1000
        filter: {
          namespaceIds_has: $namespaceId
          datetime_geq: $start
          datetime_leq: $end
        }
      ) {
        dimensions {
          datetime
          namespaceIds
        }
        max {
          storedBytes
        }
      }
      durableObjectsPeriodicGroups(
        limit: 1000
        filter: {
          namespaceId: $namespaceId
          datetime_geq: $start
          datetime_leq: $end
        }
      ) {
        dimensions {
          datetime
          namespaceId
        }
        sum {
          rowsRead
          rowsWritten
          storageReadUnits
          storageWriteUnits
          storageDeletes
          duration
          inboundWebsocketMsgCount
          outboundWebsocketMsgCount
        }
        quantiles {
          memoryUsageBytesP99
        }
      }
      durableObjectsPeriodicTodayUtc: durableObjectsPeriodicGroups(
        limit: 1000
        filter: {
          namespaceId: $namespaceId
          datetime_geq: $utcDayStart
          datetime_leq: $end
        }
      ) {
        dimensions {
          datetime
          namespaceId
        }
        sum {
          rowsRead
          rowsWritten
        }
      }
    }
  }
}`;
function safeNumber2(value) {
  const number2 = Number(value);
  return Number.isFinite(number2) && number2 >= 0 ? number2 : 0;
}
__name(safeNumber2, "safeNumber");
function safeError2(value) {
  return String(value || "Unknown Cloudflare Analytics error").replace(/Bearer\s+[^\s,;]+/gi, "Bearer [REDACTED]").replace(/(api[_-]?token|authorization)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]").replace(/\b[a-f0-9]{40,}\b/gi, "[REDACTED]").slice(0, 180);
}
__name(safeError2, "safeError");
function getAccount(payload) {
  const accounts = payload?.data?.viewer?.accounts;
  return Array.isArray(accounts) && accounts.length ? accounts[0] : null;
}
__name(getAccount, "getAccount");
function getTimestamp(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value > 1e12) return value;
    if (value > 1e9) return value * 1e3;
    return null;
  }
  const parsed = Date.parse(String(value || ""));
  return Number.isFinite(parsed) ? parsed : null;
}
__name(getTimestamp, "getTimestamp");
function belongsToNamespace(row, namespaceId) {
  if (!namespaceId) return true;
  const dimensions = row?.dimensions || {};
  const values = [
    dimensions.namespaceId,
    dimensions.namespaceIds,
    row?.namespaceId,
    row?.namespaceIds
  ].flat(Infinity);
  return values.some((value) => String(value || "").toLowerCase() === namespaceId.toLowerCase());
}
__name(belongsToNamespace, "belongsToNamespace");
function getStoragePoints(rows, namespaceId) {
  const byTimestamp = /* @__PURE__ */ new Map();
  for (const row of rows) {
    if (!belongsToNamespace(row, namespaceId)) continue;
    const dimensions = row?.dimensions || {};
    const timestamp = getTimestamp(dimensions.datetime ?? dimensions.date ?? row?.datetime);
    const storedBytes = Number(row?.max?.storedBytes);
    if (timestamp === null || !Number.isFinite(storedBytes) || storedBytes < 0) continue;
    byTimestamp.set(timestamp, Math.max(storedBytes, byTimestamp.get(timestamp) || 0));
  }
  return [...byTimestamp.entries()].map(([timestamp, storedBytes]) => ({ timestamp, storedBytes })).sort((a, b) => a.timestamp - b.timestamp);
}
__name(getStoragePoints, "getStoragePoints");
function getAccountStorageTotal(rows) {
  const latestByNamespace = /* @__PURE__ */ new Map();
  for (const row of rows) {
    const dimensions = row?.dimensions || {};
    const rawIds = dimensions.namespaceIds ?? dimensions.namespaceId;
    const namespaceIds = (Array.isArray(rawIds) ? rawIds : [rawIds]).map((value) => String(value || "").trim().toLowerCase()).filter(Boolean);
    const timestamp = getTimestamp(dimensions.datetime ?? dimensions.date ?? row?.datetime);
    const storedBytes = Number(row?.max?.storedBytes);
    if (!namespaceIds.length || timestamp === null || !Number.isFinite(storedBytes) || storedBytes < 0) continue;
    for (const namespaceId of namespaceIds) {
      const previous = latestByNamespace.get(namespaceId);
      if (!previous || timestamp > previous.timestamp) {
        latestByNamespace.set(namespaceId, { timestamp, storedBytes });
      }
    }
  }
  if (!latestByNamespace.size) return { storageBytes: null, namespaceCount: 0, samples: 0 };
  return {
    storageBytes: [...latestByNamespace.values()].reduce((total, point) => total + point.storedBytes, 0),
    namespaceCount: latestByNamespace.size,
    samples: latestByNamespace.size
  };
}
__name(getAccountStorageTotal, "getAccountStorageTotal");
function getRequestTotals(rows, namespaceId) {
  let requests = 0;
  let samples = 0;
  for (const row of rows) {
    if (!belongsToNamespace(row, namespaceId)) continue;
    requests += safeNumber2(row?.sum?.requests);
    samples++;
  }
  return { requests, samples };
}
__name(getRequestTotals, "getRequestTotals");
function getReadWriteTotals(rows, namespaceId) {
  let rowsRead = 0;
  let rowsWritten = 0;
  let storageReadUnits = 0;
  let storageWriteUnits = 0;
  let storageDeletes = 0;
  let durationGbSeconds = 0;
  let inboundWebsocketMsgCount = 0;
  let outboundWebsocketMsgCount = 0;
  let samples = 0;
  for (const row of rows) {
    if (!belongsToNamespace(row, namespaceId)) continue;
    rowsRead += safeNumber2(row?.sum?.rowsRead);
    rowsWritten += safeNumber2(row?.sum?.rowsWritten);
    storageReadUnits += safeNumber2(row?.sum?.storageReadUnits);
    storageWriteUnits += safeNumber2(row?.sum?.storageWriteUnits);
    storageDeletes += safeNumber2(row?.sum?.storageDeletes);
    durationGbSeconds += safeNumber2(row?.sum?.duration);
    inboundWebsocketMsgCount += safeNumber2(row?.sum?.inboundWebsocketMsgCount);
    outboundWebsocketMsgCount += safeNumber2(row?.sum?.outboundWebsocketMsgCount);
    samples++;
  }
  return {
    rowsRead,
    rowsWritten,
    storageReadUnits,
    storageWriteUnits,
    storageDeletes,
    durationGbSeconds,
    inboundWebsocketMsgCount,
    outboundWebsocketMsgCount,
    samples
  };
}
__name(getReadWriteTotals, "getReadWriteTotals");
function getMaxMemoryP99(rows, namespaceId) {
  let max = null;
  for (const row of rows) {
    if (!belongsToNamespace(row, namespaceId)) continue;
    const value = Number(row?.quantiles?.memoryUsageBytesP99);
    if (Number.isFinite(value) && value >= 0) max = max === null ? value : Math.max(max, value);
  }
  return max;
}
__name(getMaxMemoryP99, "getMaxMemoryP99");
async function queryCloudflareDurableObjectStorageMetrics({
  accountTag,
  apiToken,
  namespaceId,
  className = "DiscordGateway",
  storageLimitBytes,
  now = Date.now(),
  fetchImpl = fetch
} = {}) {
  const safeAccountTag = String(accountTag || "").trim();
  const safeNamespaceId = String(namespaceId || "").trim();
  const safeClassName = String(className || "DiscordGateway").trim();
  const token = String(apiToken || "");
  const checkedAt = Number.isFinite(Number(now)) && Number(now) >= 0 ? Number(now) : Date.now();
  const configuredLimit = Number(storageLimitBytes);
  const limitBytes = Number.isFinite(configuredLimit) && configuredLimit > 0 ? Math.floor(configuredLimit) : null;
  const base = {
    source: "cloudflare_graphql",
    className: safeClassName,
    namespaceId: safeNamespaceId,
    checkedAt,
    windowHours: 24,
    storageLimitBytes: limitBytes
  };
  if (!token || !safeAccountTag || !safeNamespaceId) {
    return {
      ...base,
      status: "not_configured",
      error: "Thi\u1EBFu CLOUDFLARE_ANALYTICS_TOKEN, CLOUDFLARE_ACCOUNT_TAG ho\u1EB7c CLOUDFLARE_DO_NAMESPACE_ID."
    };
  }
  if (!ACCOUNT_TAG_PATTERN2.test(safeAccountTag) || !NAMESPACE_ID_PATTERN.test(safeNamespaceId) || !CLASS_NAME_PATTERN.test(safeClassName)) {
    return {
      ...base,
      status: "invalid_config",
      error: "C\u1EA5u h\xECnh Account Tag, Durable Object namespace ID ho\u1EB7c class name kh\xF4ng h\u1EE3p l\u1EC7."
    };
  }
  const windowStart = new Date(checkedAt - WINDOW_MS).toISOString();
  const windowEnd = new Date(checkedAt).toISOString();
  const utcDayStartDate = new Date(checkedAt);
  utcDayStartDate.setUTCHours(0, 0, 0, 0);
  const variables = {
    accountTag: safeAccountTag,
    namespaceId: safeNamespaceId,
    start: windowStart,
    end: windowEnd,
    utcDayStart: utcDayStartDate.toISOString()
  };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1e4);
  try {
    const response = await fetchImpl(GRAPHQL_ENDPOINT2, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({ query: STORAGE_METRICS_QUERY, variables }),
      signal: controller.signal
    });
    if (response.status === 429) {
      return {
        ...base,
        status: "rate_limited",
        windowStart,
        windowEnd,
        error: "Cloudflare GraphQL API \u0111ang gi\u1EDBi h\u1EA1n truy v\u1EA5n (HTTP 429)."
      };
    }
    if (!response.ok) {
      return {
        ...base,
        status: "upstream_error",
        windowStart,
        windowEnd,
        error: "Cloudflare GraphQL tr\u1EA3 v\u1EC1 HTTP " + response.status + "."
      };
    }
    const payloadText = await readResponseTextBounded(response, 2 * 1024 * 1024);
    const payload = payloadText ? JSON.parse(payloadText) : null;
    if (Array.isArray(payload?.errors) && payload.errors.length) {
      return {
        ...base,
        status: "query_error",
        windowStart,
        windowEnd,
        error: safeError2(payload.errors[0]?.message)
      };
    }
    const account = getAccount(payload);
    const storageRows = Array.isArray(account?.durableObjectsStorageGroups) ? account.durableObjectsStorageGroups : [];
    const periodicRows = Array.isArray(account?.durableObjectsPeriodicGroups) ? account.durableObjectsPeriodicGroups : [];
    const todayInvocationRows = Array.isArray(account?.durableObjectsInvocationsTodayUtc) ? account.durableObjectsInvocationsTodayUtc : [];
    const todayPeriodicRows = Array.isArray(account?.durableObjectsPeriodicTodayUtc) ? account.durableObjectsPeriodicTodayUtc : [];
    const accountInvocationRows = Array.isArray(account?.durableObjectsInvocationsAccountTodayUtc) ? account.durableObjectsInvocationsAccountTodayUtc : [];
    const accountPeriodicTodayRows = Array.isArray(account?.durableObjectsPeriodicAccountTodayUtc) ? account.durableObjectsPeriodicAccountTodayUtc : [];
    const accountPeriodicRows = Array.isArray(account?.durableObjectsPeriodicAccount24h) ? account.durableObjectsPeriodicAccount24h : [];
    const accountStorageRows = Array.isArray(account?.durableObjectsStorageAccountGroups) ? account.durableObjectsStorageAccountGroups : [];
    const points = getStoragePoints(storageRows, safeNamespaceId);
    const operations = getReadWriteTotals(periodicRows, safeNamespaceId);
    const requestsToday = getRequestTotals(todayInvocationRows, safeNamespaceId);
    const operationsToday = getReadWriteTotals(todayPeriodicRows, safeNamespaceId);
    const accountRequestsToday = getRequestTotals(accountInvocationRows, null);
    const accountOperationsToday = getReadWriteTotals(accountPeriodicTodayRows, null);
    const accountStorage = getAccountStorageTotal(accountStorageRows);
    const accountMemoryUsageBytesP99Max24h = getMaxMemoryP99(accountPeriodicRows, null);
    const memoryUsageBytesP99Max24h = getMaxMemoryP99(periodicRows, safeNamespaceId);
    const latest = points.length ? points[points.length - 1] : null;
    const earliest = points.length > 1 ? points[0] : null;
    const growthBytes24h = latest && earliest ? latest.storedBytes - earliest.storedBytes : null;
    const storageBytes = latest ? latest.storedBytes : null;
    const usagePercent = storageBytes !== null && limitBytes !== null ? Number((storageBytes / limitBytes * 100).toFixed(2)) : null;
    const status = points.length ? "ok" : operations.samples ? "partial" : "no_data";
    return {
      ...base,
      status,
      windowStart,
      windowEnd,
      storageBytes,
      oldestStorageSampleAt: earliest?.timestamp ?? null,
      lastStorageSampleAt: latest?.timestamp ?? null,
      storageSampleCount: points.length,
      growthBytes24h,
      growthPercent24h: growthBytes24h !== null && earliest.storedBytes > 0 ? Number((growthBytes24h / earliest.storedBytes * 100).toFixed(2)) : null,
      requestsTodayUtc: requestsToday.samples ? requestsToday.requests : null,
      rowsReadTodayUtc: operationsToday.samples ? operationsToday.rowsRead : null,
      rowsWrittenTodayUtc: operationsToday.samples ? operationsToday.rowsWritten : null,
      durationGbSecondsTodayUtc: operationsToday.samples ? operationsToday.durationGbSeconds : null,
      inboundWebsocketMessagesTodayUtc: operationsToday.samples ? operationsToday.inboundWebsocketMsgCount : null,
      outboundWebsocketMessagesTodayUtc: operationsToday.samples ? operationsToday.outboundWebsocketMsgCount : null,
      durationGbSeconds24h: operations.samples ? operations.durationGbSeconds : null,
      inboundWebsocketMessages24h: operations.samples ? operations.inboundWebsocketMsgCount : null,
      outboundWebsocketMessages24h: operations.samples ? operations.outboundWebsocketMsgCount : null,
      memoryUsageBytesP99Max24h,
      accountRequestsTodayUtc: accountRequestsToday.samples ? accountRequestsToday.requests : null,
      accountRowsReadTodayUtc: accountOperationsToday.samples ? accountOperationsToday.rowsRead : null,
      accountRowsWrittenTodayUtc: accountOperationsToday.samples ? accountOperationsToday.rowsWritten : null,
      accountDurationGbSecondsTodayUtc: accountOperationsToday.samples ? accountOperationsToday.durationGbSeconds : null,
      accountInboundWebsocketMessagesTodayUtc: accountOperationsToday.samples ? accountOperationsToday.inboundWebsocketMsgCount : null,
      accountOutboundWebsocketMessagesTodayUtc: accountOperationsToday.samples ? accountOperationsToday.outboundWebsocketMsgCount : null,
      accountStorageBytes: accountStorage.samples ? accountStorage.storageBytes : null,
      accountStorageNamespaceCount: accountStorage.namespaceCount,
      accountMemoryUsageBytesP99Max24h,
      utcDayStart: variables.utcDayStart,
      rowsRead24h: operations.samples ? operations.rowsRead : null,
      rowsWritten24h: operations.samples ? operations.rowsWritten : null,
      storageReadUnits24h: operations.samples ? operations.storageReadUnits : null,
      storageWriteUnits24h: operations.samples ? operations.storageWriteUnits : null,
      storageDeletes24h: operations.samples ? operations.storageDeletes : null,
      operationSampleCount: operations.samples,
      remainingBytes: storageBytes !== null && limitBytes !== null ? Math.max(0, limitBytes - storageBytes) : null,
      usagePercent,
      metricsNote: status === "partial" ? "SQLite rows read/written are available, but Cloudflare returned no storage-size sample for this namespace." : status === "no_data" ? "Cloudflare returned no storage or row-operation samples for this namespace in the last 24 hours." : "Native Cloudflare SQLite namespace metrics. Growth is calculated from the oldest and newest storage samples in the 24-hour window."
    };
  } catch (error) {
    const timedOut = error?.name === "AbortError";
    return {
      ...base,
      status: timedOut ? "timeout" : "unavailable",
      windowStart,
      windowEnd,
      error: timedOut ? "Cloudflare GraphQL storage query timed out after 10 seconds." : safeError2(error?.message || error)
    };
  } finally {
    clearTimeout(timeout);
  }
}
__name(queryCloudflareDurableObjectStorageMetrics, "queryCloudflareDurableObjectStorageMetrics");
function applyExactPrimaryDatabaseSizeFallback(metrics, databaseSize) {
  const source = metrics && typeof metrics === "object" && !Array.isArray(metrics) ? metrics : {};
  if (databaseSize === null || databaseSize === void 0 || databaseSize === "") return source;
  const exactBytes = Number(databaseSize);
  if (!Number.isFinite(exactBytes) || exactBytes < 0) return source;
  const hasNativeSizeSample = Number(source.storageSampleCount) > 0 && source.storageBytes !== null && source.storageBytes !== void 0 && Number.isFinite(Number(source.storageBytes));
  if (hasNativeSizeSample) return source;
  const limit = Number(source.storageLimitBytes);
  const hasLimit = source.storageLimitBytes !== null && source.storageLimitBytes !== void 0 && source.storageLimitBytes !== "" && Number.isFinite(limit) && limit > 0;
  const note = "Exact databaseSize of the primary SQLite Durable Object. Cloudflare namespace size samples were unavailable; 24-hour growth and account-wide remaining capacity are not inferred from this per-object measurement.";
  return {
    ...source,
    status: "partial",
    storageBytes: exactBytes,
    primaryObjectDatabaseSizeExact: true,
    storageSampleCount: 0,
    remainingBytes: hasLimit ? Math.max(0, limit - exactBytes) : null,
    usagePercent: hasLimit ? Number((exactBytes / limit * 100).toFixed(2)) : null,
    metricsNote: [source.metricsNote, note].filter(Boolean).join(" ")
  };
}
__name(applyExactPrimaryDatabaseSizeFallback, "applyExactPrimaryDatabaseSizeFallback");

// src/api_metrics.js
var SERVICES = /* @__PURE__ */ new Set(["discord", "coc"]);
var DAY_MS2 = 24 * 60 * 60 * 1e3;
var MAX_COUNTER3 = 1e9;
var MAX_VALUE = Number.MAX_SAFE_INTEGER;
var LATENCY_BUCKETS = ["lt100", "100_249", "250_499", "500_999", "1000_1999", "2000_4999", "gte5000"];
var LATENCY_LABELS = {
  lt100: "<100 ms",
  "100_249": "100\u2013249 ms",
  "250_499": "250\u2013499 ms",
  "500_999": "500\u2013999 ms",
  "1000_1999": "1,000\u20131,999 ms",
  "2000_4999": "2,000\u20134,999 ms",
  gte5000: "\u22655,000 ms"
};
var STATUS_KEYS = [
  "2xx",
  "3xx",
  "400",
  "401",
  "403",
  "404",
  "408",
  "409",
  "422",
  "429",
  "500",
  "502",
  "503",
  "504",
  "other4xx",
  "other5xx",
  "other"
];
var NUMERIC_FIELDS = [
  "requests",
  "successes",
  "clientErrors",
  "serverErrors",
  "otherResponses",
  "rateLimited",
  "globalRateLimits",
  "sharedRateLimits",
  "transportErrors",
  "timeouts",
  "invalidPayloads",
  "authFailures",
  "forbiddenResponses",
  "notFoundResponses",
  "retries",
  "cacheHits",
  "requestBodyBytes",
  "responseBodyBytes",
  "latencyTotalMs",
  "latencyMaxMs",
  "retryAfterTotalMs",
  "retryAfterMaxMs"
];
function isRecord17(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord17, "isRecord");
function safeCount(value) {
  const number2 = Number(value);
  return Number.isFinite(number2) && number2 > 0 ? Math.min(MAX_COUNTER3, Math.floor(number2)) : 0;
}
__name(safeCount, "safeCount");
function safeValue(value) {
  const number2 = Number(value);
  return Number.isFinite(number2) && number2 >= 0 ? Math.min(MAX_VALUE, Math.floor(number2)) : 0;
}
__name(safeValue, "safeValue");
function vietnamDayKey(timestamp) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return values.year + "-" + values.month + "-" + values.day;
}
__name(vietnamDayKey, "vietnamDayKey");
function emptyService() {
  return {
    requests: 0,
    successes: 0,
    clientErrors: 0,
    serverErrors: 0,
    otherResponses: 0,
    rateLimited: 0,
    globalRateLimits: 0,
    sharedRateLimits: 0,
    transportErrors: 0,
    timeouts: 0,
    invalidPayloads: 0,
    authFailures: 0,
    forbiddenResponses: 0,
    notFoundResponses: 0,
    retries: 0,
    cacheHits: 0,
    requestBodyBytes: 0,
    responseBodyBytes: 0,
    latencyTotalMs: 0,
    latencyMaxMs: 0,
    retryAfterTotalMs: 0,
    retryAfterMaxMs: 0,
    rateLimitLimitLast: null,
    rateLimitRemainingLast: null,
    lastRequestAt: 0,
    statusCodes: Object.fromEntries(STATUS_KEYS.map((key) => [key, 0])),
    latencyBuckets: Object.fromEntries(LATENCY_BUCKETS.map((key) => [key, 0]))
  };
}
__name(emptyService, "emptyService");
function normalizeService(value) {
  const result = emptyService();
  if (!isRecord17(value)) return result;
  for (const field2 of NUMERIC_FIELDS) result[field2] = safeValue(value[field2]);
  result.rateLimitLimitLast = value.rateLimitLimitLast === null || value.rateLimitLimitLast === void 0 ? null : safeValue(value.rateLimitLimitLast);
  result.rateLimitRemainingLast = value.rateLimitRemainingLast === null || value.rateLimitRemainingLast === void 0 ? null : safeValue(value.rateLimitRemainingLast);
  result.lastRequestAt = safeValue(value.lastRequestAt);
  for (const key of STATUS_KEYS) result.statusCodes[key] = safeCount(value.statusCodes?.[key]);
  for (const key of LATENCY_BUCKETS) result.latencyBuckets[key] = safeCount(value.latencyBuckets?.[key]);
  return result;
}
__name(normalizeService, "normalizeService");
function increment2(current, amount = 1) {
  return Math.min(MAX_COUNTER3, safeCount(current) + safeCount(amount));
}
__name(increment2, "increment");
function latencyBucket(value) {
  if (value < 100) return "lt100";
  if (value < 250) return "100_249";
  if (value < 500) return "250_499";
  if (value < 1e3) return "500_999";
  if (value < 2e3) return "1000_1999";
  if (value < 5e3) return "2000_4999";
  return "gte5000";
}
__name(latencyBucket, "latencyBucket");
function statusBucket(statusCode) {
  const exact = String(statusCode);
  if (statusCode >= 200 && statusCode < 300) return "2xx";
  if (statusCode >= 300 && statusCode < 400) return "3xx";
  if (STATUS_KEYS.includes(exact)) return exact;
  if (statusCode >= 400 && statusCode < 500) return "other4xx";
  if (statusCode >= 500 && statusCode < 600) return "other5xx";
  return "other";
}
__name(statusBucket, "statusBucket");
function normalizeInput(input) {
  const service = String(input?.service || "").trim().toLowerCase();
  const kind = String(input?.kind || "request").trim().toLowerCase();
  if (!SERVICES.has(service) || !["request", "cache_hit"].includes(kind)) return null;
  return {
    service,
    kind,
    statusCode: Number.isInteger(Number(input?.statusCode)) && Number(input.statusCode) >= 100 && Number(input.statusCode) <= 599 ? Number(input.statusCode) : null,
    errorType: ["timeout", "network"].includes(String(input?.errorType || "")) ? String(input.errorType) : "",
    latencyMs: Math.min(6e5, safeValue(input?.latencyMs)),
    requestBodyBytes: safeValue(input?.requestBodyBytes),
    responseBodyBytes: safeValue(input?.responseBodyBytes),
    retryAfterMs: safeValue(input?.retryAfterMs),
    rateLimitScope: ["global", "shared", "route"].includes(String(input?.rateLimitScope || "")) ? String(input.rateLimitScope) : "",
    rateLimitLimit: input?.rateLimitLimit === null || input?.rateLimitLimit === void 0 ? null : safeValue(input.rateLimitLimit),
    rateLimitRemaining: input?.rateLimitRemaining === null || input?.rateLimitRemaining === void 0 ? null : safeValue(input.rateLimitRemaining),
    attempt: Math.max(1, Math.min(3, Math.floor(Number(input?.attempt) || 1))),
    invalidPayload: input?.invalidPayload === true
  };
}
__name(normalizeInput, "normalizeInput");
function updateDailyApiMetrics(previous, input, now = Date.now()) {
  const normalized = normalizeInput(input);
  if (!normalized) return null;
  const timestamp = Number.isFinite(Number(now)) && Number(now) >= 0 ? Number(now) : Date.now();
  const day = vietnamDayKey(timestamp);
  const source = isRecord17(previous) && previous.day === day ? previous : {};
  const services = {
    discord: normalizeService(source.services?.discord),
    coc: normalizeService(source.services?.coc)
  };
  const current = services[normalized.service];
  if (normalized.kind === "cache_hit") {
    current.cacheHits = increment2(current.cacheHits);
  } else {
    current.requests = increment2(current.requests);
    current.requestBodyBytes = safeValue(current.requestBodyBytes + normalized.requestBodyBytes);
    current.responseBodyBytes = safeValue(current.responseBodyBytes + normalized.responseBodyBytes);
    current.latencyTotalMs = safeValue(current.latencyTotalMs + normalized.latencyMs);
    current.latencyMaxMs = Math.max(current.latencyMaxMs, normalized.latencyMs);
    current.latencyBuckets[latencyBucket(normalized.latencyMs)] = increment2(current.latencyBuckets[latencyBucket(normalized.latencyMs)]);
    if (normalized.attempt > 1) current.retries = increment2(current.retries);
    if (normalized.invalidPayload) current.invalidPayloads = increment2(current.invalidPayloads);
    if (normalized.statusCode !== null) {
      const status = normalized.statusCode;
      current.statusCodes[statusBucket(status)] = increment2(current.statusCodes[statusBucket(status)]);
      if (status >= 200 && status < 300) current.successes = increment2(current.successes);
      else if (status >= 400 && status < 500) current.clientErrors = increment2(current.clientErrors);
      else if (status >= 500 && status < 600) current.serverErrors = increment2(current.serverErrors);
      else current.otherResponses = increment2(current.otherResponses);
      if (status === 401) current.authFailures = increment2(current.authFailures);
      if (status === 403) current.forbiddenResponses = increment2(current.forbiddenResponses);
      if (status === 404) current.notFoundResponses = increment2(current.notFoundResponses);
      if (status === 429) {
        current.rateLimited = increment2(current.rateLimited);
        if (normalized.rateLimitScope === "global") current.globalRateLimits = increment2(current.globalRateLimits);
        if (normalized.rateLimitScope === "shared") current.sharedRateLimits = increment2(current.sharedRateLimits);
        current.retryAfterTotalMs = safeValue(current.retryAfterTotalMs + normalized.retryAfterMs);
        current.retryAfterMaxMs = Math.max(current.retryAfterMaxMs, normalized.retryAfterMs);
      }
    }
    if (normalized.errorType) {
      current.transportErrors = increment2(current.transportErrors);
      if (normalized.errorType === "timeout") current.timeouts = increment2(current.timeouts);
    }
    if (normalized.rateLimitLimit !== null) current.rateLimitLimitLast = normalized.rateLimitLimit;
    if (normalized.rateLimitRemaining !== null) current.rateLimitRemainingLast = normalized.rateLimitRemaining;
    current.lastRequestAt = timestamp;
  }
  return { day, services, updatedAt: timestamp };
}
__name(updateDailyApiMetrics, "updateDailyApiMetrics");
function percentileBand(buckets, percentile, total) {
  if (!total) return null;
  const threshold = Math.max(1, Math.ceil(total * percentile));
  let count = 0;
  for (const key of LATENCY_BUCKETS) {
    count += safeCount(buckets[key]);
    if (count >= threshold) return LATENCY_LABELS[key];
  }
  return LATENCY_LABELS.gte5000;
}
__name(percentileBand, "percentileBand");
function formatService(value) {
  const service = normalizeService(value);
  const failures = service.clientErrors + service.serverErrors + service.transportErrors + service.invalidPayloads;
  const cacheableTotal = service.requests + service.cacheHits;
  return {
    ...service,
    failedRequests: failures,
    errorRatePercent: service.requests ? Number((failures / service.requests * 100).toFixed(2)) : 0,
    cacheHitRatePercent: cacheableTotal ? Number((service.cacheHits / cacheableTotal * 100).toFixed(2)) : 0,
    averageLatencyMs: service.requests ? Number((service.latencyTotalMs / service.requests).toFixed(2)) : null,
    latencyP50Band: percentileBand(service.latencyBuckets, 0.5, service.requests),
    latencyP95Band: percentileBand(service.latencyBuckets, 0.95, service.requests),
    retryAfterAverageMs: service.rateLimited ? Number((service.retryAfterTotalMs / service.rateLimited).toFixed(2)) : null
  };
}
__name(formatService, "formatService");
function addService(target, source) {
  const left = normalizeService(target);
  const right = normalizeService(source);
  for (const field2 of NUMERIC_FIELDS) {
    if (field2 === "latencyMaxMs" || field2 === "retryAfterMaxMs") continue;
    left[field2] = safeValue(left[field2] + right[field2]);
  }
  left.latencyMaxMs = Math.max(left.latencyMaxMs, right.latencyMaxMs);
  left.retryAfterMaxMs = Math.max(left.retryAfterMaxMs, right.retryAfterMaxMs);
  for (const key of STATUS_KEYS) left.statusCodes[key] = increment2(left.statusCodes[key], right.statusCodes[key]);
  for (const key of LATENCY_BUCKETS) left.latencyBuckets[key] = increment2(left.latencyBuckets[key], right.latencyBuckets[key]);
  if (right.lastRequestAt >= left.lastRequestAt) {
    if (right.lastRequestAt) {
      left.rateLimitLimitLast = right.rateLimitLimitLast;
      left.rateLimitRemainingLast = right.rateLimitRemainingLast;
      left.lastRequestAt = right.lastRequestAt;
    }
  }
  return left;
}
__name(addService, "addService");
function formatDaily(day, value) {
  const services = {
    discord: formatService(value?.services?.discord),
    coc: formatService(value?.services?.coc)
  };
  return {
    day,
    services,
    totals: formatService(addService(services.discord, services.coc)),
    errorDetailsExpired: Boolean(value?.apiErrorDetailsExpiredAt)
  };
}
__name(formatDaily, "formatDaily");
async function recordApiMetricStorage(storage, input, withLock, now = Date.now()) {
  const normalized = normalizeInput(input);
  if (!normalized) return null;
  if (typeof withLock !== "function") throw new TypeError("API metrics writes require a storage lock.");
  const timestamp = Number.isFinite(Number(now)) && Number(now) >= 0 ? Number(now) : Date.now();
  const day = vietnamDayKey(timestamp);
  const key = "api_metrics_daily:" + day;
  return withLock(async () => {
    const previous = await storage.get(key);
    const next = updateDailyApiMetrics(previous, normalized, timestamp);
    if (!next) return null;
    await storage.put({ [key]: next });
    return next;
  });
}
__name(recordApiMetricStorage, "recordApiMetricStorage");
async function readApiMetricsSummary(storage, days = 7, now = Date.now()) {
  const safeDays = Math.max(1, Math.min(30, Math.floor(Number(days) || 7)));
  const timestamp = Number.isFinite(Number(now)) && Number(now) >= 0 ? Number(now) : Date.now();
  const dayKeys = Array.from(
    { length: safeDays },
    (_, index) => vietnamDayKey(timestamp - (safeDays - index - 1) * DAY_MS2)
  );
  const storageKeys = dayKeys.map((day) => "api_metrics_daily:" + day);
  const stored = await storage.get(storageKeys);
  const daily = dayKeys.map((day, index) => {
    const value = stored instanceof Map ? stored.get(storageKeys[index]) : stored?.[storageKeys[index]];
    return formatDaily(day, isRecord17(value) && value.day === day ? value : null);
  });
  let discord2 = emptyService();
  let coc = emptyService();
  for (const item of daily) {
    discord2 = addService(discord2, item.services.discord);
    coc = addService(coc, item.services.coc);
  }
  const hasMetrics = discord2.requests + discord2.cacheHits + coc.requests + coc.cacheHits > 0;
  return {
    status: hasMetrics ? "ok" : "no_data",
    source: "durable_object_daily_aggregate",
    windowDays: safeDays,
    fromDay: dayKeys[0],
    toDay: dayKeys[dayKeys.length - 1],
    generatedAt: timestamp,
    services: { discord: formatService(discord2), coc: formatService(coc) },
    totals: formatService(addService(discord2, coc)),
    daily
  };
}
__name(readApiMetricsSummary, "readApiMetricsSummary");

// src/owner_dashboard_helpers.js
function isRecord18(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord18, "isRecord");
function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}
__name(number, "number");
function fmt(value, locale) {
  return Math.floor(number(value)).toLocaleString(locale === "vi" ? "vi-VN" : "en-GB");
}
__name(fmt, "fmt");
function fmtDecimal(value, locale) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toLocaleString(locale === "vi" ? "vi-VN" : "en-GB", { maximumFractionDigits: 2 }) : "\u2014";
}
__name(fmtDecimal, "fmtDecimal");
function bytes(value, locale) {
  if (value === null || value === void 0 || !Number.isFinite(Number(value)) || Number(value) < 0) return "\u2014";
  const amount = Number(value);
  if (amount < 1024) return fmt(amount, locale) + " B";
  const units = ["KB", "MB", "GB", "TB"];
  let current = amount / 1024;
  let unit = 0;
  while (current >= 1024 && unit < units.length - 1) {
    current /= 1024;
    unit++;
  }
  return current.toFixed(current >= 100 ? 0 : current >= 10 ? 1 : 2) + " " + units[unit];
}
__name(bytes, "bytes");
function fmtTime(value, locale) {
  const timestamp = Number(value);
  if (!Number.isFinite(timestamp) || timestamp <= 0 || timestamp > 864e13) return "\u2014";
  return new Date(timestamp).toLocaleString(locale === "vi" ? "vi-VN" : "en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
}
__name(fmtTime, "fmtTime");
var FREE_TIER_LIMITS = Object.freeze({
  workerRequestsPerDay: 1e5,
  workerCpuPerInvocationMs: 10,
  workerSubrequestsPerInvocation: 50,
  durableObjectRequestsPerDay: 1e5,
  durableObjectDurationGbSecondsPerDay: 13e3,
  sqliteRowsReadPerDay: 5e6,
  sqliteRowsWrittenPerDay: 1e5,
  sqliteStorageAccountBytes: 5e9,
  durableObjectMemoryBytes: 128 * 1024 * 1024
});
function optionalCounter(value) {
  if (value === null || value === void 0 || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}
__name(optionalCounter, "optionalCounter");
function quotaCountLine(label, current, limit, locale, { lowerBound = false, approximate = false, unit = "" } = {}) {
  const value = optionalCounter(current);
  const marker = approximate ? "\u2248" : lowerBound ? "\u2265" : "";
  const percent = value === null ? null : value / limit * 100;
  const valueText = value === null ? "\u2014" : marker + fmt(value, locale);
  const percentText = percent === null ? locale === "vi" ? "ch\u01B0a c\xF3 m\u1EABu" : "no sample" : marker + fmtDecimal(percent, locale) + "%";
  return label + ": " + valueText + " / " + fmt(limit, locale) + (unit ? " " + unit : "") + " \u2022 " + percentText;
}
__name(quotaCountLine, "quotaCountLine");
function quotaDecimalLine(label, current, limit, locale, unit, { approximate = false } = {}) {
  const value = optionalCounter(current);
  if (value === null) return label + ": \u2014 / " + fmtDecimal(limit, locale) + " " + unit + " (" + (locale === "vi" ? "ch\u01B0a c\xF3 m\u1EABu" : "no sample") + ")";
  const marker = approximate ? "\u2248" : "";
  const percent = value / limit * 100;
  return label + ": " + marker + fmtDecimal(value, locale) + " / " + fmtDecimal(limit, locale) + " " + unit + " \u2022 " + marker + fmtDecimal(percent, locale) + "%";
}
__name(quotaDecimalLine, "quotaDecimalLine");
function freeTierWorkerUsageLines(worker, locale) {
  const vi = locale === "vi";
  const workerReady = ["ok", "no_data"].includes(String(worker.status || ""));
  const accountRequests = workerReady ? optionalCounter(worker.accountRequestsTodayUtc) : null;
  const accountSubrequests = workerReady ? optionalCounter(worker.accountSubrequestsTodayUtc) : null;
  const averageSubrequests = accountRequests !== null && accountRequests > 0 && accountSubrequests !== null ? accountSubrequests / accountRequests : null;
  const cpuP99Ms = workerReady && optionalCounter(worker.accountCpuTimeP99Us) !== null ? Number(worker.accountCpuTimeP99Us) / 1e3 : null;
  return [
    quotaCountLine(
      vi ? "Requests to\xE0n t\xE0i kho\u1EA3n UTC h\xF4m nay" : "Account Worker requests UTC today",
      accountRequests,
      FREE_TIER_LIMITS.workerRequestsPerDay,
      locale,
      { approximate: true, unit: vi ? "l\u01B0\u1EE3t" : "requests" }
    ),
    quotaDecimalLine(
      vi ? "CPU P99 to\xE0n t\xE0i kho\u1EA3n / invocation" : "Account CPU P99 per invocation",
      cpuP99Ms,
      FREE_TIER_LIMITS.workerCpuPerInvocationMs,
      locale,
      "ms",
      { approximate: true }
    ),
    quotaDecimalLine(
      vi ? "Subrequests trung b\xECnh / invocation to\xE0n t\xE0i kho\u1EA3n" : "Account average subrequests / invocation",
      averageSubrequests,
      FREE_TIER_LIMITS.workerSubrequestsPerInvocation,
      locale,
      vi ? "l\u01B0\u1EE3t trung b\xECnh, kh\xF4ng ph\u1EA3i \u0111\u1EC9nh" : "per invocation (average, not peak)",
      { approximate: true }
    ),
    vi ? "CPU l\xE0 P99, subrequests l\xE0 trung b\xECnh; kh\xF4ng ph\u1EA3i gi\xE1 tr\u1ECB l\u1EDBn nh\u1EA5t c\u1EE7a t\u1EEBng invocation." : "CPU is P99 and subrequests are averaged; neither is the maximum for every invocation.",
    vi ? "S\u1ED1 li\u1EC7u Analytics to\xE0n t\xE0i kho\u1EA3n; c\xF3 th\u1EC3 tr\u1EC5 ho\u1EB7c \u0111\u01B0\u1EE3c l\u1EA5y m\u1EABu." : "Account-wide Analytics estimate; ingestion delay and sampling may apply."
  ];
}
__name(freeTierWorkerUsageLines, "freeTierWorkerUsageLines");
function freeTierDurableObjectUsageLines(storage, locale) {
  const vi = locale === "vi";
  const storageReady = ["ok", "partial", "no_data"].includes(String(storage.status || ""));
  const invocationRequests = storageReady ? optionalCounter(storage.accountRequestsTodayUtc) : null;
  const inboundWs = storageReady ? optionalCounter(storage.accountInboundWebsocketMessagesTodayUtc) : null;
  const billableRequestsEstimate = invocationRequests !== null && inboundWs !== null ? invocationRequests + Math.ceil(inboundWs / 20) : null;
  const lines = [
    quotaCountLine(
      vi ? "DO requests \u01B0\u1EDBc t\xEDnh UTC h\xF4m nay" : "Estimated DO billable requests UTC today",
      billableRequestsEstimate,
      FREE_TIER_LIMITS.durableObjectRequestsPerDay,
      locale,
      { approximate: true, unit: vi ? "l\u01B0\u1EE3t" : "requests" }
    ),
    quotaDecimalLine(
      vi ? "DO duration UTC h\xF4m nay" : "DO duration UTC today",
      storageReady ? storage.accountDurationGbSecondsTodayUtc : null,
      FREE_TIER_LIMITS.durableObjectDurationGbSecondsPerDay,
      locale,
      "GB-s",
      { approximate: true }
    ),
    quotaCountLine(
      vi ? "SQLite rows \u0111\u1ECDc to\xE0n t\xE0i kho\u1EA3n" : "Account SQLite rows read UTC today",
      storageReady ? storage.accountRowsReadTodayUtc : null,
      FREE_TIER_LIMITS.sqliteRowsReadPerDay,
      locale,
      { approximate: true, unit: "rows" }
    ),
    quotaCountLine(
      vi ? "SQLite rows ghi to\xE0n t\xE0i kho\u1EA3n" : "Account SQLite rows written UTC today",
      storageReady ? storage.accountRowsWrittenTodayUtc : null,
      FREE_TIER_LIMITS.sqliteRowsWrittenPerDay,
      locale,
      { approximate: true, unit: "rows" }
    )
  ];
  const accountStorage = storageReady ? optionalCounter(storage.accountStorageBytes) : null;
  lines.push(quotaCountLine(
    vi ? "SQLite storage to\xE0n t\xE0i kho\u1EA3n" : "Account SQLite stored data",
    accountStorage,
    FREE_TIER_LIMITS.sqliteStorageAccountBytes,
    locale,
    { approximate: true, unit: "B" }
  ));
  const memoryP99 = storageReady && optionalCounter(storage.accountMemoryUsageBytesP99Max24h) !== null ? Number(storage.accountMemoryUsageBytesP99Max24h) / (1024 * 1024) : null;
  lines.push(quotaDecimalLine(
    vi ? "Memory isolate P99 cao nh\u1EA5t 24h" : "Max account isolate memory P99 (24h)",
    memoryP99,
    FREE_TIER_LIMITS.durableObjectMemoryBytes / (1024 * 1024),
    locale,
    "MB",
    { approximate: true }
  ));
  if (inboundWs !== null) {
    lines.push((vi ? "WebSocket v\xE0o UTC h\xF4m nay" : "Inbound WebSocket messages UTC today") + ": " + fmt(inboundWs, locale) + (vi ? " \u2022 quy \u0111\u1ED5i kho\u1EA3ng 1 request/20 message" : " \u2022 estimated at 1 request per 20 messages"));
  }
  lines.push(vi ? "T\u1ED5ng h\u1EE3p m\u1ECDi Worker/DO namespace c\u1EE7a t\xE0i kho\u1EA3n. \u2248 l\xE0 \u01B0\u1EDBc t\xEDnh Analytics; x\xE1c nh\u1EADn h\xF3a \u0111\u01A1n t\u1EA1i Cloudflare Usage." : "All account Workers/DO namespaces. \u2248 is an Analytics estimate; confirm final billing in Cloudflare Usage.");
  lines.push(vi ? "Quota ng\xE0y reset 00:00 UTC (07:00 gi\u1EDD Vi\u1EC7t Nam)." : "Daily quotas reset at 00:00 UTC.");
  return lines;
}
__name(freeTierDurableObjectUsageLines, "freeTierDurableObjectUsageLines");
function topTags(source, locale) {
  const entries = Object.entries(isRecord18(source) ? source : {}).filter(([tag, count]) => /^#[0289PYLQGRJCUV]{3,15}$/.test(tag) && Number.isFinite(Number(count)) && Number(count) >= 0).sort((a, b) => Number(b[1]) - Number(a[1]) || a[0].localeCompare(b[0])).slice(0, 5);
  return entries.length ? entries.map((entry, index) => index + 1 + ". " + entry[0] + " \u2022 " + fmt(entry[1], locale)).join("\n") : locale === "vi" ? "Ch\u01B0a c\xF3 d\u1EEF li\u1EC7u" : "No data yet";
}
__name(topTags, "topTags");
function trackedClanLines(source, locale) {
  const rows = Array.isArray(source?.mostFollowedClans) ? source.mostFollowedClans.slice(0, 5) : [];
  return rows.length ? rows.map((item, index) => index + 1 + ". " + String(item.name || item.tag || (locale === "vi" ? "Bang h\u1ED9i" : "Clan")).slice(0, 54) + " (" + String(item.tag || "\u2014") + ") \u2022 " + fmt(item.activeSubscriptions, locale)).join("\n") : locale === "vi" ? "Ch\u01B0a c\xF3 Clan \u0111\u01B0\u1EE3c theo d\xF5i" : "No tracked clans yet";
}
__name(trackedClanLines, "trackedClanLines");
function statusLabel(status, locale) {
  const labels = locale === "vi" ? {
    ok: "\u0110\xE3 c\xF3 d\u1EEF li\u1EC7u",
    no_data: "Ch\u01B0a c\xF3 d\u1EEF li\u1EC7u",
    partial: "D\u1EEF li\u1EC7u m\u1ED9t ph\u1EA7n",
    not_configured: "Ch\u01B0a c\u1EA5u h\xECnh",
    invalid_config: "C\u1EA5u h\xECnh kh\xF4ng h\u1EE3p l\u1EC7",
    rate_limited: "B\u1ECB gi\u1EDBi h\u1EA1n truy v\u1EA5n",
    query_error: "L\u1ED7i truy v\u1EA5n",
    upstream_error: "L\u1ED7i m\xE1y ch\u1EE7",
    timeout: "H\u1EBFt th\u1EDDi gian ch\u1EDD",
    unavailable: "Kh\xF4ng kh\u1EA3 d\u1EE5ng"
  } : {
    ok: "Available",
    no_data: "No data yet",
    partial: "Partial data",
    not_configured: "Not configured",
    invalid_config: "Invalid configuration",
    rate_limited: "Rate limited",
    query_error: "Query error",
    upstream_error: "Upstream error",
    timeout: "Timed out",
    unavailable: "Unavailable"
  };
  return labels[String(status || "no_data")] || (locale === "vi" ? "Tr\u1EA1ng th\xE1i kh\xE1c" : String(status || "unknown"));
}
__name(statusLabel, "statusLabel");
function apiServiceField(service, label, locale) {
  const item = isRecord18(service) ? service : {};
  const lines = [
    (locale === "vi" ? "Y\xEAu c\u1EA7u" : "Requests") + ": " + fmt(item.requests, locale) + " \u2022 " + (locale === "vi" ? "Th\xE0nh c\xF4ng" : "Success") + ": " + fmt(item.successes, locale),
    (locale === "vi" ? "L\u1ED7i" : "Errors") + ": " + fmt(item.failedRequests, locale) + " (" + fmtDecimal(item.errorRatePercent, locale) + "%) \u2022 4xx/5xx: " + fmt(item.clientErrors, locale) + "/" + fmt(item.serverErrors, locale),
    "401/403/404: " + fmt(item.statusCodes?.["401"], locale) + "/" + fmt(item.statusCodes?.["403"], locale) + "/" + fmt(item.statusCodes?.["404"], locale) + " \u2022 429: " + fmt(item.rateLimited, locale) + " (" + (locale === "vi" ? "To\xE0n c\u1EE5c/Chia s\u1EBB: " : "Global/Shared: ") + fmt(item.globalRateLimits, locale) + "/" + fmt(item.sharedRateLimits, locale) + ")",
    (locale === "vi" ? "L\u1ED7i m\u1EA1ng" : "Network") + ": " + fmt(item.transportErrors, locale) + " \u2022 " + (locale === "vi" ? "H\u1EBFt th\u1EDDi gian" : "Timeout") + ": " + fmt(item.timeouts, locale) + " \u2022 " + (locale === "vi" ? "Th\u1EED l\u1EA1i" : "Retry") + ": " + fmt(item.retries, locale),
    (locale === "vi" ? "\u0110\u1ED9 tr\u1EC5 TB" : "Avg latency") + ": " + (item.averageLatencyMs === null ? "\u2014" : Math.round(number(item.averageLatencyMs)) + " ms") + " \u2022 P50: " + (item.latencyP50Band || "\u2014") + " \u2022 P95: " + (item.latencyP95Band || "\u2014"),
    (locale === "vi" ? "Byte g\u1EEDi/nh\u1EADn" : "Request/response bytes") + ": " + bytes(item.requestBodyBytes, locale) + " / " + bytes(item.responseBodyBytes, locale) + " \u2022 " + (locale === "vi" ? "L\u01B0\u1EE3t cache" : "Cache hits") + ": " + fmt(item.cacheHits, locale)
  ];
  return { name: label, value: lines.join("\n").slice(0, 1024), inline: false };
}
__name(apiServiceField, "apiServiceField");
function getOwnerDashboardDayKey(timestamp = Date.now()) {
  const value = Number.isFinite(Number(timestamp)) && Number(timestamp) >= 0 ? Number(timestamp) : Date.now();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(value));
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return fields.year + "-" + fields.month + "-" + fields.day;
}
__name(getOwnerDashboardDayKey, "getOwnerDashboardDayKey");
function buildOwnerDashboardEmbeds({
  locale = "vi",
  day = "",
  generatedAt = Date.now(),
  activitySummary = {},
  activityDaily = null,
  cocDaily = null,
  trackedSummary = {},
  apiSummary = {},
  workerMetrics = {},
  storageMetrics = {}
} = {}) {
  const language = String(locale || "vi").toLowerCase().startsWith("vi") ? "vi" : "en";
  const vi = language === "vi";
  const dailyActivity = isRecord18(activityDaily) ? activityDaily : {};
  const dailyCoc = isRecord18(cocDaily) ? cocDaily : {};
  const tracked = isRecord18(trackedSummary) ? trackedSummary : {};
  const worker = isRecord18(workerMetrics) ? workerMetrics : {};
  const storage = isRecord18(storageMetrics) ? storageMetrics : {};
  const api = isRecord18(apiSummary) ? apiSummary : {};
  const services = isRecord18(api.services) ? api.services : {};
  const popularActivity = Object.entries(isRecord18(dailyActivity.actions) ? dailyActivity.actions : {}).filter(([, count]) => Number.isFinite(Number(count)) && Number(count) > 0).sort((a, b) => Number(b[1]) - Number(a[1])).slice(0, 6).map((entry) => entry[0] + ": " + fmt(entry[1], language)).join("\n") || (vi ? "Ch\u01B0a c\xF3 d\u1EEF li\u1EC7u" : "No data yet");
  const overviewFields = [
    {
      name: vi ? "NG\u01AF\u1EDCI D\xD9NG \u0110\xC3 GHI NH\u1EACN" : "RECORDED USERS",
      value: (vi ? "T\xE0i kho\u1EA3n \u0111\xE3 d\xF9ng" : "Users recorded") + ": " + fmt(activitySummary.totalUsers, language) + "\n" + (vi ? "T\u1ED5ng l\u01B0\u1EE3t s\u1EED d\u1EE5ng" : "Total uses") + ": " + fmt(activitySummary.totalUses, language) + "\n" + (vi ? "Ho\u1EA1t \u0111\u1ED9ng 7 ng\xE0y" : "Active in 7 days") + ": " + fmt(activitySummary.activeLast7Days, language) + "\n" + (vi ? "L\u1EA7n d\xF9ng g\u1EA7n nh\u1EA5t" : "Last activity") + ": " + fmtTime(activitySummary.lastSeenAt, language),
      inline: false
    },
    {
      name: (vi ? "HO\u1EA0T \u0110\u1ED8NG H\xD4M NAY \u2022 " : "TODAY'S ACTIVITY \u2022 ") + (day || "\u2014"),
      value: (vi ? "T\u1ED5ng t\u01B0\u01A1ng t\xE1c" : "Interactions") + ": " + fmt(dailyActivity.totalInteractions, language) + " \u2022 " + (vi ? "Ng\u01B0\u1EDDi d\xF9ng duy nh\u1EA5t" : "Unique users") + ": " + fmt(dailyActivity.uniqueUsers, language) + "\n" + (vi ? "C\u1EADp nh\u1EADt" : "Updated") + ": " + fmtTime(dailyActivity.updatedAt, language) + "\n" + (vi ? "Thao t\xE1c ph\u1ED5 bi\u1EBFn" : "Top actions") + ":\n" + popularActivity,
      inline: false
    },
    {
      name: vi ? "T\u1ED4NG QUAN THEO D\xD5I CLAN HI\u1EC6N T\u1EA0I" : "CURRENT CLAN TRACKING",
      value: (vi ? "M\xE1y ch\u1EE7 c\xF3 theo d\xF5i" : "Servers tracking") + ": " + fmt(tracked.serversWithTracking, language) + "\n" + (vi ? "\u0110\u0103ng k\xFD \u0111ang ho\u1EA1t \u0111\u1ED9ng" : "Active subscriptions") + ": " + fmt(tracked.activeSubscriptions, language) + "\n" + (vi ? "Clan kh\xE1c nhau" : "Unique clans") + ": " + fmt(tracked.uniqueTrackedClans, language) + "\n" + (vi ? "Top Clan theo s\u1ED1 m\xE1y ch\u1EE7" : "Top clans by servers") + ":\n" + trackedClanLines(tracked, language),
      inline: false
    }
  ];
  const cocFields = [
    {
      name: vi ? "L\u01AF\u1EE2T TRA C\u1EE8U H\xD4M NAY" : "TODAY'S LOOKUPS",
      value: (vi ? "Player" : "Player lookups") + ": " + fmt(dailyCoc.playerLookups, language) + "\n" + (vi ? "Clan Tag" : "Clan Tag lookups") + ": " + fmt(dailyCoc.clanLookups, language) + "\n" + (vi ? "T\xECm t\xEAn Clan" : "Clan-name searches") + ": " + fmt(dailyCoc.clanNameSearches, language) + "\n" + (vi ? "Th\xEAm theo d\xF5i Clan" : "Tracking added") + ": " + fmt(dailyCoc.clanTrackingAdded, language) + "\n" + (vi ? "G\u1EE1 theo d\xF5i Clan" : "Tracking removed") + ": " + fmt(dailyCoc.clanTrackingRemoved, language),
      inline: false
    },
    { name: vi ? "PLAYER TAG \u0110\u01AF\u1EE2C TRA C\u1EE8U PH\u1ED4 BI\u1EBEN" : "POPULAR PLAYER TAGS", value: topTags(dailyCoc.popularPlayerTags, language), inline: false },
    { name: vi ? "CLAN TAG \u0110\u01AF\u1EE2C TRA C\u1EE8U PH\u1ED4 BI\u1EBEN" : "POPULAR CLAN TAGS", value: topTags(dailyCoc.popularClanTags, language), inline: false },
    { name: vi ? "CLAN \u0110\u01AF\u1EE2C THEO D\xD5I PH\u1ED4 BI\u1EBEN" : "MOST FOLLOWED CLANS", value: topTags(dailyCoc.popularTrackedClans, language), inline: false },
    {
      name: vi ? "\u0110\u1ED8 CH\xCDNH X\xC1C" : "ESTIMATE NOTE",
      value: dailyCoc.popularTagsMayBeEstimated ? vi ? "Danh s\xE1ch Tag \u0111\xE3 ch\u1EA1m gi\u1EDBi h\u1EA1n 100 m\u1EE5c/ng\xE0y; s\u1ED1 l\u01B0\u1EE3ng c\xF3 th\u1EC3 l\xE0 \u01B0\u1EDBc l\u01B0\u1EE3ng." : "A tag list reached the 100-item daily cap; counts may be estimates." : vi ? "Danh s\xE1ch Tag ch\u01B0a ch\u1EA1m gi\u1EDBi h\u1EA1n 100 m\u1EE5c/ng\xE0y." : "Tag lists have not reached the 100-item daily cap.",
      inline: false
    }
  ];
  const apiErrorDetailsExpired = Array.isArray(api.daily) && api.daily.some((item) => item?.errorDetailsExpired === true);
  const apiFields = [
    apiServiceField(services.discord, "DISCORD REST \u2022 " + (api.windowDays || 7) + (vi ? " NG\xC0Y" : " DAYS"), language),
    apiServiceField(services.coc, "CLASH OF CLANS API \u2022 " + (api.windowDays || 7) + (vi ? " NG\xC0Y" : " DAYS"), language),
    {
      name: vi ? "T\u1ED4NG H\u1EE2P" : "COMBINED TOTAL",
      value: (vi ? "Request m\u1EA1ng" : "Network requests") + ": " + fmt(api.totals?.requests, language) + " \u2022 " + (vi ? "L\u1ED7i" : "Failures") + ": " + fmt(api.totals?.failedRequests, language) + " \u2022 429: " + fmt(api.totals?.rateLimited, language) + "\n" + (vi ? "Byte ph\u1EA3n h\u1ED3i" : "Response bytes") + ": " + bytes(api.totals?.responseBodyBytes, language) + " \u2022 " + (vi ? "L\u1EA7n truy c\u1EADp cache" : "Cache hits") + ": " + fmt(api.totals?.cacheHits, language),
      inline: false
    },
    {
      name: vi ? "GHI CH\xDA" : "NOTE",
      value: api.status === "no_data" ? vi ? "Ch\u01B0a c\xF3 request \u0111\u01B0\u1EE3c ghi nh\u1EADn k\u1EC3 t\u1EEB khi phi\xEAn b\u1EA3n c\xF3 API Monitoring \u0111\u01B0\u1EE3c tri\u1EC3n khai." : "No API requests recorded since API Monitoring is deployed." : apiErrorDetailsExpired ? vi ? "C\xE1c b\u1ED9 \u0111\u1EBFm l\u1ED7i chi ti\u1EBFt \u0111\xE3 h\u1EBFt h\u1EA1n sau 14 ng\xE0y; t\u1ED5ng request, th\xE0nh c\xF4ng, byte v\xE0 \u0111\u1ED9 tr\u1EC5 v\u1EABn \u0111\u01B0\u1EE3c gi\u1EEF trong 90 ng\xE0y." : "Detailed error counters expired after 14 days; request, success, byte and latency aggregates remain for 90 days." : vi ? "Request l\xE0 t\u1EEBng l\u01B0\u1EE3t g\u1EEDi m\u1EA1ng th\u1EADt, bao g\u1ED3m c\u1EA3 l\u1EA7n th\u1EED l\u1EA1i. Cache hit \u0111\u01B0\u1EE3c th\u1ED1ng k\xEA ri\xEAng." : "Requests are actual network attempts, including retries. Cache hits are counted separately.",
      inline: false
    }
  ];
  const workerLines = worker.status === "ok" || worker.status === "no_data" ? [
    (vi ? "Y\xEAu c\u1EA7u" : "Requests") + ": " + fmt(worker.requests, language) + " \u2022 " + (vi ? "L\u1ED7i runtime" : "Runtime errors") + ": " + fmt(worker.errors, language) + " (" + fmtDecimal(worker.errorRate, language) + "%)",
    (vi ? "Y\xEAu c\u1EA7u ph\u1EE5" : "Subrequests") + ": " + fmt(worker.subrequests, language) + " \u2022 CPU: " + (number(worker.cpuTimeUs) / 1e3).toFixed(1) + " ms",
    "CPU P50: " + (worker.cpuTimeP50 === null ? "\u2014" : (number(worker.cpuTimeP50) / 1e3).toFixed(1) + " ms") + " \u2022 P99: " + (worker.cpuTimeP99 === null ? "\u2014" : (number(worker.cpuTimeP99) / 1e3).toFixed(1) + " ms"),
    (vi ? "Byte ph\u1EA3n h\u1ED3i" : "Response bytes") + ": " + bytes(worker.responseBodyBytes, language)
  ].join("\n") : statusLabel(worker.status, language) + (worker.error ? "\n" + (vi ? "Kh\xF4ng th\u1EC3 t\u1EA3i s\u1ED1 li\u1EC7u Worker." : String(worker.error).slice(0, 170)) : "");
  const storageLines = storage.status === "ok" || storage.status === "partial" ? [
    (storage.primaryObjectDatabaseSizeExact ? vi ? "Dung l\u01B0\u1EE3ng SQLite object ch\xEDnh (\u0111o ch\xEDnh x\xE1c)" : "Primary object SQLite size (exact)" : vi ? "Dung l\u01B0\u1EE3ng hi\u1EC7n t\u1EA1i" : "Current storage") + ": " + bytes(storage.storageBytes, language),
    ...storage.storageLimitBytes !== null && storage.storageLimitBytes !== void 0 ? [
      (vi ? "H\u1EA1n m\u1EE9c c\u1EA5u h\xECnh" : "Configured limit") + ": " + bytes(storage.storageLimitBytes, language) + " \u2022 " + (vi ? "\u0110\xE3 d\xF9ng" : "Used") + ": " + (storage.usagePercent === null || storage.usagePercent === void 0 ? "\u2014" : fmtDecimal(storage.usagePercent, language) + "%") + " \u2022 " + (vi ? "C\xF2n l\u1EA1i" : "Remaining") + ": " + bytes(storage.remainingBytes, language)
    ] : [],
    (vi ? "T\u0103ng/gi\u1EA3m 24 gi\u1EDD" : "24h growth") + ": " + (storage.growthBytes24h === null ? "\u2014" : (Number(storage.growthBytes24h) > 0 ? "+" : "") + bytes(Math.abs(Number(storage.growthBytes24h)), language) + (storage.growthPercent24h === null || storage.growthPercent24h === void 0 ? "" : " (" + fmtDecimal(storage.growthPercent24h, language) + "%)")),
    (vi ? "SQLite rows \u0111\u1ECDc/ghi" : "SQLite rows read/written") + ": " + (storage.rowsRead24h === null ? "\u2014" : fmt(storage.rowsRead24h, language)) + " / " + (storage.rowsWritten24h === null ? "\u2014" : fmt(storage.rowsWritten24h, language)),
    (vi ? "Storage units \u0111\u1ECDc/ghi" : "Storage read/write units") + ": " + (storage.storageReadUnits24h === null ? "\u2014" : fmt(storage.storageReadUnits24h, language)) + " / " + (storage.storageWriteUnits24h === null ? "\u2014" : fmt(storage.storageWriteUnits24h, language)),
    (vi ? "X\xF3a" : "Deletes") + ": " + (storage.storageDeletes24h === null ? "\u2014" : fmt(storage.storageDeletes24h, language)) + " \u2022 " + (vi ? "M\u1EABu dung l\u01B0\u1EE3ng" : "Size samples") + ": " + fmt(storage.storageSampleCount, language),
    ...storage.metricsNote ? [(vi ? "Ghi ch\xFA" : "Note") + ": " + String(storage.metricsNote).slice(0, 240)] : [],
    ...storage.error ? [(vi ? "L\u1ED7i Analytics" : "Analytics error") + ": " + String(storage.error).slice(0, 160)] : []
  ].join("\n") : statusLabel(storage.status, language) + (storage.error ? "\n" + (vi ? "Kh\xF4ng th\u1EC3 t\u1EA3i s\u1ED1 li\u1EC7u Storage." : String(storage.error).slice(0, 170)) : "");
  const cloudflareFields = [
    { name: vi ? "WORKER \u2022 24 GI\u1EDC" : "WORKER \u2022 24 HOURS", value: ((vi ? "Tr\u1EA1ng th\xE1i: " : "Status: ") + statusLabel(worker.status, language) + "\n" + workerLines).slice(0, 1024), inline: false },
    { name: vi ? "DURABLE OBJECT \u2022 24 GI\u1EDC" : "DURABLE OBJECT \u2022 24 HOURS", value: ((vi ? "Tr\u1EA1ng th\xE1i: " : "Status: ") + statusLabel(storage.status, language) + "\n" + storageLines).slice(0, 1024), inline: false },
    { name: vi ? "WORKER \u2022 H\u1EA0N M\u1EE8C FREE" : "WORKER \u2022 FREE QUOTAS", value: freeTierWorkerUsageLines(worker, language).join("\n").slice(0, 1024), inline: false },
    { name: vi ? "DURABLE OBJECT / SQLITE \u2022 H\u1EA0N M\u1EE8C FREE" : "DURABLE OBJECT / SQLITE \u2022 FREE QUOTAS", value: freeTierDurableObjectUsageLines(storage, language).join("\n").slice(0, 1024), inline: false },
    { name: vi ? "C\u1EACP NH\u1EACT L\xDAC" : "GENERATED AT", value: fmtTime(generatedAt, language), inline: true }
  ];
  return [
    {
      title: vi ? "B\u1EA2NG \u0110I\u1EC0U KHI\u1EC2N CH\u1EE6 BOT \u2022 T\u1ED4NG QUAN" : "BOT OWNER DASHBOARD \u2022 OVERVIEW",
      description: vi ? "Th\u1ED1ng k\xEA t\u1ED5ng h\u1EE3p ho\u1EA1t \u0111\u1ED9ng, ng\u01B0\u1EDDi d\xF9ng v\xE0 theo d\xF5i Clan. Th\u1EDDi gian theo gi\u1EDD Vi\u1EC7t Nam (UTC+7)." : "Aggregate activity, user and Clan-tracking metrics. Times use Vietnam time (UTC+7).",
      color: 3900064,
      fields: overviewFields
    },
    {
      title: vi ? "PLAYER / CLAN \u2022 TH\u1ED0NG K\xCA" : "PLAYER / CLAN \u2022 ANALYTICS",
      description: vi ? "Th\u1ED1ng k\xEA Tag l\xE0 d\u1EEF li\u1EC7u t\u1ED5ng h\u1EE3p theo ng\xE0y, kh\xF4ng li\xEAn k\u1EBFt v\u1EDBi t\xE0i kho\u1EA3n Discord c\u1EE5 th\u1EC3." : "Tag metrics are daily aggregates and are not linked to individual Discord accounts.",
      color: 3900064,
      fields: cocFields
    },
    {
      title: vi ? "API MONITORING \u2022 7 NG\xC0Y" : "API MONITORING \u2022 7 DAYS",
      description: vi ? "Th\u1ED1ng k\xEA API Discord REST v\xE0 Clash of Clans. L\u1ED7i runtime Worker \u0111\u01B0\u1EE3c t\xE1ch ri\xEAng." : "Discord REST and Clash of Clans API telemetry. Worker runtime errors are separate.",
      color: 3900064,
      fields: apiFields
    },
    {
      title: vi ? "CLOUDFLARE \u2022 WORKER / STORAGE" : "CLOUDFLARE \u2022 WORKER / STORAGE",
      description: vi ? "D\u1EEF li\u1EC7u n\u1EC1n t\u1EA3ng trong 24 gi\u1EDD g\u1EA7n nh\u1EA5t; dung l\u01B0\u1EE3ng \u0111\u1EC3 tr\u1ED1ng n\u1EBFu Cloudflare ch\u01B0a tr\u1EA3 m\u1EABu." : "Platform metrics for the last 24 hours; storage size remains unknown when Cloudflare has no sample.",
      color: 3900064,
      fields: cloudflareFields
    }
  ];
}
__name(buildOwnerDashboardEmbeds, "buildOwnerDashboardEmbeds");

// src/resource_alerts.js
var THRESHOLDS = Object.freeze([50, 70, 85, 95, 100]);
var ALLOWED_METRICS = /* @__PURE__ */ new Set([
  "do_storage_bytes",
  "worker_requests_24h",
  "worker_cpu_time_24h",
  "do_storage_read_units_24h",
  "do_storage_write_units_24h"
]);
var MAX_ATTEMPTS = 8;
var BASE_RETRY_MS = 6e4;
var MAX_RETRY_MS = 30 * 6e4;
function safeNumber3(value) {
  if (value === null || value === void 0 || value === "") return null;
  const number2 = Number(value);
  return Number.isFinite(number2) && number2 >= 0 ? number2 : null;
}
__name(safeNumber3, "safeNumber");
function positiveLimit(value) {
  const number2 = safeNumber3(value);
  return number2 !== null && number2 > 0 ? number2 : null;
}
__name(positiveLimit, "positiveLimit");
function buildResourceAlertConfiguration({ channelId = "", limits = {}, apiTokenConfigured = false } = {}) {
  const limitKeys = [
    "doStorageBytes",
    "workerRequests24h",
    "workerCpuTimeUs24h",
    "doReadUnits24h",
    "doWriteUnits24h"
  ];
  const configuredTargets = limitKeys.filter((key) => positiveLimit(limits[key]) !== null);
  const channelConfigured = /^\d{16,22}$/.test(String(channelId || "").trim());
  return {
    channelConfigured,
    apiTokenConfigured: apiTokenConfigured === true,
    configuredTargetCount: configuredTargets.length,
    totalTargets: limitKeys.length,
    enabled: channelConfigured && apiTokenConfigured === true && configuredTargets.length > 0,
    thresholds: [...THRESHOLDS]
  };
}
__name(buildResourceAlertConfiguration, "buildResourceAlertConfiguration");
function currentTier(percent) {
  let result = 0;
  for (const threshold of THRESHOLDS) {
    if (percent >= threshold) result = threshold;
  }
  return result;
}
__name(currentTier, "currentTier");
function sanitizeUsageMetrics(metrics) {
  const result = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of Array.isArray(metrics) ? metrics : []) {
    const key = String(item?.key || "");
    if (!ALLOWED_METRICS.has(key) || seen.has(key)) continue;
    const currentValue = safeNumber3(item.currentValue);
    const limit = positiveLimit(item.limit);
    const usagePercent = safeNumber3(item.usagePercent);
    if (currentValue === null || limit === null || usagePercent === null) continue;
    seen.add(key);
    result.push({
      key,
      label: String(item.label || key).slice(0, 100),
      currentValue,
      limit,
      unit: String(item.unit || "").slice(0, 16),
      usagePercent: Number(usagePercent.toFixed(2))
    });
  }
  return result;
}
__name(sanitizeUsageMetrics, "sanitizeUsageMetrics");
function normalizeState(value) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const rawLevels = source.levels && typeof source.levels === "object" && !Array.isArray(source.levels) ? source.levels : {};
  const levels = {};
  for (const key of ALLOWED_METRICS) {
    const raw = Number(rawLevels[key]?.level);
    levels[key] = {
      level: THRESHOLDS.includes(raw) ? raw : 0,
      lastAlertAt: safeNumber3(rawLevels[key]?.lastAlertAt) || 0
    };
  }
  let pending = null;
  const rawPending = source.pending;
  if (rawPending && typeof rawPending === "object" && !Array.isArray(rawPending) && typeof rawPending.id === "string" && Array.isArray(rawPending.alerts)) {
    const alerts = sanitizeUsageMetrics(rawPending.alerts).map((item) => ({
      ...item,
      level: THRESHOLDS.includes(Number(rawPending.alerts.find((x) => x?.key === item.key)?.level)) ? Number(rawPending.alerts.find((x) => x?.key === item.key).level) : currentTier(item.usagePercent)
    }));
    if (alerts.length) {
      pending = {
        id: rawPending.id.slice(0, 80),
        createdAt: safeNumber3(rawPending.createdAt) || 0,
        claimUntil: safeNumber3(rawPending.claimUntil) || 0,
        nextAttemptAt: safeNumber3(rawPending.nextAttemptAt) || 0,
        attempts: Math.max(1, Math.min(MAX_ATTEMPTS, Math.floor(Number(rawPending.attempts) || 1))),
        alerts
      };
    }
  }
  return { version: 1, levels, pending };
}
__name(normalizeState, "normalizeState");
function prepareResourceAlertBatch(previousState, rawMetrics, now = Date.now(), leaseMs = 9e4) {
  const timestamp = safeNumber3(now) ?? Date.now();
  const state = normalizeState(previousState);
  if (state.pending) {
    if (state.pending.claimUntil > timestamp || state.pending.nextAttemptAt > timestamp) {
      return { state, batch: null, changed: false };
    }
    state.pending.attempts = Math.min(MAX_ATTEMPTS, state.pending.attempts + 1);
    state.pending.claimUntil = timestamp + Math.max(1e4, Math.min(5 * 6e4, safeNumber3(leaseMs) || 9e4));
    state.pending.nextAttemptAt = 0;
    return { state, batch: { ...state.pending }, changed: true };
  }
  const metrics = sanitizeUsageMetrics(rawMetrics);
  const alerts = [];
  let changed = false;
  for (const metric of metrics) {
    const previousLevel = state.levels[metric.key].level;
    const observedLevel = currentTier(metric.usagePercent);
    if (observedLevel < previousLevel && metric.usagePercent <= previousLevel - 5) {
      state.levels[metric.key] = { ...state.levels[metric.key], level: observedLevel };
      changed = true;
    } else if (observedLevel > previousLevel) {
      alerts.push({ ...metric, level: observedLevel });
    }
  }
  if (!alerts.length) return { state, batch: null, changed };
  const pending = {
    id: "resource-alert-" + Math.floor(timestamp).toString(36),
    createdAt: timestamp,
    claimUntil: timestamp + Math.max(1e4, Math.min(5 * 6e4, safeNumber3(leaseMs) || 9e4)),
    nextAttemptAt: 0,
    attempts: 1,
    alerts
  };
  state.pending = pending;
  return { state, batch: { ...pending }, changed: true };
}
__name(prepareResourceAlertBatch, "prepareResourceAlertBatch");
function completeResourceAlertBatch(previousState, batchId, sent, now = Date.now()) {
  const timestamp = safeNumber3(now) ?? Date.now();
  const state = normalizeState(previousState);
  if (!state.pending || state.pending.id !== String(batchId || "")) {
    return { state, completed: false };
  }
  if (sent === true) {
    for (const alert of state.pending.alerts) {
      state.levels[alert.key] = { level: alert.level, lastAlertAt: timestamp };
    }
    state.pending = null;
    return { state, completed: true };
  }
  const attempts = state.pending.attempts;
  const retryDelay = Math.min(MAX_RETRY_MS, BASE_RETRY_MS * 2 ** Math.min(5, attempts - 1));
  state.pending.claimUntil = 0;
  state.pending.nextAttemptAt = timestamp + retryDelay;
  return { state, completed: false, retryAt: state.pending.nextAttemptAt };
}
__name(completeResourceAlertBatch, "completeResourceAlertBatch");
var RESOURCE_METRIC_LABELS = Object.freeze({
  do_storage_bytes: ["Dung l\u01B0\u1EE3ng SQLite c\u1EE7a Durable Object", "Durable Object SQLite storage"],
  worker_requests_24h: ["L\u01B0\u1EE3t y\xEAu c\u1EA7u Cloudflare Worker (24 gi\u1EDD)", "Cloudflare Worker requests (24h)"],
  worker_cpu_time_24h: ["Th\u1EDDi gian CPU Cloudflare Worker (24 gi\u1EDD)", "Cloudflare Worker CPU time (24h)"],
  do_storage_read_units_24h: ["Số hàng SQLite Durable Object đọc (ngày UTC)", "SQLite Durable Object rows read (UTC day)"],
  do_storage_write_units_24h: ["Số hàng SQLite Durable Object ghi (ngày UTC)", "SQLite Durable Object rows written (UTC day)"],
});

// src/diagnostics_helpers.js
var DIAGNOSTIC_TASK_NAMES = Object.freeze([
  "gateway",
  "recovery",
  "commands",
  "coc-api",
  "tracked-clans",
  "tracked-players",
  "change-notification-delivery",
  "tracked-player-history-retention",
  "tracked-clan-history-retention",
  "resource-alerts",
  "retention-cleanup",
  "user-activity-retention"
]);
var EXPECTED_TASKS = new Set(DIAGNOSTIC_TASK_NAMES);
function safeTimestamp3(value, now) {
  const timestamp = Number(value);
  return Number.isFinite(timestamp) && timestamp > 0 && timestamp <= now + 6e4 ? timestamp : 0;
}
__name(safeTimestamp3, "safeTimestamp");
function statusValue(value) {
  return ["ok", "warning", "error"].includes(String(value || "")) ? String(value) : "pending";
}
__name(statusValue, "statusValue");
function buildDiagnosticsHealth(input = {}, now = Date.now()) {
  const referenceTime = Number.isFinite(Number(now)) && Number(now) >= 0 ? Number(now) : Date.now();
  const checks = {};
  const add = /* @__PURE__ */ __name((name, state) => {
    checks[name] = statusValue(state);
  }, "add");
  add("worker", input.workerConfigured === true && input.apiTokenConfigured === true ? "ok" : "error");
  add("storage", input.storageAvailable === true ? "ok" : "error");
  add("gateway", input.gatewayStatus?.online === true ? "ok" : "error");
  add("apiLive", input.apiLive === true ? "ok" : "error");
  add("commands", input.commandsAvailable === true ? "ok" : "error");
  const lastAckAt = safeTimestamp3(input.gatewayStatus?.lastAckAt, referenceTime);
  const gatewayAckAgeMs = lastAckAt ? Math.max(0, referenceTime - lastAckAt) : null;
  add("gatewayAck", input.gatewayStatus?.online !== true ? "pending" : gatewayAckAgeMs !== null && gatewayAckAgeMs <= 12e4 ? "ok" : "warning");
  const apiCheckState = String(input.apiCheck?.state || "");
  add("apiScheduled", apiCheckState === "ok" ? "ok" : "warning");
  const rawTasks = input.scheduledTasks && typeof input.scheduledTasks === "object" && !Array.isArray(input.scheduledTasks) ? input.scheduledTasks : {};
  const tasks = {};
  let latestTaskAt = 0;
  for (const name of DIAGNOSTIC_TASK_NAMES) {
    const raw = rawTasks[name];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      tasks[name] = { state: "pending", startedAt: 0, finishedAt: 0, durationMs: null, error: "" };
      continue;
    }
    const startedAt = safeTimestamp3(raw.startedAt, referenceTime);
    const finishedAt = safeTimestamp3(raw.finishedAt, referenceTime);
    const rawState = statusValue(raw.state);
    const ageMs = finishedAt ? Math.max(0, referenceTime - finishedAt) : null;
    let state = rawState;
    if (state === "ok" && (ageMs === null || ageMs > 18e4)) state = "warning";
    if (state === "error") state = "warning";
    if (state === "pending") state = "pending";
    const duration = Number(raw.durationMs);
    tasks[name] = {
      state,
      startedAt,
      finishedAt,
      durationMs: Number.isFinite(duration) && duration >= 0 ? Math.min(6e5, Math.floor(duration)) : null,
      error: String(raw.error || "").replace(/(?:Bearer\s+|(?:token|authorization)\s*[:=]\s*)[^\s,"]+/gi, "[REDACTED]").slice(0, 180)
    };
    if (finishedAt > latestTaskAt) latestTaskAt = finishedAt;
  }
  add("scheduledTasks", Object.values(tasks).every((task) => task.state === "ok") ? "ok" : "warning");
  const cronAgeMs = latestTaskAt ? Math.max(0, referenceTime - latestTaskAt) : null;
  add("cron", cronAgeMs !== null && cronAgeMs <= 18e4 ? "ok" : "warning");
  if (input.commandsRegistered !== true && checks.commands === "ok") add("commandRegistration", "warning");
  else add("commandRegistration", input.commandsRegistered === true ? "ok" : "pending");
  const values = Object.values(checks);
  const overall = values.includes("error") ? "error" : values.some((value) => value === "warning" || value === "pending") ? "warning" : "ok";
  return {
    overall,
    checks,
    gatewayAckAgeMs,
    cronAgeMs,
    latestTaskAt,
    tasks
  };
}
__name(buildDiagnosticsHealth, "buildDiagnosticsHealth");

// src/retention_cleanup.js
var DAY_MS3 = 24 * 60 * 60 * 1e3;
var METRIC_RETENTION_DAYS = 90;
var ERROR_RETENTION_DAYS = 14;
var DEFAULT_BATCH_SIZE = 32;
var DAILY_PREFIXES = Object.freeze([
  "activity_daily:",
  "coc_metrics_daily:",
  "api_metrics_daily:"
]);
var API_PREFIX = "api_metrics_daily:";
var DAY_PATTERN3 = /^\d{4}-\d{2}-\d{2}$/;
var ERROR_COUNTERS = Object.freeze([
  "clientErrors",
  "serverErrors",
  "otherResponses",
  "rateLimited",
  "globalRateLimits",
  "sharedRateLimits",
  "transportErrors",
  "timeouts",
  "invalidPayloads",
  "authFailures",
  "forbiddenResponses",
  "notFoundResponses",
  "retries",
  "retryAfterTotalMs",
  "retryAfterMaxMs"
]);
var ERROR_STATUS_KEYS = Object.freeze([
  "400",
  "401",
  "403",
  "404",
  "408",
  "409",
  "422",
  "429",
  "500",
  "502",
  "503",
  "504",
  "other4xx",
  "other5xx",
  "other"
]);
var RETAINED_STATUS_KEYS = /* @__PURE__ */ new Set(["2xx", "3xx"]);
var TASK_NAMES = Object.freeze([
  "gateway",
  "recovery",
  "commands",
  "coc-api",
  "tracked-clans",
  "tracked-players",
  "tracked-player-history-retention",
  "tracked-clan-history-retention",
  "resource-alerts",
  "retention-cleanup",
  "user-activity-retention"
]);
var CACHE_KEYS = Object.freeze([
  "worker_metrics_cache",
  "do_storage_metrics_cache"
]);
function isRecord19(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
__name(isRecord19, "isRecord");
function safeTimestamp4(value, fallback = 0) {
  const number2 = Number(value);
  return Number.isFinite(number2) && number2 >= 0 ? number2 : fallback;
}
__name(safeTimestamp4, "safeTimestamp");
function getVietnamRetentionCutoffs(now = Date.now()) {
  const timestamp = Number.isFinite(Number(now)) && Number(now) >= 0 ? Number(now) : Date.now();
  const dayKey = /* @__PURE__ */ __name((value) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(new Date(value));
    const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return fields.year + "-" + fields.month + "-" + fields.day;
  }, "dayKey");
  return {
    today: dayKey(timestamp),
    metricsBeforeDay: dayKey(timestamp - (METRIC_RETENTION_DAYS - 1) * DAY_MS3),
    errorsBeforeDay: dayKey(timestamp - (ERROR_RETENTION_DAYS - 1) * DAY_MS3)
  };
}
__name(getVietnamRetentionCutoffs, "getVietnamRetentionCutoffs");
function expireApiErrorDetails(value, expiredAt = Date.now()) {
  if (!isRecord19(value) || value.apiErrorDetailsExpiredAt) return value;
  const source = value.services && typeof value.services === "object" && !Array.isArray(value.services) ? value.services : null;
  if (!source) return value;
  const services = {};
  for (const name of ["discord", "coc"]) {
    const raw = source[name];
    if (!isRecord19(raw)) continue;
    const next = { ...raw };
    for (const field2 of ERROR_COUNTERS) {
      if (Object.prototype.hasOwnProperty.call(next, field2)) next[field2] = 0;
    }
    if (isRecord19(next.statusCodes)) {
      const statusCodes = { ...next.statusCodes };
      for (const key of ERROR_STATUS_KEYS) {
        if (Object.prototype.hasOwnProperty.call(statusCodes, key)) statusCodes[key] = 0;
      }
      for (const key of Object.keys(statusCodes)) {
        if (!RETAINED_STATUS_KEYS.has(key) && !ERROR_STATUS_KEYS.includes(key)) statusCodes[key] = 0;
      }
      next.statusCodes = statusCodes;
    }
    if (Object.prototype.hasOwnProperty.call(next, "rateLimitLimitLast")) next.rateLimitLimitLast = null;
    if (Object.prototype.hasOwnProperty.call(next, "rateLimitRemainingLast")) next.rateLimitRemainingLast = null;
    services[name] = next;
  }
  return {
    ...value,
    services,
    apiErrorDetailsExpiredAt: safeTimestamp4(expiredAt, Date.now())
  };
}
__name(expireApiErrorDetails, "expireApiErrorDetails");
async function pruneDailyPrefix(storage, prefix, cutoffDay, batchSize) {
  const listed = await storage.list({
    prefix,
    end: prefix + cutoffDay,
    limit: batchSize
  });
  const entries = listed instanceof Map ? [...listed.entries()] : [];
  const keys = entries.map(([key]) => String(key)).filter((key) => {
    if (!key.startsWith(prefix)) return false;
    const day = key.slice(prefix.length);
    return DAY_PATTERN3.test(day) && day < cutoffDay;
  });
  const deleted = keys.length ? await storage.delete(keys) : 0;
  return {
    deleted: Number(deleted) || 0,
    hasMore: entries.length >= batchSize
  };
}
__name(pruneDailyPrefix, "pruneDailyPrefix");
async function scrubOldApiErrors(storage, cutoffs, cursor, batchSize, now) {
  const options = {
    prefix: API_PREFIX,
    end: API_PREFIX + cutoffs.errorsBeforeDay,
    limit: batchSize,
    ...cursor ? { startAfter: cursor } : { start: API_PREFIX + cutoffs.metricsBeforeDay }
  };
  const listed = await storage.list(options);
  const entries = listed instanceof Map ? [...listed.entries()] : [];
  const writes = {};
  for (const [rawKey, value] of entries) {
    const key = String(rawKey);
    const day = key.slice(API_PREFIX.length);
    if (!DAY_PATTERN3.test(day) || day < cutoffs.metricsBeforeDay || day >= cutoffs.errorsBeforeDay) continue;
    if (!isRecord19(value) || value.apiErrorDetailsExpiredAt) continue;
    const scrubbed = expireApiErrorDetails(value, now);
    if (scrubbed !== value) writes[key] = scrubbed;
  }
  if (Object.keys(writes).length) await storage.put(writes);
  return {
    scrubbed: Object.keys(writes).length,
    hasMore: entries.length >= batchSize,
    nextCursor: entries.length >= batchSize ? String(entries[entries.length - 1][0]) : null
  };
}
__name(scrubOldApiErrors, "scrubOldApiErrors");
async function expireDiagnosticErrorText(storage, now) {
  const cutoff = now - ERROR_RETENTION_DAYS * DAY_MS3;
  let cleared = 0;
  const source = await storage.get("scheduled_tasks");
  if (isRecord19(source)) {
    let changed = false;
    const tasks = { ...source };
    for (const name of TASK_NAMES) {
      const item = tasks[name];
      if (!isRecord19(item) || !String(item.error || "")) continue;
      const finishedAt = safeTimestamp4(item.finishedAt);
      if (!finishedAt || finishedAt >= cutoff) continue;
      tasks[name] = { ...item, error: "" };
      changed = true;
      cleared++;
    }
    if (changed) await storage.put("scheduled_tasks", tasks);
  }
  const gatewayStatus = await storage.get("status");
  if (isRecord19(gatewayStatus) && String(gatewayStatus.error || "")) {
    const errorAt = safeTimestamp4(gatewayStatus.errorAt) || safeTimestamp4(gatewayStatus.updatedAt);
    if (errorAt && errorAt < cutoff) {
      const next = { ...gatewayStatus, error: "" };
      delete next.errorAt;
      await storage.put("status", next);
      cleared++;
    } else if (!gatewayStatus.errorAt && errorAt) {
      await storage.put("status", { ...gatewayStatus, errorAt });
    }
  }
  const cocCheck = await storage.get("coc_api_check");
  if (isRecord19(cocCheck) && String(cocCheck.error || "")) {
    const checkedAt = safeTimestamp4(cocCheck.checkedAt);
    if (checkedAt && checkedAt < cutoff) {
      await storage.put("coc_api_check", { ...cocCheck, error: "" });
      cleared++;
    }
  }
  return cleared;
}
__name(expireDiagnosticErrorText, "expireDiagnosticErrorText");
async function deleteExpiredMetricCaches(storage, now) {
  const expired = [];
  for (const key of CACHE_KEYS) {
    const cached = await storage.get(key);
    const expiresAt = safeTimestamp4(cached?.expiresAt);
    if (cached && expiresAt > 0 && expiresAt <= now) expired.push(key);
  }
  return expired.length ? await storage.delete(expired) : 0;
}
__name(deleteExpiredMetricCaches, "deleteExpiredMetricCaches");
async function runStorageRetentionCleanup(storage, {
  now = Date.now(),
  batchSize = DEFAULT_BATCH_SIZE
} = {}) {
  if (!storage || typeof storage.list !== "function" || typeof storage.delete !== "function" || typeof storage.get !== "function" || typeof storage.put !== "function") {
    throw new TypeError("Storage cleanup requires Durable Object list/get/put/delete methods.");
  }
  const timestamp = safeTimestamp4(now, Date.now());
  const size = Math.max(1, Math.min(128, Math.floor(Number(batchSize) || DEFAULT_BATCH_SIZE)));
  const cutoffs = getVietnamRetentionCutoffs(timestamp);
  const previous = await storage.get("storage_retention_cleanup_state");
  const state = isRecord19(previous) && previous.day === cutoffs.today ? previous : {};
  if (state.complete === true) {
    return {
      status: "skipped",
      skipped: true,
      complete: true,
      day: cutoffs.today,
      deletedMetricBuckets: 0,
      scrubbedApiBuckets: 0,
      clearedDiagnosticErrors: 0,
      deletedCaches: 0
    };
  }
  let deletedMetricBuckets = 0;
  let hasMoreMetricBuckets = false;
  for (const prefix of DAILY_PREFIXES) {
    const result = await pruneDailyPrefix(storage, prefix, cutoffs.metricsBeforeDay, size);
    deletedMetricBuckets += result.deleted;
    hasMoreMetricBuckets ||= result.hasMore;
  }
  const apiAlreadyComplete = state.apiErrorSweepComplete === true;
  const apiResult = apiAlreadyComplete ? { scrubbed: 0, hasMore: false, nextCursor: null } : await scrubOldApiErrors(
    storage,
    cutoffs,
    String(state.apiErrorCursor || ""),
    size,
    timestamp
  );
  const clearedDiagnosticErrors = await expireDiagnosticErrorText(storage, timestamp);
  const deletedCaches = await deleteExpiredMetricCaches(storage, timestamp);
  const apiErrorSweepComplete = apiAlreadyComplete || !apiResult.hasMore;
  const complete = !hasMoreMetricBuckets && apiErrorSweepComplete;
  await storage.put("storage_retention_cleanup_state", {
    version: 1,
    day: cutoffs.today,
    complete,
    apiErrorSweepComplete,
    apiErrorCursor: apiErrorSweepComplete ? "" : apiResult.nextCursor || "",
    lastRunAt: timestamp
  });
  return {
    status: "ok",
    skipped: false,
    complete,
    day: cutoffs.today,
    metricsRetentionDays: METRIC_RETENTION_DAYS,
    errorRetentionDays: ERROR_RETENTION_DAYS,
    deletedMetricBuckets,
    scrubbedApiBuckets: apiResult.scrubbed,
    clearedDiagnosticErrors,
    deletedCaches,
    hasMoreMetricBuckets,
    hasMoreApiErrorBuckets: apiResult.hasMore
  };
}
__name(runStorageRetentionCleanup, "runStorageRetentionCleanup");

// src/locale.js
var LOCALE_CANDIDATES = [
  (interaction) => interaction?.locale,
  (interaction) => interaction?.user?.locale,
  (interaction) => interaction?.guild_locale
];
function firstLocale(interaction) {
  for (const readLocale of LOCALE_CANDIDATES) {
    const value = readLocale(interaction);
    if (typeof value !== "string") continue;
    const locale = value.trim().toLowerCase().replaceAll("_", "-");
    if (locale) return locale;
  }
  return "";
}
__name(firstLocale, "firstLocale");
function resolveInteractionLanguage(interaction) {
  const locale = firstLocale(interaction);
  if (!locale) return "vi";
  return /^vi(?:-|$)/.test(locale) ? "vi" : "en";
}
__name(resolveInteractionLanguage, "resolveInteractionLanguage");
function isVietnamese4(interaction) {
  return resolveInteractionLanguage(interaction) === "vi";
}
__name(isVietnamese4, "isVietnamese");
function tr(interaction, vietnameseText, englishText) {
  return isVietnamese4(interaction) ? vietnameseText : englishText;
}
__name(tr, "tr");

// src/error_localization.js
var DISCORD_FAILURE = /Discord đang giới hạn|Lỗi máy chủ Discord|Không kết nối được máy chủ Discord|Kết nối máy chủ Discord|Discord đã đóng kết nối do quyền nhận sự kiện đặc quyền|Discord từ chối mã truy cập của bot|Discord is rate-limiting|Discord server error|Discord request (?:failed|timed out)|Could not connect to Discord|connection to Discord timed out|Discord closed the connection because privileged event intents|Discord rejected the bot token/i;
var COC_TECHNICAL_FAILURE = /API CoC (?:từ chối|không xác thực|đang giới hạn|đang tạm thời)|Lỗi API CoC|Không kết nối được máy chủ API CoC|Kết nối máy chủ API CoC|Chưa cấu hình khóa API Clash of Clans|Khóa API CoC đang trống|Clash of Clans API (?:error|rejected|rate limit)|The Clash of Clans API|Could not connect to the Clash of Clans API/i;
var VIETNAMESE_REPLACEMENTS = [
  [/fetch failed|network error|network request failed|could not connect/gi, "Kh\xF4ng th\u1EC3 k\u1EBFt n\u1ED1i t\u1EDBi d\u1ECBch v\u1EE5."],
  [/(?:request )?(?:timed out|timeout|ETIMEDOUT|AbortError|request aborted)(?: after \d+ seconds?)?/gi, "Y\xEAu c\u1EA7u \u0111\xE3 h\u1EBFt th\u1EDDi gian ch\u1EDD."],
  [/(?:service )?(?:temporarily unavailable|unavailable)|upstream error/gi, "D\u1ECBch v\u1EE5 t\u1EA1m th\u1EDDi kh\xF4ng kh\u1EA3 d\u1EE5ng."],
  [/unauthorized|authentication failed|invalid token|401/gi, "Y\xEAu c\u1EA7u ch\u01B0a \u0111\u01B0\u1EE3c x\xE1c th\u1EF1c."],
  [/forbidden|access denied|permission denied|403/gi, "D\u1ECBch v\u1EE5 t\u1EEB ch\u1ED1i quy\u1EC1n truy c\u1EADp."],
  [/rate limit|too many requests|429/gi, "D\u1ECBch v\u1EE5 \u0111ang gi\u1EDBi h\u1EA1n s\u1ED1 l\u1EA7n y\xEAu c\u1EA7u."],
  [/not found|404/gi, "Kh\xF4ng t\xECm th\u1EA5y d\u1EEF li\u1EC7u."],
  [/internal server error|bad gateway|502|503|504/gi, "M\xE1y ch\u1EE7 d\u1ECBch v\u1EE5 \u0111ang g\u1EB7p s\u1EF1 c\u1ED1."],
  [/not configured|missing configuration|missing secret/gi, "D\u1ECBch v\u1EE5 \u0111ang thi\u1EBFu th\xF4ng tin c\u1EA5u h\xECnh."],
  [/invalid input|invalid request|invalid configuration/gi, "D\u1EEF li\u1EC7u ho\u1EB7c c\u1EA5u h\xECnh kh\xF4ng h\u1EE3p l\u1EC7."]
];
var ENGLISH_REPLACEMENTS = [
  [/API CoC từ chối quyền truy cập \(403\)\. Kiểm tra khóa còn hiệu lực và IP được cấp quyền là ([\d.]+)\. Chi tiết:/g, "The Clash of Clans API denied access (403). Check that the key is active and its allowed IP is $1. Details:"],
  [/API CoC không xác thực được khóa\. Hãy kiểm tra lại khóa API\./g, "The Clash of Clans API could not authenticate the key. Check the API key."],
  [/API CoC đang giới hạn số lần yêu cầu\. Hệ thống sẽ tự thử lại; vui lòng chờ rồi thử tiếp\./g, "The Clash of Clans API rate limit was reached. The bot will retry automatically; wait before trying again."],
  [/Máy chủ API CoC đang tạm thời gặp sự cố \((\d+)\)\. Hãy thử lại sau\./g, "The Clash of Clans API server is temporarily unavailable ($1). Please try again later."],
  [/Máy chủ API CoC đang tạm thời gặp sự cố/g, "The Clash of Clans API server is temporarily unavailable"],
  [/Không tìm thấy bang hội, người chơi hoặc dữ liệu này chưa được công khai\./g, "No clan, player, or public data was found."],
  [/Dữ liệu gửi lên API không hợp lệ\. Hãy kiểm tra lại mã hoặc tham số\./g, "The API request is invalid. Check the tag or parameters."],
  [/Mã không hợp lệ\. Mã CoC chỉ gồm các ký tự ([^.]+)\./g, "Invalid tag. Clash of Clans tags may contain only $1."],
  [/Kết nối máy chủ API CoC quá thời gian chờ (\d+) giây\./g, "The connection to the Clash of Clans API timed out after $1 seconds."],
  [/Không kết nối được máy chủ API CoC:\s*/g, "Could not connect to the Clash of Clans API: "],
  [/Chưa cấu hình khóa API Clash of Clans trên hệ thống\./g, "The Clash of Clans API key is not configured."],
  [/Khóa API CoC đang trống sau khi chuẩn hóa\./g, "The Clash of Clans API key is empty after normalization."],
  [/Đường dẫn API CoC không hợp lệ\./g, "The Clash of Clans API path is invalid."],
  [/API CoC trả về nội dung vượt quá giới hạn an toàn\./g, "The Clash of Clans API response exceeded the safe size limit."],
  [/API CoC trả về dữ liệu không đúng định dạng\./g, "The Clash of Clans API returned data in an invalid format."],
  [/Không thể hoàn tất yêu cầu API CoC\./g, "The Clash of Clans API request could not be completed."],
  [/Lỗi API CoC \((\d+)\):/g, "Clash of Clans API error ($1):"],
  [/Lỗi API CoC/g, "Clash of Clans API error"],
  [/Thông tin xác thực không hợp lệ/g, "Authentication information is invalid"],
  [/Khóa API không có quyền thực hiện yêu cầu/g, "The API key does not have permission to perform this request"],
  [/Khóa API không hợp lệ/g, "The API key is invalid"],
  [/Chưa được xác thực/g, "Not authenticated"],
  [/Bị từ chối quyền truy cập/g, "Access was denied"],
  [/Truy cập bị từ chối/g, "Access denied"],
  [/Địa chỉ IP không hợp lệ/g, "The IP address is invalid"],
  [/Địa chỉ IP chưa được cấp quyền/g, "The IP address is not authorized"],
  [/Không tìm thấy dữ liệu/g, "Data was not found"],
  [/Đã vượt quá giới hạn số lần yêu cầu/g, "The request rate limit was exceeded"],
  [/API trò chơi từ chối quyền truy cập/g, "The game API denied access"],
  [/API trò chơi không xác thực được khóa/g, "The game API could not authenticate the key"],
  [/Discord đã đóng kết nối do quyền nhận sự kiện đặc quyền chưa được bật hoặc chưa được cấp phép\./g, "Discord closed the connection because privileged event intents are disabled or not authorized."],
  [/Discord từ chối mã truy cập của bot \(4004\)\./g, "Discord rejected the bot token (4004)."],
  [/Discord đang giới hạn số lần yêu cầu\. Hãy thử lại sau\./g, "Discord is rate-limiting requests. Please try again later."],
  [/Lỗi máy chủ Discord \(mã (\d+)\):/g, "Discord server error ($1):"],
  [/Kết nối máy chủ Discord quá thời gian chờ (\d+) giây\./g, "The connection to Discord timed out after $1 seconds."],
  [/Không kết nối được máy chủ Discord:\s*/g, "Could not connect to Discord: "],
  [/Tên bang hội phải có ít nhất 3 ký tự\./g, "The clan name must contain at least 3 characters."],
  [/Lệnh này chỉ sử dụng được trong máy chủ Discord\./g, "This command can only be used in a Discord server."],
  [/Chức năng này chỉ dùng trong máy chủ Discord\./g, "This feature is only available inside a Discord server."],
  [/Không tìm thấy lệnh tương ứng\./g, "The matching command was not found."],
  [/Con trỏ phân trang War Log không hợp lệ\./g, "The War Log pagination cursor is invalid."],
  [/Owner panel did not return a message payload\./g, "The owner panel did not return a message payload."],
  [/Deferred interaction did not return a message payload\./g, "The deferred interaction did not return a message payload."],
  [/Không thể lưu theo dõi: máy chủ, kênh hoặc Clan Tag không hợp lệ\./g, "Tracking could not be saved: the server, channel or Clan Tag is invalid."],
  [/Không có thông tin chi tiết/g, "No additional details are available"],
  [/Có lỗi xảy ra\./g, "An error occurred."]
];
function localizeBotError(error, locale = "vi", showTechnical = false) {
  let message = String(error?.message || error || "C\xF3 l\u1ED7i x\u1EA3y ra.").trim();
  const language = String(locale || "vi").toLowerCase().startsWith("en") ? "en" : "vi";
  if (DISCORD_FAILURE.test(message) && !showTechnical) {
    return language === "vi" ? "K\u1EBFt n\u1ED1i Discord \u0111ang g\u1EB7p s\u1EF1 c\u1ED1 t\u1EA1m th\u1EDDi. Vui l\xF2ng th\u1EED l\u1EA1i sau." : "The Discord connection is temporarily unavailable. Please try again later.";
  }
  if (COC_TECHNICAL_FAILURE.test(message) && !showTechnical) {
    return language === "vi" ? "D\u1ECBch v\u1EE5 d\u1EEF li\u1EC7u Clash of Clans \u0111ang g\u1EB7p s\u1EF1 c\u1ED1 t\u1EA1m th\u1EDDi. Vui l\xF2ng th\u1EED l\u1EA1i sau." : "The Clash of Clans data service is temporarily unavailable. Please try again later.";
  }
  if (language === "vi") {
    for (const [pattern, replacement] of VIETNAMESE_REPLACEMENTS) {
      message = message.replace(pattern, replacement);
    }
    if (/[A-Za-z]{3,}/.test(message) && !/[À-ỹĐđ]/u.test(message)) {
      return "Y\xEAu c\u1EA7u ch\u01B0a th\u1EC3 ho\xE0n t\u1EA5t. Vui l\xF2ng th\u1EED l\u1EA1i ho\u1EB7c ki\u1EC3m tra tr\u1EA1ng th\xE1i d\u1ECBch v\u1EE5.";
    }
    return message;
  }
  for (const [pattern, replacement] of ENGLISH_REPLACEMENTS) {
    message = message.replace(pattern, replacement);
  }
  if (/[\u00C0-\u024F\u1E00-\u1EFF]/u.test(message)) {
    return "The request could not be completed. Please try again.";
  }
  return message || "The request could not be completed. Please try again.";
}
__name(localizeBotError, "localizeBotError");

// src/system_localization.js
var GATEWAY_STATES = Object.freeze({
  starting: ["\u0111ang kh\u1EDFi \u0111\u1ED9ng", "starting"],
  connecting: ["\u0111ang k\u1EBFt n\u1ED1i", "connecting"],
  gateway_open: ["\u0111\xE3 m\u1EDF k\u1EBFt n\u1ED1i", "connection open"],
  identifying: ["\u0111ang x\xE1c th\u1EF1c", "identifying"],
  resuming: ["\u0111ang kh\xF4i ph\u1EE5c k\u1EBFt n\u1ED1i", "resuming"],
  online: ["tr\u1EF1c tuy\u1EBFn", "online"],
  reconnecting: ["\u0111ang k\u1EBFt n\u1ED1i l\u1EA1i", "reconnecting"],
  configuration_error: ["l\u1ED7i c\u1EA5u h\xECnh", "configuration error"],
  missing_secrets: ["thi\u1EBFu th\xF4ng tin c\u1EA5u h\xECnh", "missing configuration"],
  connect_error: ["l\u1ED7i k\u1EBFt n\u1ED1i", "connection error"],
  socket_error: ["l\u1ED7i \u0111\u01B0\u1EDDng truy\u1EC1n", "socket error"],
  message_error: ["l\u1ED7i x\u1EED l\xFD s\u1EF1 ki\u1EC7n", "event processing error"]
});
function languageOf(locale) {
  if (locale && typeof locale === "object") {
    const value = locale.locale || locale.user?.locale || locale.guild_locale || "vi";
    return String(value).toLowerCase().startsWith("vi") ? "vi" : "en";
  }
  return String(locale || "vi").toLowerCase().startsWith("vi") ? "vi" : "en";
}
__name(languageOf, "languageOf");
function localizeGatewayState(state, locale = "vi") {
  const language = languageOf(locale);
  const pair = GATEWAY_STATES[String(state || "").toLowerCase()];
  if (pair) return pair[language === "vi" ? 0 : 1];
  return language === "vi" ? "kh\xF4ng x\xE1c \u0111\u1ECBnh" : "unknown";
}
__name(localizeGatewayState, "localizeGatewayState");
function formatDiagnosticAge(value, locale = "vi") {
  const language = languageOf(locale);
  if (value === null || value === void 0 || value === "") return "\u2014";
  const age = Number(value);
  if (!Number.isFinite(age) || age < 0) return "\u2014";
  if (age < 6e4) {
    const count2 = Math.floor(age / 1e3);
    return language === "vi" ? count2 + " gi\xE2y" : count2 + (count2 === 1 ? " second" : " seconds");
  }
  if (age < 36e5) {
    const count2 = Math.floor(age / 6e4);
    return language === "vi" ? count2 + " ph\xFAt" : count2 + (count2 === 1 ? " minute" : " minutes");
  }
  const count = Math.floor(age / 36e5);
  return language === "vi" ? count + " gi\u1EDD" : count + (count === 1 ? " hour" : " hours");
}
__name(formatDiagnosticAge, "formatDiagnosticAge");

// src/guild_member_notifications.js
var USER_ID_PATTERN5 = /^\d{16,22}$/;
function buildGuildMemberNotificationContent(event, userId, locale = "vi") {
  const id = String(userId || "").trim();
  if (!USER_ID_PATTERN5.test(id)) return "";
  const english = String(locale || "vi").toLowerCase().startsWith("en");
  const mention = "<@" + id + ">";
  if (event === "join") {
    return english ? "Welcome " + mention + " to the server!" : "Ch\xE0o m\u1EEBng " + mention + " \u0111\u1EBFn v\u1EDBi m\xE1y ch\u1EE7!";
  }
  if (event === "leave") {
    return english ? "Member " + mention + " has left the server." : "Th\xE0nh vi\xEAn " + mention + " \u0111\xE3 r\u1EDDi m\xE1y ch\u1EE7.";
  }
  return "";
}
__name(buildGuildMemberNotificationContent, "buildGuildMemberNotificationContent");

// src/index.js
var API = "https://discord.com/api/v10";
var GATEWAY = "wss://gateway.discord.gg/?v=10&encoding=json";
var EPHEMERAL = 64;
var DISCORD_API_TIMEOUT_MS = 8e3;
var DISCORD_RATE_LIMIT_RETRY_MAX_MS = 2500;
var MAX_INTERACTION_BODY_BYTES = 1024 * 1024;
var MAX_UPSTREAM_RESPONSE_BYTES = 8 * 1024 * 1024;
var BOT_OWNER_IDS_CACHE = { ids: [], expiresAt: 0 };
var COMMANDS = [
  {
    name: "coc",
    name_localizations: { vi: "coc" },
    description: "Open the Clash of Clans dashboard",
    description_localizations: { vi: "Mở bảng điều khiển Clash of Clans" }
  }
];
var json = /* @__PURE__ */ __name((data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } }), "json");
var getOption = /* @__PURE__ */ __name((i, name) => i.data?.options?.find((option) => option.name === name)?.value, "getOption");
function clipText2(value, max = 1024) {
  const text = String(value ?? "\u2014");
  return text.length > max ? text.slice(0, Math.max(0, max - 1)) + "\u2026" : text;
}
__name(clipText2, "clipText");
const COC_UI_THEME = Object.freeze({
  brand: 3447003,
  success: 3066993,
  danger: 15548997,
  warning: 15844367,
  neutral: 9807270,
  footer: "BOT-COC-LIO • Clash of Clans"
});
function normalizeCocUiColor(value, fallback = COC_UI_THEME.brand) {
  const color = Number(value);
  if (!Number.isInteger(color) || color < 0 || color > 16777215) return fallback;
  if (color === 14067791 || color === 3900064) return COC_UI_THEME.brand;
  if (color === 5090681) return COC_UI_THEME.success;
  if (color === 13192268) return COC_UI_THEME.danger;
  return color;
}
__name(normalizeCocUiColor, "normalizeCocUiColor");
function normalizeCocResponseEmbed(embed) {
  if (!embed || typeof embed !== "object" || Array.isArray(embed)) return embed;
  return { ...embed, color: normalizeCocUiColor(embed.color) };
}
__name(normalizeCocResponseEmbed, "normalizeCocResponseEmbed");
function makeEmbed(interaction, title, description = "", options = {}) {
  const embed = {
    title: clipText2(title, 256),
    description: clipText2(description, 4096),
    color: normalizeCocUiColor(options.color)
  };
  if (options.footer !== false) {
    embed.footer = {
      text: COC_UI_THEME.footer
    };
  }
  const thumbnailUrl = squareImageUrl(
    options.thumbnail,
    options.thumbnail === COC_APP_ICON2 ? 128 : 256
  );
  if (thumbnailUrl) embed.thumbnail = { url: thumbnailUrl };
  const imageUrl = squareImageUrl(options.image);
  if (imageUrl) embed.image = { url: imageUrl };
  if (options.author) {
    const author = { ...options.author };
    if (author.icon_url) {
      const authorIconUrl = squareImageUrl(
        author.icon_url,
        author.icon_url === COC_APP_ICON2 ? 64 : 128
      );
      if (authorIconUrl) author.icon_url = authorIconUrl;
      else delete author.icon_url;
    }
    embed.author = author;
  }
  if (Array.isArray(options.fields) && options.fields.length) {
    embed.fields = options.fields.slice(0, 25).map((field2) => ({
      name: clipText2(field2.name, 256),
      value: clipText2(field2.value, 1024),
      inline: Boolean(field2.inline)
    }));
  }
  return embed;
}
__name(makeEmbed, "makeEmbed");
function responseEmbeds(interaction, embeds, components) {
  const data = {
    flags: EPHEMERAL,
    embeds: (Array.isArray(embeds) ? embeds : []).filter(Boolean).map(normalizeCocResponseEmbed).slice(0, 10),
    allowed_mentions: { parse: [] }
  };
  const safeRows = ensureMainMenuButton(components, {
    type: 2,
    style: 1,
    custom_id: "coc_home",
    label: tr(interaction, "B\u1EA2NG CH\xCDNH", "MAIN MENU"),
    emoji: { name: "\u{1F3E0}" }
  });
  if (safeRows.length) data.components = safeRows;
  return json({ type: 4, data });
}
__name(responseEmbeds, "responseEmbeds");
function responseUpdateEmbeds(interaction, embeds, components) {
  const data = {
    embeds: (Array.isArray(embeds) ? embeds : []).filter(Boolean).map(normalizeCocResponseEmbed).slice(0, 10),
    allowed_mentions: { parse: [] }
  };
  data.components = ensureMainMenuButton(components, {
    type: 2,
    style: 1,
    custom_id: "coc_home",
    label: tr(interaction, "B\u1EA2NG CH\xCDNH", "MAIN MENU"),
    emoji: { name: "\u{1F3E0}" }
  });
  return json({ type: 7, data });
}
__name(responseUpdateEmbeds, "responseUpdateEmbeds");
function responseMessage(text, components, interaction) {
  const lines = String(text || "").split(/\r?\n/);
  const first = String(lines.shift() || "").trim();
  const title = first.length <= 120 ? first : tr(interaction, "Th\xF4ng b\xE1o", "Notice");
  const description = [first.length > 120 ? first : "", ...lines].filter(Boolean).join("\n").slice(0, 3900);
  const embed = makeEmbed(interaction, title, description || tr(interaction, "Kh\xF4ng c\xF3 n\u1ED9i dung.", "No details available."), {
    thumbnail: COC_APP_ICON2
  });
  return responseEmbeds(interaction, [embed], components);
}
__name(responseMessage, "responseMessage");
function localizedError(interaction, error, showTechnical = false) {
  return localizeBotError(error, isVietnamese4(interaction) ? "vi" : "en", showTechnical);
}
__name(localizedError, "localizedError");
async function persistApiMetric(env, input, metricTarget = null) {
  try {
    const gateway = metricTarget || env?.__botApiMetricsTarget || env?.BOT_GATEWAY?.getByName?.("primary");
    if (!gateway || typeof gateway.recordApiMetric !== "function") return false;
    await gateway.recordApiMetric(input);
    return true;
  } catch {
    return false;
  }
}
__name(persistApiMetric, "persistApiMetric");
function optionalApiHeaderNumber(headers, name) {
  const raw = headers?.get?.(name);
  if (raw === null || raw === void 0 || raw === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : null;
}
__name(optionalApiHeaderNumber, "optionalApiHeaderNumber");
async function patchDiscordInteractionMessage(env, url, messageData) {
  const body = JSON.stringify(messageData);
  const requestBodyBytes = new TextEncoder().encode(body).byteLength;
  const startedAt = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8e3);
  try {
    const response = await fetch(url, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body,
      signal: controller.signal
    });
    const raw = await readResponseTextBounded(response, MAX_UPSTREAM_RESPONSE_BYTES);
    const scope = String(response.headers.get("X-RateLimit-Scope") || "").toLowerCase();
    const retryAfterRaw = response.headers.get("Retry-After");
    const retryAfterSeconds = retryAfterRaw === null ? Number.NaN : Number(retryAfterRaw);
    await persistApiMetric(env, {
      service: "discord",
      statusCode: response.status,
      latencyMs: Math.max(0, Date.now() - startedAt),
      requestBodyBytes,
      responseBodyBytes: new TextEncoder().encode(raw).byteLength,
      retryAfterMs: response.status === 429 && Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0 ? Math.min(864e5, Math.ceil(retryAfterSeconds * 1e3)) : 0,
      rateLimitScope: String(response.headers.get("X-RateLimit-Global") || "").toLowerCase() === "true" || scope === "global" ? "global" : scope === "shared" ? "shared" : response.status === 429 ? "route" : "",
      rateLimitLimit: optionalApiHeaderNumber(response.headers, "X-RateLimit-Limit"),
      rateLimitRemaining: optionalApiHeaderNumber(response.headers, "X-RateLimit-Remaining"),
      attempt: 1
    });
    return { ok: response.ok, status: response.status, raw };
  } catch (error) {
    await persistApiMetric(env, {
      service: "discord",
      errorType: error?.name === "AbortError" || controller.signal.aborted ? "timeout" : "network",
      latencyMs: Math.max(0, Date.now() - startedAt),
      requestBodyBytes,
      responseBodyBytes: 0,
      attempt: 1
    });
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
__name(patchDiscordInteractionMessage, "patchDiscordInteractionMessage");
var MODAL_ACTIONS = {
  clan_track: {
    command: "theo_doi_bang_hoi",
    option: "ma",
    min: 3,
    max: 100,
    vi: { title: "Theo d\xF5i bang h\u1ED9i", label: "M\xE3 bang h\u1ED9i", placeholder: "V\xED d\u1EE5: #2PP" },
    en: { title: "Follow a clan", label: "Clan Tag", placeholder: "Example: #2PP" }
  },
  clan_untrack: {
    command: "bo_theo_doi_bang_hoi",
    option: "ma",
    min: 3,
    max: 100,
    vi: { title: "D\u1EEBng theo d\xF5i bang h\u1ED9i", label: "M\xE3 bang h\u1ED9i", placeholder: "V\xED d\u1EE5: #2PP" },
    en: { title: "Unfollow a clan", label: "Clan Tag", placeholder: "Example: #2PP" }
  },
  player_track: {
    command: "theo_doi_nguoi_choi",
    option: "ma",
    min: 3,
    max: 20,
    vi: { title: "Theo d\xF5i ng\u01B0\u1EDDi ch\u01A1i", label: "M\xE3 ng\u01B0\u1EDDi ch\u01A1i", placeholder: "V\xED d\u1EE5: #2PP" },
    en: { title: "Follow a player", label: "Player Tag", placeholder: "Example: #2PP" }
  },
  player_untrack: {
    command: "bo_theo_doi_nguoi_choi",
    option: "ma",
    min: 3,
    max: 20,
    vi: { title: "D\u1EEBng theo d\xF5i ng\u01B0\u1EDDi ch\u01A1i", label: "M\xE3 ng\u01B0\u1EDDi ch\u01A1i", placeholder: "V\xED d\u1EE5: #2PP" },
    en: { title: "Unfollow a player", label: "Player Tag", placeholder: "Example: #2PP" }
  },
  player_lookup: {
    command: "tra_cuu_id_clash",
    option: "ma",
    min: 3,
    max: 20,
    vi: { title: "Tra cứu người chơi", label: "Player Tag", placeholder: "Ví dụ: #2PP" },
    en: { title: "Find a player", label: "Player Tag", placeholder: "Example: #2PP" }
  },
  clan_lookup: {
    command: "tra_cuu_id_clash",
    option: "ma",
    min: 3,
    max: 80,
    vi: { title: "Tra cứu bang hội", label: "Clan Tag hoặc tên bang hội", placeholder: "Ví dụ: #2PP hoặc tên bang hội" },
    en: { title: "Find a clan", label: "Clan Tag or clan name", placeholder: "Example: #2PP or clan name" }
  }
};
var MENU_ACTIONS2 = [
  ["clan_track", "\u{1F514}", "Theo d\xF5i bang h\u1ED9i", "Nh\u1EADn th\xF4ng b\xE1o khi h\u1ED3 s\u01A1 ho\u1EB7c War thay \u0111\u1ED5i", "Follow a clan", "Get alerts when clan profile or War data changes"],
  ["clan_untrack", "\u{1F515}", "D\u1EEBng theo d\xF5i bang h\u1ED9i", "Ng\u1EEBng nh\u1EADn th\xF4ng b\xE1o", "Unfollow a clan", "Stop receiving alerts"],
  ["clan_tracking_list", "\u{1F4CB}", "Danh s\xE1ch bang h\u1ED9i theo d\xF5i", "Xem l\u1ECBch s\u1EED th\xF4ng b\xE1o ho\u1EB7c d\u1EEBng theo d\xF5i", "Tracked clans", "View change history or unfollow"],
  ["player_track", "\u{1F514}", "Theo d\xF5i ng\u01B0\u1EDDi ch\u01A1i", "Nh\u1EADn th\xF4ng b\xE1o khi d\u1EEF li\u1EC7u c\xF4ng khai thay \u0111\u1ED5i", "Follow a player", "Get alerts when public player data changes"],
  ["player_untrack", "\u{1F515}", "D\u1EEBng theo d\xF5i ng\u01B0\u1EDDi ch\u01A1i", "Ng\u1EEBng nh\u1EADn th\xF4ng b\xE1o", "Unfollow a player", "Stop receiving alerts"],
  ["player_tracking_list", "\u{1F4CB}", "Danh s\xE1ch ng\u01B0\u1EDDi ch\u01A1i theo d\xF5i", "Xem l\u1ECBch s\u1EED thay \u0111\u1ED5i ho\u1EB7c d\u1EEBng theo d\xF5i", "Tracked players", "View change history or unfollow"]
].map(([value, emoji, viName, viDesc, enName, enDesc]) => ({
  value,
  emoji,
  vi: [viName, viDesc],
  en: [enName, enDesc]
}));
var COC_GROUP_MENU_ITEMS_PER_PAGE = 5;
function cocMenuGroups(interaction, showDiagnostics = false) {
  const vi = isVietnamese4(interaction);
  return [
    {
      id: "lookup",
      emoji: "\u{1F514}",
      iconDataId: 1000001,
      iconLevel: 19,
      buttonLabel: vi ? "THEO D\xD5I L\xC0NG" : "TRACK VILLAGES",
      label: vi ? "THEO D\xD5I NG\u01AF\u1EDCI CH\u01A0I & N\xC2NG C\u1EA4P" : "PLAYER & UPGRADE MONITORING",
      description: vi ? "Theo d\xF5i h\u1ED3 s\u01A1 ng\u01B0\u1EDDi ch\u01A1i qua API Clash of Clans. Bot l\u01B0u m\u1ED1c ban \u0111\u1EA7u, ki\u1EC3m tra \u0111\u1ECBnh k\u1EF3, so s\xE1nh c\u1EA5p Nh\xE0 ch\xEDnh, anh h\xF9ng, qu\xE2n, th\u1EA7n ch\xFA, trang b\u1ECB, th\xE0nh t\u1EF1u v\xE0 ch\u1EC9 s\u1ED1 c\xF4ng khai; ch\u1EC9 g\u1EEDi th\xF4ng b\xE1o khi c\xF3 thay \u0111\u1ED5i." : "Monitor public player profiles through the Clash of Clans API. The bot saves a baseline, polls periodically, compares Town Hall, heroes, troops, spells, equipment, achievements and public statistics, and only posts when a change is detected.",
      values: ["player_track", "player_untrack", "player_tracking_list"]
    },
    {
      id: "clans",
      emoji: "\u{1F3F0}",
      iconDataId: 1000014,
      iconLevel: 15,
      buttonLabel: vi ? "THEO D\xD5I H\u1ED8I" : "TRACK CLANS",
      label: vi ? "THEO D\xD5I HỘI & CHI\u1EBEN TRANH" : "CLAN & WAR MONITORING",
      description: vi ? "Theo d\xF5i h\u1ED3 s\u01A1 bang h\u1ED9i v\xE0 chi\u1EBFn tranh hi\u1EC7n t\u1EA1i. Bot so s\xE1nh th\xE0nh vi\xEAn, c\u1EA5p \u0111\u1ED9, \u0111i\u1EC3m, th\xE0nh t\xEDch War, tr\u1EA1ng th\xE1i tr\u1EADn v\xE0 t\u1EEBng \u0111\xF2n \u0111\xE1nh c\xF4ng khai; l\u01B0u l\u1ECBch s\u1EED r\u1ED3i th\xF4ng b\xE1o khi c\xF3 kh\xE1c bi\u1EC7t." : "Monitor clan profiles and current War. The bot compares members, levels, points, War records, battle state and public attacks; it stores the change history and only posts when differences are detected.",
      values: ["clan_track", "clan_untrack", "clan_tracking_list"]
    }
  ];
}
__name(cocMenuGroups, "cocMenuGroups");
function dashboardComponents(interaction, includeOwnerControls = false) {
  const vi = isVietnamese4(interaction);
  const rows = [
    { type: 1, components: [
      { type: 2, style: 1, custom_id: "coc_lookup_player", label: vi ? "Tra cứu người chơi" : "Find player" },
      { type: 2, style: 1, custom_id: "coc_lookup_clan", label: vi ? "Tra cứu bang hội" : "Find clan" }
    ] },
    { type: 1, components: [
      { type: 2, style: 3, custom_id: "coc_track_player", label: vi ? "Theo dõi người chơi" : "Follow player" },
      { type: 2, style: 3, custom_id: "coc_track_clan", label: vi ? "Theo dõi bang hội" : "Follow clan" }
    ] },
    { type: 1, components: [
      { type: 2, style: 2, custom_id: "coc_tracked_players_open", label: vi ? "Danh sách người chơi" : "Player list" },
      { type: 2, style: 2, custom_id: "coc_tracked_clans_open", label: vi ? "Danh sách bang hội" : "Clan list" }
    ] },
    { type: 1, components: [
      { type: 2, style: 2, custom_id: "coc_npref_home", label: vi ? "Thông báo DM" : "DM alerts", emoji: { name: "🔔" } },
      { type: 2, style: 2, custom_id: "coc_home", label: vi ? "Làm mới" : "Refresh" }
    ] }
  ];
  if (includeOwnerControls) rows.push({ type: 1, components: [{
    type: 2,
    style: 4,
    custom_id: "coc_owner_dashboard_open",
    label: vi ? "Quản trị bot" : "Bot admin",
    emoji: { name: "🛠️" }
  }] });
  return rows;
}
__name(dashboardComponents, "dashboardComponents");
var COC_LATEST_APP_ICON = "https://play-lh.googleusercontent.com/sFmWfYbYp_2ea7VRMTnwd3gjIBrPGXHj_d_ab1_k1q1p2OMk4riGMF1vqxdhONOtTYOt_BVpk7a4AYcKU68LNGQ=s128";
var COC_APP_ICON2 = COC_LATEST_APP_ICON;
function dashboardEmbeds(interaction) {
  const vi = isVietnamese4(interaction);
  return [makeEmbed(
    interaction,
    vi ? "BOT-COC-LIO • BẢNG ĐIỀU KHIỂN" : "BOT-COC-LIO • DASHBOARD",
    vi ? "Tra cứu và theo dõi Clash of Clans." : "Clash of Clans lookup and monitoring.",
    { thumbnail: COC_APP_ICON2, color: 65280 }
  )];
}
__name(dashboardEmbeds, "dashboardEmbeds");
async function dashboardMessage(interaction, env, update = false) {
  const embeds = dashboardEmbeds(interaction);
  const ownerAccess = await isBotOwner(interaction, env);
  const components = dashboardComponents(interaction, ownerAccess);
  return update ? responseUpdateEmbeds(interaction, embeds, components) : responseEmbeds(interaction, embeds, components);
}
__name(dashboardMessage, "dashboardMessage");
async function renderCocGroupMenu(interaction, groupId, env, showDiagnostics = false, requestedPage = 0) {
  const vi = isVietnamese4(interaction);
  const language = vi ? "vi" : "en";
  const group = cocMenuGroups(interaction, showDiagnostics).find((item) => item.id === groupId);
  if (!group) return responseMessage(tr(interaction, "Nh\xF3m theo d\xF5i kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid monitoring group."), void 0, interaction);
  const actions = group.values.map((value) => MENU_ACTIONS2.find((action) => action.value === value)).filter(Boolean);
  const pageCount = Math.max(1, Math.ceil(actions.length / COC_GROUP_MENU_ITEMS_PER_PAGE));
  const page = Number.isFinite(Number(requestedPage)) ? Math.min(pageCount - 1, Math.max(0, Math.floor(Number(requestedPage)))) : 0;
  const pageActions = actions.slice(
    page * COC_GROUP_MENU_ITEMS_PER_PAGE,
    (page + 1) * COC_GROUP_MENU_ITEMS_PER_PAGE
  );
  const options = actions.map((action) => ({
    label: action[vi ? "vi" : "en"][0],
    value: action.value,
    description: action[vi ? "vi" : "en"][1]
  }));
  const description = groupId === "lookup" ? tr(
    interaction,
    "Th\xEAm Player Tag \u0111\u1EC3 t\u1EA1o m\u1ED1c d\u1EEF li\u1EC7u ban \u0111\u1EA7u. Bot ki\u1EC3m tra theo chu k\u1EF3 kho\u1EA3ng 15 gi\xE2y, t\u1ED1i \u0111a 12 L\xE0ng m\u1ED7i chu k\u1EF3; m\u1ED9t v\xF2ng qu\xE9t \u0111\u1EE7 danh s\xE1ch ph\u1EE5 thu\u1ED9c s\x1ED1 L\xE0ng \u0111ang theo d\xF5i v\u00E0 gi\u1EDBi h\u1EA1n API. T\u1ED1i \u0111a 50 L\xE0ng m\u1ED7i m\xE1y ch\u1EE7.",
    "Add a Player Tag to save its initial baseline. The scheduler checks about every 15 seconds, up to 12 unique players per cycle; a full pass depends on tracked volume and API limits. Up to 50 players per server."
  ) : tr(
    interaction,
    "Th\xEAm Clan Tag \u0111\u1EC3 theo d\xF5i h\u1ED3 s\u01A1 v\xE0 ti\u1EBFn tr\xECnh War hi\u1EC7n t\u1EA1i. Bot ki\u1EC3m tra theo chu k\u1EF3 kho\u1EA3ng 15 gi\xE2y, t\u1ED1i \u0111a 6 H\u1ED9i m\u1ED7i chu k\u1EF3; m\u1ED9t v\xF2ng qu\xE9t \u0111\u1EE7 danh s\xE1ch ph\u1EE5 thu\u1ED9c s\x1ED1 H\u1ED9i \u0111ang theo d\xF5i v\u00E0 gi\u1EDBi h\u1EA1n API. L\u01B0u t\u1ED1i \u0111a 50 s\u1EF1 ki\u1EC7n trong 90 ng\xE0y; t\u1ED1i \u0111a 50 H\u1ED9i m\u1ED7i m\xE1y ch\u1EE7.",
    "Add a Clan Tag to monitor its profile and current War progress. The scheduler checks about every 15 seconds, up to 6 unique clans per cycle; a full pass depends on tracked volume and API limits. History keeps up to 50 events for 90 days. Up to 50 clans per server."
  );
  const headerEmbed = makeEmbed(
    interaction,
    group.label,
    description + (pageCount > 1 ? "\n\n" + (vi ? "Trang " : "Page ") + (page + 1) + "/" + pageCount : ""),
    {
      thumbnail: getCocIconUrl(group.iconDataId, { language, level: group.iconLevel }) || COC_APP_ICON2,
      author: { name: "BOT-COC-LIO \u2022 " + (vi ? "TRUNG T\xC2M THEO D\xD5I" : "MONITORING CENTER"), icon_url: COC_APP_ICON2 }
    }
  );
  const actionEmbeds = pageActions.map((action) => makeEmbed(
    interaction,
    action[vi ? "vi" : "en"][0],
    action[vi ? "vi" : "en"][1],
    { ...getCocMenuIconUrl(action.value, language) ? { thumbnail: getCocMenuIconUrl(action.value, language) } : {}, color: 14067791 }
  ));
  for (const embed of actionEmbeds) delete embed.footer;
  const components = [];
  if (options.length) components.push({ type: 1, components: [{
    type: 3,
    custom_id: "coc_menu:" + group.id,
    placeholder: vi ? "Ch\u1ECDn thao t\xE1c theo d\xF5i" : "Choose a monitoring action",
    min_values: 1,
    max_values: 1,
    options
  }] });
  if (pageCount > 1) components.push({ type: 1, components: [
    { type: 2, style: 2, custom_id: "coc_group_page:" + group.id + ":" + (page - 1), label: vi ? "Tr\u01B0\u1EDBc" : "Previous", disabled: page <= 0 },
    { type: 2, style: 2, custom_id: "coc_group_page:" + group.id + ":" + (page + 1), label: vi ? "Sau" : "Next", disabled: page >= pageCount - 1 }
  ] });
  components.push({ type: 1, components: [
    { type: 2, style: 1, custom_id: "coc_home", label: vi ? "TRUNG T\xC2M THEO D\xD5I" : "MONITORING HOME" }
  ] });
  return responseUpdateEmbeds(interaction, [headerEmbed, ...actionEmbeds], components);
}
__name(renderCocGroupMenu, "renderCocGroupMenu");
function renderCocHelp(interaction) {
  const vi = isVietnamese4(interaction);
  const embed = makeEmbed(
    interaction,
    vi ? "C\xC1CH BOT THEO D\xD5I & TH\xD4NG B\xC1O" : "HOW MONITORING & ALERTS WORK",
    vi ? "1. Ch\u1ECDn Theo d\xF5i ng\u01B0\u1EDDi ch\u01A1i ho\u1EB7c Theo d\xF5i bang h\u1ED9i trong /coc.\n2. M\u1EDF /coc ngay trong k\xEAnh mu\u1ED1n nh\u1EADn th\xF4ng b\xE1o, r\u1ED3i nh\u1EADp Player Tag ho\u1EB7c Clan Tag.\n3. Bot l\u1EA5y d\u1EEF li\u1EC7u c\xF4ng khai t\u1EEB API Clash of Clans, l\u01B0u snapshot ban \u0111\u1EA7u.\n4. M\u1ED7i ph\xFAt bot ki\u1EC3m tra theo l\u01B0\u1EE3t, so s\xE1nh snapshot m\u1EDBi v\u1EDBi d\u1EEF li\u1EC7u \u0111\xE3 l\u01B0u.\n5. Ch\u1EC9 khi ph\xE1t hi\u1EC7n kh\xE1c bi\u1EC7t, bot m\u1EDBi l\u01B0u s\u1EF1 ki\u1EC7n v\xE0 g\u1EEDi th\xF4ng b\xE1o.\n\nL\u1ECBch s\u1EED thay \u0111\u1ED5i \u0111\u01B0\u1EE3c gi\u1EEF t\u1ED1i \u0111a 50 s\u1EF1 ki\u1EC7n trong 90 ng\xE0y. Th\u1EDDi \u0111i\u1EC3m trong l\u1ECBch s\u1EED l\xE0 l\xFAc bot ph\xE1t hi\u1EC7n thay \u0111\u1ED5i, kh\xF4ng ph\u1EA3i th\u1EDDi \u0111i\u1EC3m n\xE2ng c\u1EA5p th\u1EF1c t\u1EBF." : "1. Open /coc and choose Track Players or Track Clans.\n2. Open /coc in the channel that should receive alerts, then enter the Player Tag or Clan Tag.\n3. The bot fetches public Clash of Clans API data and saves an initial snapshot.\n4. Every minute it polls subscriptions in rotation and compares fresh data with stored snapshots.\n5. It stores an event and posts a notification only when a difference is detected.\n\nHistory keeps up to 50 events for 90 days. Timestamps show when the bot detected a change, not the exact in-game upgrade time.",
    { thumbnail: COC_APP_ICON2 }
  );
  return responseUpdateEmbeds(interaction, [embed], [{ type: 1, components: [
    { type: 2, style: 1, custom_id: "coc_home", label: vi ? "TRUNG T\xC2M THEO D\xD5I" : "MONITORING HOME" }
  ] }]);
}
__name(renderCocHelp, "renderCocHelp");
function modalForAction(action, interaction) {
  const config = MODAL_ACTIONS[action];
  if (!config) return responseMessage(tr(interaction, "Ch\u1EE9c n\u0103ng kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid function."), void 0, interaction);
  const text = config[isVietnamese4(interaction) ? "vi" : "en"];
  return json({
    type: 9,
    data: {
      custom_id: "coc_modal:" + action,
      title: text.title,
      components: [{
        type: 1,
        components: [{
          type: 4,
          custom_id: "value",
          style: 1,
          label: text.label,
          placeholder: text.placeholder,
          required: true,
          min_length: config.min,
          max_length: config.max
        }]
      }]
    }
  });
}
__name(modalForAction, "modalForAction");
function getModalValue(interaction) {
  for (const row of interaction.data?.components || []) {
    for (const component of row.components || []) {
      if (component.custom_id === "value") return String(component.value || "").trim();
    }
  }
  return "";
}
__name(getModalValue, "getModalValue");
async function renderSearchHistory(interaction, env, notice = "", update = false) {
  const userId = interactionUserId(interaction);
  const storedItems = await env.BOT_GATEWAY.getByName("primary").getSearchHistory(userId);
  const items = storedItems.map(normalizeSearchHistoryItem).filter(Boolean).sort((a, b) => b.lastUsedAt - a.lastUsedAt).slice(0, MAX_SEARCH_HISTORY_ITEMS);
  const vi = isVietnamese4(interaction);
  const fields = items.map((item, index) => ({
    name: index + 1 + ". " + (item.kind === "player" ? vi ? "Ng\u01B0\u1EDDi ch\u01A1i" : "Player" : vi ? "Bang h\u1ED9i" : "Clan"),
    value: "**" + clipText2(item.label || item.identifier, 64) + "** \u2022 " + item.identifier + "\n" + (vi ? "\u0110\xE3 tra c\u1EE9u " : "Used ") + String(item.uses || 1) + (vi ? " l\u1EA7n" : " time(s)") + "\n" + (vi ? "L\u01B0u l\u1EA7n \u0111\u1EA7u: " : "First saved: ") + formatSearchHistoryTimestamp(item.firstSavedAt, vi ? "vi" : "en") + "\n" + (vi ? "D\xF9ng g\u1EA7n nh\u1EA5t: " : "Last used: ") + formatSearchHistoryTimestamp(item.lastUsedAt, vi ? "vi" : "en"),
    inline: false
  }));
  const embeds = [makeEmbed(
    interaction,
    vi ? "L\u1ECACH S\u1EEC T\xCCM KI\u1EBEM" : "SEARCH HISTORY",
    (notice ? notice + "\n\n" : "") + (vi ? "Ch\u1EC9 b\u1EA1n m\u1EDBi xem, m\u1EDF l\u1EA1i ho\u1EB7c x\xF3a \u0111\u01B0\u1EE3c l\u1ECBch s\u1EED n\xE0y; n\u1ED9i dung kh\xF4ng hi\u1EC3n th\u1ECB trong b\u1EA3ng qu\u1EA3n tr\u1ECB. L\u01B0u t\u1ED1i \u0111a 25 m\u1EE5c g\u1ED3m lo\u1EA1i, t\xEAn, m\xE3 CoC, th\u1EDDi \u0111i\u1EC3m l\u01B0u \u0111\u1EA7u ti\xEAn, l\u1EA7n d\xF9ng g\u1EA7n nh\u1EA5t v\xE0 s\u1ED1 l\u1EA7n s\u1EED d\u1EE5ng. Th\u1EDDi gian theo gi\u1EDD Vi\u1EC7t Nam (UTC+7). M\u1EDF l\u1EA1i s\u1EBD l\u1EA5y d\u1EEF li\u1EC7u m\u1EDBi." : "Only you can view, reopen or delete this history; entries are not shown in the owner panel. Up to 25 entries store type, name, CoC tag, first-saved time, last-used time and use count. Timestamps use Vietnam time (UTC+7). Reopening fetches fresh data.") + "\n" + (vi ? "S\u1ED1 m\u1EE5c: " : "Saved entries: ") + items.length + "/" + MAX_SEARCH_HISTORY_ITEMS + (!items.length ? vi ? "\nCh\u01B0a c\xF3 l\u01B0\u1EE3t t\xECm ki\u1EBFm n\xE0o \u0111\u01B0\u1EE3c l\u01B0u." : "\nNo searches have been saved yet." : ""),
    { thumbnail: COC_APP_ICON2, fields }
  )];
  const components = [];
  if (items.length) {
    const options = items.map((item) => ({
      label: clipText2(item.label || item.identifier, 95),
      value: item.key,
      description: clipText2(
        (item.kind === "player" ? vi ? "Ng\u01B0\u1EDDi ch\u01A1i" : "Player" : vi ? "Bang h\u1ED9i" : "Clan") + " \u2022 " + item.identifier,
        100
      )
    }));
    components.push({ type: 1, components: [{
      type: 3,
      custom_id: "coc_history_open",
      placeholder: vi ? "Ch\u1ECDn m\u1EE5c \u0111\u1EC3 m\u1EDF l\u1EA1i k\u1EBFt qu\u1EA3" : "Select a search to reopen",
      min_values: 1,
      max_values: 1,
      options
    }] });
    components.push({ type: 1, components: [{
      type: 3,
      custom_id: "coc_history_remove",
      placeholder: vi ? "Ch\u1ECDn m\u1EE5c c\u1EA7n x\xF3a kh\u1ECFi l\u1ECBch s\u1EED" : "Select a search to remove",
      min_values: 1,
      max_values: 1,
      options
    }] });
  }
  components.push({ type: 1, components: [
    {
      type: 2,
      style: 4,
      custom_id: "coc_history_clear",
      label: vi ? "X\xF3a to\xE0n b\u1ED9 l\u1ECBch s\u1EED" : "Clear all history",
      disabled: !items.length
    },
    {
      type: 2,
      style: 2,
      custom_id: "coc_history_refresh",
      label: vi ? "L\xE0m m\u1EDBi" : "Refresh"
    },
    {
      type: 2,
      style: 1,
      custom_id: "coc_history_lookup_back",
      label: vi ? "Quay l\u1EA1i tra c\u1EE9u" : "Back to lookup",
      emoji: { name: "\u21A9\uFE0F" }
    }
  ] });
  return update ? responseUpdateEmbeds(interaction, embeds, components) : responseEmbeds(interaction, embeds, components);
}
__name(renderSearchHistory, "renderSearchHistory");
async function renderOwnerUsers(interaction, env, page = 0) {
  if (!await isBotOwner(interaction, env)) return responseMessage(tr(interaction, "Mục này chỉ dành cho chủ bot.", "This section is available to the bot owner only."), void 0, interaction);
  const stub = env.BOT_GATEWAY.getByName("primary");
  const [result, summary2] = await Promise.all([
    stub.getUserActivityPage(page, 10),
    stub.getUserActivitySummary()
  ]);
  const vi = isVietnamese4(interaction);
  const now = Date.now();
  const formatActivityTime = (value) => {
    const timestamp = Number(value);
    if (!Number.isFinite(timestamp) || timestamp <= 0 || timestamp > now) return "—";
    return new Date(timestamp).toLocaleString(vi ? "vi-VN" : "en-GB", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
  };
  const recentStatus = (value) => {
    const timestamp = Number(value);
    return Number.isFinite(timestamp) && timestamp > 0 && timestamp <= now && now - timestamp <= 7 * 24 * 60 * 60 * 1000;
  };
  const users = Array.isArray(result.items) ? result.items : [];
  const fields = users.map((item, index) => {
    const name = clipText2(item.displayName || item.username || "Discord user", 70);
    const recent = recentStatus(item.lastSeenAt);
    return {
      name: String(result.page * result.pageSize + index + 1).padStart(2, "0") + "  " + name + "  •  " + (vi ? String(item.totalUses || 0) + " lượt" : String(item.totalUses || 0) + " uses"),
      value: "ID: " + String(item.userId || "—") + "  •  " + (vi ? (recent ? "🟢 Có tương tác 7 ngày qua" : "⚪ Chưa tương tác 7 ngày qua") : (recent ? "🟢 Active in last 7 days" : "⚪ No activity in last 7 days")) + "\n" + (vi ? "Gần nhất: " : "Last used: ") + formatActivityTime(item.lastSeenAt),
      inline: false
    };
  });
  const summaryText = (vi ? "👥 Đã ghi nhận: **" : "👥 Recorded users: **") + summary2.totalUsers + "**  •  " + (vi ? "🔁 Tổng lượt: **" : "🔁 Total uses: **") + summary2.totalUses + "**  •  " + (vi ? "🟢 Có hoạt động 7 ngày: **" : "🟢 Active in 7 days: **") + summary2.activeLast7Days + "**";
  const description = summaryText + "\n\n" + (vi ? "Chọn một tài khoản bên dưới để xem chi tiết. ‘Có hoạt động’ là đã tương tác với bot trong 7 ngày gần đây, không phải trạng thái online." : "Select an account below to inspect its activity. ‘Active’ means an interaction with the bot in the last 7 days, not live online status.") + "\n" + (vi ? "Danh sách chỉ gồm tài khoản đã dùng bot; bot không thu thập IP hoặc thông tin thiết bị. Hồ sơ không hoạt động quá 90 ngày sẽ tự động được dọn." : "Only accounts that have used the bot are listed; IP addresses and device details are not collected. Inactive profiles older than 90 days are automatically removed.") + "\n\n" + (vi ? "Trang " : "Page ") + (result.page + 1) + "/" + result.totalPages;
  if (!users.length) fields.push({ name: vi ? "CHƯA CÓ DỮ LIỆU" : "NO ACTIVITY YET", value: vi ? "Chưa ghi nhận tài khoản nào tương tác với bot." : "No account interactions have been recorded yet.", inline: false });
  const components = [];
  if (users.length) components.push({ type: 1, components: [{
    type: 3,
    custom_id: "coc_owner_user_select:" + result.page,
    placeholder: vi ? "Chọn tài khoản để xem chi tiết" : "Select an account to view details",
    min_values: 1,
    max_values: 1,
    options: users.map((item) => ({
      label: clipText2(item.displayName || item.username || item.userId, 95),
      value: item.userId,
      description: clipText2((vi ? String(item.totalUses || 0) + " lượt • gần nhất " : String(item.totalUses || 0) + " uses • last seen ") + formatActivityTime(item.lastSeenAt), 100)
    }))
  }] });
  if (users.length && result.totalPages > 1) components.push({ type: 1, components: [
    { type: 2, style: 2, custom_id: "coc_owner_users_page:" + Math.max(0, result.page - 1), label: vi ? "◀ Trước" : "◀ Previous", disabled: result.page <= 0 },
    { type: 2, style: 2, custom_id: "coc_owner_users_page:" + Math.min(result.totalPages - 1, result.page + 1), label: vi ? "Tiếp theo ▶" : "Next ▶", disabled: result.page >= result.totalPages - 1 },
    { type: 2, style: 2, custom_id: "coc_owner_users_refresh", label: vi ? "Cập nhật" : "Refresh", emoji: { name: "🔄" } }
  ] });
  else components.push({ type: 1, components: [{ type: 2, style: 2, custom_id: "coc_owner_users_refresh", label: vi ? "Cập nhật danh sách" : "Refresh list", emoji: { name: "🔄" } }] });
  components.push({ type: 1, components: [{ type: 2, style: 1, custom_id: "coc_home", label: vi ? "BẢNG CHÍNH" : "MAIN MENU", emoji: { name: "🏠" } }] });
  return responseEmbeds(interaction, [makeEmbed(
    interaction,
    vi ? "THEO DÕI NGƯỜI DÙNG" : "USER ACTIVITY",
    description,
    { thumbnail: COC_APP_ICON2, fields }
  )], components);
}
__name(renderOwnerUsers, "renderOwnerUsers");
async function renderOwnerUserAudit(interaction, env, userId, page = 0) {
  if (!await isBotOwner(interaction, env)) return responseMessage(tr(interaction, "Mục này chỉ dành cho chủ bot.", "This section is available to the bot owner only."), void 0, interaction);
  const audit = await env.BOT_GATEWAY.getByName("primary").getUserAudit(userId);
  if (!audit?.profile) return responseMessage(tr(interaction, "Không tìm thấy dữ liệu hoạt động của tài khoản này.", "No activity record was found for this account."), void 0, interaction);
  const vi = isVietnamese4(interaction);
  const profile = audit.profile;
  const now = Date.now();
  const formatActivityTime = (value) => {
    const timestamp = Number(value);
    if (!Number.isFinite(timestamp) || timestamp <= 0 || timestamp > now) return "—";
    return new Date(timestamp).toLocaleString(vi ? "vi-VN" : "en-GB", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
  };
  const recent = Number(profile.lastSeenAt) > 0 && Number(profile.lastSeenAt) <= now && now - Number(profile.lastSeenAt) <= 7 * 24 * 60 * 60 * 1000;
  const actionLabels = {
    coc: vi ? "Mở bảng điều khiển" : "Opened dashboard",
    menu_player_track: vi ? "Theo dõi người chơi" : "Track player",
    menu_player_untrack: vi ? "Bỏ theo dõi người chơi" : "Untrack player",
    menu_player_tracking_list: vi ? "Danh sách người chơi" : "Player tracking list",
    menu_clan_track: vi ? "Theo dõi Hội" : "Track clan",
    menu_clan_untrack: vi ? "Bỏ theo dõi Hội" : "Untrack clan",
    menu_clan_tracking_list: vi ? "Danh sách Hội" : "Clan tracking list",
    menu_clan_search: vi ? "Tìm Hội" : "Search clans",
    menu_clan_info: vi ? "Xem thông tin Hội" : "View clan profile",
    menu_clan_members: vi ? "Xem thành viên Hội" : "View clan members",
    menu_clan_war: vi ? "Xem Chiến tranh Hội" : "View clan war",
    menu_clan_warlog: vi ? "Lịch sử Chiến tranh Hội" : "Clan war history",
    menu_cwl_group: vi ? "Nhóm Giải Chiến tranh Hội" : "CWL group",
    menu_cwl_war: vi ? "Trận Giải Chiến tranh Hội" : "CWL war",
    menu_clan_capital: vi ? "Thủ đô Hội" : "Clan Capital",
    menu_rank_players: vi ? "Xếp hạng người chơi" : "Player rankings",
    menu_rank_clans: vi ? "Xếp hạng Hội" : "Clan rankings",
    menu_rank_builder_players: vi ? "Xếp hạng căn cứ thợ xây" : "Builder player rankings",
    menu_rank_builder_clans: vi ? "Xếp hạng Hội căn cứ thợ xây" : "Builder clan rankings",
    menu_rank_capital_clans: vi ? "Xếp hạng Thủ đô Hội" : "Capital rankings",
    menu_league_list: vi ? "Danh sách giải đấu" : "League list",
    menu_league_seasons: vi ? "Mùa giải đấu" : "League seasons",
    menu_gold_pass: vi ? "Gold Pass" : "Gold Pass",
    menu_clan_labels: vi ? "Nhãn Hội" : "Clan labels",
    menu_player_labels: vi ? "Nhãn người chơi" : "Player labels",
    group_lookup: vi ? "Nhóm tra cứu người chơi" : "Player lookup section",
    group_clans: vi ? "Nhóm tính năng Hội" : "Clan section",
    group_rankings: vi ? "Nhóm bảng xếp hạng" : "Rankings section",
    group_leagues: vi ? "Nhóm giải đấu" : "Leagues section",
    lookup_search_open: vi ? "Mở tìm kiếm" : "Opened search",
    search_history: vi ? "Mở lịch sử tra cứu" : "Opened search history"
  };
  const actions = Object.entries(profile.actionCounts || {}).sort((a, b) => Number(b[1]) - Number(a[1])).slice(0, 8).map(([name, count]) => "• " + (actionLabels[name] || String(name).replace(/^menu_/, "").replace(/^coc_/, "").replaceAll("_", " ")) + ": **" + count + "**").join("\n") || "—";
  const lastAction = actionLabels[profile.lastAction] || String(profile.lastAction || "—").replace(/^menu_/, "").replace(/^coc_/, "").replaceAll("_", " ");
  const fields = [
    { name: vi ? "TÊN HIỂN THỊ" : "DISPLAY NAME", value: clipText2(profile.displayName || profile.username || "—", 100), inline: true },
    { name: vi ? "TỔNG LƯỢT TƯƠNG TÁC" : "TOTAL INTERACTIONS", value: String(profile.totalUses || 0), inline: true },
    { name: vi ? "HOẠT ĐỘNG 7 NGÀY" : "LAST 7 DAYS", value: vi ? (recent ? "🟢 Có tương tác" : "⚪ Chưa có tương tác") : (recent ? "🟢 Active" : "⚪ No activity"), inline: true },
    { name: vi ? "LẦN ĐẦU TƯƠNG TÁC" : "FIRST INTERACTION", value: formatActivityTime(profile.firstSeenAt), inline: false },
    { name: vi ? "LẦN GẦN NHẤT" : "LAST INTERACTION", value: formatActivityTime(profile.lastSeenAt), inline: false },
    { name: vi ? "THAO TÁC GẦN NHẤT" : "LAST ACTION", value: clipText2(lastAction, 100), inline: false },
    { name: vi ? "CÁC MỤC ĐÃ SỬ DỤNG NHIỀU" : "MOST USED FEATURES", value: clipText2(actions, 950), inline: false },
    { name: vi ? "ID DISCORD" : "DISCORD ID", value: String(profile.userId || userId), inline: false }
  ];
  const description = vi ? "Hồ sơ tương tác của tài khoản được chọn. Trạng thái 7 ngày chỉ phản ánh lần dùng bot gần đây, không phải online/offline. Lịch sử tìm kiếm cá nhân không hiển thị; bot không thu thập IP hoặc thiết bị." : "Interaction summary for the selected account. The 7-day indicator reflects recent bot use, not online/offline status. Personal search history is not shown; IP and device data are not collected.";
  return responseEmbeds(interaction, [makeEmbed(
    interaction,
    vi ? "CHI TIẾT HOẠT ĐỘNG" : "ACTIVITY DETAILS",
    description,
    { thumbnail: COC_APP_ICON2, fields }
  )], [{ type: 1, components: [
    { type: 2, style: 2, custom_id: "coc_owner_users_page:" + page, label: vi ? "◀ Danh sách" : "◀ User list" },
    { type: 2, style: 1, custom_id: "coc_home", label: vi ? "BẢNG CHÍNH" : "MAIN MENU", emoji: { name: "🏠" } }
  ] }]);
}
__name(renderOwnerUserAudit, "renderOwnerUserAudit");
function isEphemeralSourceMessage(interaction) {
  return (Number(interaction?.message?.flags || 0) & EPHEMERAL) !== 0;
}
__name(isEphemeralSourceMessage, "isEphemeralSourceMessage");
function isPrivateOnlyComponentInteraction(interaction) {
  const customId = String(interaction.data?.custom_id || "");
  const action = String(interaction.data?.values?.[0] || "");
  const privateHistoryIds = /* @__PURE__ */ new Set([
    "coc_history_panel",
    "coc_history_open",
    "coc_history_remove",
    "coc_history_clear",
    "coc_history_clear_confirm",
    "coc_history_clear_cancel",
    "coc_history_refresh",
    "coc_history_lookup_back"
  ]);
  return customId === "coc_system_check" || customId.startsWith("coc_owner_dashboard_") || customId.startsWith("coc_owner_alert_channel_") || customId.startsWith("coc_owner_tracking_") || customId.startsWith("coc_npref_") || customId.startsWith("coc_quick:") || customId.startsWith("coc_group_history:") || privateHistoryIds.has(customId) || customId === "coc_menu:lookup" && action === "search_history";
}
__name(isPrivateOnlyComponentInteraction, "isPrivateOnlyComponentInteraction");
function isDeferredOwnerManagementInteraction(interaction) {
  const customId = String(interaction.data?.custom_id || "");
  if (customId === "coc_owner_users_open") return true;
  if (customId === "coc_action_menu" || customId === "coc_menu:clans") {
    return String(interaction.data?.values?.[0] || "") === "owner_users";
  }
  return customId.startsWith("coc_owner_dashboard_") || customId.startsWith("coc_owner_alert_channel_") || customId.startsWith("coc_owner_tracking_") || customId === "coc_owner_users_refresh" || customId.startsWith("coc_owner_users_page:") || customId.startsWith("coc_owner_user_select:");
}
__name(isDeferredOwnerManagementInteraction, "isDeferredOwnerManagementInteraction");
function isDeferredComponentInteraction(interaction) {
  const customId = String(interaction.data?.custom_id || "");
  const action = String(interaction.data?.values?.[0] || "");
  const apiActions = ["league_list", "gold_pass", "clan_labels", "player_labels"];
  if (["coc_action_menu", "coc_menu:rankings", "coc_menu:leagues"].includes(customId) && apiActions.includes(action)) return true;
  if (customId === "coc_menu:lookup" && ["search_history", "player_tracking_list"].includes(action)) return true;
  if (customId === "coc_menu:clans" && action === "clan_tracking_list") return true;
  const exactIds = /* @__PURE__ */ new Set([
    "coc_home",
    "coc_group_history:lookup",
    "coc_clan_search_pick",
    "coc_cwl_war_pick",
    "coc_unified_name_pick",
    "coc_system_check",
    "coc_history_panel",
    "coc_history_open",
    "coc_history_remove",
    "coc_history_clear",
    "coc_history_clear_confirm",
    "coc_history_clear_cancel",
    "coc_history_refresh",
    "coc_history_lookup_back",
    "coc_gold_pass_refresh",
    "coc_league_catalogue_back"
    "coc_tracked_players_open",
    "coc_tracked_clans_open"
  ]);
  if (exactIds.has(customId)) return true;
  return [
    "coc_group:",
    "coc_clan_members_open:",
    "coc_clan_members_page:",
    "coc_cwl_war_page:",
    "coc_current_war_page:",
    "coc_raid_page:",
    "coc_raid_season_pick:",
    "coc_raid_seasons:",
    "coc_clan_report_page:",
    "coc_player_page:",
    "coc_player_report_page:",
    "coc_player_battlelog:",
    "coc_player_leaguehistory:",
    "coc_unified_report_page:",
    "coc_lr:",
    "coc_lpp:",
    "coc_lrb:",
    "coc_lsp:",
    "coc_ranking_page:",
    "coc_ranking_cursor:",
    "coc_ranking_pick",
    "coc_league_seasons_page:",
    "coc_league_season_pick:",
    "coc_league_rank_player_pick",
    "coc_league_rank_back:",
    "coc_league_catalogue_pick",
    "coc_clan_member_pick:",
    "coc_unified_name_pick:",
    "coc_unified_name_back:",
    "coc_warlog_open:",
    "coc_warlog_back:",
    "coc_warlog_pick:",
    "coc_warlog_cursor:",
    "coc_warlog_page:",
    "coc_cwl_war_pick:",
    "coc_cwl_group_open:",
    "coc_cwl_group_back:",
    "coc_tracked_open:",
    "coc_tracked_remove:",
    "coc_tracked_remove_confirm:",
    "coc_tracked_remove_cancel:",
    "coc_tracked_refresh:",
    "coc_tracked_page:",
    "coc_tracked_list_back:",
    "coc_player_track:",
    "coc_player_tracking_history:",
    "coc_tracked_players_open:",
    "coc_tracked_players_history:",
    "coc_tracked_players_history_page:",
    "coc_tracked_players_remove:",
    "coc_tracked_players_remove_confirm:",
    "coc_tracked_players_remove_cancel:",
    "coc_tracked_players_refresh:",
    "coc_tracked_players_page:",
    "coc_quick:",
    "coc_clan_search_pick:",
    "coc_clan_search_back:",
    "coc_clan_search_page:",
    "coc_labels_page:",
    "coc_labels_refresh:",
    "coc_npref_"
  ].some((prefix) => customId.startsWith(prefix));
}
__name(isDeferredComponentInteraction, "isDeferredComponentInteraction");
async function completeDeferredOwnerManagement(interaction, env, ctx) {
  let messageData;
  try {
    const response = await handleComponentInteraction(interaction, env, ctx);
    const payload = await response.json();
    if (payload?.type !== 4 || !payload?.data) {
      throw new Error("Owner panel did not return a message payload.");
    }
    messageData = { ...payload.data };
  } catch (error) {
    console.error("BOT-COC-LIO owner panel render failed:", String(error?.message || error).slice(0, 160));
    messageData = {
      content: tr(interaction, "Kh\xF4ng t\u1EA3i \u0111\u01B0\u1EE3c qu\u1EA3n l\xFD ng\u01B0\u1EDDi d\xF9ng. H\xE3y th\u1EED l\u1EA1i.", "Could not load user management. Please try again."),
      embeds: [],
      components: [],
      allowed_mentions: { parse: [] }
    };
  }
  delete messageData.flags;
  if (!Array.isArray(messageData.components)) messageData.components = [];
  messageData.components = dedupeComponentCustomIds(messageData.components);
  if (!messageData.allowed_mentions) messageData.allowed_mentions = { parse: [] };
  const token = String(interaction.token || "");
  const applicationId = String(env.DISCORD_APPLICATION_ID || "");
  if (!token || !applicationId) return;
  const url = API + "/webhooks/" + encodeURIComponent(applicationId) + "/" + encodeURIComponent(token) + "/messages/@original";
  try {
    const result = await patchDiscordInteractionMessage(env, url, messageData);
    if (!result.ok) console.error("BOT-COC-LIO owner panel update failed:", result.status, result.raw.slice(0, 180));
  } catch (error) {
    console.error("BOT-COC-LIO owner panel update failed:", String(error?.message || error).slice(0, 140));
  }
}
__name(completeDeferredOwnerManagement, "completeDeferredOwnerManagement");
async function completeDeferredInteraction(interaction, env, work) {
  let messageData;
  let workTimer;
  try {
    const timeout = new Promise((_, reject) => {
      workTimer = setTimeout(() => reject(new Error(
        isVietnamese4(interaction) ? "Tra c\u1EE9u m\u1EA5t qu\xE1 nhi\u1EC1u th\u1EDDi gian. Bot \u0111\xE3 k\u1EBFt th\xFAc y\xEAu c\u1EA7u \u0111\u1EC3 tr\xE1nh b\u1ECB treo; vui l\xF2ng th\u1EED l\u1EA1i." : "The lookup took too long. The bot stopped this request to prevent a stuck interaction; please try again."
      )), DEFERRED_WORK_TIMEOUT_MS);
    });
    const response = await Promise.race([Promise.resolve().then(work), timeout]);
    const payload = await response.json();
    if (![4, 7].includes(Number(payload?.type)) || !payload?.data) {
      throw new Error("Deferred interaction did not return a message payload.");
    }
    messageData = { ...payload.data };
  } catch (error) {
    console.error("BOT-COC-LIO deferred interaction failed:", String(error?.message || error).slice(0, 180));
    const userId = interactionUserId(interaction);
    const showTechnical = BOT_OWNER_IDS_CACHE.expiresAt > Date.now() && BOT_OWNER_IDS_CACHE.ids.includes(userId);
    messageData = {
      embeds: [makeEmbed(
        interaction,
        tr(interaction, "KH\xD4NG TH\u1EC2 HO\xC0N T\u1EA4T Y\xCAU C\u1EA6U", "REQUEST FAILED"),
        localizedError(interaction, error, showTechnical),
        { thumbnail: COC_APP_ICON2, color: 13192268 }
      )],
      components: [],
      allowed_mentions: { parse: [] }
    };
  } finally {
    if (workTimer) clearTimeout(workTimer);
  }
  const deferredEditFlags = getCocDeferredEditFlags(messageData.flags);
  if (deferredEditFlags !== null) messageData.flags = deferredEditFlags;
  else delete messageData.flags;
  if (!Array.isArray(messageData.components)) messageData.components = [];
  messageData.components = dedupeComponentCustomIds(messageData.components);
  if (!messageData.allowed_mentions) messageData.allowed_mentions = { parse: [] };
  const token = String(interaction.token || "");
  const applicationId = String(interaction.application_id || env.DISCORD_APPLICATION_ID || "");
  if (!token || !applicationId) return;
  const url = API + "/webhooks/" + encodeURIComponent(applicationId) + "/" + encodeURIComponent(token) + "/messages/@original";
  try {
    const result = await patchDiscordInteractionMessage(env, url, messageData);
    if (!result.ok) console.error("BOT-COC-LIO deferred response update failed:", result.status, result.raw.slice(0, 180));
  } catch (error) {
    console.error("BOT-COC-LIO deferred response transport failed:", String(error?.message || error).slice(0, 140));
  }
}
__name(completeDeferredInteraction, "completeDeferredInteraction");
async function renderOwnerDashboard(interaction, env) {
  if (!await isBotOwner(interaction, env)) {
    return responseMessage(tr(
      interaction,
      "B\u1EA3ng \u0111i\u1EC1u khi\u1EC3n n\xE0y ch\u1EC9 d\xE0nh cho ch\u1EE7 bot.",
      "This dashboard is available to the bot owner only."
    ), void 0, interaction);
  }
  const vi = isVietnamese4(interaction);
  const now = Date.now();
  const day = getOwnerDashboardDayKey(now);
  const stub = env.BOT_GATEWAY.getByName("primary");
  const currentGuildId = String(interaction?.guild_id || "");
  const hasCurrentGuild = /^\d{16,22}$/.test(currentGuildId);
  const safeLoad = /* @__PURE__ */ __name(async (operation, fallback) => {
    try {
      return await operation();
    } catch {
      return fallback;
    }
  }, "safeLoad");
  const [
    activitySummary,
    activityDaily,
    cocDaily,
    trackedSummary,
    apiSummary,
    workerMetrics,
    storageMetrics,
    trackedPlayersInGuild,
    trackedClansInGuild
  ] = await Promise.all([
    safeLoad(() => stub.getUserActivitySummary(), {}),
    safeLoad(() => stub.getDailyActivityMetrics(day), null),
    safeLoad(() => stub.getDailyCocMetrics(day), null),
    safeLoad(() => stub.getTrackedClanSummary(), {}),
    safeLoad(() => stub.getApiMetricsSummary(7), { status: "no_data", windowDays: 7, services: {}, totals: {} }),
    safeLoad(() => stub.getWorkerAnalyticsMetrics(), { status: "unavailable" }),
    safeLoad(() => stub.getDurableObjectStorageMetrics(), { status: "unavailable" }),
    hasCurrentGuild ? safeLoad(() => stub.getTrackedPlayers(currentGuildId), []) : Promise.resolve([]),
    hasCurrentGuild ? safeLoad(() => stub.getTrackedClans(currentGuildId), []) : Promise.resolve([])
  ]);
  const ownerNotificationChannel = await stub.getOwnerNotificationChannel();
  const ownerChannelLabel = ownerNotificationChannel ? (await resolveDiscordChannelLabels(env, [ownerNotificationChannel], vi ? "Tên kênh không khả dụng" : "Channel name unavailable")).get(ownerNotificationChannel) : "";
  const resourceAlertStatus = buildResourceAlertConfiguration({
    channelId: env.BOT_OWNER_ALERT_CHANNEL_ID || ownerNotificationChannel,
    limits: {
      doStorageBytes: env.CLOUDFLARE_DO_STORAGE_LIMIT_BYTES,
      workerRequests24h: env.CLOUDFLARE_WORKER_REQUESTS_LIMIT_24H,
      workerCpuTimeUs24h: env.CLOUDFLARE_WORKER_CPU_TIME_LIMIT_US_24H,
      doReadUnits24h: env.CLOUDFLARE_DO_STORAGE_READ_UNITS_LIMIT_24H,
      doWriteUnits24h: env.CLOUDFLARE_DO_STORAGE_WRITE_UNITS_LIMIT_24H
    },
    apiTokenConfigured: Boolean(env.CLOUDFLARE_ANALYTICS_TOKEN)
  });
  const embeds = buildOwnerDashboardEmbeds({
    locale: vi ? "vi" : "en",
    day,
    generatedAt: now,
    activitySummary,
    activityDaily,
    cocDaily,
    trackedSummary,
    apiSummary,
    workerMetrics,
    storageMetrics,
    resourceAlertStatus
  }).map((item) => makeEmbed(interaction, item.title, item.description, {
    thumbnail: COC_APP_ICON2,
    color: item.color,
    fields: item.fields
  }));
  if (hasCurrentGuild) {
    embeds.push(makeEmbed(
      interaction,
      tr(interaction, "THEO D\xD5I TRONG M\xC1Y CH\u1EE6 HI\u1EC6N T\u1EA0I", "TRACKING IN THIS SERVER"),
      tr(
        interaction,
        "Khu v\u1EF1c ch\u1EE7 bot c\xF3 l\u1ED1i t\u1EAFt \u0111\u1EC3 xem danh s\xE1ch L\xE0ng v\xE0 H\u1ED9i \u0111ang \u0111\u01B0\u1EE3c theo d\xF5i trong m\xE1y ch\u1EE7 Discord hi\u1EC7n t\u1EA1i.",
        "Owner controls include shortcuts to inspect the tracked village and clan lists for the current Discord server."
      ),
      {
        thumbnail: getCocIconUrl(1000001, { language: vi ? "vi" : "en", level: 19 }) || COC_APP_ICON2,
        fields: [
          { name: tr(interaction, "L\xE0ng \u0111ang theo d\xF5i", "Tracked villages"), value: String(new Set(trackedPlayersInGuild.map((record) => record.tag)).size), inline: true },
          { name: tr(interaction, "H\u1ED9i \u0111ang theo d\xF5i", "Tracked clans"), value: String(new Set(trackedClansInGuild.map((record) => record.tag)).size), inline: true },
          { name: tr(interaction, "K\xEAnh th\xF4ng b\xE1o to\xE0n c\u1EE5c", "DM mirror channel"), value: ownerNotificationChannel ? ownerChannelLabel || tr(interaction, "Tên kênh không khả dụng", "Channel name unavailable") : tr(interaction, "Ch\u01B0a ch\u1ECDn k\xEAnh", "No channel selected"), inline: false }
        ]
      }
    ));
  }
  const buttons = [
    {
      type: 2,
      style: 4,
      custom_id: "coc_owner_dashboard_refresh",
      label: tr(interaction, "L\xE0m m\u1EDBi th\u1ED1ng k\xEA", "Refresh metrics"),
      emoji: { name: "\u{1F504}" }
    },
    {
      type: 2,
      style: 4,
      custom_id: "coc_owner_tracking_open:players",
      label: tr(interaction, "Theo d\xF5i L\xE0ng/H\u1ED9i", "Tracked villages / clans"),
      emoji: { name: "\u{1F514}" }
    },
    {
      type: 2,
      style: 4,
      custom_id: "coc_system_check",
      label: tr(interaction, "Ki\u1EC3m tra h\u1EC7 th\u1ED1ng", "System check"),
      emoji: { name: "\u{1FA7A}" }
    },
    {
      type: 2,
      style: 4,
      custom_id: "coc_owner_users_open",
      label: tr(interaction, "Ng\u01B0\u1EDDi d\xF9ng", "Users"),
      emoji: { name: "\u{1F465}" }
    },
    ...hasCurrentGuild ? [
      {
        type: 2,
        style: 2,
        custom_id: "coc_owner_tracking_players",
        label: tr(interaction, "Theo d\xF5i L\xE0ng", "Tracked villages"),
        emoji: { name: "\u{1F3D8}\uFE0F" }
      },
      {
        type: 2,
        style: 2,
        custom_id: "coc_owner_tracking_clans",
        label: tr(interaction, "Theo d\xF5i H\u1ED9i", "Tracked clans"),
        emoji: { name: "\u{1F3F0}" }
      }
    ] : [],
    {
      type: 2,
      style: 1,
      custom_id: "coc_home",
      label: tr(interaction, "B\u1EA2NG CH\xCDNH", "MAIN MENU"),
      emoji: { name: "\u{1F3E0}" }
    }
  ];
  const buttonRows = [];
  for (let index = 0; index < buttons.length; index += 5) {
    buttonRows.push({ type: 1, components: buttons.slice(index, index + 5) });
  }
  if (hasCurrentGuild) {
    buttonRows.push({ type: 1, components: [{
      type: 8,
      custom_id: "coc_owner_alert_channel_select",
      placeholder: tr(interaction, "Ch\u1ECDn k\xEAnh th\xF4ng b\xE1o chung cho t\u1EA5t c\u1EA3 ng\u01B0\u1EDDi d\xF9ng", "Select the channel that receives copies of tracking DMs"),
      channel_types: [0, 5],
      min_values: 1,
      max_values: 1
    }] });
    buttonRows.push({ type: 1, components: [{
      type: 2,
      style: 4,
      custom_id: "coc_owner_alert_channel_clear",
      label: tr(interaction, "T\u1EAFt k\xEAnh th\xF4ng b\xE1o chung", "Disable DM mirror channel"),
      disabled: !ownerNotificationChannel
    }] });
  }
  return responseEmbeds(interaction, embeds, buttonRows);
}
__name(renderOwnerDashboard, "renderOwnerDashboard");
async function renderOwnerTracking(interaction, env, kind = "players", after = "") {
  if (!await isBotOwner(interaction, env)) {
    return responseMessage(tr(interaction, "M\u1EE5c theo d\xF5i n\xE0y ch\u1EC9 d\xE0nh cho ch\u1EE7 bot.", "This tracking view is available to the bot owner only."), void 0, interaction);
  }
  const type = kind === "clans" ? "clans" : "players";
  const vi = isVietnamese4(interaction);
  const result = await env.BOT_GATEWAY.getByName("primary").getOwnerTrackedItems(type, after, 8);
  const ownerChannelIds = (result.items || []).flatMap((item) => (item.subscribers || []).map((person) => person.channelId));
  const ownerChannelLabels = await resolveDiscordChannelLabels(env, ownerChannelIds, vi ? "Tên kênh không khả dụng" : "Channel name unavailable");
  const dateText = /* @__PURE__ */ __name((value) => Number(value) > 0 ? new Date(Number(value)).toLocaleString(vi ? "vi-VN" : "en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }) : "\u2014", "dateText");
  const fields = result.items.map((item, index) => {
    const snapshot = item.snapshot || {};
    const subscriberNames = (item.subscribers || []).slice(0, 6).map((person) => { const userId = /^\d{16,22}$/.test(String(person.userId || "")) ? String(person.userId) : ""; const displayName = userId ? "<@" + userId + "> (" + clipText2(person.displayName, 70) + ")" : clipText2(person.displayName || "Ng\u01B0\u1EDDi \u0111\u0103ng k\xFD c\u0169", 70); const channelId = /^\d{16,22}$/.test(String(person.channelId || "")) ? String(person.channelId) : ""; return displayName + " → " + (channelId ? ownerChannelLabels.get(channelId) || tr(interaction, "Tên kênh không khả dụng", "Channel name unavailable") : "—"); }).concat((item.subscribers || []).length > 6 ? ["+" + ((item.subscribers || []).length - 6) + (vi ? " người khác" : " more subscribers")] : []).join("\n");
    const facts = type === "players" ? [
      snapshot.townHallLevel === null ? "" : "TH" + fmt2(snapshot.townHallLevel),
      snapshot.expLevel === null ? "" : "XP " + fmt2(snapshot.expLevel),
      snapshot.trophies === null ? "" : "\u{1F3C6} " + fmt2(snapshot.trophies),
      snapshot.league || "",
      snapshot.clanName || ""
    ].filter(Boolean).join(" \u2022 ") : [
      snapshot.clanLevel === null ? "" : (vi ? "C\u1EA5p h\u1ED9i " : "Clan level ") + fmt2(snapshot.clanLevel),
      snapshot.members === null ? "" : (vi ? "Th\xE0nh vi\xEAn " : "Members ") + fmt2(snapshot.members),
      snapshot.clanPoints === null ? "" : (vi ? "\u0110i\u1EC3m " : "Points ") + fmt2(snapshot.clanPoints),
      snapshot.warState || ""
    ].filter(Boolean).join(" \u2022 ");
    return {
      name: index + 1 + ". " + clipText2(item.name, 70) + " \u2022 " + item.tag,
      value: (facts || tr(interaction, "Ch\u01B0a c\xF3 d\u1EEF li\u1EC7u t\xF3m t\u1EAFt", "No summary data")) + "\n" + (vi ? "Ng\u01B0\u1EDDi \u0111\u0103ng k\xFD: " : "Subscribers: ") + (subscriberNames || tr(interaction, "Ch\u01B0a x\xE1c \u0111\u1ECBnh", "Unknown")) + "\n" + (vi ? "M\xE1y ch\u1EE7 Discord: " : "Discord server: ") + item.guildId + "\n" + (vi ? "B\u1EAFt \u0111\u1EA7u: " : "Started: ") + dateText(item.addedAt) + " \u2022 " + (vi ? "Ki\u1EC3m tra g\u1EA7n nh\u1EA5t: " : "Last checked: ") + dateText(item.lastPollAt),
      inline: false
    };
  });
  if (!fields.length) fields.push({
    name: vi ? "CH\u01AFA C\xD3 \u0110\u0102NG K\xDD THEO D\xD5I" : "NO ACTIVE SUBSCRIPTIONS",
    value: type === "players" ? tr(interaction, "Ch\u01B0a c\xF3 L\xE0ng n\xE0o \u0111\u01B0\u1EE3c theo d\xF5i tr\xEAn c\xE1c m\xE1y ch\u1EE7 Discord.", "No villages are currently tracked across Discord servers.") : tr(interaction, "Ch\u01B0a c\xF3 H\u1ED9i n\xE0o \u0111\u01B0\u1EE3c theo d\xF5i tr\xEAn c\xE1c m\xE1y ch\u1EE7 Discord.", "No clans are currently tracked across Discord servers."),
    inline: false
  });
  const controls = [
    { type: 2, style: type === "players" ? 1 : 2, custom_id: "coc_owner_tracking_open:players", label: tr(interaction, "L\xC0NG", "VILLAGES") },
    { type: 2, style: type === "clans" ? 1 : 2, custom_id: "coc_owner_tracking_open:clans", label: tr(interaction, "H\u1ED8I", "CLANS") },
    { type: 2, style: 2, custom_id: "coc_owner_tracking_refresh:" + type + ":" + encodeURIComponent(after), label: tr(interaction, "L\xE0m m\u1EDBi", "Refresh"), emoji: { name: "\u{1F504}" } },
    { type: 2, style: 2, custom_id: "coc_owner_dashboard_open", label: tr(interaction, "B\u1EA3ng ch\u1EE7 bot", "Owner dashboard"), emoji: { name: "\u{1F6E0}\uFE0F" } }
  ];
  if (result.hasMore && result.nextCursor) controls.splice(2, 0, {
    type: 2,
    style: 1,
    custom_id: "coc_owner_tracking_page:" + type + ":" + encodeURIComponent(result.nextCursor),
    label: tr(interaction, "Xem ti\u1EBFp", "Next page"),
    emoji: { name: "\u27A1\uFE0F" }
  });
  else if (after) controls.splice(2, 0, {
    type: 2,
    style: 2,
    custom_id: "coc_owner_tracking_open:" + type,
    label: tr(interaction, "V\u1EC1 \u0111\u1EA7u", "Back to first"),
    emoji: { name: "\u21A9\uFE0F" }
  });
  const description = type === "players" ? tr(
    interaction,
    "Danh s\xE1ch L\xE0ng \u0111ang \u0111\u01B0\u1EE3c bot theo d\xF5i tr\xEAn t\u1EA5t c\u1EA3 m\xE1y ch\u1EE7 Discord. \u0110\xE2y l\xE0 b\u1EA3ng ri\xEAng c\u1EE7a ch\u1EE7 bot; m\u1ED7i m\xE1y ch\u1EE7 v\u1EABn qu\u1EA3n l\xFD \u0111\u0103ng k\xFD c\u1EE7a m\xECnh.",
    "Villages currently tracked by the bot across all Discord servers. This is an owner-only view; each server still manages its own subscriptions."
  ) : tr(
    interaction,
    "Danh s\xE1ch H\u1ED9i \u0111ang \u0111\u01B0\u1EE3c bot theo d\xF5i tr\xEAn t\u1EA5t c\u1EA3 m\xE1y ch\u1EE7 Discord. \u0110\xE2y l\xE0 b\u1EA3ng ri\xEAng c\u1EE7a ch\u1EE7 bot; m\u1ED7i m\xE1y ch\u1EE7 v\u1EABn qu\u1EA3n l\xFD \u0111\u0103ng k\xFD c\u1EE7a m\xECnh.",
    "Clans currently tracked by the bot across all Discord servers. This is an owner-only view; each server still manages its own subscriptions."
  );
  return responseEmbeds(interaction, [makeEmbed(
    interaction,
    type === "players" ? tr(interaction, "THEO D\xD5I L\xC0NG \u2022 CH\u1EE6 BOT", "VILLAGE TRACKING \u2022 BOT OWNER") : tr(interaction, "THEO D\xD5I H\u1ED8I \u2022 CH\u1EE6 BOT", "CLAN TRACKING \u2022 BOT OWNER"),
    description + "\n" + (vi ? "\u0110ang hi\u1EC3n th\u1ECB: " : "Displayed: ") + result.items.length + (vi ? " \u0111\u0103ng k\xFD" : " subscriptions") + (result.hasMore ? " \u2022 " + (vi ? "c\xF2n trang ti\u1EBFp" : "more available") : ""),
    { thumbnail: COC_APP_ICON2, fields }
  )], [{ type: 1, components: controls }]);
}
__name(renderOwnerTracking, "renderOwnerTracking");
async function renderSystemDiagnostics(interaction, env) {
  if (!await isBotOwner(interaction, env)) {
    return responseMessage(tr(
      interaction,
      "M\u1EE5c ki\u1EC3m tra h\u1EC7 th\u1ED1ng ch\u1EC9 d\xE0nh cho ch\u1EE7 bot.",
      "System diagnostics are available to the bot owner only."
    ), void 0, interaction);
  }
  const vi = isVietnamese4(interaction);
  const now = Date.now();
  const workerConfigured = Boolean(env.DISCORD_BOT_TOKEN && env.DISCORD_APPLICATION_ID && env.DISCORD_PUBLIC_KEY);
  const apiTokenConfigured = Boolean(env.COC_API_TOKEN);
  const stub = env.BOT_GATEWAY.getByName("primary");
  let snapshot = null;
  let storageError = "";
  try {
    snapshot = await stub.getDiagnosticsSnapshot();
  } catch (error) {
    storageError = localizedError(interaction, error, true).slice(0, 160);
  }
  let apiOk = false;
  let apiDetail = "";
  let resultCount = null;
  try {
    const result = await cocApi(env, "/clans?name=RoyaleAPI&limit=1", { noCache: true });
    apiOk = true;
    resultCount = Array.isArray(result?.items) ? result.items.length : 0;
    apiDetail = tr(
      interaction,
      "Truy v\u1EA5n th\u1EADt th\xE0nh c\xF4ng \u2022 M\xE1y ch\u1EE7 trung gian ph\u1EA3n h\u1ED3i.",
      "Live lookup succeeded \u2022 Proxy responded."
    );
  } catch (error) {
    apiDetail = localizedError(interaction, error, true);
  }
  let commandsAvailable = false;
  let commandCount = null;
  let commandDetail = "";
  try {
    const commands = await discord(env, "/applications/" + encodeURIComponent(env.DISCORD_APPLICATION_ID || "") + "/commands");
    commandCount = Array.isArray(commands) ? commands.length : null;
    commandsAvailable = Array.isArray(commands) && commands.some(
      (command) => String(command?.name || "") === "coc" && Number(command?.type || 1) === 1
    );
    commandDetail = commandsAvailable ? tr(interaction, "Discord tr\u1EA3 v\u1EC1 slash command /coc.", "Discord returned the /coc slash command.") : tr(interaction, "Kh\xF4ng th\u1EA5y slash command /coc trong danh s\xE1ch Discord.", "The /coc slash command is missing from Discord's command list.");
  } catch (error) {
    commandDetail = localizedError(interaction, error, true).slice(0, 160);
  }
  const gatewayStatus = snapshot?.gatewayStatus || null;
  const health = buildDiagnosticsHealth({
    workerConfigured,
    apiTokenConfigured,
    storageAvailable: Boolean(snapshot),
    gatewayStatus,
    apiLive: apiOk,
    apiCheck: snapshot?.apiCheck,
    commandsAvailable,
    commandsRegistered: snapshot?.commandsRegistered === true,
    scheduledTasks: snapshot?.scheduledTasks
  }, now);
  const statusText = /* @__PURE__ */ __name((state) => ({
    ok: tr(interaction, "\u0110\u1EA1t", "OK"),
    warning: tr(interaction, "C\u1EA3nh b\xE1o", "Warning"),
    error: tr(interaction, "L\u1ED7i", "Error"),
    pending: tr(interaction, "Ch\u01B0a c\xF3 d\u1EEF li\u1EC7u", "No data yet")
  })[state] || tr(interaction, "Kh\xF4ng r\xF5", "Unknown"), "statusText");
  const formatTime = /* @__PURE__ */ __name((value) => {
    const timestamp = Number(value);
    return Number.isFinite(timestamp) && timestamp > 0 && timestamp <= 864e13 ? new Date(timestamp).toLocaleString(vi ? "vi-VN" : "en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }) : "\u2014";
  }, "formatTime");
  const formatAge = /* @__PURE__ */ __name((value) => formatDiagnosticAge(value, vi ? "vi" : "en"), "formatAge");
  const taskLabels = {
    gateway: tr(interaction, "K\u1EBFt n\u1ED1i Gateway", "Gateway connection"),
    "resource-alerts": tr(interaction, "C\u1EA3nh b\xE1o t\xE0i nguy\xEAn", "Resource alerts"),
    "retention-cleanup": tr(interaction, "D\u1ECDn d\u1EEF li\u1EC7u h\u1EBFt h\u1EA1n", "Retention cleanup"),
    recovery: tr(interaction, "L\u1ECBch ph\u1EE5c h\u1ED3i", "Recovery alarm"),
    commands: tr(interaction, "\u0110\u0103ng k\xFD l\u1EC7nh", "Command registration"),
    "coc-api": tr(interaction, "Ki\u1EC3m tra API CoC", "CoC API check"),
    "tracked-clans": tr(interaction, "Theo d\xF5i bang h\u1ED9i", "Tracked clans"),
    "tracked-players": tr(interaction, "Theo d\xF5i ng\u01B0\u1EDDi ch\u01A1i", "Tracked players"),
    "change-notification-delivery": tr(interaction, "G\u1EEDi th\xF4ng b\xE1o thay \u0111\u1ED5i", "Change notification delivery"),
    "tracked-player-history-retention": tr(interaction, "D\u1ECDn l\u1ECBch s\u1EED theo d\xF5i ng\u01B0\u1EDDi ch\u01A1i", "Player tracking history cleanup"),
    "tracked-clan-history-retention": tr(interaction, "D\u1ECDn l\u1ECBch s\u1EED theo d\xF5i bang h\u1ED9i", "Clan tracking history cleanup")
  };
  const taskLines = DIAGNOSTIC_TASK_NAMES.map((name) => {
    const task = health.tasks[name];
    return statusText(task.state) + " \u2022 " + taskLabels[name] + " \u2022 " + (task.finishedAt ? formatTime(task.finishedAt) : "\u2014") + (task.durationMs === null ? "" : " \u2022 " + task.durationMs + " ms") + (task.error ? "\n" + clipText2(localizedError(interaction, task.error, true), 180) : "");
  });
  const gatewayAck = health.gatewayAckAgeMs === null ? tr(interaction, "Ch\u01B0a nh\u1EADn ACK", "No ACK received yet") : formatAge(health.gatewayAckAgeMs);
  const apiCheck = snapshot?.apiCheck || {};
  const recommendations = [];
  if (!workerConfigured) recommendations.push(tr(interaction, "Ki\u1EC3m tra c\u1EA5u h\xECnh Discord Application/Bot trong m\xF4i tr\u01B0\u1EDDng Worker.", "Check the Discord Application/Bot Worker configuration."));
  if (!apiTokenConfigured || !apiOk) recommendations.push(tr(interaction, "Ki\u1EC3m tra kh\xF3a API CoC, IP \u0111\u01B0\u1EE3c c\u1EA5p quy\u1EC1n v\xE0 tr\u1EA1ng th\xE1i m\xE1y ch\u1EE7 trung gian.", "Check the CoC API key, allowed IP and proxy availability."));
  if (!gatewayStatus?.online) recommendations.push(tr(interaction, "Ki\u1EC3m tra k\u1EBFt n\u1ED1i Gateway, quy\u1EC1n Intent trong Developer Portal v\xE0 nh\u1EADt k\xFD Worker.", "Check Gateway connectivity, privileged intents in the Developer Portal and Worker logs."));
  if (!commandsAvailable) recommendations.push(tr(interaction, "Ki\u1EC3m tra \u0111\u0103ng k\xFD slash command /coc v\xE0 quy\u1EC1n \u1EE9ng d\u1EE5ng Discord.", "Check /coc slash-command registration and Discord application permissions."));
  if (!snapshot) recommendations.push(tr(interaction, "Kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c Durable Object; ki\u1EC3m tra binding BOT_GATEWAY v\xE0 nh\u1EADt k\xFD Worker.", "Durable Object could not be read; check the BOT_GATEWAY binding and Worker logs."));
  if (health.checks.cron !== "ok") recommendations.push(tr(interaction, "Cron ch\u01B0a c\xF3 l\u1EA7n ch\u1EA1y m\u1EDBi trong 3 ph\xFAt ho\u1EB7c m\u1ED9t t\xE1c v\u1EE5 n\u1EC1n b\xE1o l\u1ED7i; ki\u1EC3m tra trigger v\xE0 nh\u1EADt k\xFD.", "Cron has no recent run within 3 minutes or a background task failed; check the trigger and logs."));
  if (health.checks.gatewayAck !== "ok" && gatewayStatus?.online) recommendations.push(tr(interaction, "Heartbeat ACK \u0111\xE3 c\u0169 ho\u1EB7c ch\u01B0a c\xF3; theo d\xF5i Gateway reconnect.", "Gateway heartbeat ACK is stale or missing; inspect Gateway reconnects."));
  const overallLabel = health.overall === "ok" ? tr(interaction, "T\u1EA5t c\u1EA3 ki\u1EC3m tra ch\xEDnh \u0111\u1EA1t.", "All primary checks passed.") : health.overall === "warning" ? tr(interaction, "H\u1EC7 th\u1ED1ng c\xF3 c\u1EA3nh b\xE1o c\u1EA7n theo d\xF5i.", "The system has warnings to review.") : tr(interaction, "C\xF3 th\xE0nh ph\u1EA7n ch\xEDnh \u0111ang l\u1ED7i.", "A primary component is failing.");
  const color = health.overall === "ok" ? 5090681 : health.overall === "warning" ? 14067791 : 13192268;
  const fields = [
    {
      name: "1. WORKER / DURABLE OBJECT",
      value: statusText(health.checks.worker) + " \u2022 " + tr(interaction, "Discord c\u1EA5u h\xECnh", "Discord configured") + ": " + (workerConfigured ? "OK" : tr(interaction, "Thi\u1EBFu", "Missing")) + "\n" + tr(interaction, "Token API CoC", "CoC API token") + ": " + (apiTokenConfigured ? "OK" : tr(interaction, "Thi\u1EBFu", "Missing")) + "\n" + tr(interaction, "\u0110\u1ECDc Durable Object", "Durable Object read") + ": " + (snapshot ? "OK" : statusText("error")) + (storageError ? "\n" + clipText2(storageError, 160) : ""),
      inline: false
    },
    {
      name: "2. DISCORD GATEWAY",
      value: statusText(health.checks.gateway) + " \u2022 " + (gatewayStatus?.online ? tr(interaction, "Tr\u1EF1c tuy\u1EBFn", "Online") : tr(interaction, "Ngo\u1EA1i tuy\u1EBFn", "Offline")) + "\n" + tr(interaction, "Tr\u1EA1ng th\xE1i", "State") + ": " + (gatewayStatus ? translateGatewayState(gatewayStatus.state, vi ? "vi" : "en") : tr(interaction, "Kh\xF4ng kh\u1EA3 d\u1EE5ng", "Unavailable")) + " \u2022 " + tr(interaction, "M\xE1y ch\u1EE7", "Servers") + ": " + fmt2(gatewayStatus?.guildCount || 0) + "\n" + tr(interaction, "Heartbeat ACK g\u1EA7n nh\u1EA5t", "Last heartbeat ACK") + ": " + gatewayAck + "\n" + tr(interaction, "READY g\u1EA7n nh\u1EA5t", "Last READY") + ": " + formatTime(gatewayStatus?.lastReadyAt) + (gatewayStatus?.error ? "\n" + tr(interaction, "L\u1ED7i g\u1EA7n nh\u1EA5t", "Last error") + ": " + clipText2(localizedError(interaction, gatewayStatus.error, true), 180) : ""),
      inline: false
    },
    {
      name: "3. API CLASH OF CLANS",
      value: statusText(health.checks.apiLive) + " \u2022 " + apiDetail + (resultCount === null ? "" : "\n" + tr(interaction, "K\u1EBFt qu\u1EA3 m\u1EABu", "Sample results") + ": " + resultCount) + "\n" + tr(interaction, "Ki\u1EC3m tra \u0111\u1ECBnh k\u1EF3", "Scheduled check") + ": " + statusText(health.checks.apiScheduled) + " \u2022 " + statusText(apiCheck.state || "pending") + "\n" + tr(interaction, "L\u1EA7n ki\u1EC3m tra", "Last check") + ": " + formatTime(apiCheck.checkedAt) + " \u2022 " + tr(interaction, "L\u1EA7n ti\u1EBFp theo", "Next check") + ": " + formatTime(apiCheck.nextCheckAt) + (apiCheck.error ? "\n" + clipText2(localizedError(interaction, apiCheck.error, true), 180) : ""),
      inline: false
    },
    {
      name: "4. DISCORD SLASH COMMAND",
      value: statusText(health.checks.commands) + " \u2022 " + commandDetail + (commandCount === null ? "" : "\n" + tr(interaction, "T\u1ED5ng l\u1EC7nh \u1EE9ng d\u1EE5ng", "Application commands") + ": " + commandCount) + "\n" + tr(interaction, "D\u1EA5u \u0111\u0103ng k\xFD n\u1ED9i b\u1ED9", "Internal registration marker") + ": " + statusText(health.checks.commandRegistration),
      inline: false
    },
    {
      name: vi ? "5. CRON / T\xC1C V\u1EE4 N\u1EC0N" : "5. CRON / BACKGROUND TASKS",
      value: statusText(health.checks.cron) + " \u2022 " + tr(interaction, "L\u1EA7n ho\xE0n t\u1EA5t m\u1EDBi nh\u1EA5t", "Latest task completion") + ": " + formatTime(health.latestTaskAt) + " \u2022 " + tr(interaction, "C\xE1ch \u0111\xE2y", "Age") + ": " + formatAge(health.cronAgeMs) + "\n" + taskLines.join("\n"),
      inline: false
    },
    {
      name: vi ? "K\u1EBET LU\u1EACN / G\u1EE2I \xDD X\u1EEC L\xDD" : "SUMMARY / NEXT ACTION",
      value: overallLabel + (recommendations.length ? "\n\u2022 " + recommendations.slice(0, 5).join("\n\u2022 ") : ""),
      inline: false
    },
    {
      name: vi ? "KI\u1EC2M TRA L\xDAC" : "CHECKED AT",
      value: formatTime(now),
      inline: true
    }
  ];
  const buttons = [
    {
      type: 2,
      style: 4,
      label: tr(interaction, "Ki\u1EC3m tra l\u1EA1i", "Check again"),
      emoji: { name: "\u{1F504}" },
      custom_id: "coc_system_check"
    },
    {
      type: 2,
      style: 1,
      label: tr(interaction, "B\u1EA2NG CH\xCDNH", "MAIN MENU"),
      emoji: { name: "\u{1F3E0}" },
      custom_id: "coc_home"
    }
  ];
  return responseEmbeds(interaction, [makeEmbed(
    interaction,
    tr(interaction, "KI\u1EC2M TRA H\u1EC6 TH\u1ED0NG BOT-COC-LIO", "BOT-COC-LIO SYSTEM DIAGNOSTICS"),
    overallLabel,
    { thumbnail: COC_APP_ICON2, color, fields }
  )], [{ type: 1, components: buttons }]);
}
__name(renderSystemDiagnostics, "renderSystemDiagnostics");

async function handleComponentInteraction(interaction, env, ctx) {
  const customId = String(interaction.data?.custom_id || "");
  const allowedComponent = ["coc_lookup_player", "coc_lookup_clan", "coc_track_player", "coc_track_clan", "coc_tracked_players_open", "coc_tracked_clans_open"].includes(customId) || customId === "coc_help" || customId === "coc_home" || customId === "coc_group:lookup" || customId === "coc_group:clans" || customId === "coc_menu:lookup" || customId === "coc_menu:clans" || customId.startsWith("coc_group_page:") || customId.startsWith("coc_tracked_history:") || customId.startsWith("coc_tracked_remove:") || customId.startsWith("coc_tracked_remove_confirm:") || customId.startsWith("coc_tracked_remove_cancel:") || customId.startsWith("coc_tracked_refresh:") || customId.startsWith("coc_tracked_page:") || customId.startsWith("coc_tracked_clan_history_page:") || customId.startsWith("coc_tracked_players_history:") || customId.startsWith("coc_tracked_players_history_page:") || customId.startsWith("coc_tracked_players_remove:") || customId.startsWith("coc_tracked_players_remove_confirm:") || customId.startsWith("coc_tracked_players_remove_cancel:") || customId.startsWith("coc_tracked_players_refresh:") || customId.startsWith("coc_tracked_players_page:") || customId.startsWith("coc_npref_") || customId === "coc_system_check" || customId.startsWith("coc_owner_dashboard_") || customId.startsWith("coc_owner_alert_channel_") || customId.startsWith("coc_owner_tracking_") || customId.startsWith("coc_quick:") || customId === "coc_owner_users_open" || customId === "coc_owner_users_refresh" || customId.startsWith("coc_owner_users_page:") || customId.startsWith("coc_owner_user_select:");
  if (!allowedComponent) {
    return responseMessage(tr(
      interaction,
      "Bot hi\u1EC7n ch\u1EC9 h\u1ED7 tr\u1EE3 c\u1EA5u h\xECnh theo d\xF5i v\xE0 xem l\u1ECBch s\u1EED th\xF4ng b\xE1o. H\xE3y m\u1EDF /coc.",
      "The bot now supports tracking controls and notification history only. Open /coc."
    ), void 0, interaction);
  }
  if (customId === "coc_lookup_player") return modalForAction("player_lookup", interaction);
  if (customId === "coc_lookup_clan") return modalForAction("clan_lookup", interaction);
  if (customId === "coc_track_player") return modalForAction("player_track", interaction);
  if (customId === "coc_track_clan") return modalForAction("clan_track", interaction);
  if (customId === "coc_tracked_players_open") return renderTrackedPlayers(interaction, env, 0);
  if (customId === "coc_tracked_clans_open") return renderTrackedClans(interaction, env, 0);
  if (customId.startsWith("coc_group_page:")) {
    const [, group, rawPage] = customId.split(":");
    const page = Number(rawPage);
    if (group !== "clans" || !Number.isSafeInteger(page) || page < 0) {
      return responseMessage(tr(interaction, "Trang danh m\u1EE5c kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid feature menu page."), void 0, interaction);
    }
    return renderCocGroupMenu(interaction, group, env, false, page);
  }
  if (customId.startsWith("coc_group:")) {
    const group = customId.slice("coc_group:".length);
    return renderCocGroupMenu(interaction, group, env, false, 0);
  }
  if (customId.startsWith("coc_group_search:")) {
    const group = customId.slice("coc_group_search:".length);
    if (group !== "lookup") return responseMessage(tr(interaction, "M\u1EE5c t\xECm ki\u1EBFm kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid search section."), void 0, interaction);
    return modalForAction("unified_lookup", interaction);
  }
  if (customId === "coc_action_menu" || customId.startsWith("coc_menu:")) {
    const action = String(interaction.data?.values?.[0] || "");
    if (customId.startsWith("coc_menu:")) {
      const group = customId.slice("coc_menu:".length);
      const allowed = {
        lookup: ["player_track", "player_untrack", "player_tracking_list"],
        clans: ["clan_track", "clan_untrack", "clan_tracking_list"],
        rankings: [],
        leagues: []
      };
      if (!allowed[group]?.includes(action)) return responseMessage(tr(interaction, "M\u1EE5c ch\u1ECDn kh\xF4ng h\u1EE3p l\u1EC7. H\xE3y m\u1EDF l\u1EA1i /coc.", "Invalid menu selection. Reopen /coc."), void 0, interaction);
    }
    if (action === "search_history") return responseMessage(tr(
      interaction,
      "L\u1ECBch s\u1EED tra c\u1EE9u \u0111\xE3 \u0111\u01B0\u1EE3c t\u1EAFt trong ch\u1EBF \u0111\u1ED9 ch\u1EC9 theo d\xF5i thay \u0111\u1ED5i.",
      "Lookup history is disabled in notification-only mode."
    ), void 0, interaction);
    if (action === "owner_users") return renderOwnerUsers(interaction, env, 0);
    if (action === "clan_tracking_list") return renderTrackedClans(interaction, env, 0);
    if (action === "player_tracking_list") return renderTrackedPlayers(interaction, env, 0);
    const direct = { league_list: "league_catalogues", gold_pass: "gold_pass", clan_labels: "clan_labels", player_labels: "player_labels" };
    if (direct[action]) return handleCommand({ ...interaction, data: { name: direct[action], options: [] } }, env, ctx);
    return modalForAction(action, interaction);
  }
  if (customId === "coc_help") return renderCocHelp(interaction);
  if (customId === "coc_home") return dashboardMessage(interaction, env, true);
  if (customId === "coc_system_check") return renderSystemDiagnostics(interaction, env);
  if (customId === "coc_gold_pass_refresh") return COC_API_VIEWS.renderGoldPass(env, interaction);
  if (customId.startsWith("coc_labels_refresh:")) {
    const kind = customId.slice("coc_labels_refresh:".length);
    if (!["clans", "players"].includes(kind)) return responseMessage(tr(interaction, "Lo\u1EA1i nh\xE3n kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid label type."), void 0, interaction);
    return COC_API_VIEWS.renderLabels(env, interaction, kind, null, 1, true);
  }
  if (customId.startsWith("coc_labels_page:")) {
    const parts = customId.split(":");
    const kind = String(parts[1] || "");
    const direction = String(parts[2] || "");
    const page = Number(parts[4]);
    let cursor = "";
    try {
      cursor = decodeURIComponent(String(parts[3] || ""));
    } catch {
    }
    if (!["clans", "players"].includes(kind) || !["after", "before"].includes(direction) || !cursor || cursor.length > 256 || !Number.isInteger(page) || page < 1 || page > 9999) {
      return responseMessage(tr(interaction, "Con tr\u1ECF ph\xE2n trang nh\xE3n kh\xF4ng h\u1EE3p l\u1EC7. H\xE3y m\u1EDF l\u1EA1i danh m\u1EE5c.", "The label pagination cursor is invalid. Reopen the catalogue."), void 0, interaction);
    }
    return COC_API_VIEWS.renderLabels(env, interaction, kind, { direction, cursor }, page);
  }
  if (customId === "coc_owner_alert_channel_select") {
    if (!await isBotOwner(interaction, env)) {
      return responseMessage(tr(interaction, "Ch\u1EC9 ch\u1EE7 bot m\u1EDBi \u0111\u01B0\u1EE3c thay \u0111\u1ED5i k\xEAnh th\xF4ng b\xE1o chung.", "Only the bot owner can change the global alert channel."), void 0, interaction);
    }
    const guildId = String(interaction.guild_id || "");
    const channelId = String(interaction.data?.values?.[0] || "");
    if (!/^\d{16,22}$/.test(guildId) || !/^\d{16,22}$/.test(channelId)) {
      return responseMessage(tr(interaction, "H\xE3y ch\u1ECDn m\u1ED9t k\xEAnh v\u0103n b\u1EA3n trong m\xE1y ch\u1EE7 Discord.", "Select a text channel from a Discord server."), void 0, interaction);
    }
    try {
      const channel = await discord(env, "/channels/" + encodeURIComponent(channelId));
      if (String(channel?.guild_id || "") !== guildId || ![0, 5].includes(Number(channel?.type))) {
        return responseMessage(tr(interaction, "K\xEAnh \u0111\xE3 ch\u1ECDn kh\xF4ng thu\u1ED9c m\xE1y ch\u1EE7 hi\u1EC7n t\u1EA1i ho\u1EB7c kh\xF4ng ph\u1EA3i k\xEAnh v\u0103n b\u1EA3n.", "The selected channel is not a text or announcement channel in the current server."), void 0, interaction);
      }
      await env.BOT_GATEWAY.getByName("primary").setOwnerNotificationChannel(channelId);
      return renderOwnerDashboard(interaction, env);
    } catch (error) {
      return responseMessage(tr(interaction, "Kh\xF4ng th\u1EC3 x\xE1c minh k\xEAnh. Ki\u1EC3m tra quy\u1EC1n truy c\u1EADp c\u1EE7a bot r\u1ED3i th\u1EED l\u1EA1i.", "Could not verify the channel. Check the bot's channel access and try again."), void 0, interaction);
    }
  }
  if (customId === "coc_owner_alert_channel_clear") {
    if (!await isBotOwner(interaction, env)) {
      return responseMessage(tr(interaction, "Ch\u1EC9 ch\u1EE7 bot m\u1EDBi \u0111\u01B0\u1EE3c thay \u0111\u1ED5i k\xEAnh th\xF4ng b\xE1o chung.", "Only the bot owner can change the global alert channel."), void 0, interaction);
    }
    await env.BOT_GATEWAY.getByName("primary").setOwnerNotificationChannel("");
    return renderOwnerDashboard(interaction, env);
  }
  if (customId.startsWith("coc_owner_tracking_")) {
    const parts = customId.split(":");
    const action = parts[0];
    const kind = parts[1] === "clans" ? "clans" : "players";
    let cursor = "";
    if (action === "coc_owner_tracking_page" || action === "coc_owner_tracking_refresh") {
      try {
        cursor = decodeURIComponent(String(parts.slice(2).join(":") || ""));
      } catch {
      }
    }
    if (!["coc_owner_tracking_open", "coc_owner_tracking_page", "coc_owner_tracking_refresh"].includes(action)) {
      return responseMessage(tr(interaction, "Thao t\xE1c theo d\xF5i kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid tracking action."), void 0, interaction);
    }
    return renderOwnerTracking(interaction, env, kind, cursor);
  }
  if (customId === "coc_owner_dashboard_open" || customId === "coc_owner_dashboard_refresh") {
    return renderOwnerDashboard(interaction, env);
  }
  if (customId === "coc_owner_tracking_players" || customId === "coc_owner_tracking_clans") {
    if (!await isBotOwner(interaction, env)) {
      return responseMessage(tr(interaction, "M\u1EE5c theo d\xF5i n\xE0y ch\u1EC9 d\xE0nh cho ch\u1EE7 bot.", "This tracking section is available to the bot owner only."), void 0, interaction);
    }
    if (!/^\d{16,22}$/.test(String(interaction?.guild_id || ""))) {
      return responseMessage(tr(interaction, "M\u1EDF b\u1EA3ng /coc trong m\xE1y ch\u1EE7 Discord \u0111\u1EC3 xem danh s\xE1ch theo d\xF5i.", "Open /coc in a Discord server to view its tracking lists."), void 0, interaction);
    }
    return customId === "coc_owner_tracking_players" ? renderTrackedPlayers(interaction, env, 0) : renderTrackedClans(interaction, env, 0);
  }
  if (customId === "coc_owner_users_open") {
    if (!await isBotOwner(interaction, env)) return responseMessage(tr(
      interaction,
      "M\u1EE5c n\xE0y ch\u1EC9 d\xE0nh cho ch\u1EE7 bot.",
      "This section is available to the bot owner only."
    ), void 0, interaction);
    return renderOwnerUsers(interaction, env, 0);
  }
  if (customId === "coc_history_panel") return renderSearchHistory(interaction, env, "", true);
  if (customId.startsWith("coc_group_history:")) {
    const group = customId.slice("coc_group_history:".length);
    if (group !== "lookup") return responseMessage(tr(interaction, "L\u1ECBch s\u1EED kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid history section."), void 0, interaction);
    const key = String(interaction.data?.values?.[0] || "");
    const item = (await env.BOT_GATEWAY.getByName("primary").getSearchHistory(interactionUserId(interaction))).find((entry) => entry.key === key && (entry.kind === "player" || entry.kind === "clan"));
    if (!item) return renderCocGroupMenu(interaction, "lookup", env, false);
    await saveSearchHistory(env, interaction, item.kind, item.identifier, item.label);
    return handleCommand({ ...interaction, historyReturn: true, suppressSearchHistory: true, lookupKind: item.kind, data: {
      name: "tra_cuu_id_clash",
      options: [{ name: "ma", value: item.identifier }]
    } }, env, ctx);
  }
  if (customId === "coc_history_open") {
    const userId = interactionUserId(interaction);
    const key = String(interaction.data?.values?.[0] || "");
    const items = await env.BOT_GATEWAY.getByName("primary").getSearchHistory(userId);
    const item = items.map(normalizeSearchHistoryItem).filter(Boolean).find((entry) => entry.key === key);
    if (!item) {
      return renderSearchHistory(
        interaction,
        env,
        tr(interaction, "M\u1EE5c n\xE0y kh\xF4ng c\xF2n trong l\u1ECBch s\u1EED. H\xE3y l\xE0m m\u1EDBi danh s\xE1ch.", "That entry is no longer in your history. Refresh the list."),
        true
      );
    }
    await saveSearchHistory(env, interaction, item.kind, item.identifier, item.label);
    return handleCommand({ ...interaction, historyReturn: true, suppressSearchHistory: true, lookupKind: item.kind, data: {
      name: "tra_cuu_id_clash",
      options: [{ name: "ma", value: item.identifier }]
    } }, env, ctx);
  }
  if (customId === "coc_history_remove") {
    const userId = interactionUserId(interaction);
    const key = String(interaction.data?.values?.[0] || "");
    const items = await env.BOT_GATEWAY.getByName("primary").getSearchHistory(userId);
    const item = items.map(normalizeSearchHistoryItem).filter(Boolean).find((entry) => entry.key === key);
    const removed = item ? await env.BOT_GATEWAY.getByName("primary").removeSearchHistory(userId, item.key) : false;
    return renderSearchHistory(
      interaction,
      env,
      removed ? tr(interaction, "\u0110\xE3 x\xF3a m\u1EE5c \u0111\u01B0\u1EE3c ch\u1ECDn kh\u1ECFi l\u1ECBch s\u1EED.", "The selected search was removed from your history.") : tr(interaction, "M\u1EE5c n\xE0y kh\xF4ng c\xF2n trong l\u1ECBch s\u1EED. H\xE3y l\xE0m m\u1EDBi danh s\xE1ch.", "That search is no longer in your history. Refresh the list."),
      true
    );
  }
  if (customId.startsWith("coc_player_track:")) {
    if (!interaction.guild_id || !interaction.channel_id) return responseMessage(tr(interaction, "Theo d\xF5i ng\u01B0\u1EDDi ch\u01A1i ch\u1EC9 d\xF9ng trong k\xEAnh m\xE1y ch\u1EE7 Discord.", "Player tracking is only available in a Discord server channel."), void 0, interaction);
    const tag = normalizePlayerTag(customId.slice("coc_player_track:".length));
    if (!tag) return responseMessage(tr(interaction, "Player Tag kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid Player Tag."), void 0, interaction);
    const player = await cocApi(env, "/players/" + tagPath(tag), { noCache: true, maxAttempts: 1 });
    if (normalizePlayerTag(player?.tag) !== tag) return responseMessage(tr(interaction, "API tr\u1EA3 v\u1EC1 Player Tag kh\xF4ng kh\u1EDBp.", "The player API returned a mismatched Player Tag."), void 0, interaction);
    const result = await env.BOT_GATEWAY.getByName("primary").trackPlayer(interaction.guild_id, interaction.channel_id, player, interaction.locale || interaction.guild_locale || "vi", trackingActorFromInteraction(interaction));
    return responseEmbeds(interaction, [makeEmbed(
      interaction,
      tr(interaction, "\u0110\xC3 B\u1EACT THEO D\xD5I NG\u01AF\u1EDCI CH\u01A0I", "PLAYER TRACKING ENABLED"),
      String(player.name || tag) + " \u2022 " + tag,
      { thumbnail: COC_APP_ICON2, color: 5090681, fields: [
        { name: tr(interaction, "NH\xC0 CH\xCDNH", "TOWN HALL"), value: fmt2(player.townHallLevel), inline: true },
        { name: tr(interaction, "C\xDAP", "TROPHIES"), value: fmt2(player.trophies), inline: true },
        { name: tr(interaction, "TH\xD4NG B\xC1O", "NOTIFICATIONS"), value: tr(interaction, "Hồ sơ hiện tại được lưu làm mốc ban đầu; bot kiểm tra định kỳ. DM chỉ nhận những nhóm bạn bật trong /coc → danh sách theo dõi → cài đặt thông báo DM; kênh chung chủ bot nhận tất cả.", "The current profile is saved as the baseline; the bot polls periodically. Your DM receives only categories enabled in /coc > tracked list > DM alert settings; the owner shared channel receives all changes."), inline: false }
      ] }
    )]);
  }
  if (customId.startsWith("coc_player_tracking_history:")) {
    if (!interaction.guild_id) return responseMessage(tr(interaction, "L\u1ECBch s\u1EED theo d\xF5i ch\u1EC9 c\xF3 trong m\xE1y ch\u1EE7 Discord.", "Tracking history is only available in a Discord server."), void 0, interaction);
    return renderTrackedPlayerHistory(interaction, env, customId.slice("coc_player_tracking_history:".length));
  }
  if (customId.startsWith("coc_tracked_players_history_page:")) {
    if (!interaction.guild_id) return responseMessage(tr(interaction, "L\u1ECBch s\u1EED theo d\xF5i ch\u1EC9 c\xF3 trong m\xE1y ch\u1EE7 Discord.", "Tracking history is only available in a Discord server."), void 0, interaction);
    const parts = customId.split(":");
    return renderTrackedPlayerHistory(interaction, env, parts[1], Math.max(0, Number(parts[2]) || 0));
  }
  if (customId === "coc_npref_home") {
    return renderMyTrackingNotificationSettings(interaction, env, 0);
  }
  if (customId.startsWith("coc_npref_home_page:")) {
    return renderMyTrackingNotificationSettings(interaction, env, Math.max(0, Number(customId.split(":")[1]) || 0));
  }
  if (customId.startsWith("coc_npref_home_player:")) {
    const page = Math.max(0, Number(customId.split(":")[1]) || 0);
    const tag = normalizePlayerTag(interaction.data?.values?.[0]);
    return renderTrackingNotificationPreferences(interaction, env, "player", tag, page);
  }
  if (customId.startsWith("coc_npref_home_clan:")) {
    const page = Math.max(0, Number(customId.split(":")[1]) || 0);
    const tag = String(interaction.data?.values?.[0] || "").toUpperCase();
    return renderTrackingNotificationPreferences(interaction, env, "clan", tag, page);
  }
  if (customId.startsWith("coc_npref_player_select:")) {
    if (!interaction.guild_id) return responseMessage(tr(interaction, "Cài đặt thông báo chỉ có trong máy chủ Discord.", "Notification settings are available from a Discord server."), void 0, interaction);
    const page = Math.max(0, Number(customId.split(":")[1]) || 0);
    const tag = normalizePlayerTag(interaction.data?.values?.[0]);
    return renderTrackingNotificationPreferences(interaction, env, "player", tag, page);
  }
  if (customId.startsWith("coc_npref_clan_select:")) {
    if (!interaction.guild_id) return responseMessage(tr(interaction, "Cài đặt thông báo chỉ có trong máy chủ Discord.", "Notification settings are available from a Discord server."), void 0, interaction);
    const page = Math.max(0, Number(customId.split(":")[1]) || 0);
    const tag = String(interaction.data?.values?.[0] || "").toUpperCase();
    return renderTrackingNotificationPreferences(interaction, env, "clan", tag, page);
  }
  if (customId.startsWith("coc_npref_toggle:")) {
    const parts = customId.split(":");
    const type = parts[1] === "clan" ? "clan" : parts[1] === "player" ? "player" : "";
    const tag = String(parts[2] || "");
    const category = String(parts[3] || "");
    if (!type || !TRACKING_PREFERENCE_KEYS.includes(category)) return responseMessage(tr(interaction, "Lựa chọn thông báo không hợp lệ.", "Invalid notification preference."), void 0, interaction);
    const userId = interactionUserId(interaction);
    const gateway = env.BOT_GATEWAY.getByName("primary");
    const records = type === "clan" ? await gateway.getTrackedClans(interaction.guild_id, userId) : await gateway.getTrackedPlayers(interaction.guild_id, userId);
    const subscription = records.find((record) => record.tag === tag);
    if (!subscription) return responseMessage(tr(interaction, "Bạn không có quyền thay đổi đăng ký này.", "You cannot change this subscription."), void 0, interaction);
    const enabled = subscription.subscriber?.preferences?.[category] === false;
    const result = await gateway.updateTrackingNotificationPreference(interaction.guild_id, type, tag, userId, category, enabled);
    if (!result.updated) return responseMessage(tr(interaction, "Không lưu được cài đặt thông báo.", "Could not save notification settings."), void 0, interaction);
    return renderTrackingNotificationPreferences(interaction, env, type, tag, 0,
      enabled ? tr(interaction, "Đã bật nhóm thông báo này cho DM của bạn.", "This category is now enabled for your DM.") : tr(interaction, "Đã tắt nhóm thông báo này cho DM của bạn.", "This category is now disabled for your DM."));
  }
  if (customId.startsWith("coc_npref_all:")) {
    const parts = customId.split(":");
    const type = parts[1] === "clan" ? "clan" : parts[1] === "player" ? "player" : "";
    const tag = String(parts[2] || "");
    const enabled = parts[3] === "1";
    if (!type) return responseMessage(tr(interaction, "Loại theo dõi không hợp lệ.", "Invalid tracking type."), void 0, interaction);
    const gateway = env.BOT_GATEWAY.getByName("primary");
    const records = type === "clan" ? await gateway.getTrackedClans(interaction.guild_id, interactionUserId(interaction)) : await gateway.getTrackedPlayers(interaction.guild_id, interactionUserId(interaction));
    if (!records.some((record) => record.tag === tag)) return responseMessage(tr(interaction, "Bạn không có quyền thay đổi đăng ký này.", "You cannot change this subscription."), void 0, interaction);
    const result = await gateway.updateTrackingNotificationPreference(interaction.guild_id, type, tag, interactionUserId(interaction), "all", enabled);
    if (!result.updated) return responseMessage(tr(interaction, "Không lưu được cài đặt thông báo.", "Could not save notification settings."), void 0, interaction);
    return renderTrackingNotificationPreferences(interaction, env, type, tag, 0,
      enabled ? tr(interaction, "Đã bật tất cả nhóm thông báo cho DM của bạn.", "All DM notification categories are enabled.") : tr(interaction, "Đã tắt tất cả nhóm thông báo cho DM của bạn.", "All DM notification categories are disabled."));
  }
  if (customId.startsWith("coc_npref_back:")) {
    const parts = customId.split(":");
    const type = parts[1] === "clan" ? "clan" : "player";
    const page = Math.max(0, Number(parts[2]) || 0);
    return type === "clan" ? renderTrackedClans(interaction, env, page) : renderTrackedPlayers(interaction, env, page);
  }
  if (customId.startsWith("coc_tracked_players_history:")) {
    if (!interaction.guild_id) return responseMessage(tr(interaction, "L\u1ECBch s\u1EED theo d\xF5i ch\u1EC9 c\xF3 trong m\xE1y ch\u1EE7 Discord.", "Tracking history is only available in a Discord server."), void 0, interaction);
    const tag = normalizePlayerTag(interaction.data?.values?.[0]);
    if (!tag) return responseMessage(tr(interaction, "Player Tag kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid Player Tag."), void 0, interaction);
    return renderTrackedPlayerHistory(interaction, env, tag);
  }
  if (customId.startsWith("coc_tracked_players_remove:")) {
    if (!interaction.guild_id) return responseMessage(tr(interaction, "Danh s\xE1ch theo d\xF5i ch\u1EC9 c\xF3 trong m\xE1y ch\u1EE7 Discord.", "Tracked players are only available in a Discord server."), void 0, interaction);
    const tag = normalizePlayerTag(interaction.data?.values?.[0]);
    const page = Math.max(0, Number(customId.split(":")[1]) || 0);
    const record = (await env.BOT_GATEWAY.getByName("primary").getTrackedPlayers(interaction.guild_id, interactionUserId(interaction))).find((item) => item.tag === tag);
    if (!record) return renderTrackedPlayers(interaction, env, page, tr(interaction, "Ng\u01B0\u1EDDi ch\u01A1i kh\xF4ng c\xF2n trong danh s\xE1ch theo d\xF5i.", "This player is no longer tracked."));
    return responseUpdateEmbeds(interaction, [makeEmbed(
      interaction,
      tr(interaction, "X\xC1C NH\u1EACN D\u1EEANG THEO D\xD5I", "CONFIRM UNFOLLOW"),
      tr(interaction, "B\u1EA1n s\u1EAFp d\u1EEBng theo d\xF5i **" + clipText2(record.name, 80) + "** (" + tag + "). L\u1ECBch s\u1EED \u0111\xE3 l\u01B0u v\u1EABn \u0111\u01B0\u1EE3c gi\u1EEF l\u1EA1i.", "You are about to unfollow **" + clipText2(record.name, 80) + "** (" + tag + "). Saved history will be retained."),
      { thumbnail: COC_APP_ICON2, color: 13192268 }
    )], [{ type: 1, components: [
      { type: 2, style: 4, custom_id: "coc_tracked_players_remove_confirm:" + page + ":" + tag, label: tr(interaction, "X\xE1c nh\u1EADn d\u1EEBng", "Confirm unfollow") },
      { type: 2, style: 2, custom_id: "coc_tracked_players_remove_cancel:" + page, label: tr(interaction, "Gi\u1EEF theo d\xF5i", "Keep following") }
    ] }]);
  }
  if (customId.startsWith("coc_tracked_players_remove_confirm:")) {
    if (!interaction.guild_id) return responseMessage(tr(interaction, "Danh s\xE1ch theo d\xF5i ch\u1EC9 c\xF3 trong m\xE1y ch\u1EE7 Discord.", "Tracked players are only available in a Discord server."), void 0, interaction);
    const parts = customId.split(":");
    const page = Math.max(0, Number(parts[1]) || 0);
    const tag = normalizePlayerTag(parts[2]);
    const removed = tag ? await env.BOT_GATEWAY.getByName("primary").untrackPlayer(interaction.guild_id, tag, interactionUserId(interaction)) : false;
    return renderTrackedPlayers(interaction, env, page, removed ? tr(interaction, "\u0110\xE3 d\u1EEBng theo d\xF5i. L\u1ECBch s\u1EED thay \u0111\u1ED5i \u0111\u01B0\u1EE3c gi\u1EEF l\u1EA1i.", "Tracking stopped. Change history was retained.") : tr(interaction, "Kh\xF4ng th\u1EC3 d\u1EEBng theo d\xF5i.", "Could not unfollow the player."));
  }
  if (customId.startsWith("coc_tracked_players_remove_cancel:")) return renderTrackedPlayers(interaction, env, Math.max(0, Number(customId.split(":")[1]) || 0), tr(interaction, "\u0110\xE3 gi\u1EEF nguy\xEAn danh s\xE1ch theo d\xF5i.", "Tracking list unchanged."));
  if (customId.startsWith("coc_tracked_players_refresh:")) return renderTrackedPlayers(interaction, env, Math.max(0, Number(customId.split(":")[1]) || 0), tr(interaction, "Danh s\xE1ch \u0111\xE3 \u0111\u01B0\u1EE3c l\xE0m m\u1EDBi.", "List refreshed."));
  if (customId.startsWith("coc_tracked_players_page:")) return renderTrackedPlayers(interaction, env, Math.max(0, Number(customId.split(":")[1]) || 0));
  if (customId.startsWith("coc_tracked_history:")) {
    if (!interaction.guild_id) return responseMessage(tr(interaction, "L\u1ECBch s\u1EED theo d\xF5i ch\u1EC9 c\xF3 trong m\xE1y ch\u1EE7 Discord.", "Tracking history is only available in a Discord server."), void 0, interaction);
    const tag = String(interaction.data?.values?.[0] || "").toUpperCase();
    const page = Math.max(0, Number(customId.split(":")[1]) || 0);
    const tracked = await env.BOT_GATEWAY.getByName("primary").getTrackedClans(interaction.guild_id, interactionUserId(interaction));
    if (!tracked.some((record) => record.tag === tag)) {
      return renderTrackedClans(
        interaction,
        env,
        page,
        tr(interaction, "Bang h\u1ED9i n\xE0y kh\xF4ng c\xF2n \u0111\u01B0\u1EE3c theo d\xF5i.", "This clan is no longer tracked.")
      );
    }
    return renderTrackedClanHistory(interaction, env, tag, 0, page);
  }
  if (customId.startsWith("coc_tracked_clan_history_page:")) {
    if (!interaction.guild_id) return responseMessage(tr(interaction, "L\u1ECBch s\u1EED theo d\xF5i ch\u1EC9 c\xF3 trong m\xE1y ch\u1EE7 Discord.", "Tracking history is only available in a Discord server."), void 0, interaction);
    const parts = customId.split(":");
    const tag = String(parts[1] || "").toUpperCase();
    const page = Math.max(0, Number(parts[2]) || 0);
    return renderTrackedClanHistory(interaction, env, tag, page, 0);
  }
  if (customId.startsWith("coc_tracked_remove:")) {
    if (!interaction.guild_id) return responseMessage(tr(interaction, "Danh s\xE1ch theo d\xF5i ch\u1EC9 c\xF3 trong m\xE1y ch\u1EE7 Discord.", "Tracked clans are only available inside a Discord server."), void 0, interaction);
    const tag = String(interaction.data?.values?.[0] || "").toUpperCase();
    const page = Math.max(0, Number(customId.split(":")[1]) || 0);
    if (!/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) return responseMessage(tr(interaction, "Clan Tag kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid Clan Tag."), void 0, interaction);
    const record = (await env.BOT_GATEWAY.getByName("primary").getTrackedClans(interaction.guild_id, interactionUserId(interaction))).find((item) => item.tag === tag);
    if (!record) return renderTrackedClans(
      interaction,
      env,
      page,
      tr(interaction, "H\u1ED9i n\xE0y kh\xF4ng c\xF2n trong danh s\xE1ch theo d\xF5i. Danh s\xE1ch \u0111\xE3 \u0111\u01B0\u1EE3c l\xE0m m\u1EDBi.", "This clan is no longer tracked. The list has been refreshed.")
    );
    return responseUpdateEmbeds(interaction, [makeEmbed(
      interaction,
      tr(interaction, "X\xC1C NH\u1EACN D\u1EEANG THEO D\xD5I", "CONFIRM UNFOLLOW"),
      tr(
        interaction,
        "B\u1EA1n s\u1EAFp d\u1EEBng theo d\xF5i **" + clipText2(record.name, 80) + "** (" + tag + ") trong m\xE1y ch\u1EE7 n\xE0y. Thao t\xE1c n\xE0y s\u1EBD ng\u1EEBng c\xE1c th\xF4ng b\xE1o thay \u0111\u1ED5i d\u1EEF li\u1EC7u c\u1EE7a h\u1ED9i.",
        "You are about to unfollow **" + clipText2(record.name, 80) + "** (" + tag + ") in this server. Change notifications for this clan will stop."
      ),
      { thumbnail: COC_APP_ICON2, color: 13192268 }
    )], [{ type: 1, components: [
      {
        type: 2,
        style: 4,
        custom_id: "coc_tracked_remove_confirm:" + page + ":" + tag,
        label: tr(interaction, "X\xE1c nh\u1EADn d\u1EEBng", "Confirm unfollow")
      },
      {
        type: 2,
        style: 2,
        custom_id: "coc_tracked_remove_cancel:" + page,
        label: tr(interaction, "Gi\u1EEF theo d\xF5i", "Keep following")
      }
    ] }]);
  }
  if (customId.startsWith("coc_tracked_remove_confirm:")) {
    if (!interaction.guild_id) return responseMessage(tr(interaction, "Danh s\xE1ch theo d\xF5i ch\u1EC9 c\xF3 trong m\xE1y ch\u1EE7 Discord.", "Tracked clans are only available inside a Discord server."), void 0, interaction);
    const parts = customId.split(":");
    const page = Math.max(0, Number(parts[1]) || 0);
    const tag = String(parts[2] || "").toUpperCase();
    if (!/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) return responseMessage(tr(interaction, "Clan Tag kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid Clan Tag."), void 0, interaction);
    const tracked = await env.BOT_GATEWAY.getByName("primary").getTrackedClans(interaction.guild_id, interactionUserId(interaction));
    if (!tracked.some((record) => record.tag === tag)) return renderTrackedClans(
      interaction,
      env,
      page,
      tr(interaction, "H\u1ED9i n\xE0y \u0111\xE3 \u0111\u01B0\u1EE3c g\u1EE1 kh\u1ECFi danh s\xE1ch ho\u1EB7c kh\xF4ng c\xF2n \u0111\u01B0\u1EE3c theo d\xF5i.", "This clan has already been removed or is no longer tracked.")
    );
    const removed = await env.BOT_GATEWAY.getByName("primary").untrackClan(interaction.guild_id, tag, interactionUserId(interaction));
    return renderTrackedClans(interaction, env, page, removed ? tr(interaction, "\u0110\xE3 d\u1EEBng theo d\xF5i h\u1ED9i \u0111\u01B0\u1EE3c ch\u1ECDn.", "The selected clan is no longer followed.") : tr(interaction, "Kh\xF4ng th\u1EC3 d\u1EEBng theo d\xF5i h\u1ED9i n\xE0y. Danh s\xE1ch \u0111\xE3 \u0111\u01B0\u1EE3c l\xE0m m\u1EDBi.", "Could not unfollow this clan. The list has been refreshed."));
  }
  if (customId.startsWith("coc_tracked_remove_cancel:")) {
    return renderTrackedClans(
      interaction,
      env,
      Math.max(0, Number(customId.split(":")[1]) || 0),
      tr(interaction, "\u0110\xE3 gi\u1EEF nguy\xEAn danh s\xE1ch theo d\xF5i.", "Your tracked-clan list was left unchanged.")
    );
  }
  if (customId.startsWith("coc_tracked_refresh:")) {
    return renderTrackedClans(
      interaction,
      env,
      Math.max(0, Number(customId.split(":")[1]) || 0),
      tr(interaction, "Danh s\xE1ch theo d\xF5i \u0111\xE3 \u0111\u01B0\u1EE3c l\xE0m m\u1EDBi.", "Tracked clans have been refreshed.")
    );
  }
  if (customId.startsWith("coc_tracked_page:") || customId.startsWith("coc_tracked_list_back:")) {
    return renderTrackedClans(interaction, env, Math.max(0, Number(customId.split(":")[1]) || 0));
  }
  if (customId === "coc_history_clear") {
    const vi = isVietnamese4(interaction);
    return responseUpdateEmbeds(interaction, [makeEmbed(
      interaction,
      vi ? "X\xC1C NH\u1EACN X\xD3A L\u1ECACH S\u1EEC" : "CONFIRM HISTORY CLEAR",
      vi ? "B\u1EA1n c\xF3 ch\u1EAFc ch\u1EAFn mu\u1ED1n x\xF3a to\xE0n b\u1ED9 t\xEAn v\xE0 m\xE3 \u0111\xE3 l\u01B0u trong l\u1ECBch s\u1EED c\u1EE7a m\xECnh kh\xF4ng?" : "Are you sure you want to clear all names and tags saved in your history?",
      { thumbnail: COC_APP_ICON2, color: 13192268 }
    )], [{ type: 1, components: [
      { type: 2, style: 4, custom_id: "coc_history_clear_confirm", label: vi ? "X\xE1c nh\u1EADn x\xF3a" : "Confirm clear" },
      { type: 2, style: 2, custom_id: "coc_history_clear_cancel", label: vi ? "H\u1EE7y" : "Cancel" }
    ] }]);
  }
  if (customId === "coc_history_clear_confirm") {
    await env.BOT_GATEWAY.getByName("primary").clearSearchHistory(interactionUserId(interaction));
    return renderSearchHistory(interaction, env, tr(interaction, "\u0110\xE3 x\xF3a to\xE0n b\u1ED9 l\u1ECBch s\u1EED c\u1EE7a b\u1EA1n.", "Your search history has been cleared."), true);
  }
  if (customId === "coc_history_clear_cancel" || customId === "coc_history_refresh" || customId === "coc_history_back") return renderSearchHistory(interaction, env, "", true);
  if (customId === "coc_history_lookup_back") return renderCocGroupMenu(interaction, "lookup", env, false);
  if (customId === "coc_owner_users_refresh") {
    if (!await isBotOwner(interaction, env)) return responseMessage(tr(interaction, "M\u1EE5c n\xE0y ch\u1EC9 d\xE0nh cho ch\u1EE7 bot.", "This section is available to the bot owner only."), void 0, interaction);
    return renderOwnerUsers(interaction, env, 0);
  }
  if (customId.startsWith("coc_owner_users_page:")) {
    if (!await isBotOwner(interaction, env)) return responseMessage(tr(interaction, "M\u1EE5c n\xE0y ch\u1EC9 d\xE0nh cho ch\u1EE7 bot.", "This section is available to the bot owner only."), void 0, interaction);
    return renderOwnerUsers(interaction, env, Math.max(0, Number(customId.split(":")[1]) || 0));
  }
  if (customId.startsWith("coc_owner_user_select:")) {
    if (!await isBotOwner(interaction, env)) return responseMessage(tr(interaction, "M\u1EE5c n\xE0y ch\u1EC9 d\xE0nh cho ch\u1EE7 bot.", "This section is available to the bot owner only."), void 0, interaction);
    const page = Math.max(0, Number(customId.split(":")[1]) || 0);
    return renderOwnerUserAudit(interaction, env, String(interaction.data?.values?.[0] || ""), page);
  }
  if (customId.startsWith("coc_warlog_open:") || customId.startsWith("coc_warlog_back:")) {
    const parts = customId.split(":");
    const tag = String(parts[1] || "");
    let direction = String(parts[2] || "none");
    let parentBackCustomId = "";
    if (["h", "b", "q", "m"].includes(direction)) {
      parentBackCustomId = decodeBackCustomId(parts, 2, tag);
      direction = "none";
    } else if (["h", "b", "q", "m"].includes(String(parts[5] || ""))) {
      parentBackCustomId = decodeBackCustomId(parts, 5, tag);
    }
    let cursor = null;
    if (direction === "after" || direction === "before") {
      try {
        cursor = { direction, cursor: decodeURIComponent(parts[3] || "") };
      } catch {
      }
    }
    const listPage = Math.max(1, Number(parts[4]) || 1);
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag) || direction !== "none" && !cursor?.cursor) return responseMessage(tr(interaction, "M\xE3 bang h\u1ED9i ho\u1EB7c con tr\u1ECF nh\u1EADt k\xFD chi\u1EBFn tranh kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid Clan Tag or War Log cursor."), void 0, interaction);
    return renderClanWarLog(env, { ...interaction, suppressSearchHistory: true }, tag, null, 0, cursor, listPage, parentBackCustomId);
  }
  if (customId.startsWith("coc_warlog_pick:")) {
    const parts = customId.split(":");
    const tag = String(parts[1] || "");
    const index = Math.max(0, Number(interaction.data?.values?.[0]) || 0);
    const direction = String(parts[2] || "");
    let cursor = null;
    if (direction === "after" || direction === "before") {
      try {
        cursor = { direction, cursor: decodeURIComponent(parts[3] || "") };
      } catch {
      }
    }
    const listPage = Math.max(1, Number(parts[4]) || 1);
    const parentBackCustomId = ["h", "b", "q", "m"].includes(String(parts[5] || "")) ? decodeBackCustomId(parts, 5, tag) : "";
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag) || index > 9 || direction !== "none" && !cursor?.cursor) return responseMessage(tr(interaction, "L\u1EF1a ch\u1ECDn tr\u1EADn trong nh\u1EADt k\xFD chi\u1EBFn tranh kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid War Log selection."), void 0, interaction);
    return renderClanWarLog(env, { ...interaction, suppressSearchHistory: true }, tag, index, 0, cursor, listPage, parentBackCustomId);
  }
  if (customId.startsWith("coc_warlog_cursor:")) {
    const parts = customId.split(":");
    const tag = String(parts[1] || "");
    const direction = String(parts[2] || "");
    let cursor = "";
    try {
      cursor = decodeURIComponent(String(parts[3] || ""));
    } catch {
    }
    const page = Math.max(1, Number(parts[4]) || 1);
    const parentBackCustomId = ["h", "b", "q", "m"].includes(String(parts[5] || "")) ? decodeBackCustomId(parts, 5, tag) : "";
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag) || !["after", "before"].includes(direction) || !cursor || cursor.length > 40) return responseMessage(tr(interaction, "Con tr\u1ECF ph\xE2n trang nh\u1EADt k\xFD chi\u1EBFn tranh kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid War Log pagination cursor."), void 0, interaction);
    return renderClanWarLog(env, { ...interaction, suppressSearchHistory: true }, tag, null, 0, { direction, cursor, page }, page, parentBackCustomId);
  }
  if (customId.startsWith("coc_warlog_page:")) {
    const parts = customId.split(":");
    const tag = String(parts[1] || "");
    const index = Math.max(0, Number(parts[2]) || 0);
    const detailPage = Math.max(0, Number(parts[3]) || 0);
    const direction = String(parts[4] || "");
    let cursor = null;
    if (direction === "after" || direction === "before") {
      try {
        cursor = { direction, cursor: decodeURIComponent(parts[5] || ""), page: Math.max(1, Number(parts[6]) || 1) };
      } catch {
      }
    }
    const listPage = Math.max(1, Number(parts[6]) || 1);
    const parentBackCustomId = ["h", "b", "q", "m"].includes(String(parts[7] || "")) ? decodeBackCustomId(parts, 7, tag) : "";
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag) || index > 9 || direction !== "none" && !cursor?.cursor) return responseMessage(tr(interaction, "Trang nh\u1EADt k\xFD chi\u1EBFn tranh kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid War Log page."), void 0, interaction);
    return renderClanWarLog(env, { ...interaction, suppressSearchHistory: true }, tag, index, detailPage, cursor, listPage, parentBackCustomId);
  }
  if (customId.startsWith("coc_cwl_group_open:") || customId.startsWith("coc_cwl_group_back:")) {
    const parts = customId.split(":");
    const tag = String(parts[1] || "");
    const parentBackCustomId = ["h", "b", "q", "m"].includes(String(parts[2] || "")) ? decodeBackCustomId(parts, 2, tag) : "";
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag)) return responseMessage(tr(interaction, "Clan Tag trong CWL kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid Clan Tag for CWL."), void 0, interaction);
    return handleCommand({
      ...interaction,
      cwlBackCustomId: parentBackCustomId,
      suppressSearchHistory: true,
      data: { name: "nhom_chien_tranh_lien_mua_giai", options: [{ name: "ma", value: tag }] }
    }, env, ctx);
  }
  if (customId.startsWith("coc_clan_members_open:") || customId.startsWith("coc_clan_members_page:")) {
    const parts = customId.split(":");
    const tag = String(parts[1] || "");
    const isPage = customId.startsWith("coc_clan_members_page:");
    const page = isPage ? Math.max(0, Number(parts[2]) || 0) : 0;
    let backCustomId = "";
    const backIndex = isPage ? 3 : 2;
    backCustomId = decodeBackCustomId(parts, backIndex, tag);
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag)) {
      return responseMessage(tr(interaction, "M\xE3 bang h\u1ED9i trong n\xFAt th\xE0nh vi\xEAn kh\xF4ng h\u1EE3p l\u1EC7.", "The clan tag in this member control is invalid."), void 0, interaction);
    }
    const clan = await cocApi(env, "/clans/" + tagPath(tag));
    return renderClanMembersPage(clan, interaction, env, page, backCustomId);
  }
  if (customId === "coc_cwl_war_pick" || customId.startsWith("coc_cwl_war_pick:")) {
    const selected = String(interaction.data?.values?.[0] || "");
    const [warTag, clanTag, rawRound] = selected.split("|");
    const parts = customId.split(":");
    const hasPickerPage = /^\d+$/.test(String(parts[1] || ""));
    const pickerPage = hasPickerPage ? Number(parts[1]) : 0;
    const backMarkerIndex = hasPickerPage ? 2 : 1;
    const parentBackCustomId = ["h", "b", "q", "m"].includes(String(parts[backMarkerIndex] || "")) ? decodeBackCustomId(parts, backMarkerIndex, clanTag || "") : "";
    const round = /^\d{1,2}$/.test(String(rawRound || "")) ? Number(rawRound) : null;
    if (pickerPage < 0 || pickerPage > 3 || !normalizeCwlTag(warTag) || clanTag && !normalizeCwlTag(clanTag) || rawRound && (!round || round > 99)) {
      return responseMessage(tr(interaction, "M\xE3 tr\u1EADn chi\u1EBFn, m\xE3 bang h\u1ED9i ho\u1EB7c v\xF2ng CWL kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid War Tag, Clan Tag or CWL round."), void 0, interaction);
    }
    return renderCwlWarPage(
      warTag,
      { ...interaction, suppressSearchHistory: true },
      env,
      0,
      clanTag || void 0,
      parentBackCustomId,
      round
    );
  }
  if (customId.startsWith("coc_cwl_war_page:")) {
    const parts = customId.split(":");
    const warTag = String(parts[1] || "");
    const page = Math.max(0, Number(parts[2]) || 0);
    const clanTag = String(parts[3] || "");
    const roundMatch = /^r(\d{1,2})$/i.exec(String(parts[4] || ""));
    const round = roundMatch ? Number(roundMatch[1]) : null;
    const backMarkerIndex = roundMatch ? 5 : 4;
    const parentBackCustomId = ["h", "b", "q", "m"].includes(String(parts[backMarkerIndex] || "")) ? decodeBackCustomId(parts, backMarkerIndex, clanTag || warTag) : "";
    if (!normalizeCwlTag(warTag) || clanTag && !normalizeCwlTag(clanTag) || roundMatch && (!round || round > 99)) {
      return responseMessage(tr(interaction, "War Tag, Clan Tag ho\u1EB7c v\xF2ng CWL kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid War Tag, Clan Tag or CWL round."), void 0, interaction);
    }
    return renderCwlWarPage(
      warTag,
      { ...interaction, suppressSearchHistory: true },
      env,
      page,
      clanTag || void 0,
      parentBackCustomId,
      round
    );
  }
  if (customId.startsWith("coc_current_war_page:")) {
    const parts = customId.split(":");
    const tag = String(parts[1] || "");
    const page = Math.max(0, Number(parts[2]) || 0);
    const backCustomId = decodeBackCustomId(parts, 3, tag);
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag)) {
      return responseMessage(tr(interaction, "Clan Tag trong trang chi\u1EBFn tranh kh\xF4ng h\u1EE3p l\u1EC7.", "The clan tag in this war page is invalid."), void 0, interaction);
    }
    const clan = await cocApi(env, "/clans/" + tagPath(tag));
    const war = await cocApi(env, "/clans/" + tagPath(tag) + "/currentwar");
    return COC_API_VIEWS.renderWarDetails(
      war,
      interaction,
      tr(interaction, "CHI\u1EBEN TRANH HI\u1EC6N T\u1EA0I", "CURRENT WAR"),
      clan.tag,
      page,
      { kind: "current", clanTag: clan.tag, backCustomId }
    );
  }
  if (customId.startsWith("coc_raid_seasons:")) {
    const parts = customId.split(":");
    const tag = String(parts[1] || "");
    const direction = String(parts[2] || "");
    let cursor = "";
    try {
      cursor = decodeURIComponent(String(parts[3] || ""));
    } catch {
    }
    const backCustomId = decodeBackCustomId(parts, 4, tag);
    const normalizedCursor = normalizeRaidCursor(cursor);
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag) || !["after", "before"].includes(direction) || !normalizedCursor) {
      return responseMessage(tr(interaction, "Con tr\u1ECF m\xF9a Raid ho\u1EB7c Clan Tag kh\xF4ng h\u1EE3p l\u1EC7. H\xE3y m\u1EDF l\u1EA1i Raid Weekend.", "The Raid season cursor or Clan Tag is invalid. Reopen Raid Weekend."), void 0, interaction);
    }
    return handleCommand({
      ...interaction,
      suppressSearchHistory: true,
      raidSeasonCursor: { direction, cursor: normalizedCursor },
      raidBackCustomId: backCustomId,
      data: { name: "thu_do_bang_hoi", options: [{ name: "ma", value: tag }] }
    }, env, ctx);
  }
  if (customId.startsWith("coc_raid_page:") || customId.startsWith("coc_raid_season_pick:")) {
    const parts = customId.split(":");
    const tag = String(parts[1] || "");
    const page = Math.max(0, Number(parts[2]) || 0);
    const seasonIndex = Math.max(0, Number(parts[3]) || 0);
    let cursorState = null;
    let backMarkerIndex = 4;
    if (["after", "before"].includes(String(parts[4] || ""))) {
      let cursor = "";
      try {
        cursor = decodeURIComponent(String(parts[5] || ""));
      } catch {
      }
      const normalizedCursor = normalizeRaidCursor(cursor);
      if (!normalizedCursor) {
        return responseMessage(tr(interaction, "Con tr\u1ECF m\xF9a Raid kh\xF4ng h\u1EE3p l\u1EC7. H\xE3y m\u1EDF l\u1EA1i Raid Weekend.", "The Raid season cursor is invalid. Reopen Raid Weekend."), void 0, interaction);
      }
      cursorState = { direction: String(parts[4]), cursor: normalizedCursor };
      backMarkerIndex = 6;
    }
    const backCustomId = decodeBackCustomId(parts, backMarkerIndex, tag);
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag)) {
      return responseMessage(tr(interaction, "Clan Tag trong trang Raid kh\xF4ng h\u1EE3p l\u1EC7.", "The clan tag in this Raid page is invalid."), void 0, interaction);
    }
    const clan = await cocApi(env, "/clans/" + tagPath(tag));
    const params = new URLSearchParams({ limit: "10" });
    if (cursorState) params.set(cursorState.direction, cursorState.cursor);
    const result = await cocApi(env, "/clans/" + tagPath(tag) + "/capitalraidseasons?" + params.toString());
    return COC_API_VIEWS.renderRaidReport(
      Array.isArray(result?.items) ? result.items : [],
      clan,
      interaction,
      page,
      seasonIndex,
      backCustomId,
      result?.paging?.cursors || {},
      cursorState
    );
  }
  if (customId.startsWith("coc_unified_report_page:")) {
    const parts = customId.split(":");
    const tag = String(parts[1] || "");
    const page = Math.max(0, Number(parts[2]) || 0);
    const returnKind = String(parts[3] || "");
    const returnPage = Math.max(0, Number(parts[4]) || 0);
    const rankingMode = String(parts[4] || "");
    const rankingLocation = String(parts[5] || "");
    const rankingPage = Math.max(0, Number(parts[6]) || 0);
    const rankingCursorDirection = String(parts[7] || "none");
    let rankingCursor = "";
    if (returnKind === "r") {
      try {
        rankingCursor = decodeURIComponent(String(parts[8] || ""));
      } catch {
      }
    }
    const validRankingCursor = rankingCursorDirection === "none" ? !rankingCursor : ["after", "before"].includes(rankingCursorDirection) && rankingCursor.length > 0 && rankingCursor.length <= 50 && !/[\u0000-\u001F\u007F]/.test(rankingCursor);
    const leagueId = String(parts[4] || "");
    let leagueSeasonId = "";
    let leagueSeasonListPage = 0;
    let leagueCursorDirection = "none";
    let leagueCursor = "";
    if (returnKind === "l") {
      try {
        leagueSeasonId = decodeURIComponent(String(parts[5] || ""));
      } catch {
      }
      leagueSeasonListPage = Math.max(0, Number(parts[6]) || 0);
      leagueCursorDirection = String(parts[7] || "none");
      try {
        leagueCursor = decodeURIComponent(String(parts[8] || ""));
      } catch {
      }
    }
    const validLeagueReturn = returnKind === "l" && /^\d{1,12}$/.test(leagueId) && /^[A-Za-z0-9._-]{1,24}$/.test(leagueSeasonId) && (leagueCursorDirection === "none" ? !leagueCursor : ["after", "before"].includes(leagueCursorDirection) && leagueCursor.length > 0 && leagueCursor.length <= 50);
    let clanSearchQuery = "";
    let clanFilterQuery = "";
    if (returnKind === "n") {
      try {
        clanSearchQuery = decodeURIComponent(String(parts[4] || ""));
      } catch {
      }
    }
    if (returnKind === "f") {
      try {
        clanFilterQuery = decodeURIComponent(String(parts[4] || ""));
      } catch {
      }
    }
    const validClanSearchReturn = returnKind === "n" && clanSearchQuery.length >= 3 && clanSearchQuery.length <= 100;
    const validClanFilterReturn = returnKind === "f" && clanFilterQuery.length >= 3 && clanFilterQuery.length <= 100;
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag)) {
      return responseMessage(tr(interaction, "Tag trong b\xE1o c\xE1o tra c\u1EE9u kh\xF4ng h\u1EE3p l\u1EC7.", "The lookup report Tag is invalid."), void 0, interaction);
    }
    const validRankingReturn = returnKind === "r" && ["players", "clans", "builderPlayers", "builderClans", "capitalClans"].includes(rankingMode) && (rankingLocation === "global" || /^\d{1,12}$/.test(rankingLocation)) && validRankingCursor;
    return renderUnifiedIdLookupReport(env, {
      ...interaction,
      suppressSearchHistory: true,
      historyReturn: returnKind === "h",
      trackedListReturn: returnKind === "t",
      trackedListPage: returnPage,
      rankingReturn: validRankingReturn,
      rankingMode: validRankingReturn ? rankingMode : "",
      rankingLocation: validRankingReturn ? rankingLocation : "",
      rankingPage,
      rankingCursorDirection: validRankingReturn ? rankingCursorDirection : "none",
      rankingCursor: validRankingReturn && ["after", "before"].includes(rankingCursorDirection) ? rankingCursor : "",
      leagueReturn: validLeagueReturn,
      leagueId: validLeagueReturn ? leagueId : "",
      seasonId: validLeagueReturn ? leagueSeasonId : "",
      leagueReturnPage: validLeagueReturn ? leagueSeasonListPage : 0,
      leagueCursorDirection: validLeagueReturn ? leagueCursorDirection : "none",
      leagueCursor: validLeagueReturn ? leagueCursor : "",
      clanSearchReturnQuery: validClanSearchReturn ? clanSearchQuery : "",
      clanSearchReturnMenu: returnKind === "m",
      clanFilterReturnQuery: validClanFilterReturn ? clanFilterQuery : "",
      clanFilterReturnMenu: returnKind === "c"
    }, tag, page, ctx);
  }
  if (customId.startsWith("coc_ranking_cursor:")) {
    const parts = customId.split(":");
    const mode = String(parts[1] || "");
    const locationId = String(parts[2] || "");
    const direction = String(parts[3] || "");
    let cursor = "";
    try {
      cursor = decodeURIComponent(String(parts[4] || ""));
    } catch {
    }
    const page = Math.max(0, Number(parts[5]) || 0);
    const validMode = ["players", "clans", "builderPlayers", "builderClans", "capitalClans"].includes(mode);
    const validLocation = locationId === "global" || /^\d{1,12}$/.test(locationId);
    const validCursor = ["after", "before"].includes(direction) && cursor.length > 0 && cursor.length <= 50 && !/[\u0000-\u001F\u007F]/.test(cursor);
    if (!validMode || !validLocation || !validCursor || page > 999) {
      return responseMessage(tr(interaction, "Con tr\u1ECF ho\u1EB7c b\u1ED9 l\u1ECDc BXH kh\xF4ng h\u1EE3p l\u1EC7. H\xE3y m\u1EDF l\u1EA1i b\u1EA3ng x\u1EBFp h\u1EA1ng.", "The ranking cursor or filter is invalid. Reopen the leaderboard."), void 0, interaction);
    }
    return COC_API_VIEWS.renderRanking(env, interaction, mode, locationId, page, { direction, cursor });
  }
  if (customId.startsWith("coc_ranking_page:")) {
    const parts = customId.split(":");
    const mode = String(parts[1] || "");
    const locationId = String(parts[2] || "");
    const page = Math.max(0, Number(parts[3]) || 0);
    if (!["players", "clans", "builderPlayers", "builderClans", "capitalClans"].includes(mode) || !(locationId === "global" || /^\d{1,12}$/.test(locationId))) {
      return responseMessage(tr(interaction, "N\xFAt ph\xE2n trang b\u1EA3ng x\u1EBFp h\u1EA1ng kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid ranking page control."), void 0, interaction);
    }
    return COC_API_VIEWS.renderRanking(env, interaction, mode, locationId, page);
  }
  if (customId === "coc_ranking_pick" || customId.startsWith("coc_ranking_pick:") || customId.startsWith("coc_lpp:") || customId === "coc_league_rank_player_pick" || customId.startsWith("coc_league_rank_player_pick:")) {
    const parts = customId.split(":");
    const tag = String(interaction.data?.values?.[0] || "").toUpperCase();
    if (!/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) {
      return responseMessage(tr(interaction, "M\xE3 ng\u01B0\u1EDDi ch\u01A1i kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid player tag."), void 0, interaction);
    }
    if (customId.startsWith("coc_lpp:")) {
      const leagueId = String(parts[1] || "");
      let seasonId = "";
      try {
        seasonId = decodeURIComponent(String(parts[2] || ""));
      } catch {
      }
      const returnPage = Math.max(0, Math.min(999, Number(parts[3]) || 0));
      const cursorState = /* @__PURE__ */ __name((direction, raw) => {
        let cursor2 = "";
        try {
          cursor2 = decodeURIComponent(String(raw || ""));
        } catch {
        }
        if (direction === "none") return cursor2 ? null : { direction: "none", cursor: "" };
        if (!["after", "before"].includes(direction) || !cursor2 || cursor2.length > 50 || /[\u0000-\u001F\u007F]/.test(cursor2)) return null;
        return { direction, cursor: cursor2 };
      }, "cursorState");
      const rankState = cursorState(String(parts[4] || "none"), parts[5]);
      const listState = cursorState(String(parts[6] || "none"), parts[7]);
      const validLeagueReturn = /^\d{1,12}$/.test(leagueId) && /^[A-Za-z0-9._-]{1,24}$/.test(seasonId) && rankState && listState;
      return renderUnifiedIdLookupReport(env, {
        ...interaction,
        leagueReturn: Boolean(validLeagueReturn),
        leagueId: validLeagueReturn ? leagueId : "",
        seasonId: validLeagueReturn ? seasonId : "",
        leagueReturnPage: returnPage,
        leagueCursorDirection: validLeagueReturn ? rankState.direction : "none",
        leagueCursor: validLeagueReturn ? rankState.cursor : "",
        leagueListCursorDirection: validLeagueReturn ? listState.direction : "none",
        leagueListCursor: validLeagueReturn ? listState.cursor : ""
      }, tag, 0, ctx);
    }
    if (customId.startsWith("coc_league_rank_player_pick:")) {
      const leagueId = String(parts[1] || "");
      let seasonId = "";
      try {
        seasonId = decodeURIComponent(String(parts[2] || ""));
      } catch {
      }
      const returnPage = Math.max(0, Number(parts[3]) || 0);
      const cursorDirection2 = String(parts[4] || "none");
      let cursor2 = "";
      try {
        cursor2 = decodeURIComponent(String(parts[5] || ""));
      } catch {
      }
      const validCursor2 = cursorDirection2 === "none" ? !cursor2 : ["after", "before"].includes(cursorDirection2) && cursor2.length > 0 && cursor2.length <= 50 && !/[\u0000-\u001F\u007F]/.test(cursor2);
      const validLeagueReturn = /^\d{1,12}$/.test(leagueId) && /^[A-Za-z0-9._-]{1,24}$/.test(seasonId) && validCursor2;
      return renderUnifiedIdLookupReport(env, {
        ...interaction,
        leagueReturn: validLeagueReturn,
        leagueId: validLeagueReturn ? leagueId : "",
        seasonId: validLeagueReturn ? seasonId : "",
        leagueReturnPage: returnPage,
        leagueCursorDirection: validLeagueReturn ? cursorDirection2 : "none",
        leagueCursor: validLeagueReturn ? cursor2 : "",
        leagueListCursorDirection: "none",
        leagueListCursor: ""
      }, tag, 0, ctx);
    }
    const mode = String(parts[1] || "");
    const location = String(parts[2] || "");
    const page = Math.max(0, Number(parts[3]) || 0);
    const cursorDirection = String(parts[4] || "none");
    let cursor = "";
    try {
      cursor = decodeURIComponent(String(parts[5] || ""));
    } catch {
    }
    const validCursor = cursorDirection === "none" ? !cursor : ["after", "before"].includes(cursorDirection) && cursor.length > 0 && cursor.length <= 50 && !/[\u0000-\u001F\u007F]/.test(cursor);
    const validRankingReturn = ["players", "clans", "builderPlayers", "builderClans", "capitalClans"].includes(mode) && (location === "global" || /^\d{1,12}$/.test(location)) && validCursor && page <= 999;
    return renderUnifiedIdLookupReport(env, {
      ...interaction,
      rankingReturn: validRankingReturn,
      rankingMode: validRankingReturn ? mode : "",
      rankingLocation: validRankingReturn ? location : "",
      rankingPage: page,
      rankingCursorDirection: validRankingReturn ? cursorDirection : "none",
      rankingCursor: validRankingReturn && ["after", "before"].includes(cursorDirection) ? cursor : ""
    }, tag, 0, ctx);
  }
  if (customId.startsWith("coc_lrb:") || customId.startsWith("coc_league_rank_back:")) {
    const parts = customId.split(":");
    const compact = customId.startsWith("coc_lrb:");
    const leagueId = String(parts[1] || "");
    let seasonId = "";
    try {
      seasonId = decodeURIComponent(String(parts[2] || ""));
    } catch {
    }
    const returnPage = Math.max(0, Math.min(999, Number(parts[3]) || 0));
    const rankDirection = compact ? String(parts[4] || "none") : String(parts[4] || "none");
    let rankCursor = "";
    try {
      rankCursor = decodeURIComponent(String(parts[5] || ""));
    } catch {
    }
    const listDirection = compact ? String(parts[6] || "none") : "none";
    let listCursor = "";
    if (compact) {
      try {
        listCursor = decodeURIComponent(String(parts[7] || ""));
      } catch {
      }
    }
    const validState = /* @__PURE__ */ __name((direction, cursor) => direction === "none" ? !cursor : ["after", "before"].includes(direction) && cursor.length > 0 && cursor.length <= 50 && !/[\u0000-\u001F\u007F]/.test(cursor), "validState");
    if (!/^\d{1,12}$/.test(leagueId) || !/^[A-Za-z0-9._-]{1,24}$/.test(seasonId) || !validState(rankDirection, rankCursor) || !validState(listDirection, listCursor)) {
      return responseMessage(tr(interaction, "League ho\u1EB7c Season ID kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid League or Season ID."), void 0, interaction);
    }
    const rankingCursor = rankDirection === "none" ? null : { direction: rankDirection, cursor: rankCursor };
    const seasonListCursor = listDirection === "none" ? null : { direction: listDirection, cursor: listCursor };
    return COC_API_VIEWS.renderLeagueSeasons(
      env,
      interaction,
      leagueId,
      seasonId,
      rankingCursor,
      0,
      returnPage,
      seasonListCursor
    );
  }
  if (customId === "coc_league_catalogue_back") return COC_API_VIEWS.renderLeagueCatalogues(env, interaction);
  if (customId === "coc_league_catalogue_pick") {
    const leagueId = String(interaction.data?.values?.[0] || "");
    if (!/^\d{1,12}$/.test(leagueId)) return responseMessage(tr(interaction, "League ID kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid League ID."), void 0, interaction);
    return COC_API_VIEWS.renderLeagueSeasons(env, interaction, leagueId);
  }
  if (customId.startsWith("coc_lsp:")) {
    const parts = customId.split(":");
    const leagueId = String(parts[1] || "");
    const direction = String(parts[2] || "none");
    let cursor = "";
    try {
      cursor = decodeURIComponent(String(parts[3] || ""));
    } catch {
    }
    const page = Math.max(0, Math.min(999, Number(parts[4]) || 0));
    const validCursor = direction === "none" ? !cursor : ["after", "before"].includes(direction) && cursor.length > 0 && cursor.length <= 50 && !/[\u0000-\u001F\u007F]/.test(cursor);
    if (!/^\d{1,12}$/.test(leagueId) || !validCursor) {
      return responseMessage(tr(interaction, "Con tr\u1ECF danh s\xE1ch m\xF9a kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid season list cursor."), void 0, interaction);
    }
    const pageCursor = direction === "none" ? null : { direction, cursor };
    return COC_API_VIEWS.renderLeagueSeasons(env, interaction, leagueId, void 0, pageCursor, page);
  }
  if (customId.startsWith("coc_league_seasons_page:")) {
    const parts = customId.split(":");
    const leagueId = String(parts[1] || "");
    const page = Math.max(0, Math.min(999, Number(parts[2]) || 0));
    if (!/^\d{1,12}$/.test(leagueId)) {
      return responseMessage(tr(interaction, "League ID kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid League ID."), void 0, interaction);
    }
    return COC_API_VIEWS.renderLeagueSeasons(env, interaction, leagueId, void 0, null, page);
  }
  if (customId.startsWith("coc_league_season_pick:")) {
    const parts = customId.split(":");
    const leagueId = String(parts[1] || "");
    const returnPage = Math.max(0, Math.min(999, Number(parts[2]) || 0));
    const direction = String(parts[3] || "none");
    let cursor = "";
    try {
      cursor = decodeURIComponent(String(parts[4] || ""));
    } catch {
    }
    const seasonId = String(interaction.data?.values?.[0] || "");
    const validCursor = direction === "none" ? !cursor : ["after", "before"].includes(direction) && cursor.length > 0 && cursor.length <= 50 && !/[\u0000-\u001F\u007F]/.test(cursor);
    if (!/^\d{1,12}$/.test(leagueId) || !/^[A-Za-z0-9._-]{1,24}$/.test(seasonId) || !validCursor) {
      return responseMessage(tr(interaction, "League ho\u1EB7c Season ID kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid League or Season ID."), void 0, interaction);
    }
    const listCursor = direction === "none" ? null : { direction, cursor };
    return COC_API_VIEWS.renderLeagueSeasons(env, interaction, leagueId, seasonId, null, 0, returnPage, listCursor);
  }
  if (customId.startsWith("coc_clan_member_pick:")) {
    const parts = customId.split(":");
    const clanTag = String(parts[1] || "");
    const page = Math.max(0, Number(parts[2]) || 0);
    const tag = String(interaction.data?.values?.[0] || "").toUpperCase();
    const clanBackId = decodeBackCustomId(parts, 3, clanTag);
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(clanTag) || !/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) {
      return responseMessage(tr(interaction, "M\xE3 h\u1ED9i ho\u1EB7c th\xE0nh vi\xEAn kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid clan or member tag."), void 0, interaction);
    }
    const player = await cocApi(env, "/players/" + tagPath(tag), {
      timeoutMs: COC_LOOKUP_TIMEOUT_MS,
      maxAttempts: 1
    });
    const memberListBack = appendBackCustomId(
      "coc_clan_members_page:" + clanTag + ":" + page,
      clanBackId
    );
    return renderPlayerProfile(player, interaction, 0, memberListBack);
  }
  if (customId.startsWith("coc_lr:")) {
    const parts = customId.split(":");
    const leagueId = String(parts[1] || "");
    let seasonId = "";
    try {
      seasonId = decodeURIComponent(String(parts[2] || ""));
    } catch {
    }
    const direction = String(parts[3] || "");
    let cursor = "";
    try {
      cursor = decodeURIComponent(String(parts[4] || ""));
    } catch {
    }
    const returnPage = Math.max(0, Math.min(999, Number(parts[5]) || 0));
    const listDirection = String(parts[6] || "none");
    let listCursor = "";
    try {
      listCursor = decodeURIComponent(String(parts[7] || ""));
    } catch {
    }
    const validState = /* @__PURE__ */ __name((stateDirection, value) => stateDirection === "none" ? !value : ["after", "before"].includes(stateDirection) && value.length > 0 && value.length <= 50 && !/[\u0000-\u001F\u007F]/.test(value), "validState");
    if (!/^\d{1,12}$/.test(leagueId) || !/^[A-Za-z0-9._-]{1,24}$/.test(seasonId) || !validState(direction, cursor) || direction === "none" || !validState(listDirection, listCursor)) {
      return responseMessage(tr(interaction, "Con tr\u1ECF BXH League kh\xF4ng h\u1EE3p l\u1EC7. H\xE3y m\u1EDF l\u1EA1i m\u1EE5c m\xF9a gi\u1EA3i.", "Invalid League ranking cursor. Reopen the season list."), void 0, interaction);
    }
    const listState = listDirection === "none" ? null : { direction: listDirection, cursor: listCursor };
    return COC_API_VIEWS.renderLeagueSeasons(
      env,
      interaction,
      leagueId,
      seasonId,
      { direction, cursor },
      0,
      returnPage,
      listState
    );
  }
  if (customId.startsWith("coc_clan_report_page:")) {
    const parts = customId.split(":");
    const tag = String(parts[1] || "");
    const page = Math.max(0, Number(parts[2]) || 0);
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag)) {
      return responseMessage(tr(interaction, "Clan Tag trong n\xFAt ph\xE2n trang kh\xF4ng h\u1EE3p l\u1EC7.", "The clan tag in this report page control is invalid."), void 0, interaction);
    }
    return renderClanLookupReport(env, interaction, tag, page, ctx, false, true);
  }
  if (customId.startsWith("coc_player_page:")) {
    const parts = customId.split(":");
    const tag = String(parts[1] || "");
    const hasView = ["overview", "army", "achievements", "details"].includes(String(parts[2] || ""));
    const view = hasView ? String(parts[2]) : "overview";
    const page = Math.max(0, Number(parts[hasView ? 3 : 2]) || 0);
    const backCustomId = decodeBackCustomId(parts, hasView ? 4 : 3, tag);
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag)) return responseMessage(tr(interaction, "Mã người chơi trong nút phân trang không hợp lệ.", "The player tag in this page control is invalid."), void 0, interaction);
    const player = await cocApi(env, "/players/" + tagPath(tag), { timeoutMs: COC_LOOKUP_TIMEOUT_MS, maxAttempts: 1 });
    return renderPlayerProfile(player, interaction, page, backCustomId, view);
  }
  if (customId.startsWith("coc_player_report_page:")) {
    const parts = customId.split(":");
    const tag = String(parts[1] || "");
    const page = Math.max(0, Number(parts[2]) || 0);
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag)) {
      return responseMessage(tr(interaction, "M\xE3 ng\u01B0\u1EDDi ch\u01A1i trong n\xFAt ph\xE2n trang kh\xF4ng h\u1EE3p l\u1EC7.", "The player tag in this page control is invalid."), void 0, interaction);
    }
    return renderPlayerLookupReport(env, interaction, tag, page, false, true);
  }
  if (customId.startsWith("coc_player_battlelog:") || customId.startsWith("coc_player_leaguehistory:")) {
    const parts = customId.split(":");
    const action = parts[0];
    const tag = String(parts[1] || "");
    const page = Math.max(0, Number(parts[2]) || 0);
    const backCustomId = decodeBackCustomId(parts, 3, tag);
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag)) {
      return responseMessage(tr(interaction, "M\xE3 ng\u01B0\u1EDDi ch\u01A1i trong n\xFAt chi ti\u1EBFt kh\xF4ng h\u1EE3p l\u1EC7.", "The player tag in this detail control is invalid."), void 0, interaction);
    }
    return action === "coc_player_battlelog" ? COC_API_VIEWS.renderPlayerBattleLog(env, interaction, tag, page, backCustomId) : COC_API_VIEWS.renderPlayerLeagueHistory(env, interaction, tag, page, backCustomId);
  }
  if (customId === "coc_unified_name_pick" || customId.startsWith("coc_unified_name_pick:")) {
    const tag = String(interaction.data?.values?.[0] || "");
    let query = "";
    if (customId.startsWith("coc_unified_name_pick:")) {
      try {
        query = decodeURIComponent(customId.slice("coc_unified_name_pick:".length));
      } catch {
      }
    }
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag)) {
      return responseMessage(tr(interaction, "Clan Tag kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid Clan Tag."), void 0, interaction);
    }
    return renderUnifiedIdLookupReport(env, {
      ...interaction,
      lookupKind: "clan",
      clanSearchReturnQuery: query && query.length <= 100 ? query : "",
      clanSearchReturnMenu: !query
    }, tag, 0, ctx);
  }
  if (customId.startsWith("coc_unified_name_back:")) {
    let query = "";
    try {
      query = decodeURIComponent(customId.slice("coc_unified_name_back:".length));
    } catch {
    }
    if (query.length < 3 || query.length > 100) return renderCocGroupMenu(interaction, "lookup", env, false);
    return renderUnifiedClanNameSearch(env, interaction, query, ctx);
  }
  if (customId.startsWith("coc_clan_search_page:")) {
    const parts = customId.split(":");
    const direction = String(parts[1] || "");
    let cursor = "";
    let query = "";
    try {
      cursor = decodeURIComponent(String(parts[2] || ""));
      query = decodeURIComponent(String(parts[3] || ""));
    } catch {
    }
    if (!["after", "before"].includes(direction) || !cursor || cursor.length > 50 || query.length < 3 || query.length > 500) {
      return responseMessage(tr(interaction, "Con tr\u1ECF ho\u1EB7c \u0111i\u1EC1u ki\u1EC7n t\xECm h\u1ED9i kh\xF4ng h\u1EE3p l\u1EC7. H\xE3y m\u1EDF l\u1EA1i t\xECm ki\u1EBFm.", "The clan search cursor or filter is invalid. Reopen the search."), void 0, interaction);
    }
    return handleCommand({
      ...interaction,
      clanSearchCursor: { direction, cursor },
      data: { name: "tim_bang_hoi", options: [{ name: "ten", value: query }] }
    }, env, ctx);
  }
  if (customId === "coc_clan_search_pick" || customId.startsWith("coc_clan_search_pick:")) {
    const tag = String(interaction.data?.values?.[0] || "");
    if (!/^#[0289PYLQGRJCUV]{3,15}$/i.test(tag)) {
      return responseMessage(tr(interaction, "Clan Tag kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid Clan Tag."), void 0, interaction);
    }
    const marker = customId.startsWith("coc_clan_search_pick:") ? customId.slice("coc_clan_search_pick:".length) : "";
    let filterQuery = "";
    if (marker && marker !== "c") {
      try {
        filterQuery = decodeURIComponent(marker);
      } catch {
      }
      if (filterQuery.length < 3 || filterQuery.length > 100) filterQuery = "";
    }
    const returnContext = filterQuery ? { clanFilterReturnQuery: filterQuery } : { clanFilterReturnMenu: true };
    return renderUnifiedIdLookupReport(env, { ...interaction, ...returnContext }, tag, 0, ctx);
  }
  if (customId.startsWith("coc_clan_search_back:")) {
    let query = "";
    try {
      query = decodeURIComponent(customId.slice("coc_clan_search_back:".length));
    } catch {
    }
    if (query.length < 3 || query.length > 100) return renderCocGroupMenu(interaction, "clans", env, false);
    return handleCommand({ ...interaction, data: {
      name: "tim_bang_hoi",
      options: [{ name: "ten", value: query }]
    } }, env, ctx);
  }
  if (customId.startsWith("coc_quick:")) {
    if (!await isBotOwner(interaction, env)) return responseMessage(tr(interaction, "M\u1EE5c qu\u1EA3n l\xFD n\xE0y ch\u1EC9 d\xE0nh cho ch\u1EE7 bot.", "This management section is available to the bot owner only."), void 0, interaction);
    return renderSystemDiagnostics(interaction, env);
  }
  return responseMessage(tr(interaction, "T\u01B0\u01A1ng t\xE1c kh\xF4ng \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3.", "This interaction is not supported."), void 0, interaction);
}
__name(handleComponentInteraction, "handleComponentInteraction");
async function handleModalSubmit(interaction, env, ctx) {
  const customId = String(interaction.data?.custom_id || "");
  const action = customId.startsWith("coc_modal:") ? customId.slice("coc_modal:".length) : "";
  const config = MODAL_ACTIONS[action];
  const value = getModalValue(interaction);
  const allowedActions = /* @__PURE__ */ new Set([
    "player_track",
    "player_untrack",
    "clan_track",
    "clan_untrack",
    "player_lookup",
    "clan_lookup"
  ]);
  if (!allowedActions.has(action)) {
    return responseMessage(tr(
      interaction,
      "Bi\u1EC3u m\u1EABu tra c\u1EE9u c\u0169 \u0111\xE3 \u0111\u01B0\u1EE3c t\u1EAFt. Bot ch\u1EC9 h\u1ED7 tr\u1EE3 theo d\xF5i v\xE0 th\xF4ng b\xE1o thay \u0111\u1ED5i.",
      "Legacy lookup forms are disabled. The bot only supports monitoring and change alerts."
    ), void 0, interaction);
  }
  if (!config) return responseMessage(tr(interaction, "Bi\u1EC3u m\u1EABu kh\xF4ng h\u1EE3p l\u1EC7. H\xE3y m\u1EDF l\u1EA1i /coc.", "Invalid form. Reopen /coc and try again."), void 0, interaction);
  if (value.length < config.min || value.length > config.max) {
    return responseMessage(tr(interaction, "D\u1EEF li\u1EC7u nh\u1EADp kh\xF4ng h\u1EE3p l\u1EC7. H\xE3y ki\u1EC3m tra l\u1EA1i r\u1ED3i th\u1EED l\u1EA1i.", "The entered value is invalid. Check it and try again."), void 0, interaction);
  }
  if (action === "player_lookup" || action === "clan_lookup") {
    return handleCommand({
      ...interaction,
      lookupKind: action === "player_lookup" ? "player" : "clan",
      data: { name: "tra_cuu_id_clash", options: [{ name: "ma", value }] }
    }, env, ctx);
  }
  return handleCommand({
    ...interaction,
    data: { name: config.command, options: [{ name: config.option, value }] }
  }, env, ctx);
}
__name(handleModalSubmit, "handleModalSubmit");
function safeTrackingIconUrl(value) {
  const raw = String(value || '').trim();
  if (!raw || raw.length > 2048) return '';
  try {
    const url = new URL(raw);
    const officialClashAsset = url.hostname === 'clashofclans.com' || url.hostname.endsWith('.clashofclans.com');
    const botHostedIcon = url.origin === TRACKING_ICON_ORIGIN && url.pathname.startsWith('/icons/');
    const imageOutput = url.searchParams.get('output');
    const proxyShape = url.hostname === 'wsrv.nl' && url.pathname === '/' && url.searchParams.get('fit') === 'contain' && url.searchParams.get('w') === '512' && url.searchParams.get('h') === '512' && url.searchParams.get('cbg') === '00000000';
    const outputShape = (imageOutput === 'png' && !url.searchParams.has('n')) || (imageOutput === 'webp' && url.searchParams.get('n') === '-1');
    const sourceAsset = proxyShape && outputShape ? url.searchParams.get('url') : '';
    let officialTownHallProxy = false;
    if (sourceAsset) {
      try {
        const sourceUrl = new URL(sourceAsset);
        const filename = sourceUrl.pathname.split('/').pop() || '';
        const githubTownHall = sourceUrl.protocol === 'https:' && sourceUrl.hostname === 'raw.githubusercontent.com' && sourceUrl.pathname.startsWith('/chiefpansancolt/clash-of-clans-data/main/images/home/town-hall/normal/') && /^level-[0-9]+[.]png$/.test(filename);
        const townHall19Artwork = sourceUrl.protocol === 'https:' && sourceUrl.hostname === 'cocwiki.com' && !sourceUrl.search && !sourceUrl.hash && COC_TOWN_HALL_19_IMAGE_PATHS.includes(sourceUrl.pathname);
        officialTownHallProxy = githubTownHall || townHall19Artwork;
      } catch {}
    }
    if (url.protocol !== 'https:' || url.username || url.password || (!officialClashAsset && !botHostedIcon && !officialTownHallProxy)) return '';
    return url.toString();
  } catch {
    return '';
  }
}__name(safeTrackingIconUrl, "safeTrackingIconUrl");
const TRACKING_CHANGE_CATEGORIES = {"trophies":{"emoji":"🏆","vi":"CÚP & GIẢI ĐẤU","en":"TROPHIES & LEAGUES","color":15844367},"village":{"emoji":"🏠","vi":"LÀNG & CẤP ĐỘ","en":"VILLAGE & LEVELS","color":10181046},"resources":{"emoji":"💎","vi":"TÀI NGUYÊN & QUÂN CHO","en":"RESOURCES & DONATIONS","color":5763719},"army":{"emoji":"⚔️","vi":"QUÂN ĐỘI","en":"ARMY","color":3447003},"heroes":{"emoji":"👑","vi":"ANH HÙNG & LINH THÚ","en":"HEROES & PETS","color":15105570},"magic":{"emoji":"🧪","vi":"THẦN CHÚ","en":"SPELLS & MAGIC","color":10181046},"achievements":{"emoji":"🥇","vi":"THÀNH TỰU","en":"ACHIEVEMENTS","color":15844367},"clan":{"emoji":"🛡️","vi":"HỘI & THÀNH VIÊN","en":"CLAN & MEMBERS","color":3066993},"war":{"emoji":"⚔️","vi":"CHIẾN TRANH","en":"WAR","color":15158332},"capital":{"emoji":"🏰","vi":"THỦ ĐÔ HỘI","en":"CLAN CAPITAL","color":9807270}};
function classifyTrackingChange(label, isClan) {
  const text = String(label || '').toLowerCase();
  if (['war','chiến tranh','sao chiến tranh','cwl','attack','defense','tấn công','phòng thủ','trận đánh','trận chiến'].some(x => text.includes(x))) return 'war';
  if (['capital','thủ đô','đột kích','raid','district','khu vực'].some(x => text.includes(x))) return 'capital';
  if (['hero','anh hùng','linh thú','pet','equipment','trang bị'].some(x => text.includes(x))) return 'heroes';
  if (['spell','thần chú','potion','magic'].some(x => text.includes(x))) return 'magic';
  if (['donation','donat','quân đã cho','quân đã nhận','cho quân','nhận quân','tài nguyên','gold','elixir','ngọc','đóng góp'].some(x => text.includes(x))) return 'resources';
  if (['troop','quân','siege','máy công thành','army','lính'].some(x => text.includes(x))) return 'army';
  if (['troph','cúp','league','giải','rank','thứ hạng','huyền thoại','legend'].some(x => text.includes(x))) return 'trophies';
  if (['town hall','nhà chính','builder hall','nhà thợ xây','kinh nghiệm','experience','cấp nhà','level'].some(x => text.includes(x))) return 'village';
  if (['member','thành viên','clan','hội','bang hội','vai trò','role','mô tả','description','vị trí','location'].some(x => text.includes(x))) return 'clan';
  if (['achievement','thành tựu','nhà người chơi','player house','nhãn','label'].some(x => text.includes(x))) return 'achievements';
  return isClan ? 'clan' : 'village';
}
__name(classifyTrackingChange, 'classifyTrackingChange');
function trackingChangeCategory(change, isClan = false) {
  const key = String(change?.key || "").toLowerCase();
  if (!isClan) {
    if (key === "clancapitalcontributions") return "capital";
    if (/^(warstars|attackwins|defensewins|warpreference|battlelog\.)/.test(key)) return "war";
    if (/^(heroes|heroequipment)(\.|$)/.test(key)) return "heroes";
    if (/^spells(\.|$)/.test(key)) return "magic";
    if (/^troops(\.|$)/.test(key)) return "army";
    if (/^(donations|donationsreceived)(\.|$)/.test(key)) return "resources";
    if (/^(trophies|besttrophies|builderbasetrophies|bestbuilderbasetrophies|league|builderbaseleague|legend|leaguehistory|versusbattlewins)/.test(key)) return "trophies";
    if (/^(achievements|labels|playerhouse)(\.|$)/.test(key)) return "achievements";
    if (/^(clanname|clantag|clanrole)/.test(key)) return "clan";
    if (/^(name|townhall|expLevel|builderhall)/i.test(key)) return "village";
    return classifyTrackingChange(change?.labelVi || change?.labelEn, false);
  }
  if (/^(warwins|warties|warlosses|warwinstreak|warleague|warfrequency|iswarlogpublic|clan\.(cwl|warlog)|war\.|currentwar)/.test(key)) return "war";
  if (/^(capitalpoints|capitalhalllevel|capitalleague|capitaldistricts|clan\.capital)/.test(key)) return "capital";
  if (/^clan\.member\.[^.]+\.(trophies|builderbasetrophies|clanrank|previousclanrank|leaguename|builderbaseleaguename)$/.test(key) || /^(requiredtrophies|requiredbuilderbasetrophies)/.test(key)) return "trophies";
  if (/^clan\.member\.[^.]+\.(donations|donationsreceived)$/.test(key) || /^(clanpoints)/.test(key)) return "resources";
  return "clan";
}
function filterTrackingChangesForSubscriber(changes, subscriber, isClan = false) {
  const preferences = normalizeTrackingPreferences(subscriber?.preferences);
  return (Array.isArray(changes) ? changes : []).filter((change) => preferences[trackingChangeCategory(change, isClan)] !== false);
}
const TRACKING_PREFERENCE_DESCRIPTIONS = {
  player: {
    war: { vi: "Sao chiến tranh; số trận thắng tấn công và thắng phòng thủ; cài đặt ưu tiên chiến tranh; từng mục Nhật ký trận đấu gồm loại/kết quả trận, đối thủ, sao, phần trăm phá hủy, thời gian và chiến lợi phẩm nếu API trả về.", en: "War stars; attack and defense wins; war preference; each Battle Log entry's battle type/result, opponent, stars, destruction, duration and available loot." },
    capital: { vi: "Tổng mức đóng góp Thủ đô Hội của người chơi.", en: "Player's total Clan Capital contributions." },
    heroes: { vi: "Từng Anh hùng: tên, Làng, cấp hiện tại và cấp tối đa; từng Trang bị Anh hùng: tên, cấp và cấp tối đa/tiến độ khi API cung cấp.", en: "Each Hero: name, village, current and maximum level; each Hero Equipment item: name, current level and maximum level/progress when returned by the API." },
    magic: { vi: "Từng Thần chú: tên, Làng, cấp hiện tại và cấp tối đa/tiến độ nâng cấp.", en: "Each Spell: name, village, current level and maximum level/upgrade progress." },
    army: { vi: "Từng đơn vị Quân, Linh thú, Máy công thành và Siêu quân: tên, Làng, cấp hiện tại, cấp tối đa, tiến độ; trạng thái kích hoạt Siêu quân nếu API trả về.", en: "Each Troop, Pet, Siege Machine and Super Troop: name, village, current level, maximum level and progress; Super Troop activation status when available." },
    resources: { vi: "Số quân đã cho và số quân đã nhận của người chơi. Chiến lợi phẩm trong Nhật ký trận đấu được xếp ở nhóm Chiến tranh vì API ghi chung trong sự kiện trận.", en: "Troops donated and troops received. Battle loot remains in War because the API reports it as part of each battle event." },
    trophies: { vi: "Cúp Làng chính và kỷ lục; cúp Căn cứ thợ xây và kỷ lục; số trận thắng Căn cứ thợ xây; giải Làng chính/Căn cứ thợ xây; cúp, thứ hạng và mã mùa Huyền thoại hiện tại/trước đó/tốt nhất; tổng cúp Huyền thoại; mã nhóm/mùa giải và lịch sử mùa giải; cúp/thứ hạng/mùa Căn cứ thợ xây trước đó và tốt nhất.", en: "Home Village trophies and best record; Builder Base trophies and best record; versus wins; Home Village/Builder Base leagues; current/previous/best Legend trophies, ranks and season IDs; lifetime Legend trophies; league group/season IDs and season history; previous/best Builder Base season trophies, ranks and IDs." },
    village: { vi: "Tên người chơi; cấp Nhà chính; cấp vũ khí Nhà chính; cấp kinh nghiệm; cấp Nhà thợ xây.", en: "Player name; Town Hall level; Town Hall weapon level; experience level; Builder Hall level." },
    achievements: { vi: "Từng Thành tựu: tên, Làng, cấp, cấp tối đa, giá trị hiện tại, mục tiêu và số sao; danh sách Nhãn người chơi; các thành phần Nhà người chơi.", en: "Each Achievement: name, village, level, maximum level, current value, target and stars; player labels; Player House elements." },
    clan: { vi: "Tên Hội, Mã Hội và vai trò của người chơi trong Hội.", en: "Clan name, Clan Tag and the player's clan role." }
  },
  clan: {
    war: { vi: "Tổng trận thắng/hòa/thua và chuỗi thắng; giải và tần suất chiến tranh; trạng thái công khai Nhật ký War; từng mục Nhật ký War mới; War hiện tại: trạng thái, mã trận, kết quả, thời gian chuẩn bị/bắt đầu/kết thúc, Hội đối thủ, quy mô đội, số đòn mỗi người, chế độ chiến đấu, sao, phần trăm phá hủy và lượt đánh của hai bên; thành viên vào/rời danh sách War, vị trí bản đồ, cấp Nhà chính và từng đòn đánh; mùa, trạng thái, vòng, mã trận và dữ liệu từng trận CWL.", en: "War wins/draws/losses and win streak; War League and frequency; public War Log setting; new War Log entries; current War state/tag/result, preparation/start/end times, opponent, team size, attacks per member, battle modifier, both sides' stars/destruction/attacks; War roster joins/leaves, map position, Town Hall level and individual attacks; CWL season/state/rounds, war tags and individual CWL war data." },
    capital: { vi: "Điểm Thủ đô Hội; cấp Nhà Thủ đô; giải Thủ đô; cấp từng khu vực; mùa Đột kích; tổng vàng Thủ đô cướp được, số cuộc đột kích hoàn thành, tổng lượt tấn công, khu vực đối phương bị phá hủy và thưởng tấn công/phòng thủ; Nhật ký tấn công/phòng thủ theo Hội đối thủ, số lượt đánh, khu vực bị phá, sao, phần trăm phá hủy, vàng cướp được, cấp khu vực; đóng góp từng thành viên, số lượt đánh, vàng cướp được và lượt đánh thưởng.", en: "Clan Capital points; Capital Hall level; Capital League; each district level; Raid season; total Capital Gold looted, completed raids, total attacks, enemy districts destroyed and offensive/defensive rewards; attack/defense logs by opponent clan, attack counts, districts destroyed, stars, destruction, loot and district hall level; each member's contributions, attacks, Capital Gold looted and bonus attacks." },
    resources: { vi: "Điểm Hội; thay đổi quân đã cho/quân đã nhận của từng thành viên; đóng góp tài nguyên liên quan được API cung cấp. Vàng Thủ đô trong hoạt động Đột kích được xếp ở nhóm Thủ đô Hội.", en: "Clan points; each member's donated/received troop counts; related resource contributions returned by the API. Capital Gold from Raid activity is listed under Clan Capital." },
    trophies: { vi: "Yêu cầu cúp Làng chính tối thiểu, cúp Căn cứ thợ xây tối thiểu; cúp Làng chính/Căn cứ thợ xây, giải và thứ hạng của từng thành viên.", en: "Minimum Home Village and Builder Base trophy requirements; each member's Home Village/Builder Base trophies, leagues and clan rank." },
    clan: { vi: "Cấp Hội, số thành viên, điểm Căn cứ thợ xây và thông tin hồ sơ Hội; loại Hội, cấp Nhà chính tối thiểu, mô tả, vị trí, ngôn ngữ trò chuyện, nhãn và trạng thái thân thiện gia đình; thành viên gia nhập/rời Hội; thay đổi tên, vai trò, cấp Nhà chính, cấp kinh nghiệm, giải và thông tin thành viên được API trả về.", en: "Clan level, member count, Builder Base points and clan profile; clan type, minimum Town Hall requirement, description, location, chat language, labels and family-friendly status; member joins/leaves; member name, role, Town Hall, experience level, league and other member fields returned by the API." }
  }
};
function normalizeTrackingGameText(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
function trackingGameLevel(value, maxLevel) {
  const raw = String(value || '');
  const explicit = raw.match(/(?:level|c[aá]p(?:\s*độ)?|lv\.?|\bth|\bbh)\s*[:#]?\s*(\d{1,3})/i);
  const matches = raw.match(/\d{1,3}/g);
  const parsed = explicit ? Number(explicit[1]) : matches?.length ? Number(matches[matches.length - 1]) : 1;
  return Math.max(1, Math.min(Number(maxLevel) || 1, Number.isFinite(parsed) ? parsed : 1));
}
function resolveTrackingGameImage(label, before, after, category, isClan = false) {
  const searchText = normalizeTrackingGameText([label, before, after].join(' '));
  const compactText = searchText.replaceAll(' ', '');
  const allowedByCategory = {
    trophies: ['hero', 'troop', 'town-hall'],
    village: ['town-hall', 'builder-hall', 'defense', 'army', 'resource', 'trap', 'wall', 'research', 'other'],
    resources: ['resource', 'army'],
    army: ['troop', 'siege-machine', 'squad', 'army'],
    heroes: ['hero', 'pet', 'hero-equipment', 'guardian'],
    magic: ['spell', 'hero-equipment'],
    achievements: ['hero', 'troop', 'pet', 'hero-equipment'],
    clan: ['resource', 'defense', 'town-hall', 'other'],
    war: ['troop', 'hero', 'siege-machine'],
    capital: ['resource', 'defense', 'army', 'other']
  };
  const allowed = new Set(allowedByCategory[category] || []);
  let best = null;
  for (const entry of Array.isArray(COC_CATALOG) ? COC_CATALOG : []) {
    if (!allowed.has(String(entry.category || ''))) continue;
    const variants = [entry.name, entry.en, String(entry.slug || '').replaceAll('-', ' '), ...(Array.isArray(entry.aliases) ? entry.aliases : [])];
    let score = 0;
    for (const variant of variants) {
      const term = normalizeTrackingGameText(variant);
      if (term.length < 3) continue;
      const compactTerm = term.replaceAll(' ', '');
      if (searchText.includes(term)) score = Math.max(score, 100 + term.length);
      else if (compactTerm.length >= 5 && compactText.includes(compactTerm)) score = Math.max(score, 80 + compactTerm.length);
    }
    if (!score) continue;
    const builderMentioned = /\b(builder|thợ xây|căn cứ)\b/i.test(searchText);
    if (entry.base === 'home' && !builderMentioned) score += 5;
    if (entry.base === 'builder' && builderMentioned) score += 12;
    if (!best || score > best.score) best = { entry, score };
  }
  const fallbackIds = { trophies: 1000001, village: 1000001, resources: 1000005, army: 4000000, heroes: 28000000, magic: 26000000, achievements: 4000001, clan: 1000014, war: 4000000, capital: 1000014 };
  const entry = best?.entry || COC_CATALOG.find((item) => Number(item.id) === Number(fallbackIds[category] || (isClan ? 1000014 : 1000001)));
  if (!entry) return null;
  const level = trackingGameLevel(after, entry.maxLevel);
  return getCocIconUrl(entry.id, { language: 'vi', level }) || getCocIconUrl(entry.id, { language: 'vi' }) || null;
}
function buildTrackingChangeEmbed({ kind = 'player', tag = '', content = '', iconUrl = '' } = {}) {
  const raw = String(content || '').replaceAll('\\r', '').slice(0, 1950);
  const lines = raw.split('\\n');
  const heading = String(lines.shift() || '').trim();
  const isClan = kind === 'clan';
  const safeIconUrl = safeTrackingIconUrl(iconUrl);
  const isVietnamese = /Dữ liệu|Bang hội|Người đăng ký|THÔNG BÁO/i.test(raw);
  const cleanHeading = heading.replaceAll('🔔', '').replaceAll('**', '').trim();
  const colon = cleanHeading.indexOf(':');
  let subject = colon >= 0 ? cleanHeading.slice(colon + 1).trim() : cleanHeading;
  const displayTag = String(tag || '').trim().slice(0, 24);
  const suffix = ' (' + displayTag + ')';
  if (displayTag && subject.endsWith(suffix)) subject = subject.slice(0, -suffix.length);
  subject = subject.slice(0, 650);
  const groups = new Map();
  const notes = [];
  for (const rawLine of lines) {
    const line = String(rawLine || '').trim();
    if (!line) continue;
    if (['•','*','-'].includes(line[0])) {
      const body = line.slice(1).trim();
      const splitAt = body.indexOf(':');
      const arrowAt = body.indexOf('→', splitAt + 1);
      if (splitAt > 0 && arrowAt > splitAt) {
        const label = body.slice(0, splitAt).trim().slice(0, 90);
        const before = body.slice(splitAt + 1, arrowAt).trim().slice(0, 180) || '—';
        const afterRaw = body.slice(arrowAt + 1).trim();
        const deltaAt = afterRaw.lastIndexOf(' | Chênh lệch: ');
        const after = (deltaAt >= 0 ? afterRaw.slice(0, deltaAt) : afterRaw).trim().slice(0, 180) || '—';
        const delta = deltaAt >= 0 ? afterRaw.slice(deltaAt + 6).trim().slice(0, 80) : '';
        const category = classifyTrackingChange(label, isClan);
        if (!groups.has(category)) groups.set(category, []);
        groups.get(category).push({
          name: label || (isVietnamese ? 'Thay đổi' : 'Change'),
          value: '**' + (isVietnamese ? 'Trước' : 'Before') + ':** ' + before + '\\n**' + (isVietnamese ? 'Sau' : 'After') + ':** ' + after + (delta ? '\\n**' + (isVietnamese ? 'Chênh lệch' : 'Delta') + ':** ' + delta : ''),
          imageUrl: resolveTrackingGameImage(label, before, after, category, isClan)
        });
      } else {
        notes.push(body);
      }
    } else {
      notes.push(line);
    }
  }
  if (groups.size === 0) groups.set(isClan ? 'clan' : 'village', []);
  const order = ['war','capital','heroes','magic','army','resources','trophies','village','achievements','clan'];
  const sorted = [...groups.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  const entries = sorted.flatMap(([category, items]) => items.map((item) => ({ category, item })));
  const timestamp = new Date().toISOString();
  const buildEmbed = (category, fields, imageUrl) => {
    const meta = TRACKING_CHANGE_CATEGORIES[category] || TRACKING_CHANGE_CATEGORIES[isClan ? 'clan' : 'village'];
    return {
      ...((isClan && category === 'clan') ? {} : { title: (isClan ? (isVietnamese ? '🏰 HỘI' : '🏰 CLAN') : (isVietnamese ? '👤 NGƯỜI CHƠI' : '👤 PLAYER')) + ' • ' + meta.emoji + ' ' + (isVietnamese ? meta.vi : meta.en) }),
      author: { name: subject || displayTag || (isClan ? 'Clan' : 'Player'), ...(safeIconUrl ? { icon_url: safeIconUrl } : {}) },
      description: displayTag ? '**' + displayTag + '**' : (isVietnamese ? 'Phát hiện dữ liệu mới.' : 'New data detected.'),
      color: meta.color,
      fields,
      footer: { text: 'BOT-COC-LIO • Clash of Clans' },
      timestamp
    };
  };
  const noteField = notes.length ? { name: isVietnamese ? 'Thông tin thêm' : 'Additional information', value: notes.join('\\n').slice(0, 900) || '—', inline: false } : null;
  const embeds = [];
  if (!entries.length) {
    const category = sorted[0]?.[0] || (isClan ? 'clan' : 'village');
    embeds.push(buildEmbed(category, noteField ? [noteField] : [], null));
    return embeds;
  }
  const detailedCount = Math.min(9, entries.length);
  for (let index = 0; index < detailedCount; index++) {
    const { category, item } = entries[index];
    const fields = [{ name: item.name, value: item.value, inline: false }];
    if (index === 0 && noteField) fields.push(noteField);
    embeds.push(buildEmbed(category, fields, item.imageUrl));
  }
  const remaining = entries.slice(detailedCount);
  if (remaining.length) {
    const fields = remaining.slice(0, 24).map(({ item }) => ({ name: item.name, value: item.value, inline: false }));
    if (remaining.length > 24) {
      const extraNames = remaining.slice(24).map(({ item }) => item.name).join(', ').slice(0, 900);
      fields.push({ name: isVietnamese ? 'Các thay đổi khác' : 'Other changes', value: extraNames || String(remaining.length - 24), inline: false });
    }
    const category = remaining[0].category;
    embeds.push(buildEmbed(category, fields, remaining.find(({ item }) => item.imageUrl)?.item.imageUrl || null));
  }
  return embeds;
}
__name(buildTrackingChangeEmbed, 'buildTrackingChangeEmbed');
function buildTrackingChangeComponents({ kind = 'player', tag = '', content = '', iconUrl = '' } = {}) {
  const newline = String.fromCharCode(10);
  const raw = String(content || '').replaceAll(String.fromCharCode(13), '').slice(0, 1950);
  const lines = raw.includes(newline) ? raw.split(newline) : raw.split(String.fromCharCode(92) + 'n');
  const heading = String(lines.shift() || '').trim();
  const isClan = kind === 'clan';
  const isVietnamese = /Dữ liệu|Bang hội|Người đăng ký|THÔNG BÁO/i.test(raw);
  const cleanHeading = heading.replaceAll('🔔', '').replaceAll('**', '').trim();
  const colon = cleanHeading.indexOf(':');
  let subject = colon >= 0 ? cleanHeading.slice(colon + 1).trim() : cleanHeading;
  const displayTag = String(tag || '').trim().slice(0, 24);
  const suffix = ' (' + displayTag + ')';
  if (displayTag && subject.endsWith(suffix)) subject = subject.slice(0, -suffix.length);
  subject = subject.slice(0, 100);
  const groups = new Map();
  const notes = [];
  for (const rawLine of lines) {
    const line = String(rawLine || '').trim();
    if (!line) continue;
    if (['•', '*', '-'].includes(line[0])) {
      const body = line.slice(1).trim();
      const splitAt = body.indexOf(':');
      const arrowAt = body.indexOf('→', splitAt + 1);
      if (splitAt > 0 && arrowAt > splitAt) {
        const label = body.slice(0, splitAt).trim().slice(0, 90);
        const before = body.slice(splitAt + 1, arrowAt).trim().slice(0, 180) || '—';
        const afterRaw = body.slice(arrowAt + 1).trim();
        const deltaMarkers = [' | Chênh lệch: ', ' | Δ: '];
        let deltaAt = -1;
        let deltaMarker = '';
        for (const candidate of deltaMarkers) {
          const found = afterRaw.lastIndexOf(candidate);
          if (found > deltaAt) { deltaAt = found; deltaMarker = candidate; }
        }
        const after = (deltaAt >= 0 ? afterRaw.slice(0, deltaAt) : afterRaw).trim().slice(0, 180) || '—';
        const delta = deltaAt >= 0 ? afterRaw.slice(deltaAt + deltaMarker.length).trim().slice(0, 80) : '';
        const category = classifyTrackingChange(label, isClan);
        if (!groups.has(category)) groups.set(category, []);
        groups.get(category).push({ name: label || (isVietnamese ? 'Thay đổi' : 'Change'), before, after, delta });
      } else {
        notes.push(body);
      }
    } else {
      notes.push(line);
    }
  }
  if (groups.size === 0) groups.set(isClan ? 'clan' : 'village', []);
  const order = ['war', 'capital', 'heroes', 'magic', 'army', 'resources', 'trophies', 'village', 'achievements', 'clan'];
  const sorted = [...groups.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  const headerTitle = subject || displayTag || (isClan ? (isVietnamese ? 'Hội' : 'Clan') : (isVietnamese ? 'Người chơi' : 'Player'));
  const headerContent = ['**' + headerTitle + '**', displayTag].filter(Boolean).join(newline);
  const headerSection = buildCocIconSection({ content: headerContent, iconUrl: safeTrackingIconUrl(iconUrl), altText: headerTitle });
  const headerChildren = [headerSection || buildCocTextDisplay(headerContent)].filter(Boolean);
  if (notes.length) headerChildren.push(buildCocTextDisplay(notes.join(newline).slice(0, 700)));
  headerChildren.push(buildCocTextDisplay('*BOT-COC-LIO • Clash of Clans*'));
  const components = [buildCocContainer(headerChildren, { accentColor: 0x00FF00 })].filter(Boolean);
  for (const [category, items] of sorted) {
    const meta = TRACKING_CHANGE_CATEGORIES[category] || TRACKING_CHANGE_CATEGORIES[isClan ? 'clan' : 'village'];
    const categoryName = category === 'clan' ? (isVietnamese ? 'THÔNG TIN HỘI' : 'CLAN INFO') : (isVietnamese ? meta.vi : meta.en);
    const groupTitle = (meta.emoji || '•') + ' ' + categoryName;
    const detailLines = items.map((item) => {
      const delta = String(item.delta || '').trim();
      const status = delta.startsWith('+') ? '🟢' : delta.startsWith('-') ? '🔴' : (delta === '0' || delta.startsWith('0 ') || delta.startsWith('0 (')) ? '⚪' : '';
      const deltaLine = delta ? newline + [status, delta].filter(Boolean).join(' ') : '';
      return '**' + item.name + '**' + newline + (isVietnamese ? 'Trước' : 'Before') + ': ' + item.before + ' → ' + (isVietnamese ? 'Sau' : 'After') + ': ' + item.after + deltaLine;
    });
    const bodyText = detailLines.length ? detailLines.join(newline + newline) : (isVietnamese ? 'Có thay đổi mới được phát hiện.' : 'A new change was detected.');
    const groupContainer = buildCocContainer([
      buildCocTextDisplay('**' + groupTitle + '**'),
      buildCocTextDisplay(bodyText.slice(0, 3000))
    ], { accentColor: meta.color });
    if (groupContainer) components.push(groupContainer);
  }
  return components;
}
__name(buildTrackingChangeComponents, 'buildTrackingChangeComponents');

async function discord(env, path, method = "GET", body, reason, metricTarget = null) {
  try {
    return await requestDiscordJson({
      apiBase: API,
      token: env.DISCORD_BOT_TOKEN,
      path,
      method,
      body,
      reason,
      timeoutMs: DISCORD_API_TIMEOUT_MS,
      maxRetryDelayMs: DISCORD_RATE_LIMIT_RETRY_MAX_MS,
      onMetric: /* @__PURE__ */ __name((metric) => persistApiMetric(env, { service: "discord", ...metric }, metricTarget), "onMetric")
    });
  } catch (error) {
    if (error?.status === 429) {
      throw new Error("Discord \u0111ang gi\u1EDBi h\u1EA1n s\u1ED1 l\u1EA7n y\xEAu c\u1EA7u. H\xE3y th\u1EED l\u1EA1i sau.");
    }
    if (error?.status) {
      throw new Error("L\u1ED7i m\xE1y ch\u1EE7 Discord (m\xE3 " + error.status + "): " + translateApiError(error.message || "Y\xEAu c\u1EA7u kh\xF4ng th\xE0nh c\xF4ng"));
    }
    if (error?.code === "DISCORD_TIMEOUT") {
      throw new Error("K\u1EBFt n\u1ED1i m\xE1y ch\u1EE7 Discord qu\xE1 th\u1EDDi gian ch\u1EDD " + Math.ceil(DISCORD_API_TIMEOUT_MS / 1e3) + " gi\xE2y.");
    }
    throw new Error("Kh\xF4ng k\u1EBFt n\u1ED1i \u0111\u01B0\u1EE3c m\xE1y ch\u1EE7 Discord: " + String(error?.message || error).slice(0, 120));
  }
}
__name(discord, "discord");
var DISCORD_CHANNEL_DISPLAY_CACHE = new Map();
async function resolveDiscordChannelLabels(env, rawChannelIds, fallbackLabel = "Channel name unavailable") {
  const ids = [...new Set((Array.isArray(rawChannelIds) ? rawChannelIds : []).map((value) => String(value || "")).filter((value) => /^\d{16,22}$/.test(value)))];
  const labels = new Map();
  const pending = [];
  const now = Date.now();
  for (const id of ids) {
    const cached = DISCORD_CHANNEL_DISPLAY_CACHE.get(id);
    if (cached && cached.expiresAt > now) labels.set(id, cached.label);
    else { DISCORD_CHANNEL_DISPLAY_CACHE.delete(id); pending.push(id); }
  }
  let cursor = 0;
  const worker = async () => {
    while (cursor < pending.length) {
      const id = pending[cursor++];
      try {
        const channel = await discord(env, "/channels/" + encodeURIComponent(id), "GET", void 0, "resolve Discord channel display name");
        const name = String(channel?.name || "").replace(/[\r\n<>]/g, " ").replace(/\s+/g, " ").trim().replace(/^#+/, "").slice(0, 90);
        const label = name ? "#" + name : fallbackLabel;
        DISCORD_CHANNEL_DISPLAY_CACHE.set(id, { label, expiresAt: Date.now() + (name ? 10 * 60 * 1000 : 30 * 1000) });
        labels.set(id, label);
      } catch {
        labels.set(id, fallbackLabel);
        DISCORD_CHANNEL_DISPLAY_CACHE.set(id, { label: fallbackLabel, expiresAt: Date.now() + 30 * 1000 });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, pending.length) }, () => worker()));
  if (DISCORD_CHANNEL_DISPLAY_CACHE.size > 1000) {
    for (const [id, entry] of DISCORD_CHANNEL_DISPLAY_CACHE) if (entry.expiresAt <= Date.now()) DISCORD_CHANNEL_DISPLAY_CACHE.delete(id);
    if (DISCORD_CHANNEL_DISPLAY_CACHE.size > 1200) DISCORD_CHANNEL_DISPLAY_CACHE.clear();
  }
  return labels;
}
__name(resolveDiscordChannelLabels, "resolveDiscordChannelLabels");
function interactionUserId(interaction) {
  return String(interaction?.user?.id || interaction?.member?.user?.id || "");
}
__name(interactionUserId, "interactionUserId");
function trackingActorFromInteraction(interaction) {
  const user = interaction?.user || interaction?.member?.user || {};
  const userId = interactionUserId(interaction);
  return {
    userId: /^[0-9]{16,22}$/.test(userId) ? userId : "",
    username: String(user.username || "").slice(0, 80),
    displayName: String(interaction?.member?.nick || user.global_name || user.username || "Discord user").slice(0, 80)
  };
}
__name(trackingActorFromInteraction, "trackingActorFromInteraction");
async function recordUserActivity(env, interaction, action, activityTarget = null) {
  const userId = interactionUserId(interaction);
  if (!/^\d{16,22}$/.test(userId)) return false;
  const user = interaction?.user || interaction?.member?.user || {};
  try {
    const gateway = activityTarget && typeof activityTarget.recordUserActivity === "function" ? activityTarget : env.BOT_GATEWAY.getByName("primary");
    await gateway.recordUserActivity({
      userId,
      username: String(user.username || "").slice(0, 80),
      displayName: String(interaction?.member?.nick || user.global_name || user.username || "Discord user").slice(0, 80),
      action: String(action || interaction?.data?.name || "interaction").slice(0, 40)
    });
    return true;
  } catch {
    console.error("BOT-COC-LIO user activity storage unavailable");
    return false;
  }
}
__name(recordUserActivity, "recordUserActivity");

async function recordCocMetric(env, event, tag = "") {
  try {
    await env.BOT_GATEWAY.getByName("primary").recordCocMetric({ event, tag });
    return true;
  } catch {
    console.error("BOT-COC-LIO CoC metrics storage unavailable");
    return false;
  }
}
__name(recordCocMetric, "recordCocMetric");
async function saveSearchHistory(env, interaction, kind, identifier, label) {
  const userId = interactionUserId(interaction);
  const entry = normalizeSearchHistoryItem({ kind, identifier, label });
  if (!/^\d{16,22}$/.test(userId) || !entry) return false;
  try {
    await env.BOT_GATEWAY.getByName("primary").saveSearchHistory({ userId, ...entry });
    await recordCocMetric(env, kind === "player" ? "player_lookup" : "clan_lookup", entry.identifier);
    return true;
  } catch {
    console.error("BOT-COC-LIO search history storage unavailable");
    return false;
  }
}
__name(saveSearchHistory, "saveSearchHistory");
async function isBotOwner(interaction, env) {
  const userId = String(interaction?.user?.id || interaction?.member?.user?.id || "");
  if (!userId || !env.DISCORD_BOT_TOKEN) return false;
  const now = Date.now();
  if (BOT_OWNER_IDS_CACHE.expiresAt > now) return BOT_OWNER_IDS_CACHE.ids.includes(userId);
  try {
    const application = await discord(env, "/applications/@me");
    const ids = [application?.owner?.id, application?.team?.owner_user_id].filter(Boolean).map(String).filter((id) => /^[0-9]{16,22}$/.test(id));
    BOT_OWNER_IDS_CACHE = {
      ids: [...new Set(ids)],
      expiresAt: now + (ids.length ? 10 * 60 * 1e3 : 60 * 1e3)
    };
    return BOT_OWNER_IDS_CACHE.ids.includes(userId);
  } catch (error) {
    BOT_OWNER_IDS_CACHE = { ids: [], expiresAt: now + 60 * 1e3 };
    console.error("BOT-COC-LIO owner verification failed:", String(error?.message || error).slice(0, 120));
    return false;
  }
}
__name(isBotOwner, "isBotOwner");
async function registerCommands(env, metricTarget = null) {
  await discord(env, "/applications/" + env.DISCORD_APPLICATION_ID + "/commands", "PUT", COMMANDS, void 0, metricTarget);
  return COMMANDS.length;
}
__name(registerCommands, "registerCommands");
var COC_API = "https://cocproxy.royaleapi.dev/v1";
var COC_API_TIMEOUT_MS = 1e4;
var COC_LOOKUP_TIMEOUT_MS = 6e3;
var DEFERRED_WORK_TIMEOUT_MS = 2e4;
var COC_CACHE = /* @__PURE__ */ new Map();
function tagPath(tag) {
  const raw = String(tag || "").trim().replace(/^#+/, "#").toUpperCase();
  const normalized = raw.startsWith("#") ? raw : "#" + raw;
  if (!/^#[0289PYLQGRJCUV]{3,15}$/.test(normalized)) {
    throw new Error("M\xE3 kh\xF4ng h\u1EE3p l\u1EC7. M\xE3 CoC ch\u1EC9 g\u1ED3m c\xE1c k\xFD t\u1EF1 0, 2, 8, 9 v\xE0 C, G, J, L, P, Q, R, U, V.");
  }
  return encodeURIComponent(normalized);
}
__name(tagPath, "tagPath");
function cocApiError(status, data, raw) {
  const reason = String(data?.reason || data?.code || data?.type || "").trim().replace(/(?:Bearer|auth)\s+[^\s,"]+/gi, "[\u0110\xC3 \u1EA8N]").replace(/eyJ[A-Za-z0-9._-]{20,}/g, "[\u0110\xC3 \u1EA8N]").slice(0, 90);
  const message = translateApiError(String(data?.message || data?.detail || raw || "Kh\xF4ng c\xF3 th\xF4ng tin chi ti\u1EBFt").trim()).replace(/(?:Bearer|auth)\s+[^\s,"]+/gi, "[\u0110\xC3 \u1EA8N]").replace(/eyJ[A-Za-z0-9._-]{20,}/g, "[\u0110\xC3 \u1EA8N]").slice(0, 160);
  const detail = [reason, message].filter(Boolean).filter((part, index, all) => index === 0 || !part.includes(all[0])).join(": ").slice(0, 220);
  if (status === 400) return new Error("D\u1EEF li\u1EC7u g\u1EEDi l\xEAn API kh\xF4ng h\u1EE3p l\u1EC7. H\xE3y ki\u1EC3m tra l\u1EA1i m\xE3 ho\u1EB7c tham s\u1ED1.");
  if (status === 401) return new Error("API CoC kh\xF4ng x\xE1c th\u1EF1c \u0111\u01B0\u1EE3c kh\xF3a. H\xE3y ki\u1EC3m tra l\u1EA1i kh\xF3a API.");
  if (status === 403) return new Error("API CoC t\u1EEB ch\u1ED1i quy\u1EC1n truy c\u1EADp (403). Ki\u1EC3m tra kh\xF3a c\xF2n hi\u1EC7u l\u1EF1c v\xE0 IP \u0111\u01B0\u1EE3c c\u1EA5p quy\u1EC1n l\xE0 45.79.218.79. Chi ti\u1EBFt: " + detail);
  if (status === 404) return new Error("Kh\xF4ng t\xECm th\u1EA5y bang h\u1ED9i, ng\u01B0\u1EDDi ch\u01A1i ho\u1EB7c d\u1EEF li\u1EC7u n\xE0y ch\u01B0a \u0111\u01B0\u1EE3c c\xF4ng khai.");
  if (status === 429) return new Error("API CoC \u0111ang gi\u1EDBi h\u1EA1n s\u1ED1 l\u1EA7n y\xEAu c\u1EA7u. H\u1EC7 th\u1ED1ng s\u1EBD t\u1EF1 th\u1EED l\u1EA1i; vui l\xF2ng ch\u1EDD r\u1ED3i th\u1EED ti\u1EBFp.");
  if (status === 503 || status >= 500) return new Error("M\xE1y ch\u1EE7 API CoC \u0111ang t\u1EA1m th\u1EDDi g\u1EB7p s\u1EF1 c\u1ED1 (" + status + "). H\xE3y th\u1EED l\u1EA1i sau.");
  return new Error("L\u1ED7i API CoC (" + status + "): " + detail);
}
__name(cocApiError, "cocApiError");
async function cocApi(env, path, options = {}) {
  if (!env.COC_API_TOKEN) throw new Error("Ch\u01B0a c\u1EA5u h\xECnh kh\xF3a API Clash of Clans tr\xEAn h\u1EC7 th\u1ED1ng.");
  const token = String(env.COC_API_TOKEN || "").replace(/^\uFEFF/, "").trim().replace(/^Bearer\s+/i, "").replace(/^["']|["']$/g, "").trim();
  if (!token) throw new Error("Kh\xF3a API CoC \u0111ang tr\u1ED1ng sau khi chu\u1EA9n h\xF3a.");
  if (!String(path || "").startsWith("/") || String(path).startsWith("//")) {
    throw new Error("\u0110\u01B0\u1EDDng d\u1EABn API CoC kh\xF4ng h\u1EE3p l\u1EC7.");
  }
  const cacheKey = path;
  const now = Date.now();
  const cached = !options.noCache ? COC_CACHE.get(cacheKey) : null;
  if (cached && cached.expiresAt > now) {
    await persistApiMetric(env, { service: "coc", kind: "cache_hit" }, options.metricTarget || null);
    return cached.data;
  }
  if (cached) COC_CACHE.delete(cacheKey);
  const isLiveWar = /currentwar|clanwarleagues\/wars/i.test(path);
  const cacheTtl = isLiveWar ? 8e3 : /warlog|capitalraidseasons/i.test(path) ? 2e4 : 45e3;
  let lastError = null;
  const timeoutMs = Number.isFinite(Number(options.timeoutMs)) ? Math.max(1e3, Math.min(COC_API_TIMEOUT_MS, Math.floor(Number(options.timeoutMs)))) : COC_API_TIMEOUT_MS;
  const maxAttempts = Number.isFinite(Number(options.maxAttempts)) ? Math.max(1, Math.min(3, Math.floor(Number(options.maxAttempts)))) : 3;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (options.tracking && typeof options.metricTarget?.getCocTrackingRateLimit === 'function') {
      const cooldown = await options.metricTarget.getCocTrackingRateLimit();
      if (cooldown?.blocked) {
        const rateError = new Error('CoC API tracking is paused by rate-limit cooldown.');
        rateError.code = 'COC_RATE_LIMITED';
        rateError.retryAfterMs = Number(cooldown.retryInMs || 0);
        throw rateError;
      }
    }
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    let raw;
    try {
      response = await fetch(COC_API + path, {
        method: "GET",
        headers: { Authorization: "Bearer " + token, Accept: "application/json" },
        signal: controller.signal
      });
      raw = await readResponseTextBounded(response, MAX_UPSTREAM_RESPONSE_BYTES);
    } catch (error) {
      if (error?.code === "UPSTREAM_RESPONSE_TOO_LARGE") {
        await persistApiMetric(env, {
          service: "coc",
          statusCode: Number.isInteger(response?.status) ? response.status : null,
          invalidPayload: true,
          latencyMs: Math.max(0, Date.now() - startedAt),
          attempt: attempt + 1
        }, options.metricTarget || null);
        const oversized = new Error("API CoC tr\u1EA3 v\u1EC1 n\u1ED9i dung v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n an to\xE0n.");
        oversized.code = "COC_RESPONSE_TOO_LARGE";
        throw oversized;
      }
      const timedOut = error?.name === "AbortError" || controller.signal.aborted;
      await persistApiMetric(env, {
        service: "coc",
        errorType: timedOut ? "timeout" : "network",
        latencyMs: Math.max(0, Date.now() - startedAt),
        attempt: attempt + 1
      }, options.metricTarget || null);
      lastError = timedOut ? new Error("K\u1EBFt n\u1ED1i m\xE1y ch\u1EE7 API CoC qu\xE1 th\u1EDDi gian ch\u1EDD " + Math.ceil(timeoutMs / 1e3) + " gi\xE2y.") : new Error("Kh\xF4ng k\u1EBFt n\u1ED1i \u0111\u01B0\u1EE3c m\xE1y ch\u1EE7 API CoC: " + String(error?.message || error).slice(0, 120));
      clearTimeout(timer);
      if (attempt < maxAttempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
    }
    let data = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch {
    }
    const retryAfterUsRaw = response.headers.get("x-ratelimit-retry-after");
    const retryAfterSecondsRaw = response.headers.get("Retry-After");
    const retryAfterUs = retryAfterUsRaw === null ? Number.NaN : Number(retryAfterUsRaw);
    const retryAfterSeconds = retryAfterSecondsRaw === null ? Number.NaN : Number(retryAfterSecondsRaw);
    const retryAfterMs = Number.isFinite(retryAfterUs) && retryAfterUs >= 0 ? Math.min(864e5, Math.ceil(retryAfterUs / 1e3)) : Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0 ? Math.min(864e5, Math.ceil(retryAfterSeconds * 1e3)) : 0;
    if (response.status === 429 && options.tracking && typeof options.metricTarget?.noteCocTrackingRateLimit === 'function') {
      try { await options.metricTarget.noteCocTrackingRateLimit(retryAfterMs, path); }
      catch (cooldownError) { console.error('BOT-COC-LIO cooldown persistence failed:', String(cooldownError?.message || cooldownError).slice(0, 120)); }
    }
    await persistApiMetric(env, {
      service: "coc",
      statusCode: response.status,
      latencyMs: Math.max(0, Date.now() - startedAt),
      responseBodyBytes: new TextEncoder().encode(raw).byteLength,
      retryAfterMs: response.status === 429 ? retryAfterMs : 0,
      rateLimitScope: response.status === 429 ? "route" : "",
      rateLimitLimit: optionalApiHeaderNumber(response.headers, "x-ratelimit-limit"),
      rateLimitRemaining: optionalApiHeaderNumber(response.headers, "x-ratelimit-remaining"),
      invalidPayload: response.ok && (!data || typeof data !== "object"),
      attempt: attempt + 1
    }, options.metricTarget || null);
    if (response.ok) {
      if (options.tracking && typeof options.metricTarget?.clearCocTrackingRateLimitIfExpired === 'function') {
        try { await options.metricTarget.clearCocTrackingRateLimitIfExpired(); } catch {}
      }
      if (!data || typeof data !== "object") throw new Error("API CoC tr\u1EA3 v\u1EC1 d\u1EEF li\u1EC7u kh\xF4ng \u0111\xFAng \u0111\u1ECBnh d\u1EA1ng.");
      if (!options.noCache) {
        if (COC_CACHE.size >= 160) COC_CACHE.delete(COC_CACHE.keys().next().value);
        COC_CACHE.set(cacheKey, { data, expiresAt: Date.now() + cacheTtl });
      }
      return data;
    }
    lastError = cocApiError(response.status, data, raw);
    if (response.status !== 429 && response.status < 500) throw lastError;
    if (attempt < maxAttempts - 1) {
      const retryHeader = Number(response.headers.get("Retry-After") || 0);
      const delay = response.status === 429 && retryHeader > 0 ? Math.min(2e3, retryHeader * 1e3) : 400 * (attempt + 1);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError || new Error("Kh\xF4ng th\u1EC3 ho\xE0n t\u1EA5t y\xEAu c\u1EA7u API CoC.");
}
__name(cocApi, "cocApi");
function translateApiError(value) {
  let text = String(value || "Kh\xF4ng c\xF3 th\xF4ng tin chi ti\u1EBFt");
  const rules = [
    [/invalid authorization/gi, "Th\xF4ng tin x\xE1c th\u1EF1c kh\xF4ng h\u1EE3p l\u1EC7"],
    [/invalid permission/gi, "Kh\xF3a API kh\xF4ng c\xF3 quy\u1EC1n th\u1EF1c hi\u1EC7n y\xEAu c\u1EA7u"],
    [/invalid token/gi, "Kh\xF3a API kh\xF4ng h\u1EE3p l\u1EC7"],
    [/unauthorized/gi, "Ch\u01B0a \u0111\u01B0\u1EE3c x\xE1c th\u1EF1c"],
    [/forbidden/gi, "B\u1ECB t\u1EEB ch\u1ED1i quy\u1EC1n truy c\u1EADp"],
    [/access denied/gi, "Truy c\u1EADp b\u1ECB t\u1EEB ch\u1ED1i"],
    [/invalid ip address/gi, "\u0110\u1ECBa ch\u1EC9 IP kh\xF4ng h\u1EE3p l\u1EC7"],
    [/ip address.*not allowed/gi, "\u0110\u1ECBa ch\u1EC9 IP ch\u01B0a \u0111\u01B0\u1EE3c c\u1EA5p quy\u1EC1n"],
    [/not found/gi, "Kh\xF4ng t\xECm th\u1EA5y d\u1EEF li\u1EC7u"],
    [/rate limit/gi, "\u0110\xE3 v\u01B0\u1EE3t qu\xE1 gi\u1EDBi h\u1EA1n s\u1ED1 l\u1EA7n y\xEAu c\u1EA7u"],
    [/API tu choi truy cap/gi, "API tr\xF2 ch\u01A1i t\u1EEB ch\u1ED1i quy\u1EC1n truy c\u1EADp"],
    [/API khong xac thuc duoc khoa/gi, "API tr\xF2 ch\u01A1i kh\xF4ng x\xE1c th\u1EF1c \u0111\u01B0\u1EE3c kh\xF3a"],
    [/Gateway close 4014; check API version, sharding and privileged intents\./gi, "Discord \u0111\xE3 \u0111\xF3ng k\u1EBFt n\u1ED1i do quy\u1EC1n nh\u1EADn s\u1EF1 ki\u1EC7n \u0111\u1EB7c quy\u1EC1n ch\u01B0a \u0111\u01B0\u1EE3c b\u1EADt ho\u1EB7c ch\u01B0a \u0111\u01B0\u1EE3c c\u1EA5p ph\xE9p."],
    [/Discord rejected the bot token \(4004\)\./gi, "Discord t\u1EEB ch\u1ED1i m\xE3 truy c\u1EADp c\u1EE7a bot (4004)."]
  ];
  for (const [pattern, replacement] of rules) text = text.replace(pattern, replacement);
  return text;
}
__name(translateApiError, "translateApiError");
function translateGatewayState(state, locale = "vi") {
  return localizeGatewayState(state, locale);
}
__name(translateGatewayState, "translateGatewayState");
function translateWarState(state, interaction) {
  return localizeWarState(state, isVietnamese4(interaction) ? "vi" : "en");
}
__name(translateWarState, "translateWarState");
function warResultColor(result) {
  const value = String(result || "").toLowerCase();
  if (value === "win" || value === "victory") return 3066993;
  if (value === "tie" || value === "draw") return 15844367;
  if (value === "lose" || value === "loss" || value === "defeat") return 15158332;
  return 9807270;
}
__name(warResultColor, "warResultColor");
function translateWarResult(result, interaction) {
  return localizeWarResult(result, isVietnamese4(interaction) ? "vi" : "en");
}
__name(translateWarResult, "translateWarResult");
function translateRaidState(state, interaction) {
  return localizeRaidState(state, isVietnamese4(interaction) ? "vi" : "en");
}
__name(translateRaidState, "translateRaidState");
var fmt2 = /* @__PURE__ */ __name((value) => value === void 0 || value === null ? "\u2014" : String(value), "fmt");
function normalizeLookupName(value) {
  return String(value || "").toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
__name(normalizeLookupName, "normalizeLookupName");
function catalogEntryForName(name, category) {
  const normalized = normalizeLookupName(name);
  if (!normalized) return null;
  return COC_CATALOG.find((entry) => {
    if (category && entry.category !== category) return false;
    return [entry.name, entry.en, entry.slug, ...entry.aliases || []].some((value) => normalizeLookupName(value) === normalized);
  }) || null;
}
__name(catalogEntryForName, "catalogEntryForName");
function localizedGameName(name, interaction, category) {
  const entry = catalogEntryForName(name, category);
  if (!entry) return String(name || "\u2014");
  return isVietnamese4(interaction) ? entry.name : entry.en;
}
__name(localizedGameName, "localizedGameName");
function inferWarResult(war) {
  const numberOrNull9 = /* @__PURE__ */ __name((value) => {
    if (value === void 0 || value === null || value === "") return null;
    const number2 = Number(value);
    return Number.isFinite(number2) ? number2 : null;
  }, "numberOrNull");
  const ownStars = numberOrNull9(war?.clan?.stars);
  const opponentStars = numberOrNull9(war?.opponent?.stars);
  if (ownStars === null || opponentStars === null) return null;
  if (ownStars > opponentStars) return "win";
  if (ownStars < opponentStars) return "lose";
  const ownDestruction = numberOrNull9(war?.clan?.destructionPercentage);
  const opponentDestruction = numberOrNull9(war?.opponent?.destructionPercentage);
  if (ownDestruction === null || opponentDestruction === null) return null;
  if (ownDestruction > opponentDestruction) return "win";
  if (ownDestruction < opponentDestruction) return "lose";
  return "tie";
}
__name(inferWarResult, "inferWarResult");
async function resolvePlayerInput(env, input, interaction) {
  const tag = normalizePlayerTag(input);
  if (!tag) throw new Error(tr(interaction, "Player Tag kh\xF4ng h\u1EE3p l\u1EC7. H\xE3y nh\u1EADp m\xE3 ng\u01B0\u1EDDi ch\u01A1i h\u1EE3p l\u1EC7.", "Invalid Player Tag."));
  const player = await cocApi(env, "/players/" + tagPath(tag), { timeoutMs: COC_LOOKUP_TIMEOUT_MS, maxAttempts: 1 });
  if (normalizePlayerTag(player?.tag) !== tag) throw new Error(tr(interaction, "API tr\u1EA3 v\u1EC1 Player Tag kh\xF4ng kh\u1EDBp.", "The player API returned a mismatched Player Tag."));
  if (!interaction?.suppressSearchHistory) await saveSearchHistory(env, interaction, "player", tag, player.name || tag);
  return player;
}
__name(resolvePlayerInput, "resolvePlayerInput");
async function resolveClanInput(env, input, interaction) {
  const value = String(input || "").trim();
  if (!value) throw new Error(tr(interaction, "H\xE3y nh\u1EADp m\xE3 ho\u1EB7c t\xEAn bang h\u1ED9i.", "Enter a clan tag or name."));
  let clan = null;
  if (/^#?[0289PYLQGRJCUV]+$/i.test(value)) clan = await cocApi(env, "/clans/" + tagPath(value));
  else {
    const result = await cocApi(env, "/clans?name=" + encodeURIComponent(value) + "&limit=10", {
      timeoutMs: COC_LOOKUP_TIMEOUT_MS,
      maxAttempts: 1
    });
    const clans = Array.isArray(result?.items) ? result.items : [];
    if (!clans.length) throw new Error(tr(interaction, "Kh\xF4ng t\xECm th\u1EA5y bang h\u1ED9i c\xF3 t\xEAn: ", "No clan was found with the name: ") + value);
    const normalized = normalizeLookupName(value);
    const exact = clans.filter((item) => normalizeLookupName(item.name) === normalized);
    if (exact.length === 1) clan = exact[0];
    else if (clans.length === 1) clan = clans[0];
    else {
      const candidates = (exact.length ? exact : clans).slice(0, 5).map((item) => "\u2022 " + item.name + " (" + item.tag + ")").join("\n");
      throw new Error(tr(
        interaction,
        "C\xF3 nhi\u1EC1u bang h\u1ED9i ph\xF9 h\u1EE3p. H\xE3y ch\u1ECDn \u0111\xFAng m\xE3 t\u1EEB c\xE1c k\u1EBFt qu\u1EA3:\n",
        "Several clans match. Choose the correct tag from the results:\n"
      ) + candidates);
    }
  }
  if (!interaction?.internalUnifiedClanReport && !interaction?.suppressSearchHistory) await saveSearchHistory(env, interaction, "clan", clan.tag, clan.name);
  return clan;
}
__name(resolveClanInput, "resolveClanInput");
function clanBadge(clan) {
  return clan?.badgeUrls?.large || clan?.badgeUrls?.medium || clan?.badgeUrls?.small || null;
}
__name(clanBadge, "clanBadge");
function warPreferenceLabel(value, interaction) {
  const labels = {
    in: tr(interaction, "\u0110ang tham gia", "Opted in"),
    out: tr(interaction, "Kh\xF4ng tham gia", "Opted out")
  };
  return labels[String(value || "").toLowerCase()] || fmt2(value);
}
__name(warPreferenceLabel, "warPreferenceLabel");
function roleLabel2(role, interaction) {
  const labels = {
    leader: tr(interaction, "Th\u1EE7 l\u0129nh", "Leader"),
    coLeader: tr(interaction, "\u0110\u1ED3ng th\u1EE7 l\u0129nh", "Co-leader"),
    admin: tr(interaction, "Tr\u01B0\u1EDFng l\xE3o", "Elder"),
    member: tr(interaction, "Th\xE0nh vi\xEAn", "Member")
  };
  return labels[role] || fmt2(role);
}
__name(roleLabel2, "roleLabel");
var COC_API_VIEWS = createCocApiViews({
  cocApi,
  tagPath,
  tr,
  isVietnamese: isVietnamese4,
  makeEmbed,
  responseEmbeds,
  responseMessage,
  fmt: fmt2,
  clanBadge,
  translateWarState,
  translateWarResult,
  translateRaidState,
  warResultColor,
  inferWarResult,
  normalizeLookupName,
  appendBackCustomId
});
async function renderClanMembersPage(clan, interaction, env, page = 0, backCustomId = "") {
  return COC_API_VIEWS.renderClanMembersPage(clan, interaction, env, page, backCustomId);
}
__name(renderClanMembersPage, "renderClanMembersPage");
async function renderCwlWarPage(warTag, interaction, env, requestedPage = 0, perspectiveTag, parentBackCustomId = "", roundNumber = null) {
  const normalizedWarTag = normalizeCwlTag(warTag);
  const normalizedClanTag = perspectiveTag ? normalizeCwlTag(perspectiveTag) : null;
  const safeParentBackId = isSafeBackCustomId(parentBackCustomId) ? parentBackCustomId : "";
  const fallbackBackId = normalizedClanTag ? "coc_unified_report_page:" + normalizedClanTag + ":0" : "";
  const parentBackId = safeParentBackId || fallbackBackId;
  const backRows = normalizedClanTag ? [{
    type: 1,
    components: [{
      type: 2,
      style: 2,
      custom_id: appendBackCustomId("coc_cwl_group_back:" + normalizedClanTag, parentBackId, normalizedClanTag),
      label: tr(interaction, "Quay l\u1EA1i nh\xF3m CWL", "Back to CWL group"),
      emoji: { name: "\u21A9\uFE0F" }
    }]
  }] : void 0;
  if (!normalizedWarTag) {
    return responseMessage(
      tr(interaction, "M\xE3 tr\u1EADn chi\u1EBFn CWL kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid CWL War Tag."),
      backRows,
      interaction
    );
  }
  let war;
  try {
    war = await cocApi(env, "/clanwarleagues/wars/" + tagPath(normalizedWarTag));
  } catch (error) {
    return responseMessage(localizedError(interaction, error), backRows, interaction);
  }
  const context = buildCwlMatchContext(war, normalizedWarTag, normalizedClanTag, roundNumber);
  if (!context.available) {
    const messages = {
      invalidWarTag: tr(interaction, "War Tag CWL kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid CWL War Tag."),
      invalidClanTag: tr(interaction, "Clan Tag kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid Clan Tag."),
      warTagMismatch: tr(
        interaction,
        "M\xE3 tr\u1EADn chi\u1EBFn API tr\u1EA3 v\u1EC1 kh\xF4ng kh\u1EDBp v\u1EDBi tr\u1EADn b\u1EA1n y\xEAu c\u1EA7u. Kh\xF4ng hi\u1EC3n th\u1ECB nh\u1EA7m tr\u1EADn.",
        "The API returned a different War Tag. This match was not displayed."
      ),
      clanNotInWar: tr(
        interaction,
        "Bang h\u1ED9i \u0111\xE3 ch\u1ECDn kh\xF4ng thu\u1ED9c tr\u1EADn mang m\xE3 tr\u1EADn chi\u1EBFn n\xE0y. H\xE3y m\u1EDF l\u1EA1i tr\u1EADn t\u1EEB \u0111\xFAng nh\xF3m CWL.",
        "The selected clan is not part of this War Tag. Reopen the match from the correct CWL group."
      ),
      sidesUnavailable: tr(
        interaction,
        "API ch\u01B0a tr\u1EA3 v\u1EC1 \u0111\u1EE7 d\u1EEF li\u1EC7u hai bang h\u1ED9i c\u1EE7a tr\u1EADn CWL n\xE0y.",
        "The API has not returned both clan sides for this CWL match."
      )
    };
    return responseMessage(
      messages[context.reason] || tr(interaction, "Kh\xF4ng c\xF3 \u0111\u1EE7 d\u1EEF li\u1EC7u chi ti\u1EBFt cho tr\u1EADn CWL.", "Insufficient CWL match data."),
      backRows,
      interaction
    );
  }
  return COC_API_VIEWS.renderWarDetails(
    context.war,
    interaction,
    tr(interaction, "CHI TI\u1EBET TR\u1EACN CHI\u1EBEN LI\xCAN MINH", "CLAN WAR LEAGUE MATCH DETAILS"),
    context.perspectiveKnown ? context.clanTag : null,
    requestedPage,
    {
      kind: "cwl",
      warTag: context.warTag,
      clanTag: context.clanTag || "",
      perspectiveKnown: context.perspectiveKnown,
      round: context.round,
      season: context.season,
      parentBackCustomId: parentBackId
    }
  );
}
__name(renderCwlWarPage, "renderCwlWarPage");
function embedCharacterCount(embed) {
  return String(embed?.title || "").length + String(embed?.description || "").length + (embed?.fields || []).reduce((total, field2) => total + String(field2?.name || "").length + String(field2?.value || "").length, 0) + String(embed?.footer?.text || "").length + String(embed?.author?.name || "").length;
}
__name(embedCharacterCount, "embedCharacterCount");
async function renderClanLookupReport(env, interaction, tagInput, requestedPage = 0, ctx, returnAll = false, suppressHistory = false) {
  const clan = await resolveClanInput(env, tagInput, requestedPage > 0 || suppressHistory ? { ...interaction, internalUnifiedClanReport: true } : interaction);
  const tag = String(clan.tag || tagInput || "").toUpperCase();
  const vi = isVietnamese4(interaction);
  const embeds = [];
  const profile = buildClanProfileSections(clan, vi ? "vi" : "en");
  embeds.push(
    makeEmbed(interaction, "\u{1F3F0} " + profile.name, profile.description, {
      thumbnail: profile.badgeUrl || clanBadge(clan) || COC_APP_ICON2,
      fields: profile.sections.overview
    }),
    makeEmbed(interaction, tr(interaction, "C\u1EA4U H\xCCNH & \u0110I\u1EC0U KI\u1EC6N THAM GIA", "CLAN SETTINGS & REQUIREMENTS"), "", {
      thumbnail: getCocIconUrl(1000014, { language: vi ? "vi" : "en", level: 15 }) || COC_APP_ICON2,
      fields: profile.sections.settings
    }),
    makeEmbed(interaction, tr(interaction, "TH\u1EE6 \u0110\xD4 HỘI", "CLAN CAPITAL"), "", {
      thumbnail: COC_APP_ICON2,
      fields: profile.sections.capital
    })
  );
  const internalInteraction = { ...interaction, internalUnifiedClanReport: true };
  const sections = [
    ["thanh_vien_bang_hoi", (page2) => "coc_clan_members_page:" + tag + ":" + page2, false],
    ["chien_tranh_bang_hoi", (page2) => "coc_current_war_page:" + tag + ":" + page2, true],
    ["lich_su_chien_tranh", null, false],
    ["nhom_chien_tranh_lien_mua_giai", null, false],
    ["thu_do_bang_hoi", (page2) => "coc_raid_page:" + tag + ":" + page2, true]
  ];
  const parseCount = /* @__PURE__ */ __name((payload) => {
    const labels = (payload?.data?.components || []).flatMap((row) => row.components || []).map((item) => String(item.label || ""));
    const label = labels.find((value) => /^\d+\s*\/\s*\d+$/.test(value));
    return label ? Math.max(1, Number(label.split("/")[1]) || 1) : 1;
  }, "parseCount");
  const read = /* @__PURE__ */ __name(async (response) => {
    try {
      return await response.json();
    } catch {
      return {};
    }
  }, "read");
  for (const [name, pageId, summaryOnlyOnLaterPages] of sections) {
    try {
      const response = await handleCommand({
        ...internalInteraction,
        data: { name, options: [{ name: "ma", value: tag }] }
      }, env, ctx, true);
      const payload = await read(response);
      embeds.push(...payload?.data?.embeds || []);
      const pageCount2 = pageId ? parseCount(payload) : 1;
      for (let page2 = 1; page2 < pageCount2; page2++) {
        const next = await handleComponentInteraction({
          ...internalInteraction,
          data: { custom_id: pageId(page2) }
        }, env, ctx);
        const nextPayload = await read(next);
        const nextEmbeds = nextPayload?.data?.embeds || [];
        embeds.push(...summaryOnlyOnLaterPages ? nextEmbeds[1] ? [nextEmbeds[1]] : [] : nextEmbeds);
      }
    } catch (error) {
      embeds.push(makeEmbed(interaction, name, localizedError(interaction, error), {
        thumbnail: clanBadge(clan) || COC_APP_ICON2
      }));
    }
  }
  const pages = [];
  let current = [], chars = 0;
  for (const embed of embeds) {
    const size = embedCharacterCount(embed);
    if (current.length && (current.length >= 10 || chars + size > 5500)) {
      pages.push(current);
      current = [];
      chars = 0;
    }
    current.push(embed);
    chars += size;
  }
  if (current.length) pages.push(current);
  const pageCount = pages.length;
  const page = Math.max(0, Math.min(pageCount - 1, Math.floor(Number(requestedPage) || 0)));
  const components = [{ type: 1, components: [
    { type: 2, style: 2, label: tr(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"), custom_id: "coc_clan_report_page:" + tag + ":" + Math.max(0, page - 1), disabled: page <= 0 },
    { type: 2, style: 2, label: page + 1 + "/" + pageCount, custom_id: "coc_clan_report_page:" + tag + ":" + page, disabled: true },
    { type: 2, style: 2, label: tr(interaction, "Sau \u25B6", "Next \u25B6"), custom_id: "coc_clan_report_page:" + tag + ":" + Math.min(pageCount - 1, page + 1), disabled: page >= pageCount - 1 }
  ] }];
  if (returnAll) return { embeds: pages.flat(), tag, name: clan.name, kind: "clan" };
  return responseEmbeds(interaction, pages[page] || [], components);
}
__name(renderClanLookupReport, "renderClanLookupReport");
async function renderPlayerLookupReport(env, interaction, tagInput, requestedPage = 0, returnAll = false, suppressHistory = false) {
  const rawTag = String(tagInput || "").trim();
  const player = await cocApi(env, "/players/" + tagPath(rawTag));
  const tag = String(player.tag || rawTag).toUpperCase();
  if (!suppressHistory) await saveSearchHistory(env, interaction, "player", tag, player.name);
  const firstProfileResponse = await renderPlayerProfile(player, interaction, 0);
  const firstProfilePayload = await firstProfileResponse.json();
  const firstProfileData = firstProfilePayload?.data || {};
  const allEmbeds = [...firstProfileData.embeds || []];
  const pageLabel = (firstProfileData.components || []).flatMap((row) => row.components || []).map((component) => String(component.label || "")).find((label) => {
    const parts = label.split("/");
    return parts.length === 2 && parts.every((part) => part.length > 0 && Number.isInteger(Number(part)));
  });
  const profilePageCount = pageLabel ? Math.max(1, Number(pageLabel.split("/")[1]) || 1) : 1;
  for (let profilePage = 1; profilePage < profilePageCount; profilePage++) {
    const response = await renderPlayerProfile(player, interaction, profilePage);
    const payload = await response.json();
    const detailEmbed = payload?.data?.embeds?.[1];
    if (detailEmbed) allEmbeds.push(detailEmbed);
  }
  const safeSection = /* @__PURE__ */ __name(async (loader) => {
    try {
      const response = await loader();
      const payload = await response.json();
      return payload?.data?.embeds || [];
    } catch (error) {
      const fallback = responseMessage(localizedError(interaction, error), void 0, interaction);
      const payload = await fallback.json();
      return payload?.data?.embeds || [];
    }
  }, "safeSection");
  const [battleEmbeds, leagueEmbeds] = await Promise.all([
    safeSection(() => COC_API_VIEWS.renderPlayerBattleLog(env, interaction, tag)),
    safeSection(() => COC_API_VIEWS.renderPlayerLeagueHistory(env, interaction, tag))
  ]);
  allEmbeds.push(...battleEmbeds, ...leagueEmbeds);
  const pages = [];
  let current = [];
  let currentChars = 0;
  for (const embed of allEmbeds) {
    const size = embedCharacterCount(embed);
    if (current.length && (current.length >= 10 || currentChars + size > 5500)) {
      pages.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(embed);
    currentChars += size;
  }
  if (current.length) pages.push(current);
  if (!pages.length) {
    return responseMessage(tr(interaction, "API kh\xF4ng tr\u1EA3 v\u1EC1 d\u1EEF li\u1EC7u ng\u01B0\u1EDDi ch\u01A1i.", "The API returned no player data."), void 0, interaction);
  }
  const pageCount = pages.length;
  const page = Math.max(0, Math.min(pageCount - 1, Math.floor(Number(requestedPage) || 0)));
  const components = [{ type: 1, components: [
    {
      type: 2,
      style: 2,
      label: tr(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"),
      custom_id: "coc_player_report_page:" + tag + ":" + Math.max(0, page - 1),
      disabled: page <= 0
    },
    {
      type: 2,
      style: 2,
      label: page + 1 + "/" + pageCount,
      custom_id: "coc_player_report_page:" + tag + ":" + page,
      disabled: true
    },
    {
      type: 2,
      style: 2,
      label: tr(interaction, "Sau \u25B6", "Next \u25B6"),
      custom_id: "coc_player_report_page:" + tag + ":" + Math.min(pageCount - 1, page + 1),
      disabled: page >= pageCount - 1
    }
  ] }];
  if (returnAll) return { embeds: pages.flat(), tag, name: player.name, kind: "player" };
  return responseEmbeds(interaction, pages[page], components);
}
__name(renderPlayerLookupReport, "renderPlayerLookupReport");
async function renderClanWarLog(env, interaction, tagInput, selectedIndex = null, requestedPage = 0, pageCursor = null, requestedListPage = null, parentBackCustomId = "") {
  const clan = await resolveClanInput(env, tagInput, interaction);
  const parentBackId = isSafeBackCustomId(parentBackCustomId) ? parentBackCustomId : "coc_unified_report_page:" + String(clan.tag || tagInput).toUpperCase() + ":0";
  const withParent = /* @__PURE__ */ __name((customId) => appendBackCustomId(customId, parentBackId), "withParent");
  const backToClan = [{ type: 1, components: [{
    type: 2,
    style: 2,
    custom_id: parentBackId,
    label: tr(interaction, "Quay l\u1EA1i h\u1ED3 s\u01A1 h\u1ED9i", "Back to clan overview"),
    emoji: { name: "\u21A9\uFE0F" }
  }] }];
  if (clan.isWarLogPublic === false) {
    return responseMessage(
      tr(
        interaction,
        "War Log c\u1EE7a bang h\u1ED9i n\xE0y \u0111ang \u0111\u1EC3 ri\xEAng t\u01B0. H\xE3y y\xEAu c\u1EA7u th\u1EE7 l\u0129nh b\u1EADt Nh\u1EADt k\xFD chi\u1EBFn tranh c\xF4ng khai.",
        "This clan's War Log is private. Ask its leadership to make the War Log public."
      ),
      backToClan,
      interaction
    );
  }
  const params = new URLSearchParams({ limit: "10" });
  let cursor = null;
  if (pageCursor?.direction && pageCursor?.cursor) {
    const direction = String(pageCursor.direction);
    const value = String(pageCursor.cursor);
    if (!["after", "before"].includes(direction) || !value || value.length > 40) {
      throw new Error("Con tr\u1ECF ph\xE2n trang War Log kh\xF4ng h\u1EE3p l\u1EC7.");
    }
    params.set(direction, value);
    cursor = { direction, cursor: value };
  }
  const listPage = Math.max(1, Math.min(
    1e6,
    Math.floor(Number(requestedListPage ?? pageCursor?.page ?? 1) || 1)
  ));
  const result = await cocApi(env, "/clans/" + tagPath(clan.tag) + "/warlog?" + params.toString());
  const report = buildWarLogReport(result, clan.tag, listPage);
  const entries = report.entries;
  const stateSuffix = ":" + (cursor?.direction || "none") + ":" + (cursor ? encodeURIComponent(cursor.cursor) : "") + ":" + listPage;
  if (!entries.length) return responseMessage(
    tr(
      interaction,
      "Kh\xF4ng c\xF3 b\u1EA3n ghi War Log c\xF4ng khai cho bang h\u1ED9i n\xE0y.",
      "No public War Log entries are available for this clan."
    ),
    [{ type: 1, components: [{
      type: 2,
      style: 2,
      custom_id: parentBackId,
      label: tr(interaction, "Quay l\u1EA1i h\u1ED3 s\u01A1 h\u1ED9i", "Back to clan overview"),
      emoji: { name: "\u21A9\uFE0F" }
    }] }],
    interaction
  );
  const warLogDate = /* @__PURE__ */ __name((value) => {
    if (!value) return "\u2014";
    const raw = String(value);
    const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/.exec(raw);
    const date = match ? /* @__PURE__ */ new Date(match[1] + "-" + match[2] + "-" + match[3] + "T" + match[4] + ":" + match[5] + ":" + match[6] + "Z") : new Date(raw);
    if (!Number.isFinite(date.getTime())) return raw;
    return date.toLocaleString(isVietnamese4(interaction) ? "vi-VN" : "en-GB", {
      timeZone: "Asia/Ho_Chi_Minh"
    });
  }, "warLogDate");
  const resultLabel = /* @__PURE__ */ __name((entry) => entry.result ? translateWarResult(entry.result, interaction) : entry.kind === "aggregate" ? tr(interaction, "B\u1EA2N GHI T\u1ED4NG H\u1EE2P", "SUMMARY RECORD") : tr(interaction, "CH\u01AFA X\xC1C \u0110\u1ECANH", "UNKNOWN RESULT"), "resultLabel");
  if (selectedIndex !== null && selectedIndex !== void 0) {
    const requestedIndex = Number(selectedIndex);
    const entry = Number.isInteger(requestedIndex) ? entries.find((item) => item.index === requestedIndex) : null;
    if (!entry) return responseMessage(
      tr(
        interaction,
        "Tr\u1EADn n\xE0y kh\xF4ng c\xF2n trong trang War Log hi\u1EC7n t\u1EA1i. H\xE3y t\u1EA3i l\u1EA1i danh s\xE1ch.",
        "This match is no longer on the current War Log page. Refresh the list."
      ),
      [{ type: 1, components: [{
        type: 2,
        style: 2,
        custom_id: withParent("coc_warlog_back:" + clan.tag + stateSuffix),
        label: tr(interaction, "Quay l\u1EA1i nh\u1EADt k\xFD chi\u1EBFn tranh", "Back to War Log"),
        emoji: { name: "\u21A9\uFE0F" }
      }] }],
      interaction
    );
    const war = entry.war;
    if (!entry.clan || !entry.opponent) {
      const own = entry.clan || {};
      const other = entry.opponent;
      const summary2 = [
        String(own.name || clan.name || "\u2014") + " \u2022 " + String(own.tag || clan.tag || ""),
        (isVietnamese4(interaction) ? "\u0110\u1ED1i th\u1EE7: " : "Opponent: ") + (other ? String(other.name || "\u2014") + " " + String(other.tag || "") : tr(interaction, "Kh\xF4ng c\xF3 \u0111\u1ED1i th\u1EE7 ri\xEAng trong d\u1EEF li\u1EC7u API", "No individual opponent in the API record")),
        tr(interaction, "K\u1EBFt qu\u1EA3: ", "Result: ") + resultLabel(entry),
        tr(interaction, "S\u1ED1 sao: ", "Stars: ") + fmt2(entry.clanStars) + "\u2605 - " + fmt2(entry.opponentStars) + "\u2605",
        tr(interaction, "Ph\xE1 h\u1EE7y: ", "Destruction: ") + fmt2(entry.clanDestruction) + "% - " + fmt2(entry.opponentDestruction) + "%",
        tr(interaction, "Quy m\xF4: ", "Team size: ") + fmt2(entry.teamSize),
        tr(interaction, "L\u01B0\u1EE3t/ng\u01B0\u1EDDi: ", "Attacks/member: ") + fmt2(entry.attacksPerMember),
        tr(interaction, "C\u1EA5p bang h\u1ED9i: ", "Clan level: ") + fmt2(own.clanLevel),
        tr(interaction, "L\u01B0\u1EE3t \u0111\xE1nh c\u1EE7a h\u1ED9i: ", "Clan attacks: ") + fmt2(own.attacks),
        tr(interaction, "Kinh nghi\u1EC7m nh\u1EADn \u0111\u01B0\u1EE3c: ", "Experience earned: ") + fmt2(own.expEarned),
        tr(interaction, "Ch\u1EBF \u0111\u1ED9: ", "Battle modifier: ") + localizeBattleModifier(entry.battleModifier, isVietnamese4(interaction) ? "vi" : "en"),
        tr(interaction, "K\u1EBFt th\xFAc: ", "Ended: ") + warLogDate(entry.endTime),
        tr(
          interaction,
          "API ch\u1EC9 cung c\u1EA5p b\u1EA3n ghi t\u1ED5ng quan/gi\u1EDBi h\u1EA1n cho m\u1EE5c n\xE0y. Kh\xF4ng c\xF3 \u0111\u1EE7 d\u1EEF li\u1EC7u \u0111\u1EC3 d\u1EF1ng m\u1ED9t tr\u1EADn ri\xEAng, danh s\xE1ch hai \u0111\u1ED9i ho\u1EB7c l\u1ECBch s\u1EED \u0111\xF2n.",
          "The API provides only a summary/limited record for this entry. There is not enough data to build an individual match, both rosters or attack history."
        )
      ];
      return responseEmbeds(interaction, [makeEmbed(
        interaction,
        tr(interaction, "T\xD3M T\u1EAET NH\u1EACT K\xDD CHI\u1EBEN TRANH", "WAR LOG SUMMARY"),
        summary2.join("\n"),
        { thumbnail: clanBadge(clan) || COC_APP_ICON2 }
      )], [{
        type: 1,
        components: [{
          type: 2,
          style: 2,
          custom_id: withParent("coc_warlog_back:" + clan.tag + stateSuffix),
          label: tr(interaction, "Quay l\u1EA1i War Log", "Back to War Log"),
          emoji: { name: "\u21A9\uFE0F" }
        }]
      }]);
    }
    return COC_API_VIEWS.renderWarDetails(
      war,
      interaction,
      tr(interaction, "CHI TI\u1EBET TR\u1EACN CHI\u1EBEN", "WAR LOG MATCH DETAILS") + " \u2022 " + (entry.index + 1),
      clan.tag,
      requestedPage,
      {
        kind: "warlog",
        clanTag: clan.tag,
        warIndex: entry.index,
        listCursor: cursor,
        listPage,
        parentBackCustomId: parentBackId
      }
    );
  }
  const warLogEmbeds = entries.map((entry, displayIndex) => {
    const own = entry.clan || {};
    const other = entry.opponent;
    const opponentName = other?.name || (entry.kind === "aggregate" ? tr(interaction, "Kh\xF4ng c\xF3 \u0111\u1ED1i th\u1EE7 ri\xEAng trong API", "No individual opponent in API") : tr(interaction, "\u0110\u1ED1i th\u1EE7 ch\u01B0a c\xF4ng khai", "Opponent not public"));
    const opponentBadge = [
      other?.badgeUrls?.large,
      other?.badgeUrls?.medium,
      other?.badgeUrls?.small
    ].find((value) => typeof value === "string" && /^https:\/\//i.test(value));
    const teamSize = entry.teamSize === null ? "\u2014" : fmt2(entry.teamSize) + "v" + fmt2(entry.teamSize);
    return makeEmbed(
      interaction,
      displayIndex + 1 + ". " + resultLabel(entry) + " \u2022 " + String(own.name || clan.name || "\u2014") + " vs " + String(opponentName),
      tr(interaction, "K\u1EBFt th\xFAc: ", "Ended: ") + warLogDate(entry.endTime) + (own.tag ? "\n" + own.tag : "") + (other?.tag ? " \u2022 " + other.tag : ""),
      {
        ...opponentBadge || clanBadge(clan) ? { thumbnail: opponentBadge || clanBadge(clan) } : {},
        author: {
          name: tr(
            interaction,
            "L\u1ECACH S\u1EEC CHI\u1EBEN TRANH \u2022 TRANG " + listPage,
            "WAR HISTORY \u2022 PAGE " + listPage
          )
        },
        color: entry.result ? warResultColor(entry.result) : 3447003,
        fields: [
          {
            name: tr(interaction, "T\u1EF6 S\u1ED0", "SCORE"),
            value: fmt2(entry.clanStars) + "\u2605 - " + fmt2(entry.opponentStars) + "\u2605",
            inline: true
          },
          {
            name: tr(interaction, "PH\xC1 H\u1EE6Y", "DESTRUCTION"),
            value: fmt2(entry.clanDestruction) + "% - " + fmt2(entry.opponentDestruction) + "%",
            inline: true
          },
          {
            name: tr(interaction, "QUY M\xD4", "TEAM SIZE"),
            value: teamSize,
            inline: true
          },
          {
            name: tr(interaction, "L\u01AF\u1EE2T \u0110\xC1NH / NG\u01AF\u1EDCI", "ATTACKS / MEMBER"),
            value: fmt2(entry.attacksPerMember),
            inline: true
          }
        ]
      }
    );
  });
  const pickId = withParent("coc_warlog_pick:" + clan.tag + stateSuffix);
  const components = [];
  if (pickId.length <= 100) components.push({ type: 1, components: [{
    type: 3,
    custom_id: pickId,
    placeholder: tr(interaction, "Ch\u1ECDn b\u1EA3n ghi \u0111\u1EC3 xem s\u1ED1 li\u1EC7u c\xF4ng khai", "Select an entry to inspect public data"),
    min_values: 1,
    max_values: 1,
    options: entries.slice(0, 25).map((entry, displayIndex) => ({
      label: String(displayIndex + 1 + ". " + (entry.opponent?.name || entry.clan?.name || tr(interaction, "B\u1EA3n ghi War Log", "War Log record"))).slice(0, 100),
      value: String(entry.index),
      description: String(resultLabel(entry) + " \u2022 " + fmt2(entry.clanStars) + "\u2605-" + fmt2(entry.opponentStars) + "\u2605").slice(0, 100)
    }))
  }] });
  const cursorButton = /* @__PURE__ */ __name((direction, value, targetPage, label) => {
    if (!value || String(value).length > 40) return {
      type: 2,
      style: 2,
      label,
      custom_id: "coc_warlog_cursor_disabled",
      disabled: true
    };
    const encodedCursor = encodeURIComponent(String(value));
    if (encodedCursor.length > 40) return {
      type: 2,
      style: 2,
      label,
      custom_id: "coc_warlog_cursor_disabled",
      disabled: true
    };
    const customId = withParent("coc_warlog_cursor:" + clan.tag + ":" + direction + ":" + encodedCursor + ":" + targetPage);
    if (customId.length > 100) return {
      type: 2,
      style: 2,
      label,
      custom_id: "coc_warlog_cursor_disabled",
      disabled: true
    };
    return { type: 2, style: 2, label, custom_id: customId };
  }, "cursorButton");
  components.push({ type: 1, components: [
    cursorButton(
      "before",
      report.cursors.before,
      Math.max(1, listPage - 1),
      tr(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous")
    ),
    { type: 2, style: 2, label: String(listPage), custom_id: "coc_warlog_cursor_disabled", disabled: true },
    cursorButton(
      "after",
      report.cursors.after,
      listPage + 1,
      tr(interaction, "Sau \u25B6", "Next \u25B6")
    )
  ] });
  components.push({ type: 1, components: [{
    type: 2,
    style: 2,
    custom_id: parentBackId,
    label: tr(interaction, "Quay l\u1EA1i h\u1ED3 s\u01A1 h\u1ED9i", "Back to clan overview"),
    emoji: { name: "\u21A9\uFE0F" }
  }] });
  return responseEmbeds(interaction, warLogEmbeds, components);
}
__name(renderClanWarLog, "renderClanWarLog");
async function renderTrackingNotificationPreferences(interaction, env, kind, rawTag, listPage = 0, notice = "") {
  const guildId = String(interaction?.guild_id || "");
  const userId = interactionUserId(interaction);
  const isClan = kind === "clan";
  const type = isClan ? "clan" : kind === "player" ? "player" : "";
  const tag = isClan ? String(rawTag || "").toUpperCase() : normalizePlayerTag(rawTag);
  if (!/^\d{16,22}$/.test(guildId) || !/^\d{16,22}$/.test(userId) || !type ||
      (isClan ? !/^#[0289PYLQGRJCUV]{3,15}$/.test(tag) : !tag)) {
    return responseMessage(tr(interaction, "Không thể mở cài đặt thông báo này.", "Could not open these notification settings."), void 0, interaction);
  }
  const gateway = env.BOT_GATEWAY.getByName("primary");
  const records = isClan ? await gateway.getTrackedClans(guildId, userId) : await gateway.getTrackedPlayers(guildId, userId);
  const subscription = records.find((record) => record.tag === tag);
  if (!subscription) return responseMessage(tr(interaction, "Bạn không có đăng ký theo dõi mục này.", "You do not own a subscription for this item."), void 0, interaction);
  const preferences = normalizeTrackingPreferences(subscription.subscriber?.preferences);
  const catalogue = TRACKING_PREFERENCE_DESCRIPTIONS[type] || {};
  const vi = isVietnamese4(interaction);
  const categories = Object.entries(catalogue);
  const enabledCount = categories.filter(([key]) => preferences[key] !== false).length;
  const fields = categories.map(([key, description]) => {
    const meta = TRACKING_CHANGE_CATEGORIES[key] || {};
    const enabled = preferences[key] !== false;
    return {
      name: (enabled ? "🟢 " : "⚪ ") + (meta.emoji || "•") + " " + (vi ? (meta.vi || key) : (meta.en || key)) + " — " + (enabled ? (vi ? "ĐANG BẬT" : "ON") : (vi ? "ĐANG TẮT" : "OFF")),
      value: vi ? description.vi : description.en,
      inline: false
    };
  });
  const components = [];
  const buttons = categories.map(([key]) => {
    const meta = TRACKING_CHANGE_CATEGORIES[key] || {};
    const enabled = preferences[key] !== false;
    const shortName = String(vi ? meta.vi || key : meta.en || key).slice(0, 55);
    return {
      type: 2,
      style: enabled ? 3 : 2,
      custom_id: "coc_npref_toggle:" + type + ":" + tag + ":" + key,
      label: (enabled ? (vi ? "Tắt " : "Disable ") : (vi ? "Bật " : "Enable ")) + shortName,
      emoji: { name: enabled ? "🔔" : "🔕" }
    };
  });
  for (let index = 0; index < buttons.length; index += 5) components.push({ type: 1, components: buttons.slice(index, index + 5) });
  components.push({ type: 1, components: [
    { type: 2, style: 3, custom_id: "coc_npref_all:" + type + ":" + tag + ":1", label: tr(interaction, "Bật tất cả", "Enable all") },
    { type: 2, style: 4, custom_id: "coc_npref_all:" + type + ":" + tag + ":0", label: tr(interaction, "Tắt tất cả", "Disable all") },
    { type: 2, style: 2, custom_id: "coc_npref_back:" + type + ":" + Math.max(0, Number(listPage) || 0), label: tr(interaction, "Quay lại danh sách", "Back to list") }
  ] });
  return responseEmbeds(interaction, [makeEmbed(
    interaction,
    (vi ? "CÀI ĐẶT THÔNG BÁO RIÊNG • " : "PERSONAL ALERT SETTINGS • ") + clipText2(subscription.name || tag, 80),
    (notice ? notice + "\n\n" : "") +
      (isClan ? "Clan Tag: " : "Player Tag: ") + tag + "\n" +
      (vi ? "Đang bật " : "Enabled ") + enabledCount + "/" + categories.length + " " + (vi ? "nhóm cho DM của bạn." : "categories for your DM.") + "\n" +
      tr(interaction, "Kênh chung của chủ sở hữu vẫn nhận đầy đủ mọi thay đổi, không phụ thuộc các lựa chọn bên dưới. Các lựa chọn này chỉ lọc DM của bạn. Bot chỉ so sánh dữ liệu API CoC thực sự trả về. Trường bị ẩn, thiếu hoặc null sẽ không tạo thông báo tăng/giảm giả.", "The owner's shared channel still receives every change, regardless of these settings. These controls filter only your own DMs. The bot compares only data actually returned by the CoC API. Hidden, missing or null fields do not generate fabricated change alerts."),
    { thumbnail: COC_APP_ICON2, color: 3447003, fields }
  )], components);
}
__name(renderTrackingNotificationPreferences, "renderTrackingNotificationPreferences");
async function renderMyTrackingNotificationSettings(interaction, env, requestedPage = 0, notice = "") {
  const guildId = String(interaction?.guild_id || "");
  const userId = interactionUserId(interaction);
  if (!/^\\d{16,22}$/.test(guildId) || !/^\\d{16,22}$/.test(userId)) {
    return responseMessage(tr(interaction, "Cài đặt thông báo cá nhân chỉ dùng trong máy chủ Discord.", "Personal notification settings are available inside a Discord server."), void 0, interaction);
  }
  const gateway = env.BOT_GATEWAY.getByName("primary");
  const [players, clans] = await Promise.all([
    gateway.getTrackedPlayers(guildId, userId),
    gateway.getTrackedClans(guildId, userId)
  ]);
  const pageCount = Math.max(1, Math.ceil(players.length / 25), Math.ceil(clans.length / 25));
  const page = Math.max(0, Math.min(pageCount - 1, Math.floor(Number(requestedPage) || 0)));
  const playerOptions = players.slice(page * 25, (page + 1) * 25).map((record) => ({
    label: clipText2(record.name || record.tag, 95),
    value: record.tag,
    description: clipText2(record.tag + " • " + tr(interaction, "Mở bộ lọc DM riêng", "Open personal DM filters"), 100)
  }));
  const clanOptions = clans.slice(page * 25, (page + 1) * 25).map((record) => ({
    label: clipText2(record.name || record.tag, 95),
    value: record.tag,
    description: clipText2(record.tag + " • " + tr(interaction, "Mở bộ lọc DM riêng", "Open personal DM filters"), 100)
  }));
  const vi = isVietnamese4(interaction);
  const fields = [
    { name: tr(interaction, "NGƯỜI CHƠI ĐANG THEO DÕI", "TRACKED PLAYERS"), value: String(players.length) + (vi ? " người chơi" : " players"), inline: true },
    { name: tr(interaction, "HỘI ĐANG THEO DÕI", "TRACKED CLANS"), value: String(clans.length) + (vi ? " Hội" : " clans"), inline: true }
  ];
  const components = [];
  if (playerOptions.length) components.push({ type: 1, components: [{
    type: 3,
    custom_id: "coc_npref_home_player:" + page,
    placeholder: tr(interaction, "🔔 Chọn người chơi để bật/tắt từng loại DM", "🔔 Choose a player to enable/disable DM categories"),
    min_values: 1,
    max_values: 1,
    options: playerOptions
  }] });
  if (clanOptions.length) components.push({ type: 1, components: [{
    type: 3,
    custom_id: "coc_npref_home_clan:" + page,
    placeholder: tr(interaction, "🔔 Chọn Hội để bật/tắt từng loại DM", "🔔 Choose a clan to enable/disable DM categories"),
    min_values: 1,
    max_values: 1,
    options: clanOptions
  }] });
  if (pageCount > 1) components.push({ type: 1, components: [
    { type: 2, style: 2, custom_id: "coc_npref_home_page:" + Math.max(0, page - 1), label: tr(interaction, "◀ Trước", "◀ Previous"), disabled: page <= 0 },
    { type: 2, style: 2, custom_id: "coc_npref_home_page:" + Math.min(pageCount - 1, page + 1), label: tr(interaction, "Sau ▶", "Next ▶"), disabled: page >= pageCount - 1 }
  ] });
  components.push({ type: 1, components: [{
    type: 2,
    style: 2,
    custom_id: "coc_home",
    label: tr(interaction, "Quay lại bảng chính", "Back to main menu"),
    emoji: { name: "🏠" }
  }] });
  const description = players.length || clans.length
    ? tr(interaction,
        "Chọn một người chơi hoặc một Hội ở danh sách bên dưới. Bot sẽ mở danh mục thông báo riêng của mục đó để bạn bật/tắt từng loại. Cài đặt chỉ ảnh hưởng DM của bạn; kênh chung chủ sở hữu vẫn nhận tất cả thay đổi.",
        "Select a player or clan below. The bot opens its personal notification categories so you can enable/disable each type. These settings affect only your DMs; the owner's shared channel still receives all changes.")
    : tr(interaction,
        "Bạn chưa đăng ký theo dõi người chơi hoặc Hội nào trong máy chủ này. Hãy thêm mục theo dõi trước, sau đó quay lại đây để chọn loại thông báo DM.",
        "You are not subscribed to any players or clans in this server. Add a tracked item first, then return here to choose your DM notification categories.");
  return responseEmbeds(interaction, [makeEmbed(
    interaction,
    tr(interaction, "CÀI ĐẶT THÔNG BÁO DM CỦA TÔI", "MY DM NOTIFICATION SETTINGS"),
    (notice ? notice + "\\n\\n" : "") + description + "\\n" + (vi ? "Trang " : "Page ") + (page + 1) + "/" + pageCount,
    { thumbnail: COC_APP_ICON2, color: 3447003, fields }
  )], components);
}
__name(renderMyTrackingNotificationSettings, "renderMyTrackingNotificationSettings");
async function renderTrackedPlayers(interaction, env, requestedPage = 0, notice = "") {
  const guildId = String(interaction?.guild_id || "");
  if (!/^\d{16,22}$/.test(guildId)) return responseMessage(tr(interaction, "Danh s\xE1ch theo d\xF5i ch\u1EC9 c\xF3 trong m\xE1y ch\u1EE7 Discord.", "Tracked players are only available in a Discord server."), void 0, interaction);
  const stored = await env.BOT_GATEWAY.getByName("primary").getTrackedPlayers(guildId, interactionUserId(interaction));
  const report = buildTrackedPlayersReport(stored, requestedPage, 10);
  const { pageRecords, page, pageCount } = report;
  const vi = isVietnamese4(interaction);
  const playerChannelLabels = await resolveDiscordChannelLabels(env, pageRecords.map((record) => record.channelId), vi ? "Tên kênh không khả dụng" : "Channel name unavailable");
  const dateText = /* @__PURE__ */ __name((value) => value > 0 ? new Date(value).toLocaleString(vi ? "vi-VN" : "en-GB", { timeZone: "Asia/Ho_Chi_Minh" }) : "\u2014", "dateText");
  const fields = pageRecords.map((record, index) => {
    const s = record.snapshot;
    const facts = [
      s.townHallLevel === null ? "" : "TH" + fmt2(s.townHallLevel),
      s.expLevel === null ? "" : "XP " + fmt2(s.expLevel),
      s.trophies === null ? "" : "\u{1F3C6} " + fmt2(s.trophies),
      s.warStars === null ? "" : (vi ? "Sao War " : "War stars ") + fmt2(s.warStars),
      s.league || ""
    ].filter(Boolean).join(" \u2022 ");
    const clan = s.clanName ? s.clanName + (s.clanTag ? " (" + s.clanTag + ")" : "") : vi ? "Kh\xF4ng \u1EDF bang h\u1ED9i" : "No clan";
    return {
      name: page * report.pageSize + index + 1 + ". " + clipText2(record.name, 80) + " \u2022 " + record.tag,
      value: (facts || tr(interaction, "Ch\u01B0a c\xF3 ch\u1EC9 s\u1ED1", "No summary stats")) + "\n" + (vi ? "Bang h\u1ED9i: " : "Clan: ") + clipText2(clan, 100) + "\n" + (vi ? "Đăng ký tại: " : "Subscribed in: ") + (record.channelId ? playerChannelLabels.get(record.channelId) || tr(interaction, "Tên kênh không khả dụng", "Channel name unavailable") : "\u2014") + "\n" + (vi ? "Theo d\xF5i t\u1EEB: " : "Following since: ") + dateText(record.addedAt) + " \u2022 " + (vi ? "\u0110\u1ED3ng b\u1ED9: " : "Last sync: ") + dateText(record.lastPollAt),
      inline: false
    };
  });
  const components = [];
  if (pageRecords.length) {
    const options = pageRecords.map((record) => ({
      label: clipText2(record.name, 90),
      value: record.tag,
      description: clipText2(record.tag + " \u2022 " + (vi ? "\u0110ang theo d\xF5i" : "Following"), 100)
    }));
    for (const [prefix, placeholder] of [
      ["coc_tracked_players_history:", tr(interaction, "Ch\u1ECDn ng\u01B0\u1EDDi ch\u01A1i \u0111\u1EC3 xem l\u1ECBch s\u1EED thay \u0111\u1ED5i", "Select a player to view change history")],
      ["coc_npref_player_select:", tr(interaction, "Chọn người chơi để cài đặt thông báo DM", "Select a player to configure DM alerts")],
      ["coc_tracked_players_remove:", tr(interaction, "Ch\u1ECDn ng\u01B0\u1EDDi ch\u01A1i \u0111\u1EC3 d\u1EEBng theo d\xF5i", "Select a player to unfollow")]
    ]) components.push({ type: 1, components: [{ type: 3, custom_id: prefix + page, placeholder, min_values: 1, max_values: 1, options }] });
  }
  components.push({ type: 1, components: [
    { type: 2, style: 2, label: tr(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"), custom_id: "coc_tracked_players_page:" + Math.max(0, page - 1), disabled: page <= 0 },
    { type: 2, style: 2, label: page + 1 + "/" + pageCount, custom_id: "coc_tracked_players_page:" + page, disabled: true },
    { type: 2, style: 2, label: tr(interaction, "Sau \u25B6", "Next \u25B6"), custom_id: "coc_tracked_players_page:" + Math.min(pageCount - 1, page + 1), disabled: page >= pageCount - 1 },
    { type: 2, style: 1, label: tr(interaction, "L\xE0m m\u1EDBi", "Refresh"), custom_id: "coc_tracked_players_refresh:" + page, emoji: { name: "\u{1F504}" } }
  ] });
  components.push({ type: 1, components: [{ type: 2, style: 2, custom_id: "coc_group:lookup", label: tr(interaction, "Quay l\u1EA1i Tra c\u1EE9u", "Back to Lookup"), emoji: { name: "\u21A9\uFE0F" } }] });
  return responseEmbeds(interaction, [makeEmbed(
    interaction,
    vi ? "NG\u01AF\u1EDCI CH\u01A0I \u0110ANG \u0110\u01AF\u1EE2C THEO D\xD5I" : "TRACKED PLAYERS",
    (notice ? notice + "\n\n" : "") + (vi ? "S\u1ED1 h\u1ED3 s\u01A1: " : "Tracked players: ") + report.total + "\n" + (vi ? "Số kênh đăng ký: " : "Registration channels: ") + report.channelCount + "\n" + (vi ? "Trang " : "Page ") + (page + 1) + "/" + pageCount + "\n" + (vi ? "Ki\u1EC3m tra theo chu k\u1EF3 kho\u1EA3ng 15 gi\xE2y, t\u1ED1i \u0111a 12 L\xE0ng m\u1ED7i chu k\u1EF3; th\u1EDDi gian qu\xE9t \u0111\u1EE7 danh s\xE1ch ph\u1EE5 thu\u1ED9c s\x1ED1 L\xE0ng theo d\xF5i v\xE0 gi\u1EDBi h\u1EA1n API. L\u1ECBch s\u1EED l\u01B0u t\u1ED1i \u0111a 50 s\u1EF1 ki\u1EC7n/Player Tag trong 90 ng\xE0y." : "The scheduler checks about every 15 seconds, up to 12 unique players per cycle; a full pass depends on tracked volume and API limits. History stores up to 50 events per Player Tag for 90 days."),
    { thumbnail: COC_APP_ICON2, fields }
  )], components);
}
__name(renderTrackedPlayers, "renderTrackedPlayers");
async function renderTrackedPlayerHistory(interaction, env, rawTag, requestedPage = 0) {
  const guildId = String(interaction?.guild_id || "");
  const tag = normalizePlayerTag(rawTag);
  if (!/^\d{16,22}$/.test(guildId) || !tag) return responseMessage(tr(interaction, "M\xE1y ch\u1EE7 ho\u1EB7c Player Tag kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid server or Player Tag."), void 0, interaction);
  const userId = interactionUserId(interaction);
  if (!/^\d{16,22}$/.test(userId)) return responseMessage(tr(interaction, "Không xác định được tài khoản Discord để xem lịch sử.", "Could not identify the Discord account for this history."), void 0, interaction);
  const records = await env.BOT_GATEWAY.getByName("primary").getTrackedPlayers(guildId, userId);
  const subscription = records.find((record) => record.tag === tag);
  if (!subscription) return responseMessage(tr(interaction, "Bạn chưa đăng ký theo dõi Làng này.", "You are not subscribed to this village."), void 0, interaction);
  const history = await env.BOT_GATEWAY.getByName("primary").getTrackedPlayerHistory(guildId, tag);
  const name = subscription.name || tag;
  const vi = isVietnamese4(interaction);
  const pageSize = 5;
  const ordered = history.slice().reverse();
  const pageCount = Math.max(1, Math.ceil(ordered.length / pageSize));
  const page = Math.max(0, Math.min(pageCount - 1, Math.floor(Number(requestedPage) || 0)));
  const entries = ordered.slice(page * pageSize, (page + 1) * pageSize);
  const fields = entries.map((entry, index) => ({
    name: page * pageSize + index + 1 + ". " + new Date(Number(entry.detectedAt) || Date.now()).toLocaleString(vi ? "vi-VN" : "en-GB", { timeZone: "Asia/Ho_Chi_Minh" }),
    value: clipText2(Array.isArray(entry.changes) ? buildTrackedPlayerNotificationContent({ playerName: name, playerTag: tag, changes: entry.changes, locale: vi ? "vi" : "en" }) : String(entry.content || "").replace(/^🔔\s*/, ""), 900),
    inline: false
  }));
  const components = [
    { type: 1, components: [
      { type: 2, style: 2, custom_id: "coc_tracked_players_history_page:" + tag + ":" + Math.max(0, page - 1), label: tr(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"), disabled: page <= 0 },
      { type: 2, style: 2, custom_id: "coc_tracked_players_history_page:" + tag + ":" + page, label: page + 1 + "/" + pageCount, disabled: true },
      { type: 2, style: 2, custom_id: "coc_tracked_players_history_page:" + tag + ":" + Math.min(pageCount - 1, page + 1), label: tr(interaction, "Sau \u25B6", "Next \u25B6"), disabled: page >= pageCount - 1 }
    ] },
    { type: 1, components: [
      { type: 2, style: 2, custom_id: "coc_group:lookup", label: tr(interaction, "Quay l\u1EA1i Tra c\u1EE9u", "Back to Lookup"), emoji: { name: "\u21A9\uFE0F" } },
      { type: 2, style: 2, custom_id: "coc_tracked_players_refresh:0", label: tr(interaction, "Danh s\xE1ch theo d\xF5i", "Tracked list") }
    ] }
  ];
  return responseEmbeds(interaction, [makeEmbed(
    interaction,
    (vi ? "L\u1ECACH S\u1EEC THAY \u0110\u1ED4I \u2022 " : "CHANGE HISTORY \u2022 ") + clipText2(name, 80),
    "Player Tag: " + tag + "\n" + (vi ? "T\u1ED5ng s\u1EF1 ki\u1EC7n: " : "Saved events: ") + history.length + "/" + MAX_TRACKED_PLAYER_HISTORY_ITEMS + "\n" + (vi ? "Trang " : "Page ") + (page + 1) + "/" + pageCount + (entries.length ? "" : "\n" + tr(interaction, "Ch\u01B0a ph\xE1t hi\u1EC7n thay \u0111\u1ED5i k\u1EC3 t\u1EEB khi b\u1EADt theo d\xF5i.", "No changes have been detected since tracking started.")),
    { thumbnail: COC_APP_ICON2, fields }
  )], components);
}
__name(renderTrackedPlayerHistory, "renderTrackedPlayerHistory");
async function renderTrackedClans(interaction, env, requestedPage = 0, notice = "") {
  const guildId = String(interaction?.guild_id || "");
  if (!/^\d{16,22}$/.test(guildId)) return responseMessage(tr(
    interaction,
    "Danh s\xE1ch theo d\xF5i ch\u1EC9 c\xF3 trong m\xE1y ch\u1EE7 Discord.",
    "Tracked clans are only available inside a Discord server."
  ), void 0, interaction);
  const storedRecords = await env.BOT_GATEWAY.getByName("primary").getTrackedClans(guildId, interactionUserId(interaction));
  const report = buildTrackedClansReport(storedRecords, requestedPage, 20);
  const { records, pageRecords, page, pageCount } = report;
  const vi = isVietnamese4(interaction);
  const clanChannelLabels = await resolveDiscordChannelLabels(env, pageRecords.map((record) => record.channelId), vi ? "Tên kênh không khả dụng" : "Channel name unavailable");
  const dateText = /* @__PURE__ */ __name((value) => value > 0 ? new Date(value).toLocaleString(vi ? "vi-VN" : "en-GB", { timeZone: "Asia/Ho_Chi_Minh" }) : "\u2014", "dateText");
  const fields = pageRecords.map((record, index) => {
    const snapshot = record.snapshot;
    const snapshotLine = [
      snapshot.clanLevel === null ? "" : "Lv " + fmt2(snapshot.clanLevel),
      snapshot.members === null ? "" : fmt2(snapshot.members) + (vi ? " th\xE0nh vi\xEAn" : " members"),
      snapshot.clanPoints === null ? "" : (vi ? "\u0110i\u1EC3m " : "Points ") + Number(snapshot.clanPoints).toLocaleString(vi ? "vi-VN" : "en-US"),
      snapshot.warWins === null ? "" : (vi ? "Th\u1EAFng War " : "War wins ") + fmt2(snapshot.warWins),
      snapshot.warState ? (vi ? "Tr\u1EA1ng th\xE1i War: " : "War state: ") + localizeWarState(snapshot.warState, vi ? "vi" : "en") : ""
    ].filter(Boolean).join(" \u2022 ");
    const channel = /^\d{16,22}$/.test(record.channelId) ? clanChannelLabels.get(record.channelId) || tr(interaction, "Tên kênh không khả dụng", "Channel name unavailable") : tr(interaction, "Ch\u01B0a x\xE1c \u0111\u1ECBnh", "Unavailable");
    return {
      name: page * report.pageSize + index + 1 + ". " + clipText2(record.name || record.tag, 90),
      value: record.tag + " \u2022 " + (vi ? "Đăng ký tại: " : "Subscribed in: ") + channel + (snapshotLine ? "\n" + snapshotLine : "") + "\n" + (vi ? "Theo d\xF5i t\u1EEB: " : "Following since: ") + dateText(record.addedAt) + " \u2022 " + (vi ? "C\u1EADp nh\u1EADt: " : "Last sync: ") + dateText(record.lastPollAt),
      inline: false
    };
  });
  const components = [];
  if (pageRecords.length) {
    const options = pageRecords.map((record) => ({
      label: clipText2(record.name || record.tag, 95),
      value: record.tag,
      description: clipText2(record.tag + " \u2022 " + (vi ? "\u0110ang theo d\xF5i" : "Following"), 100)
    }));
    components.push({ type: 1, components: [{
      type: 3,
      custom_id: "coc_tracked_history:" + page,
      placeholder: tr(interaction, "Ch\u1ECDn h\u1ED9i \u0111\u1EC3 xem l\u1ECBch s\u1EED thay \u0111\u1ED5i", "Select a clan to view change history"),
      min_values: 1,
      max_values: 1,
      options
    }] });
    components.push({ type: 1, components: [{
      type: 3,
      custom_id: "coc_npref_clan_select:" + page,
      placeholder: tr(interaction, "Chọn Hội để cài đặt thông báo DM", "Select a clan to configure DM alerts"),
      min_values: 1,
      max_values: 1,
      options
    }] });
    components.push({ type: 1, components: [{
      type: 3,
      custom_id: "coc_tracked_remove:" + page,
      placeholder: tr(interaction, "Ch\u1ECDn h\u1ED9i \u0111\u1EC3 d\u1EEBng theo d\xF5i", "Select a clan to unfollow"),
      min_values: 1,
      max_values: 1,
      options
    }] });
  }
  components.push({ type: 1, components: [
    {
      type: 2,
      style: 2,
      label: tr(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"),
      custom_id: "coc_tracked_page:" + Math.max(0, page - 1),
      disabled: page <= 0
    },
    {
      type: 2,
      style: 2,
      label: page + 1 + "/" + pageCount,
      custom_id: "coc_tracked_page:" + page,
      disabled: true
    },
    {
      type: 2,
      style: 2,
      label: tr(interaction, "Sau \u25B6", "Next \u25B6"),
      custom_id: "coc_tracked_page:" + Math.min(pageCount - 1, page + 1),
      disabled: page >= pageCount - 1
    }
  ] });
  components.push({ type: 1, components: [
    {
      type: 2,
      style: 1,
      custom_id: "coc_tracked_refresh:" + page,
      label: tr(interaction, "L\xE0m m\u1EDBi", "Refresh"),
      emoji: { name: "\u{1F504}" }
    },
    {
      type: 2,
      style: 2,
      custom_id: "coc_group:clans",
      label: tr(interaction, "Quay l\u1EA1i m\u1EE5c H\u1ED9i", "Back to clans"),
      emoji: { name: "\u21A9\uFE0F" }
    }
  ] });
  const description = [
    (vi ? "Danh s\xE1ch theo d\xF5i trong m\xE1y ch\u1EE7 n\xE0y: " : "Subscriptions in this server: ") + report.total,
    (vi ? "Số kênh đăng ký: " : "Registration channels: ") + report.channelCount,
    (vi ? "Trang " : "Page ") + (page + 1) + "/" + pageCount,
    records.length ? tr(
      interaction,
      "Ch\u1ECDn h\u1ED9i \u0111\u1EC3 xem l\u1ECBch s\u1EED th\xF4ng b\xE1o ho\u1EB7c ch\u1ECDn \u1EDF m\u1EE5c th\u1EE9 hai \u0111\u1EC3 d\u1EEBng theo d\xF5i. Bot s\u1EBD h\u1ECFi x\xE1c nh\u1EADn tr\u01B0\u1EDBc khi g\u1EE1.",
      "Select a clan to view its alert history, or use the second selector to request unfollow. The bot asks for confirmation before removing it."
    ) : tr(
      interaction,
      "Ch\u01B0a c\xF3 h\u1ED9i n\xE0o \u0111\u01B0\u1EE3c theo d\xF5i. Ch\u1ECDn Theo d\xF5i bang h\u1ED9i \u0111\u1EC3 th\xEAm.",
      "No clans are being followed. Choose Follow a clan to add one."
    )
  ];
  return responseEmbeds(interaction, [makeEmbed(
    interaction,
    vi ? "DANH S\xC1CH H\u1ED8I \u0110ANG THEO D\xD5I" : "TRACKED CLANS",
    (notice ? notice + "\n\n" : "") + description.join("\n"),
    { thumbnail: COC_APP_ICON2, fields }
  )], components);
}
__name(renderTrackedClans, "renderTrackedClans");
async function renderTrackedClanHistory(interaction, env, rawTag, requestedPage = 0, listPage = 0) {
  const guildId = String(interaction?.guild_id || "");
  const tag = String(rawTag || "").toUpperCase();
  if (!/^\d{16,22}$/.test(guildId) || !/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) {
    return responseMessage(tr(interaction, "Kh\xF4ng th\u1EC3 m\u1EDF l\u1ECBch s\u1EED theo d\xF5i n\xE0y.", "Could not open this tracking history."), void 0, interaction);
  }
  const userId = interactionUserId(interaction);
  if (!/^\d{16,22}$/.test(userId)) return responseMessage(tr(interaction, "Không xác định được tài khoản Discord để xem lịch sử.", "Could not identify the Discord account for this history."), void 0, interaction);
  const subscriptions = await env.BOT_GATEWAY.getByName("primary").getTrackedClans(guildId, userId);
  const subscription = subscriptions.find((record) => record.tag === tag);
  if (!subscription) return responseMessage(tr(interaction, "Bạn chưa đăng ký theo dõi Hội này.", "You are not subscribed to this clan."), void 0, interaction);
  const history = await env.BOT_GATEWAY.getByName("primary").getTrackedClanHistory(guildId, tag);
  const ordered = history.slice().reverse();
  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(ordered.length / pageSize));
  const page = Math.min(pageCount - 1, Math.max(0, Math.floor(Number(requestedPage) || 0)));
  const vi = isVietnamese4(interaction);
  const rows = ordered.slice(page * pageSize, (page + 1) * pageSize);
  const fields = rows.map((item, index) => ({
    name: page * pageSize + index + 1 + ". " + new Date(Number(item.detectedAt) || 0).toLocaleString(
      vi ? "vi-VN" : "en-GB",
      { timeZone: "Asia/Ho_Chi_Minh" }
    ),
    value: clipText2(Array.isArray(item.changes) ? buildTrackedClanNotificationContent({ clanName: subscription.name || tag, clanTag: tag, changes: item.changes.map((change) => ({ ...change, labelVi: String(change?.labelVi || "").replace(/bang h\u1ED9i/gi, "H\u1ED9i") })), locale: vi ? "vi" : "en" }) : String(item.content || tr(interaction, "C\xF3 thay \u0111\u1ED5i \u0111\u01B0\u1EE3c ghi nh\u1EADn.", "A change was recorded.")).replace(/bang h\u1ED9i/gi, "H\u1ED9i"), 950),
    inline: false
  }));
  const embeds = [makeEmbed(
    interaction,
    vi ? "L\u1ECACH S\u1EEC THAY \u0110\u1ED4I HỘI" : "CLAN CHANGE HISTORY",
    tag + " \u2022 " + (vi ? "S\u1EF1 ki\u1EC7n \u0111\xE3 l\u01B0u: " : "Stored events: ") + history.length + "\n" + (vi ? "Trang " : "Page ") + (page + 1) + "/" + pageCount + "\n" + ((vi ? "L\u01B0u t\u1ED1i \u0111a " : "Keeps up to ") + MAX_TRACKED_CLAN_HISTORY_ITEMS + (vi ? " s\u1EF1 ki\u1EC7n trong " : " events for ") + Math.round(TRACKED_CLAN_HISTORY_RETENTION_MS / (24 * 60 * 60 * 1e3)) + (vi ? " ng\xE0y." : " days.")),
    { thumbnail: COC_APP_ICON2, fields }
  )];
  return responseEmbeds(interaction, embeds, [{ type: 1, components: [
    {
      type: 2,
      style: 2,
      custom_id: "coc_tracked_clan_history_page:" + tag + ":" + Math.max(0, page - 1),
      label: tr(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"),
      disabled: page <= 0
    },
    {
      type: 2,
      style: 2,
      custom_id: "coc_tracked_clan_history_page:" + tag + ":" + Math.min(pageCount - 1, page + 1),
      label: tr(interaction, "Sau \u25B6", "Next \u25B6"),
      disabled: page >= pageCount - 1
    },
    {
      type: 2,
      style: 1,
      custom_id: "coc_tracked_page:" + listPage,
      label: tr(interaction, "Danh s\xE1ch theo d\xF5i", "Tracked clans")
    }
  ] }]);
}
__name(renderTrackedClanHistory, "renderTrackedClanHistory");
async function renderUnifiedClanNameSearch(env, interaction, query, ctx) {
  const value = String(query || "").trim();
  if (value.length < 3 || value.length > 100 || /[\u0000-\u001F\u007F]/.test(value)) {
    return responseMessage(tr(interaction, "T\xEAn bang h\u1ED9i c\u1EA7n c\xF3 t\u1EEB 3 \u0111\u1EBFn 100 k\xFD t\u1EF1 h\u1EE3p l\u1EC7.", "Clan names must be 3 to 100 valid characters long."), void 0, interaction);
  }
  const result = await cocApi(env, "/clans?name=" + encodeURIComponent(value) + "&limit=25", {
    timeoutMs: COC_LOOKUP_TIMEOUT_MS,
    maxAttempts: 1
  });
  const clans = normalizeClanSearchResults(result?.items, value, 25);
  const hasMore = Boolean(result?.paging?.cursors?.after);
  const encodedQuery = encodeURIComponent(value);
  const canReturnToQuery = encodedQuery.length <= 40;
  const searchContext = canReturnToQuery ? { clanSearchReturnQuery: value } : { clanSearchReturnMenu: true };
  const backToLookup = [{ type: 1, components: [{
    type: 2,
    style: 2,
    custom_id: "coc_group:lookup",
    label: tr(interaction, "Quay l\u1EA1i m\u1EE5c tra c\u1EE9u", "Back to lookup"),
    emoji: { name: "\u21A9\uFE0F" }
  }] }];
  if (!clans.length) {
    return responseMessage(
      tr(
        interaction,
        "Kh\xF4ng t\xECm th\u1EA5y bang h\u1ED9i theo t\xEAn n\xE0y. API CoC kh\xF4ng h\u1ED7 tr\u1EE3 t\xECm ng\u01B0\u1EDDi ch\u01A1i to\xE0n h\u1EC7 th\u1ED1ng b\u1EB1ng t\xEAn; mu\u1ED1n tra ng\u01B0\u1EDDi ch\u01A1i h\xE3y nh\u1EADp Player Tag.",
        "No clan matched this name. The CoC API does not support global player-name search; enter a Player Tag to look up a player."
      ),
      backToLookup,
      interaction
    );
  }
  await recordCocMetric(env, "clan_name_search");
  const selected = hasMore ? null : findUniqueExactClanMatch(clans, value);
  if (selected) {
    return renderUnifiedIdLookupReport(env, {
      ...interaction,
      ...searchContext,
      lookupKind: "clan"
    }, selected.tag, 0, ctx);
  }
  const vi = isVietnamese4(interaction);
  const rows = clans.map(
    (clan, index) => index + 1 + ". **" + clipText2(clan.name || "\u2014", 80) + "** \u2022 " + clan.tag + " \u2022 Lv" + fmt2(clan.clanLevel) + " \u2022 " + fmt2(clan.members) + (vi ? " th\xE0nh vi\xEAn" : " members") + " \u2022 \u{1F3C6} " + fmt2(clan.clanPoints)
  );
  const options = clans.map((clan) => ({
    label: clipText2(clan.name || clan.tag, 95),
    value: clan.tag,
    description: clipText2(clan.tag + " \u2022 Lv" + fmt2(clan.clanLevel) + " \u2022 " + fmt2(clan.members) + (vi ? " th\xE0nh vi\xEAn" : " members"), 100)
  }));
  const pickerId = "coc_unified_name_pick" + (canReturnToQuery ? ":" + encodedQuery : "");
  const searchComponents = [{ type: 1, components: [{
    type: 3,
    custom_id: pickerId,
    placeholder: vi ? "Ch\u1ECDn h\u1ED9i \u0111\u1EC3 m\u1EDF h\u1ED3 s\u01A1" : "Select a clan to open profile",
    min_values: 1,
    max_values: 1,
    options
  }] }];
  searchComponents.push(...backToLookup);
  const resultNote = hasMore ? tr(interaction, "\n\n\u0110ang hi\u1EC3n th\u1ECB t\u1ED1i \u0111a 25 k\u1EBFt qu\u1EA3 \u0111\u1EA7u ti\xEAn. H\xE3y nh\u1EADp t\u1EEB kh\xF3a c\u1EE5 th\u1EC3 h\u01A1n n\u1EBFu ch\u01B0a th\u1EA5y h\u1ED9i c\u1EA7n t\xECm.", "\n\nShowing the first 25 results. Narrow the search if the clan you need is not listed.") : tr(interaction, "\n\nH\xE3y ch\u1ECDn \u0111\xFAng h\u1ED9i trong danh s\xE1ch \u0111\u1EC3 m\u1EDF h\u1ED3 s\u01A1. T\xEAn tr\xF9ng ho\u1EB7c k\u1EBFt qu\u1EA3 g\u1EA7n \u0111\xFAng s\u1EBD kh\xF4ng t\u1EF1 \u0111\u1ED9ng ch\u1ECDn.", "\n\nSelect the correct clan to open its profile. Duplicate exact names and partial matches are never auto-selected.");
  return responseEmbeds(interaction, [makeEmbed(
    interaction,
    tr(interaction, "K\u1EBET QU\u1EA2 T\xCCM T\xCAN HỘI", "CLAN NAME SEARCH RESULTS"),
    (vi ? "T\u1EEB kh\xF3a: " : "Query: ") + value + "\n" + rows.join("\n") + resultNote,
    { thumbnail: COC_APP_ICON2 }
  )], options.length ? searchComponents : backToLookup);
}
__name(renderUnifiedClanNameSearch, "renderUnifiedClanNameSearch");
function isSafeBackCustomId(value) {
  const id = String(value || "");
  if (!id || id.length > 100) return false;
  const tag = "#[0289PYLQGRJCUV]{3,15}";
  const token = "[A-Za-z0-9%._~!*'()-]{1,80}";
  const unified = new RegExp("^coc_unified_report_page:" + tag + ":0(?::(?:h|t:\\d+|r:(?:players|clans|builderPlayers|builderClans|capitalClans):(?:global|\\d+):\\d+|l:\\d+:" + token + ":\\d+(?::(?:after|before):" + token + ")?|f:" + token + "|c|n:" + token + "|m))?$", "i");
  const members = new RegExp("^coc_clan_members_page:" + tag + ":\\d+(?::(?:h|b:" + token + "))?$", "i");
  return unified.test(id) || members.test(id);
}
__name(isSafeBackCustomId, "isSafeBackCustomId");
function encodeBackState(value) {
  const bytes2 = new TextEncoder().encode(String(value || ""));
  let binary = "";
  for (const byte of bytes2) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
__name(encodeBackState, "encodeBackState");
function decodeBackState(value) {
  try {
    const input = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(input + "=".repeat((4 - input.length % 4) % 4));
    const bytes2 = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes2);
  } catch {
    return "";
  }
}
__name(decodeBackState, "decodeBackState");
function appendBackCustomId(customId, backCustomId = "", contextTag = "") {
  const base = String(customId || "");
  const back = String(backCustomId || "");
  if (!base || !isSafeBackCustomId(back)) return base;
  const baseTag = String(contextTag || base.split(":")[1] || "").toUpperCase();
  const report = back.match(/^coc_unified_report_page:(#[0289PYLQGRJCUV]{3,15}):0(.*)$/i);
  if (report && report[1].toUpperCase() === baseTag) {
    const suffix = report[2] || "";
    if (suffix === ":h") {
      const compact = base + ":h";
      if (compact.length <= 100) return compact;
    } else if (suffix) {
      const compact = base + ":q:" + encodeBackState(suffix);
      if (compact.length <= 100) return compact;
    } else {
      const compact = base + ":b:u";
      if (compact.length <= 100) return compact;
    }
  }
  const member = back.match(/^coc_clan_members_page:(#[0289PYLQGRJCUV]{3,15}):(\d+)(?::h|:b:([A-Za-z0-9%._~!*'()-]{1,100}))?$/i);
  if (member) {
    const clanTag = member[1].toUpperCase();
    const page = Math.max(0, Number(member[2]) || 0);
    let returnSuffix = back.endsWith(":h") ? ":h" : "";
    if (!returnSuffix && member[3]) {
      let nested = "";
      try {
        nested = decodeURIComponent(member[3]);
      } catch {
      }
      const prefix = "coc_unified_report_page:" + clanTag + ":0";
      if (nested.startsWith(prefix) && isSafeBackCustomId(nested)) {
        returnSuffix = nested.slice(prefix.length);
      }
    }
    const compact = base + ":m:" + clanTag + ":" + page + (returnSuffix ? ":q:" + encodeBackState(returnSuffix) : "");
    if (compact.length <= 100) return compact;
  }
  const encoded = base + ":b:" + encodeURIComponent(back);
  return encoded.length <= 100 ? encoded : base;
}
__name(appendBackCustomId, "appendBackCustomId");
function decodeBackCustomId(parts, markerIndex, contextTag) {
  const marker = String(parts?.[markerIndex] || "");
  const tag = String(contextTag || "").toUpperCase();
  if (marker === "h" && /^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) {
    return "coc_unified_report_page:" + tag + ":0:h";
  }
  if (marker === "q" && /^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) {
    const suffix = decodeBackState(parts.slice(markerIndex + 1).join(":"));
    const decoded2 = "coc_unified_report_page:" + tag + ":0" + suffix;
    return suffix.startsWith(":") && isSafeBackCustomId(decoded2) ? decoded2 : "";
  }
  if (marker === "m") {
    const clanTag = String(parts?.[markerIndex + 1] || "").toUpperCase();
    const page = String(parts?.[markerIndex + 2] || "");
    if (!/^#[0289PYLQGRJCUV]{3,15}$/.test(clanTag) || !/^\d{1,4}$/.test(page)) return "";
    let suffix = "";
    if (parts?.[markerIndex + 3] === "q") {
      suffix = decodeBackState(parts.slice(markerIndex + 4).join(":"));
      if (suffix && (!suffix.startsWith(":") || !isSafeBackCustomId("coc_unified_report_page:" + clanTag + ":0" + suffix))) return "";
    }
    if (suffix === ":h") return "coc_clan_members_page:" + clanTag + ":" + page + ":h";
    if (suffix) {
      const nested = "coc_unified_report_page:" + clanTag + ":0" + suffix;
      const memberBack = "coc_clan_members_page:" + clanTag + ":" + page + ":b:" + encodeURIComponent(nested);
      if (memberBack.length <= 100 && isSafeBackCustomId(memberBack)) return memberBack;
    }
    return "coc_clan_members_page:" + clanTag + ":" + page;
  }
  if (marker !== "b") return "";
  const encodedBack = parts.slice(markerIndex + 1).join(":");
  if (encodedBack === "u" && /^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) {
    const defaultBack = "coc_unified_report_page:" + tag + ":0";
    return isSafeBackCustomId(defaultBack) ? defaultBack : "";
  }
  let decoded = "";
  try {
    decoded = decodeURIComponent(encodedBack);
  } catch {
  }
  return isSafeBackCustomId(decoded) ? decoded : "";
}
__name(decodeBackCustomId, "decodeBackCustomId");
function unifiedLookupReturnSuffix(interaction) {
  return interaction.historyReturn ? ":h" : interaction.trackedListReturn ? ":t:" + Math.max(0, Number(interaction.trackedListPage) || 0) : interaction.rankingReturn ? ":r:" + interaction.rankingMode + ":" + interaction.rankingLocation + ":" + Math.max(0, Number(interaction.rankingPage) || 0) + (["after", "before"].includes(interaction.rankingCursorDirection) && interaction.rankingCursor ? ":" + interaction.rankingCursorDirection + ":" + encodeURIComponent(String(interaction.rankingCursor)) : "") : interaction.leagueReturn ? ":l:" + interaction.leagueId + ":" + encodeURIComponent(interaction.seasonId) + ":" + Math.max(0, Number(interaction.leagueReturnPage) || 0) + (["after", "before"].includes(interaction.leagueCursorDirection) && interaction.leagueCursor ? ":" + interaction.leagueCursorDirection + ":" + encodeURIComponent(String(interaction.leagueCursor)) : "") : interaction.clanFilterReturnQuery ? ":f:" + encodeURIComponent(interaction.clanFilterReturnQuery) : interaction.clanFilterReturnMenu ? ":c" : interaction.clanSearchReturnQuery ? ":n:" + encodeURIComponent(interaction.clanSearchReturnQuery) : interaction.clanSearchReturnMenu ? ":m" : "";
}
__name(unifiedLookupReturnSuffix, "unifiedLookupReturnSuffix");
async function renderUnifiedIdLookupReport(env, interaction, tagInput, requestedPage = 0, ctx) {
  const classification = classifyUnifiedLookupInput(tagInput);
  if (classification.kind === "clan-name") {
    return renderUnifiedClanNameSearch(env, interaction, classification.query, ctx);
  }
  if (classification.kind === "invalid-tag" || classification.kind === "invalid" || classification.kind === "empty") {
    const message = classification.kind === "invalid-tag" ? tr(interaction, "Player Tag / Clan Tag kh\xF4ng h\u1EE3p l\u1EC7. H\xE3y ki\u1EC3m tra m\xE3 ho\u1EB7c b\u1ECF d\u1EA5u # \u0111\u1EC3 t\xECm bang h\u1ED9i theo t\xEAn.", "Invalid Player Tag / Clan Tag. Check the tag or remove # to search by clan name.") : tr(interaction, "Nh\u1EADp Player Tag, Clan Tag ho\u1EB7c t\xEAn bang h\u1ED9i c\xF3 \xEDt nh\u1EA5t 3 k\xFD t\u1EF1.", "Enter a Player Tag, Clan Tag or a clan name with at least 3 characters.");
    return responseMessage(message, [{ type: 1, components: [{
      type: 2,
      style: 2,
      custom_id: "coc_group:lookup",
      label: tr(interaction, "Quay l\u1EA1i m\u1EE5c tra c\u1EE9u", "Back to lookup"),
      emoji: { name: "\u21A9\uFE0F" }
    }] }], interaction);
  }
  const tag = classification.tag;
  const lookupKind = ["player", "clan"].includes(interaction?.lookupKind) ? interaction.lookupKind : "";
  const returnSuffix = unifiedLookupReturnSuffix(interaction);
  const reportBackId = "coc_unified_report_page:" + tag + ":0" + returnSuffix;
  const encodedReportBackId = encodeURIComponent(reportBackId);
  const [playerResult, clanResult] = await Promise.all([
    lookupKind === "clan" ? Promise.resolve({ status: "skipped" }) : cocApi(env, "/players/" + tagPath(tag), {
      timeoutMs: COC_LOOKUP_TIMEOUT_MS,
      maxAttempts: 1
    }).then((value) => ({ status: "fulfilled", value }), (reason) => ({ status: "rejected", reason })),
    lookupKind === "player" ? Promise.resolve({ status: "skipped" }) : cocApi(env, "/clans/" + tagPath(tag), {
      timeoutMs: COC_LOOKUP_TIMEOUT_MS,
      maxAttempts: 1
    }).then((value) => ({ status: "fulfilled", value }), (reason) => ({ status: "rejected", reason }))
  ]);
  const reports = [];
  const embeds = [];
  const components = [];
  const historyWrites = [];
  if (playerResult.status === "fulfilled") {
    const player = playerResult.value;
    reports.push({
      kind: "player",
      tag: String(player.tag || tag).toUpperCase(),
      name: String(player.name || player.tag || tag)
    });
    if (!interaction?.suppressSearchHistory) historyWrites.push(saveSearchHistory(env, interaction, "player", player.tag || tag, player.name));
    const profileResponse = renderPlayerProfile(player, interaction, 0, reportBackId);
    const profilePayload = await profileResponse.json();
    embeds.push(...profilePayload?.data?.embeds || []);
    components.push(...profilePayload?.data?.components || []);
    components.push({ type: 1, components: [
      {
        type: 2,
        style: 2,
        custom_id: appendBackCustomId("coc_player_battlelog:" + tag + ":0", reportBackId),
        label: tr(interaction, "Nh\u1EADt k\xFD tr\u1EADn \u0111\u1EA5u", "Battle Log"),
        emoji: { name: "\u2694\uFE0F" }
      },
      {
        type: 2,
        style: 2,
        custom_id: appendBackCustomId("coc_player_leaguehistory:" + tag + ":0", reportBackId),
        label: tr(interaction, "L\u1ECBch s\u1EED gi\u1EA3i \u0111\u1EA5u Huy\u1EC1n tho\u1EA1i", "Legend League history"),
        emoji: { name: "\u{1F3C6}" }
      }
    ] });
    components.push({ type: 1, components: [
      { type: 2, style: 1, custom_id: "coc_player_track:" + tag, label: tr(interaction, "Theo d\xF5i n\xE2ng c\u1EA5p", "Track upgrades"), emoji: { name: "\u{1F514}" } },
      ...((await env.BOT_GATEWAY.getByName("primary").getTrackedPlayers(String(interaction.guild_id || ""), interactionUserId(interaction))).some((record) => record.tag === tag) ? [{ type: 2, style: 2, custom_id: "coc_player_tracking_history:" + tag, label: tr(interaction, "L\u1ECBch s\u1EED thay \u0111\u1ED5i", "Change history"), emoji: { name: "\u{1F4DC}" } }] : [])
    ] });
  }
  if (clanResult.status === "fulfilled") {
    const clan = clanResult.value;
    reports.push({
      kind: "clan",
      tag: String(clan.tag || tag).toUpperCase(),
      name: String(clan.name || clan.tag || tag)
    });
    if (!interaction?.suppressSearchHistory) historyWrites.push(saveSearchHistory(env, interaction, "clan", clan.tag || tag, clan.name));
    const vi2 = isVietnamese4(interaction);
    const profile = buildClanProfileSections(clan, vi2 ? "vi" : "en");
    embeds.push(
      makeEmbed(
        interaction,
        "\u{1F3F0} " + (profile.name || tr(interaction, "H\u1ED2 S\u01A0 HỘI", "CLAN PROFILE")),
        profile.description,
        { thumbnail: profile.badgeUrl || clanBadge(clan) || COC_APP_ICON2, fields: profile.sections.overview }
      ),
      makeEmbed(
        interaction,
        tr(interaction, "C\u1EA4U H\xCCNH & \u0110I\u1EC0U KI\u1EC6N THAM GIA", "CLAN SETTINGS & REQUIREMENTS"),
        tr(
          interaction,
          "Quy \u0111\u1ECBnh tham gia, tr\u1EA1ng th\xE1i c\u1ED9ng \u0111\u1ED3ng v\xE0 c\xE1c nh\xE3n do API c\xF4ng khai tr\u1EA3 v\u1EC1.",
          "Join requirements, community settings and labels returned by the public API."
        ),
        { thumbnail: getCocIconUrl(1000014, { language: vi2 ? "vi" : "en", level: 15 }) || COC_APP_ICON2, fields: profile.sections.settings }
      ),
      makeEmbed(
        interaction,
        tr(interaction, "TH\u1EE6 \u0110\xD4 HỘI", "CLAN CAPITAL"),
        tr(
          interaction,
          "C\u1EA5p Nh\xE0 Th\u1EE7 \u0111\xF4 v\xE0 c\u1EA5p \u0111\u1ED9 c\xE1c qu\u1EADn theo d\u1EEF li\u1EC7u API.",
          "Capital Hall and district levels from the API."
        ),
        { thumbnail: COC_APP_ICON2, fields: profile.sections.capital }
      )
    );
    components.push({ type: 1, components: [
      {
        type: 2,
        style: 2,
        custom_id: appendBackCustomId("coc_clan_members_open:" + tag, reportBackId),
        label: tr(interaction, "Th\xE0nh vi\xEAn", "Members"),
        emoji: { name: "\u{1F465}" }
      },
      {
        type: 2,
        style: 2,
        custom_id: appendBackCustomId("coc_current_war_page:" + tag + ":0", reportBackId),
        label: tr(interaction, "Chi\u1EBFn tranh", "Current war"),
        emoji: { name: "\u2694\uFE0F" }
      },
      {
        type: 2,
        style: 2,
        custom_id: appendBackCustomId("coc_raid_page:" + tag + ":0:0", reportBackId),
        label: tr(interaction, "\u0110\u1ED9t k\xEDch cu\u1ED1i tu\u1EA7n", "Raid Weekend"),
        emoji: { name: "\u{1F6E1}\uFE0F" }
      },
      {
        type: 2,
        style: 2,
        custom_id: appendBackCustomId("coc_warlog_open:" + tag, reportBackId),
        label: tr(interaction, "Nh\u1EADt k\xFD chi\u1EBFn tranh", "War Log"),
        emoji: { name: "\u{1F4DC}" }
      },
      {
        type: 2,
        style: 2,
        custom_id: appendBackCustomId("coc_cwl_group_open:" + tag, reportBackId),
        label: "CWL",
        emoji: { name: "\u{1F3C6}" }
      }
    ] });
  }
  if (historyWrites.length) await Promise.allSettled(historyWrites);
  const errors = [playerResult, clanResult].filter((result) => result.status === "rejected").map((result) => result.reason);
  const isNotFound = /* @__PURE__ */ __name((error) => /Không tìm thấy bang hội, người chơi|not found|404/i.test(String(error?.message || error || "")), "isNotFound");
  const blockingErrors = errors.filter((error) => !isNotFound(error));
  if (!reports.length) {
    const back = [{ type: 1, components: [{
      type: 2,
      style: 2,
      custom_id: "coc_group:lookup",
      label: tr(interaction, "Quay l\u1EA1i m\u1EE5c tra c\u1EE9u", "Back to lookup"),
      emoji: { name: "\u21A9\uFE0F" }
    }] }];
    if (blockingErrors.length) {
      const userId = interactionUserId(interaction);
      const showTechnical = BOT_OWNER_IDS_CACHE.expiresAt > Date.now() && BOT_OWNER_IDS_CACHE.ids.includes(userId);
      return responseMessage(localizedError(interaction, blockingErrors[0], showTechnical), back, interaction);
    }
    if (classification.kind === "tag-or-name" && !lookupKind) {
      return renderUnifiedClanNameSearch(env, interaction, classification.query, ctx);
    }
    return responseMessage(tr(
      interaction,
      "Kh\xF4ng t\xECm th\u1EA5y ID n\xE0y trong d\u1EEF li\u1EC7u ng\u01B0\u1EDDi ch\u01A1i ho\u1EB7c bang h\u1ED9i.",
      "This ID was not found in player or clan data."
    ), back, interaction);
  }
  const vi = isVietnamese4(interaction);
  const foundTypes = reports.map((report) => report.kind === "player" ? vi ? "Ng\u01B0\u1EDDi ch\u01A1i" : "Player" : vi ? "Bang h\u1ED9i" : "Clan");
  const summaryFields = reports.map((report) => ({
    name: report.kind === "player" ? "PLAYER TAG" : "CLAN TAG",
    value: clipText2(report.name + " \u2022 " + report.tag, 250),
    inline: false
  }));
  const allEmbeds = [
    makeEmbed(
      interaction,
      tr(interaction, "K\u1EBET QU\u1EA2 TRA C\u1EE8U ID CLASH", "CLASH ID LOOKUP RESULTS"),
      tr(interaction, "\u0110\xE3 t\u1EF1 nh\u1EADn di\u1EC7n: ", "Automatically detected: ") + foundTypes.join(" + ") + "\n" + tr(
        interaction,
        "K\u1EBFt qu\u1EA3 c\u01A1 b\u1EA3n \u0111\xE3 t\u1EA3i. Ch\u1ECDn n\xFAt \u0111\u1EC3 m\u1EDF Battle Log, League, th\xE0nh vi\xEAn, chi\u1EBFn tranh, nh\u1EADt k\xFD chi\u1EBFn tranh, CWL ho\u1EB7c \u0111\u1ED9t k\xEDch cu\u1ED1i tu\u1EA7n.",
        "The basic profiles are loaded. Use the buttons to open Battle Log, League, members, war, War Log, CWL or Raid Weekend."
      ),
      { thumbnail: COC_APP_ICON2, fields: summaryFields }
    ),
    ...embeds
  ];
  if (blockingErrors.length) {
    allEmbeds.push(makeEmbed(
      interaction,
      tr(interaction, "L\u01AFU \xDD: M\u1ED8T PH\u1EA6N D\u1EEE LI\u1EC6U CH\u01AFA T\u1EA2I \u0110\u01AF\u1EE2C", "NOTICE: SOME DATA COULD NOT BE LOADED"),
      localizedError(interaction, blockingErrors[0]),
      { thumbnail: COC_APP_ICON2 }
    ));
  }
  const pages = [];
  let current = [], chars = 0;
  for (const embed of allEmbeds) {
    const size = embedCharacterCount(embed);
    if (current.length && (current.length >= 10 || chars + size > 5500)) {
      pages.push(current);
      current = [];
      chars = 0;
    }
    current.push(embed);
    chars += size;
  }
  if (current.length) pages.push(current);
  const pageCount = pages.length;
  const page = Math.max(0, Math.min(pageCount - 1, Math.floor(Number(requestedPage) || 0)));
  const pageId = /* @__PURE__ */ __name((targetPage) => "coc_unified_report_page:" + tag + ":" + targetPage + returnSuffix, "pageId");
  components.push({ type: 1, components: [
    {
      type: 2,
      style: 2,
      label: tr(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"),
      custom_id: pageId(Math.max(0, page - 1)),
      disabled: page <= 0
    },
    {
      type: 2,
      style: 2,
      label: page + 1 + "/" + pageCount,
      custom_id: pageId(page),
      disabled: true
    },
    {
      type: 2,
      style: 2,
      label: tr(interaction, "Sau \u25B6", "Next \u25B6"),
      custom_id: pageId(Math.min(pageCount - 1, page + 1)),
      disabled: page >= pageCount - 1
    }
  ] });
  const hasReturnDestination = Boolean(
    interaction.historyReturn || interaction.trackedListReturn || interaction.rankingReturn || interaction.leagueReturn || interaction.clanSearchReturnQuery || interaction.clanSearchReturnMenu || interaction.clanFilterReturnQuery || interaction.clanFilterReturnMenu
  );
  if (!hasReturnDestination) components.push({ type: 1, components: [{
    type: 2,
    style: 2,
    custom_id: "coc_group:lookup",
    label: tr(interaction, "Quay l\u1EA1i m\u1EE5c tra c\u1EE9u", "Back to lookup"),
    emoji: { name: "\u21A9\uFE0F" }
  }] });
  if (interaction.historyReturn) components.push({ type: 1, components: [{
    type: 2,
    style: 2,
    custom_id: "coc_history_panel",
    label: tr(interaction, "Quay l\u1EA1i l\u1ECBch s\u1EED", "Back to history"),
    emoji: { name: "\u21A9\uFE0F" }
  }] });
  if (interaction.trackedListReturn) components.push({ type: 1, components: [{
    type: 2,
    style: 2,
    custom_id: "coc_tracked_list_back:" + Math.max(0, Number(interaction.trackedListPage) || 0),
    label: tr(interaction, "Quay l\u1EA1i danh s\xE1ch theo d\xF5i", "Back to tracked clans"),
    emoji: { name: "\u21A9\uFE0F" }
  }] });
  if (interaction.rankingReturn) {
    const page2 = Math.max(0, Number(interaction.rankingPage) || 0);
    const direction = String(interaction.rankingCursorDirection || "none");
    const cursor = String(interaction.rankingCursor || "");
    const cursorId = ["after", "before"].includes(direction) && cursor && cursor.length <= 50 ? "coc_ranking_cursor:" + interaction.rankingMode + ":" + interaction.rankingLocation + ":" + direction + ":" + encodeURIComponent(cursor) + ":" + page2 : "";
    const backId = cursorId && cursorId.length <= 100 ? cursorId : "coc_ranking_page:" + interaction.rankingMode + ":" + interaction.rankingLocation + ":" + page2;
    components.push({ type: 1, components: [{
      type: 2,
      style: 2,
      custom_id: backId,
      label: tr(interaction, "Quay l\u1EA1i b\u1EA3ng x\u1EBFp h\u1EA1ng", "Back to ranking"),
      emoji: { name: "\u21A9\uFE0F" }
    }] });
  }
  if (interaction.leagueReturn) {
    const page2 = Math.max(0, Math.min(999, Number(interaction.leagueReturnPage) || 0));
    const rankDirection = String(interaction.leagueCursorDirection || "none");
    const rankCursor = ["after", "before"].includes(rankDirection) ? String(interaction.leagueCursor || "") : "";
    const listDirection = String(interaction.leagueListCursorDirection || "none");
    const listCursor = ["after", "before"].includes(listDirection) ? String(interaction.leagueListCursor || "") : "";
    const encodeState = /* @__PURE__ */ __name((value) => encodeURIComponent(String(value || "")), "encodeState");
    const compactBase = "coc_lrb:" + interaction.leagueId + ":" + encodeState(interaction.seasonId) + ":" + page2;
    const fullState = compactBase + ":" + rankDirection + ":" + encodeState(rankCursor) + ":" + listDirection + ":" + encodeState(listCursor);
    const rankOnly = "coc_league_rank_back:" + interaction.leagueId + ":" + encodeState(interaction.seasonId) + ":" + page2 + (rankCursor ? ":" + rankDirection + ":" + encodeState(rankCursor) : "");
    const listOnly = compactBase + ":none::" + listDirection + ":" + encodeState(listCursor);
    const backId = [fullState, rankOnly, listOnly, compactBase + ":none::none:"].find((value) => value.length <= 100) || rankOnly.slice(0, 100);
    components.push({ type: 1, components: [{
      type: 2,
      style: 2,
      custom_id: backId,
      label: tr(interaction, "Quay l\u1EA1i BXH m\xF9a League", "Back to League season rankings"),
      emoji: { name: "\u21A9\uFE0F" }
    }] });
  }
  if (interaction.clanFilterReturnQuery) components.push({ type: 1, components: [{
    type: 2,
    style: 2,
    custom_id: "coc_clan_search_back:" + encodeURIComponent(interaction.clanFilterReturnQuery),
    label: tr(interaction, "Quay l\u1EA1i k\u1EBFt qu\u1EA3 l\u1ECDc h\u1ED9i", "Back to filtered clan results"),
    emoji: { name: "\u21A9\uFE0F" }
  }] });
  else if (interaction.clanFilterReturnMenu) components.push({ type: 1, components: [{
    type: 2,
    style: 2,
    custom_id: "coc_group:clans",
    label: tr(interaction, "Quay l\u1EA1i m\u1EE5c H\u1ED9i", "Back to clans"),
    emoji: { name: "\u21A9\uFE0F" }
  }] });
  else if (interaction.clanSearchReturnQuery) components.push({ type: 1, components: [{
    type: 2,
    style: 2,
    custom_id: "coc_unified_name_back:" + encodeURIComponent(interaction.clanSearchReturnQuery),
    label: tr(interaction, "Quay l\u1EA1i k\u1EBFt qu\u1EA3 t\xECm h\u1ED9i", "Back to clan search results"),
    emoji: { name: "\u21A9\uFE0F" }
  }] });
  else if (interaction.clanSearchReturnMenu) components.push({ type: 1, components: [{
    type: 2,
    style: 2,
    custom_id: "coc_group:lookup",
    label: tr(interaction, "Quay l\u1EA1i m\u1EE5c tra c\u1EE9u", "Back to lookup"),
    emoji: { name: "\u21A9\uFE0F" }
  }] });
  if (components.some((component) => component?.type === 17)) {
    const embedComponents = allEmbeds.flatMap(buildCocV2EmbedComponents);
    const profileComponents = components.filter((component) => component?.type !== 1);
    const controlRows = components.filter(
      (component) => component?.type === 1 && !component.components?.some(
        (button) => String(button?.custom_id || "").startsWith("coc_unified_report_page:")
      )
    );
    const safeControlRows = ensureMainMenuButton(controlRows, {
      type: 2,
      style: 1,
      custom_id: "coc_home",
      label: tr(interaction, "B\u1EA2NG CH\xCDNH", "MAIN MENU"),
      emoji: { name: "\u{1F3E0}" }
    });
    const reservedComponents = safeControlRows.reduce(
      (total, row) => total + countCocComponents(row),
      0
    ) + 4;
    if (reservedComponents >= 40) {
      return responseMessage(tr(
        interaction,
        "C\xF3 qu\xE1 nhi\u1EC1u n\xFAt \u0111i\u1EC1u khi\u1EC3n trong k\u1EBFt qu\u1EA3 n\xE0y. H\xE3y m\u1EDF l\u1EA1i m\u1EE5c tra c\u1EE9u.",
        "This result has too many controls to display safely. Reopen the lookup."
      ), safeControlRows, interaction);
    }
    const pagination = paginateCocComponents(
      [...embedComponents, ...profileComponents],
      { reservedComponents }
    );
    if (!pagination.pages.length || pagination.overflow.length) {
      console.error("BOT-COC-LIO unified V2 lookup pagination overflow:", pagination.overflow.length);
      return responseMessage(tr(
        interaction,
        "K\u1EBFt qu\u1EA3 v\u01B0\u1EE3t gi\u1EDBi h\u1EA1n hi\u1EC3n th\u1ECB c\u1EE7a Discord. H\xE3y m\u1EDF h\u1ED3 s\u01A1 r\u1ED3i xem t\u1EEBng m\u1EE5c ri\xEAng.",
        "The result exceeds Discord's display limit. Open the profile and view each section separately."
      ), safeControlRows, interaction);
    }
    const v2PageCount = pagination.pages.length;
    const v2Page = Math.max(0, Math.min(
      v2PageCount - 1,
      Math.floor(Number(requestedPage) || 0)
    ));
    const v2PageRow = {
      type: 1,
      components: [
        {
          type: 2,
          style: 2,
          label: tr(interaction, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous"),
          custom_id: pageId(Math.max(0, v2Page - 1)),
          disabled: v2Page <= 0
        },
        {
          type: 2,
          style: 2,
          label: v2Page + 1 + "/" + v2PageCount,
          custom_id: pageId(v2Page),
          disabled: true
        },
        {
          type: 2,
          style: 2,
          label: tr(interaction, "Sau \u25B6", "Next \u25B6"),
          custom_id: pageId(Math.min(v2PageCount - 1, v2Page + 1)),
          disabled: v2Page >= v2PageCount - 1
        }
      ]
    };
    try {
      return json({
        type: 4,
        data: buildCocV2MessagePayload([
          ...pagination.pages[v2Page],
          ...safeControlRows,
          v2PageRow
        ], { ephemeral: true })
      });
    } catch (error) {
      console.error("BOT-COC-LIO unified V2 lookup payload rejected locally:", String(error?.message || error).slice(0, 160));
      return responseMessage(tr(
        interaction,
        "Kh\xF4ng th\u1EC3 gh\xE9p k\u1EBFt qu\u1EA3 tra c\u1EE9u an to\xE0n. H\xE3y th\u1EED m\u1EDF h\u1ED3 s\u01A1 ng\u01B0\u1EDDi ch\u01A1i ho\u1EB7c bang h\u1ED9i ri\xEAng.",
        "The lookup result could not be composed safely. Open the player or clan profile separately."
      ), safeControlRows, interaction);
    }
  }
  return responseEmbeds(interaction, pages[page] || [], components);
}
__name(renderUnifiedIdLookupReport, "renderUnifiedIdLookupReport");
function renderPlayerProfile(player, interaction, requestedPage = 0, backCustomId = "", requestedView = "overview") {
  const vi = isVietnamese4(interaction);
  const number = (value) => value == null || value === "" || !Number.isFinite(Number(value)) ? "—" : Number(value).toLocaleString(vi ? "vi-VN" : "en-US");
  const tag = String(player?.tag || "").toUpperCase();
  const townHall = Math.max(1, Math.min(19, Number(player?.townHallLevel) || 1));
  const clanName = String(player?.clan?.name || "");
  const gameLink = tag ? "https://link.clashofclans.com/en?action=OpenPlayerProfile&tag=" + encodeURIComponent(tag.replace(/^#/, "")) : "";
  const description = [
    "**" + tr(interaction, "Mã người chơi", "Player Tag") + ":** " + (tag || "—"),
    clanName ? "**" + tr(interaction, "Bang hội", "Clan") + ":** " + clipText2(clanName, 100) + (player?.clan?.tag ? " (" + player.clan.tag + ")" : "") : tr(interaction, "Chưa tham gia bang hội", "Not in a clan"),
    gameLink ? "🔗 [" + tr(interaction, "Mở trong game", "Open in game") + "](" + gameLink + ")" : ""
  ].filter(Boolean).join("\n");
  const fields = [
    { name: tr(interaction, "Nhà Chính", "Town Hall"), value: number(player?.townHallLevel), inline: true },
    { name: tr(interaction, "Cúp hiện tại", "Trophies"), value: number(player?.trophies), inline: true },
    { name: tr(interaction, "Kinh nghiệm", "Experience"), value: number(player?.expLevel), inline: true },
    { name: tr(interaction, "Kỷ lục cúp", "Best trophies"), value: number(player?.bestTrophies), inline: true },
    { name: tr(interaction, "Sao chiến tranh", "War stars"), value: number(player?.warStars), inline: true },
    { name: tr(interaction, "Thắng tấn công", "Attack wins"), value: number(player?.attackWins), inline: true },
    { name: tr(interaction, "Thắng phòng thủ", "Defense wins"), value: number(player?.defenseWins), inline: true },
    { name: tr(interaction, "Quân đã cho", "Troops donated"), value: number(player?.donations), inline: true },
    { name: tr(interaction, "Quân đã nhận", "Troops received"), value: number(player?.donationsReceived), inline: true }
  ];
  const heroes = Array.isArray(player?.heroes) ? player.heroes.filter((hero) => hero && hero.village !== "builderBase") : [];
  if (heroes.length) {
    fields.push({ name: tr(interaction, "Anh hùng", "Heroes"), value: clipText2(heroes.map((hero) => String(hero.name || "Hero") + " " + number(hero.level)).join(" • "), 1024), inline: false });
  }
  const league = player?.league?.name || player?.leagueTier?.name;
  if (league) fields.push({ name: tr(interaction, "Giải đấu", "League"), value: clipText2(String(league), 100), inline: true });
  const embed = makeEmbed(interaction, "👤 " + clipText2(String(player?.name || tag || tr(interaction, "Người chơi", "Player")), 180), description, {
    thumbnail: cocAssetUrl(1000001, "buildings", townHall) || COC_APP_ICON2,
    fields,
    footer: true
  });
  if (gameLink) embed.url = gameLink;
  return responseEmbeds(interaction, [embed], []);
}
__name(renderPlayerProfile, "renderPlayerProfile");
async function handleCommand(i, env, ctx, internal = false) {
  if (i.data?.type === 2 || i.data?.type === 3) {
    return responseMessage(tr(
      i,
      "Menu h\u1ED3 s\u01A1 Discord c\u0169 \u0111\xE3 \u0111\u01B0\u1EE3c t\u1EAFt. Bot ch\u1EC9 ti\u1EBFp nh\u1EADn c\u1EA5u h\xECnh theo d\xF5i v\xE0 g\u1EEDi c\u1EA3nh b\xE1o thay \u0111\u1ED5i.",
      "Legacy Discord context menus are disabled. The bot only accepts monitoring controls and change alerts."
    ), void 0, i);
  }
  const name = i.data?.name;
  if (!internal) {
    await recordUserActivity(env, i, name || "command");

  }
  const vi = isVietnamese4(i);
  const reply = /* @__PURE__ */ __name((text) => responseMessage(text, void 0, i), "reply");
  if (name === "coc") return dashboardMessage(i, env);
  if (!["theo_doi_nguoi_choi", "bo_theo_doi_nguoi_choi", "theo_doi_bang_hoi", "bo_theo_doi_bang_hoi", "tra_cuu_id_clash"].includes(name)) {
    return reply(tr(
      i,
      "Bot hi\u1EC7n ch\u1EC9 d\xF9ng \u0111\u1EC3 theo d\xF5i d\u1EEF li\u1EC7u Clash of Clans v\xE0 g\u1EEDi th\xF4ng b\xE1o khi ph\xE1t hi\u1EC7n thay \u0111\u1ED5i. M\u1EDF /coc \u0111\u1EC3 qu\u1EA3n l\xFD danh s\xE1ch theo d\xF5i.",
      "The bot is now limited to monitoring Clash of Clans data and notifying on detected changes. Open /coc to manage tracked players and clans."
    ));
  }
  if (name === "tra_cuu_id_clash") return renderUnifiedIdLookupReport(env, i, getOption(i, "ma"), 0, ctx);
  if (name === "league_catalogues") return COC_API_VIEWS.renderLeagueCatalogues(env, i);
  if (name === "gold_pass") return COC_API_VIEWS.renderGoldPass(env, i);
  if (name === "clan_labels") return COC_API_VIEWS.renderLabels(env, i, "clans");
  if (name === "player_labels") return COC_API_VIEWS.renderLabels(env, i, "players");
  if (name === "thong_tin_battlelog") {
    return COC_API_VIEWS.renderPlayerBattleLog(env, i, String(getOption(i, "ma") || "").trim().toUpperCase());
  }
  if (name === "lich_su_league") {
    return COC_API_VIEWS.renderPlayerLeagueHistory(env, i, String(getOption(i, "ma") || "").trim().toUpperCase());
  }
  if (name === "league_seasons") {
    const input = String(getOption(i, "league_id") || "").trim();
    const parts = input.split("/");
    if (parts.length > 2) return reply(tr(i, "Nh\u1EADp League ID ho\u1EB7c League ID/Season ID.", "Enter a League ID or League ID/Season ID."));
    return COC_API_VIEWS.renderLeagueSeasons(env, i, parts[0], parts[1] || void 0);
  }
  const rankingModes = {
    rank_players: "players",
    rank_clans: "clans",
    rank_builder_players: "builderPlayers",
    rank_builder_clans: "builderClans",
    rank_capital_clans: "capitalClans"
  };
  if (rankingModes[name]) return COC_API_VIEWS.renderRanking(env, i, rankingModes[name], getOption(i, "location"));
  if (["kiem_tra", "trang_thai", "kiem_tra_api_coc"].includes(name)) {
    return renderSystemDiagnostics(i, env);
  }
  if (name === "tro_giup") {
    return responseMessage(tr(i, "D\xF9ng /coc \u0111\u1EC3 m\u1EDF b\u1EA3ng \u0111i\u1EC1u khi\u1EC3n v\xE0 tra c\u1EE9u d\u1EEF li\u1EC7u Clash of Clans.", "Use /coc to open the dashboard and look up Clash of Clans data."), void 0, i);
  }
  if (name === "tim_bang_hoi") {
    const query = String(getOption(i, "ten") || "").trim();
    if (query.length < 3 || query.length > 500) return responseMessage(
      tr(i, "Nh\u1EADp \xEDt nh\u1EA5t 3 k\xFD t\u1EF1 v\xE0 t\u1ED1i \u0111a 500 k\xFD t\u1EF1 cho t\xEAn ho\u1EB7c b\u1ED9 l\u1ECDc.", "Enter 3 to 500 characters for the name or filters."),
      [{ type: 1, components: [{
        type: 2,
        style: 2,
        custom_id: "coc_group:clans",
        label: tr(i, "Quay l\u1EA1i m\u1EE5c H\u1ED9i", "Back to clans"),
        emoji: { name: "\u21A9\uFE0F" }
      }] }],
      i
    );
    if (/^#?[0289PYLQGRJCUV]+$/i.test(query)) {
      const clan = await cocApi(env, "/clans/" + tagPath(query));
      return renderUnifiedIdLookupReport(env, i, clan.tag, 0, ctx);
    }
    const parsed = COC_API_VIEWS.parseClanSearchInput(query, i);
    if (parsed.filters.country) {
      parsed.params.set("locationId", await COC_API_VIEWS.resolveLocationId(env, parsed.filters.country));
    }
    parsed.params.set("limit", "10");
    const cursorState = i.clanSearchCursor;
    if (cursorState && ["after", "before"].includes(cursorState.direction) && typeof cursorState.cursor === "string" && cursorState.cursor.length > 0 && cursorState.cursor.length <= 50) {
      parsed.params.set(cursorState.direction, cursorState.cursor);
    }
    const result = await cocApi(env, "/clans?" + parsed.params.toString());
    const clans = Array.isArray(result?.items) ? result.items.slice(0, 10) : [];
    const encodedQuery = encodeURIComponent(query);
    const canReturnToFilter = encodedQuery.length <= 40;
    const returnContext = canReturnToFilter ? { clanFilterReturnQuery: query } : { clanFilterReturnMenu: true };
    const backComponents = [{
      type: 1,
      components: [{
        type: 2,
        style: 2,
        custom_id: canReturnToFilter ? "coc_clan_search_back:" + encodedQuery : "coc_group:clans",
        label: tr(i, "Quay l\u1EA1i \u0111i\u1EC1u ki\u1EC7n t\xECm ki\u1EBFm", "Back to search filters"),
        emoji: { name: "\u21A9\uFE0F" }
      }]
    }];
    if (!clans.length) return responseMessage(
      tr(
        i,
        "Kh\xF4ng t\xECm th\u1EA5y bang h\u1ED9i ph\xF9 h\u1EE3p v\u1EDBi \u0111i\u1EC1u ki\u1EC7n. H\xE3y th\u1EED n\u1EDBi l\u1ECFng b\u1ED9 l\u1ECDc ho\u1EB7c \u0111\u1ED5i khu v\u1EF1c.",
        "No clans matched these filters. Try broadening a filter or changing the location."
      ),
      backComponents,
      i
    );
    if (clans.length === 1) {
      return renderUnifiedIdLookupReport(env, { ...i, ...returnContext }, clans[0].tag, 0, ctx);
    }
    const rows = clans.map((clan, index) => {
      const warRecord = [clan.warWins, clan.warTies, clan.warLosses].map((value) => value == null ? "\u2014" : fmt2(value)).join("/");
      const language = vi ? "vi" : "en";
      const labels = Array.isArray(clan.labels) ? clan.labels.slice(0, 4).map((label) => localizeClanLabelName(label.name ?? label.id, language)).filter((value) => value && value !== "\u2014").join(", ") : "";
      const facts = [
        "Lv" + fmt2(clan.clanLevel),
        fmt2(clan.members) + "/50",
        "\u{1F3C6} " + fmt2(clan.clanPoints),
        "BB " + fmt2(clan.clanBuilderBasePoints ?? clan.clanVersusPoints),
        (vi ? "\u0110i\u1EC3m Th\u1EE7 \u0111\xF4 " : "Capital points ") + fmt2(clan.clanCapitalPoints)
      ];
      const details = [
        (vi ? "V\u1ECB tr\xED: " : "Location: ") + localizeClanLocationName(clan.location?.localizedName ?? clan.location?.name, language),
        (vi ? "War th\u1EAFng/h\xF2a/thua: " : "War W/D/L: ") + warRecord + (clan.warWinStreak == null ? "" : " \u2022 " + (vi ? "Chu\u1ED7i th\u1EAFng " : "Win streak ") + fmt2(clan.warWinStreak)),
        (vi ? "T\u1EA7n su\u1EA5t War: " : "War frequency: ") + localizeClanWarFrequency(clan.warFrequency, language),
        (vi ? "Gi\u1EA3i Chi\u1EBFn tranh: " : "War League: ") + localizeClanLeagueName(clan.warLeague?.name, language),
        (vi ? "Gi\u1EA3i Th\u1EE7 \u0111\xF4: " : "Capital League: ") + localizeClanLeagueName(clan.capitalLeague?.name, language),
        (vi ? "Y\xEAu c\u1EA7u: " : "Requirements: ") + (clan.requiredTownhallLevel == null ? "" : "TH" + fmt2(clan.requiredTownhallLevel) + " \u2022 ") + (clan.requiredTrophies == null ? "" : "\u{1F3C6} " + fmt2(clan.requiredTrophies) + " \u2022 ") + (clan.requiredBuilderBaseTrophies == null ? "" : "BB " + fmt2(clan.requiredBuilderBaseTrophies)),
        (vi ? "Lo\u1EA1i h\u1ED9i: " : "Clan type: ") + localizeClanType(clan.type, language) + (clan.isFamilyFriendly === void 0 ? "" : clan.isFamilyFriendly ? vi ? " \u2022 Th\xE2n thi\u1EC7n gia \u0111\xECnh" : " \u2022 Family-friendly" : vi ? " \u2022 Kh\xF4ng g\u1EAFn nh\xE3n th\xE2n thi\u1EC7n gia \u0111\xECnh" : " \u2022 Not family-friendly"),
        (vi ? "War Log c\xF4ng khai: " : "Public War Log: ") + (clan.isWarLogPublic === void 0 ? "\u2014" : clan.isWarLogPublic ? vi ? "C\xF3" : "Yes" : vi ? "Kh\xF4ng" : "No"),
        labels ? (vi ? "Nh\xE3n: " : "Labels: ") + labels : ""
      ].filter((line) => !line.endsWith(": \u2014") && !line.endsWith(": "));
      rows.push({
        name: "#" + (index + 1) + " " + String(clan.name || "\u2014") + " \u2022 " + String(clan.tag || ""),
        value: clipText2(facts.join(" \u2022 ") + "\n" + details.join("\n"), 420),
        inline: false
      });
    });
    const options = clans.map((clan) => ({
      label: clipText2(clan.name || clan.tag, 95),
      value: clan.tag,
      description: clipText2(clan.tag + " \u2022 Lv" + fmt2(clan.clanLevel) + " \u2022 " + fmt2(clan.members) + "/50 \u2022 \u{1F3C6} " + fmt2(clan.clanPoints), 100)
    }));
    const paging = result?.paging?.cursors || {};
    const pageButtons = [];
    if (canReturnToFilter) {
      for (const [direction, cursor, label] of [
        ["before", paging.before, tr(i, "\u25C0 Tr\u01B0\u1EDBc", "\u25C0 Previous")],
        ["after", paging.after, tr(i, "Sau \u25B6", "Next \u25B6")]
      ]) {
        if (!cursor || String(cursor).length > 50) continue;
        const customId = "coc_clan_search_page:" + direction + ":" + encodeURIComponent(String(cursor)) + ":" + encodedQuery;
        if (customId.length <= 100) {
          pageButtons.push({ type: 2, style: 2, custom_id: customId, label });
        }
      }
    }
    const footerNote = pageButtons.length ? tr(
      i,
      "D\xF9ng n\xFAt Tr\u01B0\u1EDBc/Sau \u0111\u1EC3 xem c\xE1c trang k\u1EBFt qu\u1EA3 ti\u1EBFp theo. Th\u1EE9 t\u1EF1 do API cung c\u1EA5p, kh\xF4ng \u0111\u1EA3m b\u1EA3o x\u1EBFp theo \u0111\u1ED9 ph\xF9 h\u1EE3p.",
      "Use Previous/Next to browse more results. The API does not guarantee relevance-ranked ordering."
    ) : paging.after ? tr(
      i,
      "API c\xF2n k\u1EBFt qu\u1EA3 nh\u01B0ng \u0111i\u1EC1u ki\u1EC7n t\xECm ki\u1EBFm qu\xE1 d\xE0i \u0111\u1EC3 t\u1EA1o n\xFAt ph\xE2n trang an to\xE0n. H\xE3y r\xFAt g\u1ECDn b\u1ED9 l\u1ECDc.",
      "More API results exist, but the search filter is too long for a safe pagination button. Shorten the filter."
    ) : tr(
      i,
      "Th\u1EE9 t\u1EF1 k\u1EBFt qu\u1EA3 do API cung c\u1EA5p v\xE0 kh\xF4ng \u0111\u01B0\u1EE3c \u0111\u1EA3m b\u1EA3o x\u1EBFp theo \u0111\u1ED9 ph\xF9 h\u1EE3p.",
      "Result ordering is provided by the API and is not guaranteed to be relevance-ranked."
    );
    const embeds = [makeEmbed(
      i,
      tr(i, "K\u1EBET QU\u1EA2 T\xCCM HỘI", "CLAN SEARCH RESULTS") + " \u2022 " + clans.length,
      (vi ? "\u0110i\u1EC1u ki\u1EC7n: " : "Filters: ") + query + "\n" + footerNote,
      { thumbnail: COC_APP_ICON2, fields: rows }
    )];
    const components = [];
    if (pageButtons.length) components.push({ type: 1, components: pageButtons });
    components.push({ type: 1, components: [{
      type: 3,
      custom_id: "coc_clan_search_pick:" + (canReturnToFilter ? encodedQuery : "c"),
      placeholder: tr(i, "Ch\u1ECDn bang h\u1ED9i \u0111\u1EC3 m\u1EDF h\u1ED3 s\u01A1", "Select a clan to open its profile"),
      min_values: 1,
      max_values: 1,
      options
    }] }, ...backComponents);
    return responseEmbeds(i, embeds, components);
  }
  if (name === "theo_doi_bang_hoi") {
    if (!i.guild_id) return reply(tr(i, "Ch\u1EE9c n\u0103ng n\xE0y ch\u1EC9 d\xF9ng trong m\xE1y ch\u1EE7 Discord.", "This function is only available inside a Discord server."));
    const clan = await resolveClanInput(env, getOption(i, "ma"), i);
    try {
      clan.__currentWar = await cocApi(env, "/clans/" + tagPath(clan.tag) + "/currentwar", {
        noCache: true,
        maxAttempts: 1
      });
    } catch {
      clan.__currentWar = null;
    }
    await env.BOT_GATEWAY.getByName("primary").trackClan(i.guild_id, i.channel_id, clan, i.locale || i.guild_locale || "vi", trackingActorFromInteraction(i));
    return responseEmbeds(i, [makeEmbed(
      i,
      tr(i, "\u0110\xC3 B\u1EACT THEO D\xD5I HỘI", "CLAN FOLLOWING ENABLED"),
      clan.name + " \u2022 " + clan.tag,
      {
        thumbnail: clanBadge(clan) || COC_APP_ICON2,
        color: 5090681,
        fields: [
          { name: vi ? "C\u1EA4P \u0110\u1ED8" : "LEVEL", value: fmt2(clan.clanLevel), inline: true },
          { name: vi ? "TH\xC0NH VI\xCAN" : "MEMBERS", value: fmt2(clan.members), inline: true },
          { name: vi ? "TH\xD4NG B\xC1O" : "NOTIFICATIONS", value: tr(i, "Bot kiểm tra định kỳ; DM chỉ nhận những nhóm bạn bật trong danh sách theo dõi. Kênh chung chủ bot nhận tất cả thay đổi.", "The bot checks periodically. Your DM receives only the categories you enabled; the owner shared channel receives all changes."), inline: false }
        ]
      }
    )]);
  }
  if (name === "bo_theo_doi_bang_hoi") {
    if (!i.guild_id) return reply(tr(i, "Ch\u1EE9c n\u0103ng n\xE0y ch\u1EC9 d\xF9ng trong m\xE1y ch\u1EE7 Discord.", "This function is only available inside a Discord server."));
    const clan = await resolveClanInput(env, getOption(i, "ma"), i);
    const tag = tagPath(clan.tag);
    const removed = await env.BOT_GATEWAY.getByName("primary").untrackClan(i.guild_id, tag, interactionUserId(i));
    return responseEmbeds(i, [makeEmbed(
      i,
      removed ? tr(i, "\u0110\xC3 D\u1EEANG THEO D\xD5I", "FOLLOWING STOPPED") : tr(i, "CH\u01AFA THEO D\xD5I HỘI", "CLAN NOT FOLLOWED"),
      removed ? tr(i, "\u0110\xE3 d\u1EEBng theo d\xF5i bang h\u1ED9i ", "Stopped following clan ") + decodeURIComponent(tag) : tr(i, "M\xE1y ch\u1EE7 n\xE0y ch\u01B0a theo d\xF5i bang h\u1ED9i \u0111\xF3.", "This server was not following that clan."),
      { thumbnail: COC_APP_ICON2, color: removed ? 5090681 : 14067791 }
    )]);
  }
  if (name === "thong_tin_bang_hoi") {
    return renderUnifiedIdLookupReport(env, i, getOption(i, "ma"), 0, ctx);
  }
  if (name === "thanh_vien_bang_hoi") {
    const clan = await resolveClanInput(env, getOption(i, "ma"), i);
    return renderClanMembersPage(clan, i, env, 0);
  }
  if (name === "chien_tranh_bang_hoi") {
    const clan = await resolveClanInput(env, getOption(i, "ma"), i);
    const war = await cocApi(env, "/clans/" + tagPath(clan.tag) + "/currentwar");
    const back = [{ type: 1, components: [{
      type: 2,
      style: 2,
      custom_id: "coc_unified_report_page:" + clan.tag + ":0",
      label: tr(i, "Quay l\u1EA1i h\u1ED3 s\u01A1 h\u1ED9i", "Back to clan overview"),
      emoji: { name: "\u21A9\uFE0F" }
    }] }];
    if (war?.state === "notInWar") return responseMessage(
      tr(i, "Bang h\u1ED9i hi\u1EC7n kh\xF4ng tham gia chi\u1EBFn tranh.", "This clan is not currently at war."),
      back,
      i
    );
    if (!war?.clan) return responseMessage(
      tr(i, "Ch\u01B0a c\xF3 d\u1EEF li\u1EC7u chi\u1EBFn tranh \u0111\u01B0\u1EE3c c\xF4ng khai.", "No public war data is available."),
      back,
      i
    );
    return COC_API_VIEWS.renderWarDetails(
      war,
      i,
      tr(i, "CHI\u1EBEN TRANH HI\u1EC6N T\u1EA0I", "CURRENT WAR"),
      clan.tag,
      0,
      { kind: "current", clanTag: clan.tag }
    );
  }
  if (name === "lich_su_chien_tranh") {
    return renderClanWarLog(env, i, getOption(i, "ma"));
  }
  if (name === "thu_do_bang_hoi") {
    const clan = await resolveClanInput(env, getOption(i, "ma"), i);
    const params = new URLSearchParams({ limit: "10" });
    const cursorState = i.raidSeasonCursor;
    const cursor = normalizeRaidCursor(cursorState?.cursor);
    const direction = String(cursorState?.direction || "");
    const validCursorState = cursor && ["after", "before"].includes(direction) ? { direction, cursor } : null;
    if (validCursorState) params.set(validCursorState.direction, validCursorState.cursor);
    const result = await cocApi(env, "/clans/" + tagPath(clan.tag) + "/capitalraidseasons?" + params.toString());
    const backCustomId = isSafeBackCustomId(i.raidBackCustomId) ? i.raidBackCustomId : "";
    return COC_API_VIEWS.renderRaidReport(
      Array.isArray(result?.items) ? result.items : [],
      clan,
      i,
      0,
      0,
      backCustomId,
      result?.paging?.cursors || {},
      validCursorState
    );
  }
  if (name === "thong_tin_nguoi_choi") {
    return renderUnifiedIdLookupReport(env, i, getOption(i, "ma"), 0, ctx);
  }
  if (name === "theo_doi_nguoi_choi") {
    if (!i.guild_id || !i.channel_id) return reply(tr(i, "Ch\u1EE9c n\u0103ng n\xE0y ch\u1EC9 d\xF9ng trong k\xEAnh m\xE1y ch\u1EE7 Discord.", "This feature is only available in a Discord server channel."));
    const player = await resolvePlayerInput(env, getOption(i, "ma"), i);
    const result = await env.BOT_GATEWAY.getByName("primary").trackPlayer(i.guild_id, i.channel_id, player, i.locale || i.guild_locale || "vi", trackingActorFromInteraction(i));
    return responseEmbeds(i, [makeEmbed(
      i,
      tr(i, "\u0110\xC3 B\u1EACT THEO D\xD5I NG\u01AF\u1EDCI CH\u01A0I", "PLAYER TRACKING ENABLED"),
      String(player.name || player.tag) + " \u2022 " + player.tag,
      { thumbnail: COC_APP_ICON2, color: 5090681, fields: [
        { name: tr(i, "NH\xC0 CH\xCDNH", "TOWN HALL"), value: fmt2(player.townHallLevel), inline: true },
        { name: tr(i, "C\xDAP", "TROPHIES"), value: fmt2(player.trophies), inline: true },
        { name: tr(i, "L\u01AFU \xDD", "NOTE"), value: tr(i, "Hồ sơ hiện tại được lưu làm mốc ban đầu; bot kiểm tra định kỳ. DM chỉ nhận những nhóm bạn bật trong /coc → danh sách theo dõi → cài đặt thông báo DM; kênh chung chủ bot nhận tất cả.", "The current profile is saved as the baseline; the bot polls periodically. Your DM receives only categories enabled in /coc > tracked list > DM alert settings; the owner shared channel receives all changes."), inline: false }
      ] }
    )]);
  }
  if (name === "bo_theo_doi_nguoi_choi") {
    if (!i.guild_id) return reply(tr(i, "Ch\u1EE9c n\u0103ng n\xE0y ch\u1EC9 d\xF9ng trong m\xE1y ch\u1EE7 Discord.", "This feature is only available inside a Discord server."));
    const tag = normalizePlayerTag(getOption(i, "ma"));
    if (!tag) return reply(tr(i, "Player Tag kh\xF4ng h\u1EE3p l\u1EC7.", "Invalid Player Tag."));
    const removed = await env.BOT_GATEWAY.getByName("primary").untrackPlayer(i.guild_id, tag, interactionUserId(i));
    return responseEmbeds(i, [makeEmbed(
      i,
      removed ? tr(i, "\u0110\xC3 D\u1EEANG THEO D\xD5I", "FOLLOWING STOPPED") : tr(i, "CH\u01AFA THEO D\xD5I NG\u01AF\u1EDCI CH\u01A0I", "PLAYER NOT TRACKED"),
      removed ? tr(i, "\u0110\xE3 d\u1EEBng theo d\xF5i ", "Stopped following ") + tag + tr(i, ". L\u1ECBch s\u1EED thay \u0111\u1ED5i \u0111\u01B0\u1EE3c gi\u1EEF l\u1EA1i.", ". Change history was retained.") : tr(i, "M\xE1y ch\u1EE7 n\xE0y ch\u01B0a theo d\xF5i ng\u01B0\u1EDDi ch\u01A1i \u0111\xF3.", "This server was not following that player."),
      { thumbnail: COC_APP_ICON2, color: removed ? 5090681 : 14067791 }
    )]);
  }
  if (name === "nhom_chien_tranh_lien_mua_giai") {
    const clan = await resolveClanInput(env, getOption(i, "ma"), i);
    const parentBackId = isSafeBackCustomId(i.cwlBackCustomId) ? i.cwlBackCustomId : "coc_unified_report_page:" + clan.tag + ":0";
    const group = await cocApi(env, "/clans/" + tagPath(clan.tag) + "/currentwar/leaguegroup");
    const report = buildCwlGroupReport(group, clan.tag);
    if (!report.available) {
      const noGroup = report.state === "notInWar" || !report.clanCount;
      return responseMessage(
        noGroup ? tr(
          i,
          "Bang h\u1ED9i hi\u1EC7n ch\u01B0a c\xF3 nh\xF3m Chi\u1EBFn tranh Li\xEAn minh \u0111ang ho\u1EA1t \u0111\u1ED9ng.",
          "This clan has no active Clan War League group."
        ) : tr(
          i,
          "API ch\u01B0a tr\u1EA3 v\u1EC1 \u0111\u1EE7 d\u1EEF li\u1EC7u nh\xF3m CWL cho bang h\u1ED9i n\xE0y.",
          "The API has not returned enough CWL group data for this clan."
        ),
        [{ type: 1, components: [{
          type: 2,
          style: 2,
          custom_id: parentBackId,
          label: tr(i, "Quay l\u1EA1i h\u1ED3 s\u01A1 h\u1ED9i", "Back to clan overview"),
          emoji: { name: "\u21A9\uFE0F" }
        }] }],
        i
      );
    }
    const vi2 = isVietnamese4(i);
    const roundRows = [];
    const allWarOptions = report.allWarTags.map((entry) => ({
      label: clipText2("R" + entry.round + " \u2022 " + entry.warTag, 95),
      value: entry.warTag + "|" + clan.tag + "|" + entry.round,
      description: clipText2(
        tr(i, "V\xF2ng ", "Round ") + entry.round + " \u2022 " + entry.warTag,
        100
      )
    }));
    for (const round of report.rounds) {
      const roundLabel = tr(i, "V\xF2ng ", "Round ") + round.number;
      const tagLine = round.warTags.length ? round.warTags.join(" \u2022 ") : tr(i, "Ch\u01B0a c\xF3 m\xE3 tr\u1EADn chi\u1EBFn", "No War Tags yet");
      const tagSummary = roundLabel + " \u2022 " + tr(i, "M\xE3 tr\u1EADn chi\u1EBFn: ", "War Tags: ") + tagLine + (round.placeholders ? " \u2022 " + tr(i, "Ch\u1EDD t\u1EA1o tr\u1EADn: ", "Pending: ") + round.placeholders : "") + (round.invalidWarTags ? " \u2022 " + tr(i, "M\xE3 kh\xF4ng h\u1EE3p l\u1EC7: ", "Invalid tags: ") + round.invalidWarTags : "");
      if (!round.warTags.length) {
        roundRows.push(tagSummary + " \u2022 " + tr(i, "Tr\u1EADn ch\u01B0a \u0111\u01B0\u1EE3c t\u1EA1o ho\u1EB7c ch\u01B0a c\xF4ng khai.", "Wars have not been created or published yet."));
        continue;
      }
      let ownMatch = null;
      let lastFetchError = null;
      for (let offset = 0; offset < round.warTags.length && !ownMatch; offset += 4) {
        const batch = round.warTags.slice(offset, offset + 4);
        const fetched = await Promise.all(batch.map(async (warTag2) => {
          try {
            const war = await cocApi(env, "/clanwarleagues/wars/" + tagPath(warTag2));
            const match2 = buildCwlWarReport(war, warTag2, clan.tag);
            return match2.available ? { warTag: warTag2, war, match: match2 } : null;
          } catch (error) {
            return { warTag: warTag2, error };
          }
        }));
        ownMatch = fetched.find((item) => item?.match) || null;
        lastFetchError = fetched.find((item) => item?.error)?.error || lastFetchError;
      }
      if (!ownMatch) {
        let reason = tr(
          i,
          "Kh\xF4ng x\xE1c \u0111\u1ECBnh \u0111\u01B0\u1EE3c tr\u1EADn c\u1EE7a bang h\u1ED9i trong v\xF2ng n\xE0y.",
          "Could not identify this clan's match in this round."
        );
        const errorText = String(lastFetchError?.message || lastFetchError || "");
        if (/\(403\)|forbidden|access denied|từ chối quyền/i.test(errorText)) {
          reason = tr(
            i,
            "API t\u1EEB ch\u1ED1i quy\u1EC1n xem m\u1ED9t ho\u1EB7c nhi\u1EC1u tr\u1EADn c\u1EE7a v\xF2ng n\xE0y.",
            "The API denied access to one or more wars in this round."
          );
        } else if (/\(404\)|not found|không tìm thấy/i.test(errorText)) {
          reason = tr(
            i,
            "M\u1ED9t ho\u1EB7c nhi\u1EC1u m\xE3 tr\u1EADn chi\u1EBFn ch\u01B0a c\xF3 d\u1EEF li\u1EC7u c\xF4ng khai.",
            "One or more War Tags do not have public match data yet."
          );
        } else if (/\(429\)|rate limit|giới hạn/i.test(errorText)) {
          reason = tr(
            i,
            "API \u0111ang gi\u1EDBi h\u1EA1n y\xEAu c\u1EA7u; ch\u01B0a th\u1EC3 x\xE1c \u0111\u1ECBnh tr\u1EADn c\u1EE7a h\u1ED9i.",
            "The API rate limit prevented identifying this clan's match."
          );
        } else if (lastFetchError) {
          reason = tr(
            i,
            "T\u1EA1m th\u1EDDi kh\xF4ng th\u1EC3 t\u1EA3i chi ti\u1EBFt c\xE1c tr\u1EADn trong v\xF2ng n\xE0y.",
            "Match details for this round are temporarily unavailable."
          );
        }
        roundRows.push(tagSummary + " \u2022 " + reason);
        continue;
      }
      const { warTag, match } = ownMatch;
      const ownStars = match.clan?.stars;
      const otherStars = match.opponent?.stars;
      const ownDestruction = match.clan?.destructionPercentage;
      const otherDestruction = match.opponent?.destructionPercentage;
      const finished = match.state === "warEnded";
      const resultText = match.result ? translateWarResult(match.result, i) : finished ? tr(i, "Ch\u01B0a \u0111\u1EE7 d\u1EEF li\u1EC7u k\u1EBFt qu\u1EA3", "Result data incomplete") : translateWarState(match.state, i);
      const scoreText = ownStars === null || otherStars === null ? tr(i, "Ch\u01B0a c\xF3 t\u1EF7 s\u1ED1 \u0111\u1EA7y \u0111\u1EE7", "Score unavailable") : ownStars + "\u2605/" + fmt2(ownDestruction) + "% - " + otherStars + "\u2605/" + fmt2(otherDestruction) + "%";
      roundRows.push(
        tagSummary + "\n   " + String(match.opponent?.name || (vi2 ? "\u0110\u1ED1i th\u1EE7" : "Opponent")) + " " + String(match.opponent?.tag || "") + " \u2022 " + resultText + " \u2022 " + scoreText + " \u2022 " + translateWarState(match.state, i) + " \u2022 " + tr(i, "M\xE3 tr\u1EADn chi\u1EBFn c\u1EE7a bang h\u1ED9i: ", "Your clan's War Tag: ") + warTag
      );
    }
    const clanEmbeds = report.clans.slice(0, 8).map((entry, index) => {
      const halls = Object.entries(entry.townHallCounts).sort((a, b) => Number(b[0]) - Number(a[0])).map(([level, count]) => "TH" + level + " \xD7" + count).join(" \u2022 ");
      return makeEmbed(
        i,
        index + 1 + ". " + entry.name,
        String(entry.tag || "\u2014"),
        {
          thumbnail: entry.badgeUrl || COC_APP_ICON2,
          author: {
            name: tr(i, "C\xC1C HỘI TRONG NH\xD3M", "CLANS IN GROUP")
          },
          fields: [
            {
              name: tr(i, "C\u1EA4P \u0110\u1ED8", "CLAN LEVEL"),
              value: fmt2(entry.clanLevel),
              inline: true
            },
            {
              name: tr(i, "\u0110I\u1EC2M HỘI", "CLAN POINTS"),
              value: fmt2(entry.clanPoints),
              inline: true
            },
            {
              name: tr(i, "TH\xC0NH VI\xCAN \u0110\u0102NG K\xDD", "REGISTERED MEMBERS"),
              value: entry.memberCount === null ? tr(i, "Ch\u01B0a c\xF3 d\u1EEF li\u1EC7u", "Unavailable") : String(entry.memberCount),
              inline: true
            },
            {
              name: tr(i, "PH\xC2N B\u1ED0 NH\xC0 CH\xCDNH", "TOWN HALL DISTRIBUTION"),
              value: halls || "\u2014",
              inline: false
            }
          ]
        }
      );
    });
    const omittedClanCount = Math.max(0, report.clanCount - clanEmbeds.length);
    const roundNote = tr(
      i,
      "Nh\xF3m hi\u1EC7n t\u1EA1i \u2022 " + report.clanCount + " bang h\u1ED9i \u2022 " + report.roundCount + " v\xF2ng \u2022 " + report.warTagCount + " m\xE3 tr\u1EADn chi\u1EBFn h\u1EE3p l\u1EC7" + (report.placeholderCount ? " \u2022 " + report.placeholderCount + " \xF4 \u0111ang ch\u1EDD" : ""),
      "Current group \u2022 " + report.clanCount + " clans \u2022 " + report.roundCount + " rounds \u2022 " + report.warTagCount + (vi2 ? " m\xE3 War h\u1EE3p l\u1EC7" : " valid War Tags") + (report.placeholderCount ? " \u2022 " + report.placeholderCount + " pending slots" : "") + (report.warTagCount > 100 ? " \u2022 " + tr(i, "Ch\u1EC9 100 m\xE3 tr\u1EADn chi\u1EBFn \u0111\u1EA7u \u0111\u01B0\u1EE3c \u0111\u01B0a v\xE0o danh s\xE1ch ch\u1ECDn.", "Only the first 100 War Tags are selectable.") : "")
    );
    const embeds = [
      makeEmbed(
        i,
        tr(i, "NH\xD3M CHI\u1EBEN TRANH LI\xCAN MINH", "CLAN WAR LEAGUE GROUP"),
        (vi2 ? "Bang h\u1ED9i: " : "Clan: ") + clan.name + " \u2022 " + clan.tag + "\n" + (vi2 ? "M\xF9a gi\u1EA3i: " : "Season: ") + fmt2(report.season) + "\n" + (vi2 ? "Tr\u1EA1ng th\xE1i: " : "Status: ") + translateWarState(report.state, i) + "\n" + roundNote + "\n\n" + (vi2 ? "K\u1EBET QU\u1EA2 T\u1EEANG V\xD2NG:\n" : "ROUND-BY-ROUND RESULTS:\n") + (roundRows.join("\n") || "\u2014") + (omittedClanCount ? "\n" + tr(i, "Kh\xF4ng hi\u1EC3n th\u1ECB ", "Not displayed: ") + omittedClanCount + tr(i, " bang h\u1ED9i v\u01B0\u1EE3t gi\u1EDBi h\u1EA1n c\u1EE7a trang.", " clans beyond the page limit.") : ""),
        { thumbnail: clanBadge(clan) || COC_APP_ICON2 }
      ),
      ...clanEmbeds,
      makeEmbed(
        i,
        tr(i, "M\xD9A GI\u1EA2I & PH\u1EA0M VI D\u1EEE LI\u1EC6U", "SEASON & DATA SCOPE"),
        tr(
          i,
          "M\xF9a CWL: " + fmt2(report.season) + ". API hi\u1EC7n ch\u1EC9 tr\u1EA3 v\u1EC1 nh\xF3m CWL hi\u1EC7n h\xE0nh, c\xE1c v\xF2ng v\xE0 m\xE3 tr\u1EADn chi\u1EBFn c\u1EE7a nh\xF3m; kh\xF4ng c\xF3 endpoint c\xF4ng khai ri\xEAng \u0111\u1EC3 tra c\u1EE9u danh s\xE1ch nh\xF3m CWL c\u1EE7a m\xF9a c\u0169.",
          "CWL season: " + fmt2(report.season) + ". The current-group endpoint returns the active/current group, its rounds and War Tags; the public API does not provide a separate endpoint for listing archived CWL groups from previous seasons."
        ),
        { thumbnail: COC_APP_ICON2 }
      )
    ];
    const components = [];
    const selectableWarOptions = allWarOptions.slice(0, 100);
    for (let offset = 0, pickerPage = 0; offset < selectableWarOptions.length; offset += 25, pickerPage++) {
      const options = selectableWarOptions.slice(offset, offset + 25);
      components.push({
        type: 1,
        components: [{
          type: 3,
          custom_id: appendBackCustomId("coc_cwl_war_pick:" + pickerPage, parentBackId, clan.tag),
          placeholder: tr(
            i,
            "Ch\u1ECDn m\xE3 tr\u1EADn chi\u1EBFn (" + (offset + 1) + "-" + Math.min(offset + 25, selectableWarOptions.length) + ")",
            "Select War Tag (" + (offset + 1) + "-" + Math.min(offset + 25, selectableWarOptions.length) + ")"
          ),
          min_values: 1,
          max_values: 1,
          options
        }]
      });
    }
    components.push({ type: 1, components: [{
      type: 2,
      style: 2,
      custom_id: parentBackId,
      label: tr(i, "Quay l\u1EA1i h\u1ED3 s\u01A1 h\u1ED9i", "Back to clan overview"),
      emoji: { name: "\u21A9\uFE0F" }
    }] });
    return responseEmbeds(i, embeds, components);
  }
  if (name === "chi_tiet_tran_lien_mua_giai") {
    return renderCwlWarPage(String(getOption(i, "ma") || ""), i, env, 0);
  }
  return reply(tr(i, "Kh\xF4ng t\xECm th\u1EA5y ch\u1EE9c n\u0103ng. D\xF9ng /coc \u0111\u1EC3 m\u1EDF b\u1EA3ng \u0111i\u1EC1u khi\u1EC3n.", "Function not found. Use /coc to open the dashboard."));
}
__name(handleCommand, "handleCommand");
var DiscordGateway = class extends DurableObject {
  static {
    __name(this, "DiscordGateway");
  }
  constructor(ctx, env) {
    super(ctx, env);
    this.ws = null;
    this.busy = false;
    this.fatal = false;
    this.seq = null;
    this.session = null;
    this.guilds = /* @__PURE__ */ new Set();
    this.heartbeatTimer = null;
    this.retryTimer = null;
    this.interval = 45e3;
    this.waitAck = false;
    this.workerMetricsPromise = null;
    this.storageMetricsPromise = null;
    this.status = { state: "starting", online: false, guildCount: 0 };
    ctx.blockConcurrencyWhile(async () => {
      this.status = await ctx.storage.get("status") || this.status;
      this.session = await ctx.storage.get("session") || null;
      this.seq = this.session?.seq ?? null;
      this.guilds = new Set(await ctx.storage.get("guilds") || []);
    });
  }
  async save(patch) {
    const now = Date.now();
    this.status = { ...this.status, ...patch, updatedAt: now };
    if (Object.prototype.hasOwnProperty.call(patch, "error")) {
      if (String(patch.error || "")) this.status.errorAt = now;
      else delete this.status.errorAt;
    }
    if (patch.state === "online" && !Object.prototype.hasOwnProperty.call(patch, "error")) {
      delete this.status.error;
      delete this.status.errorAt;
    }
    await this.ctx.storage.put("status", this.status);
  }
  async getStatus() {
    return { ...this.status, online: Boolean(this.ws && this.ws.readyState === WebSocket.OPEN && this.status.state === "online") };
  }
  async getDiagnosticsSnapshot() {
    const marker = this.env.DISCORD_APPLICATION_ID + ":coc-only-slash-v2";
    const [gatewayStatus, apiCheck, scheduledTasks, registration] = await Promise.all([
      this.getStatus(),
      this.getCocApiCheck(),
      this.ctx.storage.get("scheduled_tasks"),
      this.ctx.storage.get("commands_registration")
    ]);
    const tasks = {};
    const source = scheduledTasks && typeof scheduledTasks === "object" && !Array.isArray(scheduledTasks) ? scheduledTasks : {};
    for (const name of DIAGNOSTIC_TASK_NAMES) {
      const task = source[name];
      if (!task || typeof task !== "object" || Array.isArray(task)) continue;
      tasks[name] = {
        state: ["ok", "warning", "error"].includes(task.state) ? task.state : "pending",
        startedAt: Number(task.startedAt) || 0,
        finishedAt: Number(task.finishedAt) || 0,
        durationMs: Number(task.durationMs),
        error: String(task.error || "").slice(0, 180)
      };
    }
    return {
      gatewayStatus,
      apiCheck,
      scheduledTasks: tasks,
      commandsRegistered: Boolean(registration && registration === marker),
      storageCheckedAt: Date.now()
    };
  }
  async cleanupUserActivityRetentionBatch() {
    return this.withUserStorageLock(() => runUserActivityRetentionBatch(this.ctx.storage));
  }
  async cleanupStorageRetention() {
    return this.withUserStorageLock(() => runStorageRetentionCleanup(this.ctx.storage));
  }
  async prepareResourceAlertBatch(metrics) {
    return this.withUserStorageLock(async () => {
      const previous = await this.ctx.storage.get("resource_alert_state");
      const prepared = prepareResourceAlertBatch(previous, metrics);
      if (prepared.changed) {
        await this.ctx.storage.put("resource_alert_state", prepared.state);
      }
      return prepared.batch;
    });
  }
  async completeResourceAlertBatch(batchId, sent) {
    return this.withUserStorageLock(async () => {
      const previous = await this.ctx.storage.get("resource_alert_state");
      const completed = completeResourceAlertBatch(previous, batchId, sent);
      await this.ctx.storage.put("resource_alert_state", completed.state);
      return completed.completed;
    });
  }
  async recordScheduledTask(input) {
    const name = String(input?.name || "");
    if (!DIAGNOSTIC_TASK_NAMES.includes(name)) return null;
    const state = ["ok", "warning", "error"].includes(String(input?.state || "")) ? String(input.state) : "error";
    const startedAt = Number(input?.startedAt);
    const finishedAt = Number(input?.finishedAt);
    const start = Number.isFinite(startedAt) && startedAt > 0 ? startedAt : Date.now();
    const finish = Number.isFinite(finishedAt) && finishedAt >= start ? finishedAt : Date.now();
    const duration = Number(input?.durationMs);
    const entry = {
      state,
      startedAt: start,
      finishedAt: finish,
      durationMs: Number.isFinite(duration) && duration >= 0 ? Math.min(6e5, Math.floor(duration)) : Math.min(6e5, finish - start),
      error: String(input?.error || "").replace(/(?:Bearer\s+|(?:token|authorization)\s*[:=]\s*)[^\s,"]+/gi, "[REDACTED]").slice(0, 180)
    };
    return this.withUserStorageLock(async () => {
      const stored = await this.ctx.storage.get("scheduled_tasks");
      const tasks = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
      tasks[name] = entry;
      await this.ctx.storage.put("scheduled_tasks", tasks);
      return entry;
    });
  }
  async withUserStorageLock(operation) {
    const previous = this.userStorageQueue || Promise.resolve();
    let release;
    this.userStorageQueue = new Promise((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }
  async recordUserActivity(input) {
    return recordUserActivityStorage(
      this.ctx.storage,
      input,
      (operation) => this.withUserStorageLock(operation)
    );
  }
  async getDailyActivityMetrics(day) {
    return readDailyActivityMetrics(this.ctx.storage, day);
  }
  async recordApiMetric(input) {
    try {
      return await recordApiMetricStorage(
        this.ctx.storage,
        input,
        (operation) => this.withUserStorageLock(operation)
      );
    } catch {
      return null;
    }
  }
  async getApiMetricsSummary(days = 7) {
    return readApiMetricsSummary(this.ctx.storage, days);
  }
  async recordCocMetric(input) {
    try {
      return await recordCocMetricStorage(
        this.ctx.storage,
        input,
        (operation) => this.withUserStorageLock(operation)
      );
    } catch {
      console.error("BOT-COC-LIO CoC metrics storage unavailable");
      return null;
    }
  }
  async getDailyCocMetrics(day) {
    return readDailyCocMetrics(this.ctx.storage, day);
  }
  async getWorkerAnalyticsMetrics() {
    const apiToken = String(this.env.CLOUDFLARE_ANALYTICS_TOKEN || "");
    const accountTag = String(this.env.CLOUDFLARE_ACCOUNT_TAG || "");
    if (!apiToken || !accountTag) {
      return queryCloudflareWorkerMetrics({
        accountTag,
        apiToken,
        scriptName: this.env.CLOUDFLARE_WORKER_SCRIPT_NAME || "bot-coc-lio"
      });
    }
    const now = Date.now();
    const cached = await this.ctx.storage.get("worker_metrics_cache");
    if (cached?.data && Number(cached.expiresAt) > now) {
      return { ...cached.data, cached: true, cacheExpiresAt: Number(cached.expiresAt) };
    }
    if (this.workerMetricsPromise) return this.workerMetricsPromise;
    this.workerMetricsPromise = (async () => {
      const result = await queryCloudflareWorkerMetrics({
        accountTag,
        apiToken,
        scriptName: this.env.CLOUDFLARE_WORKER_SCRIPT_NAME || "bot-coc-lio",
        now
      });
      const cacheDuration = result.status === "ok" || result.status === "no_data" ? 15 * 60 * 1e3 : 5 * 60 * 1e3;
      const expiresAt = Date.now() + cacheDuration;
      await this.ctx.storage.put("worker_metrics_cache", { data: result, expiresAt });
      return { ...result, cached: false, cacheExpiresAt: expiresAt };
    })();
    try {
      return await this.workerMetricsPromise;
    } finally {
      this.workerMetricsPromise = null;
    }
  }
  async getDurableObjectStorageMetrics() {
    const config = {
      accountTag: String(this.env.CLOUDFLARE_ACCOUNT_TAG || ""),
      apiToken: String(this.env.CLOUDFLARE_ANALYTICS_TOKEN || ""),
      namespaceId: String(this.env.CLOUDFLARE_DO_NAMESPACE_ID || ""),
      className: this.env.CLOUDFLARE_DO_CLASS_NAME || "DiscordGateway",
      storageLimitBytes: this.env.CLOUDFLARE_DO_STORAGE_LIMIT_BYTES
    };
    const withExactPrimarySize = /* @__PURE__ */ __name((metrics) => {
      let databaseSize = null;
      try {
        databaseSize = this.ctx.storage.sql?.databaseSize;
      } catch {
      }
      return applyExactPrimaryDatabaseSizeFallback(metrics, databaseSize);
    }, "withExactPrimarySize");
    if (!config.apiToken || !config.accountTag || !config.namespaceId) {
      const metrics = await queryCloudflareDurableObjectStorageMetrics(config);
      return withExactPrimarySize(metrics);
    }
    const now = Date.now();
    const cached = await this.ctx.storage.get("do_storage_metrics_cache");
    if (cached?.data && Number(cached.expiresAt) > now) {
      return withExactPrimarySize({ ...cached.data, cached: true, cacheExpiresAt: Number(cached.expiresAt) });
    }
    if (this.storageMetricsPromise) return this.storageMetricsPromise;
    this.storageMetricsPromise = (async () => {
      const result = await queryCloudflareDurableObjectStorageMetrics({ ...config, now });
      const cacheDuration = ["ok", "partial", "no_data"].includes(result.status) ? 15 * 60 * 1e3 : 5 * 60 * 1e3;
      const expiresAt = Date.now() + cacheDuration;
      try {
        await this.ctx.storage.put("do_storage_metrics_cache", { data: result, expiresAt });
      } catch (error) {
        console.error(
          "BOT-COC-LIO storage metrics cache write failed:",
          String(error?.message || error).slice(0, 120)
        );
      }
      return withExactPrimarySize({ ...result, cached: false, cacheExpiresAt: expiresAt });
    })();
    try {
      return await this.storageMetricsPromise;
    } finally {
      this.storageMetricsPromise = null;
    }
  }
  async getUserActivityPage(page = 0, pageSize = 20) {
    const meta = await this.withUserStorageLock(() => ensureUserActivityIndex(this.ctx.storage));
    const safePageSize = Math.max(1, Math.min(20, Number(pageSize) || 20));
    const totalPages = Math.max(1, Math.ceil(meta.totalUsers / safePageSize));
    const currentPage = Math.max(0, Math.min(totalPages - 1, Math.floor(Number(page) || 0)));
    const offset = currentPage * safePageSize;
    const items = [];
    let activeIndex = 0;
    pages: for (let indexPage = 0; indexPage < meta.pageCount; indexPage++) {
      const ids = await readUserActivityIndexPage(this.ctx.storage, indexPage, meta);
      for (let pageOffset = 0; pageOffset < ids.length; pageOffset += 100) {
        const selected = ids.slice(pageOffset, pageOffset + 100);
        const keys = selected.map((id) => 'user_activity:' + id);
        const profiles = keys.length ? await this.ctx.storage.get(keys) : new Map();
        for (const key of keys) {
          const profile = profiles.get(key);
          if (!profile) continue;
          if (activeIndex >= offset && items.length < safePageSize) items.push(profile);
          activeIndex++;
          if (activeIndex >= offset + safePageSize) break pages;
        }
      }
    }
    return { items, page: currentPage, pageSize: safePageSize, totalUsers: meta.totalUsers, totalPages };
  }
  async getUserActivitySummary() {
    const meta = await this.withUserStorageLock(() => ensureUserActivityIndex(this.ctx.storage));
    const profiles = [];
    for (let page = 0; page < meta.pageCount; page++) {
      const ids = await readUserActivityIndexPage(this.ctx.storage, page, meta);
      for (let offset = 0; offset < ids.length; offset += 100) {
        const keys = ids.slice(offset, offset + 100).map((id) => "user_activity:" + id);
        const values = keys.length ? await this.ctx.storage.get(keys) : /* @__PURE__ */ new Map();
        for (const key of keys) {
          const profile = values.get(key);
          if (profile) profiles.push(profile);
        }
      }
    }
    return buildUserActivitySummary(profiles);
  }
  async prepareLegacyUserActivityIndexForRollback() {
    return this.withUserStorageLock(
      () => restoreLegacyUserActivityIndex(this.ctx.storage)
    );
  }
  async getUserAudit(userId) {
    const id = String(userId || "");
    if (!/^\d{16,22}$/.test(id)) return null;
    const profile = await this.ctx.storage.get("user_activity:" + id);
    return { profile: profile || null };
  }
  async getSearchHistory(userId) {
    return readSearchHistory(this.ctx.storage, userId);
  }
  async saveSearchHistory(input) {
    return writeSearchHistory(this.ctx.storage, input, (operation) => this.withUserStorageLock(operation));
  }
  async removeSearchHistory(userId, itemKey2) {
    return removeSearchHistory(this.ctx.storage, userId, itemKey2, (operation) => this.withUserStorageLock(operation));
  }
  async clearSearchHistory(userId) {
    return clearSearchHistory(this.ctx.storage, userId, (operation) => this.withUserStorageLock(operation));
  }
  async ensure() {
    if (!this.env.DISCORD_BOT_TOKEN) {
      await this.save({ state: "missing_secrets", online: false });
      return this.getStatus();
    }
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(this.env.DISCORD_BOT_TOKEN));
    const fingerprint = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
    const previousFingerprint = await this.ctx.storage.get("token_fingerprint");
    if (previousFingerprint !== fingerprint) {
      this.fatal = false;
      await this.ctx.storage.put("token_fingerprint", fingerprint);
    }
    if (this.fatal || this.busy || this.ws && this.ws.readyState < WebSocket.CLOSING) return this.getStatus();
    await this.connect();
    return this.getStatus();
  }
  async ensureGatewayConfig() {
    const currentIntents = Number(this.env.GATEWAY_INTENTS || 1);
    const previousIntents = await this.ctx.storage.get("gateway_intents");
    const resetMarker = "notification-only-guilds-intent-v2";
    const previousResetMarker = await this.ctx.storage.get("gateway_intents_reset_marker");
    if (previousIntents !== currentIntents || previousResetMarker !== resetMarker) {
      await this.ctx.storage.put("gateway_intents", currentIntents);
      await this.ctx.storage.put("gateway_intents_reset_marker", resetMarker);
      this.session = null;
      this.seq = null;
      await this.ctx.storage.delete("session");
      return await this.start();
    }
    return await this.ensure();
  }
  async start() {
    this.fatal = false;
    if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    const old = this.ws;
    this.ws = null;
    this.busy = false;
    if (old && old.readyState < WebSocket.CLOSING) {
      try {
        old.close(4e3, "manual reconnect");
      } catch {
      }
    }
    return this.ensure();
  }
  async connect() {
    if (this.busy || this.fatal) return;
    this.busy = true;
    await this.save({ state: "connecting", online: false });
    try {
      const url = new URL(this.session?.resume_url || GATEWAY);
      url.searchParams.set("v", "10");
      url.searchParams.set("encoding", "json");
      const ws = new WebSocket(url.toString());
      this.ws = ws;
      ws.addEventListener("open", () => {
        if (this.ws === ws) {
          this.busy = false;
          this.ctx.waitUntil(this.save({ state: "gateway_open" }));
        }
      });
      ws.addEventListener("message", (e) => {
        if (this.ws === ws) this.ctx.waitUntil(this.onMessage(e.data).catch((err) => this.save({ state: "message_error", error: String(err) })));
      });
      ws.addEventListener("close", (e) => this.ctx.waitUntil(this.onClose(ws, e.code, e.reason)));
      ws.addEventListener("error", () => {
        if (this.ws === ws) this.ctx.waitUntil(this.save({ state: "socket_error" }));
      });
    } catch (e) {
      this.busy = false;
      await this.save({ state: "connect_error", error: String(e) });
      this.retry(1e4);
    }
  }
  send(packet) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(packet));
  }
  setLocalizedPresence() {
    this.send({
      op: 3,
      d: {
        since: null,
        activities: [{ name: "/coc | BOT-COC-LIO", type: 0 }],
        status: "online",
        afk: false
      }
    });
  }
  heartbeat(ms) {
    if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer);
    this.heartbeatTimer = setTimeout(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      if (this.waitAck) {
        try {
          this.ws.close(4e3, "heartbeat timeout");
        } catch {
        }
        return;
      }
      this.waitAck = true;
      this.send({ op: 1, d: this.seq });
      this.heartbeat(this.interval);
    }, Math.max(100, ms));
  }
  async identify() {
    if (this.session?.id && this.session?.resume_url && this.seq !== null) {
      this.send({ op: 6, d: { token: this.env.DISCORD_BOT_TOKEN, session_id: this.session.id, seq: this.seq } });
      await this.save({ state: "resuming" });
    } else {
      this.send({ op: 2, d: { token: this.env.DISCORD_BOT_TOKEN, intents: Number(this.env.GATEWAY_INTENTS || 1), properties: { os: "cloudflare-workers", browser: "BOT-COC-LIO", device: "BOT-COC-LIO" }, presence: { status: "online", activities: [{ name: "/coc | BOT-COC-LIO", type: 0 }], afk: false } } });
      await this.save({ state: "identifying" });
    }
  }
  async onMessage(raw) {
    const p = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw));
    if (p.s !== null && p.s !== void 0) this.seq = p.s;
    if (p.op === 10) {
      this.interval = Number(p.d.heartbeat_interval) || 45e3;
      await this.save({ gatewayHeartbeatIntervalMs: this.interval });
      this.heartbeat(Math.floor(Math.random() * this.interval));
      await this.identify();
      return;
    }
    if (p.op === 1) {
      this.waitAck = false;
      this.send({ op: 1, d: this.seq });
      this.waitAck = true;
      return;
    }
    if (p.op === 11) {
      this.waitAck = false;
      await this.save({ lastAckAt: Date.now() });
      return;
    }
    if (p.op === 7) {
      try {
        this.ws?.close(4e3, "reconnect requested");
      } catch {
      }
      return;
    }
    if (p.op === 9) {
      if (!p.d) {
        this.session = null;
        this.seq = null;
        await this.ctx.storage.delete("session");
      }
      try {
        this.ws?.close(4e3, "invalid session");
      } catch {
      }
      return;
    }
    if (p.op !== 0) return;
    if (p.t === "READY") {
      this.session = { id: p.d.session_id, resume_url: p.d.resume_gateway_url || GATEWAY, seq: this.seq };
      this.guilds = new Set((p.d.guilds || []).map((g) => g.id));
      await this.ctx.storage.put("session", this.session);
      await this.ctx.storage.put("guilds", [...this.guilds]);
      await this.save({ state: "online", online: true, username: p.d.user?.username, guildCount: this.guilds.size, lastReadyAt: Date.now() });
      this.setLocalizedPresence();
    } else if (p.t === "RESUMED") {
      await this.save({ state: "online", online: true });
      this.setLocalizedPresence();
    } else if (p.t === "GUILD_CREATE") {
      if (p.d?.id) this.guilds.add(p.d.id);
      await this.ctx.storage.put("guilds", [...this.guilds]);
      await this.save({ guildCount: this.guilds.size });
    } else if (p.t === "GUILD_DELETE") {
      if (p.d?.id && !p.d.unavailable) this.guilds.delete(p.d.id);
      await this.ctx.storage.put("guilds", [...this.guilds]);
      await this.save({ guildCount: this.guilds.size });
    }
    if (this.session) {
      this.session = { ...this.session, seq: this.seq };
      await this.ctx.storage.put("session", this.session);
    }
  }
  async onClose(ws, code, reason) {
    if (this.ws !== ws) return;
    this.ws = null;
    this.busy = false;
    this.waitAck = false;
    if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer);
    if (code === 4004) {
      this.fatal = true;
      await this.save({ state: "configuration_error", online: false, error: "Discord t\u1EEB ch\u1ED1i m\xE3 truy c\u1EADp c\u1EE7a bot (4004). H\xE3y c\u1EADp nh\u1EADt kh\xF3a bot trong ph\u1EA7n b\u1EA3o m\u1EADt c\u1EE7a h\u1EC7 th\u1ED1ng." });
      return;
    }
    if ([4010, 4011, 4012, 4013, 4014].includes(code)) {
      const reason2 = code === 4014 ? "Discord \u0111\xF3ng k\u1EBFt n\u1ED1i do quy\u1EC1n nh\u1EADn s\u1EF1 ki\u1EC7n \u0111\u1EB7c quy\u1EC1n ch\u01B0a \u0111\u01B0\u1EE3c b\u1EADt ho\u1EB7c ch\u01B0a \u0111\u01B0\u1EE3c c\u1EA5p ph\xE9p. H\xE3y ki\u1EC3m tra ph\u1EA7n Bot trong trang qu\u1EA3n l\xFD \u1EE9ng d\u1EE5ng." : "Discord \u0111\xF3ng k\u1EBFt n\u1ED1i v\u1EDBi m\xE3 " + code + ". C\u1EA7n ki\u1EC3m tra c\u1EA5u h\xECnh k\u1EBFt n\u1ED1i c\u1EE7a bot.";
      await this.save({ state: "configuration_error", online: false, error: reason2 });
      this.retry(6e4);
      return;
    }
    if ([4007, 4009].includes(code)) {
      this.session = null;
      this.seq = null;
      await this.ctx.storage.delete("session");
    }
    await this.save({ state: "reconnecting", online: false, error: reason || String(code) });
    this.retry(5e3);
  }
  retry(ms) {
    if (this.fatal) return;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.connect();
    }, ms);
  }
  async memberJoin(m) {
    const id = String(m?.user?.id || "");
    if (!/^\d{16,22}$/.test(id) || !this.env.WELCOME_CHANNEL_ID) return;
    const content = buildGuildMemberNotificationContent("join", id);
    if (!content) return;
    try {
      await discord(this.env, "/channels/" + this.env.WELCOME_CHANNEL_ID + "/messages", "POST", {
        content,
        allowed_mentions: { users: [id] }
      }, void 0, this);
    } catch (e) {
      await this.save({ welcomeError: String(e) });
    }
  }
  async memberLeave(m) {
    const id = String(m?.user?.id || "");
    if (!/^\d{16,22}$/.test(id) || !this.env.LOG_CHANNEL_ID) return;
    const content = buildGuildMemberNotificationContent("leave", id);
    if (!content) return;
    try {
      await discord(this.env, "/channels/" + this.env.LOG_CHANNEL_ID + "/messages", "POST", {
        content,
        allowed_mentions: { users: [id] }
      }, void 0, this);
    } catch {
    }
  }
  async changeNotificationEventId(input) {
    const payload = JSON.stringify({
      kind: String(input.kind || ""),
      guildId: String(input.guildId || ""),
      tag: String(input.tag || ""),
      previousLastPollAt: Number(input.previousLastPollAt || 0),
      previousSnapshot: input.previousSnapshot || {},
      nextSnapshot: input.nextSnapshot || {}
    });
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
    return Array.from(new Uint8Array(digest)).slice(0, 12).map((value) => value.toString(16).padStart(2, "0")).join("");
  }
  async queueChangeNotification(input) {
    const kind = String(input.kind || "");
    const guildId = String(input.guildId || "");
    const tag = String(input.tag || "");
    const channelId = String(input.channelId || "");
    const iconUrl = safeTrackingIconUrl(input.iconUrl);
    const historyKey = kind === "player" ? "tracked_player_history:" + guildId + ":" + tag : "tracked_clan_history:" + guildId + ":" + tag;
    if (!["player", "clan"].includes(kind) || !/^\d{16,22}$/.test(guildId) || !/^\d{16,22}$/.test(channelId) || (kind === "player" ? !normalizePlayerTag(tag) : !/^#[0289PYLQGRJCUV]{3,15}$/.test(tag))) {
      throw new Error("Invalid change-notification subscription.");
    }
    const now = Date.now();
    const eventId = await this.changeNotificationEventId(input);
    const outboxPrefix = "change_alert_outbox:";
    const storedHistory = await this.ctx.storage.get(historyKey);
    const history = kind === "player" ? pruneTrackedPlayerHistory(storedHistory, now) : pruneTrackedClanHistory(storedHistory, now);
    const previousEvent = history.find((item) => item?.eventId === eventId) || null;
    if (["delivered", "partial", "failed", "cancelled"].includes(String(previousEvent?.deliveryStatus || ""))) {
      return { queued: false, eventId };
    }
    const outboxKey = previousEvent?.outboxKey || outboxPrefix + String(now).padStart(13, "0") + ":" + eventId;
    const event = previousEvent || {
      eventId,
      outboxKey,
      detectedAt: now,
      content: String(input.content || "").slice(0, 1800),
      changes: Array.isArray(input.changes) ? input.changes.slice(0, 80) : [],
      iconUrl,
      deliveryStatus: "pending"
    };
    event.outboxKey = outboxKey;
    event.iconUrl = iconUrl || event.iconUrl || "";
    if (!previousEvent) history.push(event);
    await this.ctx.storage.put(
      historyKey,
      history.slice(-(kind === "player" ? MAX_TRACKED_PLAYER_HISTORY_ITEMS : MAX_TRACKED_CLAN_HISTORY_ITEMS))
    );
    const pending = await this.ctx.storage.get(outboxKey);
    let hasDeliveryTargets = false;
    if (!pending) {
      const subscribers = Array.isArray(input.subscribers) ? input.subscribers : [];
      const ownerChannelId = await this.getOwnerNotificationChannel();
      const targets = buildTrackingDeliveryTargets({
        subscribers,
        ownerChannelId,
        content: String(input.content || "").slice(0, 1800),
        guildId,
        kind,
        tag,
        iconUrl
      });
      hasDeliveryTargets = targets.length > 0;
      if (targets.length) {
      await this.ctx.storage.put(outboxKey, {
        version: 2,
        eventId,
        nonce: eventId,
        kind,
        guildId,
        tag,
        channelId,
        locale: String(input.locale || "vi").slice(0, 12),
        content: String(input.content || "").slice(0, 1800),
        changes: Array.isArray(input.changes) ? input.changes.slice(0, 80) : [],
        iconUrl,
        targets,
        historyKey,
        createdAt: Number(event.detectedAt || now),
        attempts: 0,
        state: "pending",
        nextAttemptAt: now,
        leaseUntil: 0
      });
      } else {
        event.deliveryStatus = "cancelled";
        await this.ctx.storage.put(
          historyKey,
          history.slice(-(kind === "player" ? MAX_TRACKED_PLAYER_HISTORY_ITEMS : MAX_TRACKED_CLAN_HISTORY_ITEMS))
        );
      }
    }
    return { queued: !pending && hasDeliveryTargets, eventId };
  }
  async flushChangeNotificationOutbox() {
    const outboxPrefix = "change_alert_outbox:";
    const cursorKey = "change_alert_outbox_cursor";
    const previousCursor = await this.ctx.storage.get(cursorKey);
    const options = { prefix: outboxPrefix, limit: 100 };
    if (typeof previousCursor === "string" && previousCursor.startsWith(outboxPrefix)) {
      options.startAfter = previousCursor;
    }
    let entries = await this.ctx.storage.list(options);
    if (entries.size === 0 && options.startAfter) {
      await this.ctx.storage.delete(cursorKey);
      entries = await this.ctx.storage.list({ prefix: outboxPrefix, limit: 100 });
    }
    let lastScannedKey = options.startAfter || "";
    let cursorBeforeLastScannedKey = options.startAfter || "";
    let stopInsideCurrentItem = false;
    let checked = 0;
    let delivered = 0;
    let failed = 0;
    let cancelled = 0;
    const updateHistoryStatus = /* @__PURE__ */ __name(async (item, status, deliveredAt = 0) => {
      const historyKey = String(item.historyKey || "");
      if (!/^(tracked_player_history|tracked_clan_history):\d{16,22}:#[0289PYLQGRJCUV]{3,15}$/.test(historyKey)) return;
      const current = await this.ctx.storage.get(historyKey);
      if (!Array.isArray(current)) return;
      let changed = false;
      const next = current.map((event) => {
        if (event?.eventId !== item.eventId) return event;
        changed = true;
        return {
          ...event,
          deliveryStatus: status,
          ...deliveredAt > 0 ? { deliveredAt } : {}
        };
      });
      if (changed) await this.ctx.storage.put(historyKey, next);
    }, "updateHistoryStatus");
    for (const [key, rawItem] of entries) {
      if (checked >= 20) break;
      cursorBeforeLastScannedKey = lastScannedKey;
      lastScannedKey = key;
      let item = rawItem && typeof rawItem === "object" ? rawItem : null;
      if (!item || !/^[a-f0-9]{24}$/.test(String(item.eventId || ""))) {
        await this.ctx.storage.delete(key);
        continue;
      }
      if (item.state === "delivered") {
        try {
          await updateHistoryStatus(item, item.deliveryResult || "delivered", Number(item.deliveredAt || Date.now()));
          await this.ctx.storage.delete(key);
          delivered++;
        } catch (error) {
          failed++;
          console.error("BOT-COC-LIO delivered alert finalization failed:", String(error?.message || error).slice(0, 160));
        }
        continue;
      }
      const now = Date.now();
      if (Number(item.nextAttemptAt || 0) > now || item.state === "sending" && Number(item.leaseUntil || 0) > now) continue;
      const guildId = String(item.guildId || "");
      const tag = String(item.tag || "");
      if (!/^\d{16,22}$/.test(guildId) || (item.kind === "player" ? !normalizePlayerTag(tag) : !/^#[0289PYLQGRJCUV]{3,15}$/.test(tag))) {
        failed++;
        await updateHistoryStatus(item, "cancelled");
        await this.ctx.storage.delete(key);
        continue;
      }
      let activeSubscription = null;
      if (item.kind === "player") {
        activeSubscription = await this.ctx.storage.get("tracked_player:" + guildId + ":" + tag);
      } else {
        const tracked = await this.ctx.storage.get("tracked_clans") || {};
        activeSubscription = tracked[guildId]?.[tag] || null;
      }
      const activeSubscribers = normalizeTrackingSubscribers(activeSubscription);
      let notificationChanges = Array.isArray(item.changes) ? item.changes : [];
      if (!notificationChanges.length && item.historyKey) {
        const savedHistory = await this.ctx.storage.get(item.historyKey);
        const savedEvent = Array.isArray(savedHistory) ? savedHistory.find((entry) => entry?.eventId === item.eventId) : null;
        notificationChanges = Array.isArray(savedEvent?.changes) ? savedEvent.changes : [];
      }
      if (!activeSubscription || !activeSubscribers.length) {
        await updateHistoryStatus(item, "cancelled");
        await this.ctx.storage.delete(key);
        cancelled++;
        continue;
      }
      if (!Array.isArray(item.targets) || item.targets.length === 0) {
        await updateHistoryStatus(item, "cancelled");
        await this.ctx.storage.delete(key);
        cancelled++;
        continue;
      }
      let targets = item.targets.map((target) => ({ ...target }));
      let itemChanged = false;
      const currentOwnerChannelId = targets.some((target) => target.kind === "dm" || target.kind === "channel_mirror")
        ? await this.getOwnerNotificationChannel()
        : "";
      if (/^\d{16,22}$/.test(String(currentOwnerChannelId || ""))) {
        const missingMirrors = [];
        for (const dmTarget of targets) {
          if (dmTarget.kind !== "dm" || dmTarget.ownerBroadcast === true || ["failed", "cancelled"].includes(String(dmTarget.state || ""))) continue;
          if (targets.some((entry) => entry.kind === "channel_mirror" && entry.mirrorOf === dmTarget.id)) continue;
          const userId = String(dmTarget.destinationId || "");
          if (!/^\d{16,22}$/.test(userId)) continue;
          missingMirrors.push({
            id: "channel-mirror:" + userId,
            kind: "channel_mirror",
            destinationId: currentOwnerChannelId,
            mirrorOf: dmTarget.id,
            content: dmTarget.content || "",
            iconUrl: dmTarget.iconUrl || item.iconUrl || "",
            state: "pending",
            attempts: 0,
            nextAttemptAt: 0,
            leaseUntil: 0
          });
        }
        if (missingMirrors.length) {
          targets.push(...missingMirrors);
          itemChanged = true;
        }
      }
      for (const target of targets) {
        if (["delivered", "failed", "cancelled"].includes(String(target.state || ""))) continue;
        const destinationId = String(target.destinationId || "");
        if (target.kind === "dm") {
          const stillSubscribed = target.ownerBroadcast !== true && activeSubscribers.some((subscriber) => subscriber.userId === destinationId);
          if (!stillSubscribed) {
            target.state = "cancelled";
            itemChanged = true;
          } else {
            const subscriber = activeSubscribers.find((entry) => entry.userId === destinationId);
            const selectedChanges = filterTrackingChangesForSubscriber(notificationChanges, subscriber, item.kind === "clan");
            if (!subscriber || !selectedChanges.length) {
              target.state = "cancelled";
              itemChanged = true;
            } else if (item.kind === "player") {
              target.content = buildTrackedPlayerNotificationContent({
                playerName: activeSubscription.name || tag,
                playerTag: tag,
                changes: selectedChanges,
                locale: subscriber.locale
              });
            } else {
              target.content = buildTrackedClanNotificationContent({
                clanName: activeSubscription.name || tag,
                clanTag: tag,
                changes: selectedChanges,
                locale: subscriber.locale
              });
            }
            const mirrorTarget = targets.find((entry) => entry.kind === "channel_mirror" && entry.mirrorOf === target.id);
            if (mirrorTarget && !["delivered", "failed", "cancelled"].includes(String(mirrorTarget.state || ""))) {
              mirrorTarget.content = target.content;
              mirrorTarget.iconUrl = target.iconUrl || item.iconUrl || "";
              itemChanged = true;
            }
          }
        } else if (target.kind === "channel_mirror") {
          const dmTarget = targets.find((entry) => entry.id === target.mirrorOf && entry.kind === "dm");
          if (!dmTarget || ["failed", "cancelled"].includes(String(dmTarget.state || "")) || !/^\d{16,22}$/.test(String(currentOwnerChannelId || ""))) {
            target.state = "cancelled";
            target.leaseUntil = 0;
            itemChanged = true;
            cancelled++;
          } else {
            target.destinationId = currentOwnerChannelId;
            if (dmTarget.state === "delivered") {
              target.content = dmTarget.content || target.content;
              target.iconUrl = dmTarget.iconUrl || item.iconUrl || "";
            }
          }
        } else {
          target.state = "cancelled";
          target.leaseUntil = 0;
          itemChanged = true;
          cancelled++;
        }
      }
      let targetLoopStopped = false;
      for (const target of targets) {
        if (checked >= 20) {
          targetLoopStopped = true;
          break;
        }
        if (["delivered", "failed", "cancelled"].includes(String(target.state || ""))) continue;
        const dueAt = Number(target.nextAttemptAt || 0);
        const leaseUntil = Number(target.leaseUntil || 0);
        if (dueAt > now || target.state === "sending" && leaseUntil > now) continue;
        let destinationId = String(target.destinationId || "");
        if (target.kind === "dm" && !/^\d{16,22}$/.test(destinationId)) {
          target.state = "failed";
          target.lastError = "Invalid Discord user ID.";
          itemChanged = true;
          continue;
        }
        if (target.kind === "channel_mirror") {
          const dmTarget = targets.find((entry) => entry.id === target.mirrorOf && entry.kind === "dm");
          if (!dmTarget || ["failed", "cancelled"].includes(String(dmTarget.state || ""))) {
            target.state = "cancelled";
            target.leaseUntil = 0;
            itemChanged = true;
            cancelled++;
            continue;
          }
          if (dmTarget.state !== "delivered") {
            target.nextAttemptAt = Math.max(
              Number(dmTarget.nextAttemptAt || 0),
              Number(dmTarget.leaseUntil || 0),
              Date.now() + 5000
            );
            target.leaseUntil = 0;
            itemChanged = true;
            continue;
          }
          const currentChannelId = await this.getOwnerNotificationChannel();
          if (!/^\d{16,22}$/.test(String(currentChannelId || ""))) {
            target.state = "cancelled";
            target.leaseUntil = 0;
            itemChanged = true;
            cancelled++;
            continue;
          }
          destinationId = String(currentChannelId);
          target.destinationId = destinationId;
          target.content = dmTarget.content || target.content;
          target.iconUrl = dmTarget.iconUrl || item.iconUrl || "";
        } else if (target.kind !== "dm" || target.ownerBroadcast === true) {
          target.state = "cancelled";
          target.leaseUntil = 0;
          itemChanged = true;
          cancelled++;
          continue;
        }
        if (target.kind === "channel_mirror" && !/^\d{16,22}$/.test(destinationId)) {
          target.state = "failed";
          target.lastError = "Invalid notification channel ID.";
          itemChanged = true;
          continue;
        }
        const attempts = Math.max(0, Number(target.attempts) || 0) + 1;
        if (!target.nonce) target.nonce = await buildTrackingDeliveryNonce(item.eventId, target.id);
        target.state = "sending";
        target.attempts = attempts;
        target.leaseUntil = now + 9e4;
        target.lastAttemptAt = now;
        item = {
          ...item,
          targets,
          state: "sending",
          attempts: Math.max(0, Number(item.attempts) || 0) + 1,
          leaseUntil: now + 9e4
        };
        await this.ctx.storage.put(key, item);
        checked++;
        try {
          let channelId = destinationId;
          if (target.kind === "dm") {
            const dmChannel = await discord(
              this.env,
              "/users/@me/channels",
              "POST",
              { recipient_id: destinationId },
              "create subscriber private notification channel",
              this
            );
            channelId = String(dmChannel?.id || "");
            if (!/^\d{16,22}$/.test(channelId)) throw new Error("Discord did not return a DM channel.");
          }
          await discord(
            this.env,
            "/channels/" + encodeURIComponent(channelId) + "/messages",
            "POST",
            {
              ...buildCocV2MessagePayload(
                buildTrackingChangeComponents({
                  kind: item.kind,
                  tag,
                  content: target.content || item.content || '',
                  iconUrl: target.iconUrl || item.iconUrl || ''
                }),
                { ephemeral: false, allowedMentions: { parse: [] } }
              ),
              nonce: String(target.nonce),
              enforce_nonce: true
            },
            target.kind === "dm" ? "send subscriber private change notification" : "send tracking notification copy to selected channel",
            this
          );
          target.state = "delivered";
          target.deliveredAt = Date.now();
          target.leaseUntil = 0;
          target.lastError = "";
          itemChanged = true;
        } catch (error) {
          const message = String(error?.message || error).slice(0, 180);
          const statusMatch = message.match(/\((?:mã|code)\s*(\d{3,5})\)/i);
          const statusCode = statusMatch ? Number(statusMatch[1]) : 0;
          const permanent = attempts >= 8 || statusCode >= 400 && statusCode < 500 && statusCode !== 429 || /cannot send messages to this user|50007|missing access|missing permissions/i.test(message);
          const retryDelay = Math.min(15 * 6e4, 6e4 * 2 ** Math.min(4, attempts - 1));
          target.state = permanent ? "failed" : "pending";
          target.leaseUntil = 0;
          target.nextAttemptAt = permanent ? 0 : Date.now() + retryDelay;
          target.lastError = message;
          itemChanged = true;
          failed++;
          console.error("BOT-COC-LIO change notification delivery failed [" + target.id + "]:", message);
        }
        item = {
          ...item,
          targets,
          state: "pending",
          leaseUntil: 0,
          nextAttemptAt: Math.min(
            ...targets.filter((targetItem) => targetItem.state === "pending").map((targetItem) => Number(targetItem.nextAttemptAt || 0)),
            Date.now() + 15 * 6e4
          )
        };
        await this.ctx.storage.put(key, item);
      }
      const terminal = targets.every(
        (target) => ["delivered", "failed", "cancelled"].includes(String(target.state || ""))
      );
      if (terminal) {
        const deliveredTargets = targets.filter((target) => target.state === "delivered").length;
        const failedTargets = targets.filter((target) => target.state === "failed").length;
        const deliveryResult = deliveredTargets > 0 ? failedTargets > 0 ? "partial" : "delivered" : failedTargets > 0 ? "failed" : "cancelled";
        const deliveredAt = Date.now();
        item = {
          ...item,
          targets,
          state: "delivered",
          deliveryResult,
          leaseUntil: 0,
          deliveredAt
        };
        await this.ctx.storage.put(key, item);
        try {
          await updateHistoryStatus(item, deliveryResult, deliveredAt);
          await this.ctx.storage.delete(key);
          delivered++;
        } catch (error) {
          failed++;
          console.error("BOT-COC-LIO alert history finalization failed:", String(error?.message || error).slice(0, 160));
        }
      } else if (itemChanged || item.state !== "pending" || targetLoopStopped) {
        await this.ctx.storage.put(key, {
          ...item,
          targets,
          state: "pending",
          leaseUntil: 0,
          nextAttemptAt: Math.min(
            ...targets.filter((target) => target.state === "pending").map((target) => Number(target.nextAttemptAt || 0)),
            Date.now() + 15 * 6e4
          )
        });
        if (targetLoopStopped) {
          stopInsideCurrentItem = true;
          break;
        }
      }
    }
    if (stopInsideCurrentItem) {
      if (cursorBeforeLastScannedKey.startsWith(outboxPrefix)) {
        await this.ctx.storage.put(cursorKey, cursorBeforeLastScannedKey);
      } else {
        await this.ctx.storage.delete(cursorKey);
      }
    } else if (entries.size >= 100 || checked >= 20) {
      if (lastScannedKey.startsWith(outboxPrefix)) await this.ctx.storage.put(cursorKey, lastScannedKey);
    } else {
      await this.ctx.storage.delete(cursorKey);
    }
    return { checked, delivered, failed, cancelled, pending: entries.size - delivered - cancelled };
  }
  async updateTrackingNotificationPreference(guildId, kind, rawTag, userId, category, enabled) {
    const guild = String(guildId || "");
    const actor = String(userId || "");
    const type = kind === "clan" ? "clan" : kind === "player" ? "player" : "";
    const tag = type === "player" ? normalizePlayerTag(rawTag) : String(rawTag || "").toUpperCase();
    const selectedCategory = String(category || "");
    if (!/^\d{16,22}$/.test(guild) || !/^\d{16,22}$/.test(actor) || !type ||
        (type === "player" ? !tag : !/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) ||
        selectedCategory !== "all" && !TRACKING_PREFERENCE_KEYS.includes(selectedCategory)) {
      return { updated: false, reason: "invalid_request" };
    }
    return this.withUserStorageLock(async () => {
      let record = null;
      let tracked = null;
      if (type === "player") {
        const key = "tracked_player:" + guild + ":" + tag;
        record = await this.ctx.storage.get(key);
        if (!record) return { updated: false, reason: "not_subscribed" };
      } else {
        tracked = await this.ctx.storage.get("tracked_clans") || {};
        record = tracked[guild]?.[tag] || null;
        if (!record) return { updated: false, reason: "not_subscribed" };
      }
      const subscribers = normalizeTrackingSubscribers(record);
      const index = subscribers.findIndex((subscriber) => subscriber.userId === actor);
      if (index < 0) return { updated: false, reason: "not_subscribed" };
      const preferences = normalizeTrackingPreferences(subscribers[index].preferences);
      if (selectedCategory === "all") {
        for (const key of TRACKING_PREFERENCE_KEYS) preferences[key] = Boolean(enabled);
      } else {
        preferences[selectedCategory] = Boolean(enabled);
      }
      subscribers[index] = { ...subscribers[index], preferences };
      const nextRecord = { ...record, subscribers };
      if (type === "player") {
        await this.ctx.storage.put("tracked_player:" + guild + ":" + tag, nextRecord);
      } else {
        tracked[guild][tag] = nextRecord;
        await this.ctx.storage.put("tracked_clans", tracked);
      }
      return { updated: true, preferences };
    });
  }
  async trackPlayer(guildId, channelId, player, locale = "vi", actor = {}) {
    return this.withUserStorageLock(async () => {
      const guild = String(guildId || "");
      const channel = String(channelId || "");
      const tag = normalizePlayerTag(player?.tag);
      if (!/^\d{16,22}$/.test(guild) || !/^\d{16,22}$/.test(channel) || !tag) {
        throw new Error("Kh\xF4ng th\u1EC3 l\u01B0u theo d\xF5i: m\xE1y ch\u1EE7, k\xEAnh ho\u1EB7c Player Tag kh\xF4ng h\u1EE3p l\u1EC7.");
      }
      const indexKey = "tracked_player_tags:" + guild;
      const recordKey = "tracked_player:" + guild + ":" + tag;
      const tags = await this.ctx.storage.get(indexKey) || [];
      const previous = await this.ctx.storage.get(recordKey);
      if (!previous && tags.length >= 100) throw new Error("M\xE1y ch\u1EE7 \u0111\xE3 \u0111\u1EA1t gi\u1EDBi h\u1EA1n 100 ng\u01B0\u1EDDi ch\u01A1i \u0111\u01B0\u1EE3c theo d\xF5i.");
      const now = Date.now();
      const subscriberResult = upsertTrackingSubscriber(previous, {
        ...actor,
        channelId: channel,
        locale
      }, now);
      const record = {
        ...previous || {},
        tag,
        name: String(player.name || previous?.name || tag).replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 80),
        channelId: channel,
        locale: String(locale || previous?.locale || "vi").slice(0, 12),
        addedAt: Number(previous?.addedAt || now),
        lastPollAt: Number(previous?.lastPollAt || now),
        subscribers: subscriberResult.subscribers,
        snapshot: previous?.snapshot && typeof previous.snapshot === "object" ? previous.snapshot : buildTrackedPlayerSnapshot(player)
      };
      await this.ctx.storage.put(recordKey, record);
      if (!previous) await this.ctx.storage.put(indexKey, [.../* @__PURE__ */ new Set([...tags, tag])].slice(0, 100));
      return {
        count: previous ? tags.length : Math.min(100, tags.length + 1),
        added: subscriberResult.added,
        tag,
        name: record.name,
        subscriberCount: record.subscribers.length
      };
    }).then(async (result) => {
      if (result.added) await this.recordCocMetric({ event: "player_tracking_added", tag: result.tag });
      return result;
    });
  }
  async untrackPlayer(guildId, rawTag, userId = "") {
    const guild = String(guildId || "");
    const tag = normalizePlayerTag(rawTag);
    if (!/^\d{16,22}$/.test(guild) || !tag) return false;
    const removed = await this.withUserStorageLock(async () => {
      const indexKey = "tracked_player_tags:" + guild;
      const tags = await this.ctx.storage.get(indexKey) || [];
      if (!tags.includes(tag)) return false;
      const recordKey = "tracked_player:" + guild + ":" + tag;
      const record = await this.ctx.storage.get(recordKey);
      if (!record) return false;
      const result = removeTrackingSubscriber(record, userId);
      if (!result.removed) return false;
      if (result.subscribers.length) {
        record.subscribers = result.subscribers;
        const first = result.subscribers[0];
        record.channelId = first.channelId;
        record.locale = first.locale;
        await this.ctx.storage.put(recordKey, record);
      } else {
        await this.ctx.storage.delete(recordKey);
        const remaining = tags.filter((item) => item !== tag);
        if (remaining.length) await this.ctx.storage.put(indexKey, remaining);
        else await this.ctx.storage.delete(indexKey);
      }
      return true;
    });
    if (removed) await this.recordCocMetric({ event: "player_tracking_removed", tag });
    return removed;
  }
  async getTrackedPlayers(guildId, userId = "") {
    const guild = String(guildId || "");
    if (!/^\d{16,22}$/.test(guild)) return [];
    const tags = await this.ctx.storage.get("tracked_player_tags:" + guild) || [];
    const records = await Promise.all(tags.map(
      (tag) => this.ctx.storage.get("tracked_player:" + guild + ":" + normalizePlayerTag(tag))
    ));
    const requestedUser = /^[0-9]{16,22}$/.test(String(userId || "")) ? String(userId) : "";
    return records.filter((record) => normalizePlayerTag(record?.tag)).flatMap((record) => {
      const subscribers = normalizeTrackingSubscribers(record);
      const selected = requestedUser ? subscribers.filter((item) => item.userId === requestedUser) : subscribers;
      return selected.map((subscriber) => ({
        tag: normalizePlayerTag(record.tag),
        name: String(record.name || record.tag).slice(0, 80),
        channelId: subscriber.channelId,
        locale: subscriber.locale,
        addedAt: Number(subscriber.addedAt || record.addedAt || 0),
        lastPollAt: Number(record.lastPollAt || 0),
        subscriber,
        subscriberCount: subscribers.length,
        snapshot: record.snapshot && typeof record.snapshot === "object" ? record.snapshot : {}
      }));
    }).sort((a, b) => a.name.localeCompare(b.name) || a.tag.localeCompare(b.tag));
  }
  async getTrackedPlayerHistory(guildId, rawTag) {
    const guild = String(guildId || "");
    const tag = normalizePlayerTag(rawTag);
    if (!/^\d{16,22}$/.test(guild) || !tag) return [];
    const key = "tracked_player_history:" + guild + ":" + tag;
    const value = await this.ctx.storage.get(key);
    const now = Date.now();
    const history = pruneTrackedPlayerHistory(value, now);
    if (history.length !== (Array.isArray(value) ? value.length : 0)) {
      await this.ctx.storage.put(key, history.slice(-MAX_TRACKED_PLAYER_HISTORY_ITEMS));
    }
    return history.slice(-MAX_TRACKED_PLAYER_HISTORY_ITEMS);
  }
  async cleanupTrackedPlayerHistoryBatch() {
    return this.withUserStorageLock(async () => {
      const prefix = "tracked_player_history:";
      const cursorKey = "tracked_player_history_cleanup_cursor";
      const previousCursor = await this.ctx.storage.get(cursorKey);
      const options = { prefix, limit: 50 };
      if (typeof previousCursor === "string" && previousCursor.startsWith(prefix)) {
        options.startAfter = previousCursor;
      }
      const entries = await this.ctx.storage.list(options);
      let deleted = 0;
      let trimmed = 0;
      let scanned = 0;
      let lastKey = "";
      for (const [key, value] of entries) {
        scanned++;
        lastKey = key;
        const original = Array.isArray(value) ? value : [];
        const retained = pruneTrackedPlayerHistory(original, Date.now());
        if (retained.length === original.length) continue;
        if (retained.length) {
          await this.ctx.storage.put(key, retained);
          trimmed++;
        } else {
          await this.ctx.storage.delete(key);
          deleted++;
        }
      }
      if (scanned >= 50 && lastKey) await this.ctx.storage.put(cursorKey, lastKey);
      else await this.ctx.storage.delete(cursorKey);
      return { scanned, deleted, trimmed, complete: scanned < 50 };
    });
  }
  async cocTrackingRequest(path) {
    const semaphore = this.cocTrackingSemaphore || (this.cocTrackingSemaphore = { limit: 4, active: 0, waiters: [], nextStartAt: 0 });
    await new Promise((resolve) => {
      if (semaphore.active < semaphore.limit && semaphore.waiters.length === 0) {
        semaphore.active++;
        resolve();
      } else {
        semaphore.waiters.push(resolve);
      }
    });
    try {
      const scheduledAt = Math.max(Date.now(), Number(semaphore.nextStartAt) || 0);
      semaphore.nextStartAt = scheduledAt + 250;
      const waitMs = scheduledAt - Date.now();
      if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
      return await cocApi(this.env, path, { noCache: true, maxAttempts: 1, tracking: true, metricTarget: this });
    } finally {
      const next = semaphore.waiters.shift();
      if (next) next();
      else semaphore.active = Math.max(0, semaphore.active - 1);
    }
  }
  async pollTrackedPlayers(batchSize = 12) {
    if (this.trackedPlayersPollInFlight) return { checked: 0, notified: 0, total: 0, skipped: true };
    this.trackedPlayersPollInFlight = true;
    try {
      return await this.pollTrackedPlayersBatch(batchSize);
    } finally {
      this.trackedPlayersPollInFlight = false;
    }
  }
  async pollTrackedPlayersBatch(batchSize = 12) {
    const storedIndexes = await this.ctx.storage.list({ prefix: "tracked_player_tags:" });
    const entries = [];
    for (const [indexKey, rawTags] of storedIndexes) {
      const guildId = String(indexKey).slice("tracked_player_tags:".length);
      if (!/^\d{16,22}$/.test(guildId) || !Array.isArray(rawTags)) continue;
      for (const tagValue of rawTags) {
        const tag = normalizePlayerTag(tagValue);
        if (!tag) continue;
        const record = await this.ctx.storage.get("tracked_player:" + guildId + ":" + tag);
        if (record && normalizeTrackingSubscribers(record).length) entries.push({ guildId, tag, record });
      }
    }
    if (!entries.length) {
      await this.ctx.storage.delete("tracked_players_cursor");
      return { checked: 0, notified: 0, total: 0 };
    }
    const rawCursor = Number(await this.ctx.storage.get("tracked_players_cursor")) || 0;
    const cursor = (Math.floor(rawCursor) % entries.length + entries.length) % entries.length;
    const count = Math.min(12, entries.length, Math.max(1, Math.min(12, Math.floor(Number(batchSize) || 12))));
    const selectedTags = new Set();
    let scanIndex = cursor;
    let scanned = 0;
    while (selectedTags.size < count && scanned < entries.length) {
      selectedTags.add(entries[scanIndex].tag);
      scanIndex = (scanIndex + 1) % entries.length;
      scanned++;
    }
    const selected = entries.filter((entry) => selectedTags.has(entry.tag));
    await this.ctx.storage.put('tracked_players_cursor', scanIndex);
    let checked = 0;
    let notified = 0;
    const playerApiCache = new Map();
    const uniquePlayerTags = [...new Set(selected.map((entry) => entry.tag))];
    let playerFetchIndex = 0;
    const fetchPlayerWorker = async () => {
      while (true) {
        const index = playerFetchIndex++;
        if (index >= uniquePlayerTags.length) return;
        const tag = uniquePlayerTags[index];
        try {
          const battleLogKey = "coc_extra_player_poll:" + tag + ":battlelog";
          const leagueHistoryKey = "coc_extra_player_poll:" + tag + ":leaguehistory";
          const [lastBattleLogPoll, lastLeagueHistoryPoll] = await Promise.all([this.ctx.storage.get(battleLogKey), this.ctx.storage.get(leagueHistoryKey)]);
          const pollBattleLog = Date.now() - Number(lastBattleLogPoll || 0) >= 3 * 60 * 1000;
          const pollLeagueHistory = Date.now() - Number(lastLeagueHistoryPoll || 0) >= 6 * 60 * 60 * 1000;
          const requests = [this.cocTrackingRequest("/players/" + tagPath(tag))];
          if (pollBattleLog) requests.push(this.cocTrackingRequest("/players/" + tagPath(tag) + "/battlelog"));
          if (pollLeagueHistory) requests.push(this.cocTrackingRequest("/players/" + tagPath(tag) + "/leaguehistory"));
          const results = await Promise.allSettled(requests);
          const profileResult = results[0];
          let resultIndex = 1;
          const battleLogResult = pollBattleLog ? results[resultIndex++] : null;
          const leagueHistoryResult = pollLeagueHistory ? results[resultIndex++] : null;
          if (profileResult.status !== "fulfilled") throw profileResult.reason;
          const cached = { player: profileResult.value };
          if (pollBattleLog) {
            if (battleLogResult?.status === "fulfilled") { cached.battleLog = battleLogResult.value; await this.ctx.storage.put(battleLogKey, Date.now()); }
            else if (battleLogResult?.reason?.code !== "COC_RATE_LIMITED") await this.ctx.storage.put(battleLogKey, Date.now());
          }
          if (pollLeagueHistory) {
            if (leagueHistoryResult?.status === "fulfilled") { cached.leagueHistory = leagueHistoryResult.value; await this.ctx.storage.put(leagueHistoryKey, Date.now()); }
            else if (leagueHistoryResult?.reason?.code !== "COC_RATE_LIMITED") await this.ctx.storage.put(leagueHistoryKey, Date.now());
          }
          playerApiCache.set(tag, cached);
        } catch (error) { playerApiCache.set(tag, { error }); }
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, uniquePlayerTags.length) }, () => fetchPlayerWorker()));
    for (const entry of selected) {
      const { guildId, tag } = entry;
      const recordKey = "tracked_player:" + guildId + ":" + tag;
      try {
        const cachedPlayer = playerApiCache.get(tag);
        if (cachedPlayer?.error) throw cachedPlayer.error;
        const player = cachedPlayer?.player;
        if (!player) throw new Error('Player API prefetch result missing.');
        if (normalizePlayerTag(player?.tag) !== tag) throw new Error("Player API tag mismatch.");
        const previous = entry.record.snapshot && typeof entry.record.snapshot === "object" ? entry.record.snapshot : {};
        const freshPlayerSnapshot = buildTrackedPlayerSnapshot(player);
        if (Array.isArray(cachedPlayer.battleLog) || (cachedPlayer.battleLog && typeof cachedPlayer.battleLog === "object")) freshPlayerSnapshot.battleLog = normalizeTrackedPlayerBattleLog(cachedPlayer.battleLog);
        if (Array.isArray(cachedPlayer.leagueHistory) || (cachedPlayer.leagueHistory && typeof cachedPlayer.leagueHistory === "object")) freshPlayerSnapshot.leagueHistory = normalizeTrackedPlayerLeagueHistory(cachedPlayer.leagueHistory);
        const snapshot = mergeTrackedPlayerSnapshot(previous, freshPlayerSnapshot);
        const changes = diffTrackedPlayerSnapshots(previous, snapshot);
        const latest = await this.ctx.storage.get(recordKey);
        if (!latest) continue;
        const subscribers = normalizeTrackingSubscribers(latest);
        if (!subscribers.length) continue;
        if (changes.length) {
          const playerName = player.name || latest.name || tag;
          const baseLocale = subscribers[0]?.locale || latest.locale || "vi";
          const content = buildTrackedPlayerNotificationContent({
            playerName,
            playerTag: tag,
            changes,
            locale: baseLocale
          });
          const localizedSubscribers = subscribers.map((subscriber) => {
            const selectedChanges = filterTrackingChangesForSubscriber(changes, subscriber, false);
            return {
              ...subscriber,
              content: selectedChanges.length ? buildTrackedPlayerNotificationContent({
                playerName,
                playerTag: tag,
                changes: selectedChanges,
                locale: subscriber.locale
              }) : ""
            };
          });
          await this.queueChangeNotification({
            kind: "player",
            iconUrl: getCocIconUrl(1000001, { language: "vi", level: Math.max(1, Math.min(19, Math.floor(Number(player.townHallLevel) || 19))) }) || "",
            guildId,
            tag,
            channelId: String(latest.channelId || subscribers[0].channelId),
            subscribers: localizedSubscribers,
            locale: baseLocale,
            content,
            changes,
            previousLastPollAt: entry.record.lastPollAt,
            previousSnapshot: previous,
            nextSnapshot: snapshot
          });
          notified++;
        }
        await this.withUserStorageLock(async () => {
          const current = await this.ctx.storage.get(recordKey);
          if (!current || !normalizeTrackingSubscribers(current).length) return;
          if (!changes.length && Date.now() - Number(current.lastPollAt || 0) < 300000) return;
          current.snapshot = snapshot;
          current.name = String(player.name || current.name || tag).replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 80);
          current.lastPollAt = Date.now();
          await this.ctx.storage.put(recordKey, current);
        });
        checked++;
      } catch (error) {
        if (error?.code !== "COC_RATE_LIMITED") console.error("BOT-COC-LIO tracked player poll failed [" + tag + "]:", String(error?.message || error).slice(0, 180));
      }
    }
    return { checked, notified, total: entries.length };
  }
  async trackClan(guildId, channelId, clan, locale = "vi", actor = {}) {
    const result = await this.withUserStorageLock(async () => {
      const guild = String(guildId || "");
      const channel = String(channelId || "");
      const tag = String(clan?.tag || "").toUpperCase();
      if (!/^\d{16,22}$/.test(guild) || !/^\d{16,22}$/.test(channel) || !/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) {
        throw new Error("Kh\xF4ng th\u1EC3 l\u01B0u theo d\xF5i: m\xE1y ch\u1EE7, k\xEAnh ho\u1EB7c Clan Tag kh\xF4ng h\u1EE3p l\u1EC7.");
      }
      const tracked = await this.ctx.storage.get("tracked_clans") || {};
      const server = tracked[guild] || {};
      const now = Date.now();
      const previousRecord = server[tag] || null;
      if (!previousRecord && Object.keys(server).length >= MAX_TRACKED_CLANS_PER_GUILD) {
        throw new Error("M\u1ED7i m\xE1y ch\u1EE7 ch\u1EC9 c\xF3 th\u1EC3 theo d\xF5i t\u1ED1i \u0111a " + MAX_TRACKED_CLANS_PER_GUILD + " bang h\u1ED9i.");
      }
      const subscriberResult = upsertTrackingSubscriber(previousRecord, {
        ...actor,
        channelId: channel,
        locale
      }, now);
      server[tag] = {
        ...previousRecord || {},
        tag,
        name: String(clan?.name || tag).slice(0, 80),
        channelId: channel,
        locale: String(locale || previousRecord?.locale || "vi").slice(0, 12),
        addedAt: Number(previousRecord?.addedAt || previousRecord?.lastPollAt || now),
        lastPollAt: Number(previousRecord?.lastPollAt || now),
        subscribers: subscriberResult.subscribers,
        snapshot: previousRecord?.snapshot && typeof previousRecord.snapshot === "object" ? previousRecord.snapshot : {
          ...buildTrackedClanSnapshot(clan),
          currentWar: buildTrackedClanWarSnapshot(clan?.__currentWar, tag)
        }
      };
      tracked[guild] = server;
      await this.ctx.storage.put("tracked_clans", tracked);
      return {
        count: Object.keys(server).length,
        added: subscriberResult.added,
        tag,
        subscriberCount: subscriberResult.subscribers.length
      };
    });
    if (result.added) await this.recordCocMetric({ event: "clan_tracking_added", tag: result.tag });
    return result;
  }
  async untrackClan(guildId, encodedTag, userId = "") {
    const result = await this.withUserStorageLock(async () => {
      const guild = String(guildId || "");
      const tag = decodeURIComponent(String(encodedTag || ""));
      if (!/^\d{16,22}$/.test(guild) || !/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) {
        return { removed: false, tag: "" };
      }
      const tracked = await this.ctx.storage.get("tracked_clans") || {};
      const server = tracked[guild] || {};
      const record = server[tag];
      if (!record) return { removed: false, tag };
      const removal = removeTrackingSubscriber(record, userId);
      if (!removal.removed) return { removed: false, tag };
      if (removal.subscribers.length) {
        record.subscribers = removal.subscribers;
        record.channelId = removal.subscribers[0].channelId;
        record.locale = removal.subscribers[0].locale;
        server[tag] = record;
        tracked[guild] = server;
      } else {
        delete server[tag];
        if (Object.keys(server).length) tracked[guild] = server;
        else delete tracked[guild];
      }
      await this.ctx.storage.put("tracked_clans", tracked);
      return { removed: true, tag };
    });
    if (result.removed) await this.recordCocMetric({ event: "clan_tracking_removed", tag: result.tag });
    return result.removed;
  }
  async getOwnerNotificationChannel() {
    const value = String(await this.ctx.storage.get("owner_notification_channel_id") || "");
    return /^\d{16,22}$/.test(value) ? value : "";
  }
  async setOwnerNotificationChannel(channelId) {
    const value = String(channelId || "");
    if (value && !/^\d{16,22}$/.test(value)) throw new TypeError("Invalid owner alert channel ID.");
    return this.withUserStorageLock(async () => {
      if (value) await this.ctx.storage.put("owner_notification_channel_id", value);
      else await this.ctx.storage.delete("owner_notification_channel_id");
      return value;
    });
  }
  async getOwnerTrackedItems(kind = "players", after = "", pageSize = 8) {
    const type = kind === "clans" ? "clans" : "players";
    const size = Math.max(1, Math.min(10, Math.floor(Number(pageSize) || 8)));
    if (type === "players") {
      const cursor = /^tracked_player:[0-9]{16,22}:#[0289PYLQGRJCUV]{3,15}$/.test(String(after || "")) ? String(after) : "";
      const options = { prefix: "tracked_player:", limit: size + 1 };
      if (cursor) options.startAfter = cursor;
      const stored = await this.ctx.storage.list(options);
      return buildOwnerTrackedItems({
        kind: type,
        playerEntries: [...stored.entries()].map(([key, value]) => ({ key, value })),
        pageSize: size
      });
    }
    const tracked = await this.ctx.storage.get("tracked_clans") || {};
    return buildOwnerTrackedItems({ kind: type, clanRecords: tracked, after, pageSize: size });
  }
  async getTrackedClanSummary() {
    const tracked = await this.ctx.storage.get("tracked_clans") || {};
    return buildTrackedClanSummary(tracked);
  }
  async getTrackedClans(guildId, userId = "") {
    const id = String(guildId || "");
    if (!/^\d{16,22}$/.test(id)) return [];
    const tracked = await this.ctx.storage.get("tracked_clans") || {};
    const server = tracked[id] || {};
    const requestedUser = /^[0-9]{16,22}$/.test(String(userId || "")) ? String(userId) : "";
    return Object.values(server).filter(
      (record) => /^#[0289PYLQGRJCUV]{3,15}$/.test(String(record?.tag || ""))
    ).flatMap((record) => {
      const subscribers = normalizeTrackingSubscribers(record);
      const selected = requestedUser ? subscribers.filter((item) => item.userId === requestedUser) : subscribers;
      return selected.map((subscriber) => ({
        tag: String(record.tag).toUpperCase(),
        name: String(record.name || record.tag).slice(0, 80),
        channelId: subscriber.channelId,
        locale: subscriber.locale,
        addedAt: Number(subscriber.addedAt || record.addedAt || record.lastPollAt || 0),
        lastPollAt: Number(record.lastPollAt || 0),
        subscriber,
        subscriberCount: subscribers.length,
        snapshot: (() => {
          const snapshot = record.snapshot && typeof record.snapshot === "object" ? record.snapshot : {};
          const numeric = /* @__PURE__ */ __name((value) => value === void 0 || value === null || value === "" || !Number.isFinite(Number(value)) ? null : Number(value), "numeric");
          return {
            clanLevel: numeric(snapshot.clanLevel),
            clanPoints: numeric(snapshot.clanPoints),
            members: numeric(snapshot.members),
            warWins: numeric(snapshot.warWins),
            warState: String(snapshot.currentWar?.state || "")
          };
        })()
      }));
    }).sort((a, b) => a.name.localeCompare(b.name) || a.tag.localeCompare(b.tag));
  }
  async getTrackedClanHistory(guildId, rawTag) {
    const guild = String(guildId || "");
    const tag = String(rawTag || "").toUpperCase();
    if (!/^\d{16,22}$/.test(guild) || !/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) return [];
    const key = "tracked_clan_history:" + guild + ":" + tag;
    const value = await this.ctx.storage.get(key);
    const history = pruneTrackedClanHistory(value, Date.now());
    if (history.length !== (Array.isArray(value) ? value.length : 0)) await this.ctx.storage.put(key, history);
    return history;
  }
  async cleanupTrackedClanHistoryBatch() {
    return this.withUserStorageLock(async () => {
      const prefix = "tracked_clan_history:";
      const cursorKey = "tracked_clan_history_cleanup_cursor";
      const previousCursor = await this.ctx.storage.get(cursorKey);
      const options = { prefix, limit: 50 };
      if (typeof previousCursor === "string" && previousCursor.startsWith(prefix)) options.startAfter = previousCursor;
      const entries = await this.ctx.storage.list(options);
      let deleted = 0;
      let trimmed = 0;
      let scanned = 0;
      let lastKey = "";
      for (const [key, value] of entries) {
        scanned++;
        lastKey = key;
        const original = Array.isArray(value) ? value : [];
        const retained = pruneTrackedClanHistory(original, Date.now());
        if (retained.length === original.length) continue;
        if (retained.length) {
          await this.ctx.storage.put(key, retained);
          trimmed++;
        } else {
          await this.ctx.storage.delete(key);
          deleted++;
        }
      }
      if (scanned >= 50 && lastKey) await this.ctx.storage.put(cursorKey, lastKey);
      else await this.ctx.storage.delete(cursorKey);
      return { scanned, deleted, trimmed, complete: scanned < 50 };
    });
  }
  async pollTracked(batchSize = 6) {
    if (this.trackedPollInFlight) {
      return { checked: 0, notified: 0, total: 0, skipped: true };
    }
    this.trackedPollInFlight = true;
    try {
      return await this.pollTrackedBatch(batchSize);
    } finally {
      this.trackedPollInFlight = false;
    }
  }
  async pollTrackedBatch(batchSize = 6) {
    const tracked = await this.ctx.storage.get("tracked_clans") || {};
    const entries = Object.entries(tracked).flatMap(
      ([guildId, clans]) => Object.entries(clans || {}).filter(([, record]) => normalizeTrackingSubscribers(record).length).map(([tag, record]) => ({ guildId, tag, record }))
    );
    if (!entries.length) {
      await this.ctx.storage.delete("tracked_clans_cursor");
      return { checked: 0, notified: 0, total: 0 };
    }
    const rawCursor = Number(await this.ctx.storage.get("tracked_clans_cursor")) || 0;
    const cursor = (Math.floor(rawCursor) % entries.length + entries.length) % entries.length;
    const count = Math.min(6, entries.length, Math.max(1, Math.min(6, Math.floor(Number(batchSize) || 6))));
    const selectedTags = new Set();
    let scanIndex = cursor;
    let scanned = 0;
    while (selectedTags.size < count && scanned < entries.length) {
      selectedTags.add(entries[scanIndex].tag);
      scanIndex = (scanIndex + 1) % entries.length;
      scanned++;
    }
    const selected = entries.filter((entry) => selectedTags.has(entry.tag));
    await this.ctx.storage.put('tracked_clans_cursor', scanIndex);
    let checked = 0;
    let notified = 0;
    const clanApiCache = new Map();
    const cwlWarApiCache = new Map();
    const uniqueClanTags = [...new Set(selected.map((entry) => entry.tag))];
    let clanFetchIndex = 0;
    const fetchClanWorker = async () => {
      while (true) {
        const index = clanFetchIndex++;
        if (index >= uniqueClanTags.length) return;
        const tag = uniqueClanTags[index];
        const now = Date.now();
        const warLogKey = 'coc_extra_clan_poll:' + tag + ':warlog';
        const raidKey = 'coc_extra_clan_poll:' + tag + ':capitalraid';
        const cwlKey = 'coc_extra_clan_poll:' + tag + ':cwlgroup';
        const [lastWarLogPoll, lastRaidPoll, lastCwlPoll] = await Promise.all([this.ctx.storage.get(warLogKey), this.ctx.storage.get(raidKey), this.ctx.storage.get(cwlKey)]);
        const pollWarLog = now - Number(lastWarLogPoll || 0) >= 10 * 60 * 1000;
        const pollRaid = now - Number(lastRaidPoll || 0) >= 3 * 60 * 1000;
        const pollCwl = now - Number(lastCwlPoll || 0) >= 10 * 60 * 1000;
        const requests = [this.cocTrackingRequest('/clans/' + tagPath(tag)), this.cocTrackingRequest('/clans/' + tagPath(tag) + '/currentwar')];
        if (pollWarLog) requests.push(this.cocTrackingRequest('/clans/' + tagPath(tag) + '/warlog?limit=10'));
        if (pollRaid) requests.push(this.cocTrackingRequest('/clans/' + tagPath(tag) + '/capitalraidseasons?limit=1'));
        if (pollCwl) requests.push(this.cocTrackingRequest('/clans/' + tagPath(tag) + '/currentwar/leaguegroup'));
        const results = await Promise.allSettled(requests);
        const profileResult = results[0];
        const warResult = results[1];
        let resultIndex = 2;
        const warLogResult = pollWarLog ? results[resultIndex++] : null;
        const raidResult = pollRaid ? results[resultIndex++] : null;
        const cwlResult = pollCwl ? results[resultIndex++] : null;
        if (profileResult.status !== 'fulfilled') { clanApiCache.set(tag, { error: profileResult.reason }); continue; }
        const cached = { clan: profileResult.value, war: warResult.status === 'fulfilled' ? warResult.value : null, warError: warResult.status === 'rejected' ? warResult.reason : null };
        if (pollWarLog) {
          if (warLogResult?.status === 'fulfilled') { cached.warLog = warLogResult.value; await this.ctx.storage.put(warLogKey, now); }
          else if (warLogResult?.reason?.code !== 'COC_RATE_LIMITED') await this.ctx.storage.put(warLogKey, now);
        }
        if (pollRaid) {
          if (raidResult?.status === 'fulfilled') { cached.capitalRaidSeason = raidResult.value; await this.ctx.storage.put(raidKey, now); }
          else if (raidResult?.reason?.code !== 'COC_RATE_LIMITED') await this.ctx.storage.put(raidKey, now);
        }
        if (pollCwl) {
          if (cwlResult?.status === 'fulfilled') {
            cached.cwlGroup = cwlResult.value;
            await this.ctx.storage.put(cwlKey, now);
            const rounds = Array.isArray(cached.cwlGroup?.rounds) ? cached.cwlGroup.rounds : [];
            let latestKnownRound = null;
            for (let roundIndex = rounds.length - 1; roundIndex >= 0; roundIndex--) {
              const tags = (Array.isArray(rounds[roundIndex]?.warTags) ? rounds[roundIndex].warTags : []).filter((warTag) => typeof warTag === "string" && /^#[0289PYLQGRJCUV]{3,15}$/.test(warTag));
              if (tags.length) { latestKnownRound = [...new Set(tags)].slice(0, 8); break; }
            }
            if (latestKnownRound?.length) {
              const loadCwlWar = (warTag) => {
                if (cwlWarApiCache.has(warTag)) return cwlWarApiCache.get(warTag);
                const promise = (async () => {
                  const warPollKey = "coc_extra_cwl_war_poll:" + warTag;
                  const lastWarPoll = Number(await this.ctx.storage.get(warPollKey)) || 0;
                  if (Date.now() - lastWarPoll < 10 * 60 * 1000) return null;
                  try { const war = await this.cocTrackingRequest("/clanwarleagues/wars/" + tagPath(warTag)); await this.ctx.storage.put(warPollKey, Date.now()); return { warTag, war }; }
                  catch (error) { if (error?.code !== "COC_RATE_LIMITED") await this.ctx.storage.put(warPollKey, Date.now()); throw error; }
                })();
                cwlWarApiCache.set(warTag, promise);
                return promise;
              };
              const cwlWarResults = await Promise.allSettled(latestKnownRound.map(loadCwlWar));
              cached.cwlWars = cwlWarResults.filter((result) => result.status === "fulfilled" && result.value).map((result) => result.value);
            }
          } else if (cwlResult?.reason?.code !== 'COC_RATE_LIMITED') await this.ctx.storage.put(cwlKey, now);
        }
        clanApiCache.set(tag, cached);
      }
    };
    await Promise.all(Array.from({ length: Math.min(2, uniqueClanTags.length) }, () => fetchClanWorker()));
    for (const entry of selected) {
      const { guildId, tag, record } = entry;
      if (!/^\d{16,22}$/.test(guildId) || !/^#[0289PYLQGRJCUV]{3,15}$/.test(tag)) continue;
      try {
        const cachedClan = clanApiCache.get(tag);
        if (cachedClan?.error) throw cachedClan.error;
        const clan = cachedClan?.clan;
        if (!clan) throw new Error("Clan API prefetch result missing.");
        const fresh = buildTrackedClanSnapshot(clan);
        if (cachedClan.war) {
          const warSnapshot = buildTrackedClanWarSnapshot(cachedClan.war, tag);
          if (warSnapshot) fresh.currentWar = warSnapshot;
        }
        if (cachedClan.warLog) fresh.warLog = buildTrackedClanWarLogSnapshot(cachedClan.warLog);
        if (cachedClan.capitalRaidSeason) fresh.capitalRaidSeason = buildTrackedClanCapitalRaidSnapshot(cachedClan.capitalRaidSeason);
        if (cachedClan.cwlGroup) fresh.cwlGroup = buildTrackedClanCwlGroupSnapshot(cachedClan.cwlGroup, cachedClan.cwlWars || [], tag);
        if (!cachedClan.war && cachedClan.warError && cachedClan.warError.code !== "COC_RATE_LIMITED") {
          console.warn("BOT-COC-LIO tracked clan War poll unavailable [" + tag + "]:", String(cachedClan.warError?.message || cachedClan.warError).slice(0, 160));
        }
        const previous = record.snapshot && typeof record.snapshot === "object" && !Array.isArray(record.snapshot) ? record.snapshot : {};
        const snapshot = mergeTrackedClanSnapshot(previous, fresh);
        const changes = diffTrackedClanSnapshots(previous, snapshot);
        const latest = await this.ctx.storage.get("tracked_clans") || {};
        const currentRecord = latest[guildId]?.[tag];
        if (!currentRecord) continue;
        const subscribers = normalizeTrackingSubscribers(currentRecord);
        if (!subscribers.length) continue;
        if (changes.length) {
          const clanName = clan.name || currentRecord.name || tag;
          const baseLocale = subscribers[0]?.locale || currentRecord.locale || "vi";
          const content = buildTrackedClanNotificationContent({
            clanName,
            clanTag: tag,
            changes,
            locale: baseLocale
          });
          const localizedSubscribers = subscribers.map((subscriber) => {
            const selectedChanges = filterTrackingChangesForSubscriber(changes, subscriber, true);
            return {
              ...subscriber,
              content: selectedChanges.length ? buildTrackedClanNotificationContent({
                clanName,
                clanTag: tag,
                changes: selectedChanges,
                locale: subscriber.locale
              }) : ""
            };
          });
          await this.queueChangeNotification({
            kind: "clan",
            iconUrl: clan.badgeUrls?.small || clan.badgeUrls?.medium || clan.badgeUrls?.large || "",
            guildId,
            tag,
            channelId: String(currentRecord.channelId || subscribers[0].channelId),
            subscribers: localizedSubscribers,
            locale: baseLocale,
            content,
            changes,
            previousLastPollAt: record.lastPollAt,
            previousSnapshot: previous,
            nextSnapshot: snapshot
          });
          notified++;
        }
        await this.withUserStorageLock(async () => {
          const current = await this.ctx.storage.get("tracked_clans") || {};
          const currentSubscription = current[guildId]?.[tag];
          if (!currentSubscription || !normalizeTrackingSubscribers(currentSubscription).length) return;
          if (!changes.length && Date.now() - Number(currentSubscription.lastPollAt || 0) < 300000) return;
          currentSubscription.snapshot = snapshot;
          currentSubscription.name = String(clan.name || currentSubscription.name || tag).slice(0, 80);
          currentSubscription.lastPollAt = Date.now();
          await this.ctx.storage.put("tracked_clans", current);
        });
        checked++;
      } catch (error) {
        if (error?.code !== "COC_RATE_LIMITED") console.error("BOT-COC-LIO tracked clan poll failed [" + tag + "]:", String(error?.message || error).slice(0, 180));
      }
    }
    return { checked, notified, total: entries.length };
  }
  async getCocApiCheck() {
    return await this.ctx.storage.get("coc_api_check") || {
      state: this.env.COC_API_TOKEN ? "pending" : "missing_secret"
    };
  }
  async checkCocApi() {
    const previous = await this.ctx.storage.get("coc_api_check");
    const now = Date.now();
    if (previous?.nextCheckAt && previous.nextCheckAt > now) return previous;
    if (!this.env.COC_API_TOKEN) {
      const missing = { state: "missing_secret", checkedAt: now, nextCheckAt: now + 15 * 60 * 1e3 };
      await this.ctx.storage.put("coc_api_check", missing);
      return missing;
    }
    try {
      const result = await cocApi(this.env, "/clans?name=RoyaleAPI&limit=1", { noCache: true, metricTarget: this });
      const success = {
        state: "ok",
        checkedAt: now,
        nextCheckAt: now + 6 * 60 * 60 * 1e3,
        resultCount: Array.isArray(result?.items) ? result.items.length : 0
      };
      await this.ctx.storage.put("coc_api_check", success);
      console.log("BOT-COC-LIO game API check: OK");
      return success;
    } catch (error) {
      const failure = {
        state: "error",
        checkedAt: now,
        nextCheckAt: now + 15 * 60 * 1e3,
        error: String(error?.message || error).slice(0, 240)
      };
      await this.ctx.storage.put("coc_api_check", failure);
      console.error("BOT-COC-LIO game API check failed:", failure.error);
      return failure;
    }
  }
  async ensureCommands() {
    if (!this.env.DISCORD_BOT_TOKEN || !this.env.DISCORD_APPLICATION_ID) return { ready: false };
    const cleanupMarker = "legacy_wizard_data_cleanup_v1";
    if (!await this.ctx.storage.get(cleanupMarker)) {
      await this.withUserStorageLock(async () => {
        let deletedKeys = 0;
        for (const prefix of ["wizard:verified:", "wizard:user:"]) {
          let startAfter;
          while (true) {
            const options = { prefix, limit: 128 };
            if (startAfter) options.startAfter = startAfter;
            const entries = await this.ctx.storage.list(options);
            const keys = Array.from(entries.keys());
            if (!keys.length) break;
            await this.ctx.storage.delete(keys);
            deletedKeys += keys.length;
            startAfter = keys[keys.length - 1];
            if (keys.length < 128) break;
          }
        }
        await this.ctx.storage.put(cleanupMarker, { completedAt: Date.now(), deletedKeys });
      });
    }
    const marker = this.env.DISCORD_APPLICATION_ID + ":coc-only-slash-v3";
    if (await this.ctx.storage.get("commands_registration") === marker) return { ready: true, registered: false };
    const count = await registerCommands(this.env, this);
    await this.ctx.storage.put("commands_registration", marker);
    return { ready: true, registered: true, count };
  }
  async getTrackingAlarmStatus(kind) {
    const stored = await this.ctx.storage.get("tracking_alarm_status");
    const item = stored && stored[kind];
    if (!stored || Date.now() - Number(stored.at || 0) > 9e4 || !item) {
      throw new Error("Tracking alarm status is not fresh.");
    }
    if (item.state !== "ok") {
      throw new Error(String(item.error || "Tracking alarm task failed."));
    }
    return item.result && typeof item.result === "object" ? item.result : {};
  }
  async getCocTrackingRateLimit() {
    const state = await this.ctx.storage.get('coc_tracking_rate_limit');
    const until = Number(state?.until || 0);
    const now = Date.now();
    return { blocked: until > now, retryInMs: Math.max(0, until - now), strikes: Math.max(0, Number(state?.strikes || 0)) };
  }
  async noteCocTrackingRateLimit(retryAfterMs = 0, path = '') {
    return this.withUserStorageLock(async () => {
      const now = Date.now();
      const state = await this.ctx.storage.get('coc_tracking_rate_limit') || {};
      const currentUntil = Number(state.until || 0);
      const strikes = currentUntil > now ? Math.max(1, Number(state.strikes || 1)) : Math.max(1, Number(state.strikes || 0) + 1);
      const exponentialDelay = Math.min(300000, 30000 * Math.pow(2, Math.min(4, strikes - 1)));
      const delay = Math.min(86400000, Math.max(exponentialDelay, Number(retryAfterMs) || 0));
      const until = Math.max(currentUntil, now + delay);
      const route = String(path || '').includes('/players/') ? 'players' : String(path || '').includes('currentwar') ? 'war' : 'clans';
      await this.ctx.storage.put('coc_tracking_rate_limit', { until, strikes, last429At: now, lastDelayMs: until - now, route });
      console.warn('BOT-COC-LIO tracking paused by API rate limit for ' + Math.ceil((until - now) / 1000) + 's.');
      return { blocked: true, retryInMs: until - now, strikes };
    });
  }
  async clearCocTrackingRateLimitIfExpired() {
    return this.withUserStorageLock(async () => {
      const state = await this.ctx.storage.get('coc_tracking_rate_limit');
      if (!state) return true;
      if (Number(state.until || 0) > Date.now()) return false;
      await this.ctx.storage.delete('coc_tracking_rate_limit');
      return true;
    });
  }
  async scheduleRecovery() {
    const target = Date.now() + 15e3;
    const currentAlarm = await this.ctx.storage.getAlarm();
    if (currentAlarm === null || currentAlarm > target) {
      await this.ctx.storage.setAlarm(target);
    }
  }
  async alarm() {
    const alarmStartedAt = Date.now();
    try {
      await this.ensure();
    } catch (error) {
      console.error("BOT-COC-LIO alarm Gateway recovery failed:", String(error?.message || error).slice(0, 180));
    }
    const run = async (operation) => {
      try {
        return { state: "ok", result: await operation() };
      } catch (error) {
        return { state: "error", error: String(error?.message || error).slice(0, 180) };
      }
    };
    const pendingPolls = new Map([
      ["players", run(() => this.pollTrackedPlayers())],
      ["clans", run(() => this.pollTracked())]
    ]);
    let players = { state: "error", error: "Player poll did not complete." };
    let clans = { state: "error", error: "Clan poll did not complete." };
    let earlyDelivery = null;
    while (pendingPolls.size) {
      const completed = await Promise.race(
        [...pendingPolls.entries()].map(([kind, promise]) => promise.then((result) => ({ kind, result })))
      );
      pendingPolls.delete(completed.kind);
      if (completed.kind === "players") players = completed.result;
      else clans = completed.result;
      if (!earlyDelivery && completed.result.state === "ok" && Number(completed.result.result?.notified || 0) > 0) {
        earlyDelivery = await run(() => this.flushChangeNotificationOutbox());
      }
    }
    const delivery = await run(() => this.flushChangeNotificationOutbox());
    await this.ctx.storage.put("tracking_alarm_status", {
      at: Date.now(), players, clans, delivery, earlyDelivery
    });
    const nextAlarmAt = Math.max(alarmStartedAt + 15e3, Date.now() + 5e3);
    await this.ctx.storage.setAlarm(nextAlarmAt);
  }
};
async function controlAllowed(req, env) {
  return verifySharedSecret(req.headers.get("X-Bot-Control") || "", env.BOT_CONTROL_SECRET);
}
__name(controlAllowed, "controlAllowed");
const TRACKING_ICON_ORIGIN = 'https://bot-coc-lio.coc-lio-bot.workers.dev';
const TRACKING_ICON_ART = {"trophies":"<g fill='none' stroke='#fff4c2' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'><path d='M34 22h28v16c0 12-6 20-14 20s-14-8-14-20z' fill='#f6c343' stroke='#a9651c'/><path d='M34 29H22v8c0 8 6 13 14 13M62 29h12v8c0 8-6 13-14 13' stroke='#f7d66a'/><path d='M48 58v12M36 74h24' stroke='#ffe8a3' stroke-width='6'/></g>","village":"<g stroke='#fff0cf' stroke-width='4' stroke-linejoin='round'><path d='M18 45 48 20l30 25v29H18z' fill='#d18a43'/><path d='M12 46 48 15l36 31-7 8-29-25-29 25z' fill='#b94b32'/><path d='M39 54h18v20H39z' fill='#663b2e'/><path d='M27 48h10v10H27zM60 48h10v10H60z' fill='#8bd3ee' stroke='#f4ead6'/></g>","resources":"<g stroke='#fff4c4' stroke-width='4' stroke-linejoin='round'><ellipse cx='34' cy='65' rx='19' ry='8' fill='#d89426'/><path d='M15 55v10c0 5 9 9 19 9s19-4 19-9V55' fill='#f2bb39'/><ellipse cx='34' cy='55' rx='19' ry='8' fill='#ffd35e'/><path d='M58 18 78 40 62 67 43 43z' fill='#b55fe5' stroke='#f3c8ff'/><path d='m58 18 4 28-19-3z' fill='#e7a7ff' stroke='none'/></g>","army":"<g stroke='#fff4dd' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'><path d='m24 22 49 52M72 19 23 75' stroke='#a9d9ef' stroke-width='9'/><path d='m16 15 20 5-10 16zM80 12l-4 21-16-11zM16 83l4-21 16 11zM80 82 60 77l10-16z' fill='#e8f5ff' stroke='#b9d7e7'/><circle cx='48' cy='48' r='9' fill='#f5c14b' stroke='#fff0ae'/></g>","heroes":"<g stroke='#fff0c2' stroke-width='4' stroke-linejoin='round'><path d='M20 70 24 32l17 12 7-22 8 22 17-12 4 38z' fill='#e4a82e' stroke='#a65c24'/><path d='M28 58h40v18H28z' fill='#437cc5'/><path d='M40 57h16v19H40z' fill='#e6c38b'/><path d='m35 31 13-12 13 12' fill='none' stroke='#ffeb9d'/></g>","magic":"<g stroke='#fff2ff' stroke-width='4' stroke-linejoin='round'><path d='M37 18h22M41 18v17L25 65c-4 8 1 14 10 14h26c9 0 14-6 10-14L55 35V18' fill='#7a48c7' stroke='#e6caff'/><path d='M31 61c10-7 23 7 36-1l5 10c2 5-2 8-9 8H33c-7 0-11-4-8-9z' fill='#56d4e9' stroke='#a7f5ff'/><path d='m47 42 4 9 9 2-8 5 1 9-6-7-9 2 5-8-4-8z' fill='#fff2a8' stroke='none'/></g>","achievements":"<g stroke='#fff2c5' stroke-width='4' stroke-linejoin='round'><path d='M30 53 21 81l19-8 8 12 8-12 19 8-9-28' fill='#e85b55'/><circle cx='48' cy='39' r='22' fill='#f4bc37' stroke='#a96d24'/><path d='m48 23 5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z' fill='#fff0a6' stroke='#c1872c'/></g>","clan":"<g stroke='#fff0d0' stroke-width='4' stroke-linejoin='round'><path d='M48 14 77 25v20c0 19-12 30-29 38C31 75 19 64 19 45V25z' fill='#3b79b8' stroke='#d2e9ff'/><circle cx='48' cy='38' r='9' fill='#f7c45a' stroke='#ffedb3'/><circle cx='33' cy='45' r='6' fill='#ffdf88'/><circle cx='63' cy='45' r='6' fill='#ffdf88'/><path d='M31 64c2-11 9-16 17-16s15 5 17 16' fill='#e1a34b'/></g>","war":"<g stroke='#fff1d0' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'><path d='M48 13 77 24v21c0 18-12 30-29 38C31 75 19 63 19 45V24z' fill='#bb493f' stroke='#ffe1c2'/><path d='m31 30 34 37M65 30 31 67' stroke='#fff0d8' stroke-width='7'/><path d='m25 24 16 4-9 14zM71 24l-7 18-9-14z' fill='#e8bd6a'/></g>","capital":"<g stroke='#fff0d0' stroke-width='4' stroke-linejoin='round'><path d='M17 75V39l13 8V30l18 13 18-13v17l13-8v36z' fill='#7b6bc0'/><path d='M12 75h72' stroke='#e8c47b' stroke-width='7'/><path d='M39 55h18v20H39z' fill='#f1bb54'/><path d='M24 50h9v11h-9zM63 50h9v11h-9z' fill='#bce8ff'/><path d='M42 30V17h12v13' fill='#d9d4ff'/></g>"};
function trackingIconSvg(name) {
  const key = String(name || '').toLowerCase();
  const art = TRACKING_ICON_ART[key];
  if (!art) return '';
  const backgrounds = { trophies:['#6e3c0c','#f7c44f'], village:['#63301f','#df9450'], resources:['#145b64','#28b9b1'], army:['#163d68','#6aa5d6'], heroes:['#653b17','#e4a82e'], magic:['#42236f','#a45be0'], achievements:['#713526','#f1a944'], clan:['#163c75','#4d97d6'], war:['#6e2424','#d9534f'], capital:['#342b76','#8a79d9'] };
  const colors = backgrounds[key] || ['#253c64','#5b91c9'];
  return "<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'><defs><linearGradient id='bg' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='" + colors[0] + "'/><stop offset='1' stop-color='" + colors[1] + "'/></linearGradient><radialGradient id='shine'><stop offset='0' stop-color='#ffffff' stop-opacity='.28'/><stop offset='1' stop-color='#ffffff' stop-opacity='0'/></radialGradient></defs><rect x='3' y='3' width='90' height='90' rx='22' fill='url(#bg)' stroke='#fff4d2' stroke-opacity='.8' stroke-width='3'/><circle cx='26' cy='22' r='32' fill='url(#shine)'/><path d='M13 80 Q48 91 83 80' fill='none' stroke='#ffffff' stroke-opacity='.18' stroke-width='3'/><g>" + art + "</g></svg>";
}
__name(trackingIconSvg, 'trackingIconSvg');
function trackingIconResponse(req, url) {
  const rawName = String(url.pathname.slice('/icons/'.length)).toLowerCase();
  const name = rawName.endsWith('.svg') ? rawName.slice(0, -4) : rawName;
  const svg = trackingIconSvg(name);
  if (!svg) return new Response('Not found', {status:404});
  const headers = {'content-type':'image/svg+xml; charset=utf-8','cache-control':'public, max-age=86400, s-maxage=604800, immutable','access-control-allow-origin':'*','x-content-type-options':'nosniff'};
  return new Response(req.method === 'HEAD' ? null : svg, {status:200,headers});
}
__name(trackingIconResponse, 'trackingIconResponse');

var index_default = {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if ((req.method === 'GET' || req.method === 'HEAD') && u.pathname.startsWith('/icons/')) return trackingIconResponse(req, u);
    if (req.method === "GET" && u.pathname === "/") return json({ "t\xEAn d\u1ECBch v\u1EE5": "BOT-COC-LIO", "tr\u1EA1ng th\xE1i": "s\u1EB5n s\xE0ng" });
    if (req.method === "GET" && u.pathname === "/health/coc") {
      if (!await controlAllowed(req, env)) return new Response("Not found", { status: 404 });
      if (!env.COC_API_TOKEN) return json({ "d\u1ECBch v\u1EE5": "BOT-COC-LIO", "api tr\xF2 ch\u01A1i": "thi\u1EBFu kh\xF3a API" }, 503);
      try {
        const result = await cocApi(env, "/clans?name=RoyaleAPI&limit=1", { noCache: true });
        return json({
          "d\u1ECBch v\u1EE5": "BOT-COC-LIO",
          "api tr\xF2 ch\u01A1i": "\u0111\xE3 k\u1EBFt n\u1ED1i",
          "m\xE1y ch\u1EE7 trung gian": "c\xF3 th\u1EC3 truy c\u1EADp",
          "ki\u1EC3m tra t\xECm ki\u1EBFm": "th\xE0nh c\xF4ng",
          "s\u1ED1 k\u1EBFt qu\u1EA3": Array.isArray(result?.items) ? result.items.length : 0
        });
      } catch (error) {
        return json({
          "d\u1ECBch v\u1EE5": "BOT-COC-LIO",
          "api tr\xF2 ch\u01A1i": "l\u1ED7i",
          "chi ti\u1EBFt": String(error?.message || error).slice(0, 240)
        });
      }
    }
    if (req.method === "GET" && u.pathname === "/health") {
      if (!await controlAllowed(req, env)) {
        return json({ "d\u1ECBch v\u1EE5": "BOT-COC-LIO", "tr\u1EA1ng th\xE1i": "s\u1EB5n s\xE0ng", "chi ti\u1EBFt": "th\xF4ng tin ch\u1EA9n \u0111o\xE1n \u0111\u01B0\u1EE3c gi\u1EDBi h\u1EA1n cho ch\u1EE7 bot" });
      }
      const stub = env.BOT_GATEWAY.getByName("primary");
      const status = await stub.getStatus();
      const check = await stub.getCocApiCheck();
      const gameApi = {
        "tr\u1EA1ng th\xE1i": check.state === "ok" ? "\u0111\xE3 k\u1EBFt n\u1ED1i" : check.state === "error" ? "l\u1ED7i" : check.state === "missing_secret" ? "thi\u1EBFu kh\xF3a API" : "\u0111ang ch\u1EDD ki\u1EC3m tra",
        "th\u1EDDi \u0111i\u1EC3m ki\u1EC3m tra": check.checkedAt || null,
        "l\u1EA7n ki\u1EC3m tra ti\u1EBFp theo": check.nextCheckAt || null,
        ...check.resultCount !== void 0 ? { "s\u1ED1 k\u1EBFt qu\u1EA3": check.resultCount } : {},
        ...check.error ? { "chi ti\u1EBFt l\u1ED7i": translateApiError(check.error) } : {}
      };
      return json({
        "d\u1ECBch v\u1EE5": "BOT-COC-LIO",
        "\u0111\xE3 c\u1EA5u h\xECnh": Boolean(env.DISCORD_BOT_TOKEN && env.DISCORD_APPLICATION_ID && env.DISCORD_PUBLIC_KEY),
        "k\u1EBFt n\u1ED1i API tr\xF2 ch\u01A1i": gameApi,
        "tr\u1EA1ng th\xE1i k\u1EBFt n\u1ED1i": translateGatewayState(status.state),
        "\u0111ang tr\u1EF1c tuy\u1EBFn": Boolean(status.online),
        "c\xE1ch nh\u1EADp l\u1EC7nh": "Ch\u1EC9 s\u1EED d\u1EE5ng /coc \u0111\u1EC3 m\u1EDF b\u1EA3ng \u0111i\u1EC1u khi\u1EC3n.",
        "s\u1ED1 m\xE1y ch\u1EE7 \u0111\xE3 tham gia": status.guildCount || 0,
        "t\xEAn bot": status.username || "BOT-COC-LIO",
        "c\u1EADp nh\u1EADt l\xFAc": status.updatedAt || null,
        "k\u1EBFt n\u1ED1i th\xE0nh c\xF4ng g\u1EA7n nh\u1EA5t": status.lastReadyAt || null,
        "ph\u1EA3n h\u1ED3i Gateway g\u1EA7n nh\u1EA5t": status.lastAckAt || null,
        ...status.error ? { "chi ti\u1EBFt l\u1ED7i k\u1EBFt n\u1ED1i": translateApiError(status.error) } : {}
      });
    }
    if (req.method === "GET" && u.pathname === "/health/commands") {
      if (!await controlAllowed(req, env)) return new Response("Not found", { status: 404 });
      try {
        const registration = await env.BOT_GATEWAY.getByName("primary").ensureCommands();
        const commands = await discord(env, "/applications/" + env.DISCORD_APPLICATION_ID + "/commands?with_localizations=true");
        return json({
          "d\u1ECBch v\u1EE5": "BOT-COC-LIO",
          "ng\xF4n ng\u1EEF b\u1EA3n d\u1ECBch": "Ti\u1EBFng Vi\u1EC7t",
          "tr\u1EA1ng th\xE1i c\u1EADp nh\u1EADt l\u1EC7nh": registration.registered ? "v\u1EEBa \u0111\u0103ng k\xFD l\u1EA1i" : "\u0111\xE3 \u0111\u0103ng k\xFD tr\u01B0\u1EDBc \u0111\xF3",
          "s\u1ED1 l\u1EC7nh v\u1EEBa \u0111\u0103ng k\xFD": registration.count || 0,
          "s\u1ED1 l\u1EC7nh": Array.isArray(commands) ? commands.length : 0,
          "c\xE1c l\u1EC7nh \u0111\xE3 \u0111\u0103ng k\xFD": (commands || []).map((command) => ({
            "lo\u1EA1i l\u1EC7nh": command.type === 2 ? "menu ng\u01B0\u1EDDi d\xF9ng" : command.type === 3 ? "menu tin nh\u1EAFn" : "slash",
            "t\xEAn l\u1EC7nh": command.name_localizations?.vi || command.name,
            "m\xF4 t\u1EA3": command.description_localizations?.vi || command.description,
            "tham s\u1ED1": (command.options || []).map((option) => ({
              "t\xEAn tham s\u1ED1": option.name_localizations?.vi || option.name,
              "m\xF4 t\u1EA3 tham s\u1ED1": option.description_localizations?.vi || option.description
            }))
          }))
        });
      } catch (error) {
        return json({
          "d\u1ECBch v\u1EE5": "BOT-COC-LIO",
          "tr\u1EA1ng th\xE1i ki\u1EC3m tra": "kh\xF4ng th\xE0nh c\xF4ng",
          "chi ti\u1EBFt": String(error?.message || error).slice(0, 240)
        }, 502);
      }
    }
    if (req.method === "POST" && u.pathname === "/discord/interactions") {
      let body;
      try {
        body = await readRequestBodyBounded(req, MAX_INTERACTION_BODY_BYTES);
      } catch (error) {
        return new Response(
          error?.code === "REQUEST_BODY_TOO_LARGE" ? "Payload too large" : "Invalid request body",
          { status: error?.code === "REQUEST_BODY_TOO_LARGE" ? 413 : 400 }
        );
      }
      if (!await verifyDiscordInteractionRequest(req, body, env.DISCORD_PUBLIC_KEY || "")) return new Response("Invalid signature", { status: 401 });
      let i;
      try {
        i = JSON.parse(new TextDecoder().decode(body));
      } catch {
        return new Response("Invalid JSON", { status: 400 });
      }
      if (i.type === 1) return json({ type: 1 });
      if (i.type === 2) {
        ctx.waitUntil(completeDeferredInteraction(i, env, () => handleCommand(i, env, ctx)).catch((error) => {
          console.error("BOT-COC-LIO deferred command failed:", String(error?.message || error).slice(0, 140));
        }));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      if (i.type === 3 && isDeferredOwnerManagementInteraction(i)) {
        ctx.waitUntil(completeDeferredOwnerManagement(i, env, ctx).catch((error) => {
          console.error("BOT-COC-LIO deferred owner interaction failed:", String(error?.message || error).slice(0, 140));
        }));
        if (!isEphemeralSourceMessage(i)) {
          return json({ type: 5, data: { flags: EPHEMERAL } });
        }
        return json({
          type: 7,
          data: {
            content: tr(i, "\u0110ang t\u1EA3i qu\u1EA3n l\xFD ng\u01B0\u1EDDi d\xF9ng\u2026", "Loading user management\u2026"),
            embeds: [],
            components: [],
            allowed_mentions: { parse: [] }
          }
        });
      }
      if (i.type === 3 && isDeferredComponentInteraction(i)) {
        const activityAction = getUserActivityActionKey(i.data?.custom_id, i.data?.values?.[0]);
        if (activityAction) ctx.waitUntil(recordUserActivity(env, i, activityAction));
        ctx.waitUntil(completeDeferredInteraction(i, env, () => handleComponentInteraction(i, env, ctx)).catch((error) => {
          console.error("BOT-COC-LIO deferred component failed:", String(error?.message || error).slice(0, 140));
        }));
        if (isPrivateOnlyComponentInteraction(i) && !isEphemeralSourceMessage(i)) {
          return json({ type: 5, data: { flags: EPHEMERAL } });
        }
        return json({ type: 6 });
      }
      if (i.type === 3) {
        const activityAction = getUserActivityActionKey(i.data?.custom_id, i.data?.values?.[0]);
        if (activityAction) ctx.waitUntil(recordUserActivity(env, i, activityAction));
        try {
          return await handleComponentInteraction(i, env, ctx);
        } catch (e) {
          return responseMessage(localizedError(i, e), void 0, i);
        }
      }
      if (i.type === 5) {
        ctx.waitUntil(completeDeferredInteraction(i, env, () => handleModalSubmit(i, env, ctx)).catch((error) => {
          console.error("BOT-COC-LIO deferred modal failed:", String(error?.message || error).slice(0, 140));
        }));
        return json({ type: 5, data: { flags: EPHEMERAL } });
      }
      return new Response(null, { status: 204 });
    }
    if (u.pathname.startsWith("/api/v1/players/")) {
      if (!await controlAllowed(req, env)) return json({ error: "Unauthorized" }, 401);
      const stub = env.BOT_GATEWAY.getByName("primary");
      const guildId = String(u.searchParams.get("guild_id") || "");
      if (req.method === "GET" && u.pathname === "/api/v1/players/tracked") {
        if (!/^\d{16,22}$/.test(guildId)) return json({ error: "guild_id must be a valid Discord snowflake." }, 400);
        const items = await stub.getTrackedPlayers(guildId);
        return json({ guild_id: guildId, items: items.map((record) => ({
          tag: record.tag,
          name: record.name,
          channel_id: record.channelId,
          locale: record.locale,
          added_at: record.addedAt,
          last_poll_at: record.lastPollAt,
          summary: {
            town_hall_level: record.snapshot.townHallLevel ?? null,
            exp_level: record.snapshot.expLevel ?? null,
            trophies: record.snapshot.trophies ?? null,
            war_stars: record.snapshot.warStars ?? null,
            clan_name: record.snapshot.clanName ?? null,
            clan_tag: record.snapshot.clanTag ?? null,
            league: record.snapshot.league ?? null
          }
        })) });
      }
      if (req.method === "GET" && u.pathname === "/api/v1/players/history") {
        const tag = normalizePlayerTag(u.searchParams.get("player_tag"));
        if (!/^\d{16,22}$/.test(guildId) || !tag) return json({ error: "Valid guild_id and player_tag are required." }, 400);
        return json({ guild_id: guildId, player_tag: tag, items: await stub.getTrackedPlayerHistory(guildId, tag) });
      }
      if (req.method === "DELETE" && u.pathname === "/api/v1/players/tracked") {
        const tag = normalizePlayerTag(u.searchParams.get("player_tag"));
        if (!/^\d{16,22}$/.test(guildId) || !tag) return json({ error: "Valid guild_id and player_tag are required." }, 400);
        const removed = await stub.untrackPlayer(guildId, tag);
        return json({ guild_id: guildId, player_tag: tag, removed, history_retained: true });
      }
      if (req.method === "POST" && u.pathname === "/api/v1/players/tracked") {
        let payload;
        try {
          const body = await readRequestBodyBounded(req, 16384);
          payload = JSON.parse(new TextDecoder().decode(body));
        } catch (error) {
          const tooLarge = error?.code === "REQUEST_BODY_TOO_LARGE";
          return json({ error: tooLarge ? "Request body too large." : "Invalid JSON body." }, tooLarge ? 413 : 400);
        }
        const targetGuild = String(payload?.guild_id || "");
        const channelId = String(payload?.channel_id || "");
        const tag = normalizePlayerTag(payload?.player_tag);
        if (!/^\d{16,22}$/.test(targetGuild) || !/^\d{16,22}$/.test(channelId) || !tag) {
          return json({ error: "guild_id, channel_id and a valid player_tag are required." }, 400);
        }
        try {
          const channel = await discord(env, "/channels/" + encodeURIComponent(channelId));
          if (String(channel?.guild_id || "") !== targetGuild || ![0, 5, 10, 11, 12].includes(Number(channel?.type))) {
            return json({ error: "channel_id must be a message-capable channel in the specified guild." }, 400);
          }
          const player = await cocApi(env, "/players/" + tagPath(tag), { noCache: true, maxAttempts: 1 });
          if (normalizePlayerTag(player?.tag) !== tag) return json({ error: "The player API returned a mismatched tag." }, 502);
          const result = await stub.trackPlayer(targetGuild, channelId, player, payload?.locale || "vi");
          return json({
            guild_id: targetGuild,
            channel_id: channelId,
            player_tag: tag,
            name: result.name,
            tracked: true,
            added: result.added,
            count: result.count,
            baseline_saved: true
          }, result.added ? 201 : 200);
        } catch (error) {
          return json({ error: String(error?.message || error).slice(0, 220) }, 502);
        }
      }
      return json({ error: "Not found." }, 404);
    }
    if (req.method === "POST" && u.pathname.startsWith("/admin/")) {
      if (!await controlAllowed(req, env)) return new Response("Unauthorized", { status: 401 });
      const stub = env.BOT_GATEWAY.getByName("primary");
      if (u.pathname === "/admin/prepare-rollback") {
        try {
          const result = await stub.prepareLegacyUserActivityIndexForRollback();
          return json({
            "d\u1ECBch v\u1EE5": "BOT-COC-LIO",
            "tr\u1EA1ng th\xE1i chu\u1EA9n b\u1ECB rollback": "th\xE0nh c\xF4ng",
            "s\u1ED1 h\u1ED3 s\u01A1 trong ch\u1EC9 m\u1EE5c c\u0169": result.totalUsers,
            "ch\u1EC9 m\u1EE5c ph\xE2n trang \u0111\u01B0\u1EE3c gi\u1EEF nguy\xEAn": true
          });
        } catch (error) {
          return json({
            "d\u1ECBch v\u1EE5": "BOT-COC-LIO",
            "tr\u1EA1ng th\xE1i chu\u1EA9n b\u1ECB rollback": "th\u1EA5t b\u1EA1i",
            "chi ti\u1EBFt": String(error?.message || error).slice(0, 180),
            "l\u01B0u \xFD": "Kh\xF4ng rollback v\u1EC1 b\u1EA3n \u0111\u1ECDc ch\u1EC9 m\u1EE5c c\u0169 khi b\u01B0\u1EDBc n\xE0y th\u1EA5t b\u1EA1i."
          }, 503);
        }
      }
      if (u.pathname === "/admin/start") {
        const s = await stub.start();
        await stub.scheduleRecovery();
        return json(s);
      }
      if (u.pathname === "/admin/status") return json(await stub.getStatus());
      if (u.pathname === "/admin/register-commands") return json({ registered: await registerCommands(env) });
    }
    return new Response("Not found", { status: 404 });
  },
  async scheduled(event, env, ctx) {
    const stub = env.BOT_GATEWAY.getByName("primary");
    const run = /* @__PURE__ */ __name(async (task, operation) => {
      const startedAt = Date.now();
      const persist = /* @__PURE__ */ __name(async (state, error = "") => {
        const finishedAt = Date.now();
        try {
          await stub.recordScheduledTask({
            name: task,
            state,
            startedAt,
            finishedAt,
            durationMs: finishedAt - startedAt,
            error
          });
        } catch (storageError) {
          console.error(
            "BOT-COC-LIO scheduled status write failed [" + task + "]:",
            String(storageError?.message || storageError).slice(0, 160)
          );
        }
      }, "persist");
      try {
        const result = await operation();
        let state = "ok";
        let warning = "";
        if (task === "gateway" && !result?.online) {
          state = "warning";
          warning = "Gateway state: " + String(result?.state || "unavailable");
        } else if (task === "commands" && result?.ready !== true) {
          state = "warning";
          warning = "Discord command registration is not ready.";
        } else if (task === "coc-api" && result?.state !== "ok") {
          state = "warning";
          warning = String(result?.error || result?.state || "CoC API check is pending.");
        } else if (task === "change-notification-delivery" && Number(result?.failed || 0) > 0) {
          state = "warning";
          warning = String(result.failed) + " notification(s) are queued for retry.";
        } else if (task === "resource-alerts" && result?.status === "disabled") {
          state = "warning";
          warning = String(result.reason || "Owner alert channel is not configured.");
        } else if (task === "resource-alerts" && result?.status === "no_data") {
          state = "warning";
          warning = String(result.reason || "No alertable metrics are currently available.");
        }
        await persist(state, warning);
        const quietAlertState = task === "resource-alerts" && ["disabled", "no_data"].includes(String(result?.status || ""));
        if (state !== "ok" && !quietAlertState) {
          console.warn("BOT-COC-LIO scheduled task warning [" + task + "]:", warning.slice(0, 180));
        }
        return result;
      } catch (error) {
        const detail = String(error?.message || error).slice(0, 180);
        await persist("error", detail);
        console.error("BOT-COC-LIO scheduled task failed [" + task + "]:", detail);
        return null;
      }
    }, "run");
    ctx.waitUntil((async () => {
      await run("gateway", () => stub.ensureGatewayConfig());
      await run("recovery", () => stub.scheduleRecovery());
      await run("commands", () => stub.ensureCommands());
      await run("coc-api", () => stub.checkCocApi());
      await run("tracked-clans", () => stub.getTrackingAlarmStatus("clans"));
      await run("tracked-players", () => stub.getTrackingAlarmStatus("players"));
      await run("change-notification-delivery", () => stub.getTrackingAlarmStatus("delivery"));
      await run("resource-alerts", async () => {
        const [workerMetrics, storageMetrics] = await Promise.all([stub.getWorkerAnalyticsMetrics(), stub.getDurableObjectStorageMetrics()]);
        const ownerChannel = String(env.BOT_OWNER_ALERT_CHANNEL_ID || await stub.getOwnerNotificationChannel() || "");
        if (!/^\d{16,22}$/.test(ownerChannel)) return { status: "disabled", reason: "Chưa chọn kênh nhận cảnh báo tài nguyên của chủ bot." };
        const limits = {
          doStorageBytes: env.CLOUDFLARE_DO_STORAGE_LIMIT_BYTES,
          workerRequests24h: env.CLOUDFLARE_WORKER_REQUESTS_LIMIT_24H,
          doReadUnits24h: env.CLOUDFLARE_DO_STORAGE_READ_UNITS_LIMIT_24H,
          doWriteUnits24h: env.CLOUDFLARE_DO_STORAGE_WRITE_UNITS_LIMIT_24H
        };
        const metrics = [];
        const addMetric = (key, label, currentValue, limit, unit) => {
          if (currentValue === null || currentValue === undefined || currentValue === "") return;
          const current = Number(currentValue), maximum = Number(limit);
          if (!Number.isFinite(current) || current < 0 || !Number.isFinite(maximum) || maximum <= 0) return;
          metrics.push({ key, label, currentValue: current, limit: maximum, unit, usagePercent: current / maximum * 100 });
        };
        addMetric("worker_requests_24h", "Yêu cầu Worker trong ngày UTC", workerMetrics?.requestsTodayUtc, limits.workerRequests24h, "requests");
        addMetric("do_storage_bytes", "Dung lượng SQLite Durable Object", storageMetrics?.storageBytes, limits.doStorageBytes, "bytes");
        addMetric("do_storage_read_units_24h", "Số hàng SQLite Durable Object đọc (ngày UTC)", storageMetrics?.rowsReadTodayUtc, limits.doReadUnits24h, "rows");
        addMetric("do_storage_write_units_24h", "Số hàng SQLite Durable Object ghi (ngày UTC)", storageMetrics?.rowsWrittenTodayUtc, limits.doWriteUnits24h, "rows");
        const batch = await stub.prepareResourceAlertBatch(metrics);
        if (!batch) return metrics.length ? { status: "ok", checkedMetrics: metrics.length, alerts: 0 } : { status: "no_data", reason: "Cloudflare chưa trả dữ liệu sử dụng đủ điều kiện để so sánh." };
        const fields = batch.alerts.slice(0, 5).map((item) => ({ name: item.label, value: "**" + item.usagePercent.toFixed(1) + "%** — " + new Intl.NumberFormat("vi-VN").format(Math.round(item.currentValue)) + " / " + new Intl.NumberFormat("vi-VN").format(Math.round(item.limit)) + " " + item.unit + " (mốc " + item.level + "%)", inline: false }));
        const highest = Math.max(...batch.alerts.map((item) => item.level));
        let sent = false;
        try {
          await discord(env, "/channels/" + ownerChannel + "/messages", "POST", {
            embeds: [{ title: "⚠️ BOT-COC-LIO • CẢNH BÁO TÀI NGUYÊN CLOUDFLARE", description: "Mức sử dụng đã chạm ngưỡng theo dõi. Bot sẽ tiếp tục kiểm tra và chỉ gửi khi chạm mốc cao hơn.", color: highest >= 95 ? 15158332 : 15105570, fields, footer: { text: "Giới hạn Workers Free • thống kê theo ngày UTC và dữ liệu Cloudflare" }, timestamp: new Date().toISOString() }],
            allowed_mentions: { parse: [] }
          }, "owner_resource_usage_alert");
          sent = true;
        } finally {
          await stub.completeResourceAlertBatch(batch.id, sent);
        }
        return { status: "ok", checkedMetrics: metrics.length, alerts: batch.alerts.length };
      });
      await run("tracked-player-history-retention", () => stub.cleanupTrackedPlayerHistoryBatch());
      await run("tracked-clan-history-retention", () => stub.cleanupTrackedClanHistoryBatch());
      await run("retention-cleanup", () => stub.cleanupStorageRetention());
    })());
  }
};
export {
  DiscordGateway,
  index_default as default
};