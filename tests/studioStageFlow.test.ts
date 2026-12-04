import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/firebase', () => ({ db: {} }));
vi.mock('../src/components/ContentIdeaGenerator', () => ({ default: () => null }));
vi.mock('../src/components/ViralTemplatesLibrary', () => ({ default: () => null }));

import StudioHub from '../src/components/studio/StudioHub';
import {
  countProjectsByWorkflowStage,
  earliestWorkflowStageWithWork,
  makeProjectDraft,
  pipelineColumnForWorkflowStage,
  workflowStageForStudioStage,
} from '../src/components/studio/studioHubHelpers';

// The workflow stepper (Ideas / Drafts / Published) and the hub columns
// (Ideation / Production / Published) are two views of the same pipeline.
// These tests pin the shared counting and stage-derivation logic both views
// now use, including the capital-D 'Draft' status a fresh project is created
// with — the case the old per-page counts (status === 'draft', Ideas fixed
// at 0) silently missed.
describe('workflow stage counts', () => {
  it('counts nothing for an empty project list', () => {
    expect(countProjectsByWorkflowStage([])).toEqual({ ideas: 0, drafts: 0, published: 0 });
  });

  it('ignores projects that are not content projects', () => {
    const projects = [
      { type: 'event', status: 'Draft' },
      { type: 'brand', status: 'Published' },
      { status: 'Draft' },
    ];
    expect(countProjectsByWorkflowStage(projects)).toEqual({ ideas: 0, drafts: 0, published: 0 });
  });

  it("counts a fresh project (status 'Draft', capital D) as an idea", () => {
    const fresh = makeProjectDraft('user-1', { title: 'Oil change basics' }, 'idea');
    expect(fresh.status).toBe('Draft');
    expect(countProjectsByWorkflowStage([fresh])).toEqual({ ideas: 1, drafts: 0, published: 0 });
  });

  it('counts production work as drafts, however it got there', () => {
    const projects = [
      { type: 'content', status: 'Draft', studioStage: 'production' },
      { type: 'content', status: 'Draft', studioStage: 'complete' },
      { type: 'content', status: 'Draft', scheduledDate: '2026-12-10' },
      { type: 'content', status: 'In Production' },
    ];
    expect(countProjectsByWorkflowStage(projects)).toEqual({ ideas: 0, drafts: 4, published: 0 });
  });

  it('counts published work, by flag or by status', () => {
    const projects = [
      { type: 'content', status: 'Published' },
      { type: 'content', status: 'Draft', published: true },
    ];
    expect(countProjectsByWorkflowStage(projects)).toEqual({ ideas: 0, drafts: 0, published: 2 });
  });

  it('counts a mixed pipeline one project per stage it lands in', () => {
    const projects = [
      { type: 'content', status: 'Draft' },
      { type: 'content', status: 'Draft' },
      { type: 'content', status: 'Draft', studioStage: 'production' },
      { type: 'content', status: 'Published' },
    ];
    expect(countProjectsByWorkflowStage(projects)).toEqual({ ideas: 2, drafts: 1, published: 1 });
  });
});

describe('earliest workflow stage with work', () => {
  it('opens on Ideas when there are no projects', () => {
    expect(earliestWorkflowStageWithWork([])).toBe('ideas');
  });

  it('opens on Ideas when only ideation work exists', () => {
    expect(earliestWorkflowStageWithWork([{ type: 'content', status: 'Draft' }])).toBe('ideas');
  });

  it('opens on Drafts when only production work exists', () => {
    const projects = [{ type: 'content', status: 'Draft', studioStage: 'production' }];
    expect(earliestWorkflowStageWithWork(projects)).toBe('drafts');
  });

  it('opens on Published when only published work exists', () => {
    const projects = [{ type: 'content', status: 'Published' }];
    expect(earliestWorkflowStageWithWork(projects)).toBe('published');
  });

  it('prefers the earliest stage in a mixed pipeline', () => {
    const productionAndPublished = [
      { type: 'content', status: 'Draft', studioStage: 'production' },
      { type: 'content', status: 'Published' },
    ];
    expect(earliestWorkflowStageWithWork(productionAndPublished)).toBe('drafts');
    const everything = [{ type: 'content', status: 'Draft' }, ...productionAndPublished];
    expect(earliestWorkflowStageWithWork(everything)).toBe('ideas');
  });

  it('ignores non-content projects when deriving the stage', () => {
    const projects = [
      { type: 'event', status: 'Published' },
      { type: 'content', status: 'Draft', studioStage: 'production' },
    ];
    expect(earliestWorkflowStageWithWork(projects)).toBe('drafts');
  });
});

describe('workflow stage mappings', () => {
  it('maps workflow stages to pipeline columns', () => {
    expect(pipelineColumnForWorkflowStage('ideas')).toBe('ideation');
    expect(pipelineColumnForWorkflowStage('drafts')).toBe('production');
    expect(pipelineColumnForWorkflowStage('published')).toBe('published');
  });

  it('maps a saved studio stage back to the workflow stage that shows it', () => {
    expect(workflowStageForStudioStage('ideation')).toBe('ideas');
    expect(workflowStageForStudioStage('production')).toBe('drafts');
    expect(workflowStageForStudioStage('complete')).toBe('drafts');
  });
});

describe('StudioHub single-stage rendering', () => {
  const hubProps = {
    user: { uid: 'owner' },
    brand: null,
    isProjectsLoading: false,
    projectsLoadError: false,
    onOpenProject: vi.fn(),
    projects: [
      {
        id: 'idea-1',
        userId: 'owner',
        type: 'content',
        name: 'Oil change basics',
        status: 'Draft',
      },
      {
        id: 'pub-1',
        userId: 'owner',
        type: 'content',
        name: 'Launch video',
        status: 'Published',
      },
    ],
  };

  it('renders all three columns when no stage is selected', () => {
    const html = renderToStaticMarkup(React.createElement(StudioHub, hubProps));
    expect(html).toContain('In Ideation');
    expect(html).toContain('In Production');
    expect(html).toContain('Recorded Published');
    expect(html).toContain('Oil change basics');
    expect(html).toContain('Launch video');
  });

  it('renders only the ideation column when the Ideas step is selected', () => {
    const html = renderToStaticMarkup(
      React.createElement(StudioHub, { ...hubProps, visibleColumn: 'ideation' as const }),
    );
    expect(html).toContain('In Ideation');
    expect(html).toContain('Oil change basics');
    expect(html).not.toContain('In Production');
    expect(html).not.toContain('Recorded Published');
    expect(html).not.toContain('Launch video');
  });

  it('renders only the production column, with its empty state, when Drafts is selected', () => {
    const html = renderToStaticMarkup(
      React.createElement(StudioHub, { ...hubProps, visibleColumn: 'production' as const }),
    );
    expect(html).toContain('In Production');
    expect(html).toContain(
      'Projects in progress, scheduled content, and ready projects appear here.',
    );
    expect(html).not.toContain('In Ideation');
    expect(html).not.toContain('Oil change basics');
  });
});
