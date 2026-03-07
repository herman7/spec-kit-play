/**
 * Empty state component.
 * Usage: renderEmptyState(container, { message, actionLabel, onAction })
 */

export function renderEmptyState(container, { message, actionLabel = null, onAction = null }) {
  container.innerHTML = '';

  const wrapper = document.createElement('div');
  wrapper.className = 'empty-state';

  const msg = document.createElement('p');
  msg.className = 'empty-state-message';
  msg.textContent = message;
  wrapper.appendChild(msg);

  if (actionLabel && onAction) {
    const btn = document.createElement('button');
    btn.className = 'btn btn-primary';
    btn.textContent = actionLabel;
    btn.addEventListener('click', onAction);
    wrapper.appendChild(btn);
  }

  container.appendChild(wrapper);
}
