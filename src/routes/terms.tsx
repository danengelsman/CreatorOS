import React from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import TermsOfService from '@/components/TermsOfService';

// Public terms of service — deliberately NOT under the _auth guard. The
// landing footer and the Login page both link here, and a logged-out
// visitor must be able to read it without being bounced to /login.
// Renders the existing TermsOfService component as-is; its own
// "Back to App" control returns to the public home page.
export const Route = createFileRoute('/terms')({
  component: TermsComponent,
});

function TermsComponent() {
  const navigate = useNavigate();
  return <TermsOfService onBack={() => navigate({ to: '/' })} />;
}
