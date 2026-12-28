import type { copyPreview } from '@tripmate/api-contract/social';
import type { z } from 'zod';
import { dayAfter, previewPlan } from '@/lib/guidePlan';
import { GuideSelection, type Choices } from './GuideSelection';
import { DateClash, useTripDates } from './DateClash';
import { CalendarDays } from 'lucide-react';
import { useLanguage,useTranslate } from '@/lib/language';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { pendingCopies } from '@/lib/copyIntent';
import { useSession } from '@/lib/session';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Message, Modal } from './Controls';
import { api, operationKey, TripMateError, useResource, useMutation } from '@/lib/api';

export function GuideCopyDialog({ guide, close, context, onUnavailable, checkedByReader }: { checkedByReader?:boolean; onUnavailable?: () => void; context?:string; guide: { id: string; title?: string; version: number; days?: number; itinerary?: unknown[]; timezone?:string }; close: () => void }) {
  const generation = useSession(state => state.generation);
  return <CopyForm key={JSON.stringify([generation, guide.id, guide.version])} guide={guide} close={close} context={context} checkedByReader={checkedByReader} onUnavailable={onUnavailable} />;
}

function CopyForm({guide,close,context,onUnavailable,checkedByReader}: Parameters<typeof GuideCopyDialog>[0]) {
  const t = useTranslate();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [date, setDate] = useState(() => pendingCopies.find(guide)?.startDate ?? '');
  const [timezone,setTimezone]=useState(()=>pendingCopies.find(guide)?.timezone);
  const en=useLanguage(s=>s.language==='en');
  const previewPath=guide.title && import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation'
    ? '/v1/guides/'+guide.id+'?version='+guide.version+'&preview=1' : null;
  // The full reader already revalidates this exact edition and removes
  // guide.title on loss of access. Cards and posts have no such heartbeat.
  const source=useResource<z.infer<typeof copyPreview>>(previewPath,undefined,false,0,checkedByReader?undefined:()=>previewPath!);
  const [choice,setChoice]=useState<Choices>({});
  const {people,budget,mode,positions}=choice;
  const plan=useMemo(()=>source.data?.facts ? previewPlan(source.data,positions,date) : null,[source.data,positions,date]);
  const days=plan ? plan.days : guide.itinerary?.length || guide.days || 1;
  const end=days ? dayAfter(date,days-1) : '';
  const dates=useTripDates(guide.title && end ? date : '',end);
  const preferences=people || budget || mode ? {
    ...(people && {people:Number(people)}),...(budget && {budgetVnd:Number(budget)}),...(mode && {mode}),
  } : undefined;
  const remix=plan && (positions || preferences) ? {positions,preferences} : undefined;
  const retry=pendingCopies.find(guide,date,!!remix,timezone);
  const scope=useMemo(()=>({date,choice,timezone}),[date,choice,timezone]);
  const blocked=source.error instanceof TripMateError && [401,403,404,410].includes(source.error.status);
  useEffect(()=>{if(blocked) (onUnavailable ?? close)();},[blocked,onUnavailable,close]);
  const invalid=!!(source.loading || source.error || (plan && (!plan.count || plan.unavailable)) || (date && !end));
  const [prior,setPrior]=useState<string>();
  const copy = useMutation(async ({ startDate, operationId }: { startDate: string | null; operationId: string }) => {
    const generation = useSession.getState().generation;
    try {
      return await api<{ id: string }>('/v1/trips/copy', {
        method: 'POST', body: { operationId, guideId: guide.id, version: guide.version, startDate, remix, timezone },
      });
    } catch (error) {
      if (remix && error instanceof TripMateError && error.status===409) {
        // The first attempt may have committed before this tab lost its response.
        const saved=await api<{id:string}|null>('/v1/trips/copy/status',{method:'POST',generation,
          body:{operationId,guideId:guide.id,version:guide.version,startDate,remix:true,timezone}});
        if(saved){
          if(generation===useSession.getState().generation)setPrior(saved.id);
          return;
        }
      }
      if (error instanceof TripMateError && [400, 404, 409, 422].includes(error.status)) pendingCopies.finish(operationId);
      if (generation === useSession.getState().generation && error instanceof TripMateError && [403,404,410].includes(error.status))
        onUnavailable?.();
      throw error;
    }
  }, scope);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(invalid || prior)return;
    const startDate = date || null;
    const operationId = pendingCopies.begin(guide, date, operationKey, !!remix,timezone);
    const saved = await copy.run({ startDate, operationId });
    if (saved) { pendingCopies.finish(operationId); close();
      const tripOrigin = pathname.startsWith('/guides/') ? 'guide' : pathname.startsWith('/posts/') ? 'post' : undefined;
      navigate(`/trips/${saved.id}/planner`, { state: { tripOrigin } });
    }
  }
  // Keep the reader's date and any pending request, without rendering
  // the source or a submit control until this exact version is authorized.
  if (!guide.title || blocked) return null;
  return <Modal sheet busy={copy.pending} title={t("Tạo chuyến riêng")} close={() => { if (!copy.pending) close(); }}>
    <form className={plan ? "tm-form tm-copy-plan" : "tm-form"} onSubmit={submit}>
      <div className="tm-copy-scroll">
      <strong>{source.data && '@'+source.data.author.handle+' · '}{guide.title} {t("· Bản")} {guide.version}</strong>
      {context && <strong className="tm-linked-place">{context}</strong>}
      {plan ? <small className="tm-muted">{en?'Keep the local times shown. Members, permissions, bookings, private notes and expenses stay behind.':'Giữ giờ trên lịch. Không sao chép thành viên, quyền, đặt chỗ, ghi chú riêng hay chi tiêu.'}</small> : <p>{t("Bạn sẽ có lịch trình riêng, có thể đổi từng điểm dừng mà không ảnh hưởng đến cẩm nang gốc. Ghi chú riêng và chi tiêu của tác giả không được sao chép.")}</p>}
      <label>{t("Ngày bắt đầu")}<span className="tm-date-slot">
        {!date && <span aria-hidden="true"><CalendarDays size={16}/> {t("Chọn ngày")}</span>}
        <input name="startDate" type="date" value={date} onChange={event => setDate(event.target.value)} disabled={copy.pending} />
      </span></label>
      {!date && <small className="tm-muted">{t("Để trống nếu chưa chốt ngày.")}</small>}
      <label>{t('Múi giờ')}
        <select name="timezone" value={timezone??''} disabled={copy.pending}
          onChange={event=>setTimezone(event.target.value || undefined)}>
          <option value="">{guide.timezone?.replaceAll('_',' ') ?? (en?'Use the first stop (UTC+7 if unknown)':'Theo điểm đầu tiên (UTC+7 nếu chưa rõ)')}</option>
          {[...new Set(['UTC','Asia/Ho_Chi_Minh',...Intl.supportedValuesOf('timeZone')])].filter(zone=>zone!==guide.timezone || zone===timezone).map(zone=>
            <option key={zone} value={zone}>{zone.replaceAll('_',' ')}</option>)}
        </select>
      </label>
      {date && days>0 && !end && <p role="alert">{t('Ngày kết thúc không hợp lệ')}</p>}
      <Message error={source.error} loading={source.loading} retry={source.refresh}/>
      <DateClash result={dates} />
      {plan && <GuideSelection plan={plan} choice={choice} set={setChoice} busy={copy.pending}/>}

      {(!retry || (copy.error instanceof TripMateError && copy.error.status < 500)) && <Message error={copy.error} />}
      </div>
      <div className="tm-copy-confirm">
      {!!plan?.unavailable && <small role="alert">{t("Bỏ chọn điểm không còn trong danh mục để tiếp tục.")}</small>}
      {prior ? <p role="status">{t('Chuyến đã tạo theo lựa chọn trước. Thay đổi sau đó chưa được lưu.')} <Link to={'/trips/'+prior+'/planner'} onClick={()=>{if(retry)pendingCopies.finish(retry.operationId);close();}}>{t("Mở lịch trình của tôi")}</Link></p> : <>
      {retry && !copy.pending && <p role={copy.error ? "alert" : "status"}>{t("Chưa nhận được xác nhận. Thử lại với cùng ngày để tránh tạo chuyến trùng.")}</p>}
      <div className="tm-copy-line">
      {plan && <strong role="status">{plan.count ? plan.count+' '+t('điểm')+' · '+days+' '+t('ngày') : t('Chọn ít nhất một điểm')}</strong>}
      <button className="tm-button tm-primary" disabled={invalid || copy.pending}>{copy.pending ? t("Đang tạo…") : retry ? t("Kiểm tra & thử lại") : t("Tạo chuyến riêng")}</button></div>
      </>}
      </div>
    </form>
  </Modal>;
}
