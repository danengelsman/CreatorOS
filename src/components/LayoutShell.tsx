import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  UsersThree,
  List as Menu,
  X,
  SignOut as LogOut,
  UserCircle,
  House,
  PenNib,
  Hexagon,
  Path,
  ChartLineUp,
  Gauge,
  BookOpen,
  ShieldCheck,
  GridFour,
  Columns,
  Sparkle,
  PenNib as PenTool,
  ArrowUpRight,
} from '@phosphor-icons/react';
import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import { logout } from '@/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { useWorkspaceStore, selectBrand, selectProjects } from '@/store/workspaceStore';
import { ensureFirstDollarJourney, watchFirstDollarJourney } from '@/services/firstDollarJourney';
import { type FirstDollarJourney } from '@/firstDollarJourney';
import { watchRoadmapOffer } from '@/services/roadmapOffer';
import { type RoadmapOffer } from '@/roadmapOffer';
import VerificationBanner from '@/components/VerificationBanner';
import { RouteErrorBoundary } from '@/components/RouteErrorBoundary';
import BrandIcon from '@/components/BrandIcon';
import MadeWithLove from '@/components/MadeWithLove';
import { ContentStudioWorkflow } from '@/components/ContentStudioWorkflow';
import {
  countProjectsByWorkflowStage,
  earliestWorkflowStageWithWork,
  hasOfferLaunchPublish,
  type WorkflowStageId,
} from '@/components/studio/studioHubHelpers';
import { RoadmapStepper, ROADMAP_STEPS } from '@/components/RoadmapStepper';
import { deriveRoadmapProgress } from '@/roadmapProgress';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: House, path: '/dashboard' },
  { id: 'studio', label: 'Studio', icon: PenNib, path: '/studio' },
  { id: 'brand', label: 'Brand Kit', icon: Hexagon, path: '/brand' },
  { id: 'roadmap', label: 'Roadmap', icon: Path, path: '/roadmap' },
  { id: 'hub', label: 'Creator Hub', icon: UsersThree, path: '/hub' },
  { id: 'reports', label: 'Reports', icon: ChartLineUp, path: '/reports' },
  { id: 'metrics', label: 'Metrics', icon: Gauge, path: '/metrics' },
  { id: 'profile', label: 'Profile', icon: UserCircle, path: '/profile' },
  { id: 'help', label: 'Help', icon: BookOpen, path: '/help' },
  { id: 'support', label: 'Support', icon: ShieldCheck, path: '/support' },
];

// Profile is deliberately not a nav item: it lives on the sidebar footer
// user card and the header avatar (AE-13 — it used to appear three times
// in one shell).
const NAV_GROUPS = [
  { title: 'Workspace', items: ['home', 'studio', 'brand'] },
  { title: 'Growth', items: ['roadmap', 'hub', 'reports', 'metrics'] },
  { title: 'Settings', items: ['help', 'support'] },
];

// Home is the only three-panel route: the Studio canvas and the Roadmap
// page are destinations with their own full content, so the side panels
// no longer squeeze them at wide viewports (AE-16).
const THREE_PANEL_ROUTES = ['/dashboard'];

