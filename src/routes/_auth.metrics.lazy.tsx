import { createLazyFileRoute } from '@tanstack/react-router';
import Metrics from '@/components/Metrics';
import LayoutShell from '@/components/LayoutShell';
import { useAuth } from '@/contexts/AuthContext';

export const Route = createLazyFileRoute('/_auth/metrics')({
  component: MetricsPage,
});

function MetricsPage() {
  const auth = useAuth();

  return (
    <LayoutShell user={auth.user}>
      <Metrics user={auth.user} />
    </LayoutShell>
  );
}
