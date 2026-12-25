import {digest} from '../digest.ts';
import type {Receipt} from './learning.ts';

export const exchangeEnabled=()=>process.env.TRIPMATE_DISC_EXCHANGE!=='off';
export const feedbackKey=(uid:string)=>digest(['feedback',uid]);
type Save={viewer:string;author:string;row:Receipt};

// Only the current compaction batch (12 viewers, 48 live targets). Caller
// supplies opaque receipt keys for both ends. No graph leaves this call.
export function exchanges(batch:Save[],now:number){
  const recent=batch.filter(({viewer,author,row})=>viewer!==author && row.kind!=='place' &&
    row.saved && !row.sent?.converted && !row.plans?.length && row.savedAt!==undefined &&
    row.savedAt>=row.seen && row.savedAt<=now && row.savedAt>now-600000);
  const outgoing=new Map<string,Set<string>>();
  for(const {viewer,author} of recent){
    const authors=outgoing.get(viewer)??new Set<string>();
    authors.add(author);
    outgoing.set(viewer,authors);
  }
  const mutual=new Map<string,Set<string>>();
  for(const [viewer,authors] of outgoing){
    const peers=new Set([...authors].filter(a=>outgoing.get(a)?.has(viewer)));
    if(peers.size>=3)mutual.set(viewer,peers);
  }
  // A reciprocal pair alone, a star, or many accounts saving the same place
  // are insufficient. Require four distinct accounts all saving one another.
  const selected=new Set<Receipt>();
  for(const {viewer,author,row} of recent){
    const left=mutual.get(viewer),right=mutual.get(author);
    if(!left?.has(author) || !right)continue;
    const common=[...left].filter(p=>right.has(p));
    if(common.some(a=>common.some(b=>mutual.get(a)?.has(b))))selected.add(row);
  }
  return selected;
}
