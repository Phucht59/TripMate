import {useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {prepDate,type PrepBook} from '@tripmate/api-contract/journey';
import {api,TripMateError,useMutation} from '@/lib/api';
import {useLanguage,useTranslate} from '@/lib/language';
import {useSession} from '@/lib/session';
import {Message} from '@/components/tripmate/Controls';
import type {TripResult} from './journey';

const printStyle=`
  @page {size:A4;margin:17mm 16mm 21mm;@bottom-right {content:"TripMate   /   " counter(page) "   ·   " counter(pages);font:9pt Arial;color:#505459}}
  * {box-sizing:border-box}
  body {font:11pt/1.45 Arial,sans-serif;margin:0;color:#232427;overflow-wrap:anywhere}
  header {border-top:3pt solid #c23b1d;padding-top:12pt;break-after:avoid}
  h1 {font-size:21pt;line-height:1.2;letter-spacing:-.4pt;margin:6pt 0}
  h2 {font-size:14pt;margin:18pt 0 5pt;break-after:avoid}
  header strong {color:#b32f18}
  header p,small {color:#525861;font-size:10pt}
  article {display:grid;grid-template-columns:19pt minmax(0,1fr);gap:4pt;break-inside:avoid;page-break-inside:avoid;border-bottom:1px solid #d9dcdf;padding:8pt 0}
  article p {margin:3pt 0;white-space:pre-wrap;font-size:10.5pt}
  article span {width:13pt;height:13pt;line-height:11pt;text-align:center;border:1pt solid #57595b;border-radius:2pt;margin-top:1pt}
  @media screen {body {padding:14px;font-size:10pt}h1{font-size:16pt}h2{font-size:12pt}}
`;
const date=(day:string)=>day.split('-').reverse().join('/');

export function PreparationPrint({plan,book,path}:{plan:TripResult;book:PrepBook;path:string}){
  const t=useTranslate();
  const lang=useLanguage(state=>state.language);
  const generation=useSession(state=>state.generation);
  const frame=useRef<HTMLIFrameElement>(null);
  const [doc,setDoc]=useState<Document>();
  const {trip}=plan;
  const groups={pack:t('Hành lý'),task:t('Việc riêng'),booking:t('Đặt chỗ')};
  const choices={...groups,dates:t('Ngày đi và thời hạn'),code:t('Mã đặt chỗ hoặc vé'),contact:t('Liên hệ'),note:t('Ghi chú riêng')};
  const [fields,select]=useState<string[]>(['pack','task','dates']);
  const has=(key:string)=>fields.includes(key);
  const included=book.items.filter(row=>has(row.kind));
  const print=useMutation(async()=>{
    const [latest,access]=await Promise.all([api<{version:string}>(path,{generation}),api<TripResult>('/v1/trips/'+trip.id,{generation})]);
    if(!latest || latest.version!==book.version || access?.trip.revision!==trip.revision || access.role==='VIEWER')
      throw new TripMateError(409,'conflict');
    if(generation===useSession.getState().generation && frame.current?.contentDocument===doc && !document.hidden)
      frame.current?.contentWindow?.print();
  });
  const denied=print.error instanceof TripMateError && [403,404,409].includes(print.error.status);
  return <>
    <p>{t('Chỉ các mục đã chọn xuất hiện trên bản in. Kiểm tra trước khi lưu hoặc chia sẻ.')}</p>
    <div className="tm-print-choices">
      {Object.entries(choices).map(([key,label])=><label className="tm-check-row" key={key}>
        <input type="checkbox" name={key} disabled={print.pending || (!has('booking')&&(key==='contact'||key==='code'))} checked={has(key)}
          onChange={e=>select(e.target.checked?[...fields,key]:fields.filter(field=>field!==key && (key!=='booking'||(field!=='contact'&&field!=='code'))))}/>
        {label}
      </label>)}
    </div>
    {included.length>0 && !denied ? <>
      <strong>{t('Xem trước')} · {included.length}</strong>
      <iframe className="tm-prep-preview" title={t('Xem trước bản in')} ref={frame} sandbox="allow-same-origin allow-modals"
        srcDoc={'<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><title>TripMate</title></head><body></body></html>'}
        onLoad={e=>setDoc(e.currentTarget.contentDocument??undefined)}/>
      {doc && createPortal(<>
        <style>{printStyle}</style>
        <header><strong>TripMate</strong><h1>{t('Chuẩn bị cho chuyến đi')}</h1>
          {has('dates')&&<p>{trip.startDate?date(trip.startDate):t('Chưa chốt ngày')}{trip.endDate && ' – '+date(trip.endDate)} · {trip.timezone}</p>}
        </header>
        {Object.entries(groups).map(([kind,title])=>{
          const rows=included.filter(row=>row.kind===kind);
          return !!rows.length && <section key={kind}><h2>{title} · {rows.length}</h2>
            {rows.map(row=>{
              const deadline=prepDate(trip.startDate,row.daysBefore);
              return <article key={row.id}><span>{row.done?'x':''}</span><div><strong>{row.title}</strong>
                {has('dates') && deadline && <small> · {t('Hạn')} {date(deadline)}</small>}
                {has('dates') && row.cancellation && <p>{t('Hạn hủy')} · {date(row.cancellation)} · {row.zone}</p>}
                {has('code') && row.code && <p>{t('Mã đặt chỗ hoặc vé')} · {row.code}</p>}
                {has('contact') && row.contact && <p>{t('Liên hệ')} · {row.contact}</p>}
                {has('note') && row.note && <p>{row.note}</p>}
              </div></article>;
            })}
          </section>;
        })}
      </>,doc.body)}
      <small>{t('Chọn Lưu dưới dạng PDF trong hộp thoại in. Tắt đầu và chân trang của trình duyệt để tránh kèm đường dẫn.')}</small>
      <button type="button" className="tm-button tm-primary" disabled={print.pending || !doc} onClick={()=>void print.run(undefined)}>{t('Mở hộp thoại in')}</button>
    </>:!denied && <p>{t('Chọn nhóm có nội dung để xem trước.')}</p>}
    {denied?<p role="alert">{t('Dữ liệu đã thay đổi. Đóng và mở lại để kiểm tra.')}</p>:<Message error={print.error}/>}
  </>;
}
