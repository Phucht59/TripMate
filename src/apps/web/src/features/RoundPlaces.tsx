import {useState} from 'react';
import type {z} from 'zod';
import type {savedItem,guideDetail} from '@tripmate/api-contract/social';
import {Message,More} from '@/components/tripmate/Controls';
import {useCatalog,usePaged,useResource} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import {usePageHidden} from '@/lib/pageVisibility';
import {useSession} from '@/lib/session';

type Saved=z.infer<typeof savedItem>;
type Props={options:string[];add:(title:string)=>void};
type Place={id:string;name:string};

export function RoundPlaces(props:Props){
  const t=useTranslate();
  const hidden=usePageHidden();
  const generation=useSession(s=>s.generation);
  const [expanded,setExpanded]=useState(false);
  return <details className="tm-round-places" onToggle={e=>setExpanded(e.currentTarget.open)}>
    <summary>{t('Lấy địa điểm từ Đã lưu')}</summary>
    {expanded && !hidden && <Picker key={generation} {...props}/>}
  </details>;
}

function Picker({options,add}:Props){
  const t=useTranslate();
  const [kind,setKind]=useState('place');
  const [source,pick]=useState('');
  const saved=usePaged<Saved>('/v1/saved?kind='+kind,'checked');
  const available=saved.items.filter(item=>item.available);
  const row=available.find(item=>item.kind===kind && item.id===source);
  const uri=row?.kind==='post'?'/v1/posts/'+row.id:row?.kind==='guide' && row.guidePreview
    ? '/v1/guides/'+row.id+'?version='+row.guidePreview.version:null;
  const detail=useResource<Pick<z.infer<typeof guideDetail>,'itinerary'>|{placeIds:string[]}>(uri,undefined,false,0,()=>uri!);
  const catalog=useCatalog<Place>(!!row);
  const ids=row?.kind==='place'?[row.id]:!detail.data?[]:'itinerary' in detail.data
    ? detail.data.itinerary.flatMap(day=>day.placeIds):detail.data.placeIds;
  const names=new Set(catalog.data?.items.filter(p=>ids.includes(p.id)).map(p=>p.name));
  return <>
    <small>{t('Nhóm chỉ nhận tên địa điểm bạn thêm vào phiếu. Bài viết, tác giả và danh sách đã lưu vẫn riêng tư.')}</small>
    <label>{t('Nguồn đã lưu')}<select value={kind} onChange={e=>{setKind(e.target.value);pick('')}}>
      <option value="place">{t('Địa điểm')}</option>
      <option value="post">{t('Bài viết')}</option>
      <option value="guide">{t('Cẩm nang')}</option>
    </select></label>
    <Message error={saved.error || saved.more.error} loading={saved.loading} retry={saved.refresh}/>
    {available.length>0 && !detail.error && <label>{t('Nội dung đã lưu')}<select value={row?.id??''} onChange={e=>pick(e.target.value)}>
      <option value="">{t('Chọn một mục')}</option>
      {available.map((item,i)=><option key={item.id} value={item.id}>{item.title || '#'+(i+1)}</option>)}
    </select></label>}
    {!available.length && !saved.loading && !saved.error && <small>{t('Chưa có mục nào có thể dùng trên trang này.')}</small>}
    <More cursor={saved.cursor} pending={saved.more.pending} onMore={()=>void saved.more.run(undefined)}/>
    {detail.error && <button type="button" className="tm-text-button" onClick={()=>{pick('');saved.refresh()}}>{t('Chọn mục khác')}</button>}
    <Message error={detail.error} loading={detail.loading} retry={detail.refresh}/>
    <Message error={catalog.error} loading={catalog.loading} retry={catalog.refresh}/>
    {row && !detail.error && !catalog.error && !detail.loading && !catalog.loading && !names.size &&
      <small role="status">{t('Không tìm thấy địa điểm có trong danh mục.')}</small>}
    {[...names].map(name=><button key={name} className="tm-text-button" type="button"
      disabled={options.includes(name) || options.length>=12 || name.length>100}
      onClick={()=>add(name)}>+ {name}</button>)}
  </>;
}
