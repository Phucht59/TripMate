import {clock,generate,mockMap} from './fixture.mjs'
import {client} from './client.mjs'

// Only the preview command opens visible windows. Both browser profiles are temporary.
export default async function preview(lab,{smoke=false}={}){
 const trip=await generate(lab,'owner-preview')
 const owner=await client(lab,0)
 await owner('/v1/saved/place/da-lat',{enabled:true},'PUT')
 const windows=[]
 for(const [i,width,height] of [[0,1250,710],[1,390,844]]){
  const p=await lab.open({width,height,clock,mobile:i===1})
  await mockMap(p)
  await lab.login(p,i)
  await p.goto(trip.url)
  await p.getByText('Cuối tuần bên hồ',{exact:true}).first().waitFor()
  await p.getByText('Hồ Xuân Hương',{exact:true}).first().waitFor()
  windows.push(p)
 }
 if(smoke){await Promise.all(windows.map(p=>p.context().close()));return}
 console.log('QA96 · Edge · Trưởng chuyến trên desktop, bạn đồng hành ở khung hẹp. Đóng cả hai cửa sổ để kết thúc.')
 if(process.env.QA96_PREVIEW_SMOKE==='1')return
 await Promise.all(windows.map(p=>p.isClosed()?Promise.resolve():new Promise(done=>p.once('close',done))))
}
