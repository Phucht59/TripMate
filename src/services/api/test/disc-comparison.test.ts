import {expect,it} from 'vitest';
import {compare,previewProfile} from '../src/disc/comparison.ts';
import {baseline} from '../src/disc/limits.ts';
import {scoreCard,standard,type Profile} from '../src/disc/rank.ts';

const operator:Profile={version:17,personalized:true,prefer:['Đi nhóm'],less:['Nhiếp ảnh'],
  learned:{'Cà phê':.9},recent:{'Ẩm thực':.7},authors:['hidden-author'],
  hidden:['Lưu trú'],dismissed:['place:da-lat','guide:old']};

it('uses only the synthetic interests while carrying hard exclusions into all six previews',()=>{
  for(const choice of ['new','off','sea','mountain','indoor','cafe'] as const){
    const state=previewProfile(operator,choice);
    expect(state.personalized).toBe(!['new','off'].includes(choice));
    expect(state.version).toBe(0);
    expect(state.learned).toBeUndefined();
    expect(state.recent).toBeUndefined();
    expect(state.less).toEqual([]);
    expect(state.prefer).not.toContain('Đi nhóm');
    expect(state.authors).toEqual(operator.authors);
    const common={quality:92,createdAt:0,type:'story',topics:['Ẩm thực']};
    expect(scoreCard({...common,kind:'place',id:'da-lat'},state,standard,1)).toBeNull();
    expect(scoreCard({...common,kind:'guide',id:'old'},state,standard,1)).toBeNull();
    expect(scoreCard({...common,kind:'post',id:'small',topics:['Lưu trú']},state,standard,1)).toBeNull();
    expect(scoreCard({...common,kind:'place',id:'hoi-an'},state,standard,1)).not.toBeNull();
  }
});
it('rejects identity, injected signals and oversized plans before reading the sample',()=>{
  const ok={scenario:'sea',value:baseline};
  expect(compare.safeParse(ok).success).toBe(true);
  for(const bad of [{...ok,uid:'another'},{...ok,history:[]},{...ok,scenario:'other'},
    {...ok,value:{...baseline,ranking:{...standard,pool:81}}},
    {...ok,value:{...baseline,limits:{...baseline.limits,paidDaily:1}}}]){
    expect(compare.safeParse(bad).success).toBe(false);
  }
});
