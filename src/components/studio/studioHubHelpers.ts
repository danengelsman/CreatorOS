import type { RoadmapOffer } from '../../roadmapOffer';

export type PipelineColumn = 'ideation' | 'production' | 'published';
export type StudioStage = 'ideation' | 'production' | 'complete';
export type StarterKind = 'blank' | 'idea' | 'template';

const normalizedStatus = (status: unknown) =>
  typeof status === 'string' ? status.trim().toLowerCase().replace(/[_-]+/g, ' ') : '';

export function isPublished(project: any): boolean {
  return project?.published === true || normalizedStatus(project?.status) === 'published';
}

// The link a user saved when they marked a project published themselves.
// Only http(s) links are ever rendered or stored, so a saved value can be
// used as an href as-is. Anything else is rejected with a plain-language
// error in the form rather than silently dropped.
export type PublishedUrlParse = { ok: true; url: string | null } | { ok: false };

export function parsePublishedUrl(raw: unknown): PublishedUrlParse {
  if (typeof raw !== 'string') return { ok: false };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, url: null };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return { ok: false };
  return { ok: true, url: trimmed };
}

export function savedPublishedUrl(project: any): string | null {
  const parsed = parsePublishedUrl(project?.publishedUrl);
  return parsed.ok ? parsed.url : null;
}

