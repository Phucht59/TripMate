import {expect,it} from 'vitest';
import {noVisitEvidence,visitReliability,type VisitSource} from './visitReliability';

const now=Date.parse('2026-12-28T16:00:00+07:00');
const fresh={checkedAt:'2026-12-27',link:'https://example.org/visit'};
const facts:VisitSource={coordinates:[12,103],hours:'08:00 – 17:00',admission:'50.000 ₫',
  checkedAt:null,admissionRangeVnd:[50000,50000],
  evidence:{hours:fresh,admission:fresh,coordinates:fresh}};
const compare=(input:Partial<VisitSource>,arrival='09:15',limit='50000')=>
  visitReliability({...facts,...input},arrival,limit,now);

it('A14 shares missing information only for empty venue facts, never unverified or pending facts',()=>{
  const empty={hours:null,admission:null,coordinates:null,checkedAt:null,coordinatesSource:fresh.link};
  expect(noVisitEvidence(empty)).toBe(true);
  expect(noVisitEvidence(undefined)).toBe(false);
  for(const extra of [{hours:'08:00–17:00'},{admission:'0 ₫'},{visitorSource:fresh.link},{checkedAt:'2025-01-01'}])
    expect(noVisitEvidence({...empty,...extra})).toBe(false);
  expect(noVisitEvidence({...empty,admissionRangeVnd:[0,0]})).toBe(false);
  expect(noVisitEvidence({...empty,evidence:{hours:{checkedAt:null,disputed:true},admission:{checkedAt:null},coordinates:fresh}})).toBe(false);
});

it('A14 never infers opening or budget suitability from an empty field, pin or price prose',()=>{
  expect(compare({hours:null,admission:null})).toMatchObject({openAtArrival:'unknown',withinBudget:'unknown'});
  expect(compare({admissionRangeVnd:undefined})).toMatchObject({openAtArrival:'inside',withinBudget:'unknown'});
  expect(compare({hours:'   ',admission:' '})).toMatchObject({openAtArrival:'unknown',withinBudget:'unknown'});
});

it('A14 compares only explicit same-day hours, excluding closing time and ambiguous hours',()=>{
  expect(compare({},'08:00').openAtArrival).toBe('inside');
  expect(compare({},'17:00').openAtArrival).toBe('outside');
  expect(compare({},'07:59').openAtArrival).toBe('outside');
  for(const hours of ['Thứ Hai 08:00–17:00','08:00–17:00 trừ lễ','08:00–12:00, 14:00–18:00','22:00–02:00','7:00'])
    expect(compare({hours}).openAtArrival).toBe('unknown');
});

it('A14 uses verified VND ranges, including free admission and conditional ticket prices',()=>{
  expect(compare({admissionRangeVnd:[40000,80000]}).withinBudget).toBe('depends');
  expect(compare({admissionRangeVnd:[0,0],admission:'Miễn phí'},'','0').withinBudget).toBe('within');
  expect(compare({},'','49999').withinBudget).toBe('over');
  expect(compare({},'','50000').withinBudget).toBe('within');
  for(const limit of ['','-5','50k','50.000','1e5'])expect(compare({},'',limit).withinBudget).toBe('unknown');
  expect(compare({admissionRangeVnd:[80000,40000]}).withinBudget).toBe('unknown');
});

it('A16 and C15 keep stale and disputed sources but suppress their values independently',()=>{
  const result=compare({evidence:{coordinates:fresh,hours:{...fresh,checkedAt:'2026-03-19'},admission:{...fresh,disputed:true}}});
  expect(result).toMatchObject({hours:{value:null,state:'stale'},admission:{value:null,state:'disputed'},
    openAtArrival:'unknown',withinBudget:'unknown'});
  expect(result.hours.link?.href).toBe(fresh.link);
  expect(result.hours.checkedAt).toBe('2026-03-19');
  expect(result.admission.link?.href).toBe(fresh.link);
  expect(compare({evidence:{coordinates:fresh,hours:{...fresh,disputed:true},admission:fresh}}))
    .toMatchObject({openAtArrival:'unknown',withinBudget:'within'});
});

it('C15 never infers open or closed from a cached schedule when two sources disagree',()=>{
  const disputed:NonNullable<VisitSource['evidence']>={
    hours:{checkedAt:null,disputed:true,sources:[
      {kind:'catalog',...fresh},{kind:'editorial',checkedAt:'2026-12-28'},
    ]},coordinates:fresh,admission:fresh,
  };
  for(const arrival of ['09:15','21:00']){
    expect(compare({evidence:disputed},arrival)).toMatchObject({
      openAtArrival:'unknown',hours:{value:null,state:'disputed'},withinBudget:'within',
    });
  }
  const resolved={...disputed,hours:{editorial:true as const,checkedAt:'2026-12-28'}};
  expect(compare({evidence:resolved})).toMatchObject({openAtArrival:'inside',hours:{state:'checked'}});
});

it('A16 rejects missing, unsafe and future sources even when map evidence is current',()=>{
  for(const hours of [{checkedAt:null},{...fresh,link:'data:text/plain,hello'},{...fresh,link:'https://user@example.org'},
    {...fresh,checkedAt:'2027-01-01'}]){
    expect(compare({evidence:{coordinates:fresh,hours,admission:fresh}}).openAtArrival).toBe('unknown');
  }
  expect(compare({evidence:undefined,checkedAt:fresh.checkedAt,visitorSource:fresh.link}).openAtArrival).toBe('inside');
});
