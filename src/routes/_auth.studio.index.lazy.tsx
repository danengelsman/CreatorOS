import { createLazyFileRoute, useNavigate } from '@tanstack/react-router';
import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import StudioHub from '@/components/studio/StudioHub';
import {
  countProjectsByWorkflowStage,
  initialWorkflowStage,
  pipelineColumnForWorkflowStage,
  workflowStageForStudioStage,
  type StudioStage,
} from '@/components/studio/studioHubHelpers';
import { ContentStudioWorkflow } from '@/components/ContentStudioWorkflow';
import { useAuth } from '@/contexts/AuthContext';
import {
  useWorkspaceStore,
  selectBrand,
  selectProjects,
  selectProjectsLoading,
  selectProjectsError,
  selectSelectedIdea,
  selectSelectedIdeaReceipt,
  isWorkspaceTokenCurrent,
} from '@/store/workspaceStore';
import { Sparkle, PenNib, ArrowUpRight } from '@phosphor-icons/react';

export const Route = createLazyFileRoute('/_auth/studio/')({
  component: StudioHome,
});

function StudioHome() {
  const { user, workspaceToken } = useAuth();
  const navigate = useNavigate();
  const { inspector, stage: requestedStage } = Route.useSearch();
  const state = useWorkspaceStore();
  const token = workspaceToken?.uid === user?.uid ? workspaceToken : null;
  const brand = selectBrand(state, token);
  const projects = selectProjects(state, token);
  const isProjectsLoading = selectProjectsLoading(state, token);
  const projectsLoadError = selectProjectsError(state, token);
  const selectedIdea = selectSelectedIdea(state, token);
  const receipt = selectSelectedIdeaReceipt(state, token);
  const [studioActiveStage, setStudioActiveStage] = useState<string>(requestedStage ?? 'ideas');
  // The page opens on the earliest stage that has the user's work, derived
  // once projects load — but only until the user picks a stage themselves
  // (in the stepper, or by moving a project, which carries them with it).
  // A stage carried in the URL (?stage=, from the shell panel's stage
  // buttons) is such a pick made before the page even loaded: it is honored
  // immediately, even if that stage has no projects, instead of being
  // derived over once projects arrive. The pick is remembered per account
  // so a switch re-derives for the new account instead of inheriting the
  // previous one's step.
  const stageChoice = useRef<{ uid: string | null; picked: boolean }>({
    uid: null,
    picked: false,
  });
  if (stageChoice.current.uid !== (user?.uid ?? null)) {
    stageChoice.current = { uid: user?.uid ?? null, picked: false };
  }

  useEffect(() => {
    if (stageChoice.current.picked) return;
    if (requestedStage) stageChoice.current.picked = true;
    else if (isProjectsLoading) return;
    setStudioActiveStage(initialWorkflowStage(requestedStage, projects));
  }, [projects, isProjectsLoading, requestedStage]);

  const handleStageChange = (stageId: string) => {
    stageChoice.current.picked = true;
    setStudioActiveStage(stageId);
  };

  // Moving a project forward carries the user with it: a move into the
  // production column lands them on Drafts, a move back lands on Ideas.
  const handleProjectStageChange = (stage: StudioStage) => {
    stageChoice.current.picked = true;
    setStudioActiveStage(workflowStageForStudioStage(stage));
  };

  // Counts come from the same pipeline-column logic the hub lists use, so
  // the stepper always agrees with the column it labels.
  const stageCounts = countProjectsByWorkflowStage(projects);
  const studioStages = [
    {
      id: 'ideas' as const,
      label: 'Ideas',
      count: stageCounts.ideas,
      icon: <Sparkle className="h-5 w-5" weight="bold" />,
      color: 'var(--accent)',
      description: 'Capture & refine concepts',
    },
    {
      id: 'drafts' as const,
      label: 'Drafts',
      count: stageCounts.drafts,
      icon: <PenNib className="h-5 w-5" weight="bold" />,
      color: '#8faa6e',
      description: 'Write & polish content',
    },
    {
      id: 'published' as const,
      label: 'Published',
      count: stageCounts.published,
      icon: <ArrowUpRight className="h-5 w-5" weight="bold" />,
      color: '#d89b5c',
      description: 'Live & performing',
    },
  ];

  return (
    <>
      {inspector && (
        <motion.p
          role="status"
          className="px-4 py-2 text-caption text-[var(--label-secondary)]"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          Choose a project to open{' '}
          {inspector === 'retention'
            ? 'Hook & Retention'
            : inspector === 'repurpose'
              ? 'Repurpose'
              : 'Scene Planner'}
          .
        </motion.p>
      )}
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Content Studio Workflow Visual */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <ContentStudioWorkflow
            stages={studioStages}
            activeStage={studioActiveStage}
            onStageChange={handleStageChange}
          />
        </motion.section>

        {/* Existing Studio Hub (Kanban) */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        >
          <StudioHub
            key={token?.generation}
            user={user}
            isCurrentOwner={() => isWorkspaceTokenCurrent(useWorkspaceStore.getState(), token)}
            brand={brand}
            projects={projects}
            isProjectsLoading={isProjectsLoading}
            projectsLoadError={projectsLoadError}
            selectedIdea={selectedIdea}
            selectedIdeaReceipt={receipt}
            onClearSelectedIdea={(seed, originalReceipt) =>
              state.clearSelectedIdea(token, seed, originalReceipt)
            }
            onOpenProject={(projectId) => {
              if (isWorkspaceTokenCurrent(useWorkspaceStore.getState(), token)) {
                void navigate({
                  to: '/studio/$projectId',
                  params: { projectId },
                  search: { inspector },
                });
              }
            }}
            visibleColumn={pipelineColumnForWorkflowStage(studioActiveStage)}
            onProjectStageChange={handleProjectStageChange}
          />
        </motion.section>
      </div>
    </>
  );
}
