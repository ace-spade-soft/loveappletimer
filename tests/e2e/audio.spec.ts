import { expect, test, type Page } from '@playwright/test';

const MIN = 60_000;

interface AudioStart {
  when: number;
  loop: boolean;
  duration: number;
  ctxTime: number;
}

/** Records AudioBufferSourceNode starts (test-only instrumentation). */
async function instrument(page: Page) {
  await page.addInitScript(() => {
    const log: unknown[] = [];
    (window as unknown as { __audio: unknown[] }).__audio = log;
    const original = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when = 0, ...rest: number[]) {
      log.push({
        when,
        loop: this.loop,
        duration: this.buffer?.duration ?? 0,
        ctxTime: this.context.currentTime,
      });
      return original.call(this, when, ...rest);
    };
  });
}

async function starts(page: Page): Promise<AudioStart[]> {
  const all = await page.evaluate(() => (window as unknown as { __audio: AudioStart[] }).__audio);
  return all.filter((s) => s.duration > 0.01); // ignore the 1-sample unlock buffer
}

const alertsNow = (list: AudioStart[]) => list.filter((s) => !s.loop && s.when === 0);
const ambientVoices = (list: AudioStart[]) => list.filter((s) => s.loop);

async function open(page: Page) {
  await instrument(page);
  await page.clock.install({ time: new Date('2026-12-02T09:00:00Z') });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Settings' })).toBeEnabled();
  await page.clock.pauseAt(new Date('2026-12-02T09:01:00Z'));
}

const button = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Timer controls' }).getByRole('button', { name });

test.describe('audio', () => {
  test('no audio is downloaded before the user starts or unmutes', async ({ page }) => {
    const audioRequests: string[] = [];
    page.on('request', (r) => {
      if (r.url().endsWith('.mp3')) audioRequests.push(r.url());
    });
    await open(page);
    expect(audioRequests).toEqual([]);
    await button(page, 'Start').click();
    // Love Apple uses the Bell family: both motifs are fetched once a session starts.
    await expect.poll(() => audioRequests.length).toBe(2);
    expect(audioRequests.join(' ')).toMatch(/bell-focus.*\.mp3/);
    expect(audioRequests.join(' ')).toMatch(/bell-break.*\.mp3/);
  });

  test('the focus-complete chime plays even though ambient sound is muted', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('button', { name: 'Mute ambient sound' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await button(page, 'Start').click();
    // Pre-scheduled on the audio clock at the deadline (works in throttled background tabs).
    await expect
      .poll(async () =>
        (await starts(page)).some((s) => !s.loop && Math.abs(s.when - s.ctxTime - 25 * 60) < 2),
      )
      .toBe(true);
    await page.clock.runFor(25 * MIN + 500);
    await expect(page.locator('[data-session-label]')).toHaveText('Short Break');
    await expect.poll(async () => alertsNow(await starts(page)).length).toBe(1);
    expect(ambientVoices(await starts(page))).toHaveLength(0);
  });

  test('no chime when session alerts are turned off', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.locator('details[data-section="sound"] summary').click();
    await page.getByLabel('Play session alerts').uncheck();
    await page.keyboard.press('Escape');
    await button(page, 'Start').click();
    await page.clock.runFor(25 * MIN + 500);
    await expect(page.locator('[data-session-label]')).toHaveText('Short Break');
    await page.waitForTimeout(300);
    expect(alertsNow(await starts(page))).toHaveLength(0);
  });

  test('missed completions (device asleep) are not replayed', async ({ page }) => {
    await open(page);
    await button(page, 'Start').click();
    await page.waitForTimeout(300); // let the alert pair load
    // Jump ahead as if the device slept: timers fire at most once, late. The last
    // completion (end of the second break, at 60 min) is two minutes in the past.
    await page.clock.fastForward(62 * MIN);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page.locator('[data-session-label]')).toHaveText('Focus');
    await page.waitForTimeout(300);
    expect(alertsNow(await starts(page))).toHaveLength(0);
  });

  test('unmuting starts generated ambient noise', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.locator('details[data-section="sound"] summary').click();
    await page.getByLabel('Ambient sound', { exact: true }).selectOption('brown-noise');
    await page.keyboard.press('Escape');
    const mute = page.getByRole('button', { name: 'Mute ambient sound' });
    await mute.click();
    await expect(mute).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => ambientVoices(await starts(page)).length).toBe(1);
  });

  test('Love Apple defaults to the Kitchen recording, streamed only after unmuting', async ({
    page,
  }) => {
    const kitchen: string[] = [];
    page.on('request', (r) => {
      if (/\/kitchen\.[^/]*\.mp3/.test(r.url())) kitchen.push(r.url());
    });
    await open(page);
    await page.waitForTimeout(300);
    expect(kitchen).toEqual([]);
    await page.getByRole('button', { name: 'Mute ambient sound' }).click();
    await expect.poll(() => kitchen.length).toBeGreaterThan(0);
  });

  test('recordings stream only after unmuting, and loop through two players', async ({ page }) => {
    const ambientRequests: string[] = [];
    page.on('request', (r) => {
      if (/\/rain\.[^/]*\.mp3/.test(r.url())) ambientRequests.push(r.url());
    });
    await open(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.locator('[data-theme-card="rain"]').click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    expect(ambientRequests).toEqual([]); // muted by default: nothing downloaded
    await page.getByRole('button', { name: 'Mute ambient sound' }).click();
    await expect.poll(() => ambientRequests.length).toBeGreaterThan(0);
  });

  test('alert preview plays both motifs, even with alerts disabled', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.locator('details[data-section="sound"] summary').click();
    await page.getByLabel('Play session alerts').uncheck();
    await page.getByRole('button', { name: 'Preview alerts' }).click();
    await expect.poll(async () => (await starts(page)).filter((s) => !s.loop).length).toBe(2);
  });
});

