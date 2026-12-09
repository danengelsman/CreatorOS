import { createLazyFileRoute } from '@tanstack/react-router';
import Reports from '@/components/Reports';
import LayoutShell from '@/components/LayoutShell';
import { useAuth } from '@/contexts/AuthContext';

export const Route = createLazyFileRoute('/_auth/reports')({
  component: ReportsPage,
});

function ReportsPage() {
  const auth = useAuth();

  return (
    <LayoutShell user={auth.user}>
      <Reports user={auth.user} />
    </LayoutShell>
  );
}
