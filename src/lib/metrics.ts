// Pure helpers for the Metrics page (PR B of the publishing track).
//
// Everything here is deterministic and data-in/data-out: the numbers come
// from the YouTube Analytics API via /api/analytics/youtube/metrics, and
// the recommendations are plain rules over those numbers — no AI calls and
// no invented benchmarks. A metric YouTube did not return stays null all
// the way to the page, which renders "No data yet" instead of a guess.

export interface ChannelMetrics {
  views: number;
  /** estimatedMinutesWatched converted to hours, one decimal place. */
  watchTimeHours: number;
  subscribersGained: number;
  averageViewDurationSeconds: number;
}

export interface VideoMetrics {
  videoId: string;
  /** Title from the YouTube Data API, when it returned one. */
  title: string | null;
  /** Video length from the YouTube Data API, when it returned one. */
  durationSeconds: number | null;
  views: number | null;
  averageViewDurationSeconds: number | null;
}

export interface YoutubeMetricsResponse {
  connected: boolean;
  range?: { startDate: string; endDate: string; days: number };
  channel?: ChannelMetrics | null;
  videos?: VideoMetrics[];
  error?: string;
}

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const SHORT_LINK_HOSTS = new Set(['youtu.be', 'www.youtu.be']);

/**
 * Extract the 11-character video ID from a saved YouTube link. Handles the
 * shapes a user can paste when marking a project published: watch URLs,
 * youtu.be short links, Shorts, embeds, live and /v/ URLs. Anything that is
 * not a recognizable YouTube video link returns null — the Metrics page
 * then simply does not chart that project.
 */
export function parseYouTubeVideoId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  const host = parsed.hostname.toLowerCase();

  if (SHORT_LINK_HOSTS.has(host)) {
    const segment = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    return VIDEO_ID_PATTERN.test(segment) ? segment : null;
  }
  if (!YOUTUBE_HOSTS.has(host)) return null;

  const fromQuery = parsed.searchParams.get('v');
  if (parsed.pathname === '/watch' && fromQuery && VIDEO_ID_PATTERN.test(fromQuery)) {
    return fromQuery;
  }
  const pathMatch = parsed.pathname.match(
    /^\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})(?:\/|$)/,
  );
  if (pathMatch) return pathMatch[1];
  return null;
}

/** Parse an ISO 8601 duration (YouTube contentDetails.duration) to seconds. */
export function parseIso8601DurationSeconds(raw: unknown): number | null {
  if (typeof raw !== 'string') return null;
  const match = raw.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?)?$/);
  if (!match) return null;
  const [, days, hours, minutes, seconds] = match;
  if (days === undefined && hours === undefined && minutes === undefined && seconds === undefined) {
    return null;
  }
  const total =
    Number(days ?? 0) * 86400 +
    Number(hours ?? 0) * 3600 +
    Number(minutes ?? 0) * 60 +
    Number(seconds ?? 0);
  return Number.isFinite(total) ? Math.round(total) : null;
}

