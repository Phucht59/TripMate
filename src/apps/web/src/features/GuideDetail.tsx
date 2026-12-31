import { DistributionStatus } from './Distribution';
import './place-reader.css';
import './travel-search.css';
import { announceGuideWithdrawal,useGuideRecheck } from '@/lib/guideAccess';
import { useDisconnected,usePageVisibility } from '@/lib/pageVisibility';
import { ShareDiscovery } from './ShareDiscovery';
import {reviseGuide} from '@/lib/guideDraft';
import { useLanguage,useTranslate } from '@/lib/language';
import { pendingCopies } from '@/lib/copyIntent';
import { GuideCopyDialog } from '@/components/tripmate/GuideCopyDialog';
import { useCallback,useLayoutEffect,useRef,useState } from 'react';
import { ArrowRight,ArrowLeft,CheckCircle2,Circle } from 'lucide-react';
import { Link,useLocation,useNavigate,useParams,useSearchParams } from 'react-router-dom';
import type { z } from 'zod';
import { type guideDetail } from '@tripmate/api-contract/social';
import { ConfirmRemoval,Message } from '@/components/tripmate/Controls';
import { GuideArticle } from './GuideArticle';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { TripMateError,api,endpoint,useMutation,useResource } from '@/lib/api';
import { usePlaceDirectory } from '@/lib/world';
import { useSession } from '@/lib/session';
import { useEntryAccount } from '@/lib/openingProfile';
import { useWorkspace } from '@/state/workspace';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

type Guide = z.infer<typeof guideDetail>;
function PreviousCopy({ intent, removed }: {
  intent: NonNullable<ReturnType<typeof pendingCopies.previous>>;
  removed: boolean;
}) {
  const t = useTranslate();
  const {operationId,guideId,version,startDate,remix,timezone} = intent;
  const check = useCallback((path: string, signal: AbortSignal) =>
    api<{id:string} | null>(path, {method:'POST', signal, body:{operationId,guideId,version,startDate:startDate || null,remix,timezone}}),
  [operationId,guideId,version,startDate,remix,timezone]);
  const result = useResource('/v1/trips/copy/status', check);
  if (result.loading) return <p className="tm-muted" role="status">{t("Đang kiểm tra chuyến đi đã tạo…")}</p>;
  if (result.error) return <Message error={result.error} retry={result.refresh} />;
  return <div className="tm-copy-result">
    <strong>{result.data ? t("Chuyến đi của bạn đã được tạo") : t("Chưa tìm thấy chuyến đi đã tạo")}</strong>
    <small className="tm-muted">{t("Cẩm nang")} {t("· Bản")} {version}{startDate && ' · '+startDate.split('-').reverse().join('/')}</small>
    {result.data
      ? <Link className="tm-inline-action" to={`/trips/${result.data.id}/planner`}
          onClick={()=>pendingCopies.finish(operationId)}>{t("Mở lịch trình của tôi")} <ArrowRight size={17}/></Link>
      : <div className="tm-actions">
          <button className="tm-text-button" type="button" onClick={result.refresh}>{t("Kiểm tra lại")}</button>
          {!removed && <Link className="tm-inline-action" to={`/guides/${guideId}?version=${version}`}>{t("Xem lại bản đã chọn")}</Link>}
        </div>}
  </div>;
}

function GuideQuality({guide,catalog,latest}:{guide:Guide;catalog:Map<string,CatalogPlace>;latest:boolean}){
  const t=useTranslate();
  const en=useLanguage(s=>s.language==='en');
  const navigate=useNavigate();
  const stored=useWorkspace(s=>s.guideDraft);
  const eligible=guide.criteria.every(rule=>rule.met);
  const editable=latest && !guide.costRange && guide.itinerary.length<=14 &&
    guide.itinerary.every(day=>(day.stops??day.placeIds).length<=12 && (day.stops || day.placeIds.every(id=>catalog.has(id))));
  const repair=()=>{
    if(useWorkspace.getState().guideDraft)return;
    const draft=reviseGuide(guide,catalog);
    if(!draft)return;
    useWorkspace.getState().setGuide(draft);
    navigate('/guides/new');
  };
  return <section className="tm-guide-checklist tm-published-checklist" aria-label={t('Điều kiện vào Khám phá')}>
    <strong className="tm-guide-published">{t('Đã xuất bản')} · {eligible
      ?(en?'Meets all content criteria':'Đủ tiêu chí nội dung'):t('Chưa đủ điều kiện vào Khám phá')}</strong>
    <ul>{guide.criteria.map(rule=>{
      const Icon=rule.met?CheckCircle2:Circle;
      return <li key={rule.name} data-met={rule.met}><Icon size={17} aria-label={t(rule.met?'Đã đạt':'Còn thiếu')}/>
        <span>{t(rule.name)}</span></li>;
    })}</ul>
    <small>{guide.visibility!=='public'?(en?'Members can read it. It stays out of public recommendations.':'Thành viên xem được. Cẩm nang không vào đề xuất công khai.'):
      guide.distribute===false?(en?'Public link. Recommendations are off.':'Liên kết công khai. Đã tắt đề xuất.'):
      (en?'Anyone can open the link. Search inclusion depends on review and indexing.':'Ai cũng mở được liên kết. Khám phá còn xét chất lượng và cần thời gian đồng bộ.')}</small>
    {!latest?<Link to={'/guides/'+guide.id} className="tm-inline-action">{en?'Open current edition':'Xem bản mới nhất'}</Link>:
      stored?<Link to="/guides/new" className="tm-inline-action">{en?'Resume existing draft':'Tiếp tục bản nháp đang có'}</Link>:
      editable && <button className="tm-inline-action" type="button" onClick={repair}>{en?'Edit guide':'Chỉnh sửa cẩm nang'}</button>}
  </section>;
}

