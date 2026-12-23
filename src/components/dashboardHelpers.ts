// Pure helpers for Home (Dashboard). Kept separate from the component so
// the rules can be unit-tested without rendering.

type ResumeDraftCandidate = {
  type?: string;
  status?: string;
  journeyStep?: string;
};

// Which draft Home's "Pick up where you left off" card promotes.
//
// Audit PR 5 (Dec 2026): Daily Goals are the one daily system on Home, so
// Home no longer reads or advances the hidden creatorJourney mission
// record (choose_first_idea → revise_first_draft → review_first_draft)
// that used to pick this draft and gate Home's first render. The
// promotion is now a plain rule anyone can predict: the journey-seeded
// first-content project, while it is still a draft. Every other project
// is listed under it as a recent project instead.
//
// The mission service (src/services/creatorJourney.ts) and the records
// already stored in users' preferences docs are deliberately untouched —
// nothing is destroyed, and the Roadmap's own progress model (PRs
// #85–#98) is unaffected.
export function pickResumeDraft<T extends ResumeDraftCandidate>(projects: T[]): T | undefined {
  return projects.find(
    (project) =>
      project.type === 'content' &&
      project.journeyStep === 'first_content' &&
      (project.status || 'Draft').toLowerCase() === 'draft',
  );
}
