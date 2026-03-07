import { api, ApiError } from './api.js';
import { showToast } from './ui/toast.js';
import { openModal, openConfirm, closeModal } from './ui/modal.js';
import { renderEmptyState } from './ui/empty-state.js';

const grid = document.getElementById('album-grid');
let albums = []; // local state: ordered flat array

// ── Bootstrap ────────────────────────────────────────────────────────────────

async function init() {
  try {
    albums = await api.get('/api/albums');
    renderGrid();
  } catch {
    showToast('error', 'Failed to load albums because the server is unreachable. Refresh to try again.');
  }

  document.getElementById('btn-create-album').addEventListener('click', openCreateModal);
}

// ── Render ───────────────────────────────────────────────────────────────────

function renderGrid() {
  grid.innerHTML = '';

  if (albums.length === 0) {
    renderEmptyState(grid, {
      message: 'No albums yet. Create your first album to get started.',
      actionLabel: '+ New Album',
      onAction: openCreateModal,
    });
    return;
  }

  // Group by date descending
  const groups = groupByDate(albums);
  const sortedDates = Object.keys(groups).sort().reverse();

  for (const date of sortedDates) {
    const section = document.createElement('section');
    section.className = 'date-group';

    const heading = document.createElement('h2');
    heading.className = 'date-group-heading';
    heading.textContent = formatDate(date);
    section.appendChild(heading);

    const cardGrid = document.createElement('div');
    cardGrid.className = 'album-grid';

    for (const album of groups[date]) {
      cardGrid.appendChild(buildCard(album));
    }

    section.appendChild(cardGrid);
    grid.appendChild(section);
  }
}

function groupByDate(list) {
  return list.reduce((acc, album) => {
    (acc[album.date] = acc[album.date] ?? []).push(album);
    return acc;
  }, {});
}

function formatDate(dateStr) {
  const [year, month] = dateStr.split('-');
  return new Date(Number(year), Number(month) - 1).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
  });
}

function buildCard(album) {
  const card = document.createElement('article');
  card.className = 'album-card';
  card.setAttribute('draggable', 'true');
  card.setAttribute('tabindex', '0');
  card.dataset.id = album.id;
  card.setAttribute('aria-label', album.name);

  // Cover image
  if (album.cover_url) {
    const img = document.createElement('img');
    img.className = 'album-cover';
    img.src = album.cover_url;
    img.alt = '';
    img.loading = 'lazy';
    card.appendChild(img);
  } else {
    const placeholder = document.createElement('div');
    placeholder.className = 'album-cover-placeholder';
    placeholder.setAttribute('aria-hidden', 'true');
    placeholder.textContent = '🖼';
    card.appendChild(placeholder);
  }

  // Info
  const info = document.createElement('div');
  info.className = 'album-info';

  const name = document.createElement('p');
  name.className = 'album-name';
  name.textContent = album.name;

  const meta = document.createElement('p');
  meta.className = 'album-meta';
  meta.textContent = `${album.photo_count} photo${album.photo_count !== 1 ? 's' : ''}`;

  info.appendChild(name);
  info.appendChild(meta);
  card.appendChild(info);

  // Keyboard hint
  const hint = document.createElement('span');
  hint.className = 'move-hint';
  hint.setAttribute('aria-hidden', 'true');
  hint.textContent = 'Alt+↑↓ to move';
  card.appendChild(hint);

  // Menu button
  const menuBtn = document.createElement('button');
  menuBtn.className = 'album-menu-btn';
  menuBtn.setAttribute('aria-label', `Album options for ${album.name}`);
  menuBtn.textContent = '⋯';
  card.appendChild(menuBtn);

  // Actions dropdown
  const actions = document.createElement('div');
  actions.className = 'album-card-actions';

  const renameBtn = document.createElement('button');
  renameBtn.className = 'album-card-action-item';
  renameBtn.textContent = 'Rename';
  renameBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    actions.classList.remove('open');
    openRenameModal(album);
  });

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'album-card-action-item danger';
  deleteBtn.textContent = 'Delete';
  deleteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    actions.classList.remove('open');
    confirmDelete(album);
  });

  actions.appendChild(renameBtn);
  actions.appendChild(deleteBtn);
  card.appendChild(actions);

  // Toggle menu
  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    actions.classList.toggle('open');
  });

  // Close menu when clicking outside
  document.addEventListener('click', () => actions.classList.remove('open'), { once: true });

  // Navigate to album view
  card.addEventListener('click', () => {
    if (actions.classList.contains('open')) return;
    window.location.href = `album.html?id=${album.id}`;
  });

  // Keyboard navigation
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      window.location.href = `album.html?id=${album.id}`;
    }
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      moveCard(album.id, e.key === 'ArrowUp' ? -1 : 1);
    }
  });

  // DnD
  card.addEventListener('dragstart', onDragStart);
  card.addEventListener('dragover', onDragOver);
  card.addEventListener('dragleave', onDragLeave);
  card.addEventListener('drop', onDrop);
  card.addEventListener('dragend', onDragEnd);

  return card;
}

