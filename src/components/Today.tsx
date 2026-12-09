import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  isWorkspaceTokenCurrent,
  useWorkspaceStore,
  type WorkspaceToken,
} from '@/store/workspaceStore';
import { ArrowRight, CheckCircle, CircleNotch, Sparkle, Target } from '@phosphor-icons/react';
import { doc, getDoc } from 'firebase/firestore';
import { apiFetch, db } from '../firebase';
import { getFriendlyError } from '../lib/friendlyError';
import { JOURNEY_STEPS, type FirstDollarJourney, type JourneyAction } from '../firstDollarJourney';
import {
  ensureFirstDollarJourney,
  updateFirstDollarJourney,
  watchFirstDollarJourney,
} from '../services/firstDollarJourney';
import {
  buildCoachTakePrompt,
  buildJourneyProjectSeed,
  COACH_TAKE_MODEL,
  COACH_TAKE_RESPONSE_SCHEMA,
  isJourneyProject,
  journeyProjectId,
  journeyProjectOperationId,
  parseCoachTake,
  type CoachTake,
} from './journeyCoach';
import { makeProjectDraft } from './studio/studioHubHelpers';
import { createProjectIfAbsent } from './studio/studioHubPersistence';
import { ProgressPath } from './ProgressPath';
import { ROADMAP_STEPS } from './RoadmapStepper';
import { motion } from 'motion/react';

type TodayProps = {
  user: { uid: string };
  setActiveTab: (tab: string) => void;
};

export default function Today(props: TodayProps) {
  const auth = useAuth();
  const token = auth.workspaceToken;
  const current = useWorkspaceStore((state) => isWorkspaceTokenCurrent(state, token));
  if (!token || !current || token.uid !== props.user?.uid || token.uid !== auth.user?.uid)
    return null;
  return <TodaySession key={`${token.uid}:${token.generation}`} {...props} token={token} />;
}

