import React from 'react';
import { motion } from 'motion/react';
import BrandLockup from './BrandLockup';

export default function LoadingScreen() {
  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex flex-col items-center justify-center relative overflow-hidden">
      {/* Background Atmosphere */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full blur-[120px] animate-pulse"
          style={{ backgroundColor: 'color-mix(in srgb, var(--accent) 10%, transparent)' }}
        />
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full blur-[100px] animate-pulse"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--system-green) 5%, transparent)',
            animationDelay: '1s',
          }}
        />
      </div>

      <div className="relative z-10 text-center">
        <h1 className="mb-4 flex justify-center">
          <BrandLockup stacked width={160} />
        </h1>
        <div className="flex items-center justify-center gap-2">
          <div className="w-1 h-1 rounded-full bg-[var(--accent)] animate-pulse" />
          <span className="text-[10px] font-black text-[var(--label-tertiary)] tracking-[0.3em] uppercase">
            Opening your workspace
          </span>
        </div>
      </div>

      {/* Progress Bar (Decorative) */}
      <div className="absolute bottom-12 left-1/2 -translate-x-1/2 w-48 h-[1px] bg-[var(--separator)] overflow-hidden">
        <motion.div
          animate={{
            left: ['-100%', '100%'],
          }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="absolute inset-0 bg-gradient-to-r from-transparent via-[var(--accent)] to-transparent"
        />
      </div>
    </div>
  );
}
