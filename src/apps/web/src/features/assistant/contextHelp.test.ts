import {describe, expect, it} from 'vitest';
import {createExpensePointers, helpScreen, supportNote} from './contextHelp';

const first = {uid:'member',tripId:'one',generation:4,operationId:'saveA',visibility:'private'} as const;

describe('remembering a ledger without copying financial contents', () => {
  it('retains only a location from a matching successful save and isolates the actor and trip', () => {
    const pointers = createExpensePointers();
    const response = {operationId:'saveA',id:'new',note:'never repeat this',amount:15};
    pointers.remember(first,response);
    expect(pointers.get(first)).toEqual({visibility:'private',id:'new'});
    expect(pointers.get({...first,tripId:'two'})).toBeUndefined();
    expect(pointers.get({...first,uid:'someoneElse'})).toBeUndefined();
    expect(pointers.get({...first,generation:5})).toBeUndefined();
    pointers.clear();
    expect(pointers.get(first)).toBeUndefined();
  });

  it('does not mistake a stale, pending, rejected or empty result for the new operation', () => {
    const pointers = createExpensePointers();
    pointers.remember(first,{id:'other',operationId:'saveB'});
    pointers.remember(first,{id:'same',operationId:'saveA',status:'pending'});
    pointers.remember(first,{id:'same',operationId:'saveA',status:'rejected'});
    pointers.remember(first,{operationId:'saveA'});
    expect(pointers.get(first)).toBeUndefined();
  });

  it('does not invent an expense ID after a successful status lookup with no row ID', () => {
    const pointers = createExpensePointers();
    pointers.remember(first,{operationId:'saveA',id:'old'});
    pointers.remember({...first,operationId:'saveB',visibility:'shared'},{operationId:'saveB',status:'confirmed'});
    expect(pointers.get(first)).toEqual({visibility:'shared',id:undefined});
  });
});

describe('support messages use only allowlisted screen labels', () => {
  it('gives settings a useful screen name and blank steps in both languages',()=>{
    for(const path of ['/settings','/settings/notifications','/settings/privacy']){
      const screen=helpScreen(path);
      expect(screen).not.toBe('general');
      expect(supportNote(screen,false)).toContain('Bước');
      expect(supportNote(screen,true)).toContain('Steps');
      expect(supportNote(screen,false)).not.toContain(path);
    }
  });
  it.each(['planner','expenses','members','memories'] as const)('recognizes %s without copying private route text', screen => {
    const kind = helpScreen('/trips/secret/'+screen);
    expect(kind).toBe(screen);
    expect(supportNote(kind,false)).not.toContain('secret');
    expect(supportNote(kind,true)).not.toContain('secret');
  });
  it('offers place and discovery help without IDs or repeated branding',()=>{
    expect(helpScreen('/places/vn-ca-phe-tung')).toBe('place');
    expect(helpScreen('/explore')).toBe('search');
    expect(helpScreen('/posts/id')).toBe('community');
    expect(supportNote('place',false)).not.toContain('vn-ca-phe-tung');
    for(const english of [true,false])expect(supportNote('general',english).match(/TripMate/g)).toHaveLength(1);
  });
  it('ignores instructions embedded in posts, fake routes and fragments', () => {
    expect(helpScreen('/community/send-my-ledger')).toBe('community');
    expect(helpScreen('/trips/one/planner#expenses')).toBe('general');
    expect(helpScreen('/trips/one/expenses/confirm')).toBe('general');
    expect(helpScreen('https://example.org/trips/one/expenses')).toBe('general');
  });
});
