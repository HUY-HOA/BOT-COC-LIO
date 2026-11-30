import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalJson,
  ChangeBudgetExceededError,
  compareFieldSchema,
  diffJsonSnapshots,
  discoverJsonFields,
  mergeFieldRegistry,
} from '../reference/schema-diff.mjs';

test('discovers nested fields, mixed array types and parent paths', () => {
  const observed = discoverJsonFields({
    tag: '#ABC',
    trophies: 0,
    enabled: false,
    clan: { name: 'Alpha', members: [{ tag: '#P1', role: null }, { tag: '#P2', role: 'member' }] },
  }, { endpoint: '/players/{tag}', observedAt: 1000 });
  const byPath = new Map(observed.map((row) => [row.path, row]));
  assert.equal(byPath.get('trophies').type, 'integer');
  assert.equal(byPath.get('enabled').type, 'boolean');
  assert.equal(byPath.get('clan.members[].role').type, 'mixed');
  assert.deepEqual(byPath.get('clan.members[].role').types, ['null', 'string']);
  assert.equal(byPath.get('clan.members[]').type, 'object');
  assert.equal(byPath.get('clan.members[]').parentPath, 'clan.members');
});

test('merges first-seen and last-seen timestamps over observations', () => {
  const first = discoverJsonFields({ tag: '#ABC', trophies: 0 }, { endpoint: '/players', observedAt: 1000 });
  const registry = mergeFieldRegistry([], first);
  const second = discoverJsonFields({ tag: '#ABC', trophies: 1 }, { endpoint: '/players', observedAt: 2000 });
  const merged = mergeFieldRegistry(registry, second);
  const tag = merged.find((row) => row.path === 'tag');
  assert.equal(tag.firstSeenAt, 1000);
  assert.equal(tag.lastSeenAt, 2000);
  assert.equal(tag.observations, 2);
});

test('detects newly discovered fields and only declares removal for a complete response', () => {
  const prior = mergeFieldRegistry([], discoverJsonFields({ tag: '#ABC', legacy: true }, {
    endpoint: '/players', observedAt: 1000,
  }));
  const current = discoverJsonFields({ tag: '#ABC', newField: 1 }, { endpoint: '/players', observedAt: 2000 });
  const partial = compareFieldSchema(prior, current, { endpoint: '/players', detectedAt: 2000 });
  assert.deepEqual(partial.map((event) => event.eventType), ['FIELD_DISCOVERED']);
  const complete = compareFieldSchema(prior, current, {
    endpoint: '/players', completeSnapshot: true, detectedAt: 2000,
  });
  assert.deepEqual(complete.map((event) => event.eventType), ['FIELD_DISCOVERED', 'FIELD_REMOVED']);
});

test('reports new data types while preserving previous observed types', () => {
  const prior = mergeFieldRegistry([], discoverJsonFields({ trophies: 100 }, {
    endpoint: '/players', observedAt: 1000,
  }));
  const current = discoverJsonFields({ trophies: '100' }, { endpoint: '/players', observedAt: 2000 });
  const [event] = compareFieldSchema(prior, current, { endpoint: '/players', detectedAt: 2000 });
  assert.equal(event.eventType, 'FIELD_TYPE_CHANGED');
  assert.deepEqual(event.beforeTypes, ['integer']);
  assert.deepEqual(event.afterTypes, ['integer', 'string']);
});

test('canonical JSON sorts object keys but keeps array order and scalar values', () => {
  assert.equal(canonicalJson({ b: 0, a: false, n: null, empty: '' }), '{"a":false,"b":0,"empty":"","n":null}');
  assert.notEqual(canonicalJson([1, 2]), canonicalJson([2, 1]));
});

