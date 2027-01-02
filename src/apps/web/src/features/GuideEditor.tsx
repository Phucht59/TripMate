import {usePlaceDirectory} from '@/lib/world';
import {returnFromCreate} from '@/components/tripmate/composeMotion';
import {discoveryEnabled} from './Distribution';
import { assessGuide, guideCover, guideTiming } from '@tripmate/api-contract/social';
import {announceGuideWithdrawal} from '@/lib/guideAccess';
import { useLanguage,useTranslate } from '@/lib/language';
import { GuideArticle } from './GuideArticle';
import { DestinationMatches } from '@/components/tripmate/DestinationMatches';
import { useLayoutEffect, useRef, useState } from 'react';
import { GripVertical, CheckCircle2, ChevronDown, Circle, ArrowLeft, ArrowDown, ArrowUp, Ellipsis, MapPin, Plus, Trash2 } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { ConfirmRemoval, Message, Modal } from '@/components/tripmate/Controls';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { api, TripMateError, useMutation } from '@/lib/api';
import { blankDay, blankGuide, blankStop, guidePayload, suggestions, type DraftStop, type GuideDraft } from '@/lib/guideDraft';
import { useWorkspace } from '@/state/workspace';

type Day = GuideDraft['days'][number];

function DayEditor({ day, number, destination, places, change, remove }: {
  day: Day; number: number; destination: string; places: CatalogPlace[];
  change: (stops: DraftStop[], parallelTimes?:string[]) => void; remove?: () => void;
}) {
  const t = useTranslate();
  const [active, setActive] = useState(day.stops.at(-1)?.key);
  const [pasteError, setPasteError] = useState('');
  const stops = day.stops;
  const timing=guideTiming(stops,day.parallelTimes);
  function byTime(){
    const timed=stops.filter(s=>s.time).sort((a,b)=>a.time.localeCompare(b.time));
    let index=0;
    change(stops.map(s=>s.time?timed[index++]:s));
  }
  const [over,mark]=useState<number>();
  const moving=useRef<{pointer:number;key:string}|undefined>(undefined);
  const en=useLanguage(s=>s.language==='en');
  function targetAt(x:number,y:number,root:HTMLElement){
    const row=document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-guide-stop]');
    return row && root.closest('.tm-guide-stops')===row.closest('.tm-guide-stops')?Number(row.dataset.guideStop):undefined;
  }
  function move(from: number, to: number) {
    const next = [...stops];
    next.splice(to, 0, ...next.splice(from, 1));
    change(next);
  }
  return <section className="tm-guide-stops" aria-label={t('Ngày')+' ' + number}>
    <div className="tm-section-line">
      <h2>{day.label||t("Ngày")+' '+number}</h2>
      {remove && <button type="button" className="tm-text-button" onClick={remove}>{t("Bỏ ngày")}</button>}
    </div>
    {stops.map((stop, i) => {
      const patch = (fields: Partial<DraftStop>) => change(stops.map(s => s.key === stop.key ? { ...s, ...fields } : s));
      const choices = !stop.placeId && active === stop.key ? suggestions(places, destination, stop.title) : [];
      const linked = places.find(place => place.id === stop.placeId);
      return <div className="tm-guide-row" key={stop.key} data-guide-stop={i} data-over={over===i || undefined}>
        {stops.length>1 && <button type="button" className="tm-stop-move" aria-label={(en?'Reorder stop ':'Đổi thứ tự điểm ')+(i+1)}
          title={en?'Drag or use the arrow keys':'Kéo hoặc dùng phím mũi tên'}
          onPointerDown={e=>{
            if(e.button!==0 || !e.isPrimary)return;
            e.currentTarget.setPointerCapture(e.pointerId);
            moving.current={pointer:e.pointerId,key:stop.key};
          }}
          onPointerMove={e=>{if(moving.current?.pointer===e.pointerId)mark(targetAt(e.clientX,e.clientY,e.currentTarget))}}
          onLostPointerCapture={()=>{moving.current=undefined;mark(undefined)}}
          onPointerUp={e=>{
            if(moving.current?.pointer!==e.pointerId)return;
            const from=stops.findIndex(s=>s.key===moving.current?.key);
            const to=targetAt(e.clientX,e.clientY,e.currentTarget);
            moving.current=undefined;mark(undefined);
            if(to!==undefined && from>=0 && from!==to)move(from,to);
          }}
          onKeyDown={e=>{
            if(e.key!=='ArrowDown' && e.key!=='ArrowUp')return;
            e.preventDefault();
            const to=i+(e.key==='ArrowDown'?1:-1);
            if(to>=0 && to<stops.length)move(i,to);
          }}><GripVertical size={18} aria-hidden/></button>}
        <div className="tm-guide-stop-title">
          {linked ? <img src={linked.photo} alt="" /> : <span aria-hidden="true">{i + 1}</span>}
          <input id={stop.key} type="text" aria-label={t('Điểm dừng')+' ' + (i + 1)} placeholder={t("Địa điểm hoặc hoạt động")} value={stop.title}
            required maxLength={120} onFocus={() => setActive(stop.key)}
            onPaste={event => {
              setPasteError('');
              const text = event.clipboardData.getData('text/plain');
              if (!/[\r\n]/.test(text)) return;
              event.preventDefault();
              const input = event.currentTarget;
              const value = input.value.slice(0, input.selectionStart ?? 0) + text + input.value.slice(input.selectionEnd ?? input.value.length);
              const lines = value.split(/[\r\n]+/).map(line=>line.trim()).filter(Boolean);
              if (!lines.length) return;
              if (lines.length + stops.length - 1 > 12) return setPasteError('Mỗi ngày tối đa 12 điểm. Hãy chia bớt sang ngày khác.');
              if (lines.some(line=>line.length>120)) return setPasteError('Mỗi điểm dừng tối đa 120 ký tự.');
              const rows = lines.map((title, index) => ({ ...(index ? blankStop() : stop), title, placeId:null }));
              change([...stops.slice(0,i), ...rows, ...stops.slice(i+1)]);
            }}
            onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}
            onChange={e => {setPasteError(''); setActive(stop.key); patch({ title:e.target.value, placeId:null });}} />
          <ActionMenu label={t('Tùy chọn điểm')+' ' + (i + 1)} trigger={<Ellipsis size={19}/>}>
            {stop.time && <button type="button" onClick={() => patch({time:''})}>{t("Bỏ giờ")}</button>}
            {i > 0 && <button type="button" onClick={() => move(i, i-1)}><ArrowUp size={16}/>{t("Đưa lên")}</button>}
            {i < stops.length-1 && <button type="button" onClick={() => move(i, i+1)}><ArrowDown size={16}/>{t("Đưa xuống")}</button>}
            <button type="button" disabled={stops.length===1 && !stop.title && !stop.time} onClick={() => {
              const next = stops.length === 1 ? [blankStop()] : stops.filter(s => s.key !== stop.key);
              setActive(next.at(-1)?.key);
              change(next);
            }}><Trash2 size={16}/>{t("Xóa điểm")}</button>
          </ActionMenu>
        </div>
        <div className="tm-guide-stop-time">
          <label>{stop.time ? t("Giờ ghé") : t("Thêm giờ")}<input aria-label={t('Giờ ghé điểm')+' ' + (i + 1)} type="time" value={stop.time} onChange={e=>patch({time:e.target.value})}/></label>

        </div>
        {active===stop.key && !stop.placeId && !choices.length && <DestinationMatches query={stop.title} worldPick={place=>patch({title:place.name,placeId:place.id})} pick={title=>patch({title,placeId:null})}/>}
        {choices.length>0 && <div className="tm-stop-matches" role="group" aria-label={t("Gợi ý địa điểm")}>
          {choices.map(place=><button type="button" key={place.id} onClick={() => patch({title:place.name,placeId:place.id})}>
            <img src={place.photo} alt="" /><span>{place.name}<small>{place.destination}</small></span><MapPin size={16}/>
          </button>)}
        </div>}
      </div>;
    })}
    {timing.reversed ? <div className="tm-guide-time-review">
      <small role="status">{en?'Times go backwards. Start another day for an overnight stop.':'Giờ ghé bị lùi. Nếu đi qua đêm, hãy thêm ngày mới.'}</small>
      <button type="button" className="tm-inline-action" onClick={byTime}>{t('Xếp lại theo giờ')}</button>
    </div> : timing.duplicates.map(time=><div key={time} className="tm-guide-time-review">
      <small>{stops.filter(s=>s.time===time).map(s=>s.title).join(' · ')}</small>
      <label className="tm-check-row">
        <input type="checkbox" checked={day.parallelTimes?.includes(time)??false}
          onChange={e=>change(stops,e.target.checked?[...day.parallelTimes??[],time]:day.parallelTimes?.filter(t=>t!==time))}/>
        {t('Hoạt động song song')} · {time}
      </label>
    </div>)}
    {pasteError && <small role="alert">{t(pasteError)}</small>}
    {stops.length < 12 ? <button className="tm-inline-action" type="button" onClick={()=>{
      const stop=blankStop();
      change([...stops,stop]);
      setActive(stop.key);
      requestAnimationFrame(()=>document.getElementById(stop.key)?.focus());
    }}><Plus size={17}/>{t("Thêm điểm dừng")}</button> : <small>{t("Đã đủ 12 điểm trong ngày.")}</small>}
  </section>;
}

