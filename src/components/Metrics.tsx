import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Eye,
  Clock,
  UserPlus,
  Timer,
  WarningCircle,
  ArrowUpRight,
  Lightbulb,
  YoutubeLogo,
} from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { authorizedFetch, db } from '../firebase';
import { isPublished, savedPublishedUrl } from './studio/studioHubHelpers';
import {
  buildRecommendations,
  fetchMetricsForVideos,
  formatDurationSeconds,
  mergeVideoMetrics,
  parseYouTubeVideoId,
  type PublishedVideoLink,
  type YoutubeMetricsResponse,
} from '../lib/metrics';

// Metrics page (publishing track PR B). Every number here comes from the
// YouTube Analytics API through /api/analytics/youtube/metrics — nothing is
// estimated or filled in. When YouTube has nothing for a video yet, the row
// says "No data yet" instead of showing a made-up zero.

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'not-connected' }
  | {
      kind: 'ready';
      data: YoutubeMetricsResponse;
      links: PublishedVideoLink[];
      publishedWithoutLink: number;
    };

export default function Metrics({ user }: { user: any }) {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [connecting, setConnecting] = useState(false);

  const load = useCallback(async () => {
    if (!user?.uid) return;
    setState({ kind: 'loading' });
    try {
      // The user's own projects decide which videos to ask YouTube about:
      // only Published projects with a saved YouTube link (PR A) have a
      // video to measure.
      const snapshot = await getDocs(
        query(collection(db, 'projects'), where('userId', '==', user.uid)),
      );
      const published = snapshot.docs
        .map((doc) => ({ id: doc.id, ...doc.data() }))
        .filter((project: any) => project?.type === 'content' && isPublished(project));

      const links: PublishedVideoLink[] = [];
      let publishedWithoutLink = 0;
      for (const project of published as any[]) {
        const url = savedPublishedUrl(project);
        const videoId = url ? parseYouTubeVideoId(url) : null;
        if (url && videoId) {
          links.push({
            projectId: project.id,
            projectName: project.name || project.data?.title || 'Untitled video',
            publishedUrl: url,
            videoId,
          });
        } else {
          publishedWithoutLink += 1;
        }
      }

      // The endpoint takes at most 50 video IDs per request, so the IDs go
      // in chunks and the per-video results are merged before rendering —
      // every linked video gets its numbers, not just the first 50.
      const uniqueIds = [...new Set(links.map((link) => link.videoId))];
      const data = await fetchMetricsForVideos(uniqueIds, (ids) =>
        authorizedFetch(
          ids.length
            ? `/api/analytics/youtube/metrics?videoIds=${encodeURIComponent(ids.join(','))}`
            : '/api/analytics/youtube/metrics',
        ),
      );
      if (!data?.connected) {
        setState({ kind: 'not-connected' });
        return;
      }
      setState({ kind: 'ready', data, links, publishedWithoutLink });
    } catch (error: any) {
      setState({
        kind: 'error',
        message:
          typeof error?.message === 'string' && error.message
            ? error.message
            : 'Something went wrong while loading your numbers. Please try again.',
      });
    }
  }, [user?.uid]);

  useEffect(() => {
    void load();
  }, [load]);

  // Same connect flow as the Integrations page: ask the server for the
  // Google sign-in URL, open it in a popup, and reload when it reports back.
  useEffect(() => {
    const handleOAuthMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        setConnecting(false);
        void load();
      }
    };
    window.addEventListener('message', handleOAuthMessage);
    return () => window.removeEventListener('message', handleOAuthMessage);
  }, [load]);

  const handleConnect = async () => {
    setConnecting(true);
    try {
      const { url } = await authorizedFetch('/api/auth/google/url');
      const width = 600;
      const height = 700;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;
      const popup = window.open(
        url,
        'connect_youtube',
        `width=${width},height=${height},left=${left},top=${top}`,
      );
      if (!popup) {
        alert('Popup blocked. Please allow popups to connect your account.');
        setConnecting(false);
      }
    } catch (error) {
      console.error('Failed to connect YouTube:', error);
      setConnecting(false);
    }
  };

  const rows = useMemo(
    () => (state.kind === 'ready' ? mergeVideoMetrics(state.links, state.data.videos) : []),
    [state],
  );
  const recommendations = useMemo(() => buildRecommendations(rows), [rows]);

  return (
    <div className="space-y-8 pb-20">
      <div className="px-1 pt-4">
        <h1 className="font-serif text-[36px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
          Metrics
        </h1>
        <p className="text-[15px] text-[var(--label-secondary)] mt-1">
          How your YouTube videos are really doing — straight from YouTube, last 28 days.
        </p>
      </div>

      {state.kind === 'loading' && (
        <section className="bg-[var(--bg-tertiary)] ios-card p-6">
          <p className="text-sm text-[var(--label-secondary)]">Loading your numbers…</p>
        </section>
      )}

      {state.kind === 'error' && (
        <section className="bg-[var(--bg-tertiary)] ios-card p-6 space-y-3">
          <div className="flex items-start gap-2.5">
            <WarningCircle size={18} className="text-amber-500 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--label-primary)]">
                We could not load your metrics
              </p>
              <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
                {state.message}
              </p>
            </div>
          </div>
          <button onClick={() => void load()} className="ios-button ios-button-tinted">
            Try again
          </button>
        </section>
      )}

      {state.kind === 'not-connected' && (
        <section className="bg-[var(--bg-tertiary)] ios-card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <YoutubeLogo size={22} className="text-red-500" weight="fill" />
            <h2 className="text-[17px] font-semibold text-[var(--label-primary)]">
              Connect YouTube to see your numbers
            </h2>
          </div>
          <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
            This page reads your real views, watch time and subscribers from your YouTube channel.
            Connect your channel once and your numbers show up here — CreatorOS can only read them,
            never change anything on your channel.
          </p>
          <button
            onClick={() => void handleConnect()}
            disabled={connecting}
            className="ios-button ios-button-tinted"
          >
            {connecting ? 'Opening YouTube sign-in…' : 'Connect YouTube'}
          </button>
        </section>
      )}

      {state.kind === 'ready' && (
        <>
          {state.data.channel ? (
            <section className="bg-[var(--bg-tertiary)] ios-card overflow-hidden">
              <div className="p-6">
                <span className="ios-label px-0">Your channel — last 28 days</span>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mt-4">
                  <ChannelCard
                    icon={<Eye size={18} />}
                    label="Views"
                    value={state.data.channel.views.toLocaleString()}
                    hint="Times people watched your videos."
                  />
                  <ChannelCard
                    icon={<Clock size={18} />}
                    label="Watch time"
                    value={`${state.data.channel.watchTimeHours.toLocaleString()} hrs`}
                    hint="Total time people spent watching."
                  />
                  <ChannelCard
                    icon={<UserPlus size={18} />}
                    label="New subscribers"
                    value={state.data.channel.subscribersGained.toLocaleString()}
                    hint="People who subscribed in this period."
                  />
                  <ChannelCard
                    icon={<Timer size={18} />}
                    label="Average view length"
                    value={formatDurationSeconds(state.data.channel.averageViewDurationSeconds)}
                    hint="How long a typical view lasts."
                  />
                </div>
              </div>
            </section>
          ) : (
            <section className="bg-[var(--bg-tertiary)] ios-card p-6">
              <p className="text-sm text-[var(--label-secondary)] leading-relaxed">
                YouTube does not have channel numbers for the last 28 days yet. Once your videos
                start getting views, your totals will appear here.
              </p>
            </section>
          )}

          {state.links.length === 0 ? (
            <section className="bg-[var(--bg-tertiary)] ios-card p-6 space-y-2">
              <h2 className="text-[17px] font-semibold text-[var(--label-primary)]">
                No linked videos yet
              </h2>
              <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
                Per-video numbers appear here once a video is marked as published in Studio with its
                YouTube link. Publish a video on YouTube, open it in{' '}
                <Link to="/studio" className="font-semibold text-[var(--accent)]">
                  Studio
                </Link>
                , choose “Mark as published” and paste the link — then its views and watch time show
                up on this page.
              </p>
              {state.publishedWithoutLink > 0 && (
                <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
                  You have {state.publishedWithoutLink} published project
                  {state.publishedWithoutLink === 1 ? '' : 's'} without a YouTube link, so{' '}
                  {state.publishedWithoutLink === 1 ? 'it has' : 'they have'} no numbers here yet.
                </p>
              )}
            </section>
          ) : (
            <section>
              <span className="ios-label">Your published videos — last 28 days</span>
              <div className="bg-[var(--bg-tertiary)] ios-card overflow-hidden">
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-sm min-w-[640px]">
                    <thead>
                      <tr className="border-b border-[var(--separator)] text-[12px] uppercase tracking-wider text-[var(--label-secondary)]">
                        <th className="font-semibold px-5 py-3">Video</th>
                        <th className="font-semibold px-3 py-3">Views</th>
                        <th className="font-semibold px-3 py-3">Average view length</th>
                        <th className="font-semibold px-3 py-3" aria-label="Open on YouTube" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--separator)]">
                      {rows.map((row) => (
                        <tr key={row.videoId}>
                          <td className="px-5 py-3">
                            <span className="font-semibold text-[var(--label-primary)]">
                              {row.projectName}
                            </span>
                            {row.title && row.title !== row.projectName && (
                              <span className="block text-[12px] text-[var(--label-secondary)]">
                                {row.title}
                              </span>
                            )}
                          </td>
                          {row.hasData ? (
                            <>
                              <td className="px-3 py-3 font-semibold">
                                {row.views != null ? row.views.toLocaleString() : 'No data yet'}
                              </td>
                              <td className="px-3 py-3">
                                {row.averageViewDurationSeconds != null
                                  ? formatDurationSeconds(row.averageViewDurationSeconds)
                                  : 'No data yet'}
                              </td>
                            </>
                          ) : (
                            <td className="px-3 py-3 text-[var(--label-secondary)]" colSpan={2}>
                              No data yet — YouTube has not reported numbers for this video in the
                              last 28 days.
                            </td>
                          )}
                          <td className="px-3 py-3">
                            <a
                              href={row.publishedUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[var(--accent)] font-semibold"
                              aria-label={`Watch ${row.projectName} on YouTube`}
                            >
                              Watch
                              <ArrowUpRight size={14} />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {/* Below sm the table becomes stacked cards: at phone
                    width the 640px table pushed the Average view length
                    column off-screen (AE-19). Same rows, same formatting
                    helpers — only the layout changes. */}
                <div className="sm:hidden divide-y divide-[var(--separator)]">
                  {rows.map((row) => (
                    <div key={row.videoId} className="p-5 space-y-2">
                      <div>
                        <span className="font-semibold text-[var(--label-primary)]">
                          {row.projectName}
                        </span>
                        {row.title && row.title !== row.projectName && (
                          <span className="block text-[12px] text-[var(--label-secondary)]">
                            {row.title}
                          </span>
                        )}
                      </div>
                      {row.hasData ? (
                        <div className="flex gap-8 text-sm">
                          <div>
                            <span className="block text-[12px] uppercase tracking-wider text-[var(--label-secondary)] font-semibold">
                              Views
                            </span>
                            <span className="font-semibold">
                              {row.views != null ? row.views.toLocaleString() : 'No data yet'}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[12px] uppercase tracking-wider text-[var(--label-secondary)] font-semibold">
                              Average view length
                            </span>
                            <span>
                              {row.averageViewDurationSeconds != null
                                ? formatDurationSeconds(row.averageViewDurationSeconds)
                                : 'No data yet'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-[var(--label-secondary)]">
                          No data yet — YouTube has not reported numbers for this video in the last
                          28 days.
                        </p>
                      )}
                      <a
                        href={row.publishedUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-[var(--accent)] font-semibold"
                        aria-label={`Watch ${row.projectName} on YouTube`}
                      >
                        Watch
                        <ArrowUpRight size={14} />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
              {state.publishedWithoutLink > 0 && (
                <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed mt-3 px-1">
                  {state.publishedWithoutLink} more published project
                  {state.publishedWithoutLink === 1 ? ' has' : 's have'} no YouTube link, so no
                  numbers can be shown for {state.publishedWithoutLink === 1 ? 'it' : 'them'} yet.
                </p>
              )}
            </section>
          )}

          {state.links.length > 0 && (
            <section>
              <span className="ios-label">What to try next</span>
              {recommendations.length > 0 ? (
                <div className="bg-[var(--bg-tertiary)] ios-card overflow-hidden divide-y divide-[var(--separator)]">
                  {recommendations.map((recommendation) => (
                    <div key={recommendation.id} className="p-4 flex items-start gap-3">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                        style={{
                          background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
                          color: 'var(--accent)',
                        }}
                      >
                        <Lightbulb size={18} strokeWidth={1.5} />
                      </div>
                      <div className="space-y-1">
                        <p className="font-semibold text-[15px] text-[var(--label-primary)]">
                          {recommendation.headline}
                        </p>
                        <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
                          {recommendation.body}
                        </p>
                        {recommendation.retentionLab && (
                          <Link
                            to="/retention"
                            className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--accent)]"
                          >
                            Open the Retention Lab
                            <ArrowUpRight size={14} />
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-[var(--bg-tertiary)] ios-card p-6">
                  <p className="text-sm text-[var(--label-secondary)] leading-relaxed">
                    Nothing stands out yet — no video is clearly struggling or clearly taking off in
                    the numbers above. Keep publishing; once a pattern shows up, this is where you
                    will see it explained in plain words.
                  </p>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function ChannelCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-center gap-1.5 text-[13px] text-[var(--label-secondary)] font-semibold uppercase tracking-wider">
        <span className="text-[var(--accent)]">{icon}</span>
        {label}
      </span>
      <span className="text-[30px] font-bold tracking-tight leading-none text-[var(--label-primary)]">
        {value}
      </span>
      <span className="text-[12px] text-[var(--label-secondary)] leading-snug">{hint}</span>
    </div>
  );
}
