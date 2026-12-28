import {expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {TravelPassport} from './TravelPassport';

const wish={id:'world-g1880252',name:'Private wishlist item',destination:'Singapore'};
const rows=[{day:'2026-01-08',place:{id:'hoi-an',name:'Phố cổ',destination:'Hội An',category:'Văn hóa',region:'Miền Trung',photo:''}}];

function view(owner:boolean,entries=rows,wishes?:typeof wish[]){
  return renderToStaticMarkup(<MemoryRouter>
    <TravelPassport owner={owner} partial={false} rows={entries} wishes={wishes} theme="pine">
      {items=><div>{items.map(item=>item.place.name)}</div>}
    </TravelPassport>
  </MemoryRouter>);
}

it('renders the public passport theme without exposing an owner wishlist even if supplied',()=>{
  const page=view(false,rows,[wish]);
  expect(page).toContain('data-paper="pine"');
  expect(page).toContain('Phố cổ');
  expect(page).not.toMatch(/tm-pass-wishes|world-g1880252|Private wishlist item|Singapore|tab=map/);
});

it('lets the owner reach the private map before the first stamp and respects an omitted list',()=>{
  const page=view(true,[],[wish,wish]);
  expect(page).toContain('href="/profile?tab=map"');
  expect(page.match(/href="\/places\/world-g1880252"/g)).toHaveLength(1);
  expect(page).not.toContain('tm-pass-book');
  expect(view(true,rows)).not.toContain('tm-pass-wishes');
});
