import {catalogView,readAtlas} from '../admin/atlas.ts';
import {z} from '@hono/zod-openapi';
import type {Firestore,Query,QueryDocumentSnapshot} from 'firebase-admin/firestore';
import {entityId} from '@tripmate/api-contract';
import {discoveryState} from '../accounts.ts';
import {pageReader} from '../page-reader.ts';
import {control,active,current,type Control} from './limits.ts';
import {editorial,gather,poolFromPages,resolveSource} from './feed.ts';
import {queries,otherAuthors,primaryLimit} from './partitions.ts';
import {diversify,scoreCard,type Candidate,type Profile} from './rank.ts';
import {responseEvidence} from './signals.ts';

const count=z.number().int().nonnegative();
const scenario=z.enum(['new','sea','mountain','cafe','indoor','off']);
export const compare=z.object({scenario,value:control}).strict();
const entry=z.object({kind:z.enum(['place','post','guide']),id:entityId,title:z.string()});
const variant=z.object({
  cards:z.array(entry.extend({reason:z.string(),before:z.number(),after:z.number()})),
  excluded:z.array(entry.extend({why:z.enum(['duplicate','page','disabled','window'])})),
  candidates:count,modelCalls:z.literal(0),readLimit:count,queryLimit:count,resultLimit:count,
});
export const comparison=z.object({revision:count,actual:variant,proposed:variant});
const key=({kind,id}:Candidate)=>kind+'_'+id;

export function previewProfile(state:Profile,choice:z.infer<typeof scenario>):Profile{
  return {...discoveryState(),personalized:choice!=='off' && choice!=='new',
    hidden:state.hidden,authors:state.authors,dismissed:state.dismissed,
    prefer:choice==='mountain'?['Thiên nhiên','Đi bộ']:choice==='sea'?['Biển đảo']:choice==='cafe'?['Cà phê']:
      choice==='indoor'?['Văn hóa','Cà phê']:[]};
}

