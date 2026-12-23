import {
  runTransaction,
  serverTimestamp,
  type DocumentReference,
  type Firestore,
} from 'firebase/firestore';
import { isPublished, isScheduleManaged, type StudioStage } from './studioHubHelpers';
import { packagingFromProject } from './packaging';
import { prepareStudioOwnerFence } from './studioOwnerFence';

type ProjectDraft = { userId: string; type: 'content'; [key: string]: unknown };

export async function createProjectIfAbsent(
  db: Firestore,
  ref: DocumentReference,
  draft: ProjectDraft,
  operationId: string,
  isCurrent: () => boolean = () => true,
): Promise<void> {
  if (!isCurrent()) throw new Error('Account changed');
  await runTransaction(db, async (tx) => {
    const snapshot = await tx.get(ref);
    if (!isCurrent()) throw new Error('Account changed');
    if (snapshot.exists()) {
      const existing = snapshot.data();
      if (
        existing.userId !== draft.userId ||
        existing.type !== 'content' ||
        existing.studioCreateId !== operationId
      ) {
        throw new Error('The saved project does not match this creation attempt.');
      }
      return;
    }
    // Project creates require request.auth.uid == draft.userId, even for an
    // admin. Already-dispatched A commits and A→B→A are not lifecycle fenced.
    tx.set(ref, {
      ...draft,
      studioCreateId: operationId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function updateStudioStage(
  db: Firestore,
  ref: DocumentReference,
  userId: string,
  stage: StudioStage,
  isCurrent: () => boolean = () => true,
): Promise<void> {
  if (!isCurrent()) throw new Error('Account changed');
  await runTransaction(db, async (tx) => {
    const snapshot = await tx.get(ref);
    if (!isCurrent()) throw new Error('Account changed');
    if (!snapshot.exists())
      throw new Error('This project no longer exists. Refresh and try again.');
    const project = snapshot.data();
    if (project.userId !== userId || project.type !== 'content')
      throw new Error('This project is no longer available. Refresh and try again.');
    if (isPublished(project)) {
      throw new Error('Published projects are managed outside Studio workflow.');
    }
    if (isScheduleManaged(project))
      throw new Error(
        'This project has saved scheduling metadata. Clear it explicitly in Calendar before changing its stage.',
      );
    const stageFence = await prepareStudioOwnerFence(tx, db, userId, isCurrent);
    stageFence();
    tx.update(ref, { studioStage: stage, updatedAt: serverTimestamp() });
  });
}

// Records the user's own claim that they published this project on the
// destination platform themselves. CreatorOS does not upload anything; this
// only saves the claim, the optional link the user pasted, and the date.
export async function markProjectPublished(
  db: Firestore,
  ref: DocumentReference,
  userId: string,
  publishedUrl: string | null,
  isCurrent: () => boolean = () => true,
  options: {
    // The user's own report, from the publish form's checkbox, that
    // they put their described offer in this video's description
    // (Framework item 1, PR 4). The form only offers the checkbox when
    // a saved offer description exists, so a true here also proves
    // this publish came after the offer was saved — which is what
    // makes the snapshot below honest launch evidence.
    offerSelfReport?: boolean;
  } = {},
): Promise<void> {
  if (!isCurrent()) throw new Error('Account changed');
  await runTransaction(db, async (tx) => {
    const snapshot = await tx.get(ref);
    if (!isCurrent()) throw new Error('Account changed');
    if (!snapshot.exists())
      throw new Error('This project no longer exists. Refresh and try again.');
    const project = snapshot.data();
    if (project.userId !== userId || project.type !== 'content')
      throw new Error('This project is no longer available. Refresh and try again.');
    if (isPublished(project)) {
      throw new Error('This project is already marked as published.');
    }
    if (isScheduleManaged(project))
      throw new Error(
        'This project has saved scheduling metadata. Clear it explicitly in Calendar before marking it published.',
      );
    const stageFence = await prepareStudioOwnerFence(tx, db, userId, isCurrent);
    stageFence();
    // Snapshot the packaging the video was published under, so the promise
    // it made (title, thumbnail concept, hook) survives later edits to the
    // working packaging. A project that never did the Packaging step
    // records nulls — the snapshot is still written, honestly empty.
    const packaging = packagingFromProject(project);
    const publishedPackaging = {
      chosenTitle: packaging?.chosenTitle ?? null,
      thumbnailHeadline: packaging?.thumbnailHeadline ?? null,
      thumbnailVisual: packaging?.thumbnailVisual ?? null,
      hookPromise: packaging?.hookPromise ?? null,
    };
    tx.update(ref, {
      status: 'Published',
      published: true,
      publishedUrl,
      publishedAt: serverTimestamp(),
      publishedPackaging,
      // Snapshot the offer self-report the same way: whether this
      // publish carried the user's described offer is a fact about
      // this publish, recorded with it. CreatorOS cannot check a
      // YouTube description, so the field is the user's report and is
      // labeled self-reported wherever the roadmap describes it. A
      // publish made without the checkbox — or before the user had
      // described an offer, when no checkbox is offered — records
      // false, honestly.
      publishedOfferSelfReport: options.offerSelfReport === true,
      updatedAt: serverTimestamp(),
    });
  });
}