export function GuidePage() {
  const { guideId } = useParams();
  const generation = useSession(state => state.generation);
  const { key } = useLocation();
  return guideId ? <GuideVisit key={generation + ':' + key + ':' + guideId} guideId={guideId} /> : null;
}

function GuideVisit({ guideId }: { guideId: string }) {
  const t = useTranslate();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { state } = useLocation();
  const savedKey = useWorkspace(store => store.savedView.key);
  const fromSaved = !!savedKey && state?.savedKey === savedKey;
  const placeKey = useWorkspace(store => store.placeView.key);
  const viaPlace = !!placeKey && state?.placeKey === placeKey;
  // Only a link with a known in-app origin and a real preceding router
  // entry may pop history. A shared URL must still work in a brand-new tab.
  const backLabel = state?.guideOrigin === 'community' ? t('Cộng đồng')
    : state?.guideOrigin === 'planner' ? t('Lịch trình')
    : state?.guideOrigin === 'editor' ? t('Viết cẩm nang')
    : state?.fromExplore ? t('Khám phá')
    : state?.fromPost ? t('Quay lại bài viết')
    : state?.fromProfile ? t('Hồ sơ')
    : state?.fromChat ? t('Tin nhắn')
    : state?.fromNotices ? t('Thông báo')
    : viaPlace ? t('Địa điểm', 1)
    : fromSaved ? t('Đã lưu')
    : state?.fromToday ? t('Hôm nay') : null;
  const fromToday = state?.fromToday === true;
  const fromPlace = typeof state?.fromPlace === 'string' ? state.fromPlace : '';
  const [copyVersion, setCopyVersion] = useState<number>();
  const [visit, setVisit] = useState(() => ({
    hidden: globalThis.document?.hidden ?? false, version: params.get('version') ?? undefined,
  }));
  const restore = useRef(0);
  usePageVisibility(hidden => {
    if (hidden && !restore.current) restore.current = window.scrollY;
    // Do not silently switch the selected itinerary if a new edition is
    // published while the date picker is open on an unversioned link.
    setVisit({ hidden, version: copyVersion?.toString() ?? visit.version });
  });
  const disconnected=useDisconnected(()=>{
    if(copyVersion!==undefined)setVisit(previous=>({...previous,version:String(copyVersion)}));
  });
  const guide = useResource<Guide>(visit.hidden || disconnected ? null : endpoint(`/v1/guides/${guideId}`, {
    version:visit.version,
  }),undefined,false,0,edition=>endpoint(`/v1/guides/${guideId}`,{version:String(edition.version)}));
  useGuideRecheck(!!guide.data, () => {
    restore.current = window.scrollY;
    if (copyVersion !== undefined && visit.version !== String(copyVersion))
      setVisit({ hidden: false, version: String(copyVersion) });
    else guide.refresh();
  });
  const taggedId=params.get('place');
  const daysWithTag=taggedId?guide.data?.itinerary.flatMap((day,i)=>day.placeIds.includes(taggedId)?[i]:[]):[];
  const requestedDay=Number(params.get('day'))-1;
  const linkedDay=taggedId
    ? (daysWithTag?.includes(requestedDay)?requestedDay:daysWithTag?.length===1?daysWithTag[0]:undefined)
    : Number.isInteger(requestedDay) && guide.data?.itinerary[requestedDay]?requestedDay:undefined;
  useLayoutEffect(() => {
    if (!guide.data || !restore.current) return;
    window.scrollTo(0, restore.current);
    restore.current = 0;
  }, [guide.data]);
  const places = usePlaceDirectory<CatalogPlace>(guide.data?.itinerary.flatMap(day=>day.placeIds)??[]);
  const catalog = new Map(places.data?.items.map(place => [place.id, place]));
  const [withdraw, setWithdraw] = useState(false);
  const user = useSession(state => state.verified ? state.user : null);
  const account = useEntryAccount(!!user);
  const unavailable = guide.error instanceof TripMateError && [401,403,404,410].includes(guide.error.status);
  const previous = user && guideId && (guide.data || unavailable)
    ? pendingCopies.previous(guideId, guide.data?.version) : undefined;
  const deletion = useMutation(async () => api(`/v1/guides/${guideId}`, { method: 'DELETE' }));
  return <section className="tm-screen">
    <header className="tm-page-header tm-guide-nav">
      {backLabel && window.history.state?.idx > 0
        ? <button type="button" className="tm-inline-action" onClick={() => navigate(-1)}>
          <ArrowLeft size={17} />{backLabel}
        </button>
        : <Link className="tm-inline-action" to={fromPlace ? '/places/' + encodeURIComponent(fromPlace) : fromToday ? '/today' : '/explore'}
          state={fromPlace ? { fromPostId: state?.fromPostId } : null} replace>
          <ArrowLeft size={17} />{fromPlace ? t('Địa điểm') : fromToday ? t('Hôm nay') : t('Khám phá')}
        </Link>}
      {user && <ShareDiscovery type="guide" id={guideId} version={guide.data?.version} title={guide.data?.title}
        detail={guide.data && '@' + guide.data.author.handle} photo={guide.data?.cover} />}
      {(!user || !guide.data) && <span>{t("Cẩm nang", 1)}</span>}
    </header>
    <div className="tm-screen-body tm-guide-story">
      {disconnected && <p role="status">{t('Mất kết nối')}</p>}
      {previous && <PreviousCopy key={previous.operationId} intent={previous} removed={unavailable} />}
      {previous && unavailable
        ? <p className="tm-muted">{t("Cẩm nang gốc không còn khả dụng. Chuyến đi đã tạo vẫn thuộc về bạn.")}</p>
        : <Message error={guide.error} loading={guide.loading} retry={guide.refresh} />}
      {guide.data && <>
        <GuideArticle initialDay={linkedDay} highlight={linkedDay!==undefined?taggedId:null} guide={guide.data} catalog={catalog} author={guide.data.author.handle}>
            {user ? <div className="tm-actions"><button className="tm-button tm-primary" type="button" onClick={() => setCopyVersion(guide.data?.version)}>{t("Tạo chuyến riêng")}</button>
              <SaveButton short kind="guide" id={guide.data.id} /></div>
              : <Link to="/auth" className="tm-button tm-primary" state={{ returnTo: `/guides/${guideId}?${params}`, guideTitle:guide.data.title }}>{t("Tạo chuyến riêng")}</Link>}
        </GuideArticle>
        {user && account.data?.profile && guide.data.author.handle!==account.data.profile.handle &&
          <Link className="tm-inline-action" to={'/settings/privacy?guide='+encodeURIComponent(guide.data.id)+'#reports'}>
            {t('Báo cáo cẩm nang')}
          </Link>}
        {guide.data.author.handle === account.data?.profile?.handle && <>
          <GuideQuality guide={guide.data} catalog={catalog} latest={!visit.version}/>
          <div className="tm-actions">
          <Link className="tm-button" to={endpoint('/community', { create: 'post', guide: guide.data.id })}>{t("Chia sẻ lên Cộng đồng")}</Link>
          {guide.data.visibility==='public' && guide.data.distribute!==false && <DistributionStatus kind="guide" id={guide.data.id}/>}
          <button className="tm-button" type="button" onClick={() => setWithdraw(true)}>{t("Thu hồi cẩm nang")}</button>
          </div>
        </>}
      </>}
    </div>
    {user && copyVersion !== undefined && !unavailable && <GuideCopyDialog checkedByReader
      context={linkedDay!==undefined && taggedId && catalog.has(taggedId)?t('Ngày')+' '+(linkedDay+1)+' · '+catalog.get(taggedId)?.name:undefined}
      guide={{ id: guideId, version: copyVersion, days: guide.data?.itinerary.length, timezone:guide.data?.timezone,
        title: guide.data?.version === copyVersion ? guide.data.title : undefined }}
      onUnavailable={() => {
        setCopyVersion(undefined);
        if (visit.version === String(copyVersion)) guide.refresh();
        else setVisit({ hidden: document.hidden, version: String(copyVersion) });
      }} close={() => setCopyVersion(undefined)} />}
    {withdraw && guide.data && guide.data.author.handle === account.data?.profile?.handle && <ConfirmRemoval title={t("Thu hồi cẩm nang")} pending={deletion.pending} error={deletion.error}
      label={t("Xác nhận thu hồi")} keep={t("Hủy")} progress={t("Đang xử lý…")} cancel={() => setWithdraw(false)} confirm={async () => {
        if (await deletion.run(undefined)) { announceGuideWithdrawal(); setWithdraw(false);
          if (state?.fromProfile && window.history.state?.idx>0) navigate(-1);
          else navigate('/explore', { replace: true, state: { withdrawn: true } }); }
      }}>{t("Người khác sẽ không thể mở liên kết cẩm nang này. Các chuyến đi đã tạo từ cẩm nang vẫn tồn tại.")}</ConfirmRemoval>}
  </section>;
}
