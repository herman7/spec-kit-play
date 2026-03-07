import { api } from './api.js';
import { showToast } from './ui/toast.js';
import { openConfirm, openModal, closeModal } from './ui/modal.js';
import { renderEmptyState } from './ui/empty-state.js';
import { uploadPhotos } from './upload.js';

const params = new URLSearchParams(window.location.search);
const albumId = Number(params.get('id'));

const grid = document.getElementById('photo-grid');
const previewModal = document.getElementById('preview-modal');
const previewImg = document.getElementById('preview-img');

let photos = [];
let previewIdx = 0;

// ── Bootstrap ─────────────────────────────────────────────────────────────────

async function init() {
  if (!albumId) {
    window.location.href = '/';
    return;
  }

  try {
    const [album, photoList] = await Promise.all([
      api.get(`/api/albums/${albumId}`),
      api.get(`/api/albums/${albumId}/photos`),
    ]);
    document.title = `${album.name} — Photo Albums`;
    document.getElementById('album-title').textContent = album.name;
    photos = photoList;
    renderGrid();
  } catch {
    showToast('error', 'Failed to load album because the server is unreachable. Refresh to try again.');
  }

  document.getElementById('btn-back').addEventListener('click', () => {
    window.location.href = '/';
  });

  document.getElementById('btn-add-photos').addEventListener('click', handleAddPhotos);

  // Preview controls
  document.getElementById('preview-close').addEventListener('click', closePreview);
  document.getElementById('preview-prev').addEventListener('click', () => navigatePreview(-1));
  document.getElementById('preview-next').addEventListener('click', () => navigatePreview(1));

  previewModal.addEventListener('click', (e) => {
    if (e.target === previewModal) closePreview();
  });

  document.addEventListener('keydown', (e) => {
    if (!previewModal.open) return;
    if (e.key === 'Escape') closePreview();
    if (e.key === 'ArrowLeft') navigatePreview(-1);
    if (e.key === 'ArrowRight') navigatePreview(1);
  });
}

// ── Render ────────────────────────────────────────────────────────────────────

function renderGrid() {
  grid.innerHTML = '';

  if (photos.length === 0) {
    renderEmptyState(grid, {
      message: 'No photos yet. Add some to get started.',
      actionLabel: '+ Add Photos',
      onAction: handleAddPhotos,
    });
    return;
  }

  const tileGrid = document.createElement('div');
  tileGrid.className = 'photo-grid';

  for (let i = 0; i < photos.length; i++) {
    tileGrid.appendChild(buildTile(photos[i], i));
  }

  grid.appendChild(tileGrid);
}

function buildTile(photo, index) {
  const tile = document.createElement('article');
  tile.className = 'photo-tile';
  tile.setAttribute('tabindex', '0');
  tile.dataset.photoId = photo.id;
  tile.setAttribute('aria-label', photo.filename);

  const img = document.createElement('img');
  img.className = 'photo-thumb';
  img.src = photo.thumb_url;
  img.alt = photo.filename;
  img.loading = 'lazy';
  tile.appendChild(img);

  // Menu button
  const menuBtn = document.createElement('button');
  menuBtn.className = 'photo-tile-menu-btn';
  menuBtn.setAttribute('aria-label', `Options for ${photo.filename}`);
  menuBtn.textContent = '⋯';
  tile.appendChild(menuBtn);

  // Actions dropdown
  const actions = document.createElement('div');
  actions.className = 'photo-tile-actions';

  const moveBtn = document.createElement('button');
  moveBtn.className = 'photo-tile-action-item';
  moveBtn.textContent = 'Move to Album';
  moveBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    actions.classList.remove('open');
    openMoveModal(photo);
  });

  const removeBtn = document.createElement('button');
  removeBtn.className = 'photo-tile-action-item danger';
  removeBtn.textContent = 'Remove';
  removeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    actions.classList.remove('open');
    confirmRemove(photo);
  });

  actions.appendChild(moveBtn);
  actions.appendChild(removeBtn);
  tile.appendChild(actions);

  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    actions.classList.toggle('open');
  });
  document.addEventListener('click', () => actions.classList.remove('open'), { once: true });

  // Open preview on click
  tile.addEventListener('click', () => {
    if (actions.classList.contains('open')) return;
    openPreview(index);
  });

  tile.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openPreview(index);
    }
  });

  return tile;
}

// ── Preview ───────────────────────────────────────────────────────────────────

