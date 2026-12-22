import React, { useEffect, useRef, useState } from 'react';

export interface SmartVideoProps {
  src: string;
  poster: string;
  width: number;
  height: number;
  className?: string;
  ariaLabel?: string;
  loop?: boolean;
}

export const SmartVideo: React.FC<SmartVideoProps> = ({
  src,
  poster,
  width,
  height,
  className = '',
  ariaLabel,
  loop = true,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const saveData =
      typeof navigator !== 'undefined' &&
      Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActivated(true);
            if (!prefersReducedMotion && !saveData) {
              void el.play().catch(() => {
                // Autoplay may be blocked by browser policy
              });
            }
          } else {
            el.pause();
          }
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <video
      ref={videoRef}
      src={activated ? src : undefined}
      poster={poster}
      width={width}
      height={height}
      preload="none"
      muted
      playsInline
      loop={loop}
      controls={activated}
      aria-label={ariaLabel}
      className={className}
    />
  );
};
