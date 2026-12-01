import { createHash } from 'node:crypto';

export const zones = ['Etc/UTC', 'Europe/Lisbon', 'Asia/Ho_Chi_Minh', 'America/New_York', 'Asia/Singapore'];
const modes = ['UNSCHEDULED', 'FLEXIBLE_LOCAL', 'FIXED_LOCAL', 'FIXED_INSTANT'];
const minuteMs = 60000;
const dayLength = 1440;
const earliest = 18262;
const latest = 47475;
const keyPattern = /^[A-Za-z0-9]{20}$/;
const placePattern = /^[a-z0-9][a-z0-9-]{0,47}$/;
const formatters = new Map();

export class EditRejected extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}
export const requireEdit = (condition, code = 'invalid-edit') => {
  if (!condition) throw new EditRejected(code);
};
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const validText = (value, max) => typeof value === 'string' && value.trim() === value &&
  value.length > 0 && value.length <= max;

export function fields(value, keys) {
  requireEdit(value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key)));
}

function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') return '{' + Object.keys(value).sort()
    .map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  return JSON.stringify(value);
}
export const editDigest = value => createHash('sha256').update(canonical(value)).digest('hex');

export function civilTime(utcMinute, zone) {
  if (!formatters.has(zone)) {
    formatters.set(zone, new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, calendar: 'iso8601', year: 'numeric', month: 'numeric',
      day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
    }));
  }
  const parts = Object.fromEntries(formatters.get(zone).formatToParts(utcMinute * minuteMs)
    .map(({type, value}) => [type, Number(value)]));
  return {day: Date.UTC(parts.year, parts.month - 1, parts.day) / 86400000,
    minute: parts.hour * 60 + parts.minute};
}

export function localInstant(day, minute, zone) {
  const civil = day * dayLength + minute;
  const offsets = new Set();
  for (const delta of [-2160, -720, 0, 720, 2160]) {
    const sample = civil + delta;
    const local = civilTime(sample, zone);
    offsets.add(local.day * dayLength + local.minute - sample);
  }
  const matching = [...offsets].map(offset => civil - offset).filter(candidate => {
    const local = civilTime(candidate, zone);
    return local.day === day && local.minute === minute;
  });
  return matching.length === 1 ? matching[0] : null;
}

export const emptyTiming = () => ({mode: 'UNSCHEDULED', minute: null,
  duration: null, anchorDay: null, anchorZone: null, instant: null});

export function normalizePlan(tripId, raw) {
  if (raw.schema === 2) return {days: structuredClone(raw.days),
    unscheduled: structuredClone(raw.unscheduled)};
  return {days: raw.days.map((day, index) => ({
    id: tripId + ':d' + index, label: day.label,
    stops: day.stops.map((stop, ordinal) => ({...emptyTiming(), title: stop.title,
      placeId: stop.placeId, id: tripId + ':d' + index + ':i' + ordinal})),
  })), unscheduled: []};
}

export function checkEnvelope(body, clock) {
  fields(body, ['status', 'tripId', 'base', 'issuedAt', 'digest', 'changes']);
  requireEdit(body.status === 'pending' && typeof body.tripId === 'string' && keyPattern.test(body.tripId) &&
    integer(body.base, 1, 2147483646) && Number.isSafeInteger(body.issuedAt) &&
    Array.isArray(body.changes) && body.changes.length >= 1 && body.changes.length <= 50 &&
    boundedJson(body.changes, 0) && JSON.stringify(body.changes).length <= 24000 &&
    typeof body.digest === 'string' && /^[a-f0-9]{64}$/.test(body.digest));
  requireEdit(editDigest(body.changes) === body.digest, 'changed-intent');
  requireEdit(body.issuedAt >= clock - 86400000 && body.issuedAt <= clock + 120000, 'expired');
}

