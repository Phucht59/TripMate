import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {expect,it} from 'vitest';
import {SampleCollection} from './TripSamples';
import {useWorkspace} from '@/state/workspace';

function preview(selected:string,hiddenCity?:string){
  return renderToStaticMarkup(<MemoryRouter initialEntries={['/community']}>
    <SampleCollection community={{selected,select:()=>{}}} allow={sample=>sample.city!==hiddenCity}/>
  </MemoryRouter>);
}

it('restores the chosen variant with links to first-day stops only',()=>{
  const html=preview('dalat-2');
  expect(html).toContain('Từ hồ Xuân Hương đến khu Hòa Bình');
  expect(html).toContain('href="/places/da-lat"');
  expect(html).toContain('href="/places/vn-banh-can-tang-bat-ho"');
  expect(html).not.toContain('href="/places/vn-vuon-hoa-thanh-pho-da-lat"');
});

it('reapplies visibility choices and leaves unverified stops unlinked',()=>{
  const html=preview('dalat-2','Đà Lạt');
  expect(html).not.toContain('href="/places/da-lat"');
  expect(html).toContain('href="/places/son-tra"');
  const family=preview('family');
  expect(family).toContain('Cả nhà ăn trưa và nghỉ');
  expect(family).not.toContain('href="/places/');
});

it('clears the community itinerary choice on account changes',()=>{
  const {update,setActor}=useWorkspace.getState();
  update('communitySample','dalat-2');
  setActor('sample-reader');
  expect(useWorkspace.getState().communitySample).toBe('');
  setActor(null);
});
it('keeps a chosen destination across a daily rotation and filters dismissed destinations before choosing',()=>{
  const render=(selected:string,day:number,city?:string)=>renderToStaticMarkup(<MemoryRouter>
    <SampleCollection allow={s=>s.city!=='Hội An'} community={{selected,day,city,select:()=>{}}}/>
  </MemoryRouter>);
  expect(render('dalat-2',6)).toContain('Từ hồ Xuân Hương đến khu Hòa Bình');
  expect(render('',4,'Đà Lạt')).toContain('href="/places/da-lat"');
  expect(render('',2,'Hội An')).not.toContain('href="/places/hoi-an"');
  expect(render('',0)).not.toEqual(render('',1));
});
