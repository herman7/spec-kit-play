/**
 * Photo upload module.
 * Triggers file selection and uploads each file individually, emitting progress.
 *
 * Usage:
 *   import { uploadPhotos } from './upload.js';
 *   const photos = await uploadPhotos(albumId, { onProgress, onError });
 */

const ACCEPTED = ['image/jpeg', 'image/png', 'image/heic', 'image/webp'];
const MAX_SIZE = 52_428_800; // 50 MB

export async function uploadPhotos(albumId, { onProgress = () => {}, onError = () => {} } = {}) {
  const files = await pickFiles();
  if (!files.length) return [];

  const results = [];

  for (const file of files) {
    if (!ACCEPTED.includes(file.type)) {
      onError(file.name, `"${file.name}" is not a supported image type. Upload JPEG, PNG, HEIC, or WebP files.`);
      continue;
    }
    if (file.size > MAX_SIZE) {
      onError(file.name, `"${file.name}" exceeds the 50 MB limit. Reduce the file size and try again.`);
      continue;
    }

    try {
      onProgress(file.name, 0);
      const photo = await uploadFile(albumId, file, (pct) => onProgress(file.name, pct));
      results.push(photo);
    } catch (e) {
      onError(file.name, e.message ?? `Failed to upload "${file.name}". Try again.`);
    }
  }

  return results;
}

function pickFiles() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'image/*';
    input.onchange = () => resolve(Array.from(input.files ?? []));
    input.oncancel = () => resolve([]);
    input.click();
  });
}

async function uploadFile(albumId, file, onProgress) {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('photo', file, file.name);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/albums/${albumId}/photos`);

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    });

    xhr.onload = () => {
      if (xhr.status === 201) {
        const data = JSON.parse(xhr.responseText);
        onProgress(100);
        resolve(Array.isArray(data) ? data[0] : data);
      } else {
        try {
          const err = JSON.parse(xhr.responseText).error ?? {};
          reject(new Error(err.message ?? 'Upload failed.'));
        } catch {
          reject(new Error('Upload failed.'));
        }
      }
    };

    xhr.onerror = () => reject(new Error('Network error during upload. Check your connection.'));
    xhr.send(formData);
  });
}
