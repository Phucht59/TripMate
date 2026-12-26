import {Brand} from '@/components/tripmate/Brand';
import {Queue} from './Queue';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Fingerprint,LockKeyhole,LogOut} from 'lucide-react';
import {startAuthentication,startRegistration} from '@simplewebauthn/browser';
import type {PublicKeyCredentialCreationOptionsJSON,PublicKeyCredentialRequestOptionsJSON} from '@simplewebauthn/browser';
import {passkeyRequest,staffSession} from '@tripmate/api-contract/admin';
import {api,TripMateError,useMutation,useResource} from '@/lib/api';
import {useLanguage} from '@/lib/language';
import {prepareWorkspaceStyle} from '@/lib/workspaceStyle';
import {usePageVisibility} from '@/lib/pageVisibility';
import './admin.css';

async function status(path:string,signal:AbortSignal){
  return staffSession.parse(await api(path,{signal}));
}

export async function confirmAccess(){
  const request=passkeyRequest.parse(await api('/v1/admin/session/start',{method:'POST'}));
  const credential=request.kind==='enroll'
    ?await startRegistration({optionsJSON:request.options as unknown as PublicKeyCredentialCreationOptionsJSON})
    :await startAuthentication({optionsJSON:request.options as unknown as PublicKeyCredentialRequestOptionsJSON});
  return api('/v1/admin/session/finish',{method:'POST',body:{credential}});
}

export function AdminPage(){
  const en=useLanguage(s=>s.language==='en');
  const [hidden,setHidden]=useState(document.hidden);
  usePageVisibility(setHidden);
  const session=useResource(hidden?null:'/v1/admin/session',status,true);
  const refresh=session.refresh;
  const active=session.data?.active;
  useEffect(()=>{void prepareWorkspaceStyle()?.catch(()=>{})},[]);
  useEffect(()=>{
    if(!active)return;
    const timer=window.setInterval(refresh,30_000);
    window.addEventListener('focus',refresh);
    return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh)};
  },[active,refresh]);
  const confirm=useMutation(async()=>{
    await confirmAccess();
    refresh();
  });
  const end=useMutation(async()=>{
    await api('/v1/admin/session/close',{method:'POST'});
    session.discard();refresh();
  });
  const view=session.data;
  const denied=session.error instanceof TripMateError && [401,403,404].includes(session.error.status);
  const enroll=view && !view.active && view.enroll;
  return <main className="tm-admin">
    <header className="tm-admin-top">
      <Link to="/community"><Brand/></Link>
      <span>{en?'Administration':'Quản trị'}</span>
      {active && <button type="button" onClick={()=>void end.run(undefined)} disabled={end.pending}>
        <LogOut size={18}/>{en?'Lock':'Khóa phiên'}
      </button>}
    </header>
    {hidden?null:session.loading?<p className="tm-admin-gate" role="status">{en?'Checking access…':'Đang kiểm tra quyền…'}</p>:
      session.error?<section className="tm-admin-gate">
        <LockKeyhole aria-hidden size={28}/>
        <h1>{denied?(en?'Staff access required':'Cần quyền nhân viên'):(en?'Couldn’t check access':'Chưa kiểm tra được quyền')}</h1>
        {denied?<Link to="/community">{en?'Return to TripMate':'Về TripMate'}</Link>
          :<button type="button" onClick={refresh}>{en?'Retry':'Thử lại'}</button>}
      </section>:view?.active?<section>
        {end.error && <p role="alert">{en?'Unable to end session. Try again.':'Chưa khóa được phiên. Hãy thử lại.'}</p>}
        <Queue session={view} refresh={refresh}/>
      </section>:<section className="tm-admin-gate">
        <Fingerprint aria-hidden size={36}/>
        <h1>{en?'Verify your identity':'Xác minh danh tính'}</h1>
        <p>{en?'Use a passkey for this staff account.':'Dùng khóa truy cập của tài khoản nhân viên để mở khu vực quản trị.'}</p>
        <button className="tm-admin-action" type="button" disabled={confirm.pending || session.refreshing}
          onClick={()=>void confirm.run(undefined)}>{confirm.pending?(en?'Verifying…':'Đang xác minh…'):
            enroll?(en?'Register passkey':'Đăng ký khóa truy cập'):(en?'Use passkey':'Dùng khóa truy cập')}</button>
        {confirm.error && <p role="alert">{en?'Verification unsuccessful. Try again or contact your access administrator.':
          'Chưa xác minh được. Hãy thử lại hoặc liên hệ người quản trị quyền.'}</p>}
      </section>}
  </main>;
}
