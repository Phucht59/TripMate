import { z } from 'zod';
import type { GuideDraft } from '@/lib/guideDraft';

const key = 'tripmate.tab.guide.v1';
const lifetime = 24 * 60 * 60 * 1000;
const stop = z.object({
  key:z.uuid(), title:z.string().max(120), time:z.union([z.literal(''),z.iso.time({precision:-1})]),
  placeId:z.string().regex(/^[A-Za-z0-9_-]{1,128}$/).nullable(),
});
const record = z.object({
  owner:z.string(), expires:z.number(), uncertain:z.boolean(),
  draft:z.object({
    guideId:z.string().regex(/^[A-Za-z0-9_-]{1,128}$/).optional(),expectedVersion:z.number().int().positive().optional(),
    distribute:z.boolean().optional(),
    title:z.string().max(120), destination:z.string().max(100), summary:z.string().max(1200), tips:z.string().max(1200),
    travelMonth:z.string().regex(/^(?:[0-9]{4}-(?:0[1-9]|1[0-2]))?$/), visibility:z.enum(['members','public']),
    days:z.array(z.object({key:z.uuid(), label:z.string().max(80).optional(), stops:z.array(stop).min(1).max(12),
      parallelTimes:z.array(z.iso.time({precision:-1})).max(6).optional()})).min(1).max(14),
    operationId:z.string().regex(/^[a-f0-9]{20}$/),
  }).refine(d=>!!d.guideId===!!d.expectedVersion),
});

export function saveGuide(owner: string | null, draft: GuideDraft | null, uncertain: boolean) {
  try {
    if (!owner || !draft) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify({owner,draft,uncertain,expires:Date.now()+lifetime}));
    return Boolean(owner);
  } catch {
    // A stale earlier version must not replace a newer unsaved revision on reload.
    try { sessionStorage.removeItem(key); } catch { /* storage disabled */ }
    return false;
  }
}

export function restoreGuide(owner: string | null) {
  try {
    const row = record.safeParse(JSON.parse(sessionStorage.getItem(key) ?? 'null'));
    if (owner && row.success && row.data.owner===owner && row.data.expires>Date.now()) {
      return { guideDraft:row.data.draft, guideUncertain:row.data.uncertain, guideSaved:true };
    }
  } catch { /* discard unreadable data */ }
  saveGuide(null,null,false);
  return {};
}

// Trip-based publications are separate from the standalone guide editor.
// Never persist the server preview, stops, cost range or notes.
const publicationKey = 'tripmate.tab.publications.v1';
const publication = z.object({
  excluded:z.array(z.string().regex(/^[A-Za-z0-9_-]{1,128}$/)).max(250).optional(),
  includedCost:z.boolean().optional(),
  summary:z.string().max(1200), tips:z.string().max(1200),
  travelMonth:z.string().regex(/^(?:[0-9]{4}-(?:0[1-9]|1[0-2]))?$/),
  visibility:z.enum(['members','public']), revision:z.number().int().nonnegative(),
  operationId:z.string().regex(/^[a-f0-9]{20}$/).optional(), expires:z.number(),
});
export type PublicationDraft = z.infer<typeof publication>;
const publications = z.object({
  owner:z.string(),
  entries:z.array(z.tuple([z.string().regex(/^[A-Za-z0-9_-]{1,128}$/),publication])),
});

export function savePublications(owner:string|null, drafts:Map<string,PublicationDraft>) {
  try {
    const entries = [...drafts].filter(([,item])=>item.expires>Date.now());
    if (!owner || !entries.length) sessionStorage.removeItem(publicationKey);
    else sessionStorage.setItem(publicationKey, JSON.stringify(publications.parse({owner,entries})));
    return Boolean(owner);
  } catch {
    try { sessionStorage.removeItem(publicationKey); } catch { /* blocked */ }
    return false;
  }
}

export function restorePublications(owner:string|null) {
  const drafts = new Map<string,PublicationDraft>();
  try {
    const parsed = publications.safeParse(JSON.parse(sessionStorage.getItem(publicationKey) ?? 'null'));
    if (owner && parsed.success && parsed.data.owner===owner) {
      for (const [id,item] of parsed.data.entries) if (item.expires>Date.now()) drafts.set(id,item);
    }
  } catch { /* unreadable tab */ }
  savePublications(owner,drafts);
  return drafts;
}

export const publicationExpiry = () => Date.now()+lifetime;
