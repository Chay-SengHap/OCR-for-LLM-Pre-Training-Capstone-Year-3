import api from '../api';

/**
 * Fetch annotators roster with review metrics for admin review selection.
 */
export async function getAnnotatorsForReview() {
  const { data } = await api.get('/admin/annotators/for-review');
  return data;
}

/**
 * Fetch available unassigned image ranges.
 */
export async function getAvailableRanges() {
  const { data } = await api.get('/admin/assignments/available-ranges', {
    params: { _t: Date.now() },
  });
  return data;
}

/**
 * Fetch admin dashboard overview stats.
 */
export async function getOverview(ts = Date.now()) {
  const { data } = await api.get('/admin/overview', { params: { _t: ts } });
  return data;
}

/**
 * Fetch all annotators for admin management.
 */
export async function getAnnotators(ts = Date.now()) {
  const { data } = await api.get('/admin/annotators', { params: { _t: ts } });
  return data;
}

/**
 * Create a new annotator account.
 */
export async function createAnnotator({
  firstName,
  lastName,
  username,
  email,
  password,
  notes,
  isActive,
}) {
  const { data } = await api.post('/admin/annotators', {
    firstName,
    lastName,
    username,
    email,
    password,
    notes,
    isActive,
  });
  return data;
}

/**
 * Update an annotator's details or active status.
 */
export async function updateAnnotator(id, payload) {
  const { data } = await api.patch(`/admin/annotators/${id}`, payload);
  return data;
}

/**
 * Delete an annotator account (only allowed when they have 0 assignments and 0 annotations).
 */
export async function deleteAnnotator(id) {
  const { data } = await api.delete(`/admin/annotators/${id}`);
  return data;
}

/**
 * Fetch all annotation range assignments.
 */
export async function getAssignments(ts = Date.now()) {
  const { data } = await api.get('/admin/assignments', { params: { _t: ts } });
  return data;
}

/**
 * Create a new annotation range assignment.
 */
export async function createAssignment({ assigneeId, startIndex, endIndex }) {
  const { data } = await api.post('/admin/assignments', {
    assigneeId,
    startIndex,
    endIndex,
  });
  return data;
}

/**
 * Update an existing annotation range assignment.
 */
export async function updateAssignment(id, { assigneeId, startIndex, endIndex }) {
  const { data } = await api.patch(`/admin/assignments/${id}`, {
    assigneeId,
    startIndex,
    endIndex,
  });
  return data;
}

/**
 * Delete an annotation range assignment.
 */
export async function deleteAssignment(id) {
  const { data } = await api.delete(`/admin/assignments/${id}`);
  return data;
}

/**
 * Fetch all peer review assignments.
 */
export async function getReviewAssignments(ts = Date.now()) {
  const { data } = await api.get('/admin/reviews', { params: { _t: ts } });
  return data;
}

/**
 * Fetch batches eligible for peer review assignment.
 */
export async function getReviewEligible(ts = Date.now()) {
  const { data } = await api.get('/admin/reviews/eligible', { params: { _t: ts } });
  return data;
}

/**
 * Create a new peer review assignment.
 */
export async function createReviewAssignment({ annotatorId, reviewerId, startIndex, endIndex }) {
  const { data } = await api.post('/admin/reviews', {
    annotatorId,
    reviewerId,
    startIndex,
    endIndex,
  });
  return data;
}

/**
 * Delete a peer review assignment.
 */
export async function deleteReviewAssignment(id) {
  const { data } = await api.delete(`/admin/reviews/${id}`);
  return data;
}

/**
 * Export dataset annotations as a JSONL blob.
 */
export async function exportJsonl({ status, annotatorId, deduplicate } = {}) {
  const params = new URLSearchParams();
  if (status) params.append('status', status);
  if (annotatorId && annotatorId !== 'ALL') {
    params.append('annotatorId', annotatorId);
  }
  if (deduplicate !== undefined) {
    params.append('deduplicate', String(deduplicate));
  }

  const { data } = await api.get(`/admin/export-jsonl?${params.toString()}`, {
    responseType: 'blob',
  });
  return data;
}
