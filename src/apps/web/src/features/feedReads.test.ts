import {afterEach,expect,it,vi} from 'vitest';
import {betaWindow,viewedPlaces} from '@/lib/betaEvents';
import {observeFeedReads} from './feedReads';

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals()});

function watch(){
  vi.useFakeTimers();
  const post={isConnected:true,dataset:{feedId:'public'}};
  const page=Object.assign(new EventTarget(),{hidden:false,querySelector:()=>null,querySelectorAll:()=>[post]});
  vi.stubGlobal('document',page);
  vi.stubGlobal('window',{setTimeout,clearTimeout});
  const observers:((ratio:number)=>void)[]=[];
  vi.stubGlobal('IntersectionObserver',class{
    constructor(callback:IntersectionObserverCallback){
      observers.push(ratio=>callback([{target:post,intersectionRatio:ratio} as unknown as IntersectionObserverEntry],this as unknown as IntersectionObserver));
    }
    observe(){}
    unobserve(){}
    disconnect(){}
  });
  const stop=observeFeedReads(id=>viewedPlaces(id==='public'?['hue']:[]));
  return {stop,observers,hide:(hidden:boolean)=>{
    page.hidden=hidden;
    page.dispatchEvent(new Event('visibilitychange'));
  }};
}

it('rechecks a stationary first post only after the full dwell with consent',()=>{
  const {stop,observers}=watch();
  observers[0](.8);
  vi.advanceTimersByTime(1800);
  const signal=vi.fn();
  const trial=betaWindow(signal);
  try{
    expect(observers).toHaveLength(2);
    observers[1](.8);
    vi.advanceTimersByTime(1199);
    expect(signal).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    trial.save('hue');
    expect(signal.mock.calls).toEqual([['community','view'],['community','save']]);
  }finally{stop();trial.close()}
});

it('discards hidden and stale entries and restarts visible reading after tab restore',()=>{
  const signal=vi.fn();
  const trial=betaWindow(signal);
  const {stop,observers,hide}=watch();
  try{
    observers[0](.8);
    vi.advanceTimersByTime(1150);
    hide(true);
    vi.advanceTimersByTime(5000);
    hide(false);
    observers[0](.8);
    observers[1](.2);
    vi.advanceTimersByTime(1200);
    expect(signal).not.toHaveBeenCalled();
    observers[1](.8);
    vi.advanceTimersByTime(1200);
    expect(signal.mock.calls).toEqual([['community','view']]);
    stop();
    observers[1](.8);
    vi.advanceTimersByTime(1200);
    expect(signal).toHaveBeenCalledTimes(1);
  }finally{stop();trial.close()}
});
