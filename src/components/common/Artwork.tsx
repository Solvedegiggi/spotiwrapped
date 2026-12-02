import { useEffect, useRef, useState } from 'react';
import { resolveArtwork, type ResolvedArtwork } from '../../services/artworkService';
import { generateGradient } from '../../utils/format';

interface ArtworkProps {
  trackUri: string | null | undefined;
  seed: string;
  initials: string;
  className?: string;
  shape?: 'square' | 'circle';
  resolution?: 'thumb' | 'hd';
}

export function Artwork({
  trackUri,
  seed,
  initials,
  className = 'w-10 h-10',
  shape = 'square',
  resolution = 'thumb',
}: ArtworkProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [resolved, setResolved] = useState<ResolvedArtwork | null>(null);
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setResolved(null);
    setImgSrc(null);
    setFailed(false);

    if (!trackUri || trackUri.startsWith('local:')) return;

    const el = containerRef.current;
    if (!el) return;

    let cancelled = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          void resolveArtwork(trackUri).then((res) => {
            if (!cancelled && res) {
              setResolved(res);
              setImgSrc(resolution === 'hd' ? res.hdUrl : res.thumbUrl);
            }
          });
        }
      },
      { rootMargin: '200px' }
    );

    observer.observe(el);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [trackUri, resolution]);

  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-md';

  return (
    <div
      ref={containerRef}
      className={`relative shrink-0 overflow-hidden bg-bg-tertiary ${shapeClass} ${className}`}
    >
      <div
        className="flex h-full w-full items-center justify-center text-[0.65rem] font-bold tracking-wide text-white/75 uppercase select-none"
        style={{ background: generateGradient(seed) }}
      >
        {initials}
      </div>
      {imgSrc && !failed && (
        <img
          src={imgSrc}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => {
            if (resolved && imgSrc !== resolved.fallbackUrl) {
              setImgSrc(resolved.fallbackUrl);
            } else {
              setFailed(true);
            }
          }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  );
}
