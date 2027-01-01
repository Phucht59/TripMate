import './memoryPrivacy.css';
import {MemoryPin} from './MemoryPin';
import {PrivateTripStories,useAlbumPins,type StoryLink} from './PersonalAlbum';
import {VisitList} from './VisitedPlaces';
import {guideSharingWarning,sharingWarning} from './sharingWarning';
import {companionEnabled} from '@/lib/companion';
import {TripRecap} from './TripRecap';
import {GroupAlbum,PhotoPermissions} from './GroupAlbum';
import { useNearTile } from '@/lib/useNearTile';
import { usePlaceDirectory } from '@/lib/world';
import { visitedDraft } from '@/lib/guideDraft';
import { useWorkspace } from '@/state/workspace';
import { publicationExpiry, type PublicationDraft } from '@/state/guideRecovery';
import { isTripDenial, useTripDenial } from './useTripDenial';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { useLanguage, useTranslate } from '@/lib/language';
import {useTripClock} from './useTripClock';
import { GuideArticle } from './GuideArticle';
import { Activity, useEffect, useEffectEvent, useId, useState, useRef, useLayoutEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpRight, Undo2, MapPinned, ChevronDown, Check, LockKeyhole, MapPin, ImagePlus, Mail, X } from 'lucide-react';
import type { z } from 'zod';
import type { guidePreview, memory } from '@tripmate/api-contract/journey';
import { More, Empty, Message, Modal, ConfirmRemoval } from '@/components/tripmate/Controls';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import { TripMateError, useCatalog, api, endpoint, operationKey, useMutation, usePaged, useResource, type Page } from '@/lib/api';
import { PhotoPreview } from './PhotoPreview';
import { useUploadSlots } from '@/state/postOutbox';
import { uploadPhoto } from '@/lib/media';
import { usePageVisibility } from '@/lib/pageVisibility';
import { useTripGrantSignal } from '@/lib/chatSignal';
import { useSession } from '@/lib/session';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { PostCard, type Post } from './PostCard';
import { useTrip } from './Trips';
import { TravelMap } from './TravelMap';
import { phase, localDate, type TripEntry, type TripResult } from './journey';

type Memory = z.infer<typeof memory>;
type Preview = z.infer<typeof guidePreview>;
type Pin = CatalogPlace & { coordinates?: [number, number] | null };

const albumChannel = 'tripmate.recheck-memories.v1';

// No identity, trip details or private memory identifiers cross tabs.
function announceAlbumChange() {
  try {
    const channel = new BroadcastChannel(albumChannel);
    channel.postMessage('refresh');
    channel.close();
  } catch { /* A new visit also fetches current permissions. */ }
}
function useAlbumRefresh(changed: () => void) {
  const refresh = useEffectEvent(changed);
  useEffect(() => {
    try {
      const channel = new BroadcastChannel(albumChannel);
      channel.onmessage = event => { if (event.data === 'refresh') refresh(); };
      return () => channel.close();
    } catch { /* Cross-tab signals may be disabled. */ }
  }, []);
}

function AlbumAccess({ tripId, role, uid, recheck }: {
  tripId: string; role: string; uid?: string; recheck: () => void;
}) {
  useTripGrantSignal(tripId, role, uid, recheck);
  return null;
}

