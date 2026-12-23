import { useTranslate } from '@/lib/language';
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Check, CloudUpload, CircleAlert, X } from 'lucide-react';
import { useSession } from '@/lib/session';
import { dismiss, resumeCleanup, retry } from '@/state/postOutbox';
import { useWorkspace, type PhotoJob } from '@/state/workspace';

function label(job:PhotoJob, t: ReturnType<typeof useTranslate>) {
  switch (job.state) {
    case 'checking': return t('Đang kiểm tra…');
    case 'queued': return t('Đang chờ tải ảnh');
    case 'paused': return t('Bài ảnh đang dở');
    case 'failed': {
      if (job.partial && job.reason === 'Chưa xác nhận được bài') {
        const remaining = job.post.files.flatMap((_,i)=>job.partial?.has(i) ? [] : [i+1]);
        if (remaining.length) return t('Cần tải tiếp ảnh {n}').replace('{n}',remaining.join(', '));
      }
      return t(job.reason ?? 'Chưa xác nhận được bài');
    }
    case 'publishing': return t('Đang đăng bài…');
    case 'sent': return t('Đã đăng bài');
    case 'uploading': return t('Đã tải {n} ảnh').replace('{n}',job.done + '/' + job.post.files.length);
  }
}

export function PostOutbox() {
  const t = useTranslate();
  const jobs = useWorkspace(state => state.outbox);
  const actor = useSession(state => state.verified ? state.user?.uid : null);
  useEffect(() => {
    if (!actor) return;
    const recover = () => { void resumeCleanup(); };
    recover();
    window.addEventListener('online', recover);
    const onVisible = () => { if (!document.hidden) recover(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', recover);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [actor]);
  const location = useLocation();
  const unsaved = jobs.some(job => (!job.saved || job.slotsUnsaved) && job.state !== 'sent');
  useEffect(() => {
    if (!unsaved) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = true; }
    window.addEventListener('beforeunload',warn);
    return () => window.removeEventListener('beforeunload',warn);
  },[unsaved]);
  const job = jobs.find(item => item.state === 'checking' || item.state === 'uploading' || item.state === 'publishing')
    ?? jobs.find(item => item.state !== 'sent') ?? jobs.at(-1);
  if (!job) return null;
  const key = job.post.operationId;
  const stopped = job.state === 'paused' || job.state === 'failed';
  const waiting = jobs.filter(item => item !== job && item.state !== 'sent').length;
  return <aside className="tm-outbox" aria-label={t("Bài đăng của bạn")}>
    {job.id ? <Check/> : stopped ? <CircleAlert/> : <CloudUpload/>}
    <span role="status">{label(job,t)}
      {stopped && <small>{job.post.files.length} {t("ảnh", job.post.files.length)}
        {job.queuedAt && ' · ' + new Date(job.queuedAt).toLocaleTimeString(document.documentElement.lang,
          {hour:'2-digit', minute:'2-digit', second:'2-digit'})}
      </small>}
      {job.state==='uploading' && <progress aria-label={t("Đang tải ảnh")} max={job.post.files.length} value={job.done}/>}
      {job.state==='uploading' && job.stages && <small>{job.stages.map((state,i)=>
        state==='prepare' ? t('Chuẩn bị ảnh')+' '+(i+1) : state==='send' ? t('Đang tải ảnh')+' '+(i+1) : null
      ).filter(Boolean).join(' · ')}</small>}
      {stopped && !!job.partial?.size && <small>{t('Ảnh đã tải trong tab này')} · {[...job.partial.keys()].sort().map(i=>i+1).join(', ')}</small>}
      {waiting > 0 && <small>+{waiting} {t("bài chờ")}</small>}
      {unsaved && <small>{t("Giữ tab này mở")}</small>}
    </span>
    {job.id && <Link to={'/posts/'+job.id} state={{background:location, photoId:job.mediaIds?.[0]}} onClick={() => dismiss(key)}>{t("Xem bài")}</Link>}
    {stopped && <button type="button" onClick={() => retry(key)}>{job.state === 'paused' ? t("Tiếp tục") : t("Thử lại")}</button>}
    {job.state !== 'checking' && job.state !== 'publishing' && <button type="button" aria-label={job.id ? t("Đóng thông báo") : stopped ? t("Bỏ khỏi hàng chờ") : t("Hủy gửi bài")} onClick={() => dismiss(key)}>
      {job.id ? <X size={18}/> : stopped ? t("Bỏ") : t("Hủy")}
    </button>}
  </aside>;
}