/** 187 seconds -> "3:07"; 3725 -> "1:02:05". */
export function formatDurationSeconds(totalSeconds: number | null | undefined): string {
  if (totalSeconds == null || !Number.isFinite(totalSeconds) || totalSeconds < 0) return '—';
  const rounded = Math.round(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${ss}`;
  return `${minutes}:${ss}`;
}

export interface PublishedVideoLink {
  projectId: string;
  projectName: string;
  publishedUrl: string;
  videoId: string;
}

export interface VideoMetricRow extends PublishedVideoLink {
  title: string | null;
  durationSeconds: number | null;
  views: number | null;
  averageViewDurationSeconds: number | null;
  /** True when YouTube returned at least one real number for this video. */
  hasData: boolean;
}

/** The metrics endpoint accepts at most this many video IDs per request. */
export const VIDEO_IDS_PER_REQUEST = 50;

/** Split video IDs into request-sized groups, preserving order. */
export function chunkVideoIds(
  videoIds: string[],
  size: number = VIDEO_IDS_PER_REQUEST,
): string[][] {
  const chunks: string[][] = [];
  for (let index = 0; index < videoIds.length; index += size) {
    chunks.push(videoIds.slice(index, index + size));
  }
  return chunks;
}

/**
 * Load metrics for any number of linked videos: ask the endpoint one
 * chunk of IDs at a time and merge the per-video results, so a creator
 * with more than VIDEO_IDS_PER_REQUEST linked videos still gets numbers
 * for every one. Channel totals and the date range come from the first
 * response; a not-connected response short-circuits and is returned as-is.
 */
export async function fetchMetricsForVideos(
  videoIds: string[],
  fetchChunk: (ids: string[]) => Promise<YoutubeMetricsResponse>,
): Promise<YoutubeMetricsResponse> {
  const chunks = chunkVideoIds(videoIds);
  if (chunks.length === 0) return fetchChunk([]);
  let first: YoutubeMetricsResponse | null = null;
  const videos: VideoMetrics[] = [];
  for (const chunk of chunks) {
    const response = await fetchChunk(chunk);
    if (!response?.connected) return response;
    if (!first) first = response;
    videos.push(...(response.videos ?? []));
  }
  return { ...(first as YoutubeMetricsResponse), videos };
}

/**
 * Join the user's linked published videos with the numbers the API
 * returned. A video the API said nothing about keeps null metrics so the
 * page can say "No data yet" — numbers are never filled in by guessing.
 */
export function mergeVideoMetrics(
  links: PublishedVideoLink[],
  apiVideos: VideoMetrics[] | undefined,
): VideoMetricRow[] {
  const byId = new Map((apiVideos ?? []).map((video) => [video.videoId, video]));
  return links.map((link) => {
    const api = byId.get(link.videoId);
    const metrics: VideoMetrics = api ?? {
      videoId: link.videoId,
      title: null,
      durationSeconds: null,
      views: null,
      averageViewDurationSeconds: null,
    };
    return {
      ...link,
      title: metrics.title,
      durationSeconds: metrics.durationSeconds,
      views: metrics.views,
      averageViewDurationSeconds: metrics.averageViewDurationSeconds,
      hasData: metrics.views != null || metrics.averageViewDurationSeconds != null,
    };
  });
}

export interface MetricRecommendation {
  id: string;
  videoId: string;
  projectName: string;
  headline: string;
  body: string;
  /** True when the Retention Lab is the suggested next step. */
  retentionLab: boolean;
}

// Rule thresholds. These are the page's own working rules, stated in the
// copy as "on the low side" — they are not presented as industry averages.
const SHORT_WATCH_RATIO = 0.3;
const SHORT_WATCH_MIN_VIEWS = 10;
const STANDOUT_VIEW_MULTIPLE = 2;
const STANDOUT_MIN_VIEWS = 50;

/**
 * Deterministic recommendations from the numbers actually shown on the
 * page. A rule only fires when every number it needs is present and
 * crosses its threshold; with no data — or nothing unusual in it — the
 * result is an empty list and the page says so plainly.
 */
export function buildRecommendations(rows: VideoMetricRow[]): MetricRecommendation[] {
  const recommendations: MetricRecommendation[] = [];

  const viewsOf = rows.filter((row) => row.views != null).map((row) => row.views as number);

  for (const row of rows) {
    if (
      row.durationSeconds != null &&
      row.durationSeconds > 0 &&
      row.averageViewDurationSeconds != null &&
      row.views != null &&
      row.views >= SHORT_WATCH_MIN_VIEWS &&
      row.averageViewDurationSeconds / row.durationSeconds < SHORT_WATCH_RATIO
    ) {
      recommendations.push({
        id: `short-watch:${row.videoId}`,
        videoId: row.videoId,
        projectName: row.projectName,
        headline: `“${row.projectName}” loses people early`,
        body: `People watch about ${formatDurationSeconds(row.averageViewDurationSeconds)} of this ${formatDurationSeconds(row.durationSeconds)} video, so most stop in the first third. A stronger first 15 seconds — say the payoff up front — gives them a reason to stay. The Retention Lab can help you rework the opening.`,
        retentionLab: true,
      });
    }

    if (row.views != null && row.views >= STANDOUT_MIN_VIEWS && viewsOf.length >= 2) {
      const otherViews = rows
        .filter((other) => other.videoId !== row.videoId && other.views != null)
        .map((other) => other.views as number);
      if (otherViews.length > 0) {
        const averageOthers = otherViews.reduce((sum, views) => sum + views, 0) / otherViews.length;
        if (averageOthers > 0 && row.views >= STANDOUT_VIEW_MULTIPLE * averageOthers) {
          recommendations.push({
            id: `standout:${row.videoId}`,
            videoId: row.videoId,
            projectName: row.projectName,
            headline: `“${row.projectName}” is your standout`,
            body: `It picked up ${row.views.toLocaleString()} views in the last 28 days — at least double the average of your other linked videos. A follow-up on the same topic is your best bet for the next video.`,
            retentionLab: false,
          });
        }
      }
    }
  }

  return recommendations;
}
