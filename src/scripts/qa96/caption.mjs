import assert from 'node:assert/strict'
import {postCaption as C} from '../../packages/api-contract/social.ts'
const candidate=re=>({body,mediaIds})=>{
 const match=mediaIds.length&&re.exec(body)
 return match?{text:body.slice(0,match.index),credit:match[1]}:{text:body}
}
const models={R0:candidate(/\r?\n\r?\n📷 ([^\r\n]+ · CC(?:0| BY(?:-SA)? \d\.\d))$/),C,D:candidate(/\r?\n\r?\n📷 ([\s\S]+)$/)}
const body='Ra khơi từ lúc bình minh.',base='Đảo · David Stanley · WebP · CC BY 4.0'
const source=[
 [base,true],[base+' · Ảnh đại diện cắt vuông 128×128',true],['Vịnh · CC0',true],
 ['Hôm nay chụp con tàu nha',false],['Hồ · CC BY',false],[base,false,0],
 [base+'\r\navatar 128x128.',true],['Mây · CC BY-SA 4.0',true],['Tôi chụp · CC0 1.0',true],
 [base+'\nĐây là chiếc tàu tôi thích',false],['Mình đi với ai · ảnh riêng',false]
]
const runs=Object.entries(models).map(([name,model])=>{
 const correct=source.map(([credit,split,media=1],i)=>{
  const text=(i===1?body.repeat(150):body)
  const full=text+'\n\n📷 '+credit
  const result=model({mediaIds:media?['photo']:[],body:full})
  return result.credit===(split?credit:undefined)&&result.text===(split?text:full)
 })
 return {name,correct:correct.filter(Boolean).length,total:source.length,misses:correct.flatMap((ok,i)=>ok?[]:[i+1])}
})
assert.equal(runs[1].misses.length,0)
console.log(JSON.stringify(runs,null,2))
