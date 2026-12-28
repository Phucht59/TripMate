import {PublicBeta} from './PublicBeta';
import {CommunityLearning} from './CommunityLearning';
import {ReturnStats} from './ReturnStats';
import {AccountSupport} from './AccountSupport';
import {reportDestination,ReportStatus,ReportConfirmation,type ReportResult} from './ReportStatus';
import { HiddenPosts } from './FeedSafety';
import { updateSocialAccess } from '@/lib/socialAccess';
import { useLanguage, useTranslate } from '@/lib/language';
import { useEffect, useMemo, useState } from 'react';
import { Copy, Download, Globe2, LockKeyhole, MessageCircle, Trash2 } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { exportGroups } from '@tripmate/api-contract/social';
import { ConfirmRemoval, More, Message, Modal } from '@/components/tripmate/Controls';
import { SettingsLayout, ThemePicker } from '@/components/tripmate/SettingsLayout';
import { api, endpoint, operationKey, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { useSession } from '@/lib/session';

const dataDesk=import.meta.env.VITE_TRIPMATE_ADMIN==='on' && import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation';
type DeletionState = 'none' | 'requested' | 'processing' | 'completed';
const deletionLabels = { cancelled:'Đã hủy yêu cầu', none: 'Chưa yêu cầu', requested: 'Đã gửi yêu cầu', processing: 'Đang xử lý', completed: 'Đã hoàn tất' };

function download(data: Blob) {
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tripmate-data.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type BlockEntry = { id: string; since: number; handle?: string };

function BlockList({ expanded }: { expanded: boolean }) {
  const t = useTranslate();
  const [open,setOpen] = useState(expanded);
  const [target,choose] = useState<BlockEntry>();
  const blocks = usePaged<BlockEntry>(open ? dataDesk?'/v1/account/blocks':'/v1/account/export?group=blocks' : null);
  const remove = useMutation(({id,since}: BlockEntry) => api('/v1/account/unblock', {
    method: 'POST', body: {id,since},
  }));
  const label = (entry: BlockEntry) => (entry.handle ? '@' + entry.handle : t('Tài khoản đã chặn'))
    + ' · ' + new Date(entry.since).toLocaleString(document.documentElement.lang);
  return <section className="tm-stack tm-block-list" id="blocks">
    <button className="tm-button" type="button" aria-expanded={open}
      onClick={()=>setOpen(!open)}>{t('Danh sách đã chặn')}</button>
    {open && <>
      <Message loading={blocks.loading} error={blocks.error} retry={blocks.refresh}/>
      {blocks.data && !blocks.items.length && <p role="status">{t('Bạn chưa chặn ai.')}</p>}
      {blocks.items.map(entry=><div className="tm-actions tm-block-entry" key={entry.id}>
        <span>{label(entry)}</span>
        <button type="button" className="tm-inline-action" onClick={()=>choose(entry)}>{t('Bỏ chặn')}</button>
      </div>)}
      <Message error={blocks.more.error}/>
      <More pending={blocks.more.pending} cursor={blocks.cursor} onMore={()=>void blocks.more.run(undefined)}/>
    </>}
    {target && <ConfirmRemoval title={t('Bỏ chặn tài khoản này?')} label={t('Bỏ chặn')} progress={t('Đang bỏ chặn…')} keep={t('Hủy')}
      error={remove.error} pending={remove.pending} cancel={()=>{choose(undefined);blocks.refresh();}}
      confirm={async ()=>{
        if (await remove.run(target)) { updateSocialAccess('unblock'); choose(undefined); blocks.refresh(); }
      }}>{label(target)}</ConfirmRemoval>}
  </section>;
}

export function PrivacyPage() {
  const {hash}=useLocation();
  const en=useLanguage(s=>s.language==='en');
  // A beta invitation has a stable destination before and after sign-in.
  // Don't load deletion, block list or report data for this visit.
  if(hash==='#beta')return <SettingsLayout title={en?'TripMate public beta':'Trải nghiệm thử TripMate'}>
    <PublicBeta dedicated/>
    <Link className="tm-inline-action" to="/settings/privacy">{en?'Privacy and data':'Quyền riêng tư và dữ liệu'}</Link>
  </SettingsLayout>;
  return <PrivacySettings/>;
}

function PrivacySettings() {
  const t = useTranslate();
  const user = useSession(state => state.verified ? state.user : null);
  const ready = user !== null;
  const article = useLanguage(state => state.language === 'en' ? '#english' : '#tieng-viet');
  const { hash, key, search } = useLocation();
  const params=new URLSearchParams(search);
  const reportType=params.has('guide')?'guide':params.has('profile')?'profile':'post';
  const reportTarget=params.get(reportType)??'';
  const en=useLanguage(s=>s.language==='en');
  useEffect(() => {
    if (hash==='#community-learning' || hash==='#posting-status' || hash === '#reports' || hash === '#blocks' || hash==='#hidden-posts') document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [ready, hash, key]);
  const state = useResource<{ status: DeletionState;requestCode?:string }>(ready ? '/v1/account/deletion' : null);
  const [reported, setReported] = useState<ReportResult>();
  const [operationId, setOperationId] = useState(operationKey);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [receiptId, setReceiptId] = useState('');
  const [receiptInput, setReceiptInput] = useState('');
  const [copy, setCopy] = useState<'done' | 'manual'>();
  const lookup = useMemo(() => ({ value: receiptInput.trim() }), [receiptInput]);
  const [receiptStatus, setReceiptStatus] = useState<{ lookup: typeof lookup; status: DeletionState|'cancelled' }>();
  const requested = state.data?.status === 'requested';
  const progress = state.data?.status === 'none' ? undefined : state.data?.status;
  const sendCode = useMutation(async () => api('/v1/auth/otp/request-data-deletion', {
    method: 'POST', auth: 'never', body: { email: user?.email, locale: useLanguage.getState().language },
  }));
  const confirmCode = useMutation(async () => api<{ receiptId?: string }>('/v1/auth/otp/confirm-data-deletion', {
    method: 'POST', auth: 'never', body: { email: user?.email, code, locale: useLanguage.getState().language },
  }));
  const checkReceipt = useMutation(async () => api<{ status: DeletionState|'cancelled' }>('/v1/account/deletion-status', {
    method: 'POST', auth: 'never', body: { receiptId: lookup.value },
  }), lookup);
  const report = useMutation(async (form: FormData) => api<ReportResult>('/v1/account/reports', {
    method: 'POST', body: { operationId, type: form.get('type'), targetId: form.get('targetId'), reason: form.get('reason') },
  }));
  const [expiry,showExpiry]=useState<number>();
  const [cancelled,setCancelled]=useState(false);
  const cancelRequest=useMutation(async (id:string)=>{
    await api('/v1/account/deletion/cancel',{method:'POST',body:{id,operationId:operationKey()}});
    setCancelled(true);setReceiptStatus(undefined);setReceiptId('');setDeleteOpen(false);setSent(false);setCode('');state.refresh();
  });
  const exportData = useMutation(async () => {
    const generation = useSession.getState().generation;
    showExpiry(undefined);
    const grant=dataDesk?await api<{id:string;expiresAt:number}>('/v1/account/exports',{
      method:'POST',body:{operationId:operationKey()},generation,
    }):undefined;
    // A single postcard book may contain several MiB of artwork. Keep the
    // old JSON structure without expanding the entire library into one string.
    const parts: BlobPart[] = ['{'];
    for (const [index,group] of exportGroups.entries()) {
      parts.push((index ? ',' : '') + JSON.stringify(group) + ':[');
      let nonempty = false;
      let cursor: string | undefined;
      do {
        if (useSession.getState().generation !== generation) return;
        const page = await api<Page<unknown>>(endpoint('/v1/account/export', { group, cursor }),{exportId:grant?.id,generation});
        if (page.items.length) {
          if (nonempty) parts.push(',');
          parts.push(new Blob([JSON.stringify(page.items).slice(1,-1)]));
          nonempty = true;
        }
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
      parts.push(']');
    }
    if (useSession.getState().generation === generation) {
      parts.push('}');
      download(new Blob(parts, {type:'application/json'}));
      showExpiry(grant?.expiresAt);
    }
  });
  return <SettingsLayout title={t("Quyền riêng tư & Dữ liệu")}>
    <div className="tm-stack tm-privacy-sections">
      <p className="tm-muted">{t("Xem quy tắc hiển thị, quản lý giao diện và dữ liệu cá nhân của bạn.")}</p>
      <section className="tm-stack">
        <h2>{t("Hiển thị mặc định")}</h2>
        <small className="tm-muted">{t('Các quy tắc dưới đây chỉ để tham khảo. Bạn có thể chỉnh gu du lịch trong hồ sơ.')}</small>
        <div className="tm-card tm-privacy-defaults">
          <div><LockKeyhole size={19} /><p><strong>{t("Kỷ niệm chuyến đi riêng tư mặc định")}</strong><small>{t("Kỷ niệm cá nhân nằm trong album riêng tư của bạn.")}</small></p></div>
          <div><MessageCircle size={19} /><p><strong>{t("Tin nhắn chờ từ người bạn chưa theo dõi")}</strong><small>{t("Tin nhắn đầu tiên từ người bạn chưa theo dõi cần được chấp nhận.")}</small></p></div>
          <div><Globe2 size={19} /><p><strong>{t("Hiển thị gu du lịch trên hồ sơ")}</strong><small>{t("Các sở thích bạn chọn xuất hiện trên hồ sơ du lịch.")}</small></p></div>
        </div>
      </section>
      {user && <CommunityLearning/>}
      {user && <PublicBeta/>}
      {user && <h2>{t('Quản lý bài ẩn và tài khoản đã chặn')}</h2>}
      {user && <ReturnStats key={'stats:'+user.uid}/>}
      {user && <HiddenPosts key={'hidden:'+user.uid+hash} expanded={hash==='#hidden-posts'}/>}
      {user && <BlockList key={user.uid+hash} expanded={hash === '#blocks'}/>}
      <section className="tm-stack">
        <h2>{t("Giao diện nhanh")}</h2><ThemePicker />
      </section>
      <section className="tm-stack">
        <h2>{t("Dữ liệu cá nhân & Xóa tài khoản")}</h2>
        <div className="tm-card tm-stack tm-privacy-actions">
        <p className="tm-muted">{t("Tệp JSON chứa thông tin cá nhân và ghi chú riêng. Hãy lưu ở nơi an toàn.")}</p>
        <small className="tm-muted">{en
          ? 'Includes your check-ins, postcard designs and stories, including archived and highlighted stories. Story photos are linked and require sign-in.'
          : 'Có cả điểm check-in, thiết kế bưu thiếp và khoảnh khắc, kể cả tin lưu trữ và nổi bật. Ảnh khoảnh khắc ở dạng liên kết cần đăng nhập.'}</small>
        <div className="tm-actions tm-policy-links">
          <a className="tm-inline-action" href={'/privacy'+article}>{t("Chính sách quyền riêng tư")}</a>
          <a className="tm-inline-action" href={'/data-deletion'+article}>{t("Hướng dẫn xóa dữ liệu")}</a>
        </div>
        <div className="tm-actions">
        {ready ? <button className="tm-button" type="button" disabled={exportData.pending} onClick={() => void exportData.run(undefined)}>
          <Download size={16} />{exportData.pending ? t("Đang xuất dữ liệu…") : t("Xuất dữ liệu cá nhân")}
        </button> : <Link className="tm-button" to="/auth" state={{ returnTo: '/settings/privacy' }}>{t("Đăng nhập")}</Link>}
        </div>
        {expiry && <small role="status">{en?'File created on this device. Download access expires at ':'Đã tạo tệp trên thiết bị. Quyền tải hết hạn lúc '}
          {new Date(expiry).toLocaleTimeString(en?'en-GB':'vi-VN')}. {en?'Keep the saved copy private.':'Hãy giữ kín bản đã lưu.'}</small>}
        {cancelled && !progress && <p role="status">{en?'Request cancelled.':'Đã hủy yêu cầu.'}</p>}
        <Message error={exportData.error} retry={() => void exportData.run(undefined)} />
        <Message loading={state.loading} error={state.error} retry={state.refresh} />
        {user && state.data?.status === 'none' && <button className="tm-button tm-danger-outline" type="button"
          onClick={() => setDeleteOpen(true)}><Trash2 size={16} />{t("Yêu cầu xóa tài khoản (OTP)")}</button>}
        {progress && <>
        <h3>{t("Yêu cầu xóa tài khoản")}</h3>
        <ol className="tm-deletion-steps" aria-label={t("Các bước xóa tài khoản")}>
          {(['requested', 'processing', 'completed'] as const).map((status, index, steps) => <li key={status}
            data-complete={index < steps.indexOf(progress)}
            aria-current={progress === status ? 'step' : undefined}><span aria-hidden="true" />{t(deletionLabels[status])}</li>)}
        </ol>
        <p className="tm-muted" role="status">{t(deletionLabels[progress])} {progress !== 'completed' && t("· Việc xóa chỉ hoàn tất sau khi hệ thống xử lý xong dữ liệu.")}</p>
        {requested && dataDesk && state.data?.requestCode && <div className="tm-stack">
          <p>{en?'You can cancel until processing begins.':'Có thể hủy khi hệ thống chưa bắt đầu xử lý.'}</p>
          <button className="tm-button" type="button" disabled={cancelRequest.pending}
            onClick={()=>void cancelRequest.run(state.data!.requestCode!)}>{en?'Cancel deletion request':'Hủy yêu cầu xóa'}</button>
          <Message error={cancelRequest.error} retry={state.refresh}/>
        </div>}
        {requested && !receiptId && <button type="button" className="tm-inline-action" onClick={() => setDeleteOpen(true)}>{t("Xác minh lại để lấy mã theo dõi")}</button>}
        </>}
        {receiptId && <div className="tm-receipt-code">
          <strong>{t("Lưu mã để theo dõi sau khi đăng xuất")}</strong>
          <code>{receiptId}</code>
          <button className="tm-inline-action" type="button" onClick={async () => {
            try { await navigator.clipboard.writeText(receiptId); setCopy('done'); }
            catch { setCopy('manual'); }
          }}><Copy size={16}/>{t("Sao chép mã")}</button>
          <small role="status">{copy === 'done' ? t("Đã sao chép mã.") : copy === 'manual' ? t("Chọn mã phía trên để sao chép thủ công.") : t("Chỉ lưu mã ở nơi riêng tư.")}</small>
        </div>}
        </div>
        <details className="tm-privacy-receipt"><summary>{t("Tra cứu theo mã")}</summary>
        <form className="tm-form" onSubmit={async event => {
          event.preventDefault();
          setReceiptStatus(undefined);
          const result = await checkReceipt.run(undefined);
          if (result) setReceiptStatus({ lookup, status: result.status });
        }}>
          <label>{t("Mã theo dõi")}<input value={receiptInput} autoComplete="off" onChange={event => setReceiptInput(event.target.value)}
            maxLength={36} required /></label>
          <button className="tm-button" disabled={checkReceipt.pending || !lookup.value}>{t("Kiểm tra yêu cầu")}</button>
          <Message error={checkReceipt.error} />
          {receiptStatus?.lookup === lookup && <p role="status">{receiptStatus.status==='cancelled' && en?'Cancelled':t(deletionLabels[receiptStatus.status])}</p>}
        </form>
        </details>
      </section>
      {ready && dataDesk && <AccountSupport key={user.uid}/> }
      {ready && <section className="tm-card">
        <h2 id="reports">{t("Báo cáo vi phạm")}</h2>
        <form className="tm-form" onChange={()=>{setReported(undefined);setOperationId(operationKey())}} onSubmit={async event => {
          event.preventDefault();
          const form = event.currentTarget;
          const result=await report.run(new FormData(form));
          if(result){setReported(result);form.reset();setOperationId(operationKey())}
        }}>
          <label>{t("Loại nội dung")}<select key={key} defaultValue={reportType} name="type"><option value="post">{t("Bài viết")}</option>
            <option value="profile">{t("Hồ sơ")}</option><option value="guide">{t("Cẩm nang")}</option></select></label>
          <label>{t("Mã nội dung")}<input name="targetId" key={key} defaultValue={reportTarget}
            placeholder={en?'ID or TripMate link':'Mã hoặc đường dẫn TripMate'} maxLength={2048} required
            onChange={e=>{
              const input=e.currentTarget;
              const match=reportDestination(input.value);
              input.setCustomValidity(!input.value || match?'':en?'Use a TripMate link or ID.':'Nhập mã hoặc đường dẫn TripMate hợp lệ.');
              if(match?.type){
                input.value=match.id;
                const select=input.form?.elements.namedItem('type');
                if(select instanceof HTMLSelectElement)select.value=match.type;
              }
            }}/></label>
          <label>{t("Lý do")}<textarea name="reason" minLength={10} maxLength={1000} required rows={3} /></label>
          <Message error={report.error} />
          {reported && <ReportConfirmation receipt={reported.receipt}/>}
          <button className="tm-button tm-primary" disabled={report.pending}>{t("Gửi báo cáo")}</button>
        </form>
        {import.meta.env.VITE_TRIPMATE_ADMIN==='on' && import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation' &&
          <ReportStatus key={reported?.receipt??user.uid}/>}
      </section>}
    </div>
    {deleteOpen && <Modal title={requested ? t("Xác minh lại để lấy mã theo dõi") : t("Yêu cầu xóa tài khoản")} close={() => { setCode(''); setDeleteOpen(false); }}>
      <form className="tm-form" onSubmit={async event => {
        event.preventDefault();
        if (!sent) {
          if (await sendCode.run(undefined)) setSent(true);
        } else {
          const result = await confirmCode.run(undefined);
          if (result) {
            setCancelled(false);setCopy(undefined); setReceiptId(result.receiptId ?? ''); setDeleteOpen(false); setCode(''); setSent(false); state.refresh();
          }
        }
      }}>
        {requested && <p>{t("Bạn đã gửi yêu cầu. Xác minh lại để lấy mã của yêu cầu này.")}</p>}
        <p>{t("Mã xác minh được gửi tới")} {user?.email}{t(". TripMate sẽ hiển thị tiến độ xử lý sau khi bạn xác nhận.")}</p>
        {sent && <label>{t("Mã xác minh")}<input value={code} maxLength={6} inputMode="numeric" autoComplete="one-time-code"
          onChange={event => setCode(event.target.value.replace(/\D/g, ''))} required /></label>}
        <Message error={sendCode.error ?? confirmCode.error} />
        <button className="tm-button tm-primary" disabled={sendCode.pending || confirmCode.pending || (sent && code.length !== 6)}>
          {sent ? requested ? t("Lấy mã theo dõi") : t("Xác nhận yêu cầu xóa") : t("Gửi mã")}
        </button>
      </form>
    </Modal>}
  </SettingsLayout>;
}
