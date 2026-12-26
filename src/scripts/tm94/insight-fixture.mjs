import {digest} from '../../services/api/src/digest.ts';
import {study} from '../../services/api/src/admin/insights.ts';
import {resourceUnit} from '@tripmate/api-contract/admin';

export function sampleStudy(){
  const key=name=>digest(['fixture',name]).slice(0,20);
  const begin=Date.parse('2026-09-01T08:00:00+07:00');
  const events=[];
  function add(kind,who,offset=0,object='base',fields={}){
    const n=events.length;
    events.push({schema:1,kind,visitor:key(who),session:key(who+'-'+offset),object:key(object),
      event:key('event'+n),at:begin+offset*86400000+n*1000,bot:false,permitted:true,committed:true,
      traffic:'scenario',version:'v1',age:'new',stage:'before',...fields});
  }
  const seen={foreground:true,visiblePart:.5,visibleMs:1000};
  add('page','a',0,'base',{cards:8,authors:1,units:{requests:2,reads:10,writes:2,queries:1,images:4,uniqueImages:3,inferences:3,
    cacheHits:1,maps:1,jobs:3,notices:2,egressKB:48,storageMB:1}});
  add('seen','a',0,'lake',seen);
  add('detail','a',0,'lake');
  add('save','a',0,'lake');
  events.push({...events.at(-1)});
  add('plan','a',7,'lake',{at:events.at(-1).at+7*86400000});
  add('hide','a',0,'gallery');
  add('page','b',0,'base',{cards:4,authors:2,units:{requests:1,reads:5,writes:1}});
  add('seen','b',0,'pier',{foreground:true,visibleMs:1100,focused:true});
  add('save','b',0,'pier',{committed:false});
  add('seen','b',0,'ignored',{...seen,visibleMs:999});
  add('seen','b',0,'background',{...seen,foreground:false});
  add('save','b',0,'background');
  add('report','b');
  add('appeal','b');
  add('reverse','b',1);
  for(const who of ['a','b']){
    add('tripDay',who,0,'shared',{civilDate:'2026-09-01'});
    add('contribute',who,0,'shared');
  }
  add('today','b',0,'shared',{civilDate:'2026-09-01'});
  add('create','a');
  add('create','a',89,'second');
  add('page','a',1,'base',{cards:0,authors:0});
  add('page','a',7);
  add('page','b',30);
  add('caseOpen','a',90,'pin');
  add('fixPin','a',90,'another',{durationMs:7200000});
  const alternate={version:'v2',age:'existing',stage:'during'};
  add('page','c',91,'base',{...alternate,units:{external:1,reads:2}});
  add('seen','c',91,'mountain',{...alternate,...seen});
  add('save','c',91,'mountain',alternate);
  add('error','c',91,'mountain',alternate);
  add('page','d',91,'base',{traffic:'qa',units:{requests:100,images:4,uniqueImages:3,inferences:1,deferred:1}});
  add('page','x',0,'base',{bot:true,units:{requests:500}});
  add('page','y',0,'base',{permitted:false,units:{requests:500}});
  const book=factor=>({label:'QA-UNIT-01',region:'emulator',date:'2026-09-01',fixedMonthly:0,
    price:Object.fromEntries(resourceUnit.options.filter(key=>key!=='external').map(unit=>[unit,
      (unit==='requests'?2:unit==='reads'?1:unit==='writes'?3:0)*factor]))});
  return study.parse({asOf:'2026-12-01',events,prices:{VND:book(1000000),USD:book(1)}});
}
