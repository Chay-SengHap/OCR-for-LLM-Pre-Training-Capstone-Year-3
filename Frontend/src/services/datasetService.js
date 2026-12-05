import api from '../api';

const VITE_BASE_URL = import.meta.env.VITE_BASE_URL || 'http://localhost:3000';

/**
 * Open an SSE EventSource stream for dataset upload progress.
 */
export function createUploadProgressStream(sessionId) {
  return new EventSource(
    `${VITE_BASE_URL}/api/admin/upload-dataset/progress/${sessionId}`,
    { withCredentials: true }
  );
}

/**
 * Upload a multipart batch of dataset images and labels.
 */
export async function uploadDatasetBatch(formData) {
  const { data } = await api.post('/admin/upload-dataset', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 10 * 60 * 1000,
  });
  return data;
}

/**
 * Delete dataset images within an inclusive ID range.
 */
export async function deleteImageRange({ startIndex, endIndex }) {
  const { data } = await api.delete('/admin/images/delete-range', {
    data: { startIndex, endIndex },
    params: { startIndex, endIndex },
  });
  return data;
}
