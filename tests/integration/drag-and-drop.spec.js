import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

async function deleteAll(request) {
  const albums = await (await request.get('/api/albums')).json();
  for (const a of albums) await request.delete(`/api/albums/${a.id}`);
}

test.describe('US3: Reorder Albums via Drag and Drop', () => {
  test.beforeEach(async ({ request }) => {
    await deleteAll(request);
    await request.post('/api/albums', { data: { name: 'First Album', date: '2025-06' } });
    await request.post('/api/albums', { data: { name: 'Second Album', date: '2025-06' } });
  });

  test.afterEach(async ({ request }) => {
    await deleteAll(request);
  });

  test('drag-and-drop reorder persists after page refresh', async ({ page }) => {
    await page.goto('/');
    const cards = page.locator('.album-card');
    await expect(cards.first()).toBeVisible();

    const first = cards.nth(0);
    const second = cards.nth(1);
    const [firstName] = [await first.locator('.album-name').textContent()];

    await first.dragTo(second);
    // Wait for reorder API call to complete
    await page.waitForResponse((res) => res.url().includes('/api/albums/order'));

    await page.reload();
    await expect(page.locator('.album-card').first()).toBeVisible();
    // Verify the order changed
    const newFirst = await page.locator('.album-card').first().locator('.album-name').textContent();
    expect(newFirst).not.toBe(firstName);
  });

  test('keyboard Alt+ArrowDown moves album down', async ({ page }) => {
    await page.goto('/');
    const firstCard = page.locator('.album-card').first();
    await firstCard.focus();
    const firstName = await firstCard.locator('.album-name').textContent();

    await page.keyboard.press('Alt+ArrowDown');
    await page.waitForResponse((res) => res.url().includes('/api/albums/order'));

    await page.reload();
    const newFirst = await page.locator('.album-card').first().locator('.album-name').textContent();
    expect(newFirst).not.toBe(firstName);
  });
});
