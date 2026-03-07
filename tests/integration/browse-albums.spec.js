import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

async function deleteAll(request) {
  const albums = await (await request.get('/api/albums')).json();
  for (const a of albums) await request.delete(`/api/albums/${a.id}`);
}

test.describe('US1: Browse Albums by Date', () => {
  test.beforeEach(async ({ request }) => {
    await deleteAll(request);
  });

  test.afterEach(async ({ request }) => {
    await deleteAll(request);
  });

  test('shows empty state when no albums exist', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(/no albums yet/i)).toBeVisible();
  });

  test('groups albums under correct date headings in reverse-chronological order', async ({
    page,
    request,
  }) => {
    await request.post('/api/albums', { data: { name: 'January Album', date: '2025-01' } });
    await request.post('/api/albums', { data: { name: 'March Album', date: '2026-03' } });

    await page.goto('/');
    const headings = page.locator('.date-group-heading');
    await expect(headings.first()).toBeVisible();

    const texts = await headings.allTextContents();
    expect(texts.length).toBeGreaterThan(0);
    const sorted = [...texts].sort().reverse();
    expect(texts).toEqual(sorted);
  });

  test('album card shows name and thumbnail area', async ({ page, request }) => {
    await request.post('/api/albums', { data: { name: 'Cover Test', date: '2025-06' } });

    await page.goto('/');
    const card = page.locator('.album-card').first();
    await expect(card.locator('.album-name')).toBeVisible();
    // Albums without a cover show placeholder; either element is acceptable
    const coverArea = card.locator('.album-cover, .album-cover-placeholder');
    await expect(coverArea.first()).toBeVisible();
  });

  test('clicking an album card navigates to album view', async ({ page, request }) => {
    await request.post('/api/albums', { data: { name: 'Nav Test', date: '2025-06' } });

    await page.goto('/');
    const card = page.locator('.album-card').first();
    await card.click();
    await expect(page).toHaveURL(/album\.html/);
  });
});
