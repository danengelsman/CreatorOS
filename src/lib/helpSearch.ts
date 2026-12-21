// Shared help search behavior for the public Help Center page
// (src/components/landing/HelpCenterPage.tsx) and the in-app Help page
// (src/components/HelpCenter.tsx), so typing in either search box filters
// the same way: a query matches when every word in it appears in the
// item's searchable text (case-insensitive). An empty or blank query
// matches everything, so both pages show their full lists until a
// visitor types.

export function helpTextMatches(text: string, query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = text.toLowerCase();
  return words.every((word) => haystack.includes(word));
}

export function filterHelpContent<T>(
  items: readonly T[],
  query: string,
  getSearchText: (item: T) => string,
): T[] {
  if (!query.trim()) return [...items];
  return items.filter((item) => helpTextMatches(getSearchText(item), query));
}
