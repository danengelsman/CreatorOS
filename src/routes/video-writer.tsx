import React from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import FeaturePage from '@/components/landing/FeaturePage';
import { FEATURE_PAGES } from '@/components/landing/featurePageData';

// Public feature detail page — deliberately NOT under the _auth guard, so a
// logged-out visitor from the homepage card can read it without being
// bounced to /login.
export const Route = createFileRoute('/video-writer')({
  component: VideoWriterComponent,
});

function VideoWriterComponent() {
  const navigate = useNavigate();
  return (
    <FeaturePage
      page={FEATURE_PAGES.videoWriter}
      navigate={(path: string) => navigate({ to: path as any })}
    />
  );
}
