import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

export function PrivatePhoto({ path, alt }: { path: string; alt: string }) {
  const generation = useSession(state => state.generation);
  const [image, setImage] = useState<{ source: string; generation: number; path: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let source = '';
    api<Blob>(path, { binary: true, signal: controller.signal }).then(blob => {
      if (!controller.signal.aborted) {
        source = URL.createObjectURL(blob);
        setImage({ source, generation, path });
      }
    }, () => {});
    return () => { controller.abort(); if (source) URL.revokeObjectURL(source); };
  }, [path, generation]);
  return image?.generation === generation && image.path === path
    ? <img src={image.source} alt={alt} loading="lazy" /> : null;
}
