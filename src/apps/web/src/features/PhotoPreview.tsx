import { useEffect, useRef } from 'react';

export function PhotoPreview({ file, alt }: { file: File; alt?: string }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const src = URL.createObjectURL(file);
    if (image.current) image.current.src = src;
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return <img decoding="async" loading="lazy" ref={image} alt={alt ?? file.name} />;
}