function TodaySession({ user, setActiveTab, token }: TodayProps & { token: WorkspaceToken }) {
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const isCurrent = () =>
    mounted.current && isWorkspaceTokenCurrent(useWorkspaceStore.getState(), token);
  const [journey, setJourney] = useState<FirstDollarJourney | null>(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [notice, setNotice] = useState('');
  // Coach's take (Part 1): session-only state, generated only on tap.
  const [take, setTake] = useState<CoachTake | null>(null);
  const [takeBusy, setTakeBusy] = useState(false);
  const [takeError, setTakeError] = useState('');
  // Studio handoff (Part 2): 'already' is set when the journey's project
  // is found to exist (pre-check on load, or a repeat tap).
  const [studioStatus, setStudioStatus] = useState<'idle' | 'creating' | 'added' | 'already'>(
    'idle',
  );
  const [studioError, setStudioError] = useState('');
  const studioLock = useRef(false);
  const studioCheckedFor = useRef('');

  useEffect(() => {
    if (!isWorkspaceTokenCurrent(useWorkspaceStore.getState(), token)) return;
    let active = true;
    let unsubscribe = () => {};
    setLoading(true);
    setJourney(null);
    setError('');
    ensureFirstDollarJourney(
      user.uid,
      () => active && isWorkspaceTokenCurrent(useWorkspaceStore.getState(), token),
    )
      .then((result) => {
        if (!active || !isWorkspaceTokenCurrent(useWorkspaceStore.getState(), token)) return;
        setJourney(result);
        setLoading(false);
        unsubscribe = watchFirstDollarJourney(
          user.uid,
          (updated) => {
            if (active && isWorkspaceTokenCurrent(useWorkspaceStore.getState(), token))
              setJourney(updated);
          },
          (reason) => {
            if (active && isWorkspaceTokenCurrent(useWorkspaceStore.getState(), token))
              setError(`Could not sync your journey: ${reason.message}`);
          },
        );
      })
      .catch((reason) => {
        if (active && isWorkspaceTokenCurrent(useWorkspaceStore.getState(), token)) {
          setLoading(false);
          setError(
            `Could not load your journey. Check your connection and try again. ${reason.message}`,
          );
        }
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user.uid, retry, token]);

  const currentStep = journey?.currentStep;
  const savedAnswer = currentStep ? journey?.answers[currentStep] || '' : '';
  useEffect(() => {
    setDraft(savedAnswer);
  }, [currentStep, savedAnswer]);

  // Once the journey is complete, check once whether its Studio project
  // already exists so the handoff can honestly show "already added"
  // across sessions. A failed read is not an error state: tapping the
  // button runs the transactional create, which settles existence itself.
  useEffect(() => {
    if (journey?.status !== 'completed' || studioCheckedFor.current === user.uid) return;
    studioCheckedFor.current = user.uid;
    let active = true;
    getDoc(doc(db, 'projects', journeyProjectId(user.uid)))
      .then((snapshot) => {
        if (!active || !isCurrent()) return;
        if (snapshot.exists() && isJourneyProject(snapshot.data(), user.uid))
          setStudioStatus((status) => (status === 'idle' ? 'already' : status));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [journey?.status, user.uid, token]);

  const act = async (action: JourneyAction) => {
    if (!journey || busy || !isCurrent()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await updateFirstDollarJourney(user.uid, action, isCurrent);
      if (!isCurrent()) return;
      setJourney(updated);
      if (action.type === 'save')
        setNotice('Answer saved. Mark the task complete when you are ready.');
      if (action.type === 'complete')
        setNotice(
          updated.status === 'completed'
            ? 'Starting plan saved.'
            : 'Task complete. Here is your next action.',
        );
    } catch (reason) {
      if (!isCurrent()) return;
      setError(
        `Nothing was marked complete. ${reason instanceof Error ? reason.message : 'Try again.'}`,
      );
    } finally {
      if (isCurrent()) setBusy(false);
    }
  };

  // Part 1 — the coach's take. Same request construction as AINicheCoach:
  // apiFetch POST to /api/gemini/generate with a JSON responseSchema, the
  // reply read from data.text. Unlike the niche coach, an empty or
  // unparseable reply is an explicit error state, never a blank.
  const generateTake = async () => {
    if (!journey || takeBusy || !isCurrent()) return;
    setTakeBusy(true);
    setTakeError('');
    try {
      const response = await apiFetch('/api/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: COACH_TAKE_MODEL,
          contents: buildCoachTakePrompt(journey.answers),
          config: {
            responseMimeType: 'application/json',
            responseSchema: COACH_TAKE_RESPONSE_SCHEMA,
          },
        }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to generate a coach’s take.');
      }
      const data = await response.json();
      if (!isCurrent()) return;
      const parsed = parseCoachTake(data.text);
      if (parsed) setTake(parsed);
      else setTakeError('The coach’s reply could not be read. Please try again.');
    } catch (reason) {
      if (!isCurrent()) return;
      setTakeError(getFriendlyError(reason));
    } finally {
      if (isCurrent()) setTakeBusy(false);
    }
  };

  // Part 2 — turn the saved plan into a Studio project through StudioHub's
  // existing creation path (makeProjectDraft + createProjectIfAbsent). The
  // deterministic project/operation ids extend that path's if-absent
  // semantics: repeat taps land on the same document and no-op instead of
  // creating duplicates.
  const addToStudio = async () => {
    if (!journey || studioLock.current || !isCurrent()) return;
    if (studioStatus === 'added' || studioStatus === 'already') return;
    studioLock.current = true;
    setStudioStatus('creating');
    setStudioError('');
    try {
      const ref = doc(db, 'projects', journeyProjectId(user.uid));
      const snapshot = await getDoc(ref);
      if (!isCurrent()) return;
      if (snapshot.exists()) {
        if (isJourneyProject(snapshot.data(), user.uid)) {
          setStudioStatus('already');
        } else {
          setStudioStatus('idle');
          setStudioError(
            'A different project already uses this spot, so your plan was not added. Your saved plan here is unchanged.',
          );
        }
        return;
      }
      const draft = makeProjectDraft(
        user.uid,
        buildJourneyProjectSeed(journey.answers, take),
        'idea',
      );
      await createProjectIfAbsent(db, ref, draft, journeyProjectOperationId(user.uid), isCurrent);
      if (!isCurrent()) return;
      setStudioStatus('added');
    } catch (reason) {
      if (!isCurrent()) return;
      setStudioStatus('idle');
      setStudioError(getFriendlyError(reason));
    } finally {
      studioLock.current = false;
    }
  };

  const step = JOURNEY_STEPS.find((item) => item.id === journey?.currentStep) || JOURNEY_STEPS[0];
  const saved = draft.trim() === savedAnswer && !!savedAnswer;
  const completedCount = journey?.completedSteps.length || 0;
  const totalSteps = JOURNEY_STEPS.length;
  const currentStepNumber = completedCount + 1;

  return (
    <section
      aria-label="Today: First Dollar path"
      className="relative card-hero p-6 md:p-8 overflow-hidden"
    >
      {/* Ambient glow. overflow-hidden clips the glow at the card's edge:
          it used to hang 80px past the card's right side (-right-20) and
          widened the page, so the center column scrolled sideways. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[var(--accent-soft)] blur-[85px]"
      />

      <div className="relative max-w-3xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p className="text-micro text-[var(--accent)]">Today · Your First Dollar Path</p>
          {journey && journey.status !== 'completed' && (
            <span className="text-micro px-3 py-1 rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent)]">
              Step {currentStepNumber} of {totalSteps}
            </span>
          )}
        </div>

        {loading ? (
          <motion.p
            role="status"
            className="mt-8 flex items-center gap-2 text-[var(--label-secondary)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <CircleNotch className="animate-spin" size={20} />
            Loading your next action…
          </motion.p>
        ) : !journey ? (
          <motion.div
            className="mt-6"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <p role="alert" className="text-[var(--system-red)]">
              {error || 'Your journey is unavailable.'}
            </p>
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
              className="mt-4 ios-button ios-button-filled"
            >
              Retry loading
            </button>
          </motion.div>
        ) : journey.status === 'completed' ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="mt-5 text-display">Your starting plan is saved.</h1>
            <p className="mt-3 text-body text-[var(--label-secondary)]">
              You completed these planning tasks. This does not mean you have earned revenue yet.
            </p>
            <ul className="mt-6 space-y-3" role="list">
              {JOURNEY_STEPS.map((item) => (
                <motion.li
                  key={item.id}
                  className="card-base p-4"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * JOURNEY_STEPS.indexOf(item) }}
                >
                  <div className="flex items-center gap-2 text-caption font-semibold">
                    <CheckCircle className="text-[var(--system-green)]" size={18} />
                    {item.title}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-caption text-[var(--label-secondary)]">
                    {journey.answers[item.id]}
                  </p>
                </motion.li>
              ))}
            </ul>

            {/* Part 1: a coach's take on the saved plan, only on tap. */}
            <motion.div
              className="card-base mt-6 p-5"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
            >
              <div className="flex items-center gap-2 text-micro font-semibold text-[var(--accent)]">
                <Sparkle size={15} />
                <span>AI Coach</span>
              </div>
              {!take && !takeBusy && !takeError && (
                <>
                  <p className="mt-2 text-body text-[var(--label-primary)]">
                    Want a coach’s take on this plan?
                  </p>
                  <p className="mt-1 text-caption text-[var(--label-secondary)]">
                    The coach reads your three answers and replies with a sharper version of your
                    offer, concrete refinements, and one next step.
                  </p>
                  <button
                    type="button"
                    onClick={() => void generateTake()}
                    className="mt-4 ios-button ios-button-filled"
                  >
                    Get a coach’s take on my plan
                  </button>
                </>
              )}
              {takeBusy && (
                <p
                  role="status"
                  className="mt-3 flex items-center gap-2 text-caption text-[var(--label-secondary)]"
                >
                  <CircleNotch className="animate-spin" size={17} />
                  Your coach is reading your plan…
                </p>
              )}
              {takeError && !takeBusy && (
                <div className="mt-3">
                  <p role="alert" className="text-caption text-[var(--system-red)]">
                    {takeError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void generateTake()}
                    className="mt-3 ios-button ios-button-filled"
                  >
                    Retry
                  </button>
                </div>
              )}
              {take && (
                <div className="mt-3 space-y-4">
                  <div>
                    <p className="text-caption font-semibold text-[var(--label-primary)]">
                      Your offer, sharpened
                    </p>
                    <p className="mt-1 text-body text-[var(--label-primary)]">
                      {take.sharpenedOffer}
                    </p>
                  </div>
                  <div>
                    <p className="text-caption font-semibold text-[var(--label-primary)]">
                      Refinements
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-caption text-[var(--label-secondary)]">
                      {take.refinements.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-caption font-semibold text-[var(--label-primary)]">
                      Next step
                    </p>
                    <p className="mt-1 text-caption text-[var(--label-secondary)]">
                      {take.nextAction}
                    </p>
                  </div>
                  {!takeBusy && !takeError && (
                    <button
                      type="button"
                      onClick={() => void generateTake()}
                      className="ios-button border border-[var(--separator)] text-[var(--label-primary)]"
                    >
                      Get a fresh take
                    </button>
                  )}
                </div>
              )}
            </motion.div>

            {/* Part 2: hand the plan off to the Studio as a real project. */}
            <motion.div
              className="card-base mt-4 p-5"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <div className="flex items-center gap-2 text-micro font-semibold text-[var(--accent)]">
                <Target size={15} />
                <span>Studio</span>
              </div>
              {studioStatus === 'added' || studioStatus === 'already' ? (
                <div className="mt-2">
                  <p
                    role="status"
                    className="flex items-center gap-2 text-body text-[var(--label-primary)]"
                  >
                    <CheckCircle className="text-[var(--system-green)]" size={18} />
                    {studioStatus === 'added'
                      ? 'Added to your Studio ideas'
                      : 'Already in your Studio ideas'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('create')}
                    className="mt-3 ios-button ios-button-filled"
                  >
                    Open in Studio <ArrowRight className="inline" size={17} />
                  </button>
                </div>
              ) : (
                <>
                  <p className="mt-2 text-caption text-[var(--label-secondary)]">
                    Turn this plan into a Studio project so you can start drafting it. If you have a
                    coach’s take, its sharpened offer becomes the project title.
                  </p>
                  {studioError && (
                    <p role="alert" className="mt-2 text-caption text-[var(--system-red)]">
                      {studioError}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={studioStatus === 'creating'}
                    onClick={() => void addToStudio()}
                    className="mt-3 ios-button ios-button-filled"
                  >
                    {studioStatus === 'creating'
                      ? 'Adding…'
                      : studioError
                        ? 'Retry'
                        : 'Use as a Studio idea'}
                  </button>
                </>
              )}
            </motion.div>

            <motion.button
              type="button"
              onClick={() => setActiveTab('create')}
              className="mt-6 ios-button ios-button-filled"
              whileTap={{ scale: 0.98 }}
            >
              Explore the studio <ArrowRight className="inline" size={17} />
            </motion.button>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            {/* Progress Path - Mountain visualization */}
            <ProgressPath
              currentStep={currentStepNumber}
              totalSteps={totalSteps}
              // The nodes track the First Dollar journey steps, so they are
              // labeled with the journey step names — the same short titles
              // the roadmap uses for these steps — not the roadmap phase
              // names (navigation audit F4).
              stepLabels={JOURNEY_STEPS.map(
                (journeyStep) =>
                  ROADMAP_STEPS.find((step) => step.id === journeyStep.id)?.shortTitle ??
                  journeyStep.title,
              )}
              className="mb-6"
            />

            {/* Main Hero Content */}
            <div className="space-y-6">
              <div>
                <motion.h1 className="text-display">Make your next move.</motion.h1>
                <p className="mt-1 text-body text-[var(--label-secondary)]">
                  A clear next step. One task at a time.
                </p>
              </div>

              {/* Active task details */}
              <motion.div
                className="card-glass p-5 md:p-6"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <div className="flex items-center gap-2 text-micro font-semibold text-[var(--accent)]">
                  <Target size={15} />
                  <span>
                    Step {currentStepNumber} of {totalSteps} · {step.title}
                  </span>
                </div>
                <p className="mt-2 text-body text-[var(--label-primary)] leading-relaxed">
                  {step.mission}
                </p>
                <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-3 text-caption text-[var(--label-secondary)]">
                  <p>
                    <strong className="text-[var(--label-primary)]">Why this matters:</strong>{' '}
                    {step.why}
                  </p>
                  <p>
                    <strong className="text-[var(--label-primary)]">When you finish:</strong>{' '}
                    {step.next}
                  </p>
                </div>
              </motion.div>

              {/* Action Area */}
              {journey.status === 'not_started' ? (
                <motion.button
                  type="button"
                  disabled={busy}
                  onClick={() => act({ type: 'start' })}
                  className="w-full ios-button ios-button-filled justify-center gap-2"
                  whileTap={{ scale: 0.98 }}
                >
                  {busy ? 'Starting…' : 'Start this task'}{' '}
                  <ArrowRight className="inline" size={17} />
                </motion.button>
              ) : (
                <motion.div
                  className="space-y-4"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                >
                  <label
                    htmlFor="today-answer"
                    className="block text-caption font-semibold text-[var(--label-primary)]"
                  >
                    {step.question}
                  </label>
                  <textarea
                    id="today-answer"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    maxLength={1000}
                    rows={4}
                    placeholder={step.placeholder}
                    className="ios-input resize-y focus-ring"
                  />
                  <p className="text-micro text-[var(--label-tertiary)]">
                    Your answer stays in your account. You choose when to mark the task complete.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {!saved && (
                      <motion.button
                        type="button"
                        disabled={busy || draft.trim().length < 3}
                        onClick={() => act({ type: 'save', answer: draft })}
                        className="ios-button ios-button-filled"
                        whileTap={{ scale: 0.98 }}
                      >
                        {busy ? 'Saving…' : 'Save answer'}
                      </motion.button>
                    )}
                    {saved && (
                      <motion.button
                        type="button"
                        disabled={busy}
                        onClick={() => act({ type: 'complete' })}
                        className="ios-button ios-button-filled gap-2"
                        whileTap={{ scale: 0.98 }}
                      >
                        {busy ? 'Completing…' : 'Mark task complete'}{' '}
                        <ArrowRight className="inline" size={17} />
                      </motion.button>
                    )}
                    {saved && (
                      <span className="text-caption text-[var(--system-green)]">Answer saved</span>
                    )}
                  </div>
                </motion.div>
              )}

              {/* Notices */}
              {notice && (
                <motion.p
                  role="status"
                  className="text-caption text-[var(--system-green)]"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  {notice}
                </motion.p>
              )}
              {journey && error && (
                <motion.p
                  role="alert"
                  className="text-caption text-[var(--system-red)]"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  {error}
                </motion.p>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </section>
  );
}