// ── Drag and drop ─────────────────────────────────────────────────────────────

let draggedId = null;

function onDragStart(e) {
  draggedId = Number(this.dataset.id);
  this.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}

function onDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  this.classList.add('drag-over');
}

function onDragLeave() {
  this.classList.remove('drag-over');
}

function onDrop(e) {
  e.preventDefault();
  this.classList.remove('drag-over');
  const targetId = Number(this.dataset.id);
  if (draggedId === null || draggedId === targetId) return;
  reorder(draggedId, targetId);
}

function onDragEnd() {
  this.classList.remove('dragging');
  draggedId = null;
}

function reorder(fromId, toId) {
  const fromIdx = albums.findIndex((a) => a.id === fromId);
  const toIdx = albums.findIndex((a) => a.id === toId);
  if (fromIdx === -1 || toIdx === -1) return;

  const reordered = [...albums];
  const [moved] = reordered.splice(fromIdx, 1);
  reordered.splice(toIdx, 0, moved);

  // Assign sequential display_order
  const payload = reordered.map((a, i) => ({ id: a.id, display_order: i }));

  api
    .patch('/api/albums/order', payload)
    .then(() => {
      albums = reordered;
      renderGrid();
    })
    .catch(() => showToast('error', 'Reorder failed because the server could not save the new order. Try again.'));
}

async function moveCard(id, direction) {
  const idx = albums.findIndex((a) => a.id === id);
  const newIdx = idx + direction;
  if (newIdx < 0 || newIdx >= albums.length) return;
  reorder(id, albums[newIdx].id);
}

// ── Album CRUD ───────────────────────────────────────────────────────────────

function openCreateModal() {
  const form = buildAlbumForm({});
  openModal({
    title: 'Create Album',
    body: form,
    actions: [
      { label: 'Cancel', className: 'btn-secondary', onClick: closeModal },
      {
        label: 'Create',
        className: 'btn-primary',
        onClick: async () => {
          const data = readForm(form);
          if (!data) return;
          try {
            const album = await api.post('/api/albums', data);
            albums.push(album);
            closeModal();
            renderGrid();
            showToast('success', `Album "${album.name}" created.`);
          } catch (e) {
            showFormError(form, e);
          }
        },
      },
    ],
  });
}

function openRenameModal(album) {
  const form = buildAlbumForm({ name: album.name, date: album.date });
  openModal({
    title: 'Rename Album',
    body: form,
    actions: [
      { label: 'Cancel', className: 'btn-secondary', onClick: closeModal },
      {
        label: 'Save',
        className: 'btn-primary',
        onClick: async () => {
          const data = readForm(form);
          if (!data) return;
          try {
            const updated = await api.put(`/api/albums/${album.id}`, data);
            const idx = albums.findIndex((a) => a.id === album.id);
            if (idx !== -1) albums[idx] = { ...albums[idx], ...updated };
            closeModal();
            renderGrid();
            showToast('success', `Album renamed to "${updated.name}".`);
          } catch (e) {
            showFormError(form, e);
          }
        },
      },
    ],
  });
}

function confirmDelete(album) {
  openConfirm({
    title: 'Delete Album',
    message: `Delete "${album.name}" and all its photos? This cannot be undone.`,
    onConfirm: async () => {
      try {
        await api.del(`/api/albums/${album.id}`);
        albums = albums.filter((a) => a.id !== album.id);
        renderGrid();
        showToast('success', `Album "${album.name}" deleted.`);
      } catch {
        showToast('error', `Delete failed because the server returned an error. Try again.`);
      }
    },
  });
}

function buildAlbumForm({ name = '', date = '' }) {
  const form = document.createElement('div');
  form.innerHTML = `
    <div class="form-group">
      <label class="form-label" for="album-name">Name</label>
      <input class="form-input" id="album-name" type="text" value="${name}" maxlength="200" placeholder="e.g. Summer Holiday" required />
      <span class="form-error" id="album-form-error"></span>
    </div>
    <div class="form-group">
      <label class="form-label" for="album-date">Month</label>
      <input class="form-input" id="album-date" type="month" value="${date}" required />
    </div>
  `;
  return form;
}

function readForm(form) {
  const name = form.querySelector('#album-name').value.trim();
  const rawDate = form.querySelector('#album-date').value; // "YYYY-MM"
  const errorEl = form.querySelector('#album-form-error');

  if (!name) {
    errorEl.textContent = 'Name is required.';
    return null;
  }
  if (!rawDate) {
    errorEl.textContent = 'Month is required.';
    return null;
  }
  errorEl.textContent = '';
  return { name, date: rawDate };
}

function showFormError(form, e) {
  const errorEl = form.querySelector('#album-form-error');
  if (errorEl) {
    const msg = e instanceof ApiError ? e.message : 'An error occurred.';
    errorEl.textContent = msg;
  }
}

// ── Entry point ───────────────────────────────────────────────────────────────

init();