function EditMemory({ item, close, saved }: { item: Memory; close: () => void; saved: () => void }) {
  const t = useTranslate();
  const [files, setFiles] = useState<{ key: string; file: File }[]>([]);
  const [overflow, setOverflow] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const [note, setNote] = useState(item.note);
  const [base, setBase] = useState(item);
  const [detach, setDetach] = useState<string[]>([]);
  const [outdated, setOutdated] = useState(false);
  const [uploading, setUploading] = useState('');
  const [failedFile, setFailedFile] = useState('');
  const [latest, setLatest] = useState<Memory>();
  // Keep the draft, but hide previously mounted media until the user
  // resolves another tab's edit against a fresh authorized entry.
  useAlbumRefresh(() => { setOutdated(true); setLatest(undefined); });
  const slots = useUploadSlots();
  const picker = useRef<HTMLInputElement>(null);
  const nextSlot = useRef(0);
  const [completed,markCompleted]=useState<Set<string>>(new Set());
  const fingerprints=useRef(new WeakMap<File,string>());
  const uploaded = useRef(new WeakMap<File, string>());
  const path = '/v1/memories/' + item.id;
  const formId = useId();
  const noteField = useRef<HTMLTextAreaElement>(null);
  const capacity = 20 - base.mediaIds.length + detach.length;
  const tooMany = files.length > capacity;
  const revoke = (error: unknown) => {
    if (error instanceof TripMateError && [403,404,410].includes(error.status)) {
      slots.finish();
      close();
      saved();
    }
    throw error;
  };
  const read = useMutation(async () => api<Memory>(path).catch(revoke), base);
  const write = useMutation(async () => {
    const generation = useSession.getState().generation;
    setFailedFile('');
    const mediaIds = base.mediaIds.filter(id => !detach.includes(id));
    const seen=new Set<string>();
    for (const { file, key: localKey } of files) {
      // A committed upload cannot reserve the same slot again. Reuse its ID
      // only for this file in this editor, including after a lost PUT reply.
      let id = uploaded.current.get(file);
      if (!id) {
        // Skip occupied trip slots only after a confirmed transfer. If a
        // response is lost, retry the same slot so the API checks its hash.
        let reserved = nextSlot.current;
        setUploading(localKey);
        try {
          id = await uploadPhoto(file, 'trip', item.tripId, reserved, generation, undefined, (key, slot) => {
            slots.reserve(key);
            reserved = slot;
          },hash=>{
            if(seen.has(hash))throw new Error(t('Ảnh đã chọn hai lần. Bỏ bản trùng rồi lưu lại.'));
            fingerprints.current.set(file,hash);
          });
        } catch (error) {
          setFailedFile(localKey);
          if (error instanceof TypeError || error instanceof DOMException) {
            throw new Error('Chưa tải xong ảnh. Hãy kiểm tra kết nối và lưu lại. Ghi chú và ảnh đã chọn vẫn ở đây.');
          }
          throw error;
        } finally {
          setUploading('');
        }
        slots.confirm(id);
        uploaded.current.set(file, id);
        markCompleted(previous=>new Set(previous).add(localKey));
        nextSlot.current = reserved + 1;
      }
      const fingerprint=fingerprints.current.get(file);
      if(fingerprint)seen.add(fingerprint);
      if (!mediaIds.includes(id)) mediaIds.push(id);
    }
    return api<Memory>(path, { method: 'PUT', generation,
      body: { note, mediaIds, ...(detach.length && { detach }), baseRevision: base.revision ?? 1 } }).catch(revoke);
  }, base);
  const conflict = outdated || (write.error instanceof TripMateError && write.error.code === 'conflict');
  const busy = write.pending || read.pending;
  function resolve(useLatest: boolean) {
    if (!latest) return;
    if (useLatest) setNote(latest.note);
    // A lost response may have committed some of our files before
    // another device saved. Count those only in the new album.
    setFiles(current => current.filter(({ file }) => {
      const id = uploaded.current.get(file);
      return !id || !latest.mediaIds.includes(id);
    }));
    setOverflow(false);
    setDetach([]);
    setOutdated(false);
    setBase(latest);
    setLatest(undefined);
    noteField.current?.focus();
  }
  return <Modal title={t("Lưu kỷ niệm")} busy={busy} close={() => { slots.finish(); close(); }}
    footer={!conflict && <button className="tm-button tm-primary" type="submit" form={formId} disabled={busy || tooMany}>
      {write.pending ? t("Đang lưu…") : detach.length
        ? t("Lưu và gỡ {n} ảnh").replace('{n}', String(detach.length)) : t("Lưu kỷ niệm")}
    </button>}>
    <form id={formId} className="tm-form" onSubmit={async event => {
      event.preventDefault();
      if (busy || conflict || tooMany) return;
      const result = await write.run(undefined);
      if (result) {
        for (const id of detach) { slots.reserve(id); slots.confirm(id); }
        slots.finish(result.mediaIds);
        close();
        saved();
        announceAlbumChange();
      }
    }}>
      <p>{item.title}</p>
      <label>{t("Ghi chú riêng")}<textarea ref={noteField} disabled={busy} value={note} onChange={event => setNote(event.target.value)} maxLength={2000} rows={4} /></label>
      {!conflict && base.canDetach && base.mediaIds.length > 0 && <>
        <div className="tm-memory-selection tm-memory-saved">
          {base.mediaIds.map((id, i) => {
            const removed = detach.includes(id);
            const action = removed ? t("Hoàn tác") : t("Gỡ ảnh");
            return <figure key={id} data-removed={removed}>
              <PrivatePhoto retryable path={path + '/media/' + id} alt={item.title} />
              <button type="button" className="tm-inline-action" aria-label={action + ' ' + (i + 1)}
                disabled={busy} onClick={() => setDetach(removed ? detach.filter(key => key !== id) : [...detach, id])}>
                {removed ? <Undo2 size={15} /> : <X size={15} />}{action}
              </button>
            </figure>;
          })}
        </div>
        {!!detach.length && <small role="status">{t('Ảnh đã chọn sẽ bị gỡ khỏi kỷ niệm khi bạn lưu. Bạn có thể hoàn tác trước khi lưu.')}</small>}
      </>}
      {conflict ? <div className="tm-message" role="alert">
        {!latest ? <>
          <p>{t("Kỷ niệm này đã thay đổi. Xem bản mới để giữ ảnh và chọn ghi chú muốn lưu.")}</p>
          <button className="tm-button" type="button" disabled={busy} onClick={async () => {
            const result = await read.run(undefined);
            if (result) setLatest(result);
          }}>{read.pending ? t("Đang tải…") : t("Xem bản mới")}</button>
          <Message error={read.error} />
        </> : <>
          <strong>{t("Bản mới")} · {t("Ảnh")} ({latest.mediaIds.length})</strong>
          <p className="tm-journal-note">{latest.note || t("Chưa có ghi chú")}</p>
          <div className="tm-actions">
            <button className="tm-button" type="button" onClick={() => resolve(true)}>{t("Dùng ghi chú mới")}</button>
            <button className="tm-button" type="button" onClick={() => resolve(false)}>{t("Giữ nháp của tôi")}</button>
          </div>
        </>}
      </div> : <Message error={!failedFile || files.some(file => file.key === failedFile) ? write.error : undefined} />}
      <small className="tm-muted" role="status">{t("Đã lưu {saved} ảnh · Đang chọn {selected}").replace('{saved}',String(base.mediaIds.length)).replace('{selected}',String(files.length))}</small>
      {files.length > 0 && <div className="tm-memory-selection">
        {files.map(({ file, key }, i) => <figure key={key}>
          <PhotoPreview file={file} alt={t("Ảnh {n} trên {total}").replace('{n}',String(i+1)).replace('{total}',String(files.length))} />
          {(uploading === key || failedFile === key || completed.has(key) || busy) && <figcaption role="status">
            {uploading === key ? t("Đang tải ảnh") : failedFile===key ? t("Tải chưa xong") : completed.has(key)?t("Đã tải"):t("Đang chờ")}
          </figcaption>}
          <button type="button" className="tm-icon-button" disabled={busy || conflict} aria-label={t('Bỏ ảnh') + ' ' + (i+1)}
            onClick={event => {
              const tile = event.currentTarget.parentElement;
              const neighbor = tile?.nextElementSibling ?? tile?.previousElementSibling;
              (neighbor?.querySelector('button') ?? addButton.current ?? noteField.current)?.focus();
              setOverflow(false);
              setFiles(current => current.filter(item => item.key !== key));
            }}><X size={16}/></button>
        </figure>)}
      </div>}
      <input ref={picker} type="file" hidden multiple accept="image/*" disabled={busy || conflict}
        onChange={event => {
          const chosen = Array.from(event.target.files ?? []);
          event.target.value = '';
          if (!chosen.length) return;
          const exceeds = files.length + chosen.length > capacity;
          setOverflow(exceeds);
          if (!exceeds) setFiles([...files, ...chosen.map(file => ({ key: operationKey(), file }))]);
        }} />
      {overflow && <p role="alert">{t("Chưa thêm ảnh. Bạn có thể chọn thêm tối đa {n} ảnh.").replace('{n}',String(capacity-files.length))}</p>}
      {tooMany && <p role="alert">{t("Kỷ niệm có tối đa 20 ảnh. Chọn lại hoặc bỏ ảnh vừa chọn.")}</p>}
      {!conflict && files.length < capacity && <button ref={addButton} className="tm-button" type="button" disabled={busy} onClick={() => picker.current?.click()}>
        {files.length ? t("Thêm ảnh") : t("Chọn ảnh")}
      </button>}
      {files.length > 1 && !conflict && <button className="tm-inline-action" type="button" disabled={busy} onClick={() => {
        setOverflow(false);
        setFiles([]);
        (addButton.current ?? noteField.current)?.focus();
      }}>{t("Bỏ ảnh vừa chọn")}</button>}
    </form>
  </Modal>;
}

