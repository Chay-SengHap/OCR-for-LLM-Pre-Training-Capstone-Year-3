import api from '../api';

/**
 * Fetch paginated images assigned to the authenticated annotator.
 */
export async function getAssignedImages({ page = 1, limit = 10, filter, search } = {}) {
  const { data } = await api.get('/images/assigned', {
    params: {
      page,
      limit,
      ...(filter !== undefined && { filter }),
      ...(search !== undefined && { search }),
    },
  });
  return data;
}

/**
 * Save corrected OCR transcription for an assigned image.
 */
export async function saveAnnotation({ imageId, correctedContent, status = 'COMPLETED' }) {
  const { data } = await api.post('/images/save-annotation', {
    imageId,
    correctedContent,
    status,
  });
  return data;
}

/**
 * Fetch unresolved revision feedback messages for the authenticated annotator.
 */
export async function getRevisionMessages() {
  const { data } = await api.get('/images/revisions');
  return data;
}
