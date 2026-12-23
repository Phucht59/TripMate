import { useVerticalPull } from '@/lib/useVerticalPull';
import { PhotoOriginPreview, type PhotoOrigin } from './ProposalPhoto';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { ChevronUp, MapPin, Users } from 'lucide-react';
import { usePaged } from '@/lib/api';
import { useTranslate } from '@/lib/language';
import { useSession } from '@/lib/session';
import { Message, Modal, More } from '@/components/tripmate/Controls';
import { groupHints, type Contact } from './PostInteraction';
import { AddPlaceToTrip } from './AddPlaceToTrip';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { Ideas } from './GroupIdeas';

type Pin = { placeOrigin:Omit<PhotoOrigin,'mediaId'>; image?:PhotoOrigin; name:string; id?:string; source:string; photo?:boolean };

type TaggedPlace = {id:string; name?:string};

export function InvitePlace({choices,...pin}:Pin & {choices?:TaggedPlace[]}) {
  const t = useTranslate();
  const [open,setOpen] = useState(false);
  const signedIn = useSession(s => s.verified && !!s.user);
  const pull=useVerticalPull(true,()=>setOpen(true));
  if (!signedIn) return null;
  return <>
    <button type="button" className={pin.photo ? 'tm-photo-pin' : 'tm-inline-action'} aria-haspopup="dialog"
      aria-description={pin.placeOrigin.commentId ? pin.name : undefined}
      {...(pin.photo ? pull : {})}
      onClick={()=>setOpen(true)}>
      {pin.photo ? <>
        <MapPin size={22}/><span>{pin.name}</span>
        <b>{t('Rủ nhóm')} <ChevronUp size={16}/></b>
      </> : <><Users size={18}/>{t('Rủ nhóm')}</>}
    </button>
    {open && createPortal(choices
      ? <PickPlace choices={choices} pin={pin} close={()=>setOpen(false)}/>
      : <Recipients {...pin} close={()=>setOpen(false)}/>,document.body)}
  </>;
}

// Tags belong to the post as a whole. Only an explicit pick can pair one
// with the current image. Leaving this dialog discards the selection.
function PickPlace({choices,pin,close}:{choices:TaggedPlace[];pin:Pin;close:()=>void}) {
  const t=useTranslate();
  const [selected,select]=useState<string>();
  const place=choices.find(item=>item.id===selected);
  if (place?.name) return <Recipients {...pin} id={place.id} name={place.name} close={close}/>;
  return <Modal title={t('Chọn địa điểm')} close={close} sheet>
    <div className="tm-stack">
      <small>{pin.source}</small>
      <p>{t('Bạn muốn rủ nhóm đến đâu trong bài viết này?')}</p>
      {choices.map((item,index)=><button key={item.id} type="button" className="tm-button"
        disabled={!item.name} onClick={()=>select(item.id)}>
        <MapPin size={18} aria-hidden="true"/>
        {item.name ?? t('Địa điểm {n} chưa có thông tin').replace('{n}',String(index+1))}
      </button>)}
    </div>
  </Modal>;
}

function Recipients({name,id,image,placeOrigin,source,close}:Pin & {close:()=>void}) {
  const t = useTranslate();
  const rooms = usePaged<Contact>('/v1/inbox?box=main');
  const groups = rooms.items.filter(row=>row.kind==='trip').filter(row=>row.tripId);
  const hints = groupHints(groups);
  const [selected,select] = useState('');
  const [choosingTrip,setChoosingTrip] = useState(false);
  const [added,setAdded] = useState<{title:string; suggested:boolean; target:string}>();
  if (added) return <Modal title={t(added.suggested ? 'Đã gửi đề xuất' : 'Đã thêm vào chuyến đi')} close={close} sheet>
    <div className="tm-stack">
      <strong>{name} · {added.title}</strong>
      {added.suggested && <p>{t('Trưởng chuyến hoặc người chỉnh sửa sẽ duyệt trước khi xếp lịch.')}</p>}
      <button type="button" className="tm-button tm-primary" onClick={close}>{t(image ? 'Quay lại ảnh' : 'Quay lại bài viết')}</button>
      <Link className="tm-inline-action" to={added.target} onClick={close}>{t(added.suggested ? 'Xem đề xuất' : 'Mở chuyến đi')}</Link>
    </div>
  </Modal>;
  if (choosingTrip) return <AddPlaceToTrip placeOrigin={placeOrigin} place={{id,name,destination:''}} close={close} onAdded={setAdded}/>;
  const group = groups.find(row=>row.id===selected);
  const note = source+' · '+t(image?'Nhóm nhận địa điểm. Chỉ người còn quyền xem bài gốc mới thấy ảnh.':'Chỉ gửi địa điểm, không kèm ảnh hay nội dung bài.');
  if (group?.tripId) return <Ideas placeOrigin={placeOrigin} tripId={group.tripId} venueId={id} meeting={name}
    image={image} origin={group.title+' · '+source} close={()=>select('')}/>;
  return <Modal title={t('Rủ nhóm')} close={close} sheet>
    <div className="tm-stack">
      <div className="tm-source-line">{image && <PhotoOriginPreview photo={image}/>}<strong>{name}</strong></div>
      <small>{groups.length ? note : source}</small>
      <Message error={rooms.error ?? rooms.more.error} loading={rooms.loading} retry={rooms.refresh}/>
      {groups.map(row=><button key={row.id} type="button" className="tm-button" onClick={()=>select(row.id)}>
        <Users size={18}/>{row.title} · {hints.get(row.id) ?? row.members.length+' '+t('thành viên')}
      </button>)}
      <More pending={rooms.more.pending} cursor={rooms.cursor} onMore={()=>void rooms.more.run(undefined)}/>
      {!rooms.loading && !rooms.error && !rooms.cursor && !groups.length &&
        <p>{t('Bạn chưa có phòng chat gắn với chuyến đi. Bạn vẫn có thể đề xuất địa điểm trong chuyến mình tham gia.')}</p>}
      <div className="tm-actions">
        <button type="button" className="tm-button" onClick={()=>setChoosingTrip(true)}>
          <MapPin size={18}/>{t('Chọn chuyến cho địa điểm này')}
        </button>
        {id && <SaveButton kind="place" id={id}/>}
      </div>
      <small className="tm-muted">{t('Khi chọn chuyến, chỉ địa điểm được thêm. Ảnh vẫn ở bài gốc.')}</small>
    </div>
  </Modal>;
}
