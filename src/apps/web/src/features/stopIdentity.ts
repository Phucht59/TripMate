import type {PlannerDraft} from '@/state/workspace';

type Target = {placeId?:string; name:string; label?:string; coordinates?:[number,number]};
export const stopLabel=(label:string)=>label.split(',')[0].trim().slice(0,120);

// Never resolve a provider result to a catalogue ID via a name match.
// A title typed in this edit wins even if it equals the old venue's name.
export function replaceStop(draft:PlannerDraft,previousName:string,next:Target):Partial<PlannerDraft>{
  const proposed=(next.name.trim() || stopLabel(next.label??'')).slice(0,120);
  const useName=!!proposed && (!draft.title.trim() || (!draft.customTitle && draft.title===previousName));
  const old=draft.visit?.windows;
  const venueChanged=next.placeId ? next.placeId!==draft.placeId : next.label!==draft.location ||
    next.coordinates?.[0]!==draft.coordinates?.[0] || next.coordinates?.[1]!==draft.coordinates?.[1];
  return {
    placeId:next.placeId??'',location:next.placeId?'':next.label?.slice(0,120).trim()??'',
    coordinates:next.placeId?undefined:next.coordinates,
    title:useName?proposed:draft.title,
    customTitle:!useName&&!!draft.title,
    replacedTitle:useName&&draft.title!==proposed?draft.title:undefined,
    suggestedTitle:useName?undefined:proposed,
    replacement:undefined,
    ...(venueChanged && old && draft.visit && {
      visit:{minutes:draft.visit.minutes}, priorHours:old,
    }),
  };
}
