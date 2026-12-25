const { test, expect } = require('@playwright/test');

test('PC first launch blocks game shortcuts and remembers only a confirmed notice', async ({ page, context }) => {
  test.setTimeout(90000);
  await page.goto('/');
  await expect(page.locator('#start-button')).toBeEnabled({timeout: 30000});
  const notice = page.locator('#satire-notice');
  await expect(notice).toBeVisible();
  await expect(notice.locator('section[lang=hi]')).toContainText('स्कॉटिश शोडाउन');
  await expect(notice.getByRole('link', {name: 'pubgg0662@gmail.com'}))
    .toHaveAttribute('href', 'mailto:pubgg0662@gmail.com');
  await page.keyboard.press('Escape');
  await page.keyboard.press('?');
  await page.keyboard.press('Enter');
  await expect(notice).toBeVisible();
  await expect(page.locator('#help-overlay')).toBeHidden();
  await expect(page.locator('#select-screen')).toBeHidden();

  await page.reload();
  await expect(notice).toBeVisible();
  await page.locator('#notice-continue').press('Enter');
  await expect(notice).toBeHidden();
  await page.locator('#start-button').click();
  await expect(page.locator('#select-screen')).toBeVisible();
  await page.locator('#back-start').click();
  await expect(notice).toBeHidden();
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto('/index.html');
  await expect(reopened.locator('#satire-notice')).toBeHidden();
  await expect(reopened.locator('#start-button')).toBeEnabled({timeout: 30000});
});

test.describe('Android', () => {
  test.use({isMobile: true, hasTouch: true, viewport: {width: 793, height: 357},
    userAgent: 'Mozilla/5.0 (Linux; Android 15) Mobile ScottishShowdownAndroid'});

  test('touch scrolling keeps the email and Continue button on screen', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/');
    const copy = page.locator('.notice-copy');
    const button = page.locator('#notice-continue');
    const email = page.locator('.notice-actions a');
    await expect(page.locator('body')).toHaveClass(/android-app/, {timeout: 30000});
    const cdp = await page.context().newCDPSession(page);
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints});
    await send('touchStart', [{x:300, y:230}]);
    await send('touchMove', [{x:300, y:165}]);
    await send('touchMove', [{x:300, y:90}]);
    await send('touchEnd', []);
    await expect.poll(() => copy.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    for (const [width, height] of [[793,357],[568,320],[640,320],[360,640]]) {
      await page.setViewportSize({width,height});
      await copy.evaluate(el => el.scrollTop = el.scrollHeight);
      await expect(copy.locator('p').last()).toBeInViewport({ratio: .99});
      await expect(email).toBeInViewport({ratio: .99});
      await expect(button).toBeInViewport({ratio: .99});
      expect(await copy.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    await page.setViewportSize({width:793, height:357});
    await button.tap();
    await expect(page.locator('#satire-notice')).toBeHidden();
    await page.reload();
    await expect(page.locator('#satire-notice')).toBeHidden();
    await page.locator('#how-button').tap();
    await expect(page.locator('#help-overlay')).toBeVisible();
    await expect(page.locator('#help-overlay')).toContainText('Left joystick');
  });
});

test('storage restrictions cannot block entry to the game', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('Storage disabled', 'SecurityError'); }
  }));
  await page.goto('/');
  await page.locator('#notice-continue').click();
  await expect(page.locator('#satire-notice')).toBeHidden();
  await page.locator('#start-button').click();
  await expect(page.locator('#select-screen')).toBeVisible();
});
