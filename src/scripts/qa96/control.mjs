// Invoked by run.ps1 in the SAME disposable environment as the current build.
// Use a clean copy of the tracked source and the same installed dependencies.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {cpSync,mkdirSync,mkdtempSync,realpathSync,rmSync,symlinkSync,unlinkSync} from 'node:fs'
import {dirname,resolve,basename,join} from 'node:path'

const ref='8935300184f4873cc438fa369865073b31bba193'
const run=process.argv[3]
assert.match(run,/^[a-zA-Z0-9-]+$/)
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
const parent=resolve('.local/qa96')
mkdirSync(parent,{recursive:true})
const dir=mkdtempSync(join(parent,'baseline-'))
const src=join(dir,'src')
const links=[]
function connect(path,target){
 const file=join(src,path)
 mkdirSync(dirname(file),{recursive:true})
 symlinkSync(target,file,'junction')
 links.push(file)
 assert.equal(realpathSync(file),realpathSync(target))
}
try{
 const archive=join(dir,'control.tar')
 execFileSync('git',['archive','--format=tar','--output='+archive,ref,'src/apps/web','src/data','src/packages','src/services/api','src/scripts','src/package.json'],{cwd:resolve('..')})
 execFileSync('tar',['-xf',archive,'-C',dir])
 cpSync('scripts/qa96',join(src,'scripts/qa96'),{recursive:true})
 // Inherit shared node_modules by walking up. Workspace package links
 // MUST resolve to the control's contract, not the modified checkout.
 for(const pkg of ['api-contract','design-tokens'])connect('node_modules/@tripmate/'+pkg,join(src,'packages',pkg))
 connect('services/api/node_modules',resolve('services/api/node_modules'))
 const suite=process.env.QA96_COST_WINDOW==='1'?'window-cost':'benchmark'
 execFileSync(process.execPath,['--experimental-strip-types','scripts/qa96/lab.mjs',suite,run],{
  cwd:src,stdio:'inherit',env:{...process.env,QA96_CONTROL:ref},
 })
 cpSync(join(dir,'output/QA96',run),resolve('../output/QA96',run),{recursive:true})
}finally{
 // No recursive removal while a dependency link exists.
 for(const link of links.reverse())unlinkSync(link)
 const resolved=realpathSync(dir)
 assert.equal(dirname(resolved),realpathSync(parent))
 assert.match(basename(resolved),/^baseline-[A-Za-z0-9]{6}$/)
 rmSync(resolved,{recursive:true})
}
