import React from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import HelpCenterPage from '@/components/landing/HelpCenterPage';

// Public help center — deliberately NOT under the _auth guard. The
// landing header and footer link here under the names "Help Center" and
// "Public Help Documentation"; the signed-in /help route keeps the full
// articles and the account support ticket form, while this page shows
// every visitor the same real topics and questions.
export const Route = createFileRoute('/help-center')({
  component: HelpCenterComponent,
});

function HelpCenterComponent() {
  const navigate = useNavigate();
  return <HelpCenterPage navigate={(path: string) => navigate({ to: path as any })} />;
}