// The two plans share one read-only snapshot. No display receipts, cursors,
// learning, reviewer history, shared cache entries or user impersonation.
export async function comparePolicies(db:Firestore,uid:string|undefined,input:z.infer<typeof compare>){
  return db.runTransaction(async tx=>{
    const now=Date.now();
    const [controlDoc,preferences]=await Promise.all([tx.get(current(db)),uid?tx.get(db.doc('beta2Accounts/'+uid+'/settings/discovery')):undefined]);
    const configs=[active(controlDoc.data()),input.value];
    const profile=previewProfile(discoveryState(preferences?.data()),input.scenario);
    const intent={session:'preview',destination:input.scenario==='cafe'?'Đà Lạt':undefined};
    const catalog=editorial(intent,catalogView(await readAtlas(db,tx)));
    const documents=new Map<string,QueryDocumentSnapshot>();
    const stats=tx.get(db.collection('discPlaces').limit(32).select('buckets')).then(page=>
      page.docs.map(d=>[d.id,responseEvidence(d.get('buckets'),now).conversion] as [string,number]));
    const shared:{query:Query;size:number;docs:Promise<QueryDocumentSnapshot[]>}[]=[];
    async function fetch(query:Query,size:number,maximum:number){
      // Reuse the longest prefix for each identical ordered index, without
      // giving either configuration a larger candidate budget.
      const shape=query.limit(1);
      let prior=shared.find(row=>row.size>=size && row.query.isEqual(shape));
      if(!prior){
        const docs=tx.get(query.limit(maximum)).then(page=>page.docs);
        prior={query:shape,size:maximum,docs};
        shared.push(prior);
      }
      const docs=(await prior.docs).slice(0,size);
      for(const doc of docs)documents.set(doc.ref.path,doc);
      return {docs,size:docs.length};
    }
    async function run(config:Control){
      const {ranking}=config;
      const {matching,generations}=await gather(intent,profile,config,now,catalog,async (policy,part,exclude)=>{
        const sources=exclude?[otherAuthors(db,policy,exclude,part)]:queries(db,policy,now,part);
        const pages=await Promise.all(sources.map((query,i)=>{
          const size=(cfg:Control)=>{
            const {ranking:r}=cfg;
            if(exclude || part?.kind==='supplement')return Math.min(8,Math.floor(r.pool/4));
            const first=primaryLimit(r,part);
            return i===0?first:r.pool-first;
          };
          return fetch(query,size(config),exclude || part?.kind==='supplement'?size(config):Math.max(...configs.map(size)));
        }));
        return poolFromPages(pages,await stats,now,policy,part,exclude);
      });
      const ordered=diversify(matching,profile,intent.session,now,ranking,!!intent.destination);
      return {config,matching,generations,ordered};
    }
    const [actual,proposed]=await Promise.all([run(configs[0]),run(configs[1]),stats]);
    const reader=pageReader(tx,[...documents.values()]);
    const permitted=new Map<string,Promise<string|undefined>>();
    const check=(item:Candidate,plan:typeof actual)=>{
      const id=key(item);
      if(!permitted.has(id))permitted.set(id,(async()=>{
        if(!scoreCard(item,profile,plan.config.ranking,now))return;
        if(item.kind==='place')return catalog.get(item.id)?.match?.idea??catalog.get(item.id)?.name;
        const source=await resolveSource(db,reader,{kind:item.kind,id:item.id,generation:plan.generations.get(id)},uid,
          profile,now,plan.config.ranking);
        if(!source)return;
        const v=source.value;
        return ('body' in v?v.body:v.title).trim().slice(0,80) || 'Bài ảnh';
      })());
      return permitted.get(id)!;
    };
    // Match the feed's two bounded attempts. A denied card is never an
    // example of exclusion. Only inspect a bounded sample of other cards.
    async function visible(plan:typeof actual){
      const cards=[];
      const limit=plan.config.ranking.pageSize;
      let index=0;
      for(let i=0;i<2 && cards.length<limit;i++){
        const batch=plan.ordered.slice(index,index+limit-cards.length);
        index+=batch.length;
        const titles=await Promise.all(batch.map(row=>check(row.item,plan)));
        for(const [j,{item,reason,score,adjusted}] of batch.entries()){
          const title=titles[j];
          if(title)cards.push({kind:item.kind,id:item.id,title,reason,before:score,after:adjusted});
        }
      }
      return cards;
    }
    const [left,right]=await Promise.all([visible(actual),visible(proposed)]);
    async function describe(plan:typeof actual,cards:typeof left,other:typeof right){
      const {ranking}=plan.config;
      const shown=new Set(cards.map(c=>c.kind+'_'+c.id));
      const pool=new Set(plan.matching.map(key));
      const ordered=new Set(plan.ordered.map(r=>key(r.item)));
      const excluded=other.filter(c=>!shown.has(c.kind+'_'+c.id) && !pool.has(c.kind+'_'+c.id)).map(c=>({
        kind:c.kind,id:c.id,title:c.title,why:c.kind==='post' && !ranking.posts || c.kind==='guide' && !ranking.guides?'disabled':'window'
      }));
      // The catalog precedes community candidates in gather(). Its growing
      // size must not crowd all recent and high-ranked posts out of the audit.
      // Include one example per reason, then fill the same bounded sample.
      const eligible=plan.matching.filter(c=>!shown.has(key(c)) && scoreCard(c,profile,ranking,now));
      const community=eligible.filter(c=>c.kind!=='place');
      const recent=[...community].sort((a,b)=>b.createdAt-a.createdAt);
      const best=[...community].sort((a,b)=>b.quality-a.quality);
      const duplicates=eligible.filter(c=>!ordered.has(key(c)));
      const samples=[...new Set([...duplicates.slice(0,2),...best.slice(0,2),...recent.slice(0,2),...eligible])].slice(0,8);
      const titles=await Promise.all(samples.map(item=>check(item,plan)));
      for(const [i,c] of samples.entries()){
        const title=titles[i];
        if(title)excluded.push({kind:c.kind,id:c.id,title,why:ordered.has(key(c))?'page':'duplicate'});
      }
      const fresh=ranking.fresh && (!intent.destination || process.env.TRIPMATE_DISC_PARTITIONS==='off');
      const extra=process.env.TRIPMATE_DISC_PARTITIONS!=='off';
      return variant.parse({cards,excluded,candidates:cards.length+titles.filter(Boolean).length,readLimit:ranking.pool,modelCalls:0,
        queryLimit:2+Number(fresh)+Number(extra),resultLimit:32+ranking.pool+(extra?Math.min(8,Math.floor(ranking.pool/4)):0)});
    }
    const [a,b]=await Promise.all([describe(actual,left,right),describe(proposed,right,left)]);
    return comparison.parse({revision:controlDoc.data()?.revision??0,actual:a,proposed:b});
  },{readOnly:true});
}