function openPreview(index) {
  previewIdx = index;
  previewImg.src = photos[previewIdx].photo_url;
  previewImg.alt = photos[previewIdx].filename;
  previewModal.showModal();
  updateNavButtons();
}

function closePreview() {
  previewModal.close();
  previewImg.src = '';
}

function navigatePreview(delta) {
  const newIdx = previewIdx + delta;
  if (newIdx < 0 || newIdx >= photos.length) return;
  previewIdx = newIdx;
  previewImg.src = photos[previewIdx].photo_url;
  previewImg.alt = photos[previewIdx].filename;
  updateNavButtons();
}

function updateNavButtons() {
  document.getElementById('preview-prev').disabled = previewIdx === 0;
  document.getElementById('preview-next').disabled = previewIdx === photos.length - 1;
}

// ── Upload ────────────────────────────────────────────────────────────────────

async function handleAddPhotos() {
  const progressContainer = showProgressContainer();

  const newPhotos = await uploadPhotos(albumId, {
    onProgress: (filename, pct) => updateProgress(progressContainer, filename, pct),
    onError: (filename, message) => showToast('error', message),
  });

  removeProgressContainer(progressContainer);

  if (newPhotos.length > 0) {
    photos = [...photos, ...newPhotos];
    renderGrid();
    showToast('success', `${newPhotos.length} photo${newPhotos.length !== 1 ? 's' : ''} added.`);
  }
}

function showProgressContainer() {
  const container = document.createElement('div');
  container.className = 'upload-progress-container';
  grid.prepend(container);
  return container;
}

function updateProgress(container, filename, pct) {
  let item = container.querySelector(`[data-file="${CSS.escape(filename)}"]`);
  if (!item) {
    item = document.createElement('div');
    item.className = 'upload-progress-item';
    item.dataset.file = filename;
    item.innerHTML = `
      <span class="upload-filename">${filename}</span>
      <div class="upload-progress-bar"><div class="upload-progress-fill"></div></div>
      <span class="upload-pct">0%</span>
    `;
    container.appendChild(item);
  }
  item.querySelector('.upload-progress-fill').style.width = `${pct}%`;
  item.querySelector('.upload-pct').textContent = `${pct}%`;
}

function removeProgressContainer(container) {
  container.remove();
}

// ── Remove / Move ─────────────────────────────────────────────────────────────

function confirmRemove(photo) {
  openConfirm({
    title: 'Remove Photo',
    message: `Remove "${photo.filename}"? This cannot be undone.`,
    onConfirm: async () => {
      try {
        await api.del(`/api/photos/${photo.id}`);
        photos = photos.filter((p) => p.id !== photo.id);
        renderGrid();
        showToast('success', `"${photo.filename}" removed.`);
      } catch {
        showToast('error', `Remove failed because the server returned an error. Try again.`);
      }
    },
  });
}

async function openMoveModal(photo) {
  let allAlbums;
  try {
    allAlbums = await api.get('/api/albums');
  } catch {
    showToast('error', 'Move failed because albums could not be loaded. Try again.');
    return;
  }

  const otherAlbums = allAlbums.filter((a) => a.id !== albumId);
  if (!otherAlbums.length) {
    showToast('info', 'No other albums to move to. Create another album first.');
    return;
  }

  const select = document.createElement('select');
  select.className = 'form-input';
  select.setAttribute('aria-label', 'Target album');

  for (const album of otherAlbums) {
    const opt = document.createElement('option');
    opt.value = album.id;
    opt.textContent = album.name;
    select.appendChild(opt);
  }

  const wrapper = document.createElement('div');
  wrapper.className = 'form-group';
  const label = document.createElement('label');
  label.className = 'form-label';
  label.textContent = 'Move to:';
  wrapper.appendChild(label);
  wrapper.appendChild(select);

  openModal({
    title: `Move "${photo.filename}"`,
    body: wrapper,
    actions: [
      { label: 'Cancel', className: 'btn-secondary', onClick: closeModal },
      {
        label: 'Move',
        className: 'btn-primary',
        onClick: async () => {
          const targetAlbumId = Number(select.value);
          try {
            await api.patch(`/api/photos/${photo.id}`, { album_id: targetAlbumId });
            photos = photos.filter((p) => p.id !== photo.id);
            closeModal();
            renderGrid();
            showToast('success', `"${photo.filename}" moved.`);
          } catch {
            showToast('error', `Move failed because the server returned an error. Try again.`);
          }
        },
      },
    ],
  });
}

// ── Entry point ───────────────────────────────────────────────────────────────

init();
