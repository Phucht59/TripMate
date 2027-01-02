import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync} from 'node:fs'
const cases={
 optics:()=>import('./optics.mjs'),
 january:()=>import('./january.mjs'),
 janBasics:()=>import('./january-basics.mjs'),
 janConnect:()=>import('./january-connect.mjs'),
 janJourney:()=>import('./january-journey.mjs'),
 janLayout:()=>import('./january-layout.mjs'),
 janBudget:async()=>({default:(await import('./january-layout.mjs')).budget}),
 reportPages:()=>import('./report-pages.mjs'),
 reportAccess:()=>import('./report-access.mjs'),
 rollback:()=>import('./rollback.mjs'),
 steady:()=>import('./steady.mjs'),
 railEdges:()=>import('./rail-edges.mjs'),
 railMap:()=>import('./map-rail.mjs'),
 kayak:async()=>({default:async lab=>(await import('./ideas.mjs')).position(lab,'Chèo kayak ở Hạ Long')}),
 storyGoals:()=>import('./story-goals.mjs'),
 mediaRecovery:()=>import('./media-recovery.mjs'),
 teamLoop:()=>import('./team-loop.mjs'),
 teamRace:async()=>({default:async lab=>(await import('./team-loop.mjs')).default(lab,true)}),
 toolbar:()=>import('./toolbar.mjs'),
 proofAccess:()=>import('./proof-access.mjs'),
 invite:()=>import('./invite.mjs'),
 engines:()=>import('./engines.mjs'),
 pressure:()=>import('./pressure.mjs'),
 dockMotion:()=>import('./motion-dock.mjs'),
 dozen:()=>import('./dozen.mjs'),
 newcomer:()=>import('./newcomer.mjs'),
 edition:()=>import('./edition.mjs'),
 evening:()=>import('./evening.mjs'),
 gridReview:async()=>({default:(await import('../qa96/grid.mjs')).review}),
 gridCoverage:async()=>({default:(await import('../qa96/grid.mjs')).coverage}),
 writer:()=>import('./writer.mjs'),
 motionQuick:async()=>({default:(await import('./motion.mjs')).quick}),
 motionMenu:async()=>({default:(await import('./motion.mjs')).menuOnly}),
 legacy:()=>import('./legacy.mjs'),
 ledgerEdges:()=>import('./ledger-edges.mjs'),
 timeEdges:()=>import('./time-edges.mjs'),
 planEdges:()=>import('./plan-edges.mjs'),
 grid:()=>import('../qa96/grid.mjs'),
 ...Object.fromEntries(['thread','community','boundary','slowPlaces','inbox'].map(key=>[key,async()=>({default:(await import('./reader.mjs'))[key]})])),
 stability:()=>import('./stability.mjs'),
 savedFlow:()=>import('./saved-flow.mjs'),
 motion:()=>import('./motion.mjs'),
 ...Object.fromEntries(['guideBack','clear','credits'].map(key=>[key,async()=>({default:(await import('./detail.mjs'))[key]})])),
 ...Object.fromEntries(['packing','prep','assignment','poll','lifecycle'].map(key=>[key,async()=>({default:(await import('./group.mjs'))[key]})])),
 ...Object.fromEntries(('navigation tabs saved dates slots budget creation currency discovery profile places photos post search map guides storyplan roles switching today private-idea hours preview merge return drafts publication message reading integration social').split(' ').map(key=>[key,async()=>({default:async lab=>{
  lab.visitTime(key==='roles'?null:(await import('../qa96/fixture.mjs')).clock)
  // The remaining end-to-end paths. All other QA96 suites have their own
  // aliases and evidence directory here. QA96's own default still runs all.
  const selection=key==='integration'?['layers','compare-long','survey']:key==='preview'?{smoke:true}:undefined
  await (await import('../qa96/'+key+'.mjs')).default(lab,selection)
 }})])),
 baseline:()=>import('../qa96/benchmark.mjs'),
 ledger:()=>import('./ledger-trial.mjs'),
 e41:()=>import('./e41.mjs'),
 races:()=>import('./route-races.mjs'),
 e36:()=>import('./e36.mjs'),
 pins:()=>import('./pin-flow.mjs'),
 touch:()=>import('./touch.mjs'),
 editorial:()=>import('./editorial.mjs'),
 departure:()=>import('./departure.mjs'),
 denominations:()=>import('./denominations.mjs'),
 split:()=>import('./split.mjs'),
 venue:()=>import('./venue-intent.mjs'),
 venueMix:()=>import('./venue-mix.mjs'),
 queryCost:()=>import('./query-cost.mjs'),
 profileReturn:()=>import('./profile-return.mjs'),
 foreground:()=>import('./foreground.mjs'),
 language:()=>import('./language.mjs'),
 live:()=>import('./live.mjs'),
 markers:()=>import('./markers.mjs'),
 ideas:()=>import('./ideas.mjs'),
 position:async()=>({default:(await import('./ideas.mjs')).position}),
 order:()=>import('./guide-order.mjs'),
 pagination:async()=>({default:async lab=>{
  await (await import('../qa96/pagination.mjs')).default(lab)
  await (await import('./page-progress.mjs')).default(lab)
 }}),
 pageProgress:()=>import('./page-progress.mjs'),
 routes:async()=>({default:async lab=>{
  lab.visitTime((await import('../qa96/fixture.mjs')).clock)
  await (await import('../qa96/travel.mjs')).default(lab)
 }}),
 planner:async()=>({default:async lab=>{
  lab.visitTime((await import('../qa96/fixture.mjs')).clock)
  const {identity,lateness}=await import('../qa96/planner.mjs')
  await identity(lab)
  await lateness(lab)
 }}),
 e29:()=>import('./e29.mjs'),
 e55:()=>import('./e55.mjs'),
 combined:async()=>({default:(await import('./e55.mjs')).combined}),
 road:()=>import('./road-races.mjs'),
 edits:()=>import('../qa96/edits.mjs'),
 payments:()=>import('../qa96/payments.mjs'),
}
export default async function run(lab){
 const modules=process.env.QA27_CASES?.split(',')??[]
 // Optionally extend a queued emulator run before it starts. Record the
 // entire expanded suite in run.json so retries only need QA27_CASES.
 const extra='.local/qa27/'+lab.run+'.extra'
 if(/^[\w-]+$/.test(lab.run) && existsSync(extra))modules.push(...readFileSync(extra,'utf8').trim().split(','))
 assert(modules.length && modules.every(k=>Object.hasOwn(cases,k)))
 const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
 const files=git('ls-files','-co','--exclude-standard','apps/web/src','services/api/src','services/api/index.ts','packages/api-contract','scripts/qa27','scripts/qa96').split('\n').sort()
 const fingerprint=lab.hash(files.map(path=>path+' '+lab.hash(readFileSync(path))).join('\n'))
 const product=()=>lab.hash(files.filter(path=>!path.startsWith('scripts/')).map(path=>path+' '+lab.hash(readFileSync(path))).join('\n'))
 const meta={run:lab.run,head:git('rev-parse','HEAD'),fingerprint,product:product(),start:new Date(),zone:'Asia/Ho_Chi_Minh',locale:'vi-VN',modules,results:[]}
 meta.options=Object.fromEntries(['QA27_OFFLINE','QA27_MAIL','QA27_SOAK','QA27_LOOPS','QA96_PREVIEW_SMOKE'].map(key=>[key,process.env[key]??'']))
 const errors=[]
 for(const name of modules){
  lab.reset();lab.visitTime(null)
  const check={name,started:new Date(),success:false}
  meta.results.push(check);await lab.save('run',meta)
  try{
   await (await cases[name]()).default(lab)
   check.success=true
  }catch(err){
   errors.push(name)
   check.error=err.name
   console.error(name,String(err.stack??err).replaceAll(lab.f.password,'[removed]').slice(0,820))
  }finally{
   check.finished=new Date()
   check.stats=lab.stats()
   await lab.save('run',meta)
  }
 }
 meta.end=new Date()
 meta.productStable=meta.product===product()
 await lab.save('run',meta)
 assert(!errors.length,'Failed '+errors.join(', '))
}
