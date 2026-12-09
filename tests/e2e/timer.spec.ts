import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { CLOCK_FONTS } from '../../src/config/fonts.ts';

const MIN = 60_000;

async function open(page: Page, path = '/') {
  await page.clock.install({ time: new Date('2026-12-02T09:00:00Z') });
  await page.goto(path);
  await expect(page.locator('[data-action="settings"]')).toBeEnabled();
  // Stop natural time flow so assertions are deterministic on slower browsers.
  await page.clock.pauseAt(new Date('2026-12-02T09:01:00Z'));
}

const countdown = (page: Page) => page.locator('[data-countdown]');
const label = (page: Page) => page.locator('[data-session-label]');
const button = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Timer controls' }).getByRole('button', { name });

/** Swatch radios are visually hidden; users click their labels. */
const swatch = (page: Page, group: string, name: string) =>
  page
    .getByRole('group', { name: group })
    .locator('label', { has: page.getByRole('radio', { name, exact: true }) });

async function openSettings(page: Page) {
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('dialog', { name: 'Make it yours.' })).toBeVisible();
}

test.describe('timer', () => {
  test('first visit starts a standard Pomodoro in one click', async ({ page }) => {
    await open(page);
    await expect(countdown(page)).toHaveText('25:00');
    await expect(button(page, 'Start')).toBeEnabled();
    await expect(button(page, 'Pause')).toHaveCount(0);
    await expect(button(page, 'Reset')).toBeDisabled();

    // Start and Pause are one control that keeps its place and focus.
    const toggle = page.locator('[data-action="toggle"]');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAccessibleName('Pause');
    await expect(toggle).toBeFocused();
    await expect(button(page, 'Start')).toHaveCount(0);
    await expect(button(page, 'Reset')).toBeEnabled();
    await page.clock.runFor(61_000);
    await expect(countdown(page)).toHaveText('23:59');
    await expect(page).toHaveTitle(/^23:59 · Focus/);
  });

  test('four focus sessions lead to a long break', async ({ page }) => {
    await open(page);
    await button(page, 'Start').click();
    await page.clock.runFor(25 * MIN + 500);
    await expect(label(page)).toHaveText('Short Break');
    await expect(page.locator('[data-session-announcer]')).toHaveText('Short break started.');
    await page.clock.runFor((5 + 25 + 5 + 25 + 5 + 25) * MIN);
    await expect(label(page)).toHaveText('Long Break');
    await expect(countdown(page)).toHaveText('15:00');
  });

  test('pause freezes, resume continues, reset asks for confirmation', async ({ page }) => {
    await open(page);
    await button(page, 'Start').click();
    await page.clock.runFor(10 * MIN);
    await button(page, 'Pause').click();
    await expect(button(page, 'Start')).toBeEnabled();
    await expect(button(page, 'Pause')).toHaveCount(0);
    await page.clock.runFor(5 * MIN);
    await expect(countdown(page)).toHaveText('15:00');

    await button(page, 'Reset').click();
    const dialog = page.getByRole('dialog', { name: 'Reset the timer?' });
    await dialog.getByRole('button', { name: 'Keep going' }).click();
    await expect(countdown(page)).toHaveText('15:00');

    await button(page, 'Reset').click();
    await dialog.getByRole('button', { name: 'Reset' }).click();
    await expect(countdown(page)).toHaveText('25:00');
    await expect(button(page, 'Reset')).toBeDisabled();
  });

  test('skip ends the current session and starts the next', async ({ page }) => {
    await open(page);
    await expect(button(page, 'Skip to next session')).toBeDisabled();
    await button(page, 'Start').click();
    await page.clock.runFor(10 * MIN);
    await button(page, 'Pause').click();
    await button(page, 'Skip to next session').click();
    await expect(label(page)).toHaveText('Short Break');
    await expect(countdown(page)).toHaveText('05:00');
    await expect(button(page, 'Pause')).toBeEnabled();
    await expect(page.locator('[data-session-announcer]')).toHaveText('Short break started.');

    await button(page, 'Skip to next session').click();
    await expect(label(page)).toHaveText('Focus');
    await expect(page.locator('[data-session-announcer]')).toHaveText(
      'Focus session 2 of 4 started.',
    );
  });

  test('pills show progress through the cycle', async ({ page }) => {
    await open(page);
    const progress = page.locator('[data-cycle-progress]');
    const fills = () =>
      progress
        .locator('.cycle-pill')
        .evaluateAll((pills) =>
          pills.map((p) => (p as HTMLElement).style.getPropertyValue('--fill')),
        );
    await expect(progress).toHaveAttribute('aria-label', 'Focus, session 1 of 4');
    await expect(progress.locator('.cycle-pill')).toHaveCount(4);

    await button(page, 'Start').click();
    await page.clock.runFor(10 * MIN);
    expect(await fills()).toEqual(['40.00%', '0.00%', '0.00%', '0.00%']);

    await button(page, 'Skip to next session').click();
    await expect(progress).toHaveAttribute('aria-label', 'Short break, 1 of 4 focus sessions done');
    expect(await fills()).toEqual(['100.00%', '0.00%', '0.00%', '0.00%']);
  });

  test('pop-out window mirrors the timer and drives it', async ({ page, context }) => {
    await open(page);
    const supported = await page.evaluate(() => 'documentPictureInPicture' in window);
    test.skip(!supported, 'Document Picture-in-Picture is desktop Chromium and Firefox 151+ only');

    const popOut = page.getByRole('button', { name: 'Open pop-out timer' });
    await expect(popOut).toHaveAttribute('aria-pressed', 'false');
    const [pip] = await Promise.all([context.waitForEvent('page'), popOut.click()]);
    await expect(page.getByRole('button', { name: 'Close pop-out timer' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Label, pills, countdown, Start/Pause and Skip; no Reset or utilities.
    await expect(pip.locator('[data-session-label]')).toHaveText('Focus');
    await expect(pip.locator('.cycle-pill')).toHaveCount(4);
    await expect(pip.locator('[data-countdown]')).toHaveText('25:00');
    await expect(pip.getByRole('button')).toHaveCount(2);
    await expect(pip.locator('.bg-layer.is-active')).toHaveCount(1);

    // Styled and scaled to the window: no scrollbars at the requested size.
    await pip.setViewportSize({ width: 340, height: 220 });
    expect(
      await pip.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ]),
    ).toEqual([340, 220]);

    await pip.getByRole('button', { name: 'Start' }).click();
    await expect(button(page, 'Pause')).toBeEnabled();
    await page.clock.runFor(61_000);
    await expect(pip.locator('[data-countdown]')).toHaveText('23:59');
    await expect(countdown(page)).toHaveText('23:59');

    await pip.getByRole('button', { name: 'Skip to next session' }).click();
    await expect(label(page)).toHaveText('Short Break');
    await expect(pip.locator('[data-session-label]')).toHaveText('Short Break');

    // Theme changes in the tab follow into the window.
    await openSettings(page);
    await page
      .locator('label', { has: page.locator('input[name="theme"][value="plain"]') })
      .click();
    await expect(pip.locator('.pip-app')).toHaveAttribute('data-theme', 'plain');
    await expect(pip.locator('.bg-layer')).toHaveCount(0);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Close pop-out timer' }).click();
    await expect(popOut).toHaveAttribute('aria-pressed', 'false');
    await expect(countdown(page)).toHaveText('05:00');
  });

  test('icon controls have tooltips that follow their state', async ({ page }) => {
    await open(page);
    const tip = (selector: string) => page.locator(selector);
    await expect(tip('[data-action="toggle"]')).toHaveAttribute('data-tooltip', 'Start');
    await expect(tip('[data-action="skip"]')).toHaveAttribute(
      'data-tooltip',
      'Skip to next session',
    );
    await expect(tip('[data-action="reset"]')).toHaveAttribute('data-tooltip', 'Reset');
    await expect(tip('[data-action="settings"]')).toHaveAttribute('data-tooltip', 'Settings');
    await expect(tip('a.utility')).toHaveAttribute('data-tooltip', 'The Pomodoro Technique®');
    await expect(tip('[data-action="mute"]')).toHaveAttribute(
      'data-tooltip',
      'Unmute ambient sound',
    );

    await button(page, 'Start').click();
    await expect(tip('[data-action="toggle"]')).toHaveAttribute('data-tooltip', 'Pause');
    await page.getByRole('button', { name: 'Mute ambient sound' }).click();
    await expect(tip('[data-action="mute"]')).toHaveAttribute(
      'data-tooltip',
      'Control ambient sound',
    );

    // Shown on keyboard focus, at full strength even on a disabled-looking control.
    await page.locator('[data-action="toggle"]').focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect
      .poll(() =>
        page
          .locator('[data-action="toggle"]')
          .evaluate((el) => getComputedStyle(el, '::after').opacity),
      )
      .toBe('1');
  });

  test('restores and reconciles after reload without resetting', async ({ page }) => {
    await open(page);
    await button(page, 'Start').click();
    await page.clock.runFor(5 * MIN);
    await page.reload();
    await expect(button(page, 'Pause')).toBeEnabled();
    await expect(countdown(page)).toHaveText('20:00');
  });

  test('keeps working when storage is unavailable', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('blocked', 'SecurityError');
        },
      });
    });
    await open(page);
    await button(page, 'Start').click();
    await page.clock.runFor(2_000);
    await expect(countdown(page)).toHaveText('24:58');
  });

  test('volume slider: revealed by keyboard focus, adjusting unmutes and is saved', async ({
    page,
  }) => {
    await open(page);
    const mute = page.getByRole('button', { name: 'Mute ambient sound' });
    const slider = page.getByRole('slider', { name: 'Ambient volume' });
    await expect(slider).toBeHidden();
    await mute.focus();
    await expect(slider).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(slider).toBeFocused();
    await slider.fill('30');
    await expect(mute).toHaveAttribute('aria-pressed', 'false');
    await expect(slider).toHaveAttribute('aria-valuetext', '30%');
    await page.reload();
    await expect(page.locator('[data-volume-slider]')).toHaveValue('30');
    // After a reload the sound button may be waiting ("Resume ambient sound").
    await expect(page.locator('[data-action="mute"]')).toHaveAttribute('aria-pressed', 'false');
  });

  test('volume 0 means muted; unmuting restores the previous level', async ({ page }) => {
    await open(page);
    const mute = page.getByRole('button', { name: 'Mute ambient sound' });
    const slider = page.locator('[data-volume-slider]');
    await mute.focus();
    await slider.fill('40');
    await expect(mute).toHaveAttribute('aria-pressed', 'false');
    await slider.fill('0');
    await expect(mute).toHaveAttribute('aria-pressed', 'true');
    await expect(slider).toHaveAttribute('aria-valuetext', 'Muted');
    await mute.click();
    await expect(mute).toHaveAttribute('aria-pressed', 'false');
    await expect(slider).toHaveValue('40');
    // Muting with the button shows the slider at 0.
    await mute.click();
    await expect(slider).toHaveValue('0');
  });

  test('after a mouse adjustment the slider hides again', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Phones have no hover; the slider is revealed by a tap');
    await open(page);
    await page.getByRole('button', { name: 'Mute ambient sound' }).hover();
    const slider = page.locator('[data-volume-slider]');
    await expect(slider).toBeVisible();
    const box = (await slider.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2, { steps: 4 });
    await page.mouse.up();
    await page.mouse.move(100, 100); // pointer leaves; the slider keeps focus
    await expect(slider).toBeFocused();
    await expect(slider).toBeVisible(); // still within the reveal window
    await page.clock.runFor(4_500);
    await expect(slider).toBeHidden();
  });

  test('volume popover passes axe when shown', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Mute ambient sound' }).focus();
    await page.clock.resume(); // axe schedules its own timers
    const results = await new AxeBuilder({ page })
      .include('[data-volume-control]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  });

  test('mute toggle is global and pressed by default', async ({ page }) => {
    await open(page);
    const mute = page.getByRole('button', { name: 'Mute ambient sound' });
    await expect(mute).toHaveAttribute('aria-pressed', 'true');
    await mute.click();
    await expect(mute).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    // After a reload the sound button may be waiting ("Resume ambient sound").
    await expect(page.locator('[data-action="mute"]')).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('clock fonts', () => {
  test('every clock font has fixed-width digits, so the countdown never jitters', async ({
    page,
  }) => {
    await page.goto('/');
    const results = await page.evaluate(
      async (fonts) => {
        return Promise.all(
          fonts.map(async ({ family, weight }) => {
            await document.fonts.load(`${weight} 100px "${family}"`);
            const widths = [...'0123456789'].map((digit) => {
              const span = document.createElement('span');
              span.style.cssText = `position:absolute;font:${weight} 100px "${family}";font-variant-numeric:tabular-nums`;
              span.textContent = digit;
              document.body.append(span);
              const width = Math.round(span.getBoundingClientRect().width * 10) / 10;
              span.remove();
              return width;
            });
            return { family, distinctWidths: new Set(widths).size };
          }),
        );
      },
      CLOCK_FONTS.map(({ family, weight }) => ({ family, weight })),
    );
    for (const result of results)
      expect(result, result.family).toEqual({ family: result.family, distinctWidths: 1 });
  });
});

test.describe('settings and themes', () => {
  test('opens to theme cards, closes with Escape and restores focus', async ({ page }) => {
    await open(page);
    await openSettings(page);
    await expect(page.locator('input[name="theme"]')).toHaveCount(12);
    await expect(page.locator('input[name="theme"][value="cafe"]')).toBeChecked();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Make it yours.' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused();
  });

  test('passes axe with the drawer open', async ({ page }) => {
    await open(page);
    await openSettings(page);
    await page.locator('details[data-section="appearance"] summary').click();
    await page.clock.resume(); // axe schedules its own timers
    const results = await new AxeBuilder({ page })
      .include('[data-settings]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  });

  test('switching themes preserves an active countdown; later sessions use new timing', async ({
    page,
  }) => {
    await open(page);
    await button(page, 'Start').click();
    await page.clock.runFor(MIN);
    await openSettings(page);
    await page.locator('[data-theme-card="office"]').click();
    await expect(page.locator('[data-timer-app]')).toHaveAttribute('data-theme', 'office');
    await page.keyboard.press('Escape');
    await expect(countdown(page)).toHaveText('24:00');
    await page.clock.runFor(24 * MIN + 500);
    await expect(label(page)).toHaveText('Short Break');
    await expect(countdown(page)).toHaveText('10:00');
  });

  test('selecting a theme moves to its page in place when the page exists', async ({ page }) => {
    await open(page);
    const routes = JSON.parse(
      (await page.locator('[data-timer-app]').getAttribute('data-theme-routes')) ?? '{}',
    ) as Record<string, string>;
    await openSettings(page);
    await page.locator('[data-theme-card="rain"]').click();
    if (!routes['rain']) {
      // Theme pages unpublished in this build: the URL stays put.
      await page.waitForTimeout(300);
      expect(new URL(page.url()).pathname).toBe('/');
      return;
    }
    await page.waitForURL(`**${routes['rain']}`);
    await expect(page.locator('#page-heading')).toHaveText('Focus Timer with Rain Sounds');
    await expect(page.getByRole('dialog', { name: 'Make it yours.' })).toBeVisible();
    // Love Apple has its own page too; only "/" itself stays its front door.
    await page.locator('[data-theme-card="love-apple"]').click();
    await page.waitForURL('**/focus-timer-with-kitchen-sounds');
    await expect(page.locator('#page-heading')).toHaveText('Focus Timer with Kitchen Sounds');
  });

  test('choosing the default theme (Cafe) on the homepage stays on the homepage', async ({
    page,
  }) => {
    await open(page);
    await openSettings(page);
    await page.locator('[data-theme-card="cafe"]').click();
    await page.waitForTimeout(300);
    expect(new URL(page.url()).pathname).toBe('/');
    await expect(page.locator('#page-heading')).toHaveText('Free Online Focus Timer');
  });

  test('Love Apple is a regular theme now: choosing it opens its Kitchen page', async ({
    page,
  }) => {
    await open(page);
    await openSettings(page);
    await page.locator('[data-theme-card="love-apple"]').click();
    await page.waitForURL('**/focus-timer-with-kitchen-sounds');
    await expect(page.locator('#page-heading')).toHaveText('Focus Timer with Kitchen Sounds');
  });

  test('Back and Forward return to the previous theme and page', async ({ page }) => {
    await open(page);
    await button(page, 'Start').click();
    await openSettings(page);
    await page.locator('[data-theme-card="rain"]').click();
    await page.waitForURL('**/focus-timer-with-rain-sounds');
    await page.locator('[data-theme-card="office"]').click();
    await page.waitForURL('**/deep-work-timer');
    await page.keyboard.press('Escape');

    await page.goBack();
    await expect(page).toHaveURL(/\/focus-timer-with-rain-sounds$/);
    await expect(page.locator('[data-timer-app]')).toHaveAttribute('data-theme', 'rain');
    await expect(page.locator('#page-heading')).toHaveText('Focus Timer with Rain Sounds');

    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('[data-timer-app]')).toHaveAttribute('data-theme', 'cafe');
    await expect(page.locator('#page-heading')).toHaveText('Free Online Focus Timer');

    await page.goForward();
    await expect(page.locator('[data-timer-app]')).toHaveAttribute('data-theme', 'rain');
    // The countdown kept running throughout (no reload, no reset).
    await expect(button(page, 'Pause')).toBeEnabled();
  });

  test('the homepage opens the saved theme on its own page', async ({ page }) => {
    await open(page);
    await openSettings(page);
    await page.locator('[data-theme-card="office"]').click();
    await page.waitForURL('**/deep-work-timer');
    await page.goto('/'); // a later visit to the main page
    await page.waitForURL('**/deep-work-timer');
    await expect(page.locator('[data-timer-app]')).toHaveAttribute('data-theme', 'office');
    await expect(page.locator('#page-heading')).toHaveText('Deep Work Timer');
    await expect(page).toHaveTitle(/Deep Work Timer/);
  });

  test('the default theme and first visits stay on the homepage', async ({ page }) => {
    await open(page);
    await page.waitForTimeout(500);
    expect(new URL(page.url()).pathname).toBe('/');
    await expect(page.locator('#page-heading')).toHaveText('Free Online Focus Timer');
  });

  test('Explore links switch theme and page in place, without a reload', async ({ page }) => {
    await open(page);
    await button(page, 'Start').click();
    await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
    await page.getByRole('link', { name: 'Rain', exact: true }).click();
    await page.waitForURL('**/focus-timer-with-rain-sounds');
    await expect(page.locator('[data-timer-app]')).toHaveAttribute('data-theme', 'rain');
    await page.getByRole('link', { name: 'Office', exact: true }).click();
    await page.waitForURL('**/deep-work-timer');
    await expect(page.locator('[data-timer-app]')).toHaveAttribute('data-theme', 'office');
    await expect(page.locator('#page-heading')).toHaveText('Deep Work Timer');
    expect(
      await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload),
    ).toBe(true);
    await expect(button(page, 'Pause')).toBeEnabled(); // timer kept running
    await page.goBack();
    await expect(page.locator('[data-timer-app]')).toHaveAttribute('data-theme', 'rain');
  });

  test('idle theme switch applies timing immediately', async ({ page }) => {
    await open(page);
    await openSettings(page);
    await page.locator('[data-theme-card="office"]').click();
    await page.keyboard.press('Escape');
    await expect(countdown(page)).toHaveText('50:00');
  });

  test('customization renames the theme, survives reload and restores per theme', async ({
    page,
  }) => {
    await open(page);
    await openSettings(page);
    await page.locator('[data-theme-card="rain"]').click();
    await page.locator('details[data-section="timing"] summary').click();
    await page.getByRole('button', { name: 'Increase focus', exact: true }).click();
    const rainName = page.locator('[data-theme-card="rain"] [data-card-name]');
    await expect(rainName).toHaveText('Custom Rain');

    // Customize a second theme, then come back.
    await page.locator('[data-theme-card="cafe"]').click();
    await page.getByRole('button', { name: 'Increase focus', exact: true }).click();
    await expect(page.locator('[data-theme-card="cafe"] [data-card-name]')).toHaveText(
      'Custom Cafe',
    );

    await page.reload();
    await openSettings(page);
    await expect(rainName).toHaveText('Custom Rain');
    await page.locator('[data-theme-card="rain"]').click();
    await page.getByRole('button', { name: 'Restore Rain defaults' }).click();
    await expect(rainName).toHaveText('Rain');
    await expect(page.locator('[data-theme-card="cafe"] [data-card-name]')).toHaveText(
      'Custom Cafe',
    );
  });

  test('returning a field to its default removes the Custom prefix', async ({ page }) => {
    await open(page);
    await openSettings(page);
    await page.locator('details[data-section="timing"] summary').click();
    await page.getByRole('button', { name: 'Increase short break' }).click();
    const name = page.locator('[data-theme-card="cafe"] [data-card-name]');
    await expect(name).toHaveText('Custom Cafe');
    await page.getByRole('button', { name: 'Decrease short break' }).click();
    await expect(name).toHaveText('Cafe');
  });

  test('global preferences do not rename themes; slogans can be hidden', async ({ page }) => {
    await open(page);
    await openSettings(page);
    await page.locator('details[data-section="slogans"] summary').click();
    await page.getByLabel('Show slogans').uncheck();
    await expect(page.locator('[data-slogan]')).toBeHidden();
    await page.locator('details[data-section="sound"] summary').click();
    await page.getByLabel('Play session alerts').uncheck();
    await expect(page.locator('[data-theme-card="love-apple"] [data-card-name]')).toHaveText(
      'Love Apple',
    );
  });

  test('closes on a backdrop click but not when a drag ends outside the panel', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'The drawer is full width on phones: no backdrop to click');
    await open(page);
    await openSettings(page);
    const dialog = page.getByRole('dialog', { name: 'Make it yours.' });
    // Press inside the panel (e.g. selecting text), release over the backdrop.
    const box = (await page.locator('.settings-subtitle').boundingBox())!;
    await page.mouse.move(box.x + 10, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(100, 300, { steps: 5 });
    await page.mouse.up();
    await expect(dialog).toBeVisible();

    await page.mouse.click(100, 100); // genuine backdrop click
    await expect(dialog).toBeHidden();
  });

  test('only one accordion section is open at a time', async ({ page }) => {
    await open(page);
    await openSettings(page);
    await page.locator('details[data-section="appearance"] summary').click();
    await page.locator('details[data-section="timing"] summary').click();
    await expect(page.locator('details[data-section="appearance"]')).not.toHaveAttribute('open');
    await expect(page.locator('details[data-section="timing"]')).toHaveAttribute('open');
  });

  test('Minimalist (plain) shows color controls instead of photo controls', async ({ page }) => {
    await open(page);
    await openSettings(page);
    await page.locator('[data-theme-card="plain"]').click();
    await page.locator('details[data-section="appearance"] summary').click();
    await expect(page.getByRole('group', { name: 'Background color' })).toBeVisible();
    await expect(page.getByLabel('Dimming')).toBeHidden();
    await swatch(page, 'Background color', 'Cream').click();
    await expect(page.locator('[data-theme-card="plain"] [data-card-name]')).toHaveText(
      'Custom Minimalist',
    );
    // Automatic foreground flips to dark on a light background.
    await expect(page.locator('[data-timer-app]')).toHaveCSS('color', 'rgb(36, 36, 36)');
  });

  test('warns about low contrast without overwriting the choice', async ({ page }) => {
    await open(page);
    await openSettings(page);
    await page.locator('details[data-section="appearance"] summary').click();
    await swatch(page, 'Text color', 'Charcoal').click();
    await expect(page.locator('[data-contrast-warning]')).toBeVisible();
    await expect(page.locator('[data-timer-app]')).toHaveClass(/is-low-contrast/);
    await expect(page.getByRole('radio', { name: 'Charcoal' })).toBeChecked();
  });
});

test.describe('reload without theme flash', () => {
  async function chooseRain(page: Page) {
    await open(page);
    await openSettings(page);
    await page.locator('[data-theme-card="rain"]').click();
    await page.keyboard.press('Escape');
  }

  test('before the timer script runs, the default photo and countdown stay hidden', async ({
    page,
  }) => {
    await chooseRain(page);
    // Block the timer script to observe what the boot step alone renders.
    await page.route('**/_astro/*.js', (route) => route.abort());
    await page.reload();
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-boot-theme', 'rain');
    await expect(html).toHaveAttribute('data-boot-background', 'rain-window');
    await expect(
      page.locator('.bg-layer.is-ssr[data-background-id="love-apple-kitchen"]'),
    ).toBeHidden();
    await expect(page.locator('.timer-core')).toHaveCSS('visibility', 'hidden');
    // Backdrop color already matches the restored theme.
    await expect(page.locator('[data-timer-app]')).toHaveCSS('--timer-bg', '#182521');
  });

  test('after hydration the saved photo is shown and the default layer is gone', async ({
    page,
  }) => {
    await chooseRain(page);
    await page.reload();
    await page.clock.resume(); // let decode + crossfade frames run in real time
    await expect(page.locator('.bg-layer.is-active')).toHaveAttribute(
      'data-background-id',
      'rain-window',
    );
    await expect(page.locator('.bg-layer[data-background-id="love-apple-kitchen"]')).toHaveCount(0);
    await expect(page.locator('.timer-core')).toHaveCSS('visibility', 'visible');
    await expect(page.locator('html')).not.toHaveAttribute('data-boot-theme');
  });

  test('first visit renders the default photo with no boot markers', async ({ page }) => {
    await open(page);
    await expect(page.locator('html')).not.toHaveAttribute('data-restoring');
    await expect(page.locator('.bg-layer.is-active')).toHaveAttribute(
      'data-background-id',
      'cafe-piazza',
    );
  });
});

test.describe('slow photo loading', () => {
  test('never shows the previous theme photo under a new theme', async ({ page }) => {
    await open(page);
    await page.clock.resume();
    await openSettings(page);
    await page.locator('[data-theme-card="forest"]').click();
    await expect(page.locator('.bg-layer.is-active')).toHaveAttribute(
      'data-background-id',
      'forest-stream',
    );
    // Office photos arrive slowly.
    await page.route('**/*office-landscape*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 3_000));
      await route.continue();
    });
    await page.locator('[data-theme-card="office"]').click();
    await page.waitForTimeout(1_200);
    // Immediate (non-retrying) check, before the slow photo arrives.
    const staleLayers = page.locator('.bg-layer.is-active[data-background-id="forest-stream"]');
    expect(await staleLayers.count()).toBe(0);
    await expect(page.locator('[data-timer-app]')).toHaveAttribute('data-theme', 'office');
    await expect(page.locator('.bg-layer.is-active')).toHaveAttribute(
      'data-background-id',
      'office-city',
      { timeout: 10_000 },
    );
  });
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('settings drawer is full width', async ({ page }) => {
    await open(page);
    await openSettings(page);
    const box = await page.locator('[data-settings]').boundingBox();
    expect(box?.width).toBeCloseTo(390, 0);
  });

  test('180:00 fits a 320px screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page);
    await openSettings(page);
    await page.locator('details[data-section="timing"] summary').click();
    const focus = page.getByLabel('Focus', { exact: true });
    await focus.fill('180');
    await focus.press('Enter');
    await page.keyboard.press('Escape');
    await expect(countdown(page)).toHaveText('180:00');
    const box = await countdown(page).boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= 320).toBe(true);
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(320);
  });
});