test('distinguishes missing, null, false, zero and empty string', () => {
  const events = diffJsonSnapshots(
    { a: null, b: false, c: 0, d: '' },
    { b: true, c: 0, d: 'x', e: null },
    { detectedAt: 55 },
  );
  assert.deepEqual(events.map((e) => [e.eventType, e.path]).sort(), [
    ['ADDED', 'e'],
    ['REMOVED', 'a'],
    ['UPDATED', 'b'],
    ['UPDATED', 'd'],
  ]);
  const addedNull = events.find((e) => e.path === 'e');
  assert.equal(addedNull.afterExists, true);
  assert.equal(addedNull.newValue, null);
  const removedNull = events.find((e) => e.path === 'a');
  assert.equal(removedNull.beforeExists, true);
  assert.equal(removedNull.oldValue, null);
});

test('detects nested additions, removals and type changes', () => {
  const events = diffJsonSnapshots(
    { player: { name: 'A', expLevel: 40, oldField: true } },
    { player: { name: 'A', expLevel: '41', newField: 1 } },
  );
  assert.ok(events.some((e) => e.eventType === 'REMOVED' && e.path === 'player.oldField'));
  assert.ok(events.some((e) => e.eventType === 'ADDED' && e.path === 'player.newField'));
  assert.ok(events.some((e) => e.eventType === 'FIELD_TYPE_CHANGED' && e.path === 'player.expLevel'));
});

test('matches stable-key arrays independent of API ordering', () => {
  const before = { memberList: [{ tag: '#A', role: 'member' }, { tag: '#B', role: 'elder' }] };
  const after = { memberList: [{ tag: '#B', role: 'elder' }, { tag: '#A', role: 'member' }] };
  assert.deepEqual(diffJsonSnapshots(before, after, {
    arrayKeys: { memberList: ['tag'] },
    completeCollections: ['memberList'],
  }), []);
});

test('does not emit member removal from a partial or incomplete array scan', () => {
  const before = { memberList: [{ tag: '#A' }, { tag: '#B' }] };
  const after = { memberList: [{ tag: '#A' }] };
  const incomplete = diffJsonSnapshots(before, after, { arrayKeys: { memberList: ['tag'] } });
  assert.deepEqual(incomplete, []);
  const complete = diffJsonSnapshots(before, after, {
    arrayKeys: { memberList: ['tag'] },
    completeCollections: ['memberList'],
  });
  assert.equal(complete.length, 1);
  assert.equal(complete[0].eventType, 'REMOVED');
  assert.equal(complete[0].path, 'memberList[#B]');
});

test('recursively diffs object fields inside stable-key arrays', () => {
  const events = diffJsonSnapshots(
    { members: [{ tag: '#A', role: 'member', trophies: 100 }] },
    { members: [{ tag: '#A', role: 'elder', trophies: 100 }] },
    { arrayKeys: { members: ['tag'] } },
  );
  assert.equal(events.length, 1);
  assert.equal(events[0].path, 'members[#A].role');
  assert.equal(events[0].oldValue, 'member');
  assert.equal(events[0].newValue, 'elder');
});

test('unknown arrays are compared as a whole, not positionally deleted', () => {
  const events = diffJsonSnapshots(
    { recent: [{ name: 'A' }, { name: 'B' }] },
    { recent: [{ name: 'B' }, { name: 'A' }] },
  );
  assert.equal(events.length, 1);
  assert.equal(events[0].eventType, 'UPDATED');
  assert.equal(events[0].comparison, 'whole-array-no-stable-key');
});

test('rejects duplicate stable array identities', () => {
  assert.throws(() => diffJsonSnapshots(
    { members: [{ tag: '#A' }] },
    { members: [{ tag: '#A' }, { tag: '#A' }] },
    { arrayKeys: { members: ['tag'] } },
  ), /Duplicate stable array identity/);
});

test('rejects event overflow instead of returning a partial diff', () => {
  assert.throws(() => diffJsonSnapshots(
    { a: 1, b: 1, c: 1 },
    { a: 2, b: 2, c: 2 },
    { maxEvents: 2 },
  ), ChangeBudgetExceededError);
});

test('rejects non-JSON values and circular references', () => {
  assert.throws(() => canonicalJson({ x: undefined }), /Unsupported JSON value/);
  const circular = {};
  circular.self = circular;
  assert.throws(() => canonicalJson(circular), /Circular reference/);
});
