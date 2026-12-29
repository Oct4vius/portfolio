import { expect, test } from '@playwright/test';

const locales = [
  { path: '/portfolio/', status: 'Paused' },
  { path: '/portfolio/es/', status: 'En pausa' },
];

for (const { path, status } of locales) {
  test.describe(path, () => {
    for (const [name, repo, points] of [
      ['Fleet Incident Triage Agent', 'https://github.com/Oct4vius/fleet-incident-agent', 4],
      ['Recibo', 'https://github.com/Oct4vius/Recibo', 5],
    ] as const) {
      test(`${name} shows its points and repo link`, async ({ page }) => {
        await page.goto(path);
        const card = page
          .locator('#projects article')
          .filter({ has: page.getByRole('heading', { name, exact: true }) });
        await expect(card.locator('.points li')).toHaveCount(points);
        const link = card.locator(`a[href="${repo}"]`);
        await expect(link).toHaveCount(1);
        await expect(link).toHaveAccessibleName(new RegExp(name));
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', /noopener/);
      });
    }

    test('project screenshots load and open full size', async ({ page, request }) => {
      await page.goto(path);
      const shots = page.locator('#projects a.shot');
      await expect(shots).toHaveCount(3);
      for (const shot of await shots.all()) {
        await shot.scrollIntoViewIfNeeded();
        await expect(shot.locator('.zoom')).toBeVisible();
        for (const img of await shot.locator('img').all()) {
          await expect(img).toHaveAttribute('alt', /.{30,}/);
          await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
        }
        const full = await request.get((await shot.getAttribute('href'))!);
        expect(full.headers()['content-type']).toBe('image/webp');
      }
    });

    test('Awards paused, no link', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('#projects')).toContainText(status);
      await expect(page.locator('a[href*="milky" i]')).toHaveCount(0);
      await expect(page.locator('#projects a.repo')).toHaveCount(2);
    });

    test('stack has no percentages', async ({ page }) => {
      await page.goto(path);
      const text = await page.locator('#stack').innerText();
      expect(text.length).toBeGreaterThan(20);
      expect(text).not.toMatch(/\d+\s?%/);
    });

    test('credentials', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('#credentials')).toContainText('Building Data Lakes on AWS');
      await expect(page.locator('#credentials')).toContainText('ITLA');
    });
  });
}

test('find-in-page reaches bullets of closed changelog entries', async ({ page }) => {
  const panel = page.locator('#changelog-panel-newfold');
  await page.goto('/portfolio/');
  await expect(panel).toHaveAttribute('hidden', 'until-found');
  const closed = await panel.boundingBox();
  expect(closed?.height ?? 0).toBe(0);

  // A text fragment runs the same reveal as Ctrl+F does on a match (fresh load, not a hash change).
  await page.goto('about:blank');
  await page.goto('/portfolio/#:~:text=Measured%20page%20load%20speed');
  await expect(panel).not.toHaveAttribute('hidden');
  await expect(panel).toBeVisible();
  await expect(page.getByRole('button', { name: /Newtech/ })).toHaveAttribute('aria-expanded', 'true');
});
