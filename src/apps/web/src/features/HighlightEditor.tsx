import {useState} from 'react';
import {ArrowLeft,ArrowRight,Check} from 'lucide-react';
import type {z} from 'zod';
import type {profileMoment} from '@tripmate/api-contract/connection';
import {api,useMutation,usePaged} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import {PrivatePhoto} from '@/components/tripmate/PrivatePhoto';
import {Message,Modal,More} from '@/components/tripmate/Controls';

type Moment=z.infer<typeof profileMoment>;
export function HighlightEditor({path,original='',initial,createStory,close,done}:{
  path:string;original?:string;initial:Moment[];createStory:()=>void;close:()=>void;done:()=>void;
}){
  const t=useTranslate();
  const archive=usePaged<Moment>(path);
  const [title,name]=useState(original);
  const [picked,select]=useState(initial);
  const [cover,setCover]=useState(initial.find(p=>p.highlightCover)?.id??initial[0]?.id);
  const [active,focus]=useState(0);
  const [confirm,ask]=useState(false);
  const index=Math.min(active,picked.length-1);
  const current=picked[index];
  const first=picked.find(item=>item.id===cover)??picked[0];
  const all=Array.from(new Map([...initial,...archive.items].map(row=>[row.id,row])).values());
  const removed=initial.filter(row=>!picked.some(item=>item.id===row.id));
  const save=useMutation(async()=>{
    const items=[...picked.map(row=>({id:row.id,previous:row.highlight})),
      ...removed.map(row=>({id:row.id,previous:row.highlight,remove:true}))];
    return api('/v1/account/highlights',{method:'PUT',body:{title:title.trim(),items,cover:first?.id}});
  });
  function move(step:number){
    const next=[...picked];
    next.splice(index+step,0,...next.splice(index,1));
    select(next);focus(index+step);
  }
  const image=(row:Moment)=><PrivatePhoto path={'/v1/stories/'+row.id+'/photo'} storyPortrait alt="" feedPriority="low"/>;
  return <Modal sheet className="tm-moment-library" title={t(original?'Sửa bộ nổi bật':'Tạo bộ nổi bật')} close={close} busy={save.pending}>
    {!original && !all.length && !archive.cursor ? <>
      <Message loading={archive.loading} error={archive.error} retry={archive.refresh}/>
      {archive.data && !archive.error && !archive.loading && <>
        <p>{t('Tạo tin đầu tiên để chọn ảnh cho bộ nổi bật.')}</p>
        <button type="button" className="tm-button tm-primary" onClick={createStory}>{t('Tạo tin')}</button>
      </>}
    </> : <form className="tm-form tm-highlight-editor" onSubmit={async event=>{
      event.preventDefault();
      if(!picked.length && !confirm){ask(true);return}
      if(await save.run(undefined))done();
    }}>
      <label>{t('Tên bộ tin')}<input required maxLength={32} value={title} onChange={e=>name(e.target.value)} placeholder={t('Ví dụ, Mùa hè ở Huế')}/></label>
      {!!picked.length && <>
        <div className="tm-highlight-order">{picked.map((row,i)=><button key={row.id} type="button" aria-pressed={i===index} onClick={()=>focus(i)} aria-label={t('Vị trí')+' '+(i+1)}>
          {image(row)}<span>{i+1}</span>
        </button>)}</div>
        <div className="tm-pin-controls">
          <button className="tm-text-button" type="button" disabled={current===first} onClick={()=>setCover(current.id)}>{t(current===first?'Ảnh bìa':'Đặt làm bìa')}</button>
          <button className="tm-icon-button" type="button" aria-label={t('Đưa lên')} disabled={!index} onClick={()=>move(-1)}><ArrowLeft size={18}/></button>
          <button className="tm-icon-button" type="button" aria-label={t('Đưa xuống')} disabled={index===picked.length-1} onClick={()=>move(1)}><ArrowRight size={18}/></button>
        </div>
      </>}
      <small>{t('Thành viên TripMate có thể xem tin đã ghim trên hồ sơ cho đến khi bạn gỡ.')}</small>
      <div className="tm-moment-tiles">{all.map(row=>{
        const selected=picked.some(p=>p.id===row.id);
        const taken=!!row.highlight && row.highlight!==original;
        return <button key={row.id} type="button" className="tm-moment-thumb" aria-pressed={selected}
          aria-label={row.caption||t('Xem tin')} disabled={taken || (!selected && !initial.includes(row) && picked.length+removed.length>=48)}
          onClick={()=>{
            ask(false);
            if(!selected)focus(picked.length);
            select(selected?picked.filter(p=>p.id!==row.id):[...picked,row]);
          }}>{image(row)}{selected?<Check size={20}/>:taken?<span>{row.highlight}</span>:null}</button>;
      })}</div>
      <More cursor={archive.cursor} pending={archive.more.pending} onMore={()=>void archive.more.run(undefined)}/>
      <Message loading={archive.loading} error={archive.error??archive.more.error} retry={archive.refresh}/>
      <Message error={save.error}/>
      <button type="submit" className="tm-button tm-primary" disabled={save.pending || !title.trim() || (!picked.length&&!removed.length) || picked.length+removed.length>48}>
        {t(!picked.length&&removed.length?(confirm?'Xác nhận gỡ bộ tin':'Gỡ bộ tin'):original?'Lưu thay đổi':'Ghim lên hồ sơ')}
      </button>
    </form>}
  </Modal>;
}
