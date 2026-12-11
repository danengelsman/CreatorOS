import { describe, expect, it } from 'vitest';
import {
  buildRecommendations,
  formatDurationSeconds,
  mergeVideoMetrics,
  parseIso8601DurationSeconds,
  parseYouTubeVideoId,
  type VideoMetricRow,
} from '../src/lib/metrics';

const ID = 'dQw4w9WgXcQ';
const ID2 = 'abc123XYZ-_';
const ID3 = 'ZZZZZZZZZZ0';

describe('parseYouTubeVideoId', () => {
  it('parses the link shapes a user can paste when marking published', () => {
    expect(parseYouTubeVideoId(`https://www.youtube.com/watch?v=${ID}`)).toBe(ID);
    expect(parseYouTubeVideoId(`https://www.youtube.com/watch?v=${ID}&t=42s`)).toBe(ID);
    expect(parseYouTubeVideoId(`https://youtube.com/watch?v=${ID}`)).toBe(ID);
    expect(parseYouTubeVideoId(`https://m.youtube.com/watch?v=${ID}`)).toBe(ID);
    expect(parseYouTubeVideoId(`https://music.youtube.com/watch?v=${ID}`)).toBe(ID);
    expect(parseYouTubeVideoId(`https://youtu.be/${ID}`)).toBe(ID);
    expect(parseYouTubeVideoId(`https://youtu.be/${ID}?si=share`)).toBe(ID);
    expect(parseYouTubeVideoId(`https://www.youtube.com/shorts/${ID}`)).toBe(ID);
    expect(parseYouTubeVideoId(`https://www.youtube.com/shorts/${ID}?feature=share`)).toBe(ID);
    expect(parseYouTubeVideoId(`https://www.youtube.com/embed/${ID}`)).toBe(ID);
    expect(parseYouTubeVideoId(`https://www.youtube.com/live/${ID}`)).toBe(ID);
    expect(parseYouTubeVideoId(`  https://youtu.be/${ID}  `)).toBe(ID);
  });

  it('rejects non-video links and junk instead of guessing an ID', () => {
    expect(parseYouTubeVideoId('https://www.youtube.com/@somechannel')).toBeNull();
    expect(parseYouTubeVideoId('https://www.youtube.com/playlist?list=PL123')).toBeNull();
    expect(parseYouTubeVideoId('https://www.youtube.com/watch?v=tooshort')).toBeNull();
    expect(parseYouTubeVideoId('https://vimeo.com/12345678901')).toBeNull();
    expect(parseYouTubeVideoId('https://example.com/watch?v=' + ID)).toBeNull();
    expect(parseYouTubeVideoId('not a url')).toBeNull();
    expect(parseYouTubeVideoId('')).toBeNull();
    expect(parseYouTubeVideoId(null)).toBeNull();
    expect(parseYouTubeVideoId(undefined)).toBeNull();
    expect(parseYouTubeVideoId(42)).toBeNull();
  });
});

describe('parseIso8601DurationSeconds', () => {
  it('parses YouTube contentDetails durations', () => {
    expect(parseIso8601DurationSeconds('PT3M7S')).toBe(187);
    expect(parseIso8601DurationSeconds('PT1H2M5S')).toBe(3725);
    expect(parseIso8601DurationSeconds('PT45S')).toBe(45);
    expect(parseIso8601DurationSeconds('PT10M')).toBe(600);
    expect(parseIso8601DurationSeconds('P1DT1H')).toBe(90000);
    expect(parseIso8601DurationSeconds('PT0S')).toBe(0);
  });

  it('returns null for values that are not durations', () => {
    expect(parseIso8601DurationSeconds('')).toBeNull();
    expect(parseIso8601DurationSeconds('P')).toBeNull();
    expect(parseIso8601DurationSeconds('3 minutes')).toBeNull();
    expect(parseIso8601DurationSeconds(null)).toBeNull();
    expect(parseIso8601DurationSeconds(undefined)).toBeNull();
  });
});

describe('formatDurationSeconds', () => {
  it('formats like a video timestamp', () => {
    expect(formatDurationSeconds(187)).toBe('3:07');
    expect(formatDurationSeconds(45)).toBe('0:45');
    expect(formatDurationSeconds(3725)).toBe('1:02:05');
    expect(formatDurationSeconds(0)).toBe('0:00');
  });

  it('shows a dash when there is no number to show', () => {
    expect(formatDurationSeconds(null)).toBe('—');
    expect(formatDurationSeconds(undefined)).toBe('—');
  });
});

