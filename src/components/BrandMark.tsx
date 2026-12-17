import React, { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';

interface BrandMarkProps {
  logoUrl: string;
  cafeName: string;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandMark({ logoUrl, cafeName, size = 'md' }: BrandMarkProps) {
  const [imgError, setImgError] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-9 h-9 rounded-lg'
      : size === 'lg'
        ? 'w-20 h-20 rounded-2xl'
        : 'w-11 h-11 rounded-xl';

  if (!logoUrl || imgError) {
    return (
      <div
        className={`${dims} bg-[#0B172A] border border-[#C99A3B]/40 text-[#D4AF37] flex items-center justify-center shrink-0`}
        aria-label={cafeName}
      >
        <UtensilsCrossed className={size === 'lg' ? 'w-9 h-9' : size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'} />
      </div>
    );
  }

  return (
    <img
      src={logoUrl}
      alt={cafeName}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`${dims} object-cover border border-[#C99A3B]/40 shrink-0 bg-[#0B172A]`}
    />
  );
}

interface DishImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function DishImage({ src, alt, className = 'w-full h-full object-cover' }: DishImageProps) {
  const [broken, setBroken] = useState(false);

  if (!src || broken) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#0B172A] via-[#132645] to-[#1D3557] flex flex-col items-center justify-center p-3 text-center">
        <UtensilsCrossed className="w-7 h-7 text-[#D4AF37] mb-1.5 opacity-80" />
        <span className="text-[11px] font-medium text-[#F5EFE6]/80 line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className={className}
    />
  );
}
