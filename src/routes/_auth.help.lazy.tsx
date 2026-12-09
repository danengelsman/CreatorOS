import { createLazyFileRoute } from '@tanstack/react-router';
import HelpCenter from '@/components/HelpCenter';
import LayoutShell from '@/components/LayoutShell';
import { useAuth } from '@/contexts/AuthContext';

export const Route = createLazyFileRoute('/_auth/help')({
  component: HelpPage,
});

function HelpPage() {
  const auth = useAuth();

  return (
    <LayoutShell user={auth.user}>
      <HelpCenter user={auth.user} />
    </LayoutShell>
  );
}
