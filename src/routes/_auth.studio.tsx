import { createFileRoute, Outlet } from '@tanstack/react-router';
import LayoutShell from '@/components/LayoutShell';
import StudioAssistants from '@/components/studio/StudioAssistants';
import type { WorkflowStageId } from '@/components/studio/studioHubHelpers';
import { useAuth } from '@/contexts/AuthContext';

type StudioSearch = {
  assistant?: 'analyzer' | 'copilot';
  inspector?: 'retention' | 'planner' | 'repurpose';
  // The workflow stage the page should open on, when navigation carried an
  // explicit choice (the shell panel's stage buttons). Anything else is
  // dropped here, and the Studio page falls back to its derived default.
  stage?: WorkflowStageId;
};

export const Route = createFileRoute('/_auth/studio')({
  validateSearch: (search: Record<string, unknown>): StudioSearch => ({
    assistant:
      search.assistant === 'analyzer' || search.assistant === 'copilot'
        ? search.assistant
        : undefined,
    inspector:
      search.inspector === 'retention' ||
      search.inspector === 'planner' ||
      search.inspector === 'repurpose'
        ? search.inspector
        : undefined,
    stage:
      search.stage === 'ideas' || search.stage === 'drafts' || search.stage === 'published'
        ? search.stage
        : undefined,
  }),
  component: StudioLayout,
});

function StudioLayout() {
  const { user } = useAuth();
  const { assistant } = Route.useSearch();
  return (
    <LayoutShell user={user}>
      <div className="flex justify-end mb-4">
        <StudioAssistants
          key={`${user?.uid ?? ''}:${assistant ?? ''}`}
          user={user}
          initialAssistant={assistant}
        />
      </div>
      <Outlet />
    </LayoutShell>
  );
}
