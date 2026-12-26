import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookmarkCheck, ChevronRight } from 'lucide-react';
import { useViewportSpace } from '@/lib/useViewportSpace';
import { useTranslate } from '@/lib/language';
import { observeSaveChanges } from '@/lib/useSharedAction';

// Only confirm an observed write on this surface. Never cache post titles or thumbnails.
export function SavedNotice({ generation }: { generation: number }) {
  const t = useTranslate();
  const [notice, setNotice] = useState<{path:string}>();
  const region = useRef<HTMLDivElement>(null);
  useViewportSpace(region, !!notice);
  const [held, setHeld] = useState(false);
  const [focused, setFocused] = useState(false);
  const pending = useRef(new Set<string>());
  useEffect(() => observeSaveChanges(change => {
    if (change.generation !== generation) return;
    if (change.status === 'pending') {
      pending.current.add(change.path);
      setNotice(undefined);
      setHeld(false);
      setFocused(false);
    } else if (pending.current.delete(change.path) && change.status === 'saved' && !document.querySelector('dialog[open]')) {
      setNotice({path:change.path});
    }
  }), [generation]);
  // A modal removes the background status from the accessibility tree.
  // Retire the completed message so Escape cannot announce it a second time.
  useEffect(() => {
    if (!notice) return;
    const dismiss = (event: FocusEvent) => {
      if (event.target instanceof Element && event.target.closest('dialog[open]')) setNotice(undefined);
    };
    if (document.querySelector('dialog[open]')) setNotice(undefined);
    document.addEventListener('focusin', dismiss, true);
    return () => document.removeEventListener('focusin', dismiss, true);
  }, [notice]);
  useEffect(() => {
    if (!notice || held || focused) return;
    const timer = window.setTimeout(()=>setNotice(undefined), 4500);
    return ()=>window.clearTimeout(timer);
  }, [notice, held, focused]);
  return <div ref={region} className="tm-saved-notice" role="status">
    {notice && <Link to="/saved" onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
      onPointerEnter={event=>{if(event.pointerType==='mouse')setHeld(true);}} onPointerLeave={()=>setHeld(false)}>
      <BookmarkCheck size={19}/>{t('Đã lưu vào thư viện')}<ChevronRight size={17}/>
    </Link>}
  </div>;
}
