import {afterEach,expect,it,vi} from 'vitest';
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
  const read=vi.fn();
  const stop=observeFeedReads(read);
  return {stop,observers,read,hide:(hidden:boolean)=>{
    page.hidden=hidden;
    page.dispatchEvent(new Event('visibilitychange'));
  }};
}

it('marks only the local post ID as read after the full dwell',()=>{
  const {stop,observers,read}=watch();
  try{
    observers[0](.8);
    vi.advanceTimersByTime(1199);
    expect(read).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(read.mock.calls).toEqual([['public']]);
  }finally{stop()}
});

it('discards hidden and stale entries and restarts visible reading after tab restore',()=>{
  const {stop,observers,hide,read}=watch();
  try{
    observers[0](.8);
    vi.advanceTimersByTime(1150);
    hide(true);
    vi.advanceTimersByTime(5000);
    hide(false);
    observers[0](.8);
    observers[1](.2);
    vi.advanceTimersByTime(1200);
    expect(read).not.toHaveBeenCalled();
    observers[1](.8);
    vi.advanceTimersByTime(1200);
    expect(read.mock.calls).toEqual([['public']]);
    stop();
    observers[1](.8);
    vi.advanceTimersByTime(1200);
    expect(read).toHaveBeenCalledTimes(1);
  }finally{stop()}
});
