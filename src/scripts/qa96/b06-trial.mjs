import {tripIntent,travelText} from '../../packages/api-contract/search.ts'
import {readFileSync,writeFileSync} from 'node:fs'
const examples=[
 ['cà phê đà lạt dưới 50k','person',49999],
 ['ca phe DA LAT toi da 50000','person',50000],
 ['cafe dưới 50.000 đ','person',49999],
 ['đà lạt cà phê 50k','person',50000],
 ['cà phê dưới 50000 mỗi người','person',49999],
 ['cà phê tối đa 50k cả chuyến','trip',50000],
 ['Hội An 2 ngày dưới 1,5 triệu','trip',1499999],
 ['Hạ Long tối đa 800000','trip',800000],
 ['cafe da lat 1 ngày dưới 500k','trip',499999],
 ['Lịch trình cafe dưới 1 triệu','trip',999999],
 ['ăn sáng tối đa 100.000','person',100000],
 ['cafe 100 Roofs','none',null],
 ['thuê xe 12 chỗ','none',null],
 ['cà phê dưới 12,5 VND','none',null],
 ['cafe -50k','none',null],
 ['tối đa 1 triệu mỗi người','person',1000000]
]
const person=/\b(?:cafe|an sang|am thuc|nha hang|mon an)\b/
function test(mode,text){
 const r=tripIntent(text)
 if(mode==='R0')return [r.max===undefined?'none':r.perPerson?'person':'trip',r.max??null]
 const plain=travelText(text)
 const m=/^(.*?)\s*(?:(duoi|toi da|khong qua)\s+)?(\d{1,3}(?:\.\d{3})+|\d+(?:,\d{1,2})?)\s*(trieu|k|vnd|d)?\s*(moi nguoi|ca chuyen)?$/.exec(text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d'))
 if(!m||!m[2]&&(!m[4]||!person.test(plain))||!m[2]&&/[.,-]$/.test(m[1])||m[3].includes(',')&&!['trieu','k'].includes(m[4]))return ['none',null]
 const price=Number(m[3].replaceAll('.','').replace(',','.'))*(m[4]==='k'?1000:m[4]==='trieu'?1e6:1)
 const scope=m[5]==='moi nguoi'?'person':m[5]||r.days||/lich trinh/.test(plain)?'trip':!person.test(plain)?'trip':mode==='B'?'person':'ask'
 return [scope,price-(m[2]==='duoi'?1:0)]
}
const records=[]
for(let i=0;i<6;i++)for(const mode of i%2?['B','D','R0']:['R0','D','B']){
 const cases=examples.map(([text,kind,max])=>{
  const [actual,price]=test(mode,text)
  return {text,kind,max,actual,price,pass:actual===kind&&price===max}
 })
 records.push({mode,i,cases,passed:cases.filter(r=>r.pass).length})
}
const options=JSON.parse(readFileSync('../output/QA96/R0/dalat-choices.json','utf8')).map(a=>a[0])
const venues=new Set(['vn-100-roofs-cafe','vn-ca-phe-tung','vn-thanh-thuy','vn-thuy-ta'])
const type=i=>venues.has(i)?'cafe':i.includes('banh-can')||i==='vn-cho-da-lat'?'food':i
const goals=['vn-ca-phe-tung','vn-thuy-ta']
const pairs=[options.slice(0,2),options.flatMap((x,i)=>{const first=options.slice(0,i).find(o=>type(o)===type(x));return first?[[first,x]]:[]})[0],options.filter(x=>venues.has(x)).slice(0,2)]
const metrics=pairs.map(pair=>({pair,compatible:type(pair[0])===type(pair[1]),actions:goals.filter(x=>!pair.includes(x)).length,details:pair.filter(x=>venues.has(x)).length}))
writeFileSync('../output/QA96/B06-model.json',JSON.stringify({records,metrics},null,2))
console.log(records.map(r=>r.passed),metrics)
for(const c of records[2].cases)if(!c.pass)console.log(c)
