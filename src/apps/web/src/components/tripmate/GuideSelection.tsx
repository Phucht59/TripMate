import { useTranslate } from '@/lib/language';
import { copyModes, type previewPlan } from '@/lib/guidePlan';

export type Choices={positions?:number[];people?:string;budget?:string;mode?:keyof typeof copyModes};
export function GuideSelection({plan,choice,set,busy}:{plan:ReturnType<typeof previewPlan>;choice:Choices;set:(value:Choices)=>void;busy:boolean}){
  const t=useTranslate();
  const selected=choice.positions ?? plan.all.map(s=>s.position);
  const toggle=(position:number)=>set({...choice,positions:selected.includes(position)
    ?selected.filter(n=>n!==position):[...selected,position].sort((a,b)=>a-b)});
  return <>
    <details className="tm-copy-options">
      <summary>{t('Người, ngân sách, phương tiện')} · {t('Chỉ mình tôi')}</summary>
      <div>
        <label>{t('Số người')}<input name="people" inputMode="numeric" pattern="[1-9][0-9]?" maxLength={2} placeholder="1–99" disabled={busy}
          value={choice.people??''} onChange={e=>set({...choice,people:e.target.value})}/></label>
        <label>{t('Ngân sách nhóm (₫)')}<input name="budget" inputMode="numeric" pattern="[1-9][0-9]{0,11}" maxLength={12} placeholder="1500000"
          disabled={busy} value={choice.budget??''} onChange={e=>set({...choice,budget:e.target.value})}/></label>
        <label>{t('Phương tiện')}<select name="mode" value={choice.mode??''} disabled={busy}
          onChange={e=>set({...choice,mode:e.target.value as Choices['mode']})}>
          <option value="">{t('Chưa chọn')}</option>
          {Object.entries(copyModes).map(([mode,name])=><option key={mode} value={mode}>{t(name)}</option>)}
        </select></label>
      </div>
      <small>{t('Chỉ lưu dự tính. Chưa mời ai, ghi chi phí hay tính thời gian đi đường.')}</small>
    </details>
    <div className="tm-copy-line"><strong>{t('Điểm muốn giữ')}</strong>
      <button className="tm-text-button" type="button" disabled={busy || !choice.positions} onClick={()=>set({...choice,positions:undefined})}>{t('Cả chuyến')}</button>
    </div>
    {plan.groups.filter(group=>group.stops.length).map(group=><section key={group.day} className="tm-copy-day">
      <div className="tm-copy-line"><strong>{t('Ngày')} {group.day+1}
        {group.label && !['Ngày '+(group.day+1),'Day '+(group.day+1)].includes(group.label.trim()) && ' · '+group.label}
        {group.index && (group.date || group.index!==group.day+1) && <small> → {group.date ? group.date.split('-').reverse().join('/') : t('Ngày')+' '+group.index}</small>}</strong>
        <button type="button" className="tm-text-button" disabled={busy} onClick={()=>set({...choice,positions:group.stops.map(s=>s.position)})}>
          {t('Chỉ ngày này')}</button></div>
      {group.stops.map(({position,index,time,title,placeId,place,outside,clash,unavailable})=><div className="tm-copy-stop" key={position}>
        <label className="tm-check-row"><input type="checkbox" checked={!!index} disabled={busy} onChange={()=>toggle(position)}/>
          <span>{time??t('Chưa có giờ')}</span><b>{unavailable && title===placeId ? t('Điểm không còn trong danh mục') : title}</b>
        </label>
        {unavailable && <small className="tm-copy-warning">{t('Không còn dữ liệu địa điểm. Chưa rõ tình trạng hoạt động.')}</small>}
        {index && !unavailable && <>
          {clash>0 && <small className="tm-copy-warning">{t('Trùng giờ')} · {clash} {t('phút')}</small>}
          {outside && <small className="tm-copy-warning">{t('Ngoài giờ tham quan')} · {place?.hours}</small>}
          {!place?.located && <small>{t('Thiếu tọa độ')}</small>}
          {place && <small>
            {!outside && (place.hours ?? t('Chưa rõ giờ mở cửa'))} {!outside && ' · '}
            {place.admission ?? t('Chưa rõ giá')}
            {(place.hours || place.admission) && <span> · {place.checkedAt
              ? t('Đối chiếu ngày')+' '+place.checkedAt.split('-').reverse().join('/')
              : t('Chưa rõ ngày kiểm tra')}</span>}
            {place.visitorSource && <a href={place.visitorSource} target="_blank" rel="noreferrer"> · {t('Nguồn')}</a>}
          </small>}
        </>}
        {!unavailable && group.stops.length>1 && <button type="button" className="tm-text-button tm-copy-only"
          disabled={busy || selected.length===1 && !!index} aria-label={t('Chỉ điểm này')+' · '+title}
          onClick={()=>set({...choice,positions:[position]})}>{t('Chỉ điểm này')}</button>}
      </div>)}
    </section>)}
    <small className="tm-muted">{t('Tạm tính 60 phút mỗi điểm, chưa tính di chuyển. Giờ và giá có thể thay đổi.')}
      {plan.missing>0 && ' '+t('Điểm thiếu tọa độ chưa thể chỉ đường.')}</small>
  </>;
}
