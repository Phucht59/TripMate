import { describe,expect,it } from 'vitest';
import { readFileSync,readdirSync } from 'node:fs';
import { parsePin } from "./StopSearch";
import { parseRoute,decodeRoad,distance,segments,travelTime,nextLeg,type Point } from './driving';
import { mercator,viewportTiles } from './streetTiles';

const dir=new URL('../../public/assets/routes/',import.meta.url);
const file=(name:string)=>JSON.parse(readFileSync(new URL(name,dir),'utf8'));
const sample=file('dai-noi--thien-mu.json');
const visit=(id:string)=>({day:'1',place:{id,name:id,region:'',destination:'',category:'',photo:''}});

describe('Driving routes',()=>{
  it('requests the visible day before its connecting leg and reprioritizes on day change',()=>{
    const legs=segments([visit('a'),visit('b'),{...visit('c'),day:'2'},{...visit('d'),day:'2'}]);
    const queue=[...legs];
    expect(queue.splice(nextLeg(queue,'2'),1)[0]).toBe(legs[2]);
    expect(nextLeg(queue,'2')).toBe(1);
    expect(nextLeg(queue,'1')).toBe(0);
    expect(nextLeg(queue,'3')).toBe(0);
  });
  it('keeps the return journey and skips only immediate duplicates',()=>{
    const a=visit('a'),b=visit('b');
    expect(segments([a,a,b,a])).toEqual([{from:a,to:b},{from:b,to:a}]);
  });
  it('does not invent a direct route through an unlocated stop',()=>{
    const a=visit('a'),b=visit('b'),gap={day:'2'};
    expect(segments([a,gap,b])).toEqual([{from:a,to:gap},{from:gap,to:b}]);
  });
  it('rejects stale or damaged files',()=>{
    expect(()=>decodeRoad(sample,sample.to,sample.from)).toThrow();
    expect(()=>decodeRoad({...sample,delta:[1,2,3,4,5]},sample.from,sample.to)).toThrow();
  });
  it('checks both directions, geometry, road offsets and units for every pair',()=>{
    const files=readdirSync(dir).filter(name=>name.endsWith('.json'));
    const ids=new Set(files.flatMap(name=>name.slice(0,-5).split('--')));
    expect(ids.size).toBeGreaterThanOrEqual(6);
    for(const a of ids)for(const b of ids)if(a!==b){
      const data=file(a+'--'+b+'.json'), reverse=file(b+'--'+a+'.json');
      const road=decodeRoad(data,reverse.to,reverse.from);
      expect(road.points.length).toBeGreaterThan(10);
      // Local WGS84 radii matter for the offshore Ha Long pin.
      const gap=([x,y]:Point,[u,v]:Point)=>{
        const rad=Math.PI/180,mid=(y+v)/2*rad,e2=.00669438;
        const k=1-e2*Math.sin(mid)**2;
        return rad*6378137*Math.hypot(Math.cos(mid)*(x-u)/Math.sqrt(k),(1-e2)*(y-v)/k**1.5);
      };
      const length=road.points.slice(1).reduce((n,p,i)=>n+gap(road.points[i],p),0);
      expect(Math.abs(length/road.meters-1)).toBeLessThan(.03);
      for(const [i,pin] of [data.from,data.to].entries()){
        const stop=road.points[i?road.points.length-1:0];
        expect(Math.abs(gap(stop,[pin[1],pin[0]])-road.offsets[i])).toBeLessThan(2);
      }
    }
  });
  it('localizes distances and rounds duration once',()=>{
    expect(distance(173516,'vi')).toBe('173,5 km');
    expect(travelTime(3599,'vi')).toBe('1 giờ');
    expect(travelTime(12223,'en')).toBe('3 h 24 min');
  });
  it('loads only intersecting tiles at the correct Mercator zoom',()=>{
    const tiles=viewportTiles(107.57,mercator(16.47),256*2**14/360,390,450);
    expect(tiles.length).toBeGreaterThan(0);
    for(const {url,x,y,size} of tiles){
      expect(url).toContain('/14/');
      expect(size).toBeCloseTo(256);
      expect(x<390 && x+size>0 && y<450 && y+size>0).toBe(true);
    }
  });
});

describe('Custom journeys',()=>{
  it('parses a latitude-longitude pair and rejects invalid pins',()=>{
    expect(parsePin(' 16.4724474, 107.5886452 ')).toEqual([16.4724474,107.5886452]);
    for(const text of ['0,0','91, 10','1,200',',14','Huế','16,4,7'])expect(parsePin(text)).toBeUndefined();
  });
  it('keeps modes tied to the two stop IDs when the timeline changes',()=>{
    const first={...visit('a'),stopId:'first'};
    const second={...visit('b'),stopId:'second',arrival:{from:'first',mode:'motorcycle' as const}};
    const third={...visit('c'),stopId:'third',arrival:{from:'second',mode:'pedestrian' as const}};
    expect(segments([first,second,third]).map(l=>l.mode)).toEqual(['motorcycle','pedestrian']);
    expect(segments([first,third,second]).map(l=>l.mode)).toEqual([undefined,undefined]);
  });
  it('reads road geometry and rejects missing or invalid results',()=>{
    const response={code:'Ok',routes:[{distance:235.3,duration:23.7,geometry:{coordinates:[[107,16],[107.002,16]]}}],
      waypoints:[{distance:3.1},{distance:8.6}]};
    expect(parseRoute(response)).toEqual({meters:235,seconds:24,offsets:[3,9],points:[[107,16],[107.002,16]]});
    expect(()=>parseRoute({code:'NoRoute'})).toThrow();
    response.routes[0].geometry.coordinates[0][0]=300;
    expect(()=>parseRoute(response)).toThrow();
  });
});
