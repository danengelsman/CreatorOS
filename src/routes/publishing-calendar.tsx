import React from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import FeaturePage from '@/components/landing/FeaturePage';
import { FEATURE_PAGES } from '@/components/landing/featurePageData';

// Public feature detail page — deliberately NOT under the _auth guard, so a
// logged-out visitor from the homepage card can read it without being
// bounced to /login.
export const Route = createFileRoute('/publishing-calendar')({
  component: PublishingCalendarComponent,
});

function PublishingCalendarComponent() {
  const navigate = useNavigate();
  return (
    <FeaturePage
      page={FEATURE_PAGES.publishingCalendar}
      navigate={(path: string) => navigate({ to: path as any })}
    />
  );
}
