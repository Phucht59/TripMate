import {it,expect,describe} from 'vitest';
import {offerChange,offerContact,placeOffer} from '@tripmate/api-contract/connection';

describe('F13 place invitations',()=>{
  const send={action:'send',operationId:'01234567890123456789',threadId:'chat',placeId:'da-lat',expected:'version'};
  it('accepts only the approved thread and place reference on send',()=>{
    expect(offerChange.safeParse(send).success).toBe(true);
    for(const extra of [{uid:'alice'},{role:'EDITOR'},{text:'private'},{tripId:'trip'},{url:'https://example.org'},{collectionId:'private'},{enabled:true}]){
      expect(offerChange.safeParse({...send,...extra}).success).toBe(false);
    }
  });
  it('never projects private preference records, raw identifiers or trip permissions',()=>{
    const person={handle:'friend',displayName:'Bạn'};
    const invite={person,threadId:'chat',placeId:'da-lat',createdAt:1,id:'message'};
    const match={person,threadId:'chat',version:'version',common:false,optedIn:true};
    const secret={sender:'uid',tripId:'secret',role:'EDITOR',otherOptIn:true,choices:['other']};
    expect(placeOffer.parse({...invite,...secret})).toEqual(invite);
    expect(offerContact.parse({...match,...secret})).toEqual(match);
  });
});
