import {it,expect,vi} from 'vitest';
import {betaWindow,viewedPlaces,pendingPlan} from './betaEvents';

const committedPlace=(...args:Parameters<typeof pendingPlan>)=>pendingPlan(...args)?.();

it('attributes only a matching place in this session and sends no place ID',()=>{
  vi.useFakeTimers();
  const signal=vi.fn();
  const trial=betaWindow(signal);
  const post={action:'save-stop',fields:{placeId:'hue',dayIndex:1}};
  try{
    viewedPlaces(['hue']);
    trial.save('another');
    committedPlace('/v1/trips/123/apply',{...post,action:'suggest'});
    expect(signal).toHaveBeenCalledTimes(1);
    trial.save('hue');
    committedPlace('/v1/trips/123/apply',post);
    expect(signal.mock.calls).toEqual([['community','view'],['community','save'],['community','savePlan']]);
    vi.advanceTimersByTime(1800001);
    committedPlace('/v1/trips',{firstPlaceId:'hue'});
    trial.close();
    viewedPlaces(['hue']);
    expect(signal).toHaveBeenCalledTimes(3);
  }finally{trial.close();vi.useRealTimers()}
});

it('counts an assigned day for new and existing trips, excluding unscheduled ideas',()=>{
  const signal=vi.fn();
  const trial=betaWindow(signal);
  try{
    viewedPlaces(['hue']);
    committedPlace('/v1/trips',{firstPlaceId:'hue',firstIdea:true});
    committedPlace('/v1/trips',{savedPlaceIds:['hue']});
    committedPlace('/v1/trips/abc/apply',{action:'append-post',placeIds:['hue','da-lat'],days:[null,1]});
    committedPlace('/v1/trips/abc/apply',{action:'save-stop',fields:{placeId:'hue',dayIndex:null,date:null}});
    expect(signal.mock.calls).toEqual([['community','view']]);
    committedPlace('/v1/trips',{savedSchedule:[{placeId:'hue',day:1}]});
    committedPlace('/v1/trips/abc/apply',{action:'append-saved',placeIds:['hue'],days:[2]});
    expect(signal.mock.calls.slice(1)).toEqual([['community','plan'],['community','plan']]);
  }finally{trial.close()}
});

it('counts newly scheduled places, excluding edits to an existing visit',()=>{
  const signal=vi.fn();
  const trial=betaWindow(signal);
  const path='/v1/trips/abc/apply';
  const edit={action:'save-stop',fields:{placeId:'hue',date:'2027-01-03'}};
  try{
    viewedPlaces(['hue']);
    committedPlace(path,edit,{placeId:'hue',date:'2027-01-03'});
    committedPlace(path,edit,{placeId:'hue',dayIndex:1});
    expect(signal.mock.calls).toEqual([['community','view']]);
    committedPlace(path,edit,{placeId:'hue',dayIndex:null,date:null});
    committedPlace(path,edit,{placeId:'da-lat',date:'2027-01-03'});
    committedPlace('/v1/trips',{firstPlaceId:'da-lat',agenda:[{day:1},{day:2,placeId:'hue'}]});
    expect(signal.mock.calls.slice(1)).toEqual(Array(3).fill(['community','plan']));
  }finally{trial.close()}
});

it('does not attribute a write started before joining or under a previous consent',()=>{
  const body={firstPlaceId:'hue'};
  const before=pendingPlan('/v1/trips',body);
  const first=betaWindow(vi.fn());
  viewedPlaces(['hue']);
  const delayed=pendingPlan('/v1/trips',body);
  first.close();
  const signal=vi.fn();
  const second=betaWindow(signal);
  try{
    viewedPlaces(['hue']);
    before?.();
    delayed?.();
    expect(signal.mock.calls).toEqual([['community','view']]);
  }finally{second.close()}
});
