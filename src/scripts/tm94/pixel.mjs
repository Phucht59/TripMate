import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {mobile} from '../disc/viewport-v2.mjs';
export async function run(ctx){
 const adb=(...args)=>execFileSync(join(process.env.ANDROID_HOME,'platform-tools','adb.exe'),['-s','emulator-5584',...args],{windowsHide:true,encoding:'utf8'}).trim();
 assert.equal(adb('shell','getprop','ro.boot.qemu.avd_name'),'TripMate_Pixel_API35');
 assert.equal(adb('shell','getprop','sys.boot_completed'),'1');
 adb('reverse','tcp:4173','tcp:4173');
 const report={errors:[]};
 try{
  await mobile({...ctx,report,shot:(name,page)=>name==='android-startup'?undefined:ctx.shot(page,name)});
  await ctx.record(report);
  assert.deepEqual(report.errors,[]);
 }finally{adb('reverse','--remove','tcp:4173')}
}
