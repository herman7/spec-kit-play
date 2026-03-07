/**
 * Reusable modal component.
 *
 * Usage:
 *   openModal({ title, body, actions: [{ label, className, onClick }] })
 *   openConfirm({ title, message, onConfirm })
 *   closeModal()
 */

let dialog = null;

function getDialog() {
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.className = 'modal';
    dialog.innerHTML = `
      <div class="modal-inner">
        <div class="modal-header">
          <h2 class="modal-title"></h2>
          <button class="btn btn-ghost modal-close" aria-label="Close">✕</button>
        </div>
        <div class="modal-body"></div>
        <div class="modal-footer"></div>
      </div>
    `;
    dialog.querySelector('.modal-close').addEventListener('click', closeModal);
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) closeModal();
    });
    dialog.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });
    document.body.appendChild(dialog);
  }
  return dialog;
}

export function openModal({ title, body, actions = [] }) {
  const dlg = getDialog();
  dlg.querySelector('.modal-title').textContent = title;

  const bodyEl = dlg.querySelector('.modal-body');
  bodyEl.innerHTML = '';
  if (typeof body === 'string') {
    bodyEl.innerHTML = body;
  } else {
    bodyEl.appendChild(body);
  }

  const footer = dlg.querySelector('.modal-footer');
  footer.innerHTML = '';
  for (const action of actions) {
    const btn = document.createElement('button');
    btn.className = `btn ${action.className ?? 'btn-secondary'}`;
    btn.textContent = action.label;
    btn.addEventListener('click', action.onClick);
    footer.appendChild(btn);
  }

  dlg.showModal();

  // Focus first interactive element
  const first = dlg.querySelector('input, select, textarea, button:not(.modal-close)');
  if (first) first.focus();
}

export function openConfirm({ title, message, onConfirm }) {
  const p = document.createElement('p');
  p.textContent = message;

  openModal({
    title,
    body: p,
    actions: [
      { label: 'Cancel', className: 'btn-secondary', onClick: closeModal },
      {
        label: 'Confirm',
        className: 'btn-danger',
        onClick: () => {
          closeModal();
          onConfirm();
        },
      },
    ],
  });
}

export function closeModal() {
  if (dialog && dialog.open) dialog.close();
}
