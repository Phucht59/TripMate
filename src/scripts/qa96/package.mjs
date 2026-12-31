// Optional, local reversible patch. Never use the user's index or modify their checkout.
import {execFileSync} from 'node:child_process'
import {writeFileSync,mkdtempSync,rmSync,realpathSync,readFileSync,mkdirSync} from 'node:fs'
import {join,resolve,dirname,basename} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root=resolve('..')
const out=join(root,'output/QA96')
mkdirSync(out,{recursive:true})
const git=(args,options={})=>execFileSync('git',args,{cwd:root,maxBuffer:16000000,...options})
const list=args=>git(args).toString('utf8').trim().split(/\r?\n/).filter(Boolean)
const ref='8935300184f4873cc438fa369865073b31bba193'
assert.equal(list(['rev-parse','HEAD'])[0],ref)
const existing=list(['diff','--name-only',ref,'--','src/apps/web/src','src/services/api/src','src/packages/api-contract','src/scripts/tm94/dalat-rest.mjs'])
const added=list(['ls-files','--others','--exclude-standard','--','docs/qa96','src/apps/web/src/features','src/scripts/qa96'])
const patch=join(out,'TripMate-QA96.patch')
const fragments=[git(['diff','--binary','--full-index',ref,'--',...existing])]
const bin=b=>createHash('sha256').update(b).digest('hex')
const normalize=b=>b.toString('utf8').replaceAll('\r\n','\n')
const paths=[...existing,...added]
assert(paths.length&&paths.every(p=>/^[\w./-]+$/.test(p)&&!p.includes('circle100')))
for(const file of added){
 try{git(['diff','--binary','--full-index','--no-index','--','/dev/null',file]);throw Error('Missing diff '+file)}
 catch(err){assert.equal(err.status,1,file);fragments.push(err.stdout)}
}
const bytes=Buffer.concat(fragments)
assert(!/(?:-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----|Bearer\s+[\w.-]{20,}|AIza[\w-]{30,})/.test(bytes.toString()))
const temp=mkdtempSync(join(tmpdir(),'qa96-patch-'))
try{
 const tar=join(temp,'old.tar')
 git(['archive','--format=tar','--output='+tar,ref,...existing])
 execFileSync('tar',['-xf',tar,'-C',temp])
 const file=join(temp,'update.patch')
 writeFileSync(file,bytes)
 const apply=args=>git(['apply',...args,file],{cwd:temp})
 apply(['--check'])
 apply([])
 for(const name of paths)assert.equal(bin(normalize(readFileSync(join(temp,name)))),bin(normalize(readFileSync(join(root,name)))),name)
 apply(['--reverse','--check'])
 apply(['--reverse'])
 for(const name of existing)assert.equal(bin(normalize(readFileSync(join(temp,name)))),bin(normalize(git(['show',ref+':'+name]))),name)
 writeFileSync(patch,bytes)
 writeFileSync(out+'/patch.json',JSON.stringify({ref,sha256:bin(bytes),tested:['apply','compare','reverse','compare'],existing,added},null,2)+'\n')
 console.log('Round trip',existing.length,added.length,bin(bytes))
}finally{
 const safe=realpathSync(temp)
 assert.equal(dirname(safe),realpathSync(tmpdir()))
 assert.match(basename(safe),/^qa96-patch-[A-Za-z0-9]{6}$/)
 rmSync(safe,{recursive:true})
}
