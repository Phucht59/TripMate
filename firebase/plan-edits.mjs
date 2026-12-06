export const zones = ['Etc/UTC', 'Europe/Lisbon', 'Asia/Ho_Chi_Minh', 'America/New_York', 'Asia/Singapore'];
const modes = ['UNSCHEDULED', 'FLEXIBLE_LOCAL', 'FIXED_LOCAL', 'FIXED_INSTANT'];
const minuteMs = 60000;
const dayLength = 1440;
const earliest = 18262;
const latest = 47475;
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
export const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const validText = (value, max) => typeof value === 'string' && value.trim() === value &&
  value.length > 0 && value.length <= max;

export function fields(value, keys) {
  requireEdit(value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key)));
}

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

export function isTripDuplicate(changes) {
  return changes.length === 1 && changes[0]?.type === 'duplicate-trip';
}

function copyTrip(tripId, meta, plan, command, places, originCurrent) {
  fields(command, ['type', 'sourceId', 'sourceRevision', 'targetId', 'title']);
  const {targetId, title} = command;
  requireEdit(typeof targetId === 'string' && /^[A-Za-z0-9]{20}$/.test(targetId) &&
    targetId !== tripId && validText(title, 120));
  requireEdit(command.sourceId === tripId && command.sourceRevision === meta.revision, 'changed-intent');
  requireEdit(!meta.origin || originCurrent, 'source-unavailable');
  requireEdit(plan.days.length >= 1 && plan.days.length <= 7 && plan.unscheduled.length <= 48 &&
    plan.days.every(day => day.stops.length <= 24) &&
    plan.days.reduce((n, day) => n + day.stops.length, plan.unscheduled.length) <= 96, 'limit');
  const activity = (row, id) => {
    requireEdit(row.placeId == null || places.has(row.placeId), 'source-unavailable');
    const fields = ['title', 'placeId', 'mode', 'minute', 'duration', 'anchorDay',
      'anchorZone', 'instant', 'displayMinute', 'checkStart'];
    return {id, ...Object.fromEntries(fields.filter(key => Object.hasOwn(row, key)).map(key => [key, row[key]]))};
  };
  const days = plan.days.map((day, index) => {
    const id = targetId + ':d' + index;
    return {id, label: day.label, stops: day.stops.map((row, ordinal) => activity(row, id + ':i' + ordinal))};
  });
  const unscheduled = plan.unscheduled.map((row, index) => activity(row, targetId + ':u:i' + index));
  return {duplicate: {meta: {
    title, ...(meta.description ? {description: meta.description} : {}),
    destinationId: meta.destinationId, destinationName: meta.destinationName,
    startDay: meta.startDay, zone: meta.zone, origin: meta.origin ?? null,
    state: 'OPEN', revision: 1,
  }, plan: {schema: 2, tripId: targetId, days, unscheduled}}};
}

export function applyEdits(tripId, meta, raw, changes, places, privateNotes = [], originCurrent = false) {
  const {days, unscheduled} = normalizePlan(tripId, raw);
  if (isTripDuplicate(changes)) return copyTrip(tripId, meta, {days, unscheduled}, changes[0], places, originCurrent);
  const notes = new Map(privateNotes.map(({itemId, text}) => [itemId, text]));
  let notesChanged = false;
  const used = new Set(raw.used ?? [...days.flatMap(day => [day.id, ...day.stops.map(item => item.id)]),
    ...unscheduled.map(item => item.id)]);
  let {startDay, zone} = meta;
  let details;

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
      case 'set-trip-details':
        fields(cmd, ['type', 'title', 'description']);
        requireEdit((cmd.title === null || validText(cmd.title, 120)) &&
          (cmd.description === null || cmd.description === '' || validText(cmd.description, 240)) &&
          (cmd.title !== null || cmd.description !== null));
        details ??= {};
        if (cmd.title !== null) details.title = cmd.title;
        if (cmd.description !== null) details.description = cmd.description;
        break;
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
        else for (const stop of target.stops) {
          if (notes.delete(stop.id)) notesChanged = true;
        }
        days.splice(days.indexOf(target), 1);
        resolveAnchors(cmd.resolution);
        break;
      }
      case 'schedule-range': {
        fields(cmd, ['type', 'zone', 'startDay', 'resolution', 'dayCount', 'append', 'keepRemoved']);
        requireEdit(Number.isInteger(cmd.startDay) && integer(cmd.dayCount, 1, 7) &&
          Array.isArray(cmd.append) && cmd.append.length === Math.max(0, cmd.dayCount - days.length) &&
          typeof cmd.keepRemoved === 'boolean');
        const removed = days.slice(cmd.dayCount).flatMap(row => row.stops);
        requireEdit(removed.length === 0 || cmd.keepRemoved, 'range-activities');
        days.splice(cmd.dayCount);
        unscheduled.push(...removed);
        for (const id of cmd.append) {
          fresh(id, 'd');
          days.push({id, label: `Day ${days.length + 1}`, stops: []});
        }
        // Use the same date and fixed-commitment validation as a start-only edit.
      }
      // falls through
      case 'schedule':
        if (cmd.type === 'schedule') fields(cmd, ['type', 'zone', 'startDay', 'resolution']);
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
        if (notes.delete(cmd.id)) notesChanged = true;
        break;
      }
      case 'set-private-note': {
        fields(cmd, ['type', 'id', 'text']);
        if (cmd.id !== null) item(cmd.id);
        requireEdit(cmd.text === null || validText(cmd.text, 240), 'invalid-note');
        if ((notes.get(cmd.id) ?? null) === cmd.text) break;
        if (cmd.text === null) notes.delete(cmd.id);
        else notes.set(cmd.id, cmd.text);
        notesChanged = true;
        break;
      }
      case 'set-progress': {
        fields(cmd, ['type', 'id', 'progress']);
        requireEdit(['PLANNED', 'COMPLETED', 'SKIPPED'].includes(cmd.progress), 'invalid-progress');
        const {row} = item(cmd.id);
        requireEdit((row.progress ?? 'PLANNED') !== cmd.progress, 'unchanged-progress');
        if (cmd.progress === 'PLANNED') delete row.progress;
        else row.progress = cmd.progress;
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
  return {startDay, zone, plan: {schema: 2, tripId, days, unscheduled, used: [...used]},
    ...(details ? {details} : {}),
    ...(notesChanged ? {notes: [...notes].map(([itemId, text]) => ({itemId, text}))} : {})};
}
