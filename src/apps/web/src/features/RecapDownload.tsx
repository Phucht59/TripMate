import {useEffect,useRef,useState} from 'react';
import type {z} from 'zod';
import type {recapRead} from '@tripmate/api-contract/journey';
import {Message,Modal} from '@/components/tripmate/Controls';
import {api,TripMateError,useMutation} from '@/lib/api';
import {useSession} from '@/lib/session';
import {useTranslate} from '@/lib/language';
import {drawRecap,type PageShape} from './recapImage';

type Info=z.infer<typeof recapRead>;
export function RecapDownload({info,base,refresh}:{info:Info;base:string;refresh:()=>void}){
  const t=useTranslate();
  const [open,toggle]=useState(false);
  const [shape,choose]=useState<PageShape>('portrait');
  const [photo,pick]=useState('');
  const [preview,show]=useState('');
  const [shareText,include]=useState(false);
  const [consent,confirm]=useState(false);
  const source=useRef('');
  const mounted=useRef(false);
  const generation=useSession(state=>state.generation);
  const card=info.draft!;
  const cover=card.photos.find(item=>item.own && item.canRecap && item.version===photo);
  const stats=[card.days && card.days+' '+t('ngày'),card.visits!==undefined && card.visits+' '+t('lần ghé'),
    card.meters!==undefined && '≈ '+card.meters.toLocaleString('vi-VN')+' m '+t('đường thẳng')].filter(Boolean).join('   ·   ');
  const copy={title:shareText && card.title || t('Chuyện chuyến đi'),story:shareText?card.moment:'',stats};
  const clear=()=>{
    if(source.current)URL.revokeObjectURL(source.current);
    source.current='';show('');confirm(false);
  };
  useEffect(()=>{
    mounted.current=true;
    return ()=>{mounted.current=false;if(source.current)URL.revokeObjectURL(source.current)};
  },[]);
  const verify=async()=>{
    const fresh=await api<Info>(base+'/recap',{generation});
    if(!mounted.current || document.hidden || generation!==useSession.getState().generation ||
      fresh.snapshot!==info.snapshot || fresh.version!==info.version || fresh.stale || !fresh.draft ||
      fresh.draft.removed || (photo && (!cover || !fresh.draft.photos.some(item=>item.own && item.canRecap &&
        item.version===photo && item.id===cover.id))))throw new TripMateError(409,'conflict');
  };
  const prepare=useMutation(async(download:boolean)=>{
    try{
      await verify();
      if(download){
        if(!preview || source.current!==preview || !consent)return;
        const link=document.createElement('a');link.download='TripMate-'+shape+'.png';link.href=preview;
        link.click();
        return true;
      }
      const image=cover?await api<Blob>(base+'/album/'+cover.id+'/'+cover.version+'?view=story',{generation,binary:true}):undefined;
      const file=await drawRecap(copy,shape,image);
      await verify();
      clear();
      source.current=URL.createObjectURL(file);show(source.current);
      return true;
    }catch(error){clear();throw error}
  },info);
  return <>
    <button type="button" className="tm-text-button" onClick={()=>toggle(true)}>{t('Tạo hình tổng kết')}</button>
    {open && <Modal title={t('Hình tổng kết riêng')} busy={prepare.pending} close={()=>{clear();toggle(false)}}>
      <div className="tm-stack tm-recap-print">
        <small>{t('Không kèm tên tác giả, ghim, ngày đi hay sổ chi. Ảnh của người khác chỉ dùng trong nhóm.')}</small>
        <fieldset disabled={prepare.pending}>
          <legend>{t('Khung hình')}</legend>
          <div className="tm-segments">
            <button type="button" aria-pressed={shape==='portrait'} onClick={()=>{clear();choose('portrait')}}>{t('Dọc')}</button>
            <button type="button" aria-pressed={shape==='landscape'} onClick={()=>{clear();choose('landscape')}}>{t('Ngang')}</button>
          </div>
          {(card.title||card.moment) && <label className="tm-check-row"><input type="checkbox" checked={shareText}
            onChange={e=>{clear();include(e.target.checked)}}/>{t('Thêm tiêu đề và lời kể đã lưu')}</label>}
          {card.photos.some(item=>item.own && item.canRecap) && <label>{t('Bìa của tôi')}
            <select value={photo} onChange={e=>{clear();pick(e.target.value)}}>
              <option value="">{t('Đồi núi minh họa')}</option>
              {card.photos.map((item,i)=>item.own && item.canRecap && <option key={item.version} value={item.version}>{t('Ảnh')} {i+1}</option>)}
            </select></label>}
        </fieldset>
        <div className="tm-stack"><strong>{copy.title}</strong>{copy.story && <p>{copy.story}</p>}<small>{stats}</small></div>
        {prepare.error?<div role="alert">
          <p>{t('Chưa thể xuất hình. Hãy kiểm tra lại dữ liệu và quyền ảnh.')}</p>
          <button type="button" className="tm-button" onClick={()=>{clear();toggle(false);refresh()}}>{t('Xem lại bản nháp')}</button>
        </div>:preview?<><img alt={t('Bản xem trước hình tổng kết')} src={preview}/>
          <label className="tm-check-row"><input type="checkbox" checked={consent} disabled={prepare.pending}
            onChange={e=>confirm(e.target.checked)}/>{t('Tôi có quyền lưu nội dung này và đã kiểm tra thông tin riêng. Không thể thu hồi bản tải về.')}</label>
          <button type="button" className="tm-button tm-primary" disabled={!consent || prepare.pending}
            onClick={()=>void prepare.run(true)}>{t('Tải hình PNG')}</button>
        </>:<button type="button" className="tm-button tm-primary" disabled={prepare.pending}
          onClick={()=>void prepare.run(false)}>{t('Xem trước hình')}</button>}
        <Message loading={prepare.pending}/>
      </div>
    </Modal>}
  </>;
}
