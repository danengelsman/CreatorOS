import React from 'react';
import { cn } from '../lib/utils';

export type BrandIconVariant =
  | 'signature'
  | 'flat'
  | 'white'
  | 'black'
  | 'copper'
  | 'glacier'
  | 'glyph';

interface BrandIconProps {
  className?: string;
  size?: number;
  glow?: boolean;
  strokeWidth?: number;
  /**
   * 'flat' (default) renders the supplied Copper Glacier mark artwork.
   * 'glyph' renders the legacy currentColor stroke glyph — reserved for
   * functional UI-icon placements (score badges, button glyphs, feature
   * tiles) whose tint is driven by the surrounding text color.
   */
  variant?: BrandIconVariant;
  alt?: string;
}

export default function BrandIcon({
  className,
  size = 24,
  glow = false,
  strokeWidth = 1.5,
  variant = 'flat',
  alt = '',
}: BrandIconProps) {
  if (variant === 'glyph') {
    return (
      <div className="relative flex items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={cn('relative z-10', className)}
          aria-hidden={alt === '' ? true : undefined}
          role={alt === '' ? undefined : 'img'}
          aria-label={alt === '' ? undefined : alt}
        >
          <path
            d="M20 4L34 11V29L20 36L6 29V11L20 4Z"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path
            d="M14 26L26 14M19 14H26V21"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {glow && (
          <div className="absolute inset-0 bg-current opacity-20 blur-[8px] rounded-full animate-pulse" />
        )}
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-center">
      <img
        src={`/brand/logos/creatoros-mark-${variant}.svg`}
        width={size}
        height={size}
        alt={alt}
        className={cn('relative z-10', className)}
        style={{
          objectFit: 'contain',
          ...(glow ? { filter: 'drop-shadow(0 0 5px rgba(156, 115, 88, 0.35))' } : {}),
        }}
      />
      {glow && (
        <div className="absolute inset-0 bg-[var(--brand-copper)] opacity-20 blur-[8px] rounded-full animate-pulse" />
      )}
    </div>
  );
}
