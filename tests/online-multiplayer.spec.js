const { test, expect } = require('@playwright/test');

async function dismissNotice(page) {
  await page.goto('/index.html');
  await page.locator('#notice-continue').click({ timeout: 15000 });
  await expect(page.locator('#satire-notice')).toBeHidden({ timeout: 10000 });
  await expect(page.locator('#start-button')).toBeEnabled({ timeout: 120000 });
  await page.locator('#start-button').click({ timeout: 60000 });
  await expect(page.locator('#select-screen')).toBeVisible({ timeout: 15000 });
}

test('Online 1v1 handshake shows READY on both sides and starts a match', async ({ browser }) => {
  test.setTimeout(240000);
  const ctx1 = await browser.newContext();
  const ctx2 = await browser.newContext();
  const host = await ctx1.newPage();
  const guest = await ctx2.newPage();

  await dismissNotice(host);
  await dismissNotice(guest);

  // Host opens lobby and creates a room.
  await host.locator('#friend-button').click();
  await host.locator('#create-room-button').click();
  await expect(host.locator('#room-code-view')).toBeVisible({ timeout: 15000 });
  const code = (await host.locator('#room-code').textContent()).trim();
  expect(code).toMatch(/^[A-Z0-9]{4}$/);

  // Guest joins with the code.
  await guest.locator('#friend-button').click();
  await guest.locator('#room-input').fill(code);
  await guest.locator('#join-now-button').click();

  // Host modal should transition to online character select.
  await expect(host.locator('#online-select-view')).toBeVisible({ timeout: 20000 });
  // Guest should also reach online character select with a READY button.
  await expect(guest.locator('#online-select-view')).toBeVisible({ timeout: 20000 });

  await expect(host.locator('#ready-button')).toBeVisible({ timeout: 10000 });
  await expect(guest.locator('#ready-button')).toBeVisible({ timeout: 10000 });

  await expect(host.locator('#ready-button')).toBeVisible({ timeout: 15000 });
  await expect(guest.locator('#ready-button')).toBeVisible({ timeout: 15000 });
  await host.locator('#ready-button').click();
  await guest.locator('#ready-button').click();

  // Both should transition into the live fight arena.
  await expect(host.locator('body')).toHaveClass(/in-fight/, { timeout: 90000 });
  await expect(guest.locator('body')).toHaveClass(/in-fight/, { timeout: 90000 });

  await ctx1.close();
  await ctx2.close();
});