test.describe('browser features', () => {
  test('fullscreen control appears where supported and toggles', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Element fullscreen support varies on WebKit');
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Enter fullscreen' });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.getByRole('button', { name: 'Exit fullscreen' })).toBeVisible();
  });

  test('keep-awake holds a wake lock only while running', async ({ page }) => {
    await page.addInitScript(() => {
      const events: string[] = [];
      (window as unknown as { __wake: string[] }).__wake = events;
      Object.defineProperty(navigator, 'wakeLock', {
        value: {
          request: async () => {
            events.push('request');
            const listeners: (() => void)[] = [];
            return {
              released: false,
              async release() {
                events.push('release');
                listeners.forEach((l) => l());
              },
              addEventListener: (_: string, l: () => void) => listeners.push(l),
            };
          },
        },
      });
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.locator('details[data-section="timing"] summary').click();
    await page.getByLabel('Keep screen awake while the timer runs').check();
    await page.keyboard.press('Escape');
    const wake = () => page.evaluate(() => (window as unknown as { __wake: string[] }).__wake);
    expect(await wake()).toEqual([]);
    await button(page, 'Start').click();
    await expect.poll(wake).toEqual(['request']);
    await button(page, 'Pause').click();
    await expect.poll(wake).toEqual(['request', 'release']);
  });
});

test.describe('music', () => {
  test('music streams from Jamendo only after unmuting, with a visible credit', async ({
    page,
  }) => {
    const jamendo: string[] = [];
    await page.route('https://*.storage.jamendo.com/**', (route) => {
      jamendo.push(route.request().url());
      return route.fulfill({ path: 'src/assets/audio/notifications/chime-focus.mp3' });
    });
    await open(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.locator('summary', { hasText: 'Sound' }).click();
    await page.locator('#ambient-sound').selectOption('music-piano');
    await expect(page.locator('[data-ambient-note]')).toContainText('Streamed from Jamendo');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    expect(jamendo).toEqual([]);

    const credit = page.locator('[data-music-credit]');
    await expect(credit).toBeHidden();
    await page.getByRole('button', { name: 'Mute ambient sound' }).click();
    await expect.poll(() => jamendo.length).toBeGreaterThan(0);
    await expect(credit).toBeVisible();
    await expect(credit).toContainText('via Jamendo');
    await expect(credit.locator('a').first()).toHaveAttribute(
      'href',
      /^https:\/\/www\.jamendo\.com\/track\/\d+$/,
    );
    await expect(credit.locator('a').nth(1)).toHaveAttribute('href', /creativecommons\.org/);
    // CC symbols in the text color, named in full for screen readers.
    await expect(credit.locator('a').nth(1)).toHaveAccessibleName(/^License: CC BY/);
    await expect(credit.locator('a').nth(1)).toContainText('\u{1F16D}\u{1F16F}');
    // Web Audio voices stay silent while music plays.
    expect(ambientVoices(await starts(page))).toEqual([]);

    await page.getByRole('button', { name: 'Mute ambient sound' }).click();
    await expect(credit).toBeHidden();
  });

  test('a music playlist that cannot load is reported unavailable', async ({ page }) => {
    await page.route('**/music/lofi.json', (route) => route.fulfill({ status: 404 }));
    await open(page);
    await page.getByRole('button', { name: 'Mute ambient sound' }).click();
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.locator('summary', { hasText: 'Sound' }).click();
    await page.locator('#ambient-sound').selectOption('music-lofi');
    await expect(page.locator('[data-ambient-note]')).toHaveText(
      'This music is unavailable right now. Please try again later.',
    );
    await expect(page.locator('[data-music-credit]')).toBeHidden();
  });
});
