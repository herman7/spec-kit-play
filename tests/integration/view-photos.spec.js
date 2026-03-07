import { test, expect } from '@playwright/test';
import sharp from 'sharp';

test.describe.configure({ mode: 'serial' });

async function deleteAll(request) {
  const albums = await (await request.get('/api/albums')).json();
  for (const a of albums) await request.delete(`/api/albums/${a.id}`);
}

async function createAlbum(request, name = 'Test Album') {
  return (await request.post('/api/albums', { data: { name, date: '2025-06' } })).json();
}

async function uploadPhoto(request, albumId) {
  const buf = await sharp({
    create: { width: 1, height: 1, channels: 3, background: { r: 200, g: 200, b: 200 } },
  })
    .jpeg()
    .toBuffer();

  return request.post(`/api/albums/${albumId}/photos`, {
    multipart: { file: { name: 'fixture.jpg', mimeType: 'image/jpeg', buffer: buf } },
  });
}

test.describe('US2: View Photos Within an Album', () => {
  test.beforeEach(async ({ request }) => {
    await deleteAll(request);
  });

  test.afterEach(async ({ request }) => {
    await deleteAll(request);
  });

  test('shows empty state when album has no photos', async ({ page, request }) => {
    const album = await createAlbum(request, 'Empty Album');
    await page.goto(`/album.html?id=${album.id}`);
    await expect(page.getByText(/no photos yet/i)).toBeVisible();
  });

  test('renders photo tile grid for a seeded album', async ({ page, request }) => {
    const album = await createAlbum(request, 'Photo Album');
    await uploadPhoto(request, album.id);

    await page.goto(`/album.html?id=${album.id}`);
    await expect(page.locator('.photo-tile').first()).toBeVisible();
  });

  test('back button returns to main page', async ({ page, request }) => {
    const album = await createAlbum(request);
    await page.goto(`/album.html?id=${album.id}`);
    await page.locator('#btn-back').click();
    await expect(page).toHaveURL('/');
  });

  test('clicking photo tile opens preview', async ({ page, request }) => {
    const album = await createAlbum(request, 'Preview Album');
    await uploadPhoto(request, album.id);

    await page.goto(`/album.html?id=${album.id}`);
    await page.locator('.photo-tile').first().click();
    await expect(page.locator('#preview-modal')).toBeVisible();
  });

  test('Escape closes the preview modal', async ({ page, request }) => {
    const album = await createAlbum(request, 'Escape Album');
    await uploadPhoto(request, album.id);

    await page.goto(`/album.html?id=${album.id}`);
    await page.locator('.photo-tile').first().click();
    await expect(page.locator('#preview-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#preview-modal')).not.toBeVisible();
  });
});
