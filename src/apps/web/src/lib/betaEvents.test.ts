import {it,expect,vi} from 'vitest';
import {betaWindow,viewedPlaces,committedPlace} from './betaEvents';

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
