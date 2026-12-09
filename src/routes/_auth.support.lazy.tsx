import { createLazyFileRoute } from '@tanstack/react-router';
import SupportHub from '@/components/SupportHub';
import LayoutShell from '@/components/LayoutShell';
import { useAuth } from '@/contexts/AuthContext';

export const Route = createLazyFileRoute('/_auth/support')({
  component: SupportPage,
});

function SupportPage() {
  const auth = useAuth();

  return (
    <LayoutShell user={auth.user}>
      <SupportHub user={auth.user} />
    </LayoutShell>
  );
}
