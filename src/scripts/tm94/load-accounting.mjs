import assert from 'node:assert/strict';

// https://firebase.google.com/docs/firestore/pricing#reads_writes_and_deletes
// Conservative subset for Standard edition. Include even the SDK's implicit
// orders, and never infer how many index entries the provider scanned.
export function singleRangeBound(query) {
  if (!query || query.findNearest || query.offset || query.startAt || query.endAt) return false;
  const fields = new Set();
  function accept(clause) {
    const filters = clause?.compositeFilter?.filters;
    if (filters) return clause.compositeFilter.op === 'AND' && filters.every(accept);
    const filter = clause?.fieldFilter;
    const name = filter?.field?.fieldPath;
    if (!name) return false;
    if (filter.op !== 'EQUAL' || name === '__name__') fields.add(name);
    return true;
  }
  if (query.where && !accept(query.where)) return false;
  for (const order of query.orderBy ?? []) {
    if (!order.field?.fieldPath) return false;
    fields.add(order.field.fieldPath);
  }
  return fields.size <= 1;
}

const p95 = times => times.length ? Math.round([...times].sort((a,b)=>a-b)[Math.ceil(times.length*.95)-1]) : null;

// The meter covers the whole cohort, including rejected reads. Retain that
// cost in the numerator. Only operations returning usable data count below.
export function reportLoad(totals, completed, denied) {
  const times=[...completed,...denied].sort((a,b)=>a-b);
  const n=times.length;
  assert(n>0 && times.every(t=>Number.isFinite(t) && t>=0));
  const scale=count=>count ? Object.fromEntries(Object.entries(totals)
    .map(([key,amount])=>[key,Math.round(amount*1000/count)])) : null;
  return {
    n, totals, medianMs:Math.round((times[Math.floor((n-1)/2)]+times[Math.floor(n/2)])/2),
    p95Ms:p95(times), per1000:scale(n),
    completed:completed.length, denied:denied.length, completedP95Ms:p95(completed),
    deniedP95Ms:p95(denied), per1000Completed:scale(completed.length),
  };
}
