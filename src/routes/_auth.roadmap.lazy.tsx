import { createLazyFileRoute, Link, useNavigate } from '@tanstack/react-router';
import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useWorkspaceStore, selectBrand, selectProjects } from '@/store/workspaceStore';
import { ensureFirstDollarJourney, watchFirstDollarJourney } from '@/services/firstDollarJourney';
import { type FirstDollarJourney } from '@/firstDollarJourney';
import { watchRoadmapOffer, saveRoadmapOffer } from '@/services/roadmapOffer';
import { OFFER_DESCRIPTION_MAX_LENGTH, type RoadmapOffer } from '@/roadmapOffer';
import LayoutShell from '@/components/LayoutShell';
import { RoadmapStepper, ROADMAP_STEPS } from '@/components/RoadmapStepper';
import { deriveRoadmapProgress, AUDIENCE_PUBLISH_TARGET } from '@/roadmapProgress';
import {
  countProjectsByWorkflowStage,
  hasOfferLaunchPublish,
} from '@/components/studio/studioHubHelpers';
import { motion } from 'motion/react';
import { ArrowRight, Sparkle, Check, PencilSimple } from '@phosphor-icons/react';

export const Route = createLazyFileRoute('/_auth/roadmap')({
  component: RoadmapPage,
});

function RoadmapPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const state = useWorkspaceStore();
  const token = auth.workspaceToken?.uid === auth.user?.uid ? auth.workspaceToken : null;
  const brand = selectBrand(state, token);
  const projects = selectProjects(state, token);

  const [firstDollar, setFirstDollar] = useState<FirstDollarJourney | null>(null);
  const [offerRecord, setOfferRecord] = useState<RoadmapOffer | null>(null);
  const [offerDraft, setOfferDraft] = useState('');
  const [offerBusy, setOfferBusy] = useState(false);
  const [offerError, setOfferError] = useState('');
  // Editing from the saved-offer card (the state the step lands in
  // once it completes): the card swaps its read-only text for the same
  // editor the task panel uses, so the description stays changeable
  // after the first save — fixing a typo or updating a price.
  const [offerEditing, setOfferEditing] = useState(false);

  // Current step comes from the saved First Dollar journey — same rule as
  // Home, so the two pages never disagree about where you are.
  useEffect(() => {
    if (!auth.user?.uid) return;
    let active = true;
    let unsubscribe = () => {};
    ensureFirstDollarJourney(auth.user.uid)
      .then((result) => {
        if (!active) return;
        setFirstDollar(result);
        unsubscribe = watchFirstDollarJourney(
          auth.user.uid,
          (updated) => {
            if (active) setFirstDollar(updated);
          },
          (error) => {
            console.warn('Could not sync your First Dollar path:', error);
          },
        );
      })
      .catch((error) => {
        console.warn('Could not load your First Dollar path:', error);
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth.user?.uid]);

  // The saved offer description (Framework item 1, PR 3): watched, not
  // ensured — the record is created by the first save, so its existence
  // is itself the offer step's completion evidence. Same account fence
  // as the journey watch above.
  useEffect(() => {
    if (!auth.user?.uid) return;
    let active = true;
    const unsubscribe = watchRoadmapOffer(
      auth.user.uid,
      (updated) => {
        if (active) setOfferRecord(updated);
      },
      (error) => {
        console.warn('Could not sync your offer:', error);
      },
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth.user?.uid]);

  // Keep the form in sync with the saved description (first load, a
  // save's echo, another tab) — the same draft-sync shape the Today
  // hero uses for journey answers.
  const savedOfferText = offerRecord?.description ?? '';
  useEffect(() => {
    setOfferDraft(savedOfferText);
  }, [savedOfferText]);

  const saveOffer = async (onSaved?: () => void) => {
    if (!auth.user?.uid || offerBusy) return;
    setOfferBusy(true);
    setOfferError('');
    try {
      const saved = await saveRoadmapOffer(auth.user.uid, offerDraft);
      setOfferRecord(saved);
      setOfferDraft(saved.description);
      onSaved?.();
    } catch (error) {
      setOfferError(
        error instanceof Error ? error.message : 'Your offer could not be saved. Try again.',
      );
    } finally {
      setOfferBusy(false);
    }
  };

  // Roadmap steps come from the one shared ROADMAP_STEPS list (also used
  // by Home and the shell panel), so every surface shows the same path
  // with the same wording.
  const journeySteps = ROADMAP_STEPS;

  // Per-step state comes from the one progress model (src/roadmapProgress.ts),
  // shared with Home and the shell panel, so every surface agrees about
  // where the user is. Steps past the First Dollar journey complete from
  // evidence — a saved brand, a project marked published — read through
  // the shared stage counts, the same helper the Studio page counts with
  // (an exact status === 'draft' test here used to miss every real
  // project, which is created with status 'Draft').
  //
  // This page used to add its own fallback on top of the shared rule for
  // accounts with no journey record yet (place them at first_content or
  // brand by draft/brand state). That asymmetry is removed, deliberately:
  // the progress model already reads brand/publish evidence whether or
  // not a journey record exists, so a no-record account sees those steps
  // checked and starts at direction — identically on all three surfaces.
  const stageCounts = countProjectsByWorkflowStage(projects);
  const progress = deriveRoadmapProgress({
    journey: firstDollar,
    hasBrand: !!brand,
    stageCounts,
    publishedCount: stageCounts.published,
    savedOffer: offerRecord?.description ?? null,
    // PR 4: launch's publish evidence comes from the same project
    // list — a published project carrying the offer self-report
    // snapshot (see hasOfferLaunchPublish in studioHubHelpers).
    publishedWithOffer: hasOfferLaunchPublish(projects),
  });
  const currentStepId = progress.currentStepId;
  const stepStates = Object.fromEntries(progress.steps.map((s) => [s.stepId, s.state]));

  const handleStepClick = (stepId: string) => {
    if (stepId === 'brand') void navigate({ to: '/brand' });
    else if (stepId === 'first_content') void navigate({ to: '/studio' });
    // Audience's work happens in Studio too: the step is publishing
    // again, and its task panel below explains what finishing it takes.
    else if (stepId === 'audience') void navigate({ to: '/studio' });
    // Offer's work happens here, in the task panel below (PR 3) — its
    // old /studio target was a placeholder for a destination that did
    // not exist yet. It now falls through to /roadmap like the other
    // steps whose work is this page, and renders as a plain card.
    // Launch's work is publishing in Studio too (PR 4): the piece that
    // carries the offer is marked published there, checkbox and all.
    else if (stepId === 'launch') void navigate({ to: '/studio' });
    else void navigate({ to: '/roadmap' });
  };

  // The current step's task (Framework item 1, PRs 2–3): steps past the
  // First Dollar journey that carry task content (audience, offer) are
  // worked here, on the Roadmap page — the Today hero stays journey-only
  // (decision 3). Steps 1–3 have no `task` on their step objects (the
  // journey module owns their richer fields), so this panel simply does
  // not render while one of them is current.
  const currentStep = journeySteps.find((s) => s.id === currentStepId);

  // The offer editor, shared by the two places it can appear: the
  // current-step task panel (the first save, which completes the step)
  // and the saved-offer card below (every later edit, once the step has
  // completed and the panel belongs to launch). One form, one save
  // path — the card's edit mode only adds a Cancel that puts the draft
  // back to the saved text without saving.
  const offerTask = journeySteps.find((s) => s.id === 'offer')?.task;
  const startOfferEdit = () => {
    setOfferDraft(savedOfferText);
    setOfferError('');
    setOfferEditing(true);
  };
  const cancelOfferEdit = () => {
    setOfferDraft(savedOfferText);
    setOfferError('');
    setOfferEditing(false);
  };
  const renderOfferEditor = (options: { showSketch: boolean; onCancel?: () => void }) => (
    <div className="mt-4 space-y-4">
      {options.showSketch && firstDollar?.answers.small_offer && (
        <p className="text-caption text-[var(--label-secondary)]">
          You sketched:{' '}
          <span className="text-[var(--label-primary)]">{firstDollar.answers.small_offer}</span>
        </p>
      )}
      <label
        htmlFor="roadmap-offer"
        className="block text-caption font-semibold text-[var(--label-primary)]"
      >
        {offerTask?.question}
      </label>
      <textarea
        id="roadmap-offer"
        value={offerDraft}
        onChange={(event) => setOfferDraft(event.target.value)}
        maxLength={OFFER_DESCRIPTION_MAX_LENGTH}
        rows={4}
        placeholder={offerTask?.placeholder}
        className="ios-input resize-y focus-ring"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={
            offerBusy ||
            offerDraft.trim().length < 3 ||
            offerDraft.trim() === (offerRecord?.description ?? '')
          }
          onClick={() =>
            void saveOffer(options.onCancel ? () => setOfferEditing(false) : undefined)
          }
          className="ios-button ios-button-filled"
        >
          {offerBusy ? 'Saving…' : offerRecord ? 'Save changes' : 'Save your offer'}
        </button>
        {options.onCancel && (
          <button
            type="button"
            disabled={offerBusy}
            onClick={options.onCancel}
            className="ios-button ios-button-gray"
          >
            Cancel
          </button>
        )}
        {offerRecord && !options.onCancel && offerDraft.trim() === offerRecord.description && (
          <span className="text-caption text-[var(--system-green)]">
            Offer saved — step complete
          </span>
        )}
      </div>
      {offerError && (
        <p role="alert" className="text-caption text-[var(--system-red)]">
          {offerError}
        </p>
      )}
    </div>
  );

  return (
    <LayoutShell user={auth.user}>
      <div className="max-w-4xl mx-auto px-4 py-6 lg:px-8 space-y-8">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4"
        >
          <div>
            <p className="text-micro font-semibold uppercase tracking-wider text-[var(--accent)]">
              Your Creator Roadmap
            </p>
            <h1 className="mt-2 text-display">From First Post to First Dollar</h1>
            <p className="mt-2 text-body text-[var(--label-secondary)] max-w-2xl">
              A clear progression from identifying your focus to creating content and developing a
              monetization offer.
            </p>
          </div>
          <Link to="/dashboard" className="ios-button ios-button-tinted gap-2 shrink-0">
            <ArrowRight size={16} weight="bold" />
            Back to Today
          </Link>
        </motion.header>

        {/* Progress Overview Card */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="card-hero p-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex-1">
              <div className="flex items-center gap-2 text-micro font-semibold text-[var(--accent)] mb-2">
                <Sparkle className="h-4 w-4" weight="bold" />
                Journey Progress
              </div>
              <p className="text-headline">Step toward your first dollar</p>
              <p className="mt-1 text-caption text-[var(--label-secondary)]">
                Each step builds on the last. Complete them in order to build a sustainable creator
                business.
              </p>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <div className="relative w-20 h-20 flex-shrink-0">
                <svg className="w-full h-full -rotate-90">
                  <circle
                    cx="50%"
                    cy="50%"
                    r="38%"
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="6"
                  />
                  <motion.circle
                    cx="50%"
                    cy="50%"
                    r="38%"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="6"
                    strokeDasharray="239%"
                    initial={{ strokeDashoffset: '239%' }}
                    animate={{
                      // The ring counts completed steps, from the same
                      // progress model as the stepper — it used to count
                      // the current step's position, which read 8/8 as
                      // soon as launch became current, before launch was
                      // done. Now 8/8 means the end state below.
                      strokeDashoffset: `${239 - (239 * progress.completedCount) / journeySteps.length}%`,
                    }}
                    strokeLinecap="round"
                    transition={{ duration: 1, delay: 0.3, type: 'spring', stiffness: 100 }}
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center font-mono text-xl font-bold text-[var(--label-primary)]">
                  {progress.completedCount} / {journeySteps.length}
                </span>
              </div>
            </div>
          </div>
        </motion.section>

        {/* Roadmap — ONE stepper with all 8 steps, as Home and the shell
            panel render it. This page used to render three steppers, one
            per phase with only that phase's steps; a stepper derives
            completed/current/future from the step list it is given, so a
            phase not containing the current step rendered every step as
            future/disabled — including phases the user had already
            completed. The phase headings went with the split: every step
            card already carries its phase pill (Get started / Create /
            First dollar), so the headings only repeated what the single
            stepper shows. */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* Backfill honesty (Framework item 1, decision 7): steps past
              the First Dollar journey are checked from evidence — work
              done in Brand Kit or Studio, possibly before this roadmap
              could show it — so say so in one line whenever any of those
              steps shows completed from evidence. */}
          {progress.backfilled && (
            <p className="mb-4 text-caption text-[var(--label-secondary)]">
              We filled in the steps you&rsquo;ve already done.
            </p>
          )}
          {/* End state (PR 4): every step completed. The stepper above
              shows all 8 checked and the ring reads 8/8; this panel
              replaces the current-step task panel (there is no current
              task) and points onward — the roadmap's promise was a
              first dollar, and the loop that follows it is publish,
              read the numbers in Metrics, adjust, publish again. The
              Weekly Growth Engine by another name; it lives in Studio
              and Metrics, not in a ninth step. */}
          {progress.allCompleted && (
            <section className="card-base p-5 mb-4 border-l-4 border-[var(--accent)]">
              <p className="text-micro font-semibold uppercase tracking-wider text-[var(--accent)] mb-2">
                Roadmap complete
              </p>
              <p className="text-headline">You&rsquo;ve walked the whole roadmap</p>
              <p className="mt-2 text-body text-[var(--label-primary)]">
                Every step is checked — including the launch: a published piece carrying the offer
                you described. That was the road to your first dollar. From here it isn&rsquo;t a
                road, it&rsquo;s a loop.
              </p>
              <p className="mt-2 text-caption text-[var(--label-secondary)]">
                Keep publishing in Studio, then read what the numbers say in Metrics and adjust the
                next piece. That weekly loop — publish, measure, iterate — is the growth engine the
                roadmap was pointing at.
              </p>
              <div className="flex flex-wrap gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => void navigate({ to: '/metrics' })}
                  className="ios-button ios-button-tinted gap-2"
                >
                  Open Metrics
                  <ArrowRight size={16} weight="bold" />
                </button>
                <button
                  type="button"
                  onClick={() => void navigate({ to: '/studio' })}
                  className="ios-button ios-button-gray gap-2"
                >
                  Keep creating in Studio
                </button>
              </div>
            </section>
          )}
          {/* Current-step task panel: the expanded form of the current
              step, in the journey's mission / why / finish shape. For
              audience it also shows the live publish count against the
              model's own target, so the distance to done is the same
              number the completion rule uses. For offer (PR 3) the
              panel is the task itself: an answer-in-place form in the
              Today hero's shape, seeded from the journey's small_offer
              sketch, that saves to the offer record — saving is what
              completes the step, so there is no separate button. For
              launch (PR 4) the panel points at Studio, where the
              completing publish and its checkbox live. Once every step
              is completed the end state above replaces this panel. */}
          {!progress.allCompleted && currentStep?.task && (
            <section className="card-base p-5 mb-4 border-l-4 border-[var(--accent)]">
              <p className="text-micro font-semibold uppercase tracking-wider text-[var(--accent)] mb-2">
                Your current step
              </p>
              <p className="text-headline">{currentStep.title}</p>
              <p className="mt-2 text-body text-[var(--label-primary)]">
                {currentStep.task.mission}
              </p>
              <p className="mt-2 text-caption text-[var(--label-secondary)]">
                {currentStep.task.why}
              </p>
              <p className="mt-2 text-caption text-[var(--label-secondary)]">
                {currentStep.task.finish}
              </p>
              {currentStep.id === 'audience' && (
                <>
                  <p className="mt-3 text-caption font-medium text-[var(--label-primary)]">
                    {Math.min(stageCounts.published, AUDIENCE_PUBLISH_TARGET)} of{' '}
                    {AUDIENCE_PUBLISH_TARGET} pieces published
                  </p>
                  <button
                    type="button"
                    onClick={() => void navigate({ to: '/studio' })}
                    className="ios-button ios-button-tinted gap-2 mt-4"
                  >
                    Open Studio
                    <ArrowRight size={16} weight="bold" />
                  </button>
                </>
              )}
              {currentStep.id === 'offer' && renderOfferEditor({ showSketch: true })}
              {currentStep.id === 'launch' && (
                <>
                  <p className="mt-3 text-caption font-medium text-[var(--label-primary)]">
                    Your offer is described. What&rsquo;s left is one publish that carries it — with
                    the offer checkbox checked in Studio&rsquo;s Mark as Published form.
                  </p>
                  <button
                    type="button"
                    onClick={() => void navigate({ to: '/studio' })}
                    className="ios-button ios-button-tinted gap-2 mt-4"
                  >
                    Open Studio
                    <ArrowRight size={16} weight="bold" />
                  </button>
                </>
              )}
            </section>
          )}
          {/* The saved offer stays visible after the step completes
              (PR 3's "done" state): once launch is current, the panel
              above belongs to launch, so the description the launch
              will point at gets its own quiet card here. The card is
              also where the offer stays editable: Edit swaps the
              read-only text for the same editor the task panel used,
              pre-filled with the saved description, and saving an edit
              updates the record in place — the step stays completed,
              because the record still holds a valid description. */}
          {offerRecord && currentStepId !== 'offer' && (
            <section className="card-base p-5 mb-4">
              <p className="text-micro font-semibold uppercase tracking-wider text-[var(--accent)] mb-2">
                Your offer
              </p>
              {offerEditing ? (
                renderOfferEditor({ showSketch: false, onCancel: cancelOfferEdit })
              ) : (
                <>
                  <p className="text-body whitespace-pre-wrap text-[var(--label-primary)]">
                    {offerRecord.description}
                  </p>
                  <button
                    type="button"
                    onClick={startOfferEdit}
                    className="ios-button ios-button-tinted gap-2 mt-4"
                  >
                    <PencilSimple size={16} weight="bold" />
                    Edit offer
                  </button>
                </>
              )}
            </section>
          )}
          {/* Only the steps that leave this page render as buttons:
              brand, first_content, audience and launch navigate
              somewhere real. The rest used to "navigate" to /roadmap
              itself — on this page they are plain cards instead of
              fake buttons (AE-15). Offer joined the plain cards in
              PR 3: its work is the task panel above, on this page.
              The page's old Content Studio quick-access card went with
              them: it duplicated the Studio stage counts that live in
              Studio itself. */}
          <RoadmapStepper
            steps={journeySteps}
            currentStepId={currentStepId}
            stepStates={stepStates}
            onStepClick={handleStepClick}
            clickableStepIds={['brand', 'first_content', 'audience', 'launch']}
          />
        </motion.div>

        {/* Journey Context */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="card-base p-5 border-l-4 border-[var(--accent)]"
        >
          <p className="text-micro font-semibold uppercase tracking-wider text-[var(--accent)] mb-2">
            How this works
          </p>
          <ul className="space-y-2 text-caption text-[var(--label-secondary)]">
            <li className="flex items-start gap-2">
              <Check
                className="h-4 w-4 shrink-0 mt-0.5"
                weight="bold"
                style={{ color: 'var(--accent)' }}
              />{' '}
              Complete each step in order — they build on each other
            </li>
            <li className="flex items-start gap-2">
              <Check
                className="h-4 w-4 shrink-0 mt-0.5"
                weight="bold"
                style={{ color: 'var(--accent)' }}
              />{' '}
              Your answers are saved automatically in Today's view
            </li>
            <li className="flex items-start gap-2">
              <Check
                className="h-4 w-4 shrink-0 mt-0.5"
                weight="bold"
                style={{ color: 'var(--accent)' }}
              />{' '}
              The roadmap updates as you progress through your First Dollar journey
            </li>
            <li className="flex items-start gap-2">
              <Check
                className="h-4 w-4 shrink-0 mt-0.5"
                weight="bold"
                style={{ color: 'var(--accent)' }}
              />{' '}
              Content Studio, Brand Kit, and AI Coach support each phase
            </li>
          </ul>
        </motion.section>
      </div>
    </LayoutShell>
  );
}
