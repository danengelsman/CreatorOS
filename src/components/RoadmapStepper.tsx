import { motion } from 'motion/react';
import { Check, CaretRight, Sparkle } from '@phosphor-icons/react';

export interface RoadmapStep {
  id: string;
  title: string;
  description: string;
  phase: 'discover' | 'build' | 'monetize';
  // Compact variants for narrow surfaces (the shell's Roadmap side panel).
  // They live on the same step objects so the panel can never drift into a
  // second, hand-copied step list — it renders these fields when present
  // and falls back to the canonical title/description otherwise.
  shortTitle?: string;
  shortDescription?: string;
  // The step's task, in the First Dollar journey's shape (mission / why /
  // finish), for steps past the journey that have one. The journey module
  // stays the source for steps 1–3 (they are worked in the Today hero);
  // steps 4–8 are worked on the Roadmap page, which expands the current
  // step with this task. `finish` says how completion is known — for
  // evidence-based steps it is automatic, and the copy says so.
  task?: {
    mission: string;
    why: string;
    finish: string;
    // Answer-in-place fields, for tasks the user completes by writing
    // (today: offer). They mirror the journey steps' own question /
    // placeholder pair, so the Roadmap page's form reads exactly like
    // the Today hero's. Evidence-based tasks (audience) omit them —
    // there is nothing to write.
    question?: string;
    placeholder?: string;
  };
}

// The one roadmap step list, consumed by Home (Dashboard), the Roadmap
// route, and the shell's Roadmap side panel. Wording for the first three
// steps matches the First Dollar journey (src/firstDollarJourney.ts): the
// titles are identical, and each description is the journey mission's
// opening — the journey module keeps its richer per-step fields (why,
// next, question, placeholder) and stays the source for those.
export const ROADMAP_STEPS: RoadmapStep[] = [
  {
    id: 'direction',
    title: 'Choose a direction you can start with',
    description: 'Write down one skill, experience, or interest you could share with someone else.',
    shortTitle: 'Choose a direction',
    shortDescription: 'Write down one skill, experience, or interest you could share.',
    phase: 'discover',
  },
  {
    id: 'person',
    title: 'Name one person you can help',
    description: 'Describe a specific person and one problem they have related to your direction.',
    shortTitle: 'Name one person',
    shortDescription: 'Describe a specific person and one problem they have.',
    phase: 'discover',
  },
  {
    id: 'small_offer',
    title: 'Sketch a small way to help',
    description: 'Describe one small, concrete thing you could make or do for that person.',
    shortDescription: 'Describe one small, concrete thing you could make.',
    phase: 'build',
  },
  {
    id: 'brand',
    title: 'Build brand system',
    description: 'Visual identity, voice, and positioning for your channel.',
    phase: 'build',
  },
  {
    id: 'first_content',
    title: 'Create first content',
    description: 'Script, record, and publish your first piece.',
    phase: 'build',
  },
  {
    id: 'audience',
    title: 'Grow audience',
    description: 'Consistent publishing and engagement to build a following.',
    shortDescription: 'Consistent publishing and engagement.',
    phase: 'monetize',
    // Framework item 1, PR 2 (decision 4, approved 2026-12-15): the task
    // is consistency, and v1 proves it with publish evidence alone —
    // the step completes automatically at the second published project
    // (AUDIENCE_PUBLISH_TARGET in src/roadmapProgress.ts, where the
    // completion rule lives). No answer to write, nothing to self-report.
    task: {
      mission:
        'Publish your next piece in Studio and mark it published. Your first publish finished Create first content — this one starts turning a single video into a channel.',
      why: 'One piece is a start; a second piece is a pattern. Publishing again is what gives viewers — and YouTube — something to come back for.',
      finish:
        'This step completes on its own when your second project is marked published. There is no form to fill in.',
    },
  },
  {
    id: 'offer',
    title: 'Design your offer',
    description: 'Productize your expertise into a paid offer.',
    phase: 'monetize',
    // Framework item 1, PR 3: an answer-in-place task, worked on the
    // Roadmap page. It grows out of the journey's own small_offer
    // sketch (the page shows that answer above the form) and completes
    // when the description is saved to its own record
    // (src/roadmapOffer.ts) — the completion rule lives in
    // src/roadmapProgress.ts and reads the saved text itself. This is
    // deliberately only a described offer: the tracker and media kit
    // are Framework item 8, which attaches to the same record later.
    task: {
      mission:
        'Turn the small way to help you sketched in your starting plan into a described offer: what it is, who it is for, and what it costs or how someone gets it.',
      why: 'Content brings people to you; a described offer is what they can actually take up. Writing it down is also what your launch will point at — an offer that only exists as a rough idea cannot be linked, priced, or improved.',
      finish:
        'This step completes when you save your offer description below. You can edit it any time — editing never un-completes the step.',
      question: 'What is your offer — what is it, who is it for, and how does someone get it?',
      placeholder:
        'For example: A one-page meal plan for new cooks, $9 as a download from the link in my video descriptions…',
    },
  },
  {
    id: 'launch',
    title: 'Launch & iterate',
    description: 'First dollar to sustainable revenue.',
    phase: 'monetize',
    // Framework item 1, PR 4 (decision 5b, approved 2026-12-15): the
    // launch is an act, not an answer — ship a piece that carries the
    // offer. The completion rule lives in src/roadmapProgress.ts: the
    // described offer (PR 3) plus a project marked published after it
    // whose publish carried the user's self-report checkbox ("I put my
    // offer in this video's description"), snapshotted by the Mark as
    // Published write in Studio. The finish copy labels that report
    // as the user's own word — CreatorOS cannot check a YouTube
    // description, the same honesty pattern as Mark as Published
    // itself.
    task: {
      mission:
        'Publish your next piece in Studio with your offer in its YouTube description — the link or the words someone needs to take it up. When you mark the project published, check the box that says you put your offer in the description.',
      why: 'An offer nobody meets cannot earn anything. Putting it in front of the viewers a video already reaches is the launch — everything after this is improving a loop that is running.',
      finish:
        'This step completes when a project is marked published with the offer checkbox checked. That checkbox is your own report — CreatorOS cannot check YouTube descriptions, so your roadmap takes your word for it.',
    },
  },
];

