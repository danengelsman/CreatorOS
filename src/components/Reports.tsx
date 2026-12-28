import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowsClockwise,
  CalendarCheck,
  CircleNotch,
  Lightbulb,
  Sparkle,
  WarningCircle,
  YoutubeLogo,
} from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import {
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Line,
  ComposedChart,
  Legend,
} from 'recharts';
import { authorizedFetch, db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { startOfWeek, endOfWeek, subWeeks, format, isWithinInterval } from 'date-fns';
import { isPublished, savedPublishedUrl } from './studio/studioHubHelpers';
import {
  buildRecommendations,
  fetchMetricsForVideos,
  mergeVideoMetrics,
  parseYouTubeVideoId,
  type PublishedVideoLink,
  type VideoMetricRow,
  type YoutubeMetricsResponse,
} from '../lib/metrics';
import { generateReportInsights } from '../services/gemini';
import type { ReportInsights } from '../services/geminiSchemas';
import { useWorkspaceStore } from '../store/workspaceStore';
import { getFriendlyError } from '../lib/friendlyError';

const getWeeklyGrowthData = (projectsList: any[]) => {
  const weeks: any[] = [];
  const now = new Date();

  for (let i = 5; i >= 0; i--) {
    const targetDate = subWeeks(now, i);
    const start = startOfWeek(targetDate, { weekStartsOn: 1 });
    const end = endOfWeek(targetDate, { weekStartsOn: 1 });

    const weeklyProjects = projectsList.filter((p) => {
      const pDate = p.scheduledDate || p.createdAt;
      if (!pDate) return false;
      try {
        const dateObj = pDate instanceof Date ? pDate : new Date(pDate);
        return isWithinInterval(dateObj, { start, end });
      } catch {
        return false;
      }
    });

    const drafts = weeklyProjects.filter((p) => p.status === 'Draft').length;
    const scheduled = weeklyProjects.filter((p) => p.status === 'Scheduled').length;
    const published = weeklyProjects.filter((p) => p.status === 'Published').length;

    weeks.push({
      name: `Wk ${format(start, 'd/M')}`,
      Draft: drafts,
      Scheduled: scheduled,
      Published: published,
      total: weeklyProjects.length,
    });
  }

  let cumulative = 0;
  return weeks.map((w) => {
    cumulative += w.total;
    return {
      ...w,
      Cumulative: cumulative,
    };
  });
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-[var(--bg-tertiary)] border border-[var(--separator)] p-3 rounded-xl shadow-lg text-xs space-y-1.5 backdrop-blur-md">
        <p className="font-semibold text-[var(--label-primary)]">{label}</p>
        {payload.map((item: any, idx: number) => {
          const color =
            item.name === 'Published'
              ? '#0FA968'
              : item.name === 'Scheduled'
                ? 'var(--accent)'
                : item.name === 'Draft'
                  ? '#8A8175'
                  : 'var(--accent)';
          return (
            <div key={idx} className="flex items-center gap-6 justify-between">
              <span className="flex items-center gap-1.5" style={{ color }}>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                {item.name}:
              </span>
              <span className="font-bold text-[var(--label-primary)]">{item.value}</span>
            </div>
          );
        })}
      </div>
    );
  }
  return null;
};

type MetricsState =
  | { kind: 'loading' }
  | { kind: 'not-connected' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; response: YoutubeMetricsResponse; rows: VideoMetricRow[] };

