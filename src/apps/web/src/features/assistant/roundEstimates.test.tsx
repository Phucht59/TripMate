import {expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {roundInput,setup} from '@tripmate/api-contract/rounds';
import {OptionEstimate,readEstimates} from './RoundEstimates';

const labels=['Bảo tàng','Đi thuyền'];
const base={kind:'activity',options:labels,multiple:true,suggestions:true,deadline:9_000_000_000_000,
  start:'2027-01-10',end:'2027-01-11',days:2};
const entries=[{option:labels[0],amount:12.35,minutes:90},{option:labels[1],amount:20,minutes:70}];
const comparison={currency:'SGD',entries};
it('allows existing ballots and retains exact estimates when a member appends a new option',()=>{
  expect(setup.parse(base)).toEqual(base);
  const result=setup.parse({...base,comparison,options:[...labels,'Công viên']});
  expect(result.comparison).toEqual(comparison);
  const cost=renderToStaticMarkup(<OptionEstimate option={labels[0]} comparison={result.comparison}/>);
  const time=renderToStaticMarkup(<OptionEstimate option={labels[1]} comparison={result.comparison}/>);
  const extra=renderToStaticMarkup(<OptionEstimate option="Công viên" comparison={result.comparison}/>);
  expect(cost).toContain('Chi phí thấp nhất');
  expect(cost).not.toContain('Thời gian ngắn nhất');
  expect(time).toContain('Thời gian ngắn nhất');
  expect(extra).toContain('Chưa có ước tính');
});
it('validates a single currency and the exact set of option names against the trip duration',()=>{
  for(const row of [
    {...comparison,currency:'VND'}, {...comparison,currency:'USD?'},
    {currency:'JPY',entries:[{option:labels[0]}]},
    {...comparison,entries:[entries[0],entries[0]]},
    {...comparison,entries:[{option:'Đảo xa',amount:10}]},
    {...comparison,entries:[{option:labels[1],minutes:2881}]},
    {...comparison,entries:[{option:labels[1],amount:-1}]},
    {...comparison,entries:[{option:labels[1],amount:1.129}]},
    {...comparison,entries:[{option:labels[1],amount:5,budget:50}]},
  ])expect(setup.safeParse({...base,comparison:row}).success).toBe(false);
});
it('distinguishes a free itinerary from an unpriced one and keeps savings private',()=>{
  const data=new FormData();
  data.set('comparisonCurrency','VND');
  expect(readEstimates(data,labels)).toBeUndefined();
  data.set('estimateAmount0','0');data.set('estimateMinutes1','90');data.set('low','500000');
  const value=readEstimates(data,labels);
  expect(value).toEqual({currency:'VND',entries:[{option:labels[0],amount:0},{option:labels[1],minutes:90}]});
  expect(roundInput.safeParse({action:'draft',expected:'version',operationId:'0'.repeat(20),setup:{...base,comparison:value}}).success).toBe(true);
});
