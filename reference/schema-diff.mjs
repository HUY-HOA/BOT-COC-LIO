/**
 * Schema discovery and recursive JSON snapshot comparison for BOT-COC-LIO.
 *
 * Safe standalone prototype. It does not read or write Durable Object storage
 * and is not imported by the live Worker v298.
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
  if (typeof value !== 'object') {
    throw new TypeError(`Unsupported JSON value type '${typeof value}' at ${path}.`);
  }
  if (ancestors.has(value)) throw new TypeError(`Circular reference at ${path}.`);
  ancestors.add(value);
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) validateJsonValue(value[i], `${path}[${i}]`, ancestors);
  } else {
    for (const [key, child] of Object.entries(value)) {
      validateJsonValue(child, path === '$' ? key : `${path}.${key}`, ancestors);
    }
  }
  ancestors.delete(value);
}

export function canonicalJson(value) {
  validateJsonValue(value);
  const normalize = (item) => {
    if (Array.isArray(item)) return item.map(normalize);
    if (isPlainObject(item)) {
      return Object.fromEntries(
        Object.keys(item).sort().map((key) => [key, normalize(item[key])]),
      );
    }
    return item;
  };
  return JSON.stringify(normalize(value));
}

function pushField(registry, record) {
  const previous = registry.get(record.path);
  if (!previous) {
    registry.set(record.path, {
      ...record,
      firstSeenAt: record.observedAt,
      lastSeenAt: record.observedAt,
      observations: 1,
    });
    return;
  }
  previous.lastSeenAt = record.observedAt;
  previous.observations += 1;
  previous.lastType = record.type;
  previous.lastEndpoint = record.endpoint;
}

export function discoverJsonFields(value, options = {}) {
  validateJsonValue(value);
  const endpoint = String(options.endpoint || 'unknown');
  const observedAt = Number(options.observedAt ?? Date.now());
  if (!Number.isFinite(observedAt) || observedAt < 0) {
    throw new RangeError('observedAt must be a non-negative timestamp.');
  }

  const registry = new Map();
  const visit = (item, path, parentPath) => {
    const type = jsonType(item);
    pushField(registry, { path, parentPath, type, endpoint, observedAt });
    if (isPlainObject(item)) {
      for (const key of Object.keys(item).sort()) {
        const childPath = path ? `${path}.${key}` : key;
        visit(item[key], childPath, path || null);
      }
    } else if (Array.isArray(item)) {
      for (const child of item) {
        const childPath = `${path}[]`;
        visit(child, childPath, path);
      }
    }
  };
  visit(value, '$', null);
  return [...registry.values()].sort((a, b) => a.path.localeCompare(b.path));
}

function makeEvent(events, event, maxEvents) {
  if (events.length >= maxEvents) throw new ChangeBudgetExceededError(maxEvents);
  events.push(event);
}

function stableItemKey(item, keyFields, path) {
  if (!isPlainObject(item)) {
    throw new TypeError(`Stable array key configured for non-object item at ${path}.`);
  }
  const values = keyFields.map((field) => item[field]);
  if (values.some((value) => value === undefined || value === null || value === '')) {
    throw new TypeError(`Stable array key ${keyFields.join('+')} is missing at ${path}.`);
  }
  return values.map((value) => String(value)).join('|');
}

function indexStableArray(items, keyFields, path) {
  const indexed = new Map();
  for (const item of items) {
    const key = stableItemKey(item, keyFields, path);
    if (indexed.has(key)) {
      throw new TypeError(`Duplicate stable array identity '${key}' at ${path}.`);
    }
    indexed.set(key, item);
  }
  return indexed;
}

/**
 * Compare two complete JSON snapshots.
 *
 * arrayKeys maps an exact JSON path to stable identity fields, e.g.
 * { 'memberList': ['tag'], 'troops': ['village', 'name'] }.
 * completeCollections lists array paths for which a successful full read
 * completed. Only those arrays may emit REMOVED item events. Without a
 * stable key an array is compared as one value, not by index.
 *
 * Values preserve the difference between missing and explicit null; use the
 * beforeExists/afterExists flags to interpret oldValue/newValue.
 */
export function diffJsonSnapshots(previous, current, options = {}) {
  validateJsonValue(previous);
  validateJsonValue(current);

  const maxEvents = Number(options.maxEvents ?? 1000);
  if (!Number.isInteger(maxEvents) || maxEvents < 1 || maxEvents > 100000) {
    throw new RangeError('maxEvents must be an integer between 1 and 100000.');
  }
  const arrayKeys = options.arrayKeys || {};
  const completeCollections = new Set(options.completeCollections || []);
  const endpoint = String(options.endpoint || 'unknown');
  const detectedAt = Number(options.detectedAt ?? Date.now());
  if (!Number.isFinite(detectedAt) || detectedAt < 0) {
    throw new RangeError('detectedAt must be a non-negative timestamp.');
  }

  const events = [];
  const walk = (before, after, path, identity = null) => {
    if (before === MISSING || after === MISSING) {
      if (before === MISSING && after === MISSING) return;
      const added = before === MISSING;
      makeEvent(events, {
        eventType: added ? 'ADDED' : 'REMOVED',
        path,
        identity,
        beforeExists: !added,
        afterExists: added,
        ...(added ? { newValue: after } : { oldValue: before }),
        endpoint,
        detectedAt,
      }, maxEvents);
      return;
    }

    const beforeType = jsonType(before);
    const afterType = jsonType(after);
    if (beforeType !== afterType && !(
      (beforeType === 'integer' || beforeType === 'number') &&
      (afterType === 'integer' || afterType === 'number')
    )) {
      makeEvent(events, {
        eventType: 'FIELD_TYPE_CHANGED',
        path,
        identity,
        beforeExists: true,
        afterExists: true,
        beforeType,
        afterType,
        oldValue: before,
        newValue: after,
        endpoint,
        detectedAt,
      }, maxEvents);
      return;
    }

    if (isPlainObject(before) && isPlainObject(after)) {
      const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
      for (const key of keys) {
        walk(
          Object.prototype.hasOwnProperty.call(before, key) ? before[key] : MISSING,
          Object.prototype.hasOwnProperty.call(after, key) ? after[key] : MISSING,
          path === '$' ? key : `${path}.${key}`,
          identity,
        );
      }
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
          if (beforeItem !== MISSING && afterItem === MISSING && !completeCollections.has(path)) {
            continue;
          }
          walk(beforeItem, afterItem, `${path}[${key}]`, itemIdentity);
        }
        return;
      }
      if (canonicalJson(before) !== canonicalJson(after)) {
        makeEvent(events, {
          eventType: 'UPDATED',
          path,
          identity,
          beforeExists: true,
          afterExists: true,
          oldValue: before,
          newValue: after,
          comparison: 'whole-array-no-stable-key',
          endpoint,
          detectedAt,
        }, maxEvents);
      }
      return;
    }

    if (!Object.is(before, after)) {
      makeEvent(events, {
        eventType: 'UPDATED',
        path,
        identity,
        beforeExists: true,
        afterExists: true,
        oldValue: before,
        newValue: after,
        endpoint,
        detectedAt,
      }, maxEvents);
    }
  };

  walk(previous, current, '$');
  return events;
}
