import React from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import PublicRoadmapPage from '@/components/landing/PublicRoadmapPage';

// Public roadmap page — deliberately NOT under the _auth guard. The
// landing header and footer link here under the name "Public Roadmap";
// the signed-in /roadmap route keeps tracking a signed-in user's own
// progress, while this page shows every visitor the same 8 steps.
export const Route = createFileRoute('/public-roadmap')({
  component: PublicRoadmapComponent,
});

function PublicRoadmapComponent() {
  const navigate = useNavigate();
  return <PublicRoadmapPage navigate={(path: string) => navigate({ to: path as any })} />;
}
