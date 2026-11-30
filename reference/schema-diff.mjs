/**
 * Schema discovery and recursive JSON snapshot comparison for BOT-COC-LIO.
 * Standalone prototype only; not imported by live Worker v298.
 */
const MISSING = Symbol('missing');

export class ChangeBudgetExceededError extends Error {
  constructor(limit) {
    super(`Snapshot comparison exceeded the configured ${limit}-event budget. No partial result was returned.`);
    this.name = 'ChangeBudgetExceededError';
    this.limit = limit;
  }
}
function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function jsonType(value) {
  if (value === MISSING) return 'missing';
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (isPlainObject(value)) return 'object';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value;
}
function validateJsonValue(value, path = '$', ancestors = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError(`Non-finite number at ${path} is not JSON-safe.`);
    return;
  }
  if (typeof value !== 'object') throw new TypeError(`Unsupported JSON value type '${typeof value}' at ${path}.`);
  if (ancestors.has(value)) throw new TypeError(`Circular reference at ${path}.`);
  ancestors.add(value);
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) validateJsonValue(value[i], `${path}[${i}]`, ancestors);
  } else {
    for (const [key, child] of Object.entries(value)) validateJsonValue(child, path === '$' ? key : `${path}.${key}`, ancestors);
  }
  ancestors.delete(value);
}

export function canonicalJson(value) {
  validateJsonValue(value);
  const normalize = (item) => {
    if (Array.isArray(item)) return item.map(normalize);
    if (isPlainObject(item)) return Object.fromEntries(Object.keys(item).sort().map((key) => [key, normalize(item[key])]));
    return item;
  };
  return JSON.stringify(normalize(value));
}

