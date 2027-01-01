import { describe, expect, it, vi } from 'vitest'
import { optimizeDay, routeGuard, type TimedVisit } from './optimize'
import type {Mode} from './driving'

const trial=vi.hoisted(()=>{
  vi.stubEnv('VITE_TRIPMATE_DISC','smart')
  return {slow:false,modes:[] as string[]}
})
vi.mock('./driving',async importOriginal=>{
  const real=await importOriginal<typeof import('./driving')>()
  const seconds=(from:number,to:number,mode:string,slow=false)=>{
    if(from===to)return 0
    return ['02','21','13'].includes(String(from)+to)?(slow?1800:mode==='pedestrian'?240:120):900
  }
  return {...real,hasOfflineRoute:()=>false,
    async loadRoad({from,to,mode='auto'}:Parameters<typeof real.loadRoad>[0]){
      return {seconds:seconds(from.place!.coordinates![0],to.place!.coordinates![0],mode,trial.slow),receivedAt:100,source:'Valhalla'}
    },
    async routingRequest(body:string){
      const {sources,targets,costing}:{sources:{lat:number}[];targets:{lat:number}[];costing:string}=JSON.parse(body)
      trial.modes.push(costing)
      return {sources_to_targets:sources.map(a=>targets.map(b=>({time:seconds(a.lat,b.lat,costing)})))}
    }}
})
const modes:Mode[]=['auto','pedestrian','motorcycle','auto']
const waypoints=():TimedVisit[]=>['a','b','c','d'].map((id,i)=>({
  day:'1',dayIndex:1,date:'2027-01-02',title:id,stopId:id,time:['08:00','10:00','12:00','14:00'][i],
  place:{id,name:id,destination:'Đà Lạt',region:'',category:'',photo:'',coordinates:[i,108]},
  ...(i?{arrival:{from:'abcd'[i-1],mode:modes[i]}}:{timeLocked:true as const})
}))
const run=(rows:TimedVisit[],now='2027-01-01T08:00:00+07:00')=>optimizeDay(rows,undefined,()=>true,undefined,undefined,[],Date.parse(now))
describe('Day route, bounded by the original visits',()=>{
  it('keeps a visit at its exact start and respects completion even ahead of schedule',async()=>{
    const day=waypoints()
    const before=await run(day,'2027-01-02T09:59:59+07:00')
    expect(before.improved).toBe(true)
    const at=await run(day,'2027-01-02T10:00:00+07:00')
    expect(at.stops.map(v=>v.stopId)).toEqual(['a','b','c','d'])
    day[2].visited=true
    expect((await run(day)).improved).toBe(false)
  })
  it('cannot compact a future visit into a free interval that has already passed',async()=>{
    const day=waypoints()
    day[1].timeLocked=true
    day[2].time='16:00'
    day[2].visit={minutes:60,windows:[{open:'11:15',close:'12:30'}]}
    day[3].time='18:00'
    const result=await run(day,'2027-01-02T14:59:00+07:00')
    expect(result.improved).toBe(false)
    expect(result.stops.map(v=>v.time)).toEqual(day.map(v=>v.time))
  })
  it('checks the faster mixed-mode alternative against directions, retaining estimates for the original legs',async()=>{
    expect(routeGuard).toBe(true)
    trial.modes.length=0
    const r=await run(waypoints())
    expect(trial.modes.sort()).toEqual([...modes.slice(1)].sort())
    expect(r.stops.map(v=>v.stopId)).toEqual(['a','c','b','d'])
    expect(r.stops.map(v=>v.arrival?.mode)).toEqual([undefined,...modes.slice(1)])
    expect(r.before).toBe(2700)
    expect(r.after).toBe(480)
    expect(r.originalLegs.map(l=>l?.minutes)).toEqual([15,15,15])
    expect(r.travelMinutes).toEqual([4,2,2])
  })
  it('rejects a misleading matrix if driving the candidate costs more',async()=>{
    trial.slow=true
    try{
      const r=await run(waypoints())
      expect(r.after).toEqual(r.before)
      expect(r.improved).toBe(false)
      expect(r.matrixFailed).toBe(false)
    }finally{trial.slow=false}
  })
  it('respects tickets, repeated places and each individual visit',async()=>{
    const day=waypoints()
    day[1].timeLocked=true
    const r=await run(day)
    expect(r.stops.map(v=>[v.stopId,v.time])).toEqual(day.map(v=>[v.stopId,v.time]))
    day[2].place=day[1].place
    const repeat=await run(day)
    expect(repeat.travelMinutes).toEqual([15,0,2])
    expect(repeat.stops.map(v=>v.stopId)).toEqual(['a','b','c','d'])
    expect(repeat.originalLegs[1]).toBeNull()
    expect((await run(day.slice(0,2))).improved).toBe(false)
  })
})
