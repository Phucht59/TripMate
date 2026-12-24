import {localClockValue} from '@tripmate/api-contract';
import {useRef,useState} from 'react';
import {alternativeIssue} from '@tripmate/api-contract/journey';
import {Modal,Message} from '@/components/tripmate/Controls';
import {operationKey} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import type {Stop,TripMutation} from './journey';

const reasons={
  unavailable:'Ý tưởng đã được dùng hoặc hoạt động không còn trong lịch.',
  past:'Hoạt động đã bắt đầu theo giờ của chuyến đi.',
  locked:'Giữ nguyên vé hoặc hoạt động đã khóa giờ.',
  clock:'Thời điểm này không xác định trong múi giờ chuyến đi.',
  hours:'Không đủ thời gian trước khi đóng cửa hoặc hết ngày.',
  overlap:'Hoạt động thay thế sẽ trùng giờ với một điểm khác.',
};
type Props={requested?:string|null;rows:Stop[];day:Stop[];revision:number;zone:string;busy:boolean;refreshing:boolean;error?:Error;
  close:()=>void;save:(value:TripMutation)=>Promise<boolean>};
export function Alternative({requested,rows,day,revision,zone,busy,refreshing,error,close,save}:Props){
  const t=useTranslate();
  const [base,review]=useState(()=>({rows,day,revision,zone,now:Date.now()}));
  const initial=day.find(row=>row.id===requested && row.time)??day.find(row=>row.alternativeId)??day.find(row=>{
    if(!row.time || row.timeLocked)return false;
    const at=localClockValue(zone,row.date,row.time);
    return !row.date || (typeof at==='number' && at>base.now);
  })??day.find(row=>row.time)??day[0];
  const [source,from]=useState(initial?.id??'');
  const [choice,pick]=useState(initial?.alternativeId??'');
  const [confirm,preview]=useState(false);
  const stop=base.day.find(row=>row.id===source);
  const options=base.rows.filter(row=>!row.date&&!row.dayIndex && !base.rows.some(s=>s.id!==source && s.alternativeId===row.id));
  const idea=options.find(row=>row.id===choice);
  const issue=idea && alternativeIssue(base.rows,source,idea.id,base.zone,base.now);
  const stale=revision!==base.revision;
  const disabled=busy||refreshing||stale;
  const attempt=useRef<{key:string;id:string}|null>(null);
  const apply=async (mode:'link'|'activate'|'unlink')=>{
    if(!stop || disabled || (mode!=='unlink' && (!idea || issue)))return;
    const key=JSON.stringify([base.revision,source,choice,mode]);
    if(attempt.current?.key!==key)attempt.current={key,id:operationKey()};
    if(await save({action:'alternative',mode,stopId:source,ideaId:mode==='unlink'?null:choice,
      operationId:attempt.current.id,baseRevision:base.revision}))close();
  };
  return <Modal title={t('Phương án dự phòng')} busy={busy} close={close} sheet>
    <div className="tm-form tm-alternative">
      <small>{t('Chọn một ý tưởng chưa xếp lịch. Khi bạn xác nhận đổi, lịch và tuyến đường của nhóm sẽ cập nhật.')}</small>
      <label>{t('Hoạt động đang có')}
        <select name="activeStop" disabled={busy||stale} value={source} onChange={event=>{
          const id=event.target.value;from(id);pick(base.day.find(row=>row.id===id)?.alternativeId??'');preview(false);
        }}>
          {!stop && <option value={source}>{t('Chọn lại hoạt động')}</option>}
          {base.day.filter(row=>row.time).map(row=><option key={row.id} value={row.id}>{row.time} · {row.title}</option>)}
        </select>
      </label>
      <label>{t('Ý tưởng thay thế')}
        <select name="alternativeStop" value={choice} disabled={busy||stale} onChange={event=>{pick(event.target.value);preview(false)}}>
          <option value="">{t('Chọn ý tưởng')}</option>
          {options.map(row=><option key={row.id} value={row.id}>{row.title}</option>)}
        </select>
      </label>
      {!options.length && <p>{t('Hãy thêm một ý tưởng chưa xếp ngày giờ cho chuyến đi.')}</p>}
      {stale?<div role="alert">
        <p>{t('Lịch đã thay đổi. Kiểm tra lại hai điểm trước khi lưu.')}</p>
        <button className="tm-button" disabled={busy||refreshing} onClick={()=>{review({rows,day,revision,zone,now:Date.now()});preview(false)}}>
          {t('Xem lại lịch mới')}</button>
      </div>:<>
        {issue && <p role="alert">{t(reasons[issue])}</p>}
        {idea && stop && !issue && <>
          <strong>{stop.time} · {stop.title} → {idea.title}</strong>
          <small>{base.zone} · {idea.visit?idea.visit.minutes+' '+t('phút'):t('Tạm tính 60 phút')}
            {!idea.visit?.windows && ' · '+t('Chưa rõ giờ mở cửa')}</small>
          {stop.alternativeId!==idea.id && <button className="tm-button tm-primary" disabled={disabled} onClick={()=>void apply('link')}>{t('Lưu dự phòng')}</button>}
          {stop.alternativeId===idea.id && (!confirm?
            <button className="tm-button" disabled={disabled} onClick={()=>preview(true)}>{t('Xem trước khi đổi')}</button>:<>
              <p>{t('Điểm cũ sẽ trở về Ý tưởng. Nhóm cần kiểm tra lại chặng đi, việc đã giao và đặt chỗ. Các khoản chi giữ nguyên.')}</p>
              {stop.priority && <strong>{t('Bạn đang thay một điểm ưu tiên.')}</strong>}
              <button className="tm-button tm-primary" disabled={disabled} onClick={()=>void apply('activate')}>{t('Đổi lịch cho nhóm')}</button>
            </>)}
        </>}
        {stop?.alternativeId && <button className="tm-text-button" disabled={disabled} onClick={()=>void apply('unlink')}>{t('Gỡ dự phòng')}</button>}
      </>}
      <Message error={error}/>
    </div>
  </Modal>;
}
