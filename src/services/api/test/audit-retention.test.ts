import {afterEach,expect,it,vi} from 'vitest';
import {auditExpiry,expiredAuditRead,purgeExpiredAuditReads} from '../src/admin/access.ts';

afterEach(()=>vi.unstubAllEnvs());

it('AD-10 applies a 30-day boundary to staff reads in local QA, never to decisions',()=>{
  vi.stubEnv('TRIPMATE_ADMIN','on');
  vi.stubEnv('GCLOUD_PROJECT','demo-tripmate-foundation');
  vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST','127.0.0.1:9099');
  vi.stubEnv('FIRESTORE_EMULATOR_HOST','127.0.0.1:8080');
  const at=1000,expiresAt=at+30*86400000;
  for(const action of ['support-status','privacy-status','view-evidence','view-photo',
    'review-content','list-staff','read-access-proposal','search-audit']){
    expect(auditExpiry(action,at)).toEqual({expiresAt});
    expect(expiredAuditRead({at,action,expiresAt},expiresAt-1)).toBe(false);
    expect(expiredAuditRead({at,action,expiresAt},expiresAt)).toBe(true);
    expect(expiredAuditRead({at,action},expiresAt)).toBe(true);
  }
  for(const action of ['approve','apply','propose','restore','return','verify','close','provision']){
    expect(auditExpiry(action,at)).toEqual({});
    expect(expiredAuditRead({at,action,expiresAt},expiresAt)).toBe(false);
  }
});

it('AD-10 refuses maintenance outside the isolated QA emulator before initializing a database',async()=>{
  vi.stubEnv('TRIPMATE_ADMIN','on');
  vi.stubEnv('GCLOUD_PROJECT','unrelated-project');
  expect(auditExpiry('view-photo',1)).toEqual({});
  expect(expiredAuditRead({action:'view-photo',expiresAt:1},2)).toBe(false);
  await expect(purgeExpiredAuditReads()).rejects.toThrow('QA emulator required');
});
