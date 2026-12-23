import React, { useEffect, useRef, useState } from 'react';
import { collection, doc } from 'firebase/firestore';
import { Plus, ArrowRight } from '@phosphor-icons/react';
import { db } from '../../firebase';
import ContentIdeaGenerator from '../ContentIdeaGenerator';
import PublicationNotice from '../calendar/PublicationNotice';
import { clearSchedulingMessage } from '../../lib/publishing';
import ViralTemplatesLibrary from '../ViralTemplatesLibrary';
import {
  contentProjects,
  failOfferPublishGate,
  getPipelineColumn,
  isScheduleManaged,
  makeProjectDraft,
  offerPublishGateLoading,
  offerSelfReportFromGate,
  parsePublishedUrl,
  publishBlockedByOfferGate,
  publishedDate,
  resolveOfferPublishGate,
  retryOfferPublishGate,
  savedPublishedUrl,
  type OfferPublishGate,
  type PipelineColumn,
  type StarterKind,
  type StudioStage,
} from './studioHubHelpers';
import {
  createProjectIfAbsent,
  markProjectPublished,
  updateStudioStage,
} from './studioHubPersistence';
import { clearPending, readPending, writePending, type PendingCreate } from './studioHubRecovery';
import { watchRoadmapOffer } from '../../services/roadmapOffer';
import type { selectSelectedIdeaReceipt } from '../../store/ownedWorkspaceStore';

type IdeaReceipt = NonNullable<ReturnType<typeof selectSelectedIdeaReceipt>>;
// Receipt objects are capabilities, not serializable identities. Keep them only
// for this page lifetime and associate them with the durable operation ID.
const handoffs = new Map<string, { operationId: string; seed: any; receipt: IdeaReceipt }>();

type Props = {
  user: any;
  brand: any;
  projects: any[];
  isProjectsLoading: boolean;
  projectsLoadError: boolean;
  onOpenProject: (id: string) => void;
  selectedIdea?: any;
  selectedIdeaReceipt?: IdeaReceipt | null;
  onClearSelectedIdea?: (seed: any, receipt: IdeaReceipt) => void;
  isCurrentOwner?: () => boolean;
  /** When set, render only this pipeline column instead of all three. */
  visibleColumn?: PipelineColumn;
  /** Invoked after a project's stage change has been saved successfully. */
  onProjectStageChange?: (stage: StudioStage) => void;
};

const columns: { id: PipelineColumn; title: string; empty: string }[] = [
  { id: 'ideation', title: 'Ideas', empty: 'Your ideas and drafts will appear here.' },
  {
    id: 'production',
    title: 'Drafts',
    empty: 'Projects in progress, scheduled content, and ready projects appear here.',
  },
  {
    id: 'published',
    title: 'Published',
    empty:
      "Videos you mark as published will appear here. CreatorOS can't check YouTube itself, so this list is based on what you tell it.",
  },
];
const focus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2';
const button = `rounded-full px-4 py-2 text-sm font-semibold transition-colors ${focus}`;

export default function StudioHub(props: Props) {
  const uid = props.user?.uid || null;
  // These inputs are not tagged with an owner. Quarantine references seen at
  // an account boundary until the parent supplies new values.
  const boundary = useRef({
    uid,
    generation: 0,
    idea: props.selectedIdea,
    brand: props.brand,
    blockedIdeas: new Set<any>(),
    blockedBrands: new Set<any>(),
  });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const state = boundary.current;
  if (state.uid !== uid) {
    if (state.idea) state.blockedIdeas.add(state.idea);
    if (state.brand) state.blockedBrands.add(state.brand);
    state.uid = uid;
    state.generation++;
  }
  state.idea = props.selectedIdea;
  state.brand = props.brand;
  if (!uid) return null;
  const generation = state.generation;
  return (
    <StudioHubContent
      key={uid}
      {...props}
      projects={props.projects.filter((project) => project?.userId === uid)}
      selectedIdea={state.blockedIdeas.has(props.selectedIdea) ? null : props.selectedIdea}
      brand={state.blockedBrands.has(props.brand) ? null : props.brand}
      isCurrentOwner={() =>
        mounted.current &&
        boundary.current.generation === generation &&
        (props.isCurrentOwner?.() ?? true)
      }
      onOpenProject={(id) => {
        if (mounted.current && boundary.current.generation === generation) props.onOpenProject(id);
      }}
      onClearSelectedIdea={(seed, receipt) => {
        if (mounted.current && boundary.current.generation === generation)
          props.onClearSelectedIdea?.(seed, receipt);
      }}
    />
  );
}