function CatalogCover({ src, caption }: { src: string; caption?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const image = <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />;
  return caption ? <figure>{image}<figcaption>{caption}</figcaption></figure> : image;
}

function MemoryPhotos({ item, onDenied,cover,choose,failed }: { item: Memory; onDenied: () => void; cover?:string; choose?:(id:string)=>boolean;failed?:React.ReactNode }) {
  const en=document.documentElement.lang==='en';
  const t = useTranslate();
  const [selected, setSelected] = useState('');
  const path = (id: string) => `/v1/memories/${item.id}/media/${id}`;
  const label = (index: number) => t("Ảnh {n} trên {total}").replace('{n}', String(index + 1))
    .replace('{total}', String(item.mediaIds.length)) + ' · ' + item.title;
  const index = item.mediaIds.indexOf(selected);
  const day=localDate(item.timezone,new Date(item.visitedAt));
  const coverIndex=cover?item.mediaIds.indexOf(cover):-1;
  const photo=(id:string,i:number)=><PrivatePhoto retryable onDenied={onDenied} key={id} path={path(id)} alt={label(i)} onOpen={()=>setSelected(id)} />;
  return <>
    {cover && coverIndex>=0 && <div className="tm-private-day-cover">
      {photo(cover,coverIndex)}
      <time dateTime={day}>{new Date(day).toLocaleDateString(document.documentElement.lang,{timeZone:'UTC',day:'numeric',month:'long'})}</time>
    </div>}
    {(coverIndex<0 || item.mediaIds.length>1) && <div className="tm-media-grid">
      {item.mediaIds.map((id,i)=>i===coverIndex?null:photo(id,i))}
    </div>}
    {index >= 0 && <Modal title={label(index)} close={() => setSelected('')} wide>
      <div className="tm-memory-view"><PrivatePhoto retryable onDenied={onDenied} path={path(selected)} alt={label(index)} /></div>
      {choose && <button type="button" className="tm-button" aria-pressed={selected===cover} onClick={()=>{if(choose(selected))setSelected('')}}>
        {selected===cover?(en?'Remove day cover':'Gỡ bìa ngày'):(en?'Use as day cover on this device':'Đặt làm bìa ngày trên máy này')}
      </button>}
      {failed}
    </Modal>}
  </>;
}

function TripAlbum({ title, date, cover, photo, count, photos, partial, open, guidePath }: {
  photo?: string;
  title: string; date: string; cover?: string; count: number; photos: number; partial: boolean; open: () => void; guidePath?: string;
}) {
  const t = useTranslate();
  const suffix = partial ? '+' : '';
  const { tile, visible } = useNearTile<HTMLElement>(!!photo);
  return <article ref={tile} className="tm-trip-album tm-personal-album">
    <figure className="tm-personal-cover">
      {photo ? visible && <PrivatePhoto key={photo} path={photo} alt={title} /> :
        cover ? <><CatalogCover key={cover} src={cover} /><figcaption>{t("Ảnh địa điểm")}</figcaption></> :
        <MapPinned size={28} aria-hidden="true" />}
    </figure>
    <div className="tm-trip-album-caption">
      <button type="button" className="tm-album-open" onClick={open} aria-label={t('Mở album')+' ' + title}>
        <strong>{title}</strong>
      </button>
      <small><time>{date.slice(5, 7)}/{date.slice(0, 4)}</time> · {count}{suffix} {t("điểm đã ghé ·")} {photos}{suffix} {t("ảnh ·")} <span className="tm-album-private">
        <LockKeyhole size={13} aria-hidden="true" /> {t("Riêng tư")}</span></small>
    </div>
    {guidePath && <div className="tm-trip-album-actions tm-actions">
      <Link className="tm-button" to={guidePath}>{t("Biến thành cẩm nang")}</Link>
    </div>}
  </article>;
}

export function MemoryAlbum({ groupAlbum, tripId, footprint = false, showMap, onRevoked, stage }: {
  stage?:ReturnType<typeof phase>;
  groupAlbum?:boolean;
  tripId?: string; footprint?: boolean; showMap?: () => void; onRevoked?: () => void;
}) {
  const t = useTranslate();
  const navigate = useNavigate();
  const [picked,pick] = useState<string[]>([]);
  const [selecting, setSelecting] = useState(false);
  const panelId = useId();
  const en=useLanguage(s=>s.language==='en');
  const albumPins=useAlbumPins();
  const stories=albumPins.list.filter((row):row is StoryLink=>row.kind==='story' && row.trip===tripId);
  const selectionPanel = useRef<HTMLElement>(null);
  const hasGuide = useWorkspace(state=>!!state.guideDraft);
  const posts = usePaged<Post>(tripId && !footprint ? endpoint('/v1/community', { albumTripId: tripId }) : null);
  const places = useCatalog<Pin>();
  const [editing, setEditing] = useState<Memory | null>(null);
  const [openAlbum, setOpenAlbum] = useState<{ id: string; title: string; role?: string; visit: number } | null>(null);
  // The profile is outside TripWorkspace. Suspend the summary and any open
  // editor together, including a persisted pagehide without visibilitychange.
  const [hidden, setHidden] = useState(() => !tripId && !!globalThis.document?.hidden);
  const uid = useSession(state => state.user?.uid);
  const confirmed = useRef(new Set<string>());
  function recheckAlbum() {
    setOpenAlbum(album => album && { ...album, visit: album.visit + 1 });
  }
  usePageVisibility(value => {
    if (tripId) return;
    if (value) confirmed.current.clear();
    setHidden(value);
    if (!value) recheckAlbum();
  });
  const active = hidden ? null : openAlbum;
  const grant = useResource<TripResult>(active && (!active.role || active.visit)
    ? '/v1/trips/' + active.id : null, undefined, false, active?.visit);
  const role = grant.data?.role ?? active?.role;
  useTripGrantSignal(active?.id, role, uid, recheckAlbum);
  const lost = isTripDenial(grant.error)
    || !!grant.data && (grant.data.trip.id !== active?.id || !['OWNER','EDITOR','COMPANION'].includes(grant.data.role));
  // Disable previous projections while suspended. Re-open the summary
  // only once the check settles, even if the album has to be closed.
  const suspended = hidden || lost || grant.loading || !!grant.error;
  const entries = usePaged<Memory>(suspended ? null : endpoint('/v1/memories', { tripId }), 'checked');
  useAlbumRefresh(entries.refresh);
  const trips = useResource<Page<TripEntry>>(!suspended && !tripId && !footprint ? '/v1/trips' : null);
  function closeRevokedAlbum() {
    setOpenAlbum(null);
    entries.refresh();
    trips.refresh();
  }
  if (lost && openAlbum) setOpenAlbum(null);
  const [selectedPin, setSelectedPin] = useState('');
  const [editingPin,editPin]=useState('');
  const mapPanel = useRef<HTMLDivElement>(null);
  // A media denial may be a missing file or a lost trip grant. Check the
  // private entry itself, which requires the same contribution permission.
  // The revision stops an older success from revealing a later denial.
  const [check, setCheck] = useState<{ id: string; revision: number }>();
  const [dismissed, setDismissed] = useState(false);
  const [discard, setDiscard] = useState(false);
  const proof = useResource<Memory>(check ? '/v1/memories/' + check.id : null, undefined, false, check?.revision);
  const mismatch = proof.data && (proof.data.id !== check?.id || proof.data.tripId !== tripId);
  const refusal = [proof.error, entries.error, entries.more.error, posts.error, posts.more.error, trips.error]
    .find(isTripDenial)
    ?? (mismatch ? new TripMateError(404, 'unavailable') : undefined);
  const revoked = useTripDenial(onRevoked, refusal, proof.loading || entries.loading || posts.loading || trips.loading);
  function verify(id: string) {
    setDismissed(false);
    setDiscard(false);
    setCheck(previous => ({ id, revision: (previous?.revision ?? 0) + 1 }));
  }
  const checking = proof.loading || !!proof.error;
  if (revoked || dismissed) return <Message error={refusal ?? proof.error ?? new TripMateError(404, 'unavailable')}
    retry={() => { setDismissed(false); setEditing(null); setCheck(undefined); setOpenAlbum(null);
      entries.refresh(); posts.refresh(); trips.refresh(); }} />;
  const catalog = new Map(places.data?.items.map(place => [place.id, place]));
  // A personal coordinate is keyed by the private visit, never by a public place.
  const markerId=(item:Memory)=>item.privatePin?'custom:memory:'+item.id:item.placeId;
  const visited = new Set(entries.items.map(markerId));
  const markers=new Map<string,Pin>();
  if(footprint)for(const item of entries.items){
    const id=markerId(item);
    if(!id || markers.has(id))continue;
    const marker=item.privatePin?{id,name:item.title,destination:t('Ghim riêng'),coordinates:item.privatePin,photo:'',region:'',category:''}:catalog.get(id);
    if(marker && hasCoordinates(marker.coordinates))markers.set(id,marker);
  }
  const pinEntry=footprint && entries.items.find(item=>item.id===editingPin);
  const pins=[...markers.values()];
  const pin=markers.get(selectedPin)??pins[0];
  const selectedVisits = footprint && pin ? entries.items.filter(row => markerId(row) === pin.id) : [];
  const ordered = selectedVisits.length
    ? [...selectedVisits, ...entries.items.filter(row => markerId(row) !== pin?.id)]
    : entries.items;
  const covers=new Map<string,{item:string;photo:string}>();
  if(tripId && !footprint)for(const row of albumPins.list){
    if(row.kind==='cover' && row.trip===tripId)covers.set(row.day,row);
  }
  // Promote only an authorized, loaded visit and retain the order of the
  // other photos. The cover and the original caption always travel together.
  const displayed=covers.size?[...ordered]:ordered;
  if(covers.size){
    const first=new Map<string,number>();
    ordered.forEach((item,index)=>{
      const day=localDate(item.timezone,new Date(item.visitedAt));
      if(!first.has(day))first.set(day,index);
      const cover=covers.get(day);
      if(cover?.item===item.id && item.mediaIds.includes(cover.photo)){
        const start=first.get(day)!;
        if(start!==index)displayed.splice(start,0,...displayed.splice(index,1));
      }
    });
  }
  const chosen = picked.flatMap(id=>entries.items.filter(row=>row.id===id && row.tripId===tripId))
    .map(item=>({id:item.id,title:item.title,placeId:item.placeId,day:localDate(item.timezone,new Date(item.visitedAt))}))
    .sort((a,b)=>a.day.localeCompare(b.day));
  function moveVisit(index:number,step:number) {
    const next=[...chosen];
    const target=index+step;
    if (next[index].day!==next[target]?.day) return;
    [next[index],next[target]]=[next[target],next[index]];
    pick(next.map(row=>row.id));
  }
  const fullDay = chosen.find(item=>chosen.filter(row=>row.day===item.day).length>12);
  const tooMany = new Set(chosen.map(item=>item.day)).size>14;
  const grouped = new Map<string, Memory[]>();
  for (const item of entries.items) {
    const group = grouped.get(item.tripId) ?? [];
    group.push(item);
    grouped.set(item.tripId, group);
  }
  return <>
    {!tripId && !suspended && [...grouped].map(([id, rows]) => {
      const role = rows[0]?.role;
      if (!role || id === active?.id) return null;
      return <AlbumAccess key={id} tripId={id} role={role} uid={uid} recheck={() => {
        // A missing listener permission can also occur on older deployments.
        // Refresh at most once per role on this visit, never poll a refusal.
        const key = id + ':' + role;
        if (confirmed.current.has(key)) return;
        confirmed.current.add(key);
        entries.refresh();
        trips.refresh();
      }} />;
    })}
    {checking && <Modal className="tm-memory-check" title={t("Kỷ niệm")} busy={proof.loading}
      close={() => editing ? setDiscard(true) : setDismissed(true)}>
      <Message error={proof.error} loading={proof.loading} retry={proof.refresh} />
      {discard && <ConfirmRemoval title={t("Bỏ bản nháp")} pending={false} label="Bỏ nháp"
        cancel={() => setDiscard(false)} confirm={() => { setDiscard(false); setDismissed(true); setEditing(null); }}>
        {t("Đóng lúc này sẽ bỏ ghi chú và ảnh chưa lưu.")}
      </ConfirmRemoval>}
    </Modal>}
    {!lost && <Message loading={grant.loading} error={grant.error} retry={grant.refresh} />}
    <Activity mode={suspended ? 'hidden' : 'visible'}>
    <div className="tm-stack" inert={checking} style={checking ? { display: 'none' } : undefined}>
    <Message error={entries.error ?? entries.more.error} loading={entries.loading} retry={entries.refresh} />
    {tripId && !footprint && <>
      {!suspended && !entries.error && entries.data && <PrivateTripStories rows={stories} remove={pin=>albumPins.change(pin,true)}/>}
      {albumPins.error}
      <Message error={posts.error ?? posts.more.error} loading={posts.loading} retry={posts.refresh} />
      {Boolean(posts.items.length || posts.cursor) && <section className="tm-stack tm-trip-posts">
        <h3>{t("Ảnh bạn đăng trong chuyến")}</h3>
        {posts.items.map(item => <PostCard key={item.id} item={item} places={places.data?.items ?? []} />)}
        <More cursor={posts.cursor} pending={posts.more.pending} onMore={() => void posts.more.run(undefined)} />
      </section>}
    </>}
    {entries.data && !entries.items.length && (footprint || !tripId || (!stories.length && posts.data && !posts.items.length && !posts.cursor)) &&
      <Empty>{stage==='upcoming'||stage==='undated'
          ? footprint
            ? (en?'Your map will show stops you confirm during your trip.':'Khi chuyến đi bắt đầu, bản đồ sẽ hiện những nơi bạn xác nhận đã ghé.')
            : (en?'Photos you post with this trip and stops you confirm will appear here.':'Ảnh bạn đăng kèm chuyến đi và những nơi bạn xác nhận đã ghé sẽ hiện ở đây.')
          : stage==='past'||stage==='closed'
            ? (en?'There are no confirmed visits for this trip.':'Bạn chưa xác nhận lần ghé nào trong chuyến này.')
          : footprint ? t("Đánh dấu Đã ghé trong Hôm nay để xem các điểm dừng trên bản đồ.") :
        tripId ? t("Đăng ảnh kèm chuyến đi hoặc đánh dấu Đã ghé để lưu kỷ niệm ở đây.") : t("Đánh dấu Đã ghé trong Hôm nay để tạo album.")}
        {' '}<Link className="tm-inline-action" to={tripId ? '/trips/'+tripId+'/planner' : '/today'}>{tripId ? t("Xem lịch trình") : t("Hôm nay")}</Link></Empty>}
    {showMap && !footprint && entries.items.length > 0 && <div className="tm-footprint-summary tm-static-panel">
      <strong><MapPin size={17} /> {t("Dấu chân hành trình")}</strong>
      <span className="tm-muted">{visited.size - Number(visited.has(null))}{entries.cursor ? '+' : ''} {t("địa điểm đã ghé")}</span>
      <button type="button" className="tm-button" onClick={showMap}>{t("Mở bản đồ dấu chân")}</button>
    </div>}
    {footprint && <Message loading={places.loading} error={places.error} retry={places.refresh}/>}
    {footprint && !pin && entries.items.length > 0 && !places.loading && !places.error &&
      <Empty>{t('Các lần ghé đã tải chưa có tọa độ. Bạn vẫn có thể xem danh sách bên dưới.')}</Empty>}
    {footprint && pin && <div ref={mapPanel} className="tm-footprint-map">
      <div className="tm-footprint-heading">
        <span><LockKeyhole size={15}/> {t("Chỉ mình tôi")}</span>
        <label><span className="sr-only">{t("Điểm đã ghé")}</span>
          <select value={pin.id} onChange={event => setSelectedPin(event.target.value)}>
            {pins.map(place => <option key={place.id} value={place.id}>{place.name}</option>)}
          </select>
          <ChevronDown aria-hidden="true" size={16}/>
        </label>
      </div>
      <TravelMap places={pins} selected={pin.id} choose={setSelectedPin} localOnly/>
      <p className="tm-visit-caption" role="status">
        <MapPinned size={18} aria-hidden="true"/>
        <span>{t('{count} lần ghé tại {place}').replace('{count}',String(selectedVisits.length)).replace('{place}',pin.name)}
          {entries.cursor && <small>{t('Chỉ hiện những điểm đã tải có tọa độ.')}</small>}
        </span>
      </p>
    </div>}
    {tripId && !footprint && entries.items.length>0 && <>
      <button type="button" className="tm-journal-toggle" aria-controls={panelId} aria-expanded={selecting}
        onClick={()=>setSelecting(value=>!value)}>
        {t('Kể lại những điểm đã ghé')}{chosen.length > 0 && !hasGuide && ' · ' + chosen.length}
        <ChevronDown size={16} aria-hidden="true"/>
      </button>
      <section className="tm-stack tm-journal-selection" id={panelId} hidden={!selecting} ref={selectionPanel} tabIndex={-1} aria-label={t('Kể lại những điểm đã ghé')}>
      {!hasGuide && !chosen.length && <span>{t('Chọn điểm ở album bên dưới để viết cẩm nang.')}</span>}
      <small>{t('Chỉ lấy tên và điểm danh mục theo ngày đã ghé. Không đưa ảnh, giờ ghé hoặc ghi chú vào cẩm nang.')}</small>
      {!hasGuide && chosen.length>0 && <ol className="tm-visit-order" aria-label={t('Điểm đã ghé')}>
        {chosen.map((row,index)=>{
          const first=chosen[index-1]?.day!==row.day;
          const last=chosen[index+1]?.day!==row.day;
          return <li key={row.id}>
            {first && <time dateTime={row.day}>{new Date(row.day).toLocaleDateString(document.documentElement.lang,{timeZone:'UTC',dateStyle:'medium'})}</time>}
            <span>{row.title}{row.placeId && catalog.get(row.placeId) && <small className="tm-muted"> · {catalog.get(row.placeId)?.name}</small>}</span>
            {(!first || !last) && <>
              <button type="button" className="tm-icon-button" aria-label={t('Đưa lên')+' · '+row.title}
                aria-disabled={first} onClick={()=>moveVisit(index,-1)}><ArrowUp size={18}/></button>
              <button type="button" className="tm-icon-button" aria-label={t('Đưa xuống')+' · '+row.title}
                aria-disabled={last} onClick={()=>moveVisit(index,1)}><ArrowDown size={18}/></button>
            </>}
            <button type="button" className="tm-icon-button" aria-label={t('Bỏ chọn')+' · '+row.title}
              onClick={()=>pick(picked.filter(id=>id!==row.id))}><X size={18}/></button>
          </li>;
        })}
      </ol>}
      {hasGuide ? <Link className="tm-inline-action" to="/guides/new">{t('Mở bản nháp hiện có')}</Link> :
        <button type="button" className="tm-button" hidden={!chosen.length} disabled={!chosen.length || tooMany || !!fullDay || !!entries.error || entries.loading}
          onClick={()=>{
            const state=useWorkspace.getState();
            if (state.guideDraft || !uid || state.actor!==uid || !chosen.length) return;
            state.setGuide(visitedDraft(chosen));
            navigate('/guides/new');
          }}>{t('Sắp xếp và viết cẩm nang')} · {chosen.length}</button>}
      {tooMany && <small role="alert">{t('Chọn tối đa 14 ngày, hoặc tách cẩm nang.')}</small>}
      {fullDay && <small role="alert">{fullDay.day} · {t('Chọn tối đa 12 điểm trong ngày này.')}</small>}
      </section>
    </>}
    <div className="tm-memory-grid" data-footprint={footprint || undefined} data-journal={tripId && !footprint ? true : undefined}>{!tripId && !footprint ? [...grouped].map(([id, group]) => {
      const trip = trips.data?.items.find(entry => entry.id === id);
      const summary = trip?.available ? trip.trip : null;
      const title = summary?.title ?? t('Kỷ niệm chuyến đi');
      const placesVisited = new Set(group.flatMap(item => item.placeId ? [item.placeId] : []));
      const photos = group.reduce((count, item) => count + item.mediaIds.length, 0);
      const latest = group.reduce((a, b) => a.visitedAt > b.visitedAt ? a : b);
      const date = summary?.startDate ?? localDate(latest.timezone, new Date(latest.visitedAt));
      const cover = [...placesVisited].map(placeId => catalog.get(placeId)?.photo).find(Boolean);
      const featured = group.filter(row => row.mediaIds.length).sort((a, b) => b.visitedAt - a.visitedAt)[0];
      return <TripAlbum photo={featured && '/v1/memories/' + featured.id + '/media/' + featured.mediaIds[0]} key={id} title={title} date={date} cover={cover} count={placesVisited.size}
        photos={photos} partial={Boolean(entries.cursor)} open={() => setOpenAlbum({ id, title, role: trip?.available && trip.role !== 'VIEWER' ? trip.role : undefined, visit: 0 })}
        guidePath={trip?.available && trip.role === 'OWNER' ? '/trips/' + id + '/memories' : undefined} />;
    }) : displayed.map(item => {
      const day=localDate(item.timezone,new Date(item.visitedAt));
      const media=covers.get(day);
      const place = item.placeId ? catalog.get(item.placeId) : undefined;
      const marker=markers.get(markerId(item)??'');
      return <article className="tm-card tm-stack tm-memory-card" data-selected={footprint && !!pin && marker?.id === pin.id || undefined} key={item.id}>
        {!footprint && place?.photo && item.mediaIds.length === 0 &&
          <CatalogCover key={place.photo} src={place.photo} caption={t("Ảnh địa điểm ·") + ' ' + place.name} />}
        <div className="tm-actions tm-page-with-actions"><h3>{item.title}</h3>{(!footprint || !pin) && <span className="tm-muted"><LockKeyhole size={15} /> {item.mediaIds.length?t("Ghi chú riêng"):t("Chỉ mình tôi")}</span>}</div>
        <time className="tm-muted" dateTime={new Date(item.visitedAt).toISOString()}>{new Date(item.visitedAt).toLocaleDateString(document.documentElement.lang, { timeZone: item.timezone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</time>
        {footprint ? <div className="tm-visit-links">
          {place && <Link className="tm-inline-action" to={`/places/${place.id}`}><MapPin size={16} /> {place.name}</Link>}
          {marker && hasCoordinates(marker.coordinates) ? <>
            <button type="button" className="tm-visit-locate" onClick={() => {
              setSelectedPin(marker.id);
              mapPanel.current?.querySelector('select')?.focus({preventScroll:true});
              mapPanel.current?.scrollIntoView({block:'center'});
            }}>{t("Xem trên bản đồ")}</button>
            {item.privatePin ? <small><LockKeyhole size={13} aria-hidden="true"/> {t('Ghim riêng')}</small> :
              <a target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${marker.coordinates[0]}&mlon=${marker.coordinates[1]}`}>
                {t("Mở OpenStreetMap")}<ArrowUpRight size={16}/>
              </a>}
          </> : !places.loading && !places.error && <span className="tm-muted">{t("Chưa có tọa độ.")}</span>}
          {(item.privatePin || !marker) && !places.loading && <button type="button" className="tm-text-button tm-memory-locate"
            onClick={()=>editPin(item.id)}><MapPinned size={17} aria-hidden="true"/>{t(item.privatePin?'Sửa ghim':'Thêm ghim riêng')}</button>}
        </div> : <>
          {tripId && selecting && !hasGuide && <div className="tm-journal-pick"><label className="tm-check"><input type="checkbox" checked={picked.includes(item.id)}
            onChange={event=>pick(event.target.checked ? [...picked,item.id] : picked.filter(id=>id!==item.id))}/>
            {t('Chọn cho cẩm nang')}<span className="sr-only"> · {item.title}</span></label>
            {picked.includes(item.id) && <button type="button" className="tm-inline-action" onClick={()=>{
              selectionPanel.current?.focus({preventScroll:true});
              selectionPanel.current?.scrollIntoView({block:'center'});
            }}>{t("Đã chọn")} · {chosen.length}<ArrowUp size={16}/></button>}
          </div>}
          {item.note && <p className="tm-journal-note">{item.note}</p>}
          {item.mediaIds.length > 0 && <MemoryPhotos item={item} onDenied={() => verify(item.id)}
            cover={media?.item===item.id?media.photo:undefined} failed={albumPins.error}
            choose={tripId && !footprint ? photo=>albumPins.change({kind:'cover',item:item.id,trip:tripId,day,photo},media?.item===item.id && media.photo===photo):undefined} />}
          {groupAlbum && !!item.mediaIds.length && <PhotoPermissions item={item} verify={()=>verify(item.id)}/>}
          <div className="tm-memory-actions" role="group" aria-label={item.title}>
            {place && <Link className="tm-memory-print" to={'/places/'+place.id+'?chapter=postcard'}>
              <Mail size={17} aria-hidden/>{document.documentElement.lang==='en'?'Make a postcard':'Tạo bưu thiếp'}
            </Link>}
            <button type="button" onClick={() => setEditing(item)}>
              <ImagePlus size={17} aria-hidden/>{t("Thêm ảnh hoặc ghi chú")}
            </button>
          </div>
        </>}
      </article>;
    })}</div>
    <More cursor={entries.cursor} pending={entries.more.pending} onMore={() => void entries.more.run(undefined)} />
    {tripId && !footprint && !suspended && !entries.error && !!entries.data &&
      entries.items.some(item=>item.tripId===tripId && item.placeId && catalog.has(item.placeId)) &&
      <details className="tm-private-timeline tm-revisit">
        <summary><MapPinned size={18} aria-hidden/>{t('Ghé lại nơi yêu thích')}<ChevronDown size={17} aria-hidden/></summary>
        <VisitList info={{places:places.data?.items??[],timeline:entries.items.filter(item=>item.tripId===tripId)
          .sort((a,b)=>a.visitedAt-b.visitedAt).map(({placeId})=>({placeId}))}} partial={!!entries.cursor}/>
      </details>}
    {pinEntry && <MemoryPin key={pinEntry.id+':'+pinEntry.revision} entry={pinEntry} catalog={catalog}
      close={()=>editPin('')} refresh={()=>{editPin('');entries.refresh()}}
      saved={row=>{setSelectedPin(markerId(row)??'');editPin('');entries.refresh();announceAlbumChange()}}/>}
    {editing && <EditMemory item={editing} close={() => setEditing(null)} saved={entries.refresh} />}
    {openAlbum && <Modal title={grant.data?.trip.title ?? openAlbum.title} close={() => setOpenAlbum(null)} sheet wide>
      <MemoryAlbum tripId={openAlbum.id} onRevoked={closeRevokedAlbum} />
    </Modal>}
    </div>
    </Activity>
  </>;
}

export function MemoriesPage() {
  const t = useTranslate();
  const { data, share, recheck } = useTrip();
  const stage=phase(data.trip,useTripClock());
  const [view,setView]=useState('mine');
  const [skip,dismiss]=useState(false);
  if (data.role === 'VIEWER') return <Empty>{t("Kỷ niệm không khả dụng trong chế độ Chỉ xem.")}</Empty>;
  const ready=data.recap && (data.trip.state==='CLOSED' || stage==='past');
  return <div className="tm-stack tm-memory-home">
    <h2 className="sr-only">{t("Kỷ niệm")}</h2>
    <div className="tm-page-tabs" role="group" aria-label={t("Chế độ xem kỷ niệm")}>
      <button type="button" aria-pressed={view==='mine'} onClick={()=>setView('mine')}>Album</button>
      {data.groupAlbum && <button type="button" aria-pressed={view==='group'} aria-label={t('Album nhóm')} onClick={()=>setView('group')}><span className="tm-full-tab">{t('Album nhóm')}</span><span className="tm-small-tab">{t('Nhóm')}</span></button>}
      <button type="button" data-memory-map="" aria-pressed={view==='map'} aria-label={t('Bản đồ dấu chân')} onClick={()=>setView('map')}><span className="tm-full-tab">{t('Bản đồ dấu chân')}</span><span className="tm-small-tab">{t('Dấu chân')}</span></button>
      {ready && <button type="button" aria-pressed={view==='recap'} onClick={()=>setView('recap')}>{t('Tổng kết')}</button>}
    </div>
    {ready && !skip && view==='mine' && <div className="tm-actions tm-after-trip">
      <div><strong>{t('Bạn muốn nhớ điều gì nhất?')}</strong><p>{t('Viết nhật ký riêng, kể cả khi chưa có ảnh.')}</p></div>
      <button type="button" className="tm-button" onClick={()=>setView('recap')}>{t('Mở nhật ký riêng')}</button>
      <button type="button" className="tm-text-button" onClick={()=>dismiss(true)}>{t('Để sau')}</button>
    </div>}
    {ready && view==='recap' ? <TripRecap activities={data.activities} id={data.trip.id} owner={data.role==='OWNER'} key={data.trip.id}/> : view==='group' && data.groupAlbum ? <GroupAlbum key={data.trip.id} id={data.trip.id}/> :
      <MemoryAlbum key={data.trip.id} stage={stage} groupAlbum={data.groupAlbum} tripId={data.trip.id} footprint={view==='map'} onRevoked={recheck} />}
    {data.role === 'OWNER' && <button type="button" className="tm-inline-action tm-album-guide" onClick={share}>{t("Biến thành cẩm nang")}</button>}
  </div>;
}

export function ShareTrip({ data, close, initialTab }: { data: TripResult; close: () => void; initialTab: 'dm' | 'guide' }) {
  const t = useTranslate();
  const navigate = useNavigate();
  const publishForm = useId();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<'dm' | 'invite' | 'guide'>(data.role === 'OWNER' ? initialTab : 'dm');
  const tripId = data.trip.id;
  const saved = useWorkspace(state => state.publications.get(tripId));
  const [opened] = useState(Date.now);
  const stored = saved && saved.expires>opened ? saved : undefined;
  const persisted = useWorkspace(state => state.publicationsSaved);
  const setPublication = useWorkspace(state => state.setPublication);
  const [discard, setDiscard] = useState(false);
  const [reading, setReading] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const [includeCost,setIncludeCost] = useState(false);
  const excluded = stored?.excluded ?? [];
  const scheduled = data.activities.filter(stop => stop.date || stop.dayIndex);
  const selection = excluded.length ? data.activities.map(stop=>excluded.includes(stop.id)?'0':'1').join('') : undefined;
  const filters = reading ? (includeCost ? '&cost=1' : '') + (selection ? '&selection='+selection+'&revision='+data.trip.revision : '') : '';
  const preview = useResource<Preview>(data.role === 'OWNER' && tab === 'guide' ? `/v1/trips/${data.trip.id}/share/preview?schedule=1`+filters : null);
  const activityCount = preview.data?.itinerary.reduce((n, day) => n + (day.stops?.length ?? day.placeIds.length), 0) ?? 0;
  const description = stored ?? { summary:'', tips:'', visibility:'members' as const };
  const travelMonth = stored?.travelMonth ?? preview.data?.travelMonth ?? '';
  function edit(patch: Partial<Pick<PublicationDraft,'summary'|'tips'|'visibility'|'travelMonth'|'excluded'>>) {
    if (!preview.data) return;
    setPublication(tripId, {
      summary:description.summary, tips:description.tips, visibility:description.visibility,
      excluded, travelMonth, revision:preview.data.revision, expires:publicationExpiry(), ...patch,
    });
  }
  const places = usePlaceDirectory<CatalogPlace>(preview.data?.itinerary.flatMap(day=>day.placeIds)??[]);
  const group = useMutation(async () => api<{ id: string }>('/v1/inbox', { method: 'POST', body: { tripId: data.trip.id } }));
  const catalog = new Map(places.data?.items.map(place => [place.id, place]));
  const release = {
    summary: description.summary.trim(), tips: description.tips.trim(), visibility: description.visibility,
    travelMonth: travelMonth || undefined,
  };
  const publish = useMutation(async () => {
    if (!preview.data || !reading || !activityCount) return;
    const body = { includeSchedule: true, baseRevision: preview.data.revision, ...release,
      confirmTimezone:preview.data.timezone,
      selection, confirmCost: includeCost ? preview.data.costRange : undefined };
    const intent = {
      ...description, excluded, includedCost:!!body.confirmCost, travelMonth, revision:body.baseRevision, expires:publicationExpiry(),
      operationId:(stored?.revision===body.baseRevision && !!stored.includedCost===!!body.confirmCost && stored.operationId) || operationKey(),
    };
    setPublication(tripId,intent);
    setAttempted(true);
    try {
      const result = await api<{ id: string }>(`/v1/trips/${tripId}/share/guide`, {
        method:'POST', body:{ ...body, operationId:intent.operationId },
      });
      if (useWorkspace.getState().publications.get(tripId)!==intent) return;
      // Clearing an exclusion draft changes the preview URL and detaches the
      // form immediately. Capture the live submitter before that transition.
      const submitted = form.current?.isConnected;
      setPublication(tripId,null);
      return submitted ? result : undefined;
    } catch (error) {
      if (useWorkspace.getState().publications.get(tripId)===intent && error instanceof TripMateError) {
        if (isTripDenial(error) && error.status!==401) setPublication(tripId,null);
        else if ([400,409,413,422].includes(error.status)) setPublication(tripId,{...intent,operationId:undefined});
      }
      throw error;
    }
  });
  const failure = attempted ? publish.error : undefined;
  const denied = isTripDenial(failure) || isTripDenial(preview.error);
  useLayoutEffect(() => {
    if ((saved && !stored) || (isTripDenial(preview.error) && preview.error.status!==401)) setPublication(tripId,null);
  }, [preview.error, tripId, setPublication, saved, stored]);
  const conflict = failure instanceof TripMateError && failure.status === 409;
  // Preview and publish occupy the same space. A second tap, including
  // after a schedule refresh, must not confirm a newly displayed edition.
  const reviewing = reading && !conflict && !denied ? preview.data : undefined;
  const [ready, setReady] = useState<Preview>();
  if (ready && ready !== reviewing) setReady(undefined);
  useEffect(() => {
    if (!reviewing) return;
    const timer = window.setTimeout(() => setReady(reviewing), 400);
    return () => window.clearTimeout(timer);
  }, [reviewing]);
  const [reviewed,setReviewed]=useState<Preview>();
  if(reviewed && reviewed!==reviewing)setReviewed(undefined);
  const checkText=companionEnabled?guideSharingWarning:sharingWarning;
  const riskyActivity=!!reviewing && reviewing.itinerary.some(day=>day.stops?.some(stop=>checkText(stop.title)));
  const reviewRequired=companionEnabled && !!reviewing && (riskyActivity ||
    [reviewing.title,reviewing.destination,release.summary,release.tips].some(checkText));
  const canConfirm = !!reviewing && ready === reviewing && reviewing.revision === data.trip.revision &&
    (!reviewRequired || reviewed===reviewing);
  const emptySelection = !!scheduled.length && scheduled.every(stop=>excluded.includes(stop.id));
  const action = description.visibility === 'public' ? t("Đăng công khai") : t("Đăng cho thành viên");
  useLayoutEffect(() => {
    const body = form.current?.closest('.tm-dialog-body');
    if (body && (reading || failure || body.scrollTop)) {
      body.scrollTop = 0;
      form.current?.focus({ preventScroll: true });
    }
  }, [reading, preview.data, failure]);
  return <Modal title={t("Chia sẻ chuyến đi")} busy={publish.pending} close={close} wide sheet className="tm-dialog-publish" footer={tab === 'guide' && !denied && preview.data && <>
    {!activityCount ? <Link className="tm-button tm-primary" onClick={close} to={`/trips/${data.trip.id}/planner`}>{t("Xem lịch trình")}</Link> : <>
    <button className="tm-button" disabled={publish.pending} onClick={reading && !conflict ? () => { setAttempted(false); setReading(false); } : close} type="button">{reading && !conflict ? t("Sửa nội dung") : stored ? t("Đóng") : t("Hủy")}</button>
    {conflict ? <button className="tm-button tm-primary" onClick={() => {
      setAttempted(false); setReading(true); preview.refresh();
    }}>{t("Tải lại lịch trình")}</button> :
    <button className="tm-button tm-primary" form={publishForm} type="submit"
      disabled={publish.pending || !activityCount || emptySelection || (reading && !canConfirm)}>{reading ? action : t("Xem trước")}</button>}
    </>}
  </>}>
    <div className="tm-segments tm-theme-options" role="group" aria-label={t("Cách chia sẻ")}>
      {([['dm', 'Gửi tin nhắn', 'Gửi tin'], ['invite', 'Mời thành viên', 'Mời nhóm'], ['guide', 'Xuất bản cẩm nang', 'Xuất bản']] as const)
        .map(([id, label, short]) => <button type="button" key={id} aria-label={t(label)} aria-pressed={tab === id}
          disabled={publish.pending || (id !== 'dm' && data.role !== 'OWNER')} onClick={() => setTab(id)}>
          <span className="tm-share-label">{t(label)}</span><span className="tm-share-label-short">{t(short)}</span>
        </button>)}
    </div>
    {tab === 'dm' && <div className="tm-stack tm-share-by-message"><p>{t("Người nhận chỉ mở được chuyến đi khi có quyền truy cập.")}</p>
      <div className="tm-stack tm-trip-link-preview">
        <div><small className="tm-muted">{t('Người có quyền xem')}</small><span><strong>{data.trip.title}</strong> · {t('Chuyến đi',1)}</span></div>
        <div><small className="tm-muted">{t('Người chưa có quyền hoặc đã bị thu hồi')}</small>
          <span className="tm-hidden-trip"><LockKeyhole size={15} aria-hidden="true"/> {t('Nội dung này hiện không khả dụng.')} {t('Nhờ người gửi kiểm tra quyền chia sẻ.')}</span></div>
      </div>
      <Link className="tm-button tm-primary" to={`/inbox?trip=${data.trip.id}`}>{t("Chọn cuộc trò chuyện")}</Link>
      {data.role === 'OWNER' && <button type="button" className="tm-button" disabled={group.pending} onClick={async () => {
        const result = await group.run(undefined);
        if (result) { close(); navigate(`/inbox/${result.id}?trip=${data.trip.id}`); }
      }}>{t("Mở nhóm chuyến đi")}</button>}
      <Message error={group.error} />
    </div>}
    {tab === 'invite' && <div className="tm-stack"><p>{t("Chọn người nhận và vai trò dành cho chuyến đi này.")}</p>
      {data.trip.state === 'OPEN' ? <Link className="tm-button tm-primary" to={`/trips/${data.trip.id}/members?${params}`} state={{inviteHandle:''}} onClick={close}>{t("Mời bạn đồng hành")}</Link> : <p>{t("Chuyến đi đã đóng.")}</p>}
    </div>}
    {tab === 'guide' && <>
      {reading && preview.error && !denied && <button type="button" className="tm-inline-action" onClick={()=>setReading(false)}>{t('Sửa nội dung')}</button>}
      <Message error={preview.error ?? (denied ? failure : undefined)} loading={preview.loading} retry={preview.refresh} />
      {!denied && preview.data && <form ref={form} tabIndex={-1} aria-label={reading ? t("Xem trước") : t("Viết cẩm nang")} className="tm-form tm-share-preview" id={publishForm} onSubmit={async event => {
        event.preventDefault();
        if (conflict || !activityCount || emptySelection || publish.pending) return;
        if (!reading) { setReading(true); return; }
        if (!canConfirm) return;
        const result = await publish.run(undefined);
        if (result) { close(); navigate(`/guides/${result.id}`); }
      }}>
        <Message error={failure} />
        {!activityCount ? <Empty>{t("Hãy xếp ít nhất một địa điểm vào lịch trình.")}</Empty> : <div className="tm-conflict-columns">
          <section className="tm-stack tm-publish-guide">
            {reading ? <article className="tm-guide-story">
              {stored && stored.revision!==preview.data.revision && <p role="status">{t("Lịch trình đã thay đổi. Hãy kiểm tra lại trước khi đăng.")}</p>}
              {reviewRequired && <div className="tm-stack tm-guide-private-review">
                <p role="alert">{t('Bản xem trước có thể chứa mã đặt chỗ hoặc thông tin liên hệ riêng. Hãy sửa nội dung hoặc bỏ chọn hoạt động chứa thông tin riêng.')}</p>
                <label className="tm-check-row"><input type="checkbox" checked={reviewed===reviewing}
                  onChange={event=>setReviewed(event.target.checked?reviewing:undefined)}/>
                  <span>{t('Tôi đã kiểm tra và muốn chia sẻ các thông tin đang hiển thị.')}</span></label>
              </div>}
              <GuideArticle catalog={catalog} guide={{ ...preview.data, ...release }}>
                {!companionEnabled && scheduled.some(stop=>!excluded.includes(stop.id) && sharingWarning(stop.title)) &&
                  <p role="alert">{t('Tên hoạt động có thể chứa số điện thoại, mã đặt chỗ hoặc địa chỉ riêng. Quay lại để bỏ các mục nhạy cảm.')}</p>}
                <p className="tm-publish-safety"><LockKeyhole size={15} aria-hidden="true" />{t("Tên và giờ hoạt động sẽ hiển thị. Hãy kiểm tra số điện thoại và mã đặt chỗ trước khi đăng.")}</p>
              </GuideArticle>
            </article> : <>
              {stored?.operationId && <p role="status">{t("Chưa xác nhận được kết quả. Thử lại với nội dung cũ để tránh đăng trùng.")}</p>}
              {stored && stored.revision!==preview.data.revision && <p role="status">{t("Lịch trình đã thay đổi trên máy chủ.")}</p>}
              <div className="tm-publish-preview-intro">
                {preview.data.cover && <img key={preview.data.cover} className="tm-preview-cover" src={preview.data.cover} alt="" onError={e => { e.currentTarget.hidden = true; }} />}
                <div><h3>{preview.data.title}</h3><p className="tm-muted">{preview.data.destination}</p>
                  <GuideFacts travelMonth={travelMonth || undefined} costRange={preview.data.costRange} /></div>
              </div>
              <label>{t("Giới thiệu")}<textarea rows={2} name="summary" maxLength={1200} placeholder={t("Chuyến đi này hợp với ai?")}
                value={description.summary} onChange={event => edit({ summary: event.target.value })} /></label>
              <label>{t("Kinh nghiệm")}<textarea rows={3} name="tips" maxLength={1200} placeholder={t("Vì sao bạn dừng ở đây? Nên ghé vào lúc nào?")}
                value={description.tips} onChange={event => edit({ tips: event.target.value })} /></label>
              <label>{t("Tháng trải nghiệm (tùy chọn)")}<input type="month" value={travelMonth} min="1000-01" max="9999-12"
                onChange={event => edit({ travelMonth:event.target.value })} /></label>
              {stored && <div className="tm-actions">
                <small className="tm-muted">{persisted ? t("Nháp được giữ trong tab này tối đa 24 giờ.") : t("Không thể lưu nháp trong tab. Tải lại sẽ mất nội dung.")}</small>
                <button type="button" className="tm-text-button" onClick={()=>setDiscard(true)}>{t("Xóa nháp")}</button>
              </div>}
            </>}
          </section>
          <section className="tm-card tm-stack tm-publish-allowlist">
            {!reading && <>
              <details>
                <summary>{t("Chọn hoạt động để chia sẻ")} · {scheduled.filter(stop=>!excluded.includes(stop.id)).length}/{scheduled.length}</summary>
                {scheduled.map(stop=><label className="tm-check-row" key={stop.id}>
                  <input type="checkbox" checked={!excluded.includes(stop.id)} onChange={e=>{
                    edit({excluded:e.target.checked ? excluded.filter(id=>id!==stop.id) : [...excluded,stop.id]});
                  }}/>
                  <span>{stop.date || t('Ngày')+' '+stop.dayIndex} · {stop.time} {stop.title}{checkText(stop.title) && <strong> · {t('Kiểm tra thông tin riêng')}</strong>}</span>
                </label>)}
                {emptySelection && <small role="alert">{t("Chọn ít nhất một hoạt động.")}</small>}
              </details>
              <label className="tm-check-row"><input type="checkbox" checked={includeCost} onChange={e=>{edit({});setIncludeCost(e.target.checked);}}/>
                <span>{t("Thêm khoảng tổng chi phí chung của cả chuyến (VND)")}</span>
              </label>
            </>}
            {reading && includeCost && !preview.data.costRange && <p role="status">{t('Không có khoảng chi phí phù hợp để chia sẻ.')}</p>}
            {reading && preview.data.revision !== data.trip.revision && <p role="alert">{t("Lịch trình đã thay đổi trên máy chủ.")}</p>}
            {!reading && <label>{t("Ai có thể xem")}<select name="visibility" value={description.visibility} onChange={event => edit({ visibility: event.target.value==='public'?'public':'members' })}>
              <option value="members">{t("Thành viên TripMate")}</option><option value="public">{t("Công khai")}</option>
            </select></label>}
            <h4>{t("Thông tin sẽ xuất bản")}</h4>
            <p className="tm-muted">{description.visibility === 'public' ? t("Ai cũng có thể xem khi tính năng duyệt công khai được bật.") : t("Mọi thành viên TripMate đều có thể xem cẩm nang này.")}</p>
            {reading && <p><Check size={15} /> {preview.data.itinerary.length} {t("ngày", preview.data.itinerary.length)} · {activityCount} {t("hoạt động, gồm tên và giờ", activityCount)}</p>}
            {preview.data.timezone && <p><Check size={15}/> {t('Múi giờ')} · {preview.data.timezone.replaceAll('_',' ')}</p>}
            {!!preview.data.unscheduled && <p>{preview.data.unscheduled} {t("ý tưởng chưa xếp lịch sẽ không được chia sẻ.")}</p>}
            {!reading && <p className="tm-muted">{t("Kiểm tra tên hoạt động để tránh chia sẻ số điện thoại hoặc mã đặt chỗ.")}</p>}
            {travelMonth && <p><Check size={15} /> {t("Tháng trải nghiệm đã chọn")}</p>}
            {preview.data.costRange && <p><Check size={15} /> {t("Khoảng chi phí tham khảo ẩn danh")}</p>}
            <h4>{t("Dữ liệu được giữ riêng tư")}</h4>
            {!includeCost && <p><LockKeyhole size={15} /> {t("Khoảng chi phí tham khảo ẩn danh")}</p>}
            <p><LockKeyhole size={15} /> {t("Ghi chú riêng")}</p>
            <p><LockKeyhole size={15} /> {t("Sổ chi phí chi tiết và bảng nợ nhóm")}</p>
            <p><LockKeyhole size={15} /> {t("Ngày đi cụ thể và ghi chú chung")}</p>
            <p className="tm-muted">{t("Để xuất hiện trong Khám phá, cần có giới thiệu, kinh nghiệm, hoạt động mỗi ngày và ít nhất 3 điểm dừng khác nhau. Quyền xem vẫn giữ như bạn chọn.")}</p>
          </section>
        </div>}
      </form>}
    </>}
    {discard && <ConfirmRemoval title={t("Xóa bản nháp?")} label="Xóa nháp" pending={false}
      cancel={()=>setDiscard(false)} confirm={()=>{ setPublication(tripId,null); setIncludeCost(false); setDiscard(false); setAttempted(false); }}>
      {t("Xóa nháp không gỡ cẩm nang nếu đã xuất bản.")}
    </ConfirmRemoval>}
  </Modal>;
}
