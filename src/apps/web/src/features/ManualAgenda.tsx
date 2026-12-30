import {useState} from 'react';
import {draftIssue, type DraftSlot} from '@tripmate/api-contract/journey';
import {useTranslate} from '@/lib/language';
import {money,parseMinor} from './expenseMoney';
import type {WeekendDraft} from './weekendPlan';

export type Agenda={slots:DraftSlot[];extra:string;earliest:string};
export const agendaDemo=(import.meta.env.MODE==='device-review' || import.meta.env.VITE_TRIPMATE_DISC==='smart') && import.meta.env.VITE_TRIPMATE_AGENDA!=='off';

export function validateAgenda(plan:Agenda,draft:WeekendDraft,zone:string,same:boolean,language:string){
  if(!same)return 'Lịch đã đổi. Quay lại gợi ý để tính lại.';
  const {start,end}=draft.query;
  const issue=draftIssue(plan.slots,start,end,zone);
  if(issue==='days')return 'Xếp hoạt động theo thứ tự ngày trong chuyến.';
  if(issue==='overlap')return 'Kiểm tra thứ tự giờ và các hoạt động trùng nhau.';
  if(issue==='clock')return 'Kiểm tra giờ địa phương và thời lượng trong ngày.';
  if(issue)return 'Điền tên, giờ và thời lượng cho từng hoạt động.';
  if(plan.earliest && plan.slots.some(row=>row.time<plan.earliest))return 'Có hoạt động trước giờ bạn muốn bắt đầu.';
  const extra=parseMinor(plan.extra,0,language);
  if(plan.extra && !extra && plan.extra!=='0')return 'Kiểm tra chi phí bổ sung.';
  if(draft.min+extra>draft.limit)return 'Phần đã tính vượt ngân sách. Sửa dự tính hoặc quay lại gợi ý.';
}

export function ManualAgenda({draft,plan,change,problem,language}:{
  draft:WeekendDraft;plan?:Agenda;change:(v?:Agenda)=>void;problem?:string;language:string
}){
  const t=useTranslate();
  const [discarded,keep]=useState<Agenda>();
  if(!plan && discarded)return <button className="tm-inline-action" type="button" onClick={()=>{change(discarded);keep(undefined)}}>{t('Khôi phục lịch nháp')}</button>;
  if(!plan)return <button className="tm-inline-action" type="button" onClick={()=>change({
    slots:[{time:'',day:1,minutes:60}],extra:'',earliest:''
  })}>{t('Xếp giờ trước khi tạo chuyến')}</button>;
  const {slots,extra}=plan;
  const update=(i:number,patch:Partial<DraftSlot>)=>change({...plan,slots:slots.map((s,j)=>i===j?{...s,...patch}:s)});
  const amount=parseMinor(extra,0,language);
  const cost=(n:number)=>money(n,'VND');
  return <section className="tm-manual-agenda">
    <strong>{t('Lịch nháp cho nhóm')}</strong>
    <small>{t('Kiểm tra các điểm từ danh mục và hoạt động tự nhập. Chưa kiểm tra thời tiết, giờ mở cửa hay đường đi.')}</small>
    <label>{t('Không bắt đầu trước')}<input type="time" value={plan.earliest} onChange={e=>change({...plan,earliest:e.target.value})}/></label>
    {slots.map((slot,i)=><fieldset key={i}>
      <legend>{i+1} · {i?t(slot.placeId?'Từ danh mục':'Tự nhập'):draft.place.name}</legend>
      {i>0 && <label>{t('Tên hoạt động')}<input required maxLength={120} value={slot.title??''} onChange={e=>update(i,{title:e.target.value,placeId:undefined})}/></label>}
      <div>
        <label>{t('Ngày')}<input type="number" min={1} max={draft.days} required disabled={!i} value={slot.day || ''} onChange={e=>update(i,{day:Number(e.target.value)})}/></label>
        <label>{t('Bắt đầu')}<input type="time" required value={slot.time} onChange={e=>update(i,{time:e.target.value})}/></label>
        <label>{t('Phút')}<input type="number" min={1} max={1440} required value={slot.minutes || ''} onChange={e=>update(i,{minutes:Number(e.target.value)})}/></label>
      </div>
      {i>0 && <button className="tm-inline-action" type="button" onClick={()=>change({...plan,slots:slots.filter((_,j)=>i!==j)})}>{t('Bỏ hoạt động')}</button>}
    </fieldset>)}
    {slots.length<12 && <button className="tm-inline-action" type="button" onClick={()=>change({...plan,slots:[...slots,{day:Math.min(draft.days,slots.at(-1)!.day+1),title:'',time:'',minutes:60}]})}>{t('Thêm hoạt động')}</button>}
    <label>{t('Chi phí bổ sung cả nhóm (₫)')}<input inputMode="numeric" maxLength={16} value={extra} onChange={e=>change({...plan,extra:e.target.value})}/></label>
    <small>{t('Tổng tạm tính so với ngân sách')} · {cost(draft.min+amount)}{draft.max!==draft.min && ' – '+cost(draft.max+amount)} / {cost(draft.limit)}</small>
    {draft.min+amount<=draft.limit && draft.max+amount>draft.limit && <small>{t('Có phương án vé vượt ngân sách.')}</small>}
    <small>{t('Khi tạo chuyến, lịch sẽ dùng chung. Giờ mong muốn và dự tính chi phí chỉ dùng để kiểm tra trên máy.')}</small>
    {problem && <p role="alert">{t(problem)}</p>}
    <button type="button" className="tm-inline-action" onClick={()=>{keep(plan);change()}}>{t('Bỏ lịch nháp')}</button>
  </section>;
}
