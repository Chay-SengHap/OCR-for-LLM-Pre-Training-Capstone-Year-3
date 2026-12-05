import api from '../api';

/**
 * Fetch peer-review summary counts for the authenticated annotator.
 */
export async function getMyReviewSummary() {
  const { data } = await api.get('/images/reviews/summary');
  return data;
}

/**
 * Fetch paginated images assigned for peer review.
 */
export async function getAssignedReviewImages(params = {}) {
  const { data } = await api.get('/images/reviews/assigned', { params });
  return data;
}

/**
 * Submit a peer-review decision (APPROVED or NEEDS_REVISION) for an image.
 */
export async function saveReviewDecision({ imageId, decision, notes, correctedContent }) {
  const { data } = await api.post('/images/reviews/decision', {
    imageId,
    decision,
    ...(notes !== undefined && { notes }),
    ...(correctedContent !== undefined && { correctedContent }),
  });
  return data;
}
