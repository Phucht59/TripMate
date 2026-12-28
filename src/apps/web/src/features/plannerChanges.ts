import type { PlannerFields } from '@/state/workspace';

// Restored drafts can omit optional fields. Compare the values themselves,
// including an absent opening schedule (unknown) versus [] (closed).
export function hasPlanChanges(current: PlannerFields, initial: PlannerFields) {
  return current.title !== initial.title || current.time !== initial.time || current.occurrence !== initial.occurrence ||
    current.date !== initial.date || current.dayIndex !== initial.dayIndex ||
    current.placeId !== initial.placeId || (current.location ?? '') !== (initial.location ?? '') ||
    current.coordinates?.[0] !== initial.coordinates?.[0] || current.coordinates?.[1] !== initial.coordinates?.[1] ||
    current.privateNote !== initial.privateNote || current.sharedNote !== initial.sharedNote ||
    !!current.priority !== !!initial.priority || current.visit?.minutes !== initial.visit?.minutes ||
    current.visit?.windows?.length !== initial.visit?.windows?.length ||
    !!current.visit?.windows?.some(({ open, close }, i) => {
      const original = initial.visit?.windows?.[i];
      return open !== original?.open || close !== original?.close;
    });
}