export function GuideEditorPage() {
  const t = useTranslate();
  const navigate = useNavigate();
  const {state}=useLocation();
  const source=state?.writerFrom;
  const fromProfile=source==='profile';
  const fromCommunity=source==='community';
  const back=window.history.state?.idx>0 && (state?.quickCreate===true || fromProfile || fromCommunity);
  const backName=t(fromProfile?'Hồ sơ':fromCommunity?'Về Cộng đồng':'Quay lại');
  const en=useLanguage(s=>s.language==='en');
  const stored = useWorkspace(state => state.guideDraft);
  const setGuide = useWorkspace(state => state.setGuide);
  const uncertain = useWorkspace(state => state.guideUncertain);
  const saved = useWorkspace(state => state.guideSaved);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [initial] = useState(blankGuide);
  const [confirm, setConfirm] = useState<string>();
  const draft = stored ?? initial;
  const places = usePlaceDirectory(draft.days.flatMap(day=>day.stops.map(stop=>stop.placeId)));
  const [preview, setPreview] = useState(false);
  const catalog = new Map(places.data?.items.map(place => [place.id, place]));
  const {days} = draft;
  const invalidDay=days.findIndex(day=>!guideTiming(day.stops,day.parallelTimes).valid);
  const payload = guidePayload(draft);
  const {criteria, distinct} = assessGuide(payload,catalog);
  const needsCatalog = payload.itinerary.some(day=>day.placeIds.some(id=>!catalog.has(id)));
  const eligible = invalidDay<0 && !needsCatalog && criteria.every(item=>item.met);
  const patch = (fields: Partial<GuideDraft>) => !uncertain && setGuide({ ...draft, ...fields });
  const checking=uncertain && invalidDay>=0;
  const save = useMutation(async () => {
    if(checking){
      const receipt=await api<{id:string}|null>('/v1/guides/status',{method:'POST',body:payload});
      // Keep the operation ID when unlocking. A concurrent old request
      // cannot create a second guide if it commits after this check.
      if(receipt===null && useWorkspace.getState().guideDraft===draft)setGuide(draft);
      return receipt;
    }
    // Record the exact intent before any network work, including an interrupted reload.
    setGuide(draft, true);
    try {
      return await api<{id:string}>('/v1/guides', {method:'POST', body:payload});
    } catch (error) {
      if (error instanceof TripMateError && [400,403,404,409,413,422].includes(error.status)
        && useWorkspace.getState().guideDraft === draft) setGuide(draft);
      throw error;
    }
  }, draft);
  const retry = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!uncertain || save.pending) return;
    retry.current?.focus({preventScroll:true});
    retry.current?.scrollIntoView({block:'center',behavior:'instant'});
  }, [uncertain, save.pending]);
  const tooLarge = new TextEncoder().encode(JSON.stringify(payload)).length > 24 * 1024;
  const incomplete = days.findIndex(day => day.stops.some(s=>!s.title.trim()));
  // Enter in a text field is not consent to publish. Only an activation
  // of the publish or retry control may start the write.
  async function publish(event: React.MouseEvent<HTMLButtonElement>) {
    if (save.pending || (!checking && (incomplete >= 0 || invalidDay>=0 || tooLarge || !event.currentTarget.form?.reportValidity()))) return;
    const result=await save.run(undefined);
    if (result && useWorkspace.getState().guideDraft === draft) {
      if(draft.guideId)announceGuideWithdrawal();
      setGuide(null);
      if (mounted.current) navigate('/guides/'+result.id,{replace:true,state:back && fromProfile?{fromProfile:true}:back && fromCommunity?{guideOrigin:'community'}:null});
    }
  }
  return <section className="tm-screen">
    <header className="tm-page-header tm-writing-header">
      {back ? <button type="button" className="tm-icon-button" aria-label={backName}
        onClick={()=>state?.quickCreate?returnFromCreate(()=>navigate(-1)):navigate(-1)}><ArrowLeft size={20}/></button> : <Link to="/community" aria-label={t("Về Cộng đồng")}><ArrowLeft size={20}/></Link>}<h1>{t("Viết cẩm nang")}</h1>
      {stored && <button className="tm-text-button" type="button" disabled={save.pending} onClick={()=>setConfirm('draft')}>{t("Xóa nháp")}</button>}
    </header>
    <div className="tm-guide-desk">
    <form className="tm-screen-body tm-form tm-explore tm-write-guide" onSubmit={event=>event.preventDefault()}>
      {draft.guideId && <p>{en?'Editing version':'Đang sửa phiên bản'} {draft.expectedVersion} · <Link to={'/guides/'+draft.guideId} state={{guideOrigin:'editor'}}>
        {en?'View published guide':'Xem bản đã đăng'}</Link></p>}
      <small className="tm-muted">{!stored || saved ? t("Nháp được giữ trong tab này tối đa 24 giờ.") : t("Không thể lưu nháp trong tab. Tải lại sẽ mất nội dung.")}</small>
      {uncertain && <div className="tm-form" role="status">
        {checking ? <>
          <p>{en?'Check the last publication before changing the times.':'Kiểm tra lần đăng trước để sửa giờ mà không đăng trùng.'}</p>
          <button ref={retry} type="button" className="tm-button tm-primary" disabled={save.pending} onClick={publish}>
            {save.pending?t('Đang tải…'):en?'Check previous publication':'Kiểm tra lần đăng trước'}
          </button>
          <Message error={save.error}/>
        </> : save.pending ? t("Đang xuất bản…") : <>
          <p>{t("Chưa xác nhận được kết quả. Thử lại với nội dung cũ để tránh đăng trùng.")}</p>
          <button ref={retry} type="button" onClick={publish} className="tm-button tm-primary">{t("Thử xuất bản lại")}</button>
        </>}
      </div>}
      <fieldset disabled={save.pending || uncertain} className="tm-form">
        <label className="tm-writing-title">{t("Tên cẩm nang")}<input name="title" placeholder={t("Một ngày ở Hội An")} maxLength={120} required value={draft.title} onChange={e=>patch({title:e.target.value})}/></label>
        <label>{t("Điểm đến")}<input name="destination" placeholder={t("Thành phố hoặc vùng")} maxLength={100} required value={draft.destination} onChange={e=>patch({destination:e.target.value})}/></label>
        <DestinationMatches query={draft.destination} pick={destination=>patch({destination})}/>
        {places.error && <p role="status">{t("Chưa tải được gợi ý. Bạn vẫn có thể nhập địa chỉ.")} <button type="button" className="tm-text-button" onClick={places.refresh}>{t("Thử lại")}</button></p>}
        {days.map((day,index)=><DayEditor key={day.key} day={day} number={index+1} destination={draft.destination} places={places.data?.items ?? []}
          change={(stops,parallelTimes)=>patch({days:days.map(d=>d.key===day.key?{...day,stops,parallelTimes}:d)})}
          remove={days.length>1?()=>setConfirm(day.key):undefined} />)}
        {days.length<14 && <button type="button" className="tm-inline-action" onClick={() => patch({days:[...days, blankDay()]})}><Plus size={18}/>{t("Thêm ngày")}</button>}
        <details className="tm-guide-more">
          <summary>{t('Thêm giới thiệu, kinh nghiệm và tháng trải nghiệm')}<ChevronDown aria-hidden="true" size={18}/></summary>
          <div className="tm-form tm-guide-voice">
            <label>{t("Tháng trải nghiệm (tùy chọn)")}<input type="month" name="travelMonth" min="1000-01" max="9999-12" value={draft.travelMonth} onChange={e=>patch({travelMonth:e.target.value})}/></label>
            <label>{t("Giới thiệu")}<textarea name="summary" placeholder={t("Hành trình này hợp với ai? Đi thong thả hay khám phá cả ngày?")} maxLength={1200} rows={2} value={draft.summary} onChange={e=>patch({summary:e.target.value})}/></label>
            <label>{t("Kinh nghiệm muốn chia sẻ")}<textarea name="tips" placeholder={t("Vì sao bạn chọn những điểm này? Nên ghé lúc nào?")} maxLength={1200} rows={2} value={draft.tips} onChange={e=>patch({tips:e.target.value})}/></label>
          </div>
        </details>
        <label>{t("Ai có thể xem")}<select name="visibility" value={draft.visibility} onChange={e=>patch({visibility:e.target.value})}><option value="members">{t("Thành viên TripMate")}</option><option value="public">{t("Công khai")}</option></select></label>
        {discoveryEnabled && draft.visibility==='public' && <label className="tm-check-row">
          <input name="distribute" type="checkbox" checked={draft.distribute!==false}
            onChange={e=>patch({distribute:e.target.checked})}/>
          <span>{t('Cho phép đề xuất cẩm nang trong Khám phá')}</span>
        </label>}
        <small className="tm-muted">{draft.visibility === 'members'
          ? t("Mọi thành viên TripMate đều có thể xem cẩm nang này.")
          : t("Ai cũng có thể xem khi tính năng duyệt công khai được bật.")}</small>
        <section className="tm-guide-checklist" aria-label={t("Điều kiện vào Khám phá")}>
          <details>
          <summary>
            <strong role="status">{eligible ? (en?'Meets all content criteria':'Đủ tiêu chí nội dung') : t("Điều kiện vào Khám phá")}</strong>
            <span> · {needsCatalog?'…':criteria.filter(item=>item.met).length}/{criteria.length}</span>
          </summary>
          <ul>{criteria.map((item,index)=>{
            const Icon=item.met ? CheckCircle2 : Circle;
            return <li key={item.name} data-met={item.met}>
              <Icon size={17} aria-label={t(item.met ? "Đã đạt" : "Còn thiếu")}/>
              <span>{t(item.name)}</span>
              {index===2 && <span>{needsCatalog ? '…' : Math.min(distinct,3)+'/3'}</span>}
            </li>;
          })}</ul>
          </details>
          {eligible && draft.visibility==='public' && draft.distribute!==false &&
            <small>{en?'Anyone can open the link. Search inclusion depends on review and indexing.':'Ai cũng mở được liên kết. Khám phá còn xét chất lượng và cần thời gian đồng bộ.'}</small>}
          {eligible && (draft.visibility!=='public' || draft.distribute===false) &&
            <small>{en?'Content meets the criteria. Recommendations are off for this audience or setting.':
              'Nội dung đã đủ tiêu chí. Phạm vi xem hoặc tùy chọn hiện tại chưa cho phép đề xuất.'}</small>}
          {needsCatalog ? <small>{t("Chưa kiểm tra được tất cả các điểm đã gắn.")}</small> :
            !eligible && invalidDay<0 && <small>{t("Bạn vẫn có thể xuất bản khi điền đủ các ô bắt buộc. Người xem do bạn chọn ở trên.")}</small>}
        </section>
        {stored && incomplete>=0 && <small>{t("Điền điểm dừng còn trống ở ngày")} {incomplete+1} {t("trước khi xuất bản.")}</small>}
        {tooLarge && <p role="alert">{t("Cẩm nang quá dài. Hãy rút gọn nội dung hoặc chia thành hai phần.")}</p>}
        {!uncertain && <Message error={save.error} />}
        <button type="button" className="tm-text-button" disabled={incomplete>=0 || !draft.title.trim() || !draft.destination.trim()} onClick={()=>setPreview(true)}>{t("Xem trước")}</button>
        {invalidDay>=0 && <button type="button" className="tm-inline-action" onClick={e=>{
          const target=e.currentTarget.form?.querySelectorAll('.tm-guide-stops')[invalidDay]?.querySelector<HTMLElement>('.tm-guide-time-review :is(button,input)');
          target?.focus();
          target?.scrollIntoView({block:'center'});
        }}>{en?'Review times on day ':'Kiểm tra giờ ngày '}{invalidDay+1}</button>}
        {!uncertain && <button type="button" onClick={publish} className="tm-button tm-primary" disabled={invalidDay>=0 || tooLarge || save.pending || incomplete>=0 || !draft.title.trim() || !draft.destination.trim()}>{save.pending?t("Đang xuất bản…"):t("Xuất bản cẩm nang")}</button>}
      </fieldset>
    </form>
    <aside className="tm-guide-side" aria-label={en?'Reader preview':'Bản người đọc sẽ thấy'}>
      <small>{t('Xem trước')} · {t(draft.visibility==='public'?'Công khai':'Thành viên TripMate')}</small>
      {incomplete<0 && !!draft.title.trim() && !!draft.destination.trim()?
        <div className="tm-guide-story">
          <GuideArticle catalog={catalog} guide={{...payload,cover:guideCover(payload.itinerary.flatMap(day=>day.placeIds),catalog)}}/>
        </div>:<>
          <h2>{draft.title || draft.destination || t('Lịch trình')}</h2>
          {days.map((day,i)=><section key={day.key}>
            <h3>{day.label || t('Ngày')+' '+(i+1)}</h3>
            {day.stops.map((stop,j)=><p key={stop.key}><b>{stop.time || (j+1)}</b> {stop.title || t('Điểm dừng')}</p>)}
          </section>)}
        </>}
    </aside>
    </div>
    {preview && <Modal title={t("Xem trước")} wide close={()=>setPreview(false)}
      footer={<button type="button" className="tm-text-button" onClick={()=>setPreview(false)}>{t("Tiếp tục viết")}</button>}>
      <div className="tm-guide-story">
        <GuideArticle catalog={catalog} guide={{...payload, cover: guideCover(payload.itinerary.flatMap(day=>day.placeIds),catalog)}} />
      </div>
    </Modal>}
    {confirm && <ConfirmRemoval title={confirm==='draft'?t("Xóa bản nháp?"):'Bỏ ngày '+(days.findIndex(day=>day.key===confirm)+1)+'?'} label={confirm==='draft'?t("Xóa nháp"):t("Bỏ ngày")} pending={false}
      cancel={()=>setConfirm(undefined)} confirm={()=>{
        if(confirm==='draft') {setGuide(null);navigate('/community',{replace:true});}
        else patch({days:days.filter(day=>day.key!==confirm)});
        setConfirm(undefined);
      }}>{confirm==='draft'?(uncertain?t("Xóa nháp không gỡ cẩm nang nếu đã xuất bản."):t("Các nội dung chưa xuất bản sẽ bị xóa.")):t("Các điểm dừng trong ngày này sẽ bị xóa.")}</ConfirmRemoval>}
  </section>;
}
