import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {expect,it} from 'vitest';
import {EmptyDayIdea} from './TodayFocus';

const places=['Hồ Xuân Hương','Hồ Tuyền Lâm'].map((name,i)=>({
  id:'lake-'+i,name,destination:'Đà Lạt',category:'Thiên nhiên',region:'',photo:'',
}));
function emptyDay(destination:string,used:string[]){
  const plan={trip:{id:'private-id',destination},activities:used.map(placeId=>({placeId}))};
  return renderToStaticMarkup(<MemoryRouter initialEntries={['/today']}>
    <EmptyDayIdea plan={plan} places={places}/>
  </MemoryRouter>);
}

it('links to one unused stop without disclosing the trip identifier in the URL',()=>{
  const result=emptyDay('Đà Lạt',['lake-0']);
  expect(result).toContain('href="/places/lake-1"');
  expect(result).toContain('Hồ Tuyền Lâm');
  expect(result).not.toContain('private-id');
  expect(result.match(/href=/g)).toHaveLength(1);
});

it('falls back to Explore without repeating scheduled places or using private text',()=>{
  const all=emptyDay('da lat',['lake-0','lake-1']);
  expect(all).toContain('href="/explore"');
  expect(all).toContain('Khám phá Đà Lạt');
  const custom=emptyDay('Nhà riêng của Linh',[]);
  expect(custom).toContain('href="/explore"');
  expect(custom).not.toContain('Linh');
});
