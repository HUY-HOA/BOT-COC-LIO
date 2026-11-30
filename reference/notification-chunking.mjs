/**
 * Safe message chunking for BOT-COC-LIO notification text.
 *
 * Standalone reference helper. It is not imported by the live v298 Worker
 * bundle. Integrate only with matching source modules and outbox tests.
 */
export const DEFAULT_NOTIFICATION_PART_LIMIT = 1700;
export const MAX_NOTIFICATION_PARTS = 256;

function assertIntegerInRange(value, name, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} must be an integer from ${min} to ${max}.`);
  }
}

/**
 * Split rendered text at line boundaries without silently dropping content.
 * The first line is repeated as a title with a (part/total) marker.
 * An oversized single line or excessive part count throws explicitly.
 *
 * @param {string} content Complete, already-localized notification text.
 * @param {{maxChars?: number, maxParts?: number}} options
 * @returns {Array<{index:number,total:number,content:string,bodyLines:string[]}>}
 */
export function splitNotificationContent(content, options = {}) {
  if (typeof content !== 'string' || content.length === 0) {
    throw new TypeError('content must be a non-empty string.');
  }

  const maxChars = options.maxChars ?? DEFAULT_NOTIFICATION_PART_LIMIT;
  const maxParts = options.maxParts ?? MAX_NOTIFICATION_PARTS;
  assertIntegerInRange(maxChars, 'maxChars', 256, 1900);
  assertIntegerInRange(maxParts, 'maxParts', 1, MAX_NOTIFICATION_PARTS);

  const normalized = content.replace(/\r\n?/g, '\n');
  const separator = normalized.indexOf('\n');
  const title = separator < 0 ? normalized : normalized.slice(0, separator);
  const body = separator < 0 ? '' : normalized.slice(separator + 1);
  if (!title.trim()) throw new TypeError('notification title must not be empty.');

  const markerReserve = ` (${maxParts}/${maxParts})`.length;
  const titlePrefixLength = title.length + markerReserve + 1;
  const bodyBudget = maxChars - titlePrefixLength;
  if (bodyBudget < 1) {
    throw new RangeError('notification title leaves no room for a body line.');
  }

  const sourceLines = body === '' ? [] : body.split('\n');
  const lines = [];
  const continuationPrefix = '↳ ';
  for (const line of sourceLines) {
    if (line.length <= bodyBudget) {
      lines.push(line);
      continue;
    }
    const codePoints = Array.from(line);
    let offset = 0;
    let firstSegment = true;
    while (offset < codePoints.length) {
      const prefix = firstSegment ? '' : continuationPrefix;
      const segmentBudget = bodyBudget - prefix.length;
      if (segmentBudget < 1) throw new RangeError('Notification continuation marker leaves no room for text.');
      let segment = '';
      while (offset < codePoints.length) {
        const next = codePoints[offset];
        if (segment.length + next.length > segmentBudget) break;
        segment += next;
        offset += 1;
      }
      if (!segment) throw new RangeError('Unable to split an oversized notification line safely.');
      lines.push(prefix + segment);
      firstSegment = false;
    }
  }

  const groups = [];
  let current = [];
  let currentLength = 0;
  for (const line of lines) {
    const addedLength = (current.length > 0 ? 1 : 0) + line.length;
    if (current.length > 0 && currentLength + addedLength > bodyBudget) {
      groups.push(current);
      current = [line];
      currentLength = line.length;
    } else {
      current.push(line);
      currentLength += addedLength;
    }
  }

  if (current.length > 0 || groups.length === 0) groups.push(current);
  if (groups.length > maxParts) {
    throw new RangeError(`Notification requires ${groups.length} parts; maximum is ${maxParts}. Nothing was truncated.`);
  }

  const total = groups.length;
  return groups.map((bodyLines, offset) => {
    const index = offset + 1;
    const partTitle = `${title} (${index}/${total})`;
    const partContent = bodyLines.length ? `${partTitle}\n${bodyLines.join('\n')}` : partTitle;
    if (partContent.length > maxChars) {
      throw new Error(`Internal chunking invariant failed for part ${index}/${total}.`);
    }
    return { index, total, content: partContent, bodyLines: [...bodyLines] };
  });
}

/**
 * Stable part identity. The caller should hash it before using it as a
 * platform nonce or durable storage key.
 */
export function notificationPartIdentity(eventId, targetId, partIndex) {
  if (typeof eventId !== 'string' || !eventId) throw new TypeError('eventId is required.');
  if (typeof targetId !== 'string' || !targetId) throw new TypeError('targetId is required.');
  assertIntegerInRange(partIndex, 'partIndex', 1, MAX_NOTIFICATION_PARTS);
  return `${eventId}|${targetId}|part:${partIndex}`;
}
