import {startAuthentication,startRegistration} from '@simplewebauthn/browser';
import type {PublicKeyCredentialCreationOptionsJSON,PublicKeyCredentialRequestOptionsJSON} from '@simplewebauthn/browser';
import {passkeyRequest} from '@tripmate/api-contract/admin';
import {api} from '@/lib/api';

export async function confirmAccess(){
  const request=passkeyRequest.parse(await api('/v1/admin/session/start',{method:'POST'}));
  const credential=request.kind==='enroll'
    ?await startRegistration({optionsJSON:request.options as unknown as PublicKeyCredentialCreationOptionsJSON})
    :await startAuthentication({optionsJSON:request.options as unknown as PublicKeyCredentialRequestOptionsJSON});
  return api('/v1/admin/session/finish',{method:'POST',body:{credential}});
}
