import {useEffect,useRef,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import type {z} from 'zod';
import type {recapRead} from '@tripmate/api-contract/journey';
import {useTranslate} from '@/lib/language';
import {useSession} from '@/lib/session';
import {blankPost,useWorkspace} from '@/state/workspace';
import {api,TripMateError,useMutation} from '@/lib/api';
import {Modal} from '@/components/tripmate/Controls';

type Info=z.infer<typeof recapRead>;
type Kind='post'|'list'|'diary';
export function RecapPost({base,info}:{base:string;info:Info}){
  const t=useTranslate();
  const navigate=useNavigate();
  const [shown,open]=useState(false);
  const [kind,setKind]=useState<Kind>('post');
  const places=info.draft!.places;
  const [ids,pick]=useState<string[]>([]);
  const generation=useSession(state=>state.generation);
  const mounted=useRef(false);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[]);
  const draft=useWorkspace(state=>state.composer);
  const restoring=useWorkspace(state=>state.restoringPosts);
  const busy=!!(draft.body || draft.files.length || draft.placeIds.length || draft.tripId || draft.location || draft.albumTripId ||
    draft.groupId || draft.sharedVisit || draft.costDraft || draft.sequence || draft.experience || draft.purpose || draft.operationId);
  const prepare=useMutation(async()=>{
    const live=await api<Info>(base+'/recap',{generation});
    const store=useWorkspace.getState();
    if(document.hidden || !mounted.current || generation!==useSession.getState().generation ||
      !store.actor || store.restoringPosts || store.composer!==draft || busy ||
      live.stale || live.version!==info.version || live.snapshot!==info.snapshot || !live.draft)
      throw new TripMateError(409,'conflict');
    const placeIds=live.draft.places.map(place=>place.id).filter(id=>ids.includes(id));
    if(placeIds.length!==ids.length || placeIds.length>8 || placeIds.length<(kind==='post'?1:2))
      throw new TripMateError(409,'conflict');
    const sequence=kind==='post'?undefined:{kind,stops:placeIds.map(placeId=>({placeId,note:''}))};
    store.update('composer',{...blankPost(),visibility:'private',placeIds,sequence});
    navigate('/community?create=post');
    return true;
  },info);
  if(!places.length)return null;
  return <>
    <button type="button" className="tm-text-button" onClick={()=>open(true)}>{t('Viết bài từ điểm đã chọn')}</button>
    {shown && <Modal title={t('Tạo nháp bài viết')} close={()=>open(false)} busy={prepare.pending}>
      <div className="tm-stack tm-recap-to-post">
        {busy?<p role="status">{t('Bạn có bài đang soạn. Hãy hoàn tất hoặc bỏ nháp đó trước.')}</p>:<>
          <p>{t('Nháp mặc định chỉ mình bạn. Chỉ sao chép tên và liên kết địa điểm theo thứ tự đã lưu. Ảnh, ngày đi, lời kể và tiền ở lại trong tổng kết.')}</p>
          <label>{t('Dạng bài')}<select value={kind} onChange={e=>setKind(e.target.value as Kind)} disabled={prepare.pending}>
            <option value="post">{t('Bài viết')}</option>
            <option value="list">{t('Danh sách địa điểm')}</option>
            <option value="diary">{t('Nhật ký chuyến đi')}</option>
          </select></label>
          <small>{kind==='post'?t('Chọn từ 1 đến 8 điểm'):t('Chọn từ 2 đến 8 điểm')}</small>
          {places.map(place=><label key={place.id} className="tm-check-row">
            <input type="checkbox" checked={ids.includes(place.id)} disabled={prepare.pending || (!ids.includes(place.id) && ids.length>=8)}
              onChange={e=>pick(e.target.checked?[...ids,place.id]:ids.filter(id=>id!==place.id))}/>{place.name}
          </label>)}
          {prepare.error && <p role="alert">{t('Chưa tạo nháp. Tải lại tổng kết để kiểm tra quyền và dữ liệu.')}</p>}
          <button type="button" className="tm-button tm-primary" disabled={restoring || prepare.pending || ids.length<(kind==='post'?1:2)}
            onClick={()=>void prepare.run(undefined)}>{t('Mở trình soạn bài')}</button>
        </>}
      </div>
    </Modal>}
  </>;
}
