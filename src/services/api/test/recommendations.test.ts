import {describe,expect,it} from 'vitest';
import {recommendationWrite} from '@tripmate/api-contract/social';

describe('F13 recommendations',()=>{
  const item={commentId:'reply-1',placeId:'hoi-an'};
  const save={operationId:'01234567890123456789',action:'save',items:[item]};
  it('requires a source per unique selection and limits one transaction to twelve',()=>{
    expect(recommendationWrite.safeParse(save).success).toBe(true);
    for(const items of [[],[{placeId:'hoi-an'}],[item,{...item,commentId:'reply-2'}],
      Array.from({length:13},(_,i)=>({...item,placeId:'place-'+i}))]){
      expect(recommendationWrite.safeParse({...save,items}).success).toBe(false);
    }
  });
  it('rejects client-authored counts, actor overrides and copied content',()=>{
    const vote={operationId:save.operationId,action:'vote',...item,enabled:true};
    expect(recommendationWrite.safeParse(vote).success).toBe(true);
    for(const fields of [{uid:'other'},{useful:33},{people:7},{body:'private'},{coordinates:[10,106]}]){
      expect(recommendationWrite.safeParse({...vote,...fields}).success).toBe(false);
      expect(recommendationWrite.safeParse({...save,items:[{...item,...fields}]}).success).toBe(false);
    }
  });
});
