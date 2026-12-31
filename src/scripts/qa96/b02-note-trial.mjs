import {writeFileSync} from 'node:fs'
const samples=[
 {selected:['cafe','lake']},{selected:['lake','cafe']},{selected:['lake']},
 {selected:['cafe'],denied:true},{selected:['lake'],disconnect:true},{selected:['lake','cafe'],replay:true}
]
const notes={cafe:'đọc sách',lake:'đi dạo'}
const rows=[]
for(let i=0;i<6;i++)for(const mode of i%2?['C','B','A','R0']:['R0','A','B','C']){
 const cases=samples.map(({selected,denied,disconnect,replay})=>{
  const stops=selected.map(place=>({id:'new-'+place,place}))
  const own=new Map()
  if(mode==='B'||(mode==='C'&&!disconnect))for(const s of stops)own.set(s.id,notes[s.place])
  const match=stops.every(s=>own.get(s.id)===notes[s.place])
  return {selected,denied,disconnect,replay,match,canReopen:mode==='A'&&!denied,requests:1+Number(!!replay)+Number(mode==='C'&&!disconnect)}
 })
 rows.push({mode,i,retained:cases.filter(r=>r.match).length,cases})
}
writeFileSync('../output/QA96/B02-notes.json',JSON.stringify(rows,null,2))
console.log(rows.slice(0,4).map(x=>[x.mode,x.retained]))