export type RoadmapStepState = 'completed' | 'current' | 'future';

// The current-step rule used to live here as roadmapCurrentStepId. It
// moved to src/roadmapProgress.ts (deriveRoadmapProgress), which derives
// per-step state for all 8 steps from evidence — the old rule could only
// ever name the first five steps, so audience/offer/launch were
// unreachable. Every surface now derives from that one module.

interface RoadmapStepperProps {
  steps: RoadmapStep[];
  currentStepId: string;
  onStepClick: (stepId: string) => void;
  className?: string;
  // Per-step state from deriveRoadmapProgress (src/roadmapProgress.ts),
  // keyed by step id. When given, it wins over the positional derivation
  // below: evidence can mark a step completed out of position, and
  // first_content now completes on publish rather than on being passed.
  // When omitted, state falls back to index versus currentStepId, so
  // surfaces not yet wired to the progress model render as before.
  stepStates?: Partial<Record<string, RoadmapStepState>>;
  // When given, only these steps render as buttons; the rest render as
  // plain cards with no click affordance. The Roadmap page uses this for
  // the steps whose only "destination" is the page itself (AE-15);
  // surfaces where every step navigates somewhere real omit it.
  clickableStepIds?: string[];
}

const phaseColors = {
  discover: 'var(--accent)',
  build: '#8faa6e',
  monetize: '#d89b5c',
};

const phaseColorClasses: Record<string, { border: string; bg: string }> = {
  discover: { border: 'border-[var(--accent)]', bg: 'bg-[var(--accent)]' },
  build: { border: 'border-[#8faa6e]', bg: 'bg-[#8faa6e]' },
  monetize: { border: 'border-[#d89b5c]', bg: 'bg-[#d89b5c]' },
};

const phaseLabels = {
  discover: 'Get started',
  build: 'Create',
  monetize: 'First dollar',
};

