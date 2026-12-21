import React from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import PrivacyPolicy from '@/components/PrivacyPolicy';

// Public privacy policy — deliberately NOT under the _auth guard. The
// landing footer and the Login page both link here, and a logged-out
// visitor (or a reviewer) must be able to read it without being bounced
// to /login. Renders the existing PrivacyPolicy component as-is; its own
// "Back to App" control returns to the public home page.
export const Route = createFileRoute('/privacy')({
  component: PrivacyComponent,
});

function PrivacyComponent() {
  const navigate = useNavigate();
  return <PrivacyPolicy onBack={() => navigate({ to: '/' })} />;
}
