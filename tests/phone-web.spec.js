const {test,expect}=require('@playwright/test');

const portrait={width:390,height:844},landscape={width:844,height:390};
test.use({viewport:portrait,hasTouch:true,isMobile:true,
  userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/135.0.0.0 Mobile Safari/537.36'});
test.setTimeout(90000);

test('portrait waits for rotation and the first landscape tap enters fullscreen and continues',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('/');
  const rotate=page.locator('#rotate-phone');
  await expect(rotate).toBeVisible();
  await expect(page.locator('#satire-notice')).toBeHidden();
  await rotate.tap();
  await page.keyboard.press('Escape');
  await expect(rotate).toBeVisible();
  expect(await page.evaluate(()=>!!document.fullscreenElement || !!window.__SCOTTISH_SHOWDOWN__)).toBe(false);

  await page.setViewportSize(landscape);
  await expect(rotate).toBeHidden();
  await page.locator('#notice-continue').tap();
  await expect(page.locator('#satire-notice')).toBeHidden();
  await page.waitForFunction(()=>document.fullscreenElement===document.documentElement);
  await page.locator('#start-button').tap();
  await page.locator('#fight-button').tap();
  await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.match.ready);
  await page.evaluate(()=>document.exitFullscreen());
  await page.locator('#pause-button').tap();
  await expect(page.locator('#pause-overlay')).toBeVisible();
  expect(await page.evaluate(()=>!!document.fullscreenElement)).toBe(false);
  await page.locator('#resume-button').tap();

  await page.setViewportSize(portrait);
  await expect(rotate).toBeVisible();
  await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.input.paused);
  await page.setViewportSize(landscape);
  await page.locator('#resume-button').tap();
  await page.waitForFunction(()=>!!document.fullscreenElement && window.__SCOTTISH_SHOWDOWN__.match.ready);
  expect(errors).toEqual([]);
});

test('landscape launch with a saved notice still plays if fullscreen is denied',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{
    localStorage.setItem('scottish-showdown:notice-accepted','1');
    window.fullscreenTaps=[];
    Element.prototype.requestFullscreen=function(){
      window.fullscreenTaps.push(navigator.userActivation.isActive);
      return Promise.reject(new DOMException('Denied','NotAllowedError'));
    };
  });
  await page.setViewportSize(landscape);
  await page.goto('/');
  await expect(page.locator('#rotate-phone')).toBeHidden();
  await expect(page.locator('#satire-notice')).toBeHidden();
  await page.locator('#start-button').tap();
  await expect(page.locator('#select-screen')).toBeVisible();
  await page.locator('#back-start').tap();
  expect(await page.evaluate(()=>window.fullscreenTaps)).toEqual([true]);
  expect(errors).toEqual([]);
});

test('a phone without a fullscreen API can rotate and start normally',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined});
    Object.defineProperty(Element.prototype,'webkitRequestFullscreen',{value:undefined});
  });
  await page.goto('/');
  await expect(page.locator('#rotate-tip')).toHaveText('Turn sideways to play in landscape.');
  await page.setViewportSize(landscape);
  await page.locator('#notice-continue').tap();
  await page.locator('#start-button').tap();
  await expect(page.locator('#select-screen')).toBeVisible();
});