const row = (overrides: Partial<VideoMetricRow>): VideoMetricRow => ({
  projectId: 'p1',
  projectName: 'My Video',
  publishedUrl: `https://youtu.be/${ID}`,
  videoId: ID,
  title: null,
  durationSeconds: null,
  views: null,
  averageViewDurationSeconds: null,
  impressions: null,
  ctrPercent: null,
  hasData: false,
  ...overrides,
});

describe('mergeVideoMetrics', () => {
  it('joins API numbers onto the linked projects', () => {
    const rows = mergeVideoMetrics(
      [
        {
          projectId: 'p1',
          projectName: 'One',
          publishedUrl: `https://youtu.be/${ID}`,
          videoId: ID,
        },
        {
          projectId: 'p2',
          projectName: 'Two',
          publishedUrl: `https://youtu.be/${ID2}`,
          videoId: ID2,
        },
      ],
      [
        {
          videoId: ID,
          title: 'One (YouTube title)',
          durationSeconds: 300,
          views: 120,
          averageViewDurationSeconds: 90,
          impressions: 900,
          ctrPercent: 5.2,
        },
      ],
    );
    expect(rows[0]).toMatchObject({ views: 120, ctrPercent: 5.2, hasData: true });
    // The second video got nothing back from the API: nulls, not zeros.
    expect(rows[1]).toMatchObject({ views: null, ctrPercent: null, hasData: false });
  });
});

describe('buildRecommendations', () => {
  it('fires the low-CTR rule only with enough impressions and a low rate', () => {
    const recs = buildRecommendations([
      row({ views: 40, impressions: 800, ctrPercent: 2.5, hasData: true }),
    ]);
    expect(recs.map((r) => r.id)).toEqual([`low-ctr:${ID}`]);
    expect(recs[0].retentionLab).toBe(true);

    // Same low rate, barely shown to anyone: not enough evidence.
    expect(
      buildRecommendations([row({ views: 3, impressions: 20, ctrPercent: 2.5, hasData: true })]),
    ).toEqual([]);
    // Healthy rate: no recommendation.
    expect(
      buildRecommendations([row({ views: 90, impressions: 800, ctrPercent: 6.1, hasData: true })]),
    ).toEqual([]);
    // CTR missing entirely: the rule cannot fire on absent data.
    expect(buildRecommendations([row({ views: 90, impressions: 800, hasData: true })])).toEqual([]);
  });

  it('fires the short-watch rule when people leave in the first third', () => {
    const recs = buildRecommendations([
      row({
        views: 200,
        durationSeconds: 600,
        averageViewDurationSeconds: 120,
        hasData: true,
      }),
    ]);
    expect(recs.map((r) => r.id)).toEqual([`short-watch:${ID}`]);

    // People watch most of it: no recommendation.
    expect(
      buildRecommendations([
        row({ views: 200, durationSeconds: 600, averageViewDurationSeconds: 420, hasData: true }),
      ]),
    ).toEqual([]);
    // Too few views to judge, or no length known: no recommendation.
    expect(
      buildRecommendations([
        row({ views: 4, durationSeconds: 600, averageViewDurationSeconds: 60, hasData: true }),
      ]),
    ).toEqual([]);
    expect(
      buildRecommendations([row({ views: 200, averageViewDurationSeconds: 60, hasData: true })]),
    ).toEqual([]);
  });

  it('fires the standout rule for a video at least double the others', () => {
    const recs = buildRecommendations([
      row({ videoId: ID, projectName: 'Big One', views: 1000, hasData: true }),
      row({ videoId: ID2, projectName: 'Small One', views: 100, hasData: true }),
      row({ videoId: ID3, projectName: 'Mid One', views: 200, hasData: true }),
    ]);
    expect(recs.map((r) => r.id)).toEqual([`standout:${ID}`]);
    expect(recs[0].retentionLab).toBe(false);
  });

  it('does not call a lone or merely-average video a standout', () => {
    // Only one video with data: nothing to compare against.
    expect(buildRecommendations([row({ views: 5000, hasData: true })])).toEqual([]);
    // Evenly matched videos: no standout.
    expect(
      buildRecommendations([
        row({ videoId: ID, views: 300, hasData: true }),
        row({ videoId: ID2, views: 280, hasData: true }),
      ]),
    ).toEqual([]);
    // Double the others but tiny in absolute terms: below the floor.
    expect(
      buildRecommendations([
        row({ videoId: ID, views: 40, hasData: true }),
        row({ videoId: ID2, views: 10, hasData: true }),
      ]),
    ).toEqual([]);
  });

  it('returns an empty list when there is no data at all', () => {
    expect(buildRecommendations([])).toEqual([]);
    expect(buildRecommendations([row({})])).toEqual([]);
  });
});
