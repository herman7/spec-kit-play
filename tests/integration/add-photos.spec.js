import { test, expect } from '@playwright/test';
import sharp from 'sharp';

test.describe.configure({ mode: 'serial' });

async function deleteAll(request) {
  const albums = await (await request.get('/api/albums')).json();
  for (const a of albums) await request.delete(`/api/albums/${a.id}`);
}

test.describe('US5: Add and Move Photos', () => {
  let album;

  test.beforeEach(async ({ request }) => {
    await deleteAll(request);
    album = await (
      await request.post('/api/albums', { data: { name: 'Upload Test', date: '2025-06' } })
    ).json();
  });

  test.afterEach(async ({ request }) => {
    await deleteAll(request);
  });

  test('add photos button is visible on album view', async ({ page }) => {
    await page.goto(`/album.html?id=${album.id}`);
    await expect(page.locator('#btn-add-photos')).toBeVisible();
  });

  test('remove photo with confirmation removes tile', async ({ page, request }) => {
    // Seed a photo via API
    const buf = await sharp({
      create: { width: 1, height: 1, channels: 3, background: { r: 100, g: 150, b: 200 } },
    })
      .jpeg()
      .toBuffer();
    await request.post(`/api/albums/${album.id}/photos`, {
      multipart: { file: { name: 'remove-test.jpg', mimeType: 'image/jpeg', buffer: buf } },
    });

    await page.goto(`/album.html?id=${album.id}`);
    const tiles = page.locator('.photo-tile');
    await expect(tiles.first()).toBeVisible();

    await tiles.first().hover();
    await tiles.first().locator('.photo-tile-menu-btn').click();
    await tiles.first().locator('button', { hasText: 'Remove' }).click();
    await page.locator('.modal-footer .btn-danger').click();
    await expect(tiles).toHaveCount(0);
  });
});
