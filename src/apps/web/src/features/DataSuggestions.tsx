import {lazy,Suspense,useState} from 'react';
import {createPortal} from 'react-dom';
import {Lightbulb} from 'lucide-react';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {Modal} from '@/components/tripmate/Controls';
import {usePageHidden,useDisconnected} from '@/lib/pageVisibility';
import {useTranslate} from '@/lib/language';
import {useSession} from '@/lib/session';

const Panel=lazy(()=>import('./SuggestionPanel'));
export type SuggestionProps={place?:CatalogPlace;query?:string;tripId?:string;day?:string;clock?:Date;
  refreshPlan?:()=>void;onReview?:(kind:'rain'|'late',target:string,minutes?:number)=>void;revision?:number};
export function DataSuggestions(props:SuggestionProps){
  const t=useTranslate();
  const [opened,setOpened]=useState<number>();
  const generation=useSession(s=>s.generation);
  const hidden=usePageHidden(),offline=useDisconnected();
  if(import.meta.env.MODE!=='device-review' || import.meta.env.VITE_TRIPMATE_SUGGESTIONS==='off' || offline || hidden)return null;
  return <>
    <button type="button" className="tm-text-button tm-data-suggest" aria-label={t('Gợi ý theo dữ liệu')} title={t('Gợi ý theo dữ liệu')} onClick={()=>setOpened(generation)}>
      <Lightbulb aria-hidden="true" size={18}/><span className="tm-tool-name">{t('Gợi ý theo dữ liệu')}</span><span className="tm-tool-compact" aria-hidden="true">{t('Gợi ý')}</span>
    </button>
    {opened===generation && createPortal(<Suspense fallback={<Modal title={t("Gợi ý theo dữ liệu")} close={()=>setOpened(undefined)}><p role="status">{t("Đang tải…")}</p></Modal>}><Panel key={generation} {...props} close={()=>setOpened(undefined)}/></Suspense>,document.body)}
  </>;
}