/** Observe field paths/types from one successful endpoint response. */
export function discoverJsonFields(value, options = {}) {
  validateJsonValue(value);
  const endpoint = String(options.endpoint || 'unknown');
  const observedAt = Number(options.observedAt ?? Date.now());
  if (!Number.isFinite(observedAt) || observedAt < 0) throw new RangeError('observedAt must be a non-negative timestamp.');
  const registry = new Map();
  const visit = (item, path, parentPath) => {
    const type = jsonType(item);
    let field = registry.get(path);
    if (!field) {
      field = { path, parentPath, endpoint, observedAt, types: [] };
      registry.set(path, field);
    }
    if (!field.types.includes(type)) field.types.push(type);
    if (isPlainObject(item)) {
      for (const key of Object.keys(item).sort()) visit(item[key], path === '$' ? key : `${path}.${key}`, path === '$' ? null : path);
    } else if (Array.isArray(item)) {
      for (const child of item) visit(child, `${path}[]`, path);
    }
  };
  visit(value, '$', null);
  return [...registry.values()]
    .map((field) => ({ ...field, types: [...field.types].sort(), type: field.types.length === 1 ? field.types[0] : 'mixed' }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

/** Merge observations while preserving firstSeenAt and lastSeenAt. */
export function mergeFieldRegistry(previousRegistry, observation) {
  const registry = new Map();
  for (const row of Array.isArray(previousRegistry) ? previousRegistry : []) {
    if (!row || typeof row.path !== 'string') continue;
    const endpoint = String(row.endpoint || 'unknown');
    registry.set(`${endpoint}|${row.path}`, {
      ...row,
      endpoint,
      types: Array.isArray(row.types) ? [...row.types] : [row.type].filter(Boolean),
      endpoints: Array.isArray(row.endpoints) ? [...row.endpoints] : [endpoint],
    });
  }
  for (const observed of Array.isArray(observation) ? observation : []) {
    const endpoint = String(observed.endpoint || 'unknown');
    const key = `${endpoint}|${observed.path}`;
    const types = Array.isArray(observed.types) ? observed.types : [observed.type].filter(Boolean);
    const existing = registry.get(key);
    if (!existing) {
      registry.set(key, {
        path: observed.path,
        parentPath: observed.parentPath ?? null,
        endpoint,
        endpoints: [endpoint],
        types: [...new Set(types)].sort(),
        firstSeenAt: observed.observedAt,
        lastSeenAt: observed.observedAt,
        observations: 1,
      });
    } else {
      existing.types = [...new Set([...existing.types, ...types])].sort();
      existing.firstSeenAt = Math.min(Number(existing.firstSeenAt ?? observed.observedAt), Number(observed.observedAt));
      existing.lastSeenAt = Math.max(Number(existing.lastSeenAt ?? observed.observedAt), Number(observed.observedAt));
      existing.observations = Number(existing.observations || 0) + 1;
      if (!existing.endpoints.includes(endpoint)) existing.endpoints.push(endpoint);
      existing.endpoints.sort();
      registry.set(key, existing);
    }
  }
  return [...registry.values()].sort((a, b) => a.endpoint.localeCompare(b.endpoint) || a.path.localeCompare(b.path));
}

/** FIELD_REMOVED is emitted only for a response explicitly marked complete. */
export function compareFieldSchema(previousRegistry, currentObservation, options = {}) {
  const endpoint = String(options.endpoint || currentObservation?.[0]?.endpoint || 'unknown');
  const completeSnapshot = options.completeSnapshot === true;
  const detectedAt = Number(options.detectedAt ?? Date.now());
  const previous = new Map((Array.isArray(previousRegistry) ? previousRegistry : [])
    .filter((row) => String(row.endpoint || 'unknown') === endpoint)
    .map((row) => [row.path, new Set(Array.isArray(row.types) ? row.types : [row.type].filter(Boolean))]));
  const current = new Map((Array.isArray(currentObservation) ? currentObservation : [])
    .filter((row) => String(row.endpoint || endpoint) === endpoint)
    .map((row) => [row.path, new Set(Array.isArray(row.types) ? row.types : [row.type].filter(Boolean))]));
  const events = [];
  for (const [path, types] of current) {
    const oldTypes = previous.get(path);
    if (!oldTypes) {
      events.push({ eventType: 'FIELD_DISCOVERED', path, endpoint, types: [...types].sort(), detectedAt });
      continue;
    }
    const newlyObservedTypes = [...types].filter((type) => !oldTypes.has(type)).sort();
    if (newlyObservedTypes.length) {
      events.push({
        eventType: 'FIELD_TYPE_CHANGED', path, endpoint,
        beforeTypes: [...oldTypes].sort(),
        afterTypes: [...new Set([...oldTypes, ...types])].sort(),
        newlyObservedTypes, detectedAt,
      });
    }
  }
  if (completeSnapshot) {
    for (const [path, types] of previous) {
      if (!current.has(path)) events.push({ eventType: 'FIELD_REMOVED', path, endpoint, beforeTypes: [...types].sort(), detectedAt });
    }
  }
  return events.sort((a, b) => a.path.localeCompare(b.path) || a.eventType.localeCompare(b.eventType));
}

function makeEvent(events, event, maxEvents) {
  if (events.length >= maxEvents) throw new ChangeBudgetExceededError(maxEvents);
  events.push(event);
}
function stableItemKey(item, keyFields, path) {
  if (!isPlainObject(item)) throw new TypeError(`Stable array key configured for non-object item at ${path}.`);
  const values = keyFields.map((field) => item[field]);
  if (values.some((value) => value === undefined || value === null || value === '')) throw new TypeError(`Stable array key ${keyFields.join('+')} is missing at ${path}.`);
  return values.map((value) => String(value)).join('|');
}
function indexStableArray(items, keyFields, path) {
  const indexed = new Map();
  for (const item of items) {
    const key = stableItemKey(item, keyFields, path);
    if (indexed.has(key)) throw new TypeError(`Duplicate stable array identity '${key}' at ${path}.`);
    indexed.set(key, item);
  }
  return indexed;
}

/**
 * Compare two valid JSON snapshots. arrayKeys maps exact array paths to stable
 * identity fields. completeCollections lists paths proven fully paginated.
 * Arrays without identity are compared as one value, never by array index.
 */
export function diffJsonSnapshots(previous, current, options = {}) {
  validateJsonValue(previous);
  validateJsonValue(current);
  const maxEvents = Number(options.maxEvents ?? 1000);
  if (!Number.isInteger(maxEvents) || maxEvents < 1 || maxEvents > 100000) throw new RangeError('maxEvents must be an integer between 1 and 100000.');
  const arrayKeys = options.arrayKeys || {};
  const completeCollections = new Set(options.completeCollections || []);
  const endpoint = String(options.endpoint || 'unknown');
  const detectedAt = Number(options.detectedAt ?? Date.now());
  if (!Number.isFinite(detectedAt) || detectedAt < 0) throw new RangeError('detectedAt must be a non-negative timestamp.');
  const events = [];
  const walk = (before, after, path, identity = null) => {
    if (before === MISSING || after === MISSING) {
      if (before === MISSING && after === MISSING) return;
      const added = before === MISSING;
      makeEvent(events, {
        eventType: added ? 'ADDED' : 'REMOVED', path, identity,
        beforeExists: !added, afterExists: added,
        ...(added ? { newValue: after } : { oldValue: before }),
        endpoint, detectedAt,
      }, maxEvents);
      return;
    }
    const beforeType = jsonType(before);
    const afterType = jsonType(after);
    if (beforeType !== afterType) {
      makeEvent(events, {
        eventType: 'FIELD_TYPE_CHANGED', path, identity,
        beforeExists: true, afterExists: true,
        beforeType, afterType, oldValue: before, newValue: after,
        endpoint, detectedAt,
      }, maxEvents);
      return;
    }
    if (isPlainObject(before) && isPlainObject(after)) {
      const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
      for (const key of keys) walk(
        Object.prototype.hasOwnProperty.call(before, key) ? before[key] : MISSING,
        Object.prototype.hasOwnProperty.call(after, key) ? after[key] : MISSING,
        path === '$' ? key : `${path}.${key}`,
        identity,
      );
      return;
    }
    if (Array.isArray(before) && Array.isArray(after)) {
      const keyFields = arrayKeys[path];
      if (Array.isArray(keyFields) && keyFields.length > 0) {
        const beforeIndex = indexStableArray(before, keyFields, path);
        const afterIndex = indexStableArray(after, keyFields, path);
        const keys = [...new Set([...beforeIndex.keys(), ...afterIndex.keys()])].sort();
        for (const key of keys) {
          const beforeItem = beforeIndex.has(key) ? beforeIndex.get(key) : MISSING;
          const afterItem = afterIndex.has(key) ? afterIndex.get(key) : MISSING;
          const itemIdentity = { path, keyFields: [...keyFields], key };
          if (beforeItem !== MISSING && afterItem === MISSING && !completeCollections.has(path)) continue;
          walk(beforeItem, afterItem, `${path}[${key}]`, itemIdentity);
        }
        return;
      }
      if (canonicalJson(before) !== canonicalJson(after)) makeEvent(events, {
        eventType: 'UPDATED', path, identity,
        beforeExists: true, afterExists: true,
        oldValue: before, newValue: after,
        comparison: 'whole-array-no-stable-key',
        endpoint, detectedAt,
      }, maxEvents);
      return;
    }
    if (!Object.is(before, after)) makeEvent(events, {
      eventType: 'UPDATED', path, identity,
      beforeExists: true, afterExists: true,
      oldValue: before, newValue: after,
      endpoint, detectedAt,
    }, maxEvents);
  };
  walk(previous, current, '$');
  return events;
}
