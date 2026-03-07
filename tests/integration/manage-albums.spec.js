import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

async function deleteAll(request) {
  const albums = await (await request.get('/api/albums')).json();
  for (const a of albums) await request.delete(`/api/albums/${a.id}`);
}

test.describe('US4: Create and Manage Albums', () => {
  test.beforeEach(async ({ request }) => {
    await deleteAll(request);
  });

  test.afterEach(async ({ request }) => {
    await deleteAll(request);
  });

  test('creates a new album and it appears in the grid', async ({ page }) => {
    await page.goto('/');
    await page.locator('#btn-create-album').click();
    await page.locator('#album-name').fill('Integration Test Album');
    await page.locator('#album-date').fill('2026-03');
    await page.locator('.modal-footer .btn-primary').click();
    // Use scoped selector to avoid matching the success toast
    await expect(page.locator('.album-card .album-name', { hasText: 'Integration Test Album' })).toBeVisible();
  });

  test('renames an album and reflects the new name', async ({ page, request }) => {
    await request.post('/api/albums', { data: { name: 'Original Name', date: '2025-01' } });

    await page.goto('/');
    const card = page.locator('.album-card').first();
    await card.hover();
    await card.locator('.album-menu-btn').click();
    await card.locator('button', { hasText: 'Rename' }).click();
    await page.locator('#album-name').fill('Renamed Album');
    await page.locator('.modal-footer .btn-primary').click();
    await expect(page.locator('.album-card .album-name', { hasText: 'Renamed Album' })).toBeVisible();
  });

  test('delete confirmation removes the album', async ({ page, request }) => {
    await request.post('/api/albums', { data: { name: 'To Delete', date: '2025-01' } });

    await page.goto('/');
    const card = page.locator('.album-card').first();
    await card.hover();
    await card.locator('.album-menu-btn').click();
    await card.locator('button', { hasText: 'Delete' }).click();
    await page.locator('.modal-footer .btn-danger').click();
    await expect(page.locator('.album-card')).toHaveCount(0);
  });

  test('dismissing delete confirmation leaves album intact', async ({ page, request }) => {
    await request.post('/api/albums', { data: { name: 'Keep Me', date: '2025-01' } });

    await page.goto('/');
    const card = page.locator('.album-card').first();
    await card.hover();
    await card.locator('.album-menu-btn').click();
    await card.locator('button', { hasText: 'Delete' }).click();
    await page.locator('.modal-footer .btn-secondary').click();
    await expect(page.locator('.album-card .album-name', { hasText: 'Keep Me' })).toBeVisible();
  });
});