function boundedJson(value, depth) {
  if (depth > 5) return false;
  if (value === null || typeof value === 'boolean' || Number.isSafeInteger(value)) return true;
  if (typeof value === 'string') return value.length <= 240;
  if (Array.isArray(value)) return value.length <= 50 && value.every(entry => boundedJson(entry, depth + 1));
  if (typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return false;
  const entries = Object.entries(value);
  return entries.length <= 12 && entries.every(([key, entry]) =>
    key.length <= 40 && boundedJson(entry, depth + 1));
}

function timing(input, date, zone) {
  fields(input, ['mode', 'minute', 'duration', 'instant']);
  const {mode, minute, duration, instant} = input;
  requireEdit(modes.includes(mode));
  requireEdit(duration === null || integer(duration, 0, 10080), 'invalid-timing');
  if (mode === 'UNSCHEDULED') {
    requireEdit(minute === null && duration === null && instant === null, 'invalid-timing');
    return emptyTiming();
  }
  if (mode === 'FIXED_INSTANT') {
    requireEdit(minute === null && integer(instant, earliest * dayLength, 47482 * dayLength), 'invalid-timing');
    const local = civilTime(instant, zone);
    requireEdit(date !== null && local.day === date, 'fixed-date');
    return {...emptyTiming(), mode, duration, instant};
  }
  requireEdit(instant === null && integer(minute, 0, 1439), 'invalid-timing');
  if (mode === 'FLEXIBLE_LOCAL') return {...emptyTiming(), mode, minute, duration};
  requireEdit(date !== null, 'fixed-date');
  const resolved = localInstant(date, minute, zone);
  requireEdit(resolved !== null, 'ambiguous-time');
  return {mode, minute, duration, anchorDay: date, anchorZone: zone, instant: resolved};
}

export function applyEdits(tripId, meta, raw, changes, places) {
  const {days, unscheduled} = normalizePlan(tripId, raw);
  const used = new Set(raw.used ?? [...days.flatMap(day => [day.id, ...day.stops.map(item => item.id)]),
    ...unscheduled.map(item => item.id)]);
  let {startDay, zone} = meta;

  const day = id => {
    const found = days.find(row => row.id === id);
    requireEdit(found, 'missing-day');
    return found;
  };
  const bucket = id => id === 'unscheduled' ? unscheduled : day(id).stops;
  const date = id => id === 'unscheduled' || startDay === null ? null : startDay + days.indexOf(day(id));
  const item = id => {
    for (const items of [...days.map(row => row.stops), unscheduled]) {
      const index = items.findIndex(row => row.id === id);
      if (index !== -1) return {items, index, row: items[index]};
    }
    throw new EditRejected('missing-item');
  };
  const fresh = (id, type) => {
    requireEdit(typeof id === 'string' && id.startsWith(tripId + ':' + type + ':') &&
      /^[a-f0-9]{24}$/.test(id.substring(tripId.length + 3)) && !used.has(id), 'invalid-id');
    requireEdit(used.size < 1024, 'limit');
    used.add(id);
  };

  function affected(row, target) {
    if (row.mode === 'FIXED_LOCAL') return target !== row.anchorDay || zone !== row.anchorZone;
    return row.mode === 'FIXED_INSTANT' && civilTime(row.instant, zone).day !== target;
  }
  function resolveAnchors(resolution) {
    requireEdit(['reject', 'keep', 'clear'].includes(resolution));
    for (const current of days) {
      for (let index = current.stops.length - 1; index >= 0; index--) {
        const row = current.stops[index];
        if (!affected(row, date(current.id))) continue;
        requireEdit(resolution !== 'reject', 'anchor-resolution');
        if (resolution === 'clear') current.stops[index] = {...row, ...emptyTiming()};
        else unscheduled.unshift(current.stops.splice(index, 1)[0]);
      }
    }
  }

  for (const cmd of changes) {
    requireEdit(cmd && typeof cmd.type === 'string');
    switch (cmd.type) {
      case 'add-day':
        fields(cmd, ['type', 'id', 'label']);
        requireEdit(days.length < 7 && validText(cmd.label, 100), 'limit');
        fresh(cmd.id, 'd');
        days.push({id: cmd.id, label: cmd.label, stops: []});
        break;
      case 'remove-day': {
        fields(cmd, ['type', 'id', 'handling', 'resolution']);
        requireEdit(days.length > 1 && ['discard', 'unscheduled'].includes(cmd.handling));
        const target = day(cmd.id);
        if (cmd.handling === 'unscheduled') unscheduled.push(...target.stops);
        days.splice(days.indexOf(target), 1);
        resolveAnchors(cmd.resolution);
        break;
      }
      case 'schedule':
        fields(cmd, ['type', 'zone', 'startDay', 'resolution']);
        requireEdit(zones.includes(cmd.zone) && (cmd.startDay === null || integer(cmd.startDay, earliest, latest)));
        startDay = cmd.startDay;
        zone = cmd.zone;
        resolveAnchors(cmd.resolution);
        break;
      case 'add-item': {
        fields(cmd, ['type', 'id', 'bucket', 'title', 'placeId', 'duplicate', 'timing']);
        fresh(cmd.id, 'i');
        requireEdit(validText(cmd.title, 120) && typeof cmd.duplicate === 'boolean');
        if (cmd.placeId !== null) {
          const place = places.get(cmd.placeId);
          requireEdit(typeof cmd.placeId === 'string' && placePattern.test(cmd.placeId) &&
            place?.name === cmd.title, 'source-unavailable');
          const repeated = [...days.flatMap(row => row.stops), ...unscheduled]
            .some(row => row.placeId === cmd.placeId);
          requireEdit(!repeated || cmd.duplicate, 'duplicate-advisory');
        }
        bucket(cmd.bucket).push({id: cmd.id, title: cmd.title, placeId: cmd.placeId,
          ...timing(cmd.timing, date(cmd.bucket), zone)});
        break;
      }
      case 'edit-item': {
        fields(cmd, ['type', 'id', 'title', 'timing']);
        const {items, index, row} = item(cmd.id);
        requireEdit(validText(cmd.title, 120));
        const parent = days.find(day => day.stops === items);
        items[index] = {...row, title: cmd.title,
          ...(cmd.timing === null ? {} : timing(cmd.timing, date(parent?.id ?? 'unscheduled'), zone))};
        break;
      }
      case 'remove-item': {
        fields(cmd, ['type', 'id']);
        const {items, index} = item(cmd.id);
        items.splice(index, 1);
        break;
      }
      case 'move-item': {
        fields(cmd, ['type', 'id', 'bucket', 'before', 'resolution']);
        requireEdit(['reject', 'keep', 'clear'].includes(cmd.resolution));
        const {items, index, row} = item(cmd.id);
        const target = bucket(cmd.bucket);
        requireEdit(cmd.before !== cmd.id && (cmd.before === null ||
          target.some(candidate => candidate.id === cmd.before)), 'missing-item');
        let moved = row;
        if (cmd.bucket !== 'unscheduled' && affected(row, date(cmd.bucket))) {
          requireEdit(cmd.resolution === 'clear', 'anchor-resolution');
          moved = {...row, ...emptyTiming()};
        }
        items.splice(index, 1);
        const insert = cmd.before === null ? target.length : target.findIndex(row => row.id === cmd.before);
        target.splice(insert, 0, moved);
        break;
      }
      default: throw new EditRejected('invalid-edit');
    }
    requireEdit(days.every(day => day.stops.length <= 24) && unscheduled.length <= 48 &&
      days.reduce((size, day) => size + day.stops.length, unscheduled.length) <= 96, 'limit');
  }

  for (const [index, day] of days.entries()) {
    for (const row of day.stops) {
      const target = startDay === null ? null : startDay + index;
      row.displayMinute = row.mode === 'FIXED_INSTANT' ? civilTime(row.instant, zone).minute : row.minute;
      row.checkStart = row.instant ?? (target === null || row.minute === null
        ? null : localInstant(target, row.minute, zone));
    }
  }
  for (const row of unscheduled) {
    row.displayMinute = null;
    row.checkStart = null;
  }
  return {startDay, zone, plan: {schema: 2, tripId, days, unscheduled, used: [...used]}};
}
