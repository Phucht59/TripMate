import {readFile} from 'node:fs/promises';
import {incidentProof} from '@tripmate/api-contract/admin';

export async function incidentFixtures(){
  // Only the TM-076/077 and TM-034 observations used by emulator provisioning.
  const {before:baseline,today,reliability:choices}=JSON.parse(
    await readFile(new URL('./incident-samples.json',import.meta.url),'utf8'));
  const prior=baseline.observations.find(row=>row.id==='TM-076/077').samples;
  const runs=today.observations.filter(row=>row.id==='TM-076/077');
  const current=runs.flatMap(row=>row.cycles);
  const observations=choices.observations.filter(row=>row.id==='TM-034');
  const retry=observations.find(row=>row.kind==='retry');
  const failure=observations.find(row=>row.kind==='fail');
  const restored=observations.find(row=>row.kind==='restored');
  return {
    'VH-03':incidentProof.parse({source:'qa',code:'TM-076',component:'today',team:'frontend',trigger:'refresh',
      revision:today.base,checks:runs.reduce((sum,row)=>sum+row.checks,0),before:Math.max(...prior),after:Math.max(...current.map(c=>c.count)),
      retries:0,passed:runs.length>=2 && runs.every(row=>row.cycles.length>=10) && current.every(c=>c.count===1&&c.ax===1)}),
    'VH-04':incidentProof.parse({source:'qa',code:'TM-034',component:'preferences',team:'platform',trigger:'restore',
      revision:choices.base,checks:observations.length,before:failure.cards,after:restored.cards,retries:retry.reads-failure.reads,
      passed:observations.length>=7 && failure.cards===0 && restored.cards>0 && retry.peak===1 && retry.excluded}),
  };
}
