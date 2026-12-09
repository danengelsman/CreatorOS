import { createFileRoute, redirect } from '@tanstack/react-router';

// The standalone First Dollar page duplicated Home (same Today hero and
// journey) with its own milestone system, and nothing linked to it. The
// First Dollar journey lives on Home now; old bookmarks land there.
export const Route = createFileRoute('/_auth/first-dollar')({
  beforeLoad: () => {
    throw redirect({ to: '/dashboard' });
  },
});
