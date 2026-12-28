// Pure helpers for surfacing the user's remaining daily AI & video-render
// allowance in Video Studio and Storyboard. Matches the server's QuotaLedger
// cost weights (60,000 units per scene/video clip, 20,000 units per assembly).

export const DEFAULT_CLIP_COST = 60_000;
export const DEFAULT_ASSEMBLE_COST = 20_000;

export interface QuotaTodayPayload {
  available: boolean;
  usedToday: number;
  dailyBudget: number;
  remainingTokens?: number;
  clipCost?: number;
  assembleCost?: number;
  clipsRemaining?: number;
  assembliesRemaining?: number;
  retryAfterSeconds: number;
}

export interface RenderQuotaSummary {
  available: boolean;
  usedToday: number;
  dailyBudget: number;
  remainingTokens: number;
  clipCost: number;
  assembleCost: number;
  clipsRemaining: number;
  assembliesRemaining: number;
  percentUsed: number;
  retryAfterSeconds: number;
  status: 'plenty' | 'low' | 'exhausted';
  resetHint: string;
}

export function isQuotaTodayPayload(value: unknown): value is QuotaTodayPayload {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.available === 'boolean' &&
    typeof v.usedToday === 'number' &&
    Number.isFinite(v.usedToday) &&
    typeof v.dailyBudget === 'number' &&
    Number.isFinite(v.dailyBudget) &&
    v.dailyBudget > 0 &&
    typeof v.retryAfterSeconds === 'number' &&
    Number.isFinite(v.retryAfterSeconds)
  );
}

export function formatResetCountdown(retryAfterSeconds: number): string {
  if (!Number.isFinite(retryAfterSeconds) || retryAfterSeconds <= 0) {
    return 'Resets at midnight';
  }
  const totalMinutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `Resets in ${mins}m`;
  if (mins === 0) return `Resets in ${hours}h`;
  return `Resets in ${hours}h ${mins}m`;
}

export function computeRenderQuotaSummary(payload: QuotaTodayPayload): RenderQuotaSummary | null {
  if (!isQuotaTodayPayload(payload) || !payload.available) return null;

  const clipCost =
    typeof payload.clipCost === 'number' && payload.clipCost > 0
      ? payload.clipCost
      : DEFAULT_CLIP_COST;
  const assembleCost =
    typeof payload.assembleCost === 'number' && payload.assembleCost > 0
      ? payload.assembleCost
      : DEFAULT_ASSEMBLE_COST;

  const usedToday = Math.max(0, Math.floor(payload.usedToday));
  const dailyBudget = Math.max(1, Math.floor(payload.dailyBudget));
  const remainingTokens = Math.max(0, dailyBudget - usedToday);
  const clipsRemaining = Math.floor(remainingTokens / clipCost);
  const assembliesRemaining = Math.floor(remainingTokens / assembleCost);
  const percentUsed = Math.min(100, Math.round((usedToday / dailyBudget) * 100));
  const status: RenderQuotaSummary['status'] =
    clipsRemaining === 0 ? 'exhausted' : clipsRemaining === 1 ? 'low' : 'plenty';

  return {
    available: true,
    usedToday,
    dailyBudget,
    remainingTokens,
    clipCost,
    assembleCost,
    clipsRemaining,
    assembliesRemaining,
    percentUsed,
    retryAfterSeconds: Math.max(0, Math.floor(payload.retryAfterSeconds)),
    status,
    resetHint: formatResetCountdown(payload.retryAfterSeconds),
  };
}