export default function Intelligence({ user }: { user: any }) {
  const brand = useWorkspaceStore((state) => state.brand);
  const [projects, setProjects] = useState<any[]>([]);
  const [isProjectsLoading, setIsProjectsLoading] = useState(true);
  const [metricsState, setMetricsState] = useState<MetricsState>({ kind: 'loading' });
  const [aiInsights, setAiInsights] = useState<ReportInsights | null>(null);
  const [isGeneratingInsights, setIsGeneratingInsights] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    let isMounted = true;

    const loadWorkspaceAndMetrics = async () => {
      let fetched: any[] = [];
      try {
        const q = query(collection(db, 'projects'), where('userId', '==', user.uid));
        const snapshot = await getDocs(q);
        fetched = snapshot.docs
          .filter((doc) => doc.data().type === 'content')
          .map((doc) => {
            const data = doc.data();
            return {
              id: doc.id,
              ...data,
              scheduledDate: data.scheduledDate ? data.scheduledDate.toDate() : null,
              createdAt: data.createdAt ? data.createdAt.toDate() : null,
            };
          });
        if (isMounted) setProjects(fetched);
      } catch (error) {
        console.error('Failed to fetch projects for reports:', error);
      } finally {
        if (isMounted) setIsProjectsLoading(false);
      }

      try {
        const links: PublishedVideoLink[] = [];
        for (const project of fetched) {
          if (!isPublished(project)) continue;
          const url = savedPublishedUrl(project);
          const videoId = url ? parseYouTubeVideoId(url) : null;
          if (url && videoId) {
            links.push({
              projectId: project.id,
              projectName: project.name || project.data?.title || 'Untitled video',
              publishedUrl: url,
              videoId,
            });
          }
        }
        const uniqueIds = [...new Set(links.map((link) => link.videoId))];
        const data = await fetchMetricsForVideos(uniqueIds, (ids) =>
          authorizedFetch(
            ids.length
              ? `/api/analytics/youtube/metrics?videoIds=${encodeURIComponent(ids.join(','))}`
              : '/api/analytics/youtube/metrics',
          ),
        );
        if (!isMounted) return;
        if (!data?.connected) {
          setMetricsState({ kind: 'not-connected' });
          return;
        }
        setMetricsState({
          kind: 'ready',
          response: data,
          rows: mergeVideoMetrics(links, data.videos),
        });
      } catch (error: any) {
        if (!isMounted) return;
        setMetricsState({
          kind: 'error',
          message:
            typeof error?.message === 'string' && error.message
              ? error.message
              : 'Could not load YouTube metrics right now.',
        });
      }
    };

    void loadWorkspaceAndMetrics();
    return () => {
      isMounted = false;
    };
  }, [user?.uid]);

  const currentProjectsList = projects;
  const chartData = getWeeklyGrowthData(currentProjectsList);

  const totalPublished = currentProjectsList.filter((p) => p.status === 'Published').length;
  const totalScheduled = currentProjectsList.filter((p) => p.status === 'Scheduled').length;
  const totalDrafts = currentProjectsList.filter((p) => p.status === 'Draft').length;
  const grandTotal = currentProjectsList.length;

  const deterministicRecs = useMemo(
    () => (metricsState.kind === 'ready' ? buildRecommendations(metricsState.rows) : []),
    [metricsState],
  );

  const hasRealYoutubeNumbers = useMemo(() => {
    if (metricsState.kind !== 'ready') return false;
    const ch = metricsState.response.channel;
    const hasChannelActivity =
      !!ch &&
      (ch.views > 0 ||
        ch.watchTimeHours > 0 ||
        ch.subscribersGained !== 0 ||
        ch.averageViewDurationSeconds > 0);
    const hasVideoActivity = metricsState.rows.some((row) => row.hasData);
    return hasChannelActivity || hasVideoActivity;
  }, [metricsState]);

  const handleGenerateInsights = async () => {
    if (metricsState.kind !== 'ready' || isGeneratingInsights) return;
    setIsGeneratingInsights(true);
    setInsightsError(null);
    try {
      const generated = await generateReportInsights({
        channel: metricsState.response.channel ?? null,
        videos: metricsState.rows.map((row) => ({
          projectName: row.projectName,
          title: row.title,
          durationSeconds: row.durationSeconds,
          views: row.views,
          averageViewDurationSeconds: row.averageViewDurationSeconds,
        })),
        production: {
          published: totalPublished,
          scheduled: totalScheduled,
          drafts: totalDrafts,
        },
        brand,
      });
      setAiInsights(generated);
    } catch (error: any) {
      setInsightsError(getFriendlyError(error));
    } finally {
      setIsGeneratingInsights(false);
    }
  };

  return (
    <div className="space-y-8 pb-20">
      <h1 className="font-serif text-[36px] font-semibold tracking-[-0.015em] text-[var(--label-primary)] px-1 pt-4">
        Reports
      </h1>

      {/* Channel performance lives on Metrics now; this page tracks what you make. */}
      <section className="bg-[var(--bg-tertiary)] ios-card p-6">
        <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
          This page tracks the videos you are making and analyzes your real 28-day YouTube watch
          patterns. For full channel views, watch time and subscriber tables, see{' '}
          <Link to="/metrics" className="font-semibold text-[var(--accent)]">
            Metrics
          </Link>
          .
        </p>
      </section>

      {/* Weekly Content Output Growth Graph */}
      <section className="bg-[var(--bg-tertiary)] ios-card overflow-hidden">
        <div className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <span className="ios-label px-0 mb-1">Production Velocity & Growth</span>
              <h2 className="text-[13px] text-[var(--label-secondary)] font-medium leading-normal">
                Weekly output compared to cumulative content library growth.
              </h2>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center">
              <div className="bg-green-500/10 text-green-500 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5">
                <CalendarCheck size={14} weight="fill" />
                Live Velocity
              </div>
            </div>
          </div>

          {/* Key Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6 bg-[var(--bg-secondary)] p-4 rounded-xl border border-[var(--separator)]">
            <div className="flex flex-col">
              <span className="text-[11px] text-[var(--label-secondary)] font-semibold uppercase tracking-wider">
                Total Output
              </span>
              <span className="text-[24px] font-bold text-[var(--label-primary)]">
                {grandTotal}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] text-[var(--label-secondary)] font-semibold uppercase tracking-wider">
                Published
              </span>
              <span className="text-[24px] font-bold text-green-500">{totalPublished}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] text-[var(--label-secondary)] font-semibold uppercase tracking-wider">
                Scheduled
              </span>
              <span className="text-[24px] font-bold text-[var(--accent)]">{totalScheduled}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] text-[var(--label-secondary)] font-semibold uppercase tracking-wider">
                In Progress
              </span>
              <span className="text-[24px] font-bold text-[#8A8175]">{totalDrafts}</span>
            </div>
          </div>

          <div className="h-[280px] w-full bg-[var(--bg-secondary)] rounded-xl p-4 relative">
            {isProjectsLoading ? (
              <div className="absolute inset-0 flex items-center justify-center text-xs text-[var(--label-secondary)]">
                Loading production metrics...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartData}
                  margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke="var(--label-tertiary)"
                    strokeOpacity={0.08}
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: 'var(--label-secondary)' }}
                    dy={10}
                  />
                  <YAxis
                    yAxisId="left"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: 'var(--label-secondary)' }}
                    dx={-5}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: 'var(--label-secondary)' }}
                    dx={5}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    verticalAlign="top"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: 11, fill: 'var(--label-secondary)' }}
                  />

                  {/* Stacked Bars representing weekly publication metrics */}
                  <Bar
                    yAxisId="left"
                    dataKey="Published"
                    name="Published"
                    stackId="a"
                    fill="#0FA968"
                    radius={[0, 0, 0, 0]}
                    barSize={24}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="Scheduled"
                    name="Scheduled"
                    stackId="a"
                    fill="var(--accent)"
                    radius={[0, 0, 0, 0]}
                    barSize={24}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="Draft"
                    name="Draft"
                    stackId="a"
                    fill="#8A8175"
                    radius={[4, 4, 0, 0]}
                    barSize={24}
                  />

                  {/* Composed Line representing cumulative content growth trajectory */}
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="Cumulative"
                    name="Library Growth (Cumulative)"
                    stroke="var(--accent)"
                    strokeWidth={2.5}
                    dot={{ r: 3, strokeWidth: 1.5, fill: 'var(--bg-tertiary)' }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>

          {projects.length === 0 && (
            <div className="mt-4 p-3 bg-amber-500/5 rounded-xl border border-amber-500/10 flex items-start gap-2.5">
              <WarningCircle size={16} className="text-amber-500 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[var(--label-primary)]">
                  Start Planning Your Content
                </p>
                <p className="text-[11px] text-[var(--label-secondary)] leading-relaxed">
                  You haven&apos;t scheduled or created any content items in your workspace yet.
                  Head over to <span className="font-semibold text-[var(--accent)]">Studio</span> to
                  start planning your videos and building your production habit.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* AI Insights grounded strictly in real 28-day YouTube Analytics data */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="ios-label px-0">AI Insights (Last 28 Days)</span>
          {metricsState.kind === 'ready' && hasRealYoutubeNumbers && (
            <button
              type="button"
              onClick={() => void handleGenerateInsights()}
              disabled={isGeneratingInsights}
              className="ios-button ios-button-tinted text-xs px-3.5 py-2 inline-flex items-center gap-1.5"
            >
              {isGeneratingInsights ? (
                <>
                  <CircleNotch size={14} className="animate-spin" />
                  <span>Analyzing real 28d data…</span>
                </>
              ) : aiInsights ? (
                <>
                  <ArrowsClockwise size={14} weight="bold" />
                  <span>Refresh AI Insights</span>
                </>
              ) : (
                <>
                  <Sparkle size={14} weight="fill" />
                  <span>Generate AI Insights</span>
                </>
              )}
            </button>
          )}
        </div>

        {metricsState.kind === 'loading' && (
          <div className="bg-[var(--bg-tertiary)] ios-card p-6">
            <p className="text-[13px] text-[var(--label-secondary)]">
              Checking your connected YouTube channel metrics…
            </p>
          </div>
        )}

        {metricsState.kind === 'not-connected' && (
          <div className="bg-[var(--bg-tertiary)] ios-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <YoutubeLogo size={22} className="text-red-500 shrink-0 mt-0.5" weight="fill" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--label-primary)]">
                  Connect YouTube for real performance insights
                </p>
                <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
                  AI Insights only analyze real 28-day views, watch time, and retention from your
                  channel — never guessed numbers.
                </p>
              </div>
            </div>
            <Link
              to="/metrics"
              className="ios-button ios-button-tinted shrink-0 text-xs px-4 py-2 text-center"
            >
              Connect on Metrics
            </Link>
          </div>
        )}

        {metricsState.kind === 'error' && (
          <div className="bg-[var(--bg-tertiary)] ios-card p-6 flex items-start gap-2.5">
            <WarningCircle size={18} className="text-amber-500 shrink-0 mt-0.5" />
            <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
              {metricsState.message}
            </p>
          </div>
        )}

        {metricsState.kind === 'ready' && !hasRealYoutubeNumbers && (
          <div className="bg-[var(--bg-tertiary)] ios-card p-6">
            <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
              YouTube is connected, with no 28-day watch data returned yet. Once your published
              videos gather views (and you link their YouTube URLs on Published projects in Studio),
              you can generate AI Insights from your real numbers here.
            </p>
          </div>
        )}

        {metricsState.kind === 'ready' && hasRealYoutubeNumbers && (
          <div className="space-y-4">
            {insightsError && (
              <div className="bg-[var(--bg-tertiary)] ios-card p-4 border border-rose-500/30 text-[13px] text-rose-400">
                {insightsError}
              </div>
            )}

            {deterministicRecs.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {deterministicRecs.map((rec) => (
                  <div
                    key={rec.id}
                    className="bg-[var(--bg-tertiary)] ios-card p-5 space-y-2 border border-[var(--separator)]"
                  >
                    <div className="flex items-center gap-2 text-[var(--accent)] text-xs font-bold uppercase tracking-wider">
                      <Lightbulb size={15} weight="fill" />
                      <span>Measured Watch Signal</span>
                    </div>
                    <h3 className="text-[15px] font-semibold text-[var(--label-primary)]">
                      {rec.headline}
                    </h3>
                    <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
                      {rec.body}
                    </p>
                    {rec.retentionLab && (
                      <Link
                        to="/retention"
                        className="inline-block pt-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                      >
                        Open Retention Lab →
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}

            {aiInsights ? (
              <div className="bg-[var(--bg-tertiary)] ios-card p-6 space-y-5 border border-[var(--accent)]/25">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                    <Sparkle size={14} weight="fill" />
                    <span>AI Channel Synthesis</span>
                  </div>
                  <h3 className="text-lg font-semibold text-[var(--label-primary)]">
                    {aiInsights.headline}
                  </h3>
                  <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
                    {aiInsights.summary}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[var(--separator)]">
                  {aiInsights.insights.map((item, idx) => (
                    <div
                      key={idx}
                      className="bg-[var(--bg-secondary)] p-4 rounded-xl border border-[var(--separator)] space-y-2"
                    >
                      <h4 className="text-[14px] font-semibold text-[var(--label-primary)]">
                        {item.title}
                      </h4>
                      <p className="text-[12px] text-[var(--label-secondary)] leading-relaxed">
                        {item.observation}
                      </p>
                      <p className="text-[12px] font-medium text-[var(--accent)] leading-relaxed pt-1">
                        Next: {item.nextAction}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-[var(--bg-tertiary)] ios-card p-5">
                <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
                  Your real 28-day YouTube numbers are loaded. Click{' '}
                  <span className="font-semibold text-[var(--label-primary)]">
                    Generate AI Insights
                  </span>{' '}
                  above to synthesize what is holding viewer attention and what to try in your next
                  script.
                </p>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
