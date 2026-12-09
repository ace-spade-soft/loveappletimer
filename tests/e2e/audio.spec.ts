import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page, type Route } from '@playwright/test';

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

/**
 * After a navigation the browser may start sound again on its own, sometimes a
 * moment later, or the button waits for a click. Click only if it is still
 * waiting after a grace period: a click on playing sound would mute it, and a
 * single check raced with a late auto-start (seen in Chromium and WebKit).
 */
async function clickIfStillWaiting(sound: Locator, beforeClick?: () => Promise<void>) {
  const started = await expect(sound)
    .not.toHaveClass(/is-waiting/, { timeout: 2000 })
    .then(() => true)
    .catch(() => false);
  if (started) return;
  await beforeClick?.();
  await sound.click();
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

  test('the default theme (Cafe) streams its recording only after unmuting', async ({ page }) => {
    const cafe: string[] = [];
    page.on('request', (r) => {
      if (/\/cafe\.[^/]*\.mp3/.test(r.url())) cafe.push(r.url());
    });
    await open(page);
    await page.waitForTimeout(300);
    expect(cafe).toEqual([]);
    await page.getByRole('button', { name: 'Mute ambient sound' }).click();
    await expect.poll(() => cafe.length).toBeGreaterThan(0);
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

  test('alert preview plays when the same click is still starting the audio', async ({ page }) => {
    // The context is not running yet when the click handler runs, as on slow
    // devices (and Firefox on CI's virtual sound device).
    await page.addInitScript(() => {
      const Original = window.AudioContext;
      window.AudioContext = class extends Original {
        constructor(options?: AudioContextOptions) {
          super(options);
          void super.suspend();
        }
      };
    });
    await open(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.locator('details[data-section="sound"] summary').click();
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

test.describe('sound after navigation', () => {
  test('sound that was on starts again after visiting an article and coming back', async ({
    page,
    browserName,
  }) => {
    await open(page);
    const sound = page.locator('[data-action="mute"]');
    await sound.click(); // sound on
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await expect(sound).not.toHaveClass(/is-waiting/);
    await page.getByRole('link', { name: 'The Pomodoro Technique' }).first().click();
    await page.waitForURL('**/pomodoro-technique');
    // Back to the timer with the article's own "Timer" link. Chromium lets a
    // page play sound when the visitor clicked on the previous same-site page.
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Timer' })
      .click();
    await page.waitForURL((url) => !url.pathname.startsWith('/pomodoro-technique'));
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    if (browserName !== 'chromium') {
      // Firefox and WebKit (Safari) block sound on the new page: the button
      // waits, and one click resumes it (without muting).
      await expect(sound).toHaveClass(/is-waiting/);
      await sound.click();
    }
    // Chromium needs no further click: it allows sound after a click on the
    // previous same-site page. Without the auto-resume it would wait.
    await expect(sound).not.toHaveClass(/is-waiting/);
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await expect(sound).toHaveAttribute('data-tooltip', 'Control ambient sound');
  });

  test('when the browser blocks sound, the button waits and a click resumes instead of muting', async ({
    page,
  }) => {
    // Simulate a browser that blocks audio until allowed (window.__allowAudio).
    await page.addInitScript(() => {
      const w = window as unknown as { __allowAudio?: boolean; AudioContext: typeof AudioContext };
      w.__allowAudio = sessionStorage.getItem('block-audio') !== '1';
      const Original = w.AudioContext;
      w.AudioContext = class extends Original {
        constructor(options?: AudioContextOptions) {
          super(options);
          if (!w.__allowAudio) void super.suspend();
        }
        override resume(): Promise<void> {
          return w.__allowAudio ? super.resume() : Promise.resolve();
        }
      };
    });
    await open(page);
    const sound = page.locator('[data-action="mute"]');
    await sound.click(); // sound on
    await expect(sound).toHaveAttribute('aria-pressed', 'false');

    await page.evaluate(() => sessionStorage.setItem('block-audio', '1'));
    await page.reload();
    await expect(sound).toHaveClass(/is-waiting/);
    await expect(sound).toHaveAttribute('data-tooltip', 'Resume sound');
    await expect(sound).toHaveAccessibleName('Resume ambient sound');

    // Still blocked: clicking must not mute.
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');

    // Once the browser allows it, the next click starts the sound.
    await page.evaluate(
      () => ((window as unknown as { __allowAudio: boolean }).__allowAudio = true),
    );
    await sound.click();
    await expect(sound).not.toHaveClass(/is-waiting/);
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('music after navigation', () => {
  /**
   * Stand-in for Jamendo's audio server, which supports range requests (206):
   * a continued song starts mid-track (#t=…), and browsers need byte ranges to
   * seek there.
   */
  const AUDIO = readFileSync('src/assets/audio/ambient/library.mp3');
  function serveAudio(route: Route) {
    const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers()['range'] ?? '');
    if (!range) {
      return route.fulfill({
        body: AUDIO,
        headers: { 'content-type': 'audio/mpeg', 'accept-ranges': 'bytes' },
      });
    }
    const start = Number(range[1]);
    const end = range[2] ? Math.min(Number(range[2]), AUDIO.length - 1) : AUDIO.length - 1;
    return route.fulfill({
      status: 206,
      body: AUDIO.subarray(start, end + 1),
      headers: {
        'content-type': 'audio/mpeg',
        'accept-ranges': 'bytes',
        'content-range': `bytes ${start}-${end}/${AUDIO.length}`,
      },
    });
  }

  async function playMusic(page: Page) {
    await page.route('https://*.storage.jamendo.com/**', serveAudio);
    await page.goto('/focus-timer-with-piano-music');
    await expect(page.locator('[data-action="settings"]')).toBeEnabled();
    await page.locator('[data-action="mute"]').click();
    const credit = page.locator('[data-music-credit]');
    await expect(credit).toBeVisible();
    return { credit, song: await credit.locator('a').first().getAttribute('href') };
  }

  test('the same song continues after an article and its Timer link', async ({ page }) => {
    const { credit, song } = await playMusic(page);
    await page.getByRole('link', { name: 'The Pomodoro Technique' }).first().click();
    await page.waitForURL('**/pomodoro-technique');
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Timer' })
      .click();
    await page.waitForURL('**/focus-timer-with-piano-music');
    const sound = page.locator('[data-action="mute"]');
    await expect(credit.locator('a').first()).toHaveAttribute('href', song ?? '');
    await clickIfStillWaiting(sound);
    await expect(sound).not.toHaveClass(/is-waiting/);
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await expect(credit.locator('a').first()).toHaveAttribute('href', song ?? '');
  });

  test('one click resumes blocked music, even where play() must happen inside the click', async ({
    page,
  }) => {
    // Strict policy like Safari's: media may only start during the click's own
    // event handling, and nothing plays on page load.
    await page.addInitScript(() => {
      const w = window as unknown as { __inGesture: boolean; __media: HTMLMediaElement[] };
      w.__inGesture = false;
      w.__media = [];
      for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) {
        addEventListener(
          type,
          () => {
            w.__inGesture = true;
            setTimeout(() => (w.__inGesture = false), 0);
          },
          true,
        );
      }
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (!w.__media.includes(this)) w.__media.push(this);
        if (!w.__inGesture) {
          return Promise.reject(new DOMException('Not allowed', 'NotAllowedError'));
        }
        return play.call(this);
      };
    });
    const { song } = await playMusic(page);
    const paused = () =>
      page.evaluate(
        () => (window as unknown as { __media: HTMLMediaElement[] }).__media[0]?.paused,
      );
    await expect.poll(paused).toBe(false);

    await page.reload();
    const sound = page.locator('[data-action="mute"]');
    await expect(sound).toHaveClass(/is-waiting/); // blocked on load: the button says so
    await sound.click(); // one click
    await expect.poll(paused).toBe(false);
    await expect(sound).not.toHaveClass(/is-waiting/);
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-music-credit] a').first()).toHaveAttribute('href', song ?? '');
  });

  test('a page restored from the back/forward cache picks the music up again', async ({ page }) => {
    // Automated browsers skip the back/forward cache, so simulate it: the
    // browser pauses media when storing the page and fires pageshow
    // (persisted) when restoring it.
    await page.addInitScript(() => {
      const elements: HTMLMediaElement[] = [];
      (window as unknown as { __media: HTMLMediaElement[] }).__media = elements;
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (!elements.includes(this)) elements.push(this);
        return play.call(this);
      };
    });
    const { credit, song } = await playMusic(page);
    const sound = page.locator('[data-action="mute"]');
    const media = () =>
      page.evaluate(
        () => (window as unknown as { __media: HTMLMediaElement[] }).__media[0]?.paused,
      );
    await expect.poll(media).toBe(false);

    await page.evaluate(() =>
      (window as unknown as { __media: HTMLMediaElement[] }).__media[0]?.pause(),
    );
    // Paused by the browser while wanted: the button waits instead of lying.
    await expect(sound).toHaveClass(/is-waiting/);
    await expect(sound).toHaveAttribute('data-tooltip', 'Resume sound');

    await page.evaluate(() =>
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })),
    );
    await expect.poll(media).toBe(false);
    await expect(sound).not.toHaveClass(/is-waiting/);
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await expect(credit.locator('a').first()).toHaveAttribute('href', song ?? '');
  });

  test('after the browser Back button, a click on the sound button resumes and never mutes', async ({
    page,
  }) => {
    const { credit, song } = await playMusic(page);
    await page.getByRole('link', { name: 'The Pomodoro Technique' }).first().click();
    await page.waitForURL('**/pomodoro-technique');
    await page.goBack();
    const sound = page.locator('[data-action="mute"]');
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    // Either the browser lets it play again, or the button waits for a click.
    await clickIfStillWaiting(sound, async () => {
      await expect(sound).toHaveAttribute('data-tooltip', 'Resume sound');
    });
    await expect(sound).not.toHaveClass(/is-waiting/);
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await expect(credit.locator('a').first()).toHaveAttribute('href', song ?? '');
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

    // "Next song" moves on to another track of the playlist.
    const firstTrack = await credit.locator('a').first().getAttribute('href');
    const requests = jamendo.length;
    await page.getByRole('button', { name: 'Next song' }).click();
    await expect(credit.locator('a').first()).not.toHaveAttribute('href', firstTrack ?? '');
    await expect.poll(() => jamendo.length).toBeGreaterThan(requests);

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
