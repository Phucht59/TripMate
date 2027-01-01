import { useTranslate, useLanguage } from '@/lib/language';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { z } from 'zod';
import type { guideDetail } from '@tripmate/api-contract/social';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Avatar } from '@/components/tripmate/Avatar';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import './guide-pages.css';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

type Guide = z.infer<typeof guideDetail>;
type Article = Pick<Guide, 'itinerary'|'title'|'destination'|'travelMonth'|'costRange'|'summary'|'tips'|'cover'> &
  Partial<Pick<Guide, 'publishedAt'|'version'|'author'|'illustration'|'coverAlt'>> & { visibility: string };

function GuideImage({ src, alt="",cover = false }: { src: string; alt?:string; cover?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return <img src={src} alt={alt} loading={cover ? 'eager' : 'lazy'} fetchPriority={cover ? 'high' : 'auto'} onError={() => setBroken(true)} />;
}

function GuideCover({src,title,alt,illustration}:{src:string;title:string;alt?:string;illustration?:boolean}) {
  const en=useLanguage(s=>s.language==="en");
  const container=useRef<HTMLDivElement>(null);
  const [below,setBelow]=useState(true);
  useLayoutEffect(()=>{
    const node=container.current;
    const heading=node?.querySelector('h1');
    const image=node?.querySelector('img');
    if(!heading || !image)return;
    // Measure the same text column in both layouts, including after fonts load.
    const measure=()=>{
      const line=parseFloat(getComputedStyle(heading).lineHeight);
      setBelow(heading.scrollHeight>Math.min(3*line+1,image.clientHeight*.55));
    };
    const observer=new ResizeObserver(measure);
    observer.observe(heading);
    observer.observe(image);
    measure();
    return ()=>observer.disconnect();
  },[src,title]);
  return <div ref={container} className="tm-guide-cover" data-below={below}>
    <GuideImage key={src} src={src} alt={alt} cover />
    {illustration && <span className="tm-guide-credit">{en?'Illustration':'Ảnh minh họa'}</span>}
    <h1>{title}</h1>
  </div>;
}

export function GuideArticle({ guide, catalog, author, children, initialDay, highlight }: {
  guide: Article; catalog: Map<string,CatalogPlace>; author?: string; initialDay?:number; highlight?:string|null; children?: ReactNode;
}) {
  const t = useTranslate();
  const chapters=useRef<HTMLDivElement>(null);
  const stops = guide.itinerary.reduce((n, day) => n + (day.stops ?? day.placeIds).length, 0);
  const [chapter,setChapter]=useState(initialDay ?? 0);
  const cities=guide.itinerary.flatMap(day=>day.placeIds.map(id=>catalog.get(id)?.destination)).filter(Boolean)
    .filter((city,i,all)=>city!==all[i-1]);
  useLayoutEffect(()=>{
    const tabs=chapters.current?.querySelector('.tm-chapters');
    const active=tabs?.querySelector<HTMLElement>('[aria-pressed=true]');
    if(active && tabs)tabs.scrollLeft=active.offsetLeft-tabs.clientWidth/2+active.clientWidth/2;
  },[chapter]);
  const selected=Math.min(chapter,guide.itinerary.length-1);
  function dayHeading(day: Article['itinerary'][number]) {
    if (!/^Ngày [0-9]+$/.test(day.label)) return day.label;
    const label=t('Ngày') + day.label.slice(4);
    if (!author) return label;
    const regions=[...new Set(day.placeIds.map(id=>catalog.get(id)?.destination).filter(Boolean))];
    return regions.length && regions.length<=3 ? regions.join(' → ') : label;
  }
  return <div className={author ? "tm-reading-spread" : "tm-draft-spread"}>
    <div className="tm-guide-lead">
      {author && guide.cover ? <GuideCover src={guide.cover} title={guide.title} alt={guide.coverAlt} illustration={guide.illustration}/> : guide.cover && <GuideImage key={guide.cover} src={guide.cover} cover />}
      <div className="tm-guide-intro">
        <div className="tm-guide-credit">
          {author ? <Link to={`/u/${author}`} title={'@'+author}><Avatar handle={author} name={guide.author?.displayName || author}/>{guide.author?.displayName || '@'+author}</Link> : <span>{t("Bản nháp của bạn")}</span>}
          {author && guide.publishedAt && <time>{new Date(guide.publishedAt).toLocaleDateString(document.documentElement.lang)}</time>}
          {!author && <span>{guide.visibility === 'public' ? t("Công khai") : t("Thành viên TripMate")}</span>}
        </div>
        {(!author || !guide.cover) && <h1>{guide.title}</h1>}
        <p className="tm-route-label">{guide.itinerary.length} {t("ngày", guide.itinerary.length)} · {stops} {t("điểm dừng", stops)} · {author && cities.length>1 && cities.length<=5 ? cities.join(' → ') : guide.destination}</p>
        <GuideFacts travelMonth={guide.travelMonth} costRange={guide.costRange} />
        {guide.summary && <p>{guide.summary}</p>}
        {children}
      </div>
    </div>
    {guide.tips && <section className="tm-guide-tips"><h2>{author ? t('Lời nhắn từ @')+author : t("Lời nhắn của bạn")}</h2><p>{guide.tips}</p></section>}
    <div className="tm-guide-route" ref={chapters}>
      <h2>{t("Lịch trình")}</h2>
      {guide.itinerary.length>1 && <nav className="tm-chapters" aria-label={t('Lịch trình')}>
        {guide.itinerary.map((day,index)=><button type="button" key={index} title={day.label}
          aria-pressed={author ? selected===index : undefined}
          onClick={()=>{
            if(author){setChapter(index);return;}
            const section=chapters.current?.querySelectorAll<HTMLElement>('.tm-guide-day')[index];
            section?.focus({preventScroll:true});
            section?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
          }}>{t('Ngày')} {index+1}</button>)}
      </nav>}
      {guide.itinerary.map((day, index) => author && selected!==index ? null : <section className="tm-guide-day" tabIndex={-1} key={index}>
        <h3>{dayHeading(day)}</h3>
        {day.parallelTimes?.length ? <small className="tm-parallel-times">
          {t('Hoạt động song song')} · {day.parallelTimes.join(' · ')}
        </small> : null}
        <ol className="tm-itinerary">
          {!(day.stops ?? day.placeIds).length && <li>{t("Ngày tự do")}</li>}
          {(day.stops ?? day.placeIds.map(placeId => ({
            title:catalog.get(placeId)?.name ?? t('Xem địa điểm'), placeId, time:null,
          }))).map((stop,i) => {
            const place = stop.placeId ? catalog.get(stop.placeId) : undefined;
            const content = <>
                {place && <GuideImage key={place.photo} src={place.photo} />}
                <span><strong>{stop.title}</strong>
                  {place && <small>{[place.destination,place.country!==place.destination?place.country:undefined,t(place.category)].filter(Boolean).join(' · ')}</small>}
                </span>
            </>;
            return <li className="tm-guide-visit" key={i} data-linked={!!highlight && highlight===stop.placeId}>
              {stop.time && <time>{stop.time}</time>}
              {!stop.placeId ? <span>{stop.title}</span> : author
                ? <Link to={'/places/'+stop.placeId} state={{fromGuide:true}}>{content}<ArrowLeft size={18} aria-hidden="true" /></Link>
                : <span className="tm-preview-place">{content}</span>}
            </li>;
          })}
        </ol>
      </section>)}
    </div>
    {author && guide.version && <small className="tm-muted">{t("Bản")} {guide.version} · {t(guide.visibility==='public'?'Công khai':'Thành viên TripMate')}</small>}
  </div>;
}