export function StudioHubContent({
  user,
  brand,
  projects,
  isProjectsLoading,
  projectsLoadError,
  onOpenProject,
  selectedIdea,
  selectedIdeaReceipt,
  onClearSelectedIdea,
  isCurrentOwner,
  visibleColumn,
  onProjectStageChange,
}: Props) {
  const [showNew, setShowNew] = useState(false);
  const [mode, setMode] = useState<StarterKind>('blank');
  const [visited, setVisited] = useState<StarterKind[]>(['blank']);
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState('');
  const [recovery] = useState(() => {
    try {
      return { pending: readPending(user.uid), error: false };
    } catch {
      return { pending: null, error: true };
    }
  });
  const [pending, setPending] = useState<PendingCreate | null>(recovery.pending);
  const [storageBlocked, setStorageBlocked] = useState(recovery.error);

  const [savedId, setSavedId] = useState<string | null>(null);
  const [statusErrors, setStatusErrors] = useState<Record<string, string>>({});
  const [updating, setUpdating] = useState<Record<string, boolean>>({});
  const [publishFormId, setPublishFormId] = useState<string | null>(null);
  const [publishUrlDraft, setPublishUrlDraft] = useState('');
  const [publishUrlError, setPublishUrlError] = useState('');
  // The saved offer description (Framework item 1, PR 3's record),
  // watched so the publish form below can offer the launch step's
  // self-report checkbox (PR 4) exactly when it can count: while a
  // described offer exists. No record — no checkbox, and the publish
  // records no report. The watch is gated (Codex P2): until the
  // lookup resolves, the form cannot tell "still checking" or "check
  // failed" from "no offer", and publishing in that state would
  // snapshot a false self-report the user could never repair. So the
  // publish waits for a resolved gate; a failed lookup offers a
  // retry, which resubscribes via offerWatchAttempt.
  const [offerGate, setOfferGate] = useState<OfferPublishGate>(offerPublishGateLoading);
  const [offerWatchAttempt, setOfferWatchAttempt] = useState(0);
  const [publishOfferChecked, setPublishOfferChecked] = useState(false);
  const offerRecord = offerGate.status === 'resolved' ? offerGate.offer : null;

  useEffect(() => {
    if (!user?.uid) return;
    let active = true;
    const unsubscribe = watchRoadmapOffer(
      user.uid,
      (updated) => {
        if (active) setOfferGate(resolveOfferPublishGate(updated));
      },
      (error) => {
        console.warn('Could not sync your offer:', error);
        if (active) setOfferGate(failOfferPublishGate());
      },
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user?.uid, offerWatchAttempt]);

  const retryOfferLookup = () => {
    setOfferGate(retryOfferPublishGate());
    setOfferWatchAttempt((attempt) => attempt + 1);
  };
  const createLock = useRef(false);
  const openedSaved = useRef(false);
  const statusLocks = useRef(new Set<string>());
  const dialogRef = useRef<HTMLDialogElement>(null);
  const newButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (showNew && !dialog.open) dialog.showModal();
    if (!showNew && dialog.open) {
      dialog.close();
      newButtonRef.current?.focus();
    }
  }, [showNew]);

  const openNew = () => {
    if (savedId && openedSaved.current) {
      setMode('blank');
      setCreateError('');
      setSavedId(null);
      setVisited(['blank']);
      openedSaved.current = false;
    }
    setShowNew(true);
  };

  const closeNew = () => {
    if (createLock.current) return;
    setShowNew(false);
  };

  const createProject = async (seed: any = {}, kind: StarterKind = 'blank', handoff = false) => {
    if (createLock.current || savedId || storageBlocked || !(isCurrentOwner?.() ?? true)) return;
    if (!user?.uid) {
      setCreateError('Please sign in before creating a project.');
      return;
    }
    if (pending && pending.owner !== user.uid) {
      setCreateError('Sign in to the original account to retry this project.');
      return;
    }
    createLock.current = true;
    setSaving(true);
    setCreateError('');
    let operation: PendingCreate;
    try {
      // Re-read before generating an ID: a remounted instance may have a recovery record.
      const existing = readPending(user.uid);
      if (existing) {
        operation = existing;
      } else {
        const draft = makeProjectDraft(user.uid, seed, kind);
        const ref = doc(collection(db, 'projects'));
        operation = {
          version: 1,
          owner: user.uid,
          id: ref.id,
          operationId: crypto.randomUUID(),
          draft,
          kind,
        };
        writePending(operation); // Must be durable and verified before any transaction starts.
        if (handoff && selectedIdeaReceipt)
          handoffs.set(operation.owner, {
            operationId: operation.operationId,
            seed,
            receipt: selectedIdeaReceipt,
          });
        else handoffs.delete(operation.owner);
      }
      setPending(operation);
    } catch (error) {
      if (error instanceof Error && /not supported/i.test(error.message))
        setCreateError(error.message);
      else {
        setStorageBlocked(true);
        setCreateError(
          'Browser session storage is unavailable or its recovery record cannot be verified. Enable storage, then reload; no new save was dispatched.',
        );
      }
      createLock.current = false;
      setSaving(false);
      return;
    }
    try {
      if (!(isCurrentOwner?.() ?? true)) return;
      await createProjectIfAbsent(
        db,
        doc(db, 'projects', operation.id),
        operation.draft,
        operation.operationId,
        isCurrentOwner,
      );
      if (!(isCurrentOwner?.() ?? true)) return;
      setSavedId(operation.id);
      try {
        clearPending(operation);
        setPending(null);
      } catch {
        setStorageBlocked(true);
        setCreateError(
          'Project saved, but its recovery record could not be cleared. Enable browser storage before creating another project.',
        );
      }
      const handoff = handoffs.get(operation.owner);
      if (handoff?.operationId === operation.operationId) {
        handoffs.delete(operation.owner);
        try {
          onClearSelectedIdea?.(handoff.seed, handoff.receipt);
        } catch (error) {
          console.error('Project saved but selected idea could not be cleared:', error);
        }
      }
      try {
        onOpenProject(operation.id);
        openedSaved.current = true;
        setShowNew(false);
      } catch (error) {
        console.error('Could not open saved project:', error);
        setCreateError(
          'Your project was saved, but could not be opened. Use Open saved project to try again.',
        );
      }
    } catch (error) {
      if (!(isCurrentOwner?.() ?? true)) return;
      console.error('Could not create project:', error);
      setCreateError(
        'Your project could not be confirmed. Retry the same project; the previous save may still finish.',
      );
    } finally {
      createLock.current = false;
      if (isCurrentOwner?.() ?? true) setSaving(false);
    }
  };

  const abandonPending = () => {
    if (!pending || !(isCurrentOwner?.() ?? true)) return;
    if (
      !window.confirm(
        'The previous save may still finish. Starting over may create a duplicate project. Abandon this recovery and start over?',
      )
    )
      return;
    try {
      clearPending(pending);
      setPending(null);
      setCreateError('');
      if (handoffs.get(pending.owner)?.operationId === pending.operationId)
        handoffs.delete(pending.owner);
    } catch {
      setStorageBlocked(true);
      setCreateError(
        'Browser storage is unavailable. Enable it and reload to recover this project.',
      );
    }
  };

  const changeStatus = async (project: any, stage: StudioStage) => {
    if (statusLocks.current.has(project.id) || !user?.uid || project.userId !== user.uid) return;
    statusLocks.current.add(project.id);
    setUpdating((current) => ({ ...current, [project.id]: true }));
    setStatusErrors((current) => ({ ...current, [project.id]: '' }));
    try {
      await updateStudioStage(db, doc(db, 'projects', project.id), user.uid, stage, isCurrentOwner);
      if (isCurrentOwner?.() ?? true) onProjectStageChange?.(stage);
    } catch (error) {
      if (!(isCurrentOwner?.() ?? true)) return;
      console.error('Could not update project status:', error);
      setStatusErrors((current) => ({
        ...current,
        [project.id]:
          error instanceof Error && !('code' in error)
            ? error.message
            : 'Stage could not be saved. Check your connection and try again.',
      }));
    } finally {
      statusLocks.current.delete(project.id);
      if (isCurrentOwner?.() ?? true)
        setUpdating((current) => ({ ...current, [project.id]: false }));
    }
  };

  const openPublishForm = (project: any) => {
    setPublishFormId(project.id);
    setPublishUrlDraft('');
    setPublishUrlError('');
    setPublishOfferChecked(false);
  };

  const closePublishForm = () => {
    setPublishFormId(null);
    setPublishUrlDraft('');
    setPublishUrlError('');
    setPublishOfferChecked(false);
  };

  // Saves the user's own claim that they published this project on YouTube
  // themselves. CreatorOS uploads nothing; see markProjectPublished.
  const markPublished = async (project: any) => {
    if (statusLocks.current.has(project.id) || !user?.uid || project.userId !== user.uid) return;
    // Defense in depth behind the disabled Save button: never accept
    // a publish while the offer lookup is unresolved, or the write
    // would snapshot a self-report of false on a guess.
    if (publishBlockedByOfferGate(offerGate)) {
      setStatusErrors((current) => ({
        ...current,
        [project.id]:
          'Your saved offer could not be checked yet, so this publish was not saved. Give it a moment, then try again.',
      }));
      return;
    }
    const parsed = parsePublishedUrl(publishUrlDraft);
    if (!parsed.ok) {
      setPublishUrlError(
        'That does not look like a web link. Check the link, or clear the box and save without one.',
      );
      return;
    }
    setPublishUrlError('');
    statusLocks.current.add(project.id);
    setUpdating((current) => ({ ...current, [project.id]: true }));
    setStatusErrors((current) => ({ ...current, [project.id]: '' }));
    try {
      await markProjectPublished(
        db,
        doc(db, 'projects', project.id),
        user.uid,
        parsed.url,
        isCurrentOwner,
        // The launch self-report rides this same write (PR 4): the
        // checkbox is only rendered while a saved offer exists, so a
        // checked box here is a publish made after the offer was
        // described, reporting that the offer went into this video's
        // description. The gate guard above has already established
        // that the lookup resolved, so this value is no guess.
        { offerSelfReport: offerSelfReportFromGate(offerGate, publishOfferChecked) },
      );
      if (isCurrentOwner?.() ?? true) closePublishForm();
    } catch (error) {
      if (!(isCurrentOwner?.() ?? true)) return;
      console.error('Could not mark project as published:', error);
      setStatusErrors((current) => ({
        ...current,
        [project.id]:
          error instanceof Error && !('code' in error)
            ? error.message
            : 'The change could not be saved. Check your connection and try again.',
      }));
    } finally {
      statusLocks.current.delete(project.id);
      if (isCurrentOwner?.() ?? true)
        setUpdating((current) => ({ ...current, [project.id]: false }));
    }
  };

  const visibleProjects = contentProjects(projects);
  const visibleColumns = visibleColumn
    ? columns.filter((column) => column.id === visibleColumn)
    : columns;
  return (
    <section
      className="mx-auto w-full max-w-7xl px-4 py-8 text-[var(--label-primary)] sm:px-6"
      aria-labelledby="studio-hub-title"
    >
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--accent)]">
            Your workspace
          </p>
          <h1 id="studio-hub-title" className="mt-2 font-serif text-3xl font-semibold">
            Studio
          </h1>
          <p className="mt-2 text-sm text-[var(--label-secondary)]">
            Move your content from first idea to published work.
          </p>
        </div>
        <button
          ref={newButtonRef}
          type="button"
          className={`${button} inline-flex items-center gap-2 bg-[var(--accent)] text-[var(--brand-on-accent)]`}
          onClick={openNew}
        >
          <Plus size={18} /> New project
        </button>
      </header>
      {selectedIdea && (
        <div className="mb-5 rounded-2xl border border-[var(--separator)] bg-[var(--bg-secondary)] p-4">
          <p className="text-sm font-semibold">
            Idea ready:{' '}
            {typeof selectedIdea.title === 'string' ? selectedIdea.title : 'Selected idea'}
          </p>
          <button
            type="button"
            onClick={openNew}
            className={`${button} mt-3 border border-[var(--separator)]`}
          >
            Use this idea
          </button>
        </div>
      )}
      {isProjectsLoading ? (
        <p role="status" className="py-8 text-sm text-[var(--label-secondary)]">
          Loading your projects...
        </p>
      ) : projectsLoadError ? (
        <p role="alert" className="rounded-2xl border border-red-500/30 p-5 text-sm text-red-500">
          Projects could not be loaded. Please refresh and try again.
        </p>
      ) : (
        <div className={visibleColumn ? 'grid gap-4' : 'grid gap-4 lg:grid-cols-3'}>
          {visibleColumns.map((column) => {
            const items = visibleProjects.filter(
              (project) => getPipelineColumn(project) === column.id,
            );
            return (
              <section
                key={column.id}
                aria-labelledby={`pipeline-${column.id}`}
                className="min-w-0 rounded-2xl border border-[var(--separator)] bg-[var(--bg-secondary)] p-4"
              >
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 id={`pipeline-${column.id}`} className="font-semibold">
                    {column.title}
                  </h2>
                  <span
                    aria-label={`${items.length} projects`}
                    className="rounded-full bg-[var(--bg-tertiary)] px-2.5 py-1 text-xs text-[var(--label-secondary)]"
                  >
                    {items.length}
                  </span>
                </div>
                {items.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[var(--separator)] p-4 text-sm leading-6 text-[var(--label-secondary)]">
                    {column.empty}
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {items.map((project) => (
                      <li
                        key={project.id}
                        className="rounded-xl border border-[var(--separator)] bg-[var(--bg-primary)] p-4"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenProject(project.id)}
                          className={`flex w-full items-start justify-between gap-3 rounded-md text-left font-semibold hover:text-[var(--accent)] ${focus}`}
                        >
                          <span className="break-words">
                            {project.name || project.data?.title || 'Untitled Content'}
                          </span>
                          <ArrowRight size={18} className="shrink-0" />
                        </button>
                        <p className="mt-2 text-xs text-[var(--label-secondary)]">
                          Status:{' '}
                          {typeof project.status === 'string' && project.status.trim()
                            ? project.status
                            : 'Draft'}
                        </p>
                        {project.studioStage === 'complete' && (
                          <span className="mt-1 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--bg-tertiary)] text-[var(--label-secondary)]">
                            Ready
                          </span>
                        )}
                        {column.id === 'published' ? (
                          <div className="mt-3 space-y-2">
                            <p className="text-xs text-[var(--label-secondary)]">
                              This saved publication claim is not verified. Check the destination
                              platform or explicitly correct the record below.
                            </p>
                            {savedPublishedUrl(project) && (
                              <p className="text-xs">
                                <a
                                  href={savedPublishedUrl(project) ?? undefined}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={`font-semibold text-[var(--accent)] underline ${focus}`}
                                >
                                  Watch on YouTube
                                </a>{' '}
                                <span className="text-[var(--label-secondary)]">
                                  (the link you saved)
                                </span>
                              </p>
                            )}
                            {publishedDate(project) && (
                              <p className="text-xs text-[var(--label-secondary)]">
                                You marked this published on{' '}
                                {publishedDate(project)?.toLocaleDateString()}.
                              </p>
                            )}
                          </div>
                        ) : isScheduleManaged(project) ? (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <p className="w-full text-xs text-[var(--label-secondary)]">
                              This project has saved scheduling metadata. Dates are manual plans;
                              historical auto-publish flags do not trigger posting.
                            </p>
                            <button
                              type="button"
                              disabled={updating[project.id]}
                              onClick={async () => {
                                if (
                                  statusLocks.current.has(project.id) ||
                                  !(isCurrentOwner?.() ?? true) ||
                                  !window.confirm(clearSchedulingMessage(project))
                                )
                                  return;
                                statusLocks.current.add(project.id);
                                try {
                                  setUpdating((prev) => ({ ...prev, [project.id]: true }));
                                  setStatusErrors((prev) => ({ ...prev, [project.id]: '' }));
                                  const { unscheduleProject } =
                                    await import('../calendar/calendarPersistence');
                                  const { doc } = await import('firebase/firestore');
                                  const { db } = await import('../../firebase');
                                  await unscheduleProject(
                                    db,
                                    doc(db, 'projects', project.id),
                                    user.uid,
                                    project,
                                    isCurrentOwner,
                                  );
                                } catch (err: any) {
                                  if (!(isCurrentOwner?.() ?? true)) return;
                                  setStatusErrors((prev) => ({
                                    ...prev,
                                    [project.id]: err?.message || 'Failed to unschedule project.',
                                  }));
                                } finally {
                                  statusLocks.current.delete(project.id);
                                  if (isCurrentOwner?.() ?? true)
                                    setUpdating((prev) => ({ ...prev, [project.id]: false }));
                                }
                              }}
                              className={`${button} border border-[var(--separator)] disabled:opacity-50 text-xs`}
                            >
                              Clear scheduling
                            </button>
                          </div>
                        ) : (
                          <>
                            <div
                              className="mt-3 flex flex-wrap gap-2"
                              aria-label={`Change stage for ${project.name || 'Untitled Content'}`}
                            >
                              {project.studioStage !== 'ideation' && (
                                <button
                                  type="button"
                                  disabled={updating[project.id]}
                                  onClick={() => void changeStatus(project, 'ideation')}
                                  className={`${button} border border-[var(--separator)] disabled:opacity-50`}
                                >
                                  Move to Ideas
                                </button>
                              )}
                              {project.studioStage !== 'production' && (
                                <button
                                  type="button"
                                  disabled={updating[project.id]}
                                  onClick={() => void changeStatus(project, 'production')}
                                  className={`${button} border border-[var(--separator)] disabled:opacity-50`}
                                >
                                  Move to Drafts
                                </button>
                              )}
                              {project.studioStage !== 'complete' && (
                                <button
                                  type="button"
                                  disabled={updating[project.id]}
                                  onClick={() => void changeStatus(project, 'complete')}
                                  className={`${button} border border-[var(--separator)] disabled:opacity-50`}
                                >
                                  Mark ready
                                </button>
                              )}
                            </div>
                            {column.id === 'production' &&
                              (publishFormId === project.id ? (
                                <div className="mt-3 space-y-2 rounded-xl border border-[var(--separator)] p-3">
                                  <p className="text-xs leading-5 text-[var(--label-secondary)]">
                                    CreatorOS cannot post to YouTube for you. If you already
                                    uploaded this video on YouTube yourself, save that here — the
                                    project moves to Published and your link is kept with it.
                                  </p>
                                  <label
                                    htmlFor={`publish-url-${project.id}`}
                                    className="block text-xs font-semibold"
                                  >
                                    YouTube link (optional)
                                  </label>
                                  <input
                                    id={`publish-url-${project.id}`}
                                    type="url"
                                    inputMode="url"
                                    value={publishUrlDraft}
                                    disabled={updating[project.id]}
                                    onChange={(event) => setPublishUrlDraft(event.target.value)}
                                    placeholder="https://www.youtube.com/watch?v=…"
                                    className={`w-full rounded-lg border border-[var(--separator)] bg-[var(--bg-primary)] px-3 py-2 text-sm ${focus}`}
                                  />
                                  {publishUrlError && (
                                    <p role="alert" className="text-xs text-red-500">
                                      {publishUrlError}
                                    </p>
                                  )}
                                  {offerGate.status === 'loading' && (
                                    <p
                                      role="status"
                                      className="text-xs leading-5 text-[var(--label-secondary)]"
                                    >
                                      Checking your saved offer…
                                    </p>
                                  )}
                                  {offerGate.status === 'error' && (
                                    <div>
                                      <p role="alert" className="text-xs text-red-500">
                                        Your saved offer could not be checked, so publishing is
                                        paused — saving now could miss your launch step.
                                      </p>
                                      <button
                                        type="button"
                                        disabled={updating[project.id]}
                                        onClick={retryOfferLookup}
                                        className={`${button} mt-2 border border-[var(--separator)] disabled:opacity-50`}
                                      >
                                        Try again
                                      </button>
                                    </div>
                                  )}
                                  {offerRecord && (
                                    <div>
                                      <label
                                        htmlFor={`publish-offer-${project.id}`}
                                        className="flex cursor-pointer items-start gap-2 text-xs font-semibold"
                                      >
                                        <input
                                          id={`publish-offer-${project.id}`}
                                          type="checkbox"
                                          checked={publishOfferChecked}
                                          disabled={updating[project.id]}
                                          onChange={(event) =>
                                            setPublishOfferChecked(event.target.checked)
                                          }
                                          className="mt-0.5"
                                        />
                                        I put my offer in this video&rsquo;s description
                                      </label>
                                      <p className="mt-1 text-xs leading-5 text-[var(--label-secondary)]">
                                        Your roadmap&rsquo;s Launch step takes your word for this —
                                        CreatorOS can&rsquo;t check YouTube descriptions. Checking
                                        it is how a publish counts as your launch.
                                      </p>
                                    </div>
                                  )}
                                  <div className="flex flex-wrap gap-2">
                                    <button
                                      type="button"
                                      disabled={
                                        updating[project.id] || publishBlockedByOfferGate(offerGate)
                                      }
                                      onClick={() => void markPublished(project)}
                                      className={`${button} bg-[var(--accent)] text-[var(--brand-on-accent)] disabled:opacity-50`}
                                    >
                                      Save as published
                                    </button>
                                    <button
                                      type="button"
                                      disabled={updating[project.id]}
                                      onClick={closePublishForm}
                                      className={`${button} border border-[var(--separator)] disabled:opacity-50`}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="mt-3">
                                  <button
                                    type="button"
                                    disabled={updating[project.id]}
                                    onClick={() => openPublishForm(project)}
                                    className={`${button} border border-[var(--separator)] disabled:opacity-50`}
                                  >
                                    Mark as published
                                  </button>
                                </div>
                              ))}
                          </>
                        )}
                        <PublicationNotice
                          project={project}
                          user={user}
                          isCurrentOwner={isCurrentOwner}
                        />
                        {updating[project.id] && (
                          <p role="status" className="mt-2 text-xs">
                            Saving stage...
                          </p>
                        )}
                        {statusErrors[project.id] && (
                          <p role="alert" className="mt-2 text-xs text-red-500">
                            {statusErrors[project.id]}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
      <p className="mt-5 text-xs text-[var(--label-secondary)]">
        Studio stages organize work only; marking a project ready does not publish content or change
        its publication status. Marking a project as published only records that you published it
        yourself — CreatorOS does not post content for you.
      </p>
      <dialog
        ref={dialogRef}
        aria-labelledby="new-project-title"
        onCancel={(event) => {
          event.preventDefault();
          closeNew();
        }}
        className="m-auto max-h-[90vh] w-[min(95vw,72rem)] overflow-y-auto rounded-3xl border border-[var(--separator)] bg-[var(--bg-primary)] text-[var(--label-primary)] shadow-2xl backdrop:bg-black/70"
      >
        <div className="p-5 sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h2 id="new-project-title" className="font-serif text-2xl font-semibold">
                Start a project
              </h2>
              <p className="mt-2 text-sm text-[var(--label-secondary)]">
                Choose a starting point. Your project is saved before it opens.
              </p>
            </div>
            <button
              autoFocus
              type="button"
              disabled={saving}
              onClick={closeNew}
              className={`${button} border border-[var(--separator)] disabled:opacity-50`}
            >
              Close
            </button>
          </div>
          <div
            role="group"
            aria-label="Project starting point"
            className="mb-6 flex flex-wrap gap-2"
          >
            {(
              [
                ['blank', 'Blank'],
                ['idea', 'AI ideas'],
                ['template', 'Templates'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={mode === id}
                disabled={saving || !!savedId || !!pending || storageBlocked}
                onClick={() => {
                  setMode(id);
                  setVisited((current) => (current.includes(id) ? current : [...current, id]));
                }}
                className={`${button} border border-[var(--separator)] disabled:opacity-50 ${mode === id ? 'bg-[var(--accent)] text-[var(--brand-on-accent)]' : 'bg-[var(--bg-secondary)]'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {createError && (
            <p role="alert" className="mb-4 rounded-xl bg-red-500/10 p-4 text-sm text-red-500">
              {createError}
            </p>
          )}
          {storageBlocked && !createError && (
            <p role="alert" className="mb-4 text-sm text-red-500">
              Browser session storage is unavailable or the recovery record is invalid. Enable
              storage and reload; do not clear it if you need to recover your project.
            </p>
          )}
          {saving && (
            <p role="status" className="mb-4 text-sm">
              Saving your project...
            </p>
          )}
          {savedId ? (
            <button
              type="button"
              onClick={() => {
                try {
                  onOpenProject(savedId);
                  openedSaved.current = true;
                  setShowNew(false);
                } catch (error) {
                  console.error('Could not open saved project:', error);
                  setCreateError(
                    'Your project was saved, but could not be opened. Use Open saved project to try again.',
                  );
                }
              }}
              className={`${button} bg-[var(--accent)] text-[var(--brand-on-accent)]`}
            >
              Open saved project
            </button>
          ) : (
            <>
              {pending && (
                <div className="mb-4 flex flex-wrap items-center gap-3">
                  <p className="text-sm">
                    A previous project save is unresolved. Retry the original project before
                    creating another.
                  </p>
                  <button
                    type="button"
                    disabled={saving || storageBlocked}
                    onClick={() => void createProject()}
                    className={`${button} border border-[var(--separator)] disabled:opacity-50`}
                  >
                    Retry saving selected project
                  </button>
                  <button
                    type="button"
                    disabled={saving || storageBlocked}
                    onClick={abandonPending}
                    className={`${button} border border-[var(--separator)] disabled:opacity-50`}
                  >
                    Start over
                  </button>
                  <p className="text-xs text-[var(--label-secondary)]">
                    Starting over can create a duplicate if the previous save finishes. Recovery
                    lasts for this browser tab.
                  </p>
                </div>
              )}
              <div inert={saving || !!pending || storageBlocked}>
                {selectedIdea && (
                  <div className="mb-5 rounded-2xl border border-[var(--separator)] bg-[var(--bg-secondary)] p-6">
                    <h3 className="font-semibold">
                      Selected idea:{' '}
                      {typeof selectedIdea.title === 'string'
                        ? selectedIdea.title
                        : 'Untitled idea'}
                    </h3>
                    {typeof selectedIdea.hook === 'string' && (
                      <p className="mt-2 text-sm text-[var(--label-secondary)]">
                        {selectedIdea.hook}
                      </p>
                    )}
                    {typeof selectedIdea.description === 'string' && (
                      <p className="mt-2 text-sm text-[var(--label-secondary)]">
                        {selectedIdea.description}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => void createProject(selectedIdea, 'idea', true)}
                      className={`${button} mt-4 bg-[var(--accent)] text-[var(--brand-on-accent)]`}
                    >
                      Create from selected idea
                    </button>
                  </div>
                )}
                <div hidden={mode !== 'blank'}>
                  <div className="rounded-2xl border border-[var(--separator)] bg-[var(--bg-secondary)] p-6">
                    <h3 className="font-semibold">Start from scratch</h3>
                    <p className="mt-2 text-sm text-[var(--label-secondary)]">
                      Create an empty draft and make it your own.
                    </p>
                    <button
                      type="button"
                      onClick={() => void createProject()}
                      className={`${button} mt-5 bg-[var(--accent)] text-[var(--brand-on-accent)]`}
                    >
                      Create blank project
                    </button>
                  </div>
                </div>
                {visited.includes('idea') && (
                  <div hidden={mode !== 'idea'}>
                    <ContentIdeaGenerator
                      brand={brand}
                      isCurrentOwner={isCurrentOwner}
                      onSelectIdea={(idea) => void createProject(idea, 'idea')}
                    />
                  </div>
                )}
                {visited.includes('template') && (
                  <div hidden={mode !== 'template'}>
                    <ViralTemplatesLibrary
                      brand={brand}
                      owner={{
                        uid: user?.uid || '',
                        isCurrent: () => !!user?.uid && (isCurrentOwner?.() ?? false),
                      }}
                      onSelectTemplate={(template) => void createProject(template, 'template')}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </dialog>
    </section>
  );
}
