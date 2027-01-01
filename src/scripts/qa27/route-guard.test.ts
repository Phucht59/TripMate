import {it,expect,vi} from 'vitest'
import {optimizeDay,routeGuard} from '../../apps/web/src/features/optimize'
import * as prior from '../../apps/web/src/features/optimize.ts?previous'

const road=vi.hoisted(()=>{
 vi.stubEnv('VITE_TRIPMATE_DISC','smart')
 vi.stubEnv('VITE_TRIPMATE_ROUTE_GUARD','off')
 return {edges:['02','21','13']}
})
vi.mock('../../apps/web/src/features/driving',async current=>{
 const real=await current()
 const duration=(a,b)=>a===b ? 0 : road.edges.includes(String(a)+b) ? 120 : 900
 return {...real,hasOfflineRoute:()=>false,
  async loadRoad({from,to}){return {seconds:duration(from.place.coordinates[0],to.place.coordinates[0])}},
  async routingRequest(body){
   const {sources,targets}=JSON.parse(body)
   return {sources_to_targets:sources.map(a=>targets.map(b=>({time:duration(a.lat,b.lat)})))}
  }}
})
const order=async (fn,priority)=>{
 const day=['a','b','c','d'].map((id,i)=>({
  day:'1',dayIndex:1,date:'2027-01-02',title:id,stopId:id,time:['08:00','10:00','12:00','14:00'][i],
  priority:priority&&i===1,
  place:{id,name:id,destination:'Đà Lạt',region:'',category:'',photo:'',coordinates:[i,108]},
  ...(i?{arrival:{from:'abcd'[i-1],mode:'auto'}}:{timeLocked:true})
 }))
 const result=await fn(day,undefined,()=>true,undefined,undefined,[],Date.parse('2027-01-01T08:00:00+07:00'))
 return result.stops.map(s=>s.stopId).join('')
}
it('keeps the selected priority when the routing fallback is off',async()=>{
 road.edges=['02','21','13']
 expect(prior.routeGuard).toBe(false)
 expect(routeGuard).toBe(false)
 expect(await order(prior.optimizeDay,true)).toBe('acbd')
 expect(await order(optimizeDay,true)).toBe('abcd')
 expect(await order(optimizeDay,false)).toBe('acbd')
})
it('preserves the final stop even if moving it earlier would be faster',async()=>{
 road.edges=['03','31','12']
 expect(await order(prior.optimizeDay,false)).toBe('adbc')
 expect(await order(optimizeDay,false)).toBe('abcd')
})
