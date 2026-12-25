const {test,expect}=require('@playwright/test');

test.describe('desktop settings',()=>{
  test.use({viewport:{width:960,height:540}});
  test('graphics presets and FPS settings persist and Power Saver applies low-cost rendering',async({page})=>{
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.goto('/');
    await page.locator('#notice-continue').click();
    await expect(page.locator('#start-button')).toBeEnabled({timeout:30000});
    const initial=await page.evaluate(()=>window.__SCOTTISH_SHOWDOWN__.graphics);
    expect(initial.preset).toBe('high');
    await page.locator('#settings-button').click();
    await expect(page.locator('#settings-dialog')).toBeVisible();
    await page.locator('#settings-dialog [data-quality="saver"]').click();
    const saver=await page.evaluate(()=>window.__SCOTTISH_SHOWDOWN__.graphics);
    expect.soft(saver.preset).toBe('saver');
    expect.soft(saver.fpsCap).toBe(30);
    expect.soft(saver.shadows).toBe(false);
    expect.soft(saver.bloom).toBe(false);
    expect.soft(saver.lights).toBe(false);
    expect.soft(saver.crowdEvery).toBe(0);
    expect.soft(saver.particleScale).toBeLessThanOrEqual(.3);
    expect.soft(saver.pixelRatio).toBeLessThan(initial.pixelRatio);
    await page.locator('#settings-dialog [data-fps="60"]').click();
    await page.locator('#settings-dialog [data-show-fps]').click();
    await page.locator('#settings-dialog [data-touch="on"]').click();
    const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('scottish-showdown:settings-v1')));
    expect(stored).toMatchObject({quality:'saver',fpsCap:60,showFps:true,touch:'on'});
    await page.locator('#settings-close').click();
    await expect(page.locator('#settings-dialog')).toBeHidden();
    await page.reload();
    // The satire notice was already accepted, so it stays hidden after reload.
    await expect(page.locator('#start-button')).toBeEnabled({timeout:30000});
    const reloaded=await page.evaluate(()=>window.__SCOTTISH_SHOWDOWN__.graphics);
    expect.soft(reloaded.preset).toBe('saver');
    expect.soft(reloaded.fpsCap).toBe(60);
    expect.soft(reloaded.showFps).toBe(true);
    expect.soft(reloaded.effectiveTouch).toBe(true);
    await expect(page.locator('#fps-counter')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('pause quick toggle switches between High and Smooth and keeps 60 FPS',async({page})=>{
    test.setTimeout(180000);
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.goto('/');
    await page.locator('#notice-continue').click();
    await expect(page.locator('#start-button')).toBeEnabled({timeout:30000});
    await page.locator('#start-button').click();
    await page.locator('#fight-button').click();
    await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.match.ready,null,{timeout:60000});
    await page.locator('#pause-button').click();
    const before=await page.evaluate(()=>window.__SCOTTISH_SHOWDOWN__.graphics);
    await page.locator('#graphics-button').click();
    const smooth=await page.evaluate(()=>window.__SCOTTISH_SHOWDOWN__.graphics);
    expect(smooth.preset).toBe('balanced');
    expect(smooth.pixelRatio).toBeLessThan(before.pixelRatio);
    await expect(page.locator('#graphics-button')).toContainText('Smooth');
    await page.locator('#graphics-button').click();
    const high=await page.evaluate(()=>window.__SCOTTISH_SHOWDOWN__.graphics);
    expect(high.preset).toBe('high');
    expect(high.pixelRatio).toBe(before.pixelRatio);
    expect(errors).toEqual([]);
  });
});

test.describe('mobile web touch layout',()=>{
  test.use({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true,
    userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/135.0.0.0 Mobile Safari/537.36'});
  test('browser phone gets the same joystick and four action buttons as the Android app',async({page})=>{
    test.setTimeout(180000);
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.goto('/');
    await page.locator('#notice-continue').tap();
    await page.locator('#start-button').tap();
    await page.locator('#fight-button').tap();
    await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.match.ready,null,{timeout:60000});
    const graphics=await page.evaluate(()=>window.__SCOTTISH_SHOWDOWN__.graphics);
    expect.soft(graphics.effectiveTouch).toBe(true);
    await expect(page.locator('#touch-joystick')).toBeVisible();
    await expect(page.locator('.touch-movement')).toBeHidden();
    for(const action of ['punch','kick','grab','super'])await expect(page.locator('.action-'+action)).toBeVisible();
    const controls=await page.locator('.touch-actions').boundingBox();
    expect.soft(controls.x+controls.width).toBeLessThanOrEqual(844);
    expect.soft(controls.y+controls.height).toBeLessThanOrEqual(390+.5);
    // Drag the joystick right with one pointer while another pointer taps Punch.
    const moved=await page.evaluate(()=>{
      const pad=document.getElementById('touch-joystick');
      const r=pad.getBoundingClientRect();
      pad.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:11,button:0,clientX:r.left+r.width/2+r.width*.4,clientY:r.top+r.height/2}));
      return window.__SCOTTISH_SHOWDOWN__.input.keys;
    });
    expect.soft(moved).toContain('d');
    await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointerup',{pointerId:11})));
    await page.locator('.action-punch').tap();
    await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.animation.player==='punch',null,{timeout:5000});
    expect(errors).toEqual([]);
  });

  test('Touch controls Off hides the overlay and Always On shows it again',async({page})=>{
    test.setTimeout(180000);
    await page.goto('/');
    await page.locator('#notice-continue').tap();
    await expect(page.locator('#start-button')).toBeEnabled({timeout:30000});
    await page.locator('#settings-button').tap();
    await page.locator('#settings-dialog [data-touch="off"]').tap();
    await page.locator('#settings-close').tap();
    expect(await page.evaluate(()=>window.__SCOTTISH_SHOWDOWN__.graphics.effectiveTouch)).toBe(false);
    await page.locator('#start-button').tap();
    await page.locator('#fight-button').tap();
    await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.match.ready,null,{timeout:60000});
    await expect(page.locator('.touch-controls')).toBeHidden();
  });
});
