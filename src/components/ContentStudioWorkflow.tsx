import { motion } from 'motion/react';
import { Pen, ArrowUpRight, Sparkle, Check } from '@phosphor-icons/react';

interface WorkflowStage {
  id: 'ideas' | 'drafts' | 'published';
  label: string;
  icon: React.ReactNode;
  count: number;
  color: string;
  description: string;
}

interface ContentStudioWorkflowProps {
  stages: WorkflowStage[];
  activeStage: string;
  onStageChange: (stageId: string) => void;
  className?: string;
  /**
   * Compact rendering for the narrow (280px) side panel: smaller stage
   * circles, no per-stage description line. The full pipeline (80px
   * circles + 96px labels) is 280px+ wide and overflows the panel,
   * clipping the Published circle and truncating every label.
   */
  compact?: boolean;
}

const stageConfig: Record<string, WorkflowStage> = {
  ideas: {
    id: 'ideas',
    label: 'Ideas',
    icon: <Sparkle className="h-5 w-5" weight="bold" />,
    count: 0,
    color: 'var(--accent)',
    description: 'Capture & refine concepts',
  },
  drafts: {
    id: 'drafts',
    label: 'Drafts',
    icon: <Pen className="h-5 w-5" weight="bold" />,
    count: 0,
    color: '#8faa6e',
    description: 'Write & polish content',
  },
  published: {
    id: 'published',
    label: 'Published',
    icon: <ArrowUpRight className="h-5 w-5" weight="bold" />,
    count: 0,
    color: '#d89b5c',
    description: 'Live & performing',
  },
};

const stageColorClasses: Record<string, { border: string; text: string }> = {
  ideas: {
    border: 'border-[var(--accent)]',
    text: 'text-[var(--accent)]',
  },
  drafts: { border: 'border-[#8faa6e]', text: 'text-[#8faa6e]' },
  published: { border: 'border-[#d89b5c]', text: 'text-[#d89b5c]' },
};

export function ContentStudioWorkflow({
  stages,
  activeStage,
  onStageChange,
  className,
  compact = false,
}: ContentStudioWorkflowProps) {
  const stageOrder = ['ideas', 'drafts', 'published'];

  return (
    <div className={`space-y-4 ${className || ''}`}>
      {/* Visual workflow pipeline */}
      <div className="relative">
        {/* Connecting pipeline */}
        <div
          className={`absolute ${compact ? 'top-7 left-14 right-14' : 'top-10 left-20 right-20'} h-1 bg-[var(--separator)]`}
          aria-hidden="true"
        >
          <motion.div
            className="absolute top-0 left-0 h-full rounded-full"
            style={{ background: 'linear-gradient(90deg, var(--accent), #8faa6e, #d89b5c)' }}
            initial={{ width: 0 }}
            animate={{ width: `${(stageOrder.indexOf(activeStage) / 2) * 100}%` }}
            transition={{ type: 'spring', stiffness: 100, damping: 15, delay: 0.2 }}
          />
        </div>

        {/* Stage nodes */}
        <div className={`relative flex items-center justify-between ${compact ? 'px-2' : 'px-5'}`}>
          {stageOrder.map((stageId, index) => {
            const stage = stageConfig[stageId];
            const isActive = stageId === activeStage;
            const isCompleted = stageOrder.indexOf(activeStage) > index;
            const showCount = stages.find((s) => s.id === stageId)?.count || 0;

            return (
              <motion.button
                key={stageId}
                onClick={() => onStageChange(stageId)}
                className={`
                  relative flex flex-col items-center gap-2
                  ${isActive ? 'scale-105 z-10' : ''}
                  ${isCompleted ? 'opacity-80' : ''}
                  focus-ring
                `}
                aria-current={isActive ? 'step' : undefined}
                aria-label={`${stage.label} stage${showCount > 0 ? `, ${showCount} items` : ''}`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                whileTap={{ scale: 0.95 }}
              >
                {/* Stage circle */}
                <motion.div
                  className={`
                    relative flex ${compact ? 'h-14 w-14' : 'h-20 w-20'} items-center justify-center rounded-2xl
                    border-2 transition-all duration-300
                    ${
                      isActive
                        ? `${stageColorClasses[stageId].border} bg-[var(--surface-2)] accent-glow`
                        : isCompleted
                          ? `${stageColorClasses[stageId].border} bg-[var(--surface-2)]`
                          : 'border-[var(--separator)] bg-[var(--surface-2)]'
                    }
                  `}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{
                    delay: index * 0.1 + 0.1,
                    type: 'spring',
                    stiffness: 300,
                    damping: 20,
                  }}
                >
                  <motion.span
                    className={
                      isCompleted ? stageColorClasses[stageId].text : 'text-[var(--surface-1)]'
                    }
                    initial={{ scale: 0, rotate: -90 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{
                      delay: index * 0.1 + 0.2,
                      type: 'spring',
                      stiffness: 300,
                      damping: 20,
                    }}
                  >
                    {isCompleted ? <Check className="h-8 w-8" weight="bold" /> : stage.icon}
                  </motion.span>

                  {/* Count badge */}
                  {showCount > 0 && (
                    <motion.span
                      className="absolute -top-2 -right-2 flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold"
                      style={{ background: stage.color, color: 'var(--surface-1)' }}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{
                        delay: index * 0.1 + 0.3,
                        type: 'spring',
                        stiffness: 300,
                        damping: 20,
                      }}
                    >
                      {showCount > 9 ? '9+' : showCount}
                    </motion.span>
                  )}

                  {/* Active pulse */}
                  {isActive && (
                    <motion.div
                      className="absolute inset-0 rounded-2xl"
                      style={{
                        border: `2px solid ${stage.color}`,
                        boxShadow: `0 0 20px ${stage.color}40`,
                      }}
                      animate={{ scale: [1, 1.15, 1], opacity: [0.6, 0.2, 0.6] }}
                      transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  )}
                </motion.div>

                {/* Stage label */}
                <div className={`text-center ${compact ? 'w-16' : 'w-28'}`}>
                  <motion.h4
                    className={`
                      text-caption font-semibold truncate transition-colors
                      ${isActive || isCompleted ? 'text-[var(--label-primary)]' : 'text-[var(--label-tertiary)]'}
                    `}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 + 0.15 }}
                  >
                    {stage.label}
                  </motion.h4>
                  {/* Descriptions wrap to two lines instead of truncating
                      mid-word ("CAPTURE & RE…"). Compact panels omit them
                      entirely to keep the narrow panel to one line per
                      stage. */}
                  {!compact && (
                    <motion.p
                      className={`
                      text-micro line-clamp-2 leading-tight transition-colors mt-0.5
                      ${isActive ? `${stageColorClasses[stageId].text}` : 'text-[var(--label-tertiary)]'}
                    `}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: index * 0.1 + 0.2 }}
                    >
                      {stage.description}
                    </motion.p>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* No placeholder "stage content" card below the stepper: it never
          showed real project data and, on the Studio page, sat directly
          above the real project column where the two could contradict
          (navigation audit F2). The stepper itself is the whole surface;
          the real stage content is the project list it selects. */}
    </div>
  );
}