export function RoadmapStepper({
  steps,
  currentStepId,
  onStepClick,
  className,
  clickableStepIds,
  stepStates,
}: RoadmapStepperProps) {
  const currentIndex = steps.findIndex((s) => s.id === currentStepId);

  return (
    <div className={`space-y-3 ${className || ''}`} role="list" aria-label="Creator roadmap">
      {steps.map((step, index) => {
        const derivedState = stepStates?.[step.id];
        const isCompleted = derivedState ? derivedState === 'completed' : index < currentIndex;
        const isCurrent = derivedState ? derivedState === 'current' : index === currentIndex;
        const isFuture = derivedState ? derivedState === 'future' : index > currentIndex;
        const color = phaseColors[step.phase];
        const colorClasses = phaseColorClasses[step.phase];

        const isClickable = !clickableStepIds || clickableStepIds.includes(step.id);
        const cardClassName = `
              relative group flex items-start gap-4 p-4 card-glass
              transition-all duration-300
              ${isCurrent ? 'accent-edge ring-1 ring-[var(--accent)]/30' : ''}
              ${isCompleted ? 'opacity-80' : ''}
              ${
                isClickable
                  ? isFuture
                    ? 'opacity-75 cursor-not-allowed'
                    : 'cursor-pointer hover:ring-1 hover:ring-white/10 focus-ring'
                  : isFuture
                    ? 'opacity-75'
                    : ''
              }
            `;
        const cardContent = (
          <>
            {/* Connection line + step indicator. The column is exactly as
                wide as the badge (w-10): it used to be w-1, so the 40px
                badge bled 36px into the text column and covered the start
                of every pill and title ("ISCOVER DIRECTION"). */}
            <div className="relative flex-shrink-0 w-10 h-full">
              {index < steps.length - 1 && (
                <motion.div
                  className="absolute top-8 left-1/2 -translate-x-1/2 w-0.5 h-full"
                  style={{
                    background: isCompleted
                      ? `linear-gradient(180deg, ${color} 0%, ${color} 100%)`
                      : 'var(--separator)',
                  }}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ delay: index * 0.08 + 0.2, type: 'spring', stiffness: 200 }}
                />
              )}

              {/* Step indicator */}
              <motion.div
                className={`
                  relative z-10 flex h-10 w-10 items-center justify-center rounded-full
                  border-2 transition-all duration-300
                  ${
                    isCompleted
                      ? `${colorClasses.bg} ${colorClasses.border}`
                      : isCurrent
                        ? `${colorClasses.border} bg-[var(--surface-2)]`
                        : 'border-[var(--separator)] bg-[var(--surface-2)]'
                  }
                `}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{
                  delay: index * 0.08 + 0.1,
                  type: 'spring',
                  stiffness: 300,
                  damping: 20,
                }}
              >
                {isCompleted ? (
                  <Check className="h-5 w-5 text-[var(--surface-1)]" weight="bold" />
                ) : isCurrent ? (
                  <motion.div
                    className={`h-4 w-4 rounded-full`}
                    style={{ background: color }}
                    initial={{ scale: 0 }}
                    animate={{ scale: [0, 1.2, 1] }}
                    transition={{ delay: 0.3, duration: 0.8, repeat: Infinity }}
                  />
                ) : (
                  <span className="text-micro text-[var(--label-tertiary)] font-bold">
                    {index + 1}
                  </span>
                )}
              </motion.div>
            </div>

            {/* Step content */}
            <div className="flex-1 min-w-0 pt-1">
              {/* Header row wraps: in the 320px Roadmap panel the phase
                  pill + "Current Focus" together are wider than the
                  content column (~159px min-content vs ~139-156px), so
                  on one line they pushed the card past the panel edge
                  and gave the panel a horizontal scrollbar. Wrapping
                  lets "Current Focus" drop to its own line instead. */}
              <div className="flex flex-wrap items-center gap-2 mb-1 min-w-0">
                <motion.span
                  className={`text-micro px-2 py-0.5 rounded-full font-medium min-w-0`}
                  style={{
                    background: `color-mix(in srgb, ${color} 15%, transparent)`,
                    color: color,
                  }}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.08 + 0.15 }}
                >
                  {phaseLabels[step.phase]}
                </motion.span>

                {isCurrent && (
                  <motion.div
                    className="flex items-center gap-1 text-micro font-medium min-w-0"
                    style={{ color: 'var(--accent)' }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 1, 0] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  >
                    <Sparkle className="h-3 w-3" weight="bold" />
                    Current Focus
                  </motion.div>
                )}
              </div>

              {/* Title wraps instead of truncating: `truncate` (nowrap)
                  made the whole step button's min-content width the full
                  title text (~490px), which forced /roadmap past a 390px
                  viewport. A two-line title reads fully on a phone. */}
              <h3
                className={`
                text-title font-semibold leading-snug transition-colors
                ${isFuture ? 'text-[var(--label-secondary)]' : 'text-[var(--label-primary)]'}
              `}
              >
                {step.title}
              </h3>

              {/* Future steps stay dimmed via the button's opacity-75, but
                  their text uses the secondary label (0.7) rather than the
                  tertiary label (0.4): 0.75 x 0.4 was near-invisible. */}
              <p className="text-caption mt-1 line-clamp-2 transition-colors text-[var(--label-secondary)]">
                {step.description}
              </p>
            </div>

            {/* Chevron / action */}
            <div className="flex-shrink-0 flex items-center pt-1">
              {isCompleted ? (
                <Check className="h-6 w-6" weight="bold" style={{ color }} />
              ) : !isFuture && isClickable ? (
                <CaretRight
                  className="h-5 w-5 text-[var(--label-tertiary)] transition-transform group-hover:translate-x-1"
                  weight="bold"
                />
              ) : (
                <div className="h-5 w-5" />
              )}
            </div>
          </>
        );

        return isClickable ? (
          <motion.button
            key={step.id}
            onClick={() => onStepClick(step.id)}
            disabled={isFuture}
            className={cardClassName}
            role="listitem"
            aria-current={isCurrent ? 'step' : undefined}
            aria-disabled={isFuture}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.08 }}
            whileTap={{ scale: 0.98 }}
          >
            {cardContent}
          </motion.button>
        ) : (
          <motion.div
            key={step.id}
            className={cardClassName}
            role="listitem"
            aria-current={isCurrent ? 'step' : undefined}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.08 }}
          >
            {cardContent}
          </motion.div>
        );
      })}
    </div>
  );
}
