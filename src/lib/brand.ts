// Display labels only. Firebase tier IDs, pricing and access stay unchanged.
export const PLAN_NAMES = {
  lite: 'Bravlo Lite',
  plus: 'Bravlo Plus',
  pro: 'Bravlo Pro',
} as const;

export function planName(tier: unknown): string {
  switch (typeof tier === 'string' ? tier.trim().toLowerCase() : '') {
    case 'pro':
      return PLAN_NAMES.pro;
    case 'plus':
      return PLAN_NAMES.plus;
    case 'free':
    case 'lite':
    case '':
      return PLAN_NAMES.lite;
    default:
      return 'Bravlo';
  }
}
