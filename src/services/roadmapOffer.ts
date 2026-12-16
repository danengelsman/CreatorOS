import { doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import {
  editedRoadmapOffer,
  parseRoadmapOffer,
  validateOfferDescription,
  type RoadmapOffer,
} from '../roadmapOffer';

const offerRef = (uid: string) => doc(db, 'roadmap_offers', uid);

/**
 * Save the offer description, creating the record on first save. There
 * is no ensure step and no empty record: the document exists exactly
 * when the user has described an offer, which is what makes its
 * existence honest completion evidence for the roadmap's offer step.
 * Read-then-write runs in one transaction, mirroring the journey
 * service, so another tab cannot silently overwrite a description.
 */
export async function saveRoadmapOffer(
  uid: string,
  description: string,
  isCurrent: () => boolean = () => true,
): Promise<RoadmapOffer> {
  const assertCurrent = () => {
    if (!isCurrent()) throw new Error('The workspace account changed.');
  };
  assertCurrent();
  const cleaned = validateOfferDescription(description);
  return runTransaction(db, async (transaction) => {
    // Firestore may retry the callback after an account change.
    assertCurrent();
    const ref = offerRef(uid);
    const snap = await transaction.get(ref);
    assertCurrent();
    if (snap.exists()) {
      const current = parseRoadmapOffer(uid, snap.data());
      // An edit touches only the description and updatedAt — createdAt
      // and the identity fields stay exactly as the first save left
      // them, and the step stays completed (the record still holds a
      // valid description).
      transaction.update(ref, { description: cleaned, updatedAt: serverTimestamp() });
      return editedRoadmapOffer(current, cleaned);
    }
    const record: RoadmapOffer = { uid, version: 1, description: cleaned };
    transaction.set(ref, {
      ...record,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return record;
  });
}

export function watchRoadmapOffer(
  uid: string,
  onChange: (offer: RoadmapOffer | null) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    offerRef(uid),
    { includeMetadataChanges: true },
    (snap) => {
      // Do not show a completion from a local, unacknowledged write.
      if (snap.metadata.hasPendingWrites || snap.metadata.fromCache) return;
      if (!snap.exists()) {
        // No record yet is a normal state — the offer is not described.
        onChange(null);
        return;
      }
      try {
        onChange(parseRoadmapOffer(uid, snap.data()));
      } catch (error) {
        onError(error as Error);
      }
    },
    onError,
  );
}
