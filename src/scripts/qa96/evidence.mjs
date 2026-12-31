import {existsSync,statSync,readdirSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

export function proofs(out,source){
 const artifacts=[],missing=[]
 for(const field of source.replaceAll('output/QA96/','').replaceAll(/([^\s,]*?)\{([^}]+)\}([^\s,]*)/g,
  (_,start,middle,end)=>middle.split(',').map(v=>start+v+end).join(', ')).split(/\s*(?:,| và )\s*/)){
  if(!field)continue
  const log=field.startsWith('src/.local/qa96/')
  const path=log?resolve('..',field):resolve(out,field)
  assert(path.startsWith((log?resolve('.local/qa96'):out)))
  if(field.includes('*')){
   const folder=field.split('/').slice(0,-1).join('/')
   const [start,end]=field.split('/').at(-1).split('*')
   const matches=folder&&existsSync(out+'/'+folder)?readdirSync(out+'/'+folder)
    .filter(n=>n.startsWith(start)&&n.endsWith(end)).map(n=>folder+'/'+n):[]
   if(!matches.length)missing.push(field)
   artifacts.push(...matches)
  }else if(!existsSync(path)||!statSync(path).size&&!statSync(path).isDirectory())missing.push(field)
  else if(!log&&/\.(json|png)$/.test(field))artifacts.push(field)
 }
 return {artifacts,missing}
}

export function verifyMeasurements(dir,rows){
 for(const {name,run} of rows){
  assert.match(run,/^[a-zA-Z0-9-]+$/)
  const runFile=dir+'/'+run+'/integration.json'
  const result=JSON.parse(readFileSync(runFile,'utf8')).find(r=>r.name===name)
  assert(result?.ok&&!result.browserErrors.length,'Invalid integration result for '+name)
 }
}
