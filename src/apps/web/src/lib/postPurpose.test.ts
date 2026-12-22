import { expect, it } from 'vitest';
import { postBody } from '@tripmate/api-contract/social';

const text = { operationId:'testPurposeA20261222', kind:'status', body:'Ghé hồ lúc nào?',
  visibility:'followers', guideId:null, placeIds:[], mediaIds:[] };
it('keeps legacy posts readable, questions unpinned and group questions private',()=>{
  expect(postBody.parse(text)).toEqual(text);
  const question = {...text, purpose:'question'};
  expect(postBody.parse(question)).toEqual(question);
  expect(postBody.safeParse({...question,groupId:'team-one'}).success).toBe(false);
  expect(postBody.safeParse({...question,groupId:'team-one',visibility:'private'}).success).toBe(true);
  expect(postBody.safeParse({...question,kind:'trip',guideId:'guide-test'}).success).toBe(false);
});
it('requires one explicit place and actual text for a review post, including a photo post',()=>{
  const review = {...text, purpose:'review', placeIds:['da-lat']};
  expect(postBody.parse(review)).toEqual(review);
  const photo = {...review,kind:'photo',mediaIds:['sample-image']};
  expect(postBody.parse(photo)).toEqual(photo);
  expect(postBody.safeParse({...photo,body:'    '}).success).toBe(false);
  for (const placeIds of [[],['da-lat','hoi-an']]) {
    expect(postBody.safeParse({...review, placeIds, location:'Đà Lạt'}).success).toBe(false);
  }
});
