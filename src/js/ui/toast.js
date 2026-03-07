/**
 * Toast notification component.
 * Usage: showToast('success' | 'error' | 'info', 'Message text')
 */

let container = null;

function getContainer() {
  if (!container) {
    container = document.createElement('div');
    container.setAttribute('role', 'status');
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'false');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  return container;
}

export function showToast(type, message) {
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.textContent = message;

  getContainer().appendChild(el);

  // Animate in
  requestAnimationFrame(() => el.classList.add('toast-visible'));

  // Auto-dismiss after 5 s
  setTimeout(() => {
    el.classList.remove('toast-visible');
    el.addEventListener('transitionend', () => el.remove(), { once: true });
  }, 5000);
}