// The date the user marked the project published, from the stored
// publishedAt value (Firestore Timestamp, Date, or date string).
export function publishedDate(project: any): Date | null {
  const value = project?.publishedAt;
  const date =
    typeof value?.toDate === 'function'
      ? value.toDate()
      : value instanceof Date
        ? value
        : typeof value === 'string' || typeof value === 'number'
          ? new Date(value)
          : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

export function isScheduleManaged(project: any): boolean {
  return (
    !!project?.autoPublish ||
    project?.scheduledDate != null ||
    normalizedStatus(project?.status) === 'scheduled'
  );
}

// Calendar publication status takes precedence; studioStage never publishes content.
export function getPipelineColumn(project: any): PipelineColumn {
  const status = normalizedStatus(project?.status);
  if (isPublished(project)) return 'published';
  if (isScheduleManaged(project)) return 'production';
  if (project?.studioStage === 'complete' || project?.studioStage === 'production')
    return 'production';
  if (project?.studioStage === 'ideation') return 'ideation';
  if (status === 'in production') return 'production';
  return 'ideation';
}

export function contentProjects(projects: any[]): any[] {
  return projects.filter((project) => project?.type === 'content');
}

export type WorkflowStageId = 'ideas' | 'drafts' | 'published';

// The workflow stepper (ContentStudioWorkflow) and the hub columns are two
// views of the same pipeline: workflow 'ideas' is the hub's ideation column,
// 'drafts' is production, 'published' is published. These mappings are the
// single place the two vocabularies meet, so counts and lists cannot drift.
export function pipelineColumnForWorkflowStage(stage: string): PipelineColumn {
  if (stage === 'drafts') return 'production';
  if (stage === 'published') return 'published';
  return 'ideation';
}

export function workflowStageForStudioStage(stage: StudioStage): WorkflowStageId {
  // 'production' and 'complete' both live in the production column, which the
  // workflow stepper calls Drafts; only ideation maps back to Ideas.
  return stage === 'ideation' ? 'ideas' : 'drafts';
}

// Counts per workflow stage, derived from the same getPipelineColumn logic the
// hub lists use, so the stepper always agrees with the columns it labels.
export function countProjectsByWorkflowStage(projects: any[]): Record<WorkflowStageId, number> {
  const counts: Record<WorkflowStageId, number> = { ideas: 0, drafts: 0, published: 0 };
  for (const project of contentProjects(projects)) {
    const column = getPipelineColumn(project);
    if (column === 'ideation') counts.ideas += 1;
    else if (column === 'production') counts.drafts += 1;
    else counts.published += 1;
  }
  return counts;
}

// The roadmap launch step's publish evidence (Framework item 1, PR 4):
// at least one published project whose Mark as Published write carried
// the user's offer self-report — the "I put my offer in this video's
// description" checkbox, snapshotted onto the project as
// publishedOfferSelfReport by markProjectPublished, the way
// publishedPackaging snapshots the packaging. The checkbox is only
// offered when a saved offer description exists, so a project carrying
// the snapshot was necessarily published after the offer was saved.
// Read from the same project list the stage counts above are built
// from, so every roadmap surface derives the same launch evidence.
export function hasOfferLaunchPublish(projects: any[]): boolean {
  return contentProjects(projects).some(
    (project) => isPublished(project) && project?.publishedOfferSelfReport === true,
  );
}

// The publish form's view of the saved-offer lookup (PR 4, Codex P2
// fix). The offer record arrives through a live subscription, so
// "no offer seen yet" is three different states, not one: the lookup
// is still running, it failed, or it resolved — with an offer, or
// with confirmed absence. Only the resolved states may accept a
// publish. While the lookup is unresolved, submitting would snapshot
// publishedOfferSelfReport: false onto the project even when the user
// does have a saved offer and the video carries it — and that snapshot
// cannot be repaired afterward, because markProjectPublished rejects
// already-published projects. So the form waits for the lookup (or a
// retry after a failure) instead of guessing.
export type OfferPublishGate =
  { status: 'loading' } | { status: 'error' } | { status: 'resolved'; offer: RoadmapOffer | null };

export const offerPublishGateLoading: OfferPublishGate = { status: 'loading' };

export function resolveOfferPublishGate(offer: RoadmapOffer | null): OfferPublishGate {
  return { status: 'resolved', offer };
}

export function failOfferPublishGate(): OfferPublishGate {
  return { status: 'error' };
}

// A retry re-enters the loading state; the form resubscribes and the
// next snapshot resolves the gate again.
export function retryOfferPublishGate(): OfferPublishGate {
  return { status: 'loading' };
}

export function publishBlockedByOfferGate(gate: OfferPublishGate): boolean {
  return gate.status !== 'resolved';
}

// The value snapshotted by a publish. A checked box only counts once
// the lookup has resolved with an offer present; a resolved absence
// publishes with no report, exactly like a publish made before the
// offer step existed.
export function offerSelfReportFromGate(gate: OfferPublishGate, checked: boolean): boolean {
  return gate.status === 'resolved' && gate.offer !== null && checked;
}

// The stage the Studio page should open on: the earliest workflow stage that
// has the user's work, or Ideas when they have no projects yet.
export function earliestWorkflowStageWithWork(projects: any[]): WorkflowStageId {
  const counts = countProjectsByWorkflowStage(projects);
  if (counts.ideas > 0) return 'ideas';
  if (counts.drafts > 0) return 'drafts';
  if (counts.published > 0) return 'published';
  return 'ideas';
}

// The stage the Studio page should open on when navigation carried an
// explicit choice (the shell panel's stage buttons pass ?stage=): a valid
// requested stage wins outright — even when that stage has no projects yet,
// the user asked for it and the stage view shows its empty state — and
// anything else (missing, or not a workflow stage at all) falls back to the
// earliest stage with work.
export function initialWorkflowStage(requested: unknown, projects: any[]): WorkflowStageId {
  if (requested === 'ideas' || requested === 'drafts' || requested === 'published') {
    return requested;
  }
  return earliestWorkflowStageWithWork(projects);
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const templatePlatforms = new Map([
  ['Twitter', 'twitter'],
  ['TikTok', 'tiktok'],
  ['Instagram', 'instagram'],
  ['YouTube Shorts', 'youtube'],
]);

export function templatePlatform(value: unknown): string | undefined {
  return templatePlatforms.get(text(value));
}

export function makeProjectDraft(userId: string, seed: any = {}, kind: StarterKind = 'blank') {
  const title = text(seed?.title).trim();
  const hook = text(seed?.hook).trim();
  const detail = kind === 'idea' ? text(seed?.description) : text(seed?.body);
  const body = [
    hook && `Hook: ${hook}`,
    detail && `${kind === 'idea' ? 'Concept' : 'Script'}: ${detail}`,
  ]
    .filter(Boolean)
    .join('\n\n');
  const platform = kind === 'template' ? templatePlatform(seed?.platform) : 'youtube';
  if (!platform)
    throw new Error(
      'This template’s platform is not supported in the editor. Choose a different template.',
    );
  return {
    userId,
    name: (title || 'Untitled Content').slice(0, 99),
    type: 'content' as const,
    status: 'Draft' as const,
    data: { title, body, platform },
  };
}
