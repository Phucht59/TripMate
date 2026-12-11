import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

export function PrivatePhoto({ path, alt }: { path: string; alt: string }) {
  const generation = useSession(state => state.generation);
  const [image, setImage] = useState<{ source: string | null; generation: number; path: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let source = '';
    api<Blob>(path, { binary: true, signal: controller.signal }).then(blob => {
      if (!controller.signal.aborted) {
        source = URL.createObjectURL(blob);
        setImage({ source, generation, path });
      }
    }, () => {
      if (!controller.signal.aborted) setImage({ source: null, generation, path });
    });
    return () => { controller.abort(); if (source) URL.revokeObjectURL(source); };
  }, [path, generation]);
  if (image?.generation !== generation || image.path !== path) return <span className="tm-photo-status" role="status">Đang tải ảnh…</span>;
  return image.source ? <img src={image.source} alt={alt} loading="lazy" onError={() => setImage({ source: null, generation, path })} />
    : <span className="tm-photo-status" role="status">Ảnh không còn khả dụng.</span>;
}
