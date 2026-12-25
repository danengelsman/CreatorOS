import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CaretRight as ChevronRight,
  Eye,
  PenNib as PenTool,
  Target,
  TrendUp,
  Users,
  VideoCamera,
} from '@phosphor-icons/react';
import { motion } from 'motion/react';
import { authorizedFetch } from '../firebase';
import DailyGoalTracker from './DailyGoalTracker';
import Today from './Today';
import { pickResumeDraft } from './dashboardHelpers';
import { calculateOneLever } from '@/services/telemetry';
import { AIMentorEntry } from './premium/AIMentorEntry';
import { InsightCard } from './premium/InsightCard';

export default function Dashboard({
  brand,
  setActiveTab,
  user,
  userData,
  projects = [],
  isProjectsLoading = false,
  projectsLoadError = false,
  onOpenProject,
}: {
  brand: any;
  setActiveTab: (tab: string) => void;
  user: any;
  userData?: any;
  projects?: any[];
  isProjectsLoading?: boolean;
  projectsLoadError?: boolean;
  onOpenProject?: (project: any) => void;
}) {
  const [summary, setSummary] = useState<any>(null);
  // Whether a YouTube channel is connected: true/false once the accounts
  // check settles, null while it is loading or if it failed. Only a
  // confirmed false swaps the stat tiles for the connect line below — a
  // failed check must never tell a possibly-connected user to connect.
  const [youtubeConnected, setYoutubeConnected] = useState<boolean | null>(null);
  const [loadKey] = useState(0);

  useEffect(() => {
    let isMounted = true;

    const loadSummary = async () => {
      try {
        const res = await authorizedFetch('/api/analytics/summary');
        if (isMounted && res?.success) {
          setSummary(res.summary);
        }
      } catch (err) {
        console.warn('Analytics summary note:', err);
      }
    };

    if (user) loadSummary();

    return () => {
      isMounted = false;
    };
  }, [user, loadKey]);

  // Connection state comes from the accounts list — the same
  // /api/accounts source the Integrations page uses — not from the
  // summary: the summary reports numeric zeros for unconnected users,
  // which are indistinguishable from a connected channel's real zeros.
  useEffect(() => {
    if (!user?.uid) return;
    let isMounted = true;
    authorizedFetch('/api/accounts')
      .then((accounts) => {
        if (!isMounted || !Array.isArray(accounts)) return;
        setYoutubeConnected(accounts.some((account: any) => account?.platform === 'youtube'));
      })
      .catch((err) => {
        console.warn('Connected accounts note:', err);
      });
    return () => {
      isMounted = false;
    };
  }, [user?.uid]);

  const hasSignal =
    (summary?.totalFollowers || 0) > 0 ||
    (summary?.totalViews || 0) > 0 ||
    (summary?.totalVideos ?? summary?.youtube?.videos ?? 0) > 0;

  // "Your best next move": the single highest-leverage action, computed
  // from the user's real data (same calculation as before — Audit PR 5
  // renamed the card in plain words; the engine is unchanged).
  const oneLever = useMemo(
    () => calculateOneLever(userData || {}, projects || []),
    [userData, projects],
  );

  const handleOneLeverAction = () => {
    if (!oneLever) return;
    const projectId = oneLever.action.params?.projectId;
    if (projectId) {
      const project = projects.find((item) => item.id === projectId);
      if (project && onOpenProject) {
        onOpenProject(project);
        return;
      }
    }
    if (oneLever.action.path === '/brand') setActiveTab('brand');
    else setActiveTab('create');
  };

  // The First Dollar journey (Today, above) is the one progress system on
  // Home. The old analytics milestone count ("N of 3 milestones complete",
  // with 'Publish five pieces' counting every project regardless of status)
  // competed with it and is removed: workspace indicators stay informational
  // only, and progress is never inferred from analytics milestones, which
  // are not evidence of completion.
  const milestoneBrandKit = !!brand;

  const contentProjects = projects.filter((project) => project.type === 'content');
  // Audit PR 5: this promotion used to be chosen — and advanced — by the
  // hidden creatorJourney mission record. Home no longer reads or writes
  // that record; pickResumeDraft states the plain rule (see
  // dashboardHelpers.ts). The mission service and its stored data are
  // untouched.
  const firstDraft = pickResumeDraft(contentProjects);

  // Contextual insights based on state. This useMemo MUST stay above the
  // loading/error early returns below: a hook called after an early return
  // changes the hook count once loading finishes, and React throws
  // "Rendered more hooks than during the previous render" — the onboarding
  // handoff hit exactly that in CI, crashing Home to the error boundary.
  const insights = useMemo(() => {
    const items: Array<{
      title: string;
      description: string;
      insightType: 'growth' | 'action' | 'observation' | 'milestone';
      actionLabel?: string;
      onAction?: () => void;
    }> = [];

    if (!milestoneBrandKit) {
      items.push({
        title: 'Define your brand system',
        description: 'Lock in positioning, visual language, and voice before you publish.',
        insightType: 'action',
        actionLabel: 'Open Brand Kit',
        onAction: () => setActiveTab('brand'),
      });
    } else if (projects.length === 0) {
      items.push({
        title: 'Create your first project',
        description: 'Turn your brand strategy into a publish-ready piece of content.',
        insightType: 'action',
        actionLabel: 'Start creating',
        onAction: () => setActiveTab('create'),
      });
    } else if (!hasSignal) {
      items.push({
        title: 'Connect a growth channel',
        description:
          'Connect your YouTube channel so your next steps are based on your real numbers.',
        insightType: 'action',
        actionLabel: 'Connect channels',
        onAction: () => setActiveTab('profile'),
      });
    } else {
      items.push({
        title: 'Build on your momentum',
        description: 'Your foundation is active. Create the next piece that compounds your reach.',
        insightType: 'growth',
        actionLabel: 'Open studio',
        onAction: () => setActiveTab('create'),
      });
    }

    return items;
  }, [milestoneBrandKit, projects.length, hasSignal, setActiveTab]);

  if (isProjectsLoading) {
    return (
      <p className="px-6 py-12 text-caption text-[var(--label-secondary)]" role="status">
        Finding where you left off...
      </p>
    );
  }
  if (projectsLoadError) {
    return (
      <p className="px-6 py-12 text-caption text-[var(--label-secondary)]" role="alert">
        We could not load your projects. Refresh the page to resume your work.
      </p>
    );
  }

  const openProject = (project: any) => {
    if (project?.type === 'content' && onOpenProject) onOpenProject(project);
    else setActiveTab('create');
  };

  const recentProjects = contentProjects
    .filter((project) => project.id !== firstDraft?.id)
    .slice(0, 3);

  // Stat tiles (redesign mockup row). Values come from the analytics summary
  // already loaded above. A tile renders a dash when the summary has no real
  // figure for it. When the accounts check confirms no YouTube channel is
  // connected, the row is replaced by a plain connect line below instead of
  // tiles that can only ever show placeholder zeros. There is no Impressions
  // tile: the summary reports views, not impressions, and a permanently
  // empty tile helps no one.
  const formatStatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toLocaleString();
  };
  const statValue = (value: unknown, format: (n: number) => string) =>
    typeof value === 'number' && Number.isFinite(value) ? format(value) : '—';
  const statTiles = [
    {
      label: 'Subscribers',
      icon: Users,
      value: statValue(summary?.youtube?.subscribers ?? summary?.totalFollowers, formatStatNumber),
    },
    {
      label: 'Total Views',
      icon: Eye,
      value: statValue(summary?.youtube?.views ?? summary?.totalViews, formatStatNumber),
    },
    {
      label: 'YouTube Videos',
      icon: VideoCamera,
      value: statValue(summary?.youtube?.videos ?? summary?.totalVideos, formatStatNumber),
    },
  ];
  return (
    <div className="relative isolate pb-20 pt-4 lg:pt-6 custom-scrollbar overflow-x-clip">
      {/* Ambient studio lighting: warm amber and graphite. The glow bleeds
          8% past the container on each side; overflow-x-clip keeps that
          bleed from widening the page (the center column scrolled
          sideways because of it) without creating a nested scroller. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[-8%] top-[-120px] -z-10 h-[620px] overflow-hidden"
      >
        <div className="absolute left-[10%] top-16 h-72 w-72 rounded-full bg-[var(--accent-soft)] blur-[120px]" />
        <div className="absolute right-[8%] top-0 h-80 w-80 rounded-full bg-[var(--accent-soft)] blur-[130px]" />
      </div>

      {/* Primary: Today Hero */}
      <Today user={user} setActiveTab={setActiveTab} />

      {/* Stat Tiles — or, when the accounts check confirms no YouTube
          channel is connected yet, one plain line saying what to do
          about it. While the check is pending or if it failed, the tiles
          render as before. */}
      {youtubeConnected === false ? (
        <section aria-label="Creator stats" className="my-6">
          <div className="card-glass p-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[15px] text-[var(--label-secondary)]">
              Connect YouTube to see your real numbers.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="inline-flex items-center gap-1 font-semibold text-[var(--accent)]"
            >
              Connect YouTube
              <ArrowRight size={16} />
            </button>
          </div>
        </section>
      ) : (
        <section
          aria-label="Creator stats"
          className="grid grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6 my-6"
        >
          {statTiles.map((tile) => (
            <div key={tile.label} className="card-glass p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/20 text-[var(--accent)] mb-3">
                <tile.icon size={20} weight="duotone" />
              </div>
              <div className="text-headline font-semibold text-[var(--label-primary)]">
                {tile.value}
              </div>
              <p className="mt-1 text-caption text-[var(--label-secondary)]">{tile.label}</p>
            </div>
          ))}
        </section>
      )}

      {/* Pick up where you left off — open a project from Home */}
      {(firstDraft || recentProjects.length > 0) && (
        <section aria-label="Pick up where you left off" className="card-glass p-5 md:p-6 my-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-headline">Pick up where you left off</h2>
            <button
              type="button"
              onClick={() => setActiveTab('create')}
              className="text-micro font-semibold text-[var(--accent)]"
            >
              See all in Studio
            </button>
          </div>
          {firstDraft && (
            <button
              type="button"
              onClick={() => openProject(firstDraft)}
              className="flex w-full items-center justify-between gap-4 rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-4 text-left transition-all hover:border-[var(--accent)]/60 focus-ring"
            >
              <span className="min-w-0">
                <span className="block text-micro font-semibold text-[var(--accent)]">
                  Continue your draft
                </span>
                <span className="mt-1 block truncate text-title font-semibold text-[var(--label-primary)]">
                  {firstDraft.name || firstDraft.title || 'Your draft'}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5 text-micro font-semibold text-[var(--accent)]">
                Continue in Studio <ChevronRight size={12} />
              </span>
            </button>
          )}
          {recentProjects.length > 0 && (
            <div className="mt-3 divide-y divide-white/10">
              {recentProjects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => openProject(project)}
                  className="flex w-full items-center justify-between gap-4 py-3 text-left focus-ring"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-caption font-semibold text-[var(--label-primary)]">
                      {project.name || project.title || 'Untitled project'}
                    </span>
                    <span className="mt-0.5 block text-micro text-[var(--label-secondary)]">
                      {project.status || 'Draft'}
                      {project.data?.platform ? ` · ${project.data.platform}` : ''}
                    </span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-[var(--label-tertiary)]" />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3 Supporting Modules */}
      <section
        aria-label="Core studio modules"
        className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6 my-6"
      >
        {/* Module 1: Content Studio */}
        <motion.button
          onClick={() => setActiveTab('create')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setActiveTab('create');
            }
          }}
          className="card-glass p-5 group transition-all hover:-translate-y-1 hover:border-[var(--accent)]/40 hover:shadow-[var(--shadow-medium)] focus-ring"
          whileTap={{ scale: 0.98 }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/20 text-[var(--accent)]">
              <PenTool size={20} weight="duotone" />
            </div>
            <ArrowRight
              size={16}
              className="text-[var(--label-tertiary)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all"
            />
          </div>
          <h3 className="text-title font-semibold text-[var(--label-primary)] group-hover:text-[var(--accent)] transition-colors">
            Content Studio
          </h3>
          <p className="mt-1.5 text-caption text-[var(--label-secondary)] leading-relaxed">
            Plan, create and repurpose content that grows your audience.
          </p>
          <div className="mt-4 flex items-center gap-1.5 text-micro font-semibold text-[var(--accent)]">
            <span>Open Studio</span>
            <ChevronRight size={12} />
          </div>
        </motion.button>

        {/* Module 2: Brand Kit */}
        <motion.button
          onClick={() => setActiveTab('brand')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setActiveTab('brand');
            }
          }}
          className="card-glass p-5 group transition-all hover:-translate-y-1 hover:border-[var(--accent)]/40 hover:shadow-[var(--shadow-medium)] focus-ring"
          whileTap={{ scale: 0.98 }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/20 text-[var(--accent)]">
              <Target size={20} weight="duotone" />
            </div>
            <ArrowRight
              size={16}
              className="text-[var(--label-tertiary)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all"
            />
          </div>
          <h3 className="text-title font-semibold text-[var(--label-primary)] group-hover:text-[var(--accent)] transition-colors">
            Brand Kit
          </h3>
          <p className="mt-1.5 text-caption text-[var(--label-secondary)] leading-relaxed">
            Clarify your message, visuals and positioning.
          </p>
          <div className="mt-4 flex items-center gap-1.5 text-micro font-semibold text-[var(--accent)]">
            <span>{brand ? 'Review Brand System' : 'Establish Brand'}</span>
            <ChevronRight size={12} />
          </div>
        </motion.button>

        {/* Module 3: Your Roadmap */}
        <motion.button
          onClick={() => setActiveTab('roadmap')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setActiveTab('roadmap');
            }
          }}
          className="card-glass p-5 group transition-all hover:-translate-y-1 hover:border-[var(--accent)]/40 hover:shadow-[var(--shadow-medium)] focus-ring"
          whileTap={{ scale: 0.98 }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/20 text-[var(--accent)]">
              <TrendUp size={20} weight="duotone" />
            </div>
            <ArrowRight
              size={16}
              className="text-[var(--label-tertiary)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all"
            />
          </div>
          <h3 className="text-title font-semibold text-[var(--label-primary)] group-hover:text-[var(--accent)] transition-colors">
            Your Roadmap
          </h3>
          <p className="mt-1.5 text-caption text-[var(--label-secondary)] leading-relaxed">
            Follow the step-by-step path from first post to first dollar.
          </p>
          <div className="mt-4 flex items-center gap-1.5 text-micro font-semibold text-[var(--accent)]">
            <span>View Roadmap</span>
            <ChevronRight size={12} />
          </div>
        </motion.button>
      </section>

      {/* AI Mentor + Contextual Insights */}
      <section aria-label="AI mentor and contextual insights" className="space-y-4 my-6">
        {/* AI Mentor — inline chat panel (PR E); no navigation away */}
        <AIMentorEntry />

        {/* Contextual Insights — "Your best next move" is the bottom card */}
        <div className="space-y-3">
          {insights.map((insight, idx) => (
            <InsightCard
              key={idx}
              title={insight.title}
              description={insight.description}
              insightType={insight.insightType}
              actionLabel={insight.actionLabel}
              onAction={insight.onAction}
            />
          ))}
          {oneLever && (
            <InsightCard
              title={`Your best next move: ${oneLever.title}`}
              description={oneLever.description}
              insightType="action"
              actionLabel="Do this next"
              onAction={handleOneLeverAction}
            />
          )}
        </div>
      </section>

      {/* No in-page roadmap or Studio steppers here: the Roadmap lives on
          its own route (and the shell panel), the Studio stages on the
          Studio page. Home keeps Today, stats, resume, modules, and
          insights — stacking the steppers here duplicated them on the
          same screen (navigation audit F1). */}

      {/* Daily Goals — the one daily system on Home (Audit PR 5, Dan's
          Dec 23, 2026 call). The hidden mission record that used to run
          alongside it from this page is no longer read or advanced here;
          its service and stored data are left untouched. */}
      <DailyGoalTracker user={user} className="my-6" />
    </div>
  );
}
