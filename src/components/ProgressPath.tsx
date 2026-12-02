import { motion } from 'motion/react';

interface ProgressPathProps {
  currentStep: number;
  totalSteps: number;
  /** Display names for the nodes, in order. Falls back to "Step N" for any
   * node without a supplied label. */
  stepLabels?: string[];
  className?: string;
}

export function ProgressPath({
  currentStep,
  totalSteps,
  stepLabels,
  className,
}: ProgressPathProps) {
  const progress = currentStep / totalSteps;

  return (
    <div className={`relative w-full h-24 ${className || ''}`}>
      {/* Ambient glow background */}
      <div className="absolute inset-0 bg-gradient-to-r from-[var(--accent-soft)] via-transparent to-transparent opacity-30 blur-2xl" />

      {/* Mountain silhouette layers */}
      <svg
        className="absolute bottom-0 left-0 right-0 h-20 w-full"
        viewBox="0 0 400 80"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mountain-gradient-1" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="var(--surface-3)" />
            <stop offset="100%" stopColor="var(--surface-2)" />
          </linearGradient>
          <linearGradient id="mountain-gradient-2" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="var(--surface-2)" />
            <stop offset="100%" stopColor="var(--surface-1)" />
          </linearGradient>
          <linearGradient id="path-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.6" />
            <stop offset="50%" stopColor="var(--accent)" stopOpacity="0.3" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.1" />
          </linearGradient>
        </defs>

        {/* Back mountain layer */}
        <path
          d="M0,80 L0,50 Q50,20 100,35 T200,25 T300,40 T400,55 L400,80 Z"
          fill="url(#mountain-gradient-1)"
          opacity="0.6"
        />

        {/* Mid mountain layer */}
        <path
          d="M0,80 L0,60 Q60,30 120,40 T240,35 T360,45 L400,80 Z"
          fill="url(#mountain-gradient-2)"
          opacity="0.8"
        />

        {/* Foreground mountain - darker */}
        <path d="M0,80 L0,70 Q80,45 150,55 T300,50 L400,80 Z" fill="var(--surface-1)" />

        {/* Illuminated path winding through mountains */}
        <path
          d="M20,75 Q80,55 140,50 T280,40 T380,35"
          stroke="url(#path-gradient)"
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="drop-shadow(0 0 8px rgba(244, 162, 97, 0.4))"
        />

        {/* Progress indicator along path */}
        <motion.circle
          cx={20 + progress * 360}
          cy={75 - progress * 40}
          r={6}
          fill="var(--accent)"
          className="accent-glow"
          style={{ filter: 'drop-shadow(0 0 12px rgba(244, 162, 97, 0.6))' }}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.3, type: 'spring', stiffness: 200, damping: 15 }}
        />

        {/* Step markers along path */}
        {Array.from({ length: totalSteps }, (_, i) => {
          const stepProgress = (i + 1) / totalSteps;
          const isCompleted = i < currentStep;
          const isCurrent = i === currentStep - 1;
          return (
            <motion.circle
              key={i}
              cx={20 + stepProgress * 360}
              cy={75 - stepProgress * 40}
              r={isCurrent ? 5 : 4}
              // Completed markers are hollow — dark fill with an accent
              // ring — matching the completed-step language of the Studio
              // workflow row (dark disc + stage-color ring + icon). The
              // current (frontier) marker keeps its filled accent
              // treatment. At r=4 (~8px on screen) a checkmark inside the
              // marker would not render legibly, so the ring alone
              // carries the completed state here.
              fill={isCurrent ? 'var(--accent)' : 'var(--surface-2)'}
              stroke={isCurrent ? 'none' : isCompleted ? 'var(--accent)' : 'var(--separator)'}
              strokeWidth={1.5}
              className={isCurrent ? 'accent-glow' : ''}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.1 * i + 0.2, type: 'spring', stiffness: 200, damping: 15 }}
            />
          );
        })}
      </svg>

      {/* Step labels — each label is anchored to its step marker. The SVG
          stretches to the full container width (preserveAspectRatio="none"),
          so a marker at viewBox x = 20 + stepProgress * 360 renders at
          (20 + stepProgress * 360) / 400 of the container width. Positioning
          each label at that same fraction and centering it on the point keeps
          label and dot aligned at any width.
          Edge guard: the last marker sits at 95% of the width, so a centered
          label (~84px wide for the current set, half ≈ 42px) would run past
          the hero card's edge at phone widths and get clipped by the card's
          overflow-hidden. The clamp lets the label use the card's 24px
          padding but pulls its center back once it would come within ~2px
          of the card edge: cap = 42 (half label) − 24 (card padding) + 1 ≈
          19px. It only engages below ~375px container width; at desktop
          widths the label stays exactly centered on its dot. */}
      <div className="absolute inset-x-0 bottom-1">
        {Array.from({ length: totalSteps }, (_, i) => {
          const stepProgress = (i + 1) / totalSteps;
          const isCompleted = i < currentStep;
          const isCurrent = i === currentStep - 1;
          const markerXPercent = ((20 + stepProgress * 360) / 400) * 100;
          return (
            <span
              key={i}
              className="absolute top-0 -translate-x-1/2"
              style={{ left: `clamp(19px, ${markerXPercent}%, calc(100% - 19px))` }}
            >
              <motion.span
                className={`block text-micro text-center whitespace-nowrap ${
                  isCurrent
                    ? 'text-[var(--accent)] font-semibold'
                    : isCompleted
                      ? 'text-[var(--label-secondary)]'
                      : 'text-[var(--label-tertiary)]'
                }`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 * i + 0.4 }}
              >
                {stepLabels?.[i] ?? `Step ${i + 1}`}
              </motion.span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
