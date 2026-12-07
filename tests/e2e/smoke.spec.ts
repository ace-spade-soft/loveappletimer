import { SITE } from '../../src/config/site.ts';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const ROUTES = ['/', '/pomodoro-technique', '/love-apple', '/privacy', '/terms'];

test.describe('route skeleton', () => {
  for (const route of ROUTES) {
    test(`${route} renders a heading and passes axe`, async ({ page }) => {
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      await expect(page.locator('h1')).toBeVisible();
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(results.violations).toEqual([]);
    });
  }

  test('unknown routes return a real 404', async ({ page }) => {
    const response = await page.goto('/does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.locator('h1')).toHaveText(/404\s*Page not found/);
    await expect(page.getByText('Well, that’s one way to take a break.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to timer' })).toHaveAttribute('href', '/');
  });

  test('logo links to the love apple story and tomato to the guide', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.timer-brand a.logo')).toHaveAttribute('href', '/love-apple');
    await expect(
      page.getByRole('link', { name: 'The Pomodoro Technique' }).first(),
    ).toHaveAttribute('href', '/pomodoro-technique');
  });

  test('timer controls are separate and in fixed order', async ({ page }) => {
    await page.goto('/');
    const controls = page.getByRole('group', { name: 'Timer controls' }).getByRole('button');
    await expect(controls).toHaveCount(3);
    await expect(controls.nth(0)).toHaveAccessibleName('Start');
    await expect(controls.nth(1)).toHaveAccessibleName('Skip to next session');
    await expect(controls.nth(2)).toHaveAccessibleName('Reset');
  });

  test('fullscreen control stays hidden where fullscreen is unsupported', async ({ page }) => {
    await page.addInitScript(() => {
      // Disable both the standard and the WebKit-prefixed API.
      for (const name of ['fullscreenEnabled', 'webkitFullscreenEnabled']) {
        Object.defineProperty(Document.prototype, name, { get: () => false, configurable: true });
      }
    });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Settings' })).toBeEnabled();
    await expect(
      page.getByRole('button', { name: 'Enter fullscreen', includeHidden: true }),
    ).toBeHidden();
  });

  test('pop-out control stays hidden where Document Picture-in-Picture is unsupported', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      delete (window as { documentPictureInPicture?: unknown }).documentPictureInPicture;
    });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Settings' })).toBeEnabled();
    await expect(page.locator('[data-action="pip"]')).toBeHidden();
  });

  test('Explore links are grouped and leave out the current page', async ({ page }) => {
    await page.goto('/deep-work-timer');
    const explore = page.getByRole('navigation', { name: 'Explore more' });
    await expect(explore.getByRole('heading', { level: 3 })).toHaveText([
      'Focus environments',
      'Focus with music',
      'Learn & discover',
    ]);
    await expect(explore.getByRole('link', { name: 'Office', exact: true })).toHaveCount(0);
    await expect(explore.getByRole('link', { name: 'Piano', exact: true })).toHaveCount(1);
  });

  test('legal links open in the same tab', async ({ page }) => {
    await page.goto('/');
    for (const name of ['Privacy', 'Terms of Service']) {
      await expect(page.getByRole('link', { name })).not.toHaveAttribute('target', /.*/);
    }
    await expect(page.getByRole('link', { name: 'Contact' })).toHaveAttribute(
      'href',
      `mailto:${SITE.contactEmail}?subject=Love%20Apple%20contact`,
    );
  });
});