export default function LayoutShell({ children, user }: { children: React.ReactNode; user: any }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const auth = useAuth();
  const token = auth.workspaceToken?.uid === auth.user?.uid ? auth.workspaceToken : null;
  const workspaceState = useWorkspaceStore();
  const brand = selectBrand(workspaceState, token);
  const projects = selectProjects(workspaceState, token);
  const [firstDollar, setFirstDollar] = useState<FirstDollarJourney | null>(null);
  const [offerRecord, setOfferRecord] = useState<RoadmapOffer | null>(null);
  const userPhoto = user?.photoURL || '';
  const userName = user?.displayName || user?.email?.split('@')?.[0] || 'Creator';

  // The side panels show live data, not placeholders: the Roadmap panel reads
  // the saved First Dollar journey (same source as Home), and the Content
  // Studio panel counts the user's real content projects.
  useEffect(() => {
    if (!user?.uid) return;
    let active = true;
    let unsubscribe = () => {};
    ensureFirstDollarJourney(user.uid)
      .then((result) => {
        if (!active) return;
        setFirstDollar(result);
        unsubscribe = watchFirstDollarJourney(
          user.uid,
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
  }, [user?.uid]);

  // The saved offer description (Framework item 1, PR 3) feeds the same
  // progress model below, so this panel's offer checkmark agrees with
  // the Roadmap page's — the record is watched, not ensured: it exists
  // only once the user has saved a description.
  useEffect(() => {
    if (!user?.uid) return;
    let active = true;
    const unsubscribe = watchRoadmapOffer(
      user.uid,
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
  }, [user?.uid]);

  const isThreePanelRoute = THREE_PANEL_ROUTES.some((route) => location.pathname.startsWith(route));

  // The side panels render on Home only (AE-16): there Today is the
  // primary content and the panels are persistent navigation. The Studio
  // and Roadmap pages already contain the panels' content in fuller form,
  // so they get the full width instead.
  const showStudioPanel = isThreePanelRoute;
  const showRoadmapPanel = isThreePanelRoute;

  // The header names the current screen, using the nav's own labels
  // (AE-12): the longest nav path that prefixes the current pathname
  // wins, so nested routes still name their section.
  const currentScreenName =
    NAV_ITEMS.filter((item) => location.pathname.startsWith(item.path)).sort(
      (a, b) => b.path.length - a.path.length,
    )[0]?.label ?? 'CreatorOS';

  // Same pipeline-column counts the Studio page and hub lists use, so the
  // side panel's stepper agrees with the columns it labels. The panel's
  // highlighted stage is the earliest stage with work — the same rule the
  // Studio page opens with — not a fixed local default (navigation
  // audit F3).
  const stageCounts = countProjectsByWorkflowStage(projects);
  const studioActiveStage = earliestWorkflowStageWithWork(projects);

  // Per-step state comes from the one progress model (src/roadmapProgress.ts),
  // same as Home and the Roadmap route. Evidence is the shared stage count
  // above (a raw status test would call every fresh project a draft: they
  // are created with status 'Draft' but sit in the Ideas stage, so this
  // panel would point at first_content while Home doesn't).
  const progress = deriveRoadmapProgress({
    journey: firstDollar,
    hasBrand: !!brand,
    stageCounts,
    publishedCount: stageCounts.published,
    savedOffer: offerRecord?.description ?? null,
    // PR 4: the same launch publish evidence the Roadmap page reads,
    // from the same project list, so the panel's launch checkmark
    // agrees with the page's.
    publishedWithOffer: hasOfferLaunchPublish(projects),
  });
  const currentStepId = progress.currentStepId;
  const stepStates = Object.fromEntries(progress.steps.map((s) => [s.stepId, s.state]));
  const studioStages = [
    {
      id: 'ideas' as const,
      label: 'Ideas',
      count: stageCounts.ideas,
      icon: <Sparkle className="h-5 w-5" weight="bold" />,
      color: 'var(--accent)',
      description: 'Capture & refine concepts',
    },
    {
      id: 'drafts' as const,
      label: 'Drafts',
      count: stageCounts.drafts,
      icon: <PenTool className="h-5 w-5" weight="bold" />,
      color: '#8faa6e',
      description: 'Write & polish content',
    },
    {
      id: 'published' as const,
      label: 'Published',
      count: stageCounts.published,
      icon: <ArrowUpRight className="h-5 w-5" weight="bold" />,
      color: '#d89b5c',
      description: 'Live & performing',
    },
  ];

  const handleStepClick = (stepId: string) => {
    if (stepId === 'brand') void navigate({ to: '/brand' });
    else if (stepId === 'first_content') void navigate({ to: '/studio' });
    // Audience's work is publishing again, which happens in Studio —
    // same target as the Roadmap page's own step click.
    else if (stepId === 'audience') void navigate({ to: '/studio' });
    // Offer's work is the answer-in-place task on the Roadmap page
    // (PR 3); its old /studio target was a placeholder. It falls
    // through to /roadmap, where the task panel lives.
    // Launch's work is a publish in Studio (PR 4) — same reasoning as
    // audience, one step later.
    else if (stepId === 'launch') void navigate({ to: '/studio' });
    else void navigate({ to: '/roadmap' });
  };

  return (
    <div className="flex h-screen bg-[var(--bg-primary)] text-[var(--label-primary)] font-sans overflow-hidden">
      {/* Mobile / Quick drawer rendered first so when opened, its links receive focus and clicks */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 lg:bg-black/20 z-[60] backdrop-blur-sm lg:backdrop-blur-none"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <motion.nav
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="fixed top-[env(safe-area-inset-top,0px)] left-0 bottom-0 w-[280px] lg:top-[calc(env(safe-area-inset-top,0px)+60px)] lg:left-4 lg:bottom-auto lg:w-80 card-glass shadow-[var(--shadow-strong)] z-[65] max-h-[100dvh] lg:max-h-[80vh] overflow-y-auto custom-scrollbar border-r lg:border border-white/10"
            >
              <div className="p-4 lg:p-2 space-y-6 lg:space-y-4">
                <div className="flex lg:hidden items-center justify-between pb-2 border-b border-white/10">
                  <div className="flex items-center gap-2 text-[var(--accent)]">
                    <Menu size={24} strokeWidth={1.5} />
                    <span className="font-bold text-lg tracking-tight text-[var(--label-primary)]">
                      Creator<span className="text-[var(--accent)]">OS</span>
                    </span>
                  </div>
                  <button
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-2 text-[var(--label-secondary)] hover:text-[var(--label-primary)] focus-ring"
                  >
                    <X size={24} />
                  </button>
                </div>

                {NAV_GROUPS.map((group, groupIdx) => {
                  const groupItems = group.items
                    .map((id) => NAV_ITEMS.find((item) => item.id === id))
                    .filter((item): item is (typeof NAV_ITEMS)[number] => Boolean(item));
                  if (groupItems.length === 0) return null;

                  return (
                    <div key={groupIdx} className="space-y-1">
                      {group.title !== 'Main' && (
                        <h4 className="px-4 py-2 text-micro font-bold tracking-wider text-[var(--label-tertiary)] uppercase">
                          {group.title}
                        </h4>
                      )}
                      {groupItems.map((item) => (
                        <Link
                          key={item.id}
                          to={item.path as any}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className="w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all group text-[var(--label-secondary)] hover:bg-white/5 hover:text-[var(--label-primary)] focus-ring"
                        >
                          <div className="flex items-center gap-3">
                            <item.icon size={20} className="flex-shrink-0" />
                            <span className="font-semibold text-base">{item.label}</span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  );
                })}

                <div className="my-4 border-t border-white/10" />
                <button
                  onClick={async () => {
                    try {
                      await logout();
                    } catch (err) {
                      console.error('Logout failed:', err);
                    }
                    window.location.href = '/';
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 text-[var(--system-red)] hover:bg-white/5 transition-colors rounded-xl mb-8 lg:mb-0 focus-ring"
                >
                  <LogOut size={20} />
                  <span className="text-base font-semibold">Logout</span>
                </button>
              </div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>

      {/* Persistent Desktop Sidebar matching 3D Mockup */}
      <aside className="hidden lg:flex flex-col w-64 bg-[var(--surface-2)] border-r border-white/10 shrink-0 h-screen select-none z-30">
        {/* Brand Wordmark & Hexagon Icon */}
        <div className="h-16 flex items-center px-5 border-b border-white/10 gap-3 shrink-0">
          <BrandIcon size={24} strokeWidth={1.8} className="text-[var(--accent)]" />
          <div className="flex flex-col">
            <div className="flex items-center tracking-tight text-[17px] font-bold">
              <span className="text-[var(--label-primary)]">Creator</span>
              <span className="text-[var(--accent)]">OS</span>
            </div>
            <span className="text-micro font-semibold tracking-wider text-[var(--label-tertiary)] uppercase">
              From First Post to First Dollar
            </span>
          </div>
        </div>

        {/* Navigation list */}
        <div className="flex-1 overflow-y-auto p-3 space-y-5 custom-scrollbar">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <div className="px-3 pb-2 text-micro font-bold uppercase tracking-wider text-[var(--label-tertiary)]">
                {group.title}
              </div>
              <div className="space-y-1">
                {group.items.map((id) => {
                  const item = NAV_ITEMS.find((entry) => entry.id === id);
                  if (!item) return null;
                  return (
                    <Link
                      key={item.id}
                      to={item.path as any}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-[var(--label-secondary)] hover:text-[var(--label-primary)] hover:bg-white/5 text-sm font-medium"
                      activeProps={{
                        className:
                          'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-[var(--accent)] bg-[var(--accent-soft)] border border-[var(--accent)]/30 text-sm font-semibold',
                      }}
                    >
                      <item.icon size={19} className="flex-shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Sidebar user footer */}
        <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
          <Link
            to="/profile"
            className="flex items-center gap-3 px-3 py-2 rounded-xl text-micro font-medium text-[var(--label-secondary)] hover:text-[var(--label-primary)] hover:bg-white/5 transition-colors focus-ring"
          >
            <UserCircle size={18} />
            <span className="truncate">{userName}</span>
          </Link>
          <button
            onClick={async () => {
              try {
                await logout();
              } catch (err) {
                console.error('Logout failed:', err);
              }
              window.location.href = '/';
            }}
            className="w-full flex items-center gap-3 px-3 py-2 text-micro font-semibold text-[var(--system-red)] hover:bg-white/5 transition-colors rounded-xl focus-ring"
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden relative">
        {/* Navigation Bar (Header) */}
        <header className="glass-regular border-b border-white/10 flex items-center justify-between px-4 lg:px-8 h-[52px] lg:h-[60px] shrink-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 -ml-2 flex items-center gap-2 text-[var(--accent)] hover:opacity-80 transition-opacity focus-ring"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? (
                <X size={22} strokeWidth={1.5} />
              ) : (
                <Menu size={22} strokeWidth={1.5} />
              )}
              <span className="font-bold text-lg lg:hidden tracking-tight text-[var(--label-primary)]">
                Creator<span className="text-[var(--accent)]">OS</span>
              </span>
            </button>

            <div className="hidden lg:flex items-center gap-3">
              <span className="font-semibold text-[16px] text-[var(--label-primary)] tracking-tight">
                {currentScreenName}
              </span>
            </div>
          </div>

          <div className="flex lg:hidden flex-col items-center flex-1 justify-center h-full">
            <span className="font-semibold text-[15px] tracking-[-0.014em]">
              {currentScreenName}
            </span>
          </div>

          <div className="flex justify-end items-center gap-3">
            <Link
              to="/profile"
              aria-label="Profile"
              className="cursor-pointer active:scale-95 transition-transform flex items-center justify-center w-8 h-8 rounded-full border border-white/10 overflow-hidden bg-[var(--surface-2)] shadow-sm relative"
            >
              {userPhoto ? (
                <img
                  src={userPhoto}
                  alt=""
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserCircle size={20} weight="fill" className="text-[var(--label-tertiary)]" />
              )}
              <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-[var(--system-green)] border-2 border-[var(--surface-1)]" />
            </Link>
          </div>
        </header>

        {/* Phase A — soft email-verification nudge (never a hard block).
            In-flow here (not the overlay the banner uses during onboarding)
            so it pushes the workspace down instead of covering the top of
            the side panels. */}
        <VerificationBanner user={user} position="in-flow" />

        {/* Three-Panel Desktop Layout — engages only above 1440px, so at
            1280px the shell falls back to the single-column layout and the
            Studio kanban is not squeezed. The center column uses
            minmax(0,1fr) (not bare 1fr, which refuses to shrink below its
            content's min-content width and pushed the grid past the
            viewport) and the grid wrapper has min-w-0 so it can never grow
            wider than the main area. */}
        {isThreePanelRoute ? (
          <main className="flex-1 overflow-hidden flex min-[1440px]:px-0 min-[1440px]:py-0">
            <div
              className={`flex flex-1 h-full min-w-0 min-[1440px]:grid min-[1440px]:gap-4 min-[1440px]:p-4 min-[1440px]:h-full ${
                showStudioPanel && showRoadmapPanel
                  ? 'min-[1440px]:grid-cols-[280px_minmax(0,1fr)_320px]'
                  : showStudioPanel
                    ? 'min-[1440px]:grid-cols-[280px_minmax(0,1fr)]'
                    : 'min-[1440px]:grid-cols-[minmax(0,1fr)_320px]'
              }`}
            >
              {/* Left Panel - Content Studio (not on /studio: the route
                  renders its own workflow there) */}
              {showStudioPanel && (
                <aside className="hidden min-[1440px]:flex flex-col h-full min-w-0 card-glass border border-white/10 overflow-hidden">
                  <div className="p-4 border-b border-white/10 flex items-center gap-2">
                    <GridFour size={18} className="text-[var(--accent)] shrink-0" />
                    <h3 className="font-semibold text-[var(--label-primary)]">Content Studio</h3>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4">
                    <ContentStudioWorkflow
                      stages={studioStages}
                      activeStage={studioActiveStage}
                      // The panel is navigation, not a second Studio
                      // page: clicking a stage goes to the Studio page
                      // instead of only relighting the panel (audit F3).
                      // The clicked stage rides along as ?stage= so the
                      // Studio page opens on that stage's list, not on
                      // its derived default. The stepper only ever
                      // passes the three workflow stage ids.
                      onStageChange={(stageId) =>
                        void navigate({
                          to: '/studio',
                          search: { stage: stageId as WorkflowStageId },
                        })
                      }
                      compact
                    />
                  </div>
                </aside>
              )}

              {/* Center Panel - Main Workspace. Below the lg breakpoint the
                  fixed bottom nav overlays the page, so the column carries
                  bottom padding that clears it (same clearance the
                  single-panel branch already has); the footer must never
                  sit underneath the nav. */}
              <section className="flex-1 flex flex-col min-w-0 overflow-y-auto overflow-x-hidden custom-scrollbar pb-[calc(env(safe-area-inset-bottom,0px)+80px)] lg:pb-0 min-[1440px]:overflow-y-auto">
                <RouteErrorBoundary
                  onGoHome={() => {
                    window.location.href = '/dashboard';
                  }}
                >
                  {/* No min-h-0 here: the wrapper must grow with the page so the
                      footer below stays below the content. With min-h-0 the
                      wrapper was capped at the section height, the page spilled
                      out over the footer, and the footer intercepted clicks on
                      the page (e.g. Studio's "New project" button). */}
                  {/* The route root is a flex item of this column: without
                      min-w-0 on a wrapper it keeps its min-content width
                      (a long nowrap step title made /roadmap 522px wide at
                      a 390px viewport, clipped at the right edge). The
                      wrapper lets every route shrink to the column. */}
                  <div className="flex-1 flex flex-col min-w-0">
                    <div className="min-w-0">{children}</div>
                  </div>
                </RouteErrorBoundary>

                <footer className="mt-16 pt-6 pb-2 border-t border-white/10 min-[1440px]:border-t-0 min-[1440px]:pt-0 min-[1440px]:mt-0">
                  <MadeWithLove />
                </footer>
              </section>

              {/* Right Panel - Roadmap (not on /roadmap: the route renders
                  its own steppers there) */}
              {showRoadmapPanel && (
                <aside className="hidden min-[1440px]:flex flex-col h-full min-w-0 card-glass border border-white/10 overflow-hidden">
                  <div className="p-4 border-b border-white/10 flex items-center gap-2">
                    <Columns size={18} className="text-[var(--accent)] shrink-0" />
                    <h3 className="font-semibold text-[var(--label-primary)]">Roadmap</h3>
                  </div>
                  <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 custom-scrollbar">
                    <RoadmapStepper
                      // The shared ROADMAP_STEPS list, rendered with its
                      // compact shortTitle/shortDescription variants where
                      // the constant provides them — this narrow panel is
                      // why the short fields exist. The steps, order, and
                      // phases are the same objects every other surface
                      // renders, so the panel cannot drift from them.
                      steps={ROADMAP_STEPS.map((step) => ({
                        ...step,
                        title: step.shortTitle ?? step.title,
                        description: step.shortDescription ?? step.description,
                      }))}
                      currentStepId={currentStepId}
                      stepStates={stepStates}
                      onStepClick={handleStepClick}
                    />
                  </div>
                </aside>
              )}
            </div>
          </main>
        ) : (
          <main className="flex-1 overflow-y-auto px-4 lg:px-10 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+80px)] lg:pb-12">
            <div className="max-w-[1400px] mx-auto min-h-full flex flex-col justify-between">
              <RouteErrorBoundary
                onGoHome={() => {
                  window.location.href = '/dashboard';
                }}
              >
                <div className="flex-1">{children}</div>
              </RouteErrorBoundary>

              <footer className="mt-16 pt-6 pb-2 border-t border-white/10">
                <MadeWithLove />
              </footer>
            </div>
          </main>
        )}

        {/* Bottom Navigation - Safe Area Aware */}
        <nav className="fixed bottom-0 left-0 right-0 z-[60] lg:hidden glass-thick border-t border-white/10 px-2 pb-[env(safe-area-inset-bottom,4px)] pt-1 h-[calc(env(safe-area-inset-bottom,0px)+64px)]">
          <div className="flex items-center justify-around h-full">
            {/* The fifth slot is Metrics, not Profile: Profile already
                lives on the header avatar right above this bar (AE-13). */}
            {NAV_ITEMS.filter((item) =>
              ['home', 'studio', 'brand', 'roadmap', 'metrics'].includes(item.id),
            ).map((item) => (
              <Link
                key={item.id}
                to={item.path}
                className="flex flex-col items-center justify-center flex-1 gap-1 py-2 text-[var(--label-secondary)] hover:text-[var(--accent)] transition-colors active:scale-95 focus-ring"
              >
                <item.icon size={23} />
                <span className="text-micro font-medium tracking-[0.01em]">{item.label}</span>
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
