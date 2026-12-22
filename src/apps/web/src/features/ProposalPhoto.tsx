import { useState } from 'react';
import { MapPin } from 'lucide-react';
import type { z } from 'zod';
import type { proposalPhoto } from '@tripmate/api-contract/journey';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import { useNearTile } from '@/lib/useNearTile';
import { usePageHidden, useDisconnected } from '@/lib/pageVisibility';
import { useTranslate } from '@/lib/language';

export type PhotoOrigin = z.infer<typeof proposalPhoto>;

export function ProposalPhoto({tripId,suggestionId,entry}:{tripId:string;suggestionId:string;entry?:string}) {
  const t=useTranslate();
  const disconnected=useDisconnected();
  const hidden=usePageHidden() || disconnected;
  const {tile,visible}=useNearTile<HTMLSpanElement>(!hidden);
  const [failed,setFailed]=useState('');
  const path='/v1/trips/'+tripId+'/suggestions/'+suggestionId+'/photo'+(entry?'?entry='+entry:'');
  return <span ref={tile} className="tm-proposal-photo">
    {visible && !hidden && failed!==path
      ? <PrivatePhoto key={path} path={path} alt={t('Ảnh gốc của đề xuất')} feedPriority="low"
          onDenied={()=>setFailed(path)} onUnavailable={()=>setFailed(path)}/>
      : <MapPin size={18} aria-hidden="true"/>}
  </span>;
}

export function PhotoOriginPreview({photo}:{photo:PhotoOrigin}) {
  const t=useTranslate();
  const [failed,setFailed]=useState(false);
  if (failed) return null;
  return <span className="tm-proposal-photo">
    <PrivatePhoto path={'/v1/posts/'+photo.postId+'/media/'+photo.mediaId} publicPost
      alt={t('Ảnh gốc của đề xuất')} onDenied={()=>setFailed(true)} onUnavailable={()=>setFailed(true)}/>
  </span>;
}
