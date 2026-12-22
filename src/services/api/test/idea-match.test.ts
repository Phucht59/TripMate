import {it,expect} from 'vitest';
import {relatedIdeas} from '@tripmate/api-contract/journey';

it('compares manually entered Vietnamese names without guessing from a partial word',()=>{
  expect(relatedIdeas({title:'Đồi chè'},{title:' doi  che! '})).toEqual({sameName:true});
  expect(relatedIdeas({title:'Đồi chè'},{title:'Đồi'})).toBeNull();
  expect(relatedIdeas({title:'!?'},{title:'!'})).toBeNull();
});
it('uses unrounded distance for the threshold and handles longitude wraparound',()=>{
  const first={title:'A',coordinates:[0,179.9995] as const};
  expect(relatedIdeas(first,{title:'B',coordinates:[0,-179.99961]})).toMatchObject({meters:99,sameName:false});
  expect(relatedIdeas(first,{title:'B',coordinates:[0,-179.99960]})).toBeNull();
});
