import {afterEach,expect,it,vi} from 'vitest';
import type {Firestore} from 'firebase-admin/firestore';
import {staffIdentity,rankingRequest,supportAction,privacyRequest} from '@tripmate/api-contract/admin';
import {observeApi,runtimeSamples} from '../src/admin/operations.ts';
import {queueCursor} from '../src/admin/cases.ts';
import {transitions,type WorkItem} from '../src/admin/policy.ts';
import {assessContent} from '../src/admin/content.ts';
import {audience,baseline} from '../src/disc/limits.ts';

afterEach(()=>vi.unstubAllEnvs());

it('AD-01 only uses in-scope queue sort keys, even when a conflict prevents opening a case',()=>{
  const staff=staffIdentity.parse({enabled:true,id:'agent',roles:['support'],regions:['north'],version:1});
  const row:WorkItem={id:'BC-17',kind:'report',region:'north',target:staff.id,priority:'P1',assignee:null,
    state:'received',title:'Test',version:1,updatedAt:1,dueAt:12,closed:false,evidence:['private']};
  expect(queueCursor(staff,row.id,row)).toEqual([12,'BC-17']);
  for(const invalid of [undefined,{...row,id:'BC-18'},{...row,region:'south'},{...row,kind:'incident'},{...row,dueAt:null}]){
    expect(()=>queueCursor(staff,row.id,invalid)).toThrow('case-unavailable');
  }
  expect(()=>queueCursor({...staff,enabled:false},row.id,row)).toThrow('case-unavailable');
});

it('keeps only anonymous server counters for the last sixty minute buckets',()=>{
  const db={} as Firestore;
  const now=4_200_000;
  for(const [time,status] of [[now-3_600_000,500],[now-3_540_000,403],[now-10,503],[now,200]]){
    observeApi(db,'/v1/trips/private-travel-code',status,35.2,time);
  }
  observeApi(db,'/v1/admin/operations',200,10,now);
  expect(runtimeSamples(db,now).samples).toEqual([{component:'trips',requests:3,rejected:1,errors:1,totalMs:105,peakMs:35}]);
  expect(runtimeSamples(db,now+3_600_000).samples).toEqual([]);
  expect(runtimeSamples({} as Firestore,now).samples).toEqual([]);
});
it('rejects trials outside the limited audience and falls back when disabled',()=>{
  const change={action:'trial',diversity:.45,pageSize:3,percent:20};
  const input={scenario:'off',revision:0,change};
  expect(rankingRequest.safeParse(input).success).toBe(true);
  for(const patch of [{percent:0},{percent:26},{pageSize:21},{diversity:.501},{paidDaily:5}]){
    expect(rankingRequest.safeParse({...input,change:{...change,...patch}}).success).toBe(false);
  }
  const raw={value:{...baseline,ranking:{...baseline.ranking,pageSize:3}},trial:{previous:baseline,percent:20}};
  vi.stubEnv('TRIPMATE_DISC_POLICY','on');
  expect(audience(raw)).toEqual(baseline);
  expect(audience(raw,'beta2-demo-ux7').ranking.pageSize).toBe(3);
  expect(audience(raw,'beta2-demo-ux6')).toEqual(baseline);
  vi.stubEnv('TRIPMATE_DISC_POLICY','off');
  expect(audience(raw,'beta2-demo-ux7')).toEqual(baseline);
});
it('uses the last licensed civil day in Vietnam and requires alt text and an exact license',()=>{
  const cover={placeId:'da-lat',alt:'Bờ hồ',license:'CC BY 4.0',expiresAt:'2026-12-01',illustration:true};
  const base={version:1,state:'draft',guide:{code:'test',title:'Một ngày',destination:'Đà Lạt',summary:'Dạo hồ',tips:'Mang áo',
    itinerary:[{label:'Ngày đầu',placeIds:['da-lat']}],source:'QA-1',rights:true,cover}};
  const at=Date.parse('2026-12-02T00:00:00+07:00');
  expect(assessContent(base,at-1).rights).toBe(true);
  expect(assessContent(base,at-1).ready).toBe(false);
  expect(assessContent(base,at).rights).toBe(false);
  for(const patch of [{alt:' '},{license:'unknown'}])
    expect(assessContent({...base,guide:{...base.guide,cover:{...cover,...patch}}},at-1).rights).toBe(false);
});
it('keeps staff privacy projections small and rejects indefinite or oversized posting holds',()=>{
  const summary={purpose:'deletion',verification:'email',state:'requested',createdAt:1,deadline:2};
  expect(privacyRequest.parse({...summary,uid:'private',receiptId:'sensitive',file:'secret'})).toEqual(summary);
  for(const hours of [0,25,null,undefined])
    expect(supportAction.safeParse({action:'limit',hours,category:'spam',revision:0}).success).toBe(false);
});
it('requires an independent reviewer at every pending sensitive decision',()=>{
  const reviewer=staffIdentity.parse({enabled:true,id:'staff',roles:['review','analysis','access','places','support'],regions:['VN'],version:1});
  for(const kind of ['user','ranking','report','appeal','content','pin','access'] as const){
    const item:WorkItem={id:'QA-01',kind,state:'pending',region:'VN',priority:'P1',title:'Trial',assignee:'other',
      proposer:'other',dueAt:1,version:1,updatedAt:1,closed:false,evidence:[]};
    expect(transitions(reviewer,item).approve).toBe('approved');
    for(const role of ['proposer','openedBy','assignee','originalReviewer'])
      expect(transitions(reviewer,{...item,[role]:reviewer.id})).toEqual({});
  }
});
