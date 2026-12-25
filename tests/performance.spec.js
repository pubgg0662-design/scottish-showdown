const {test,expect}=require('@playwright/test');

test.use({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'});
test.setTimeout(90000);

test('double taps on the court cannot zoom or swallow a punch, and the room code stays editable',async({page})=>{
  const peerRequests=[];
  page.on('request',req=>{if(req.url().endsWith('/peerjs.min.js'))peerRequests.push(req.url())});
  await page.goto('/');
  await page.locator('#notice-continue').tap();
  await page.locator('#start-button').tap();
  expect.soft(peerRequests).toHaveLength(0);
  await page.locator('#friend-button').tap();
  await page.waitForFunction(()=>!!window.Peer);
  expect(peerRequests).toHaveLength(1);
  const field=page.locator('#room-input');
  await field.fill('ABCD');
  await expect(field).toHaveValue('ABCD');
  expect.soft(await field.evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  await page.locator('#back-lobby-button').tap();
  await page.locator('#fight-button').tap();
  await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.match.ready);
  const policy=await page.evaluate(()=>{
    const {player,cpu}=window.__SCOTTISH_SHOWDOWN__.fighters;
    player.position.x=-.5;cpu.position.x=.5;
    Object.assign(cpu.userData,{aiThink:1000,move:0,blocking:false});
    const app=document.getElementById('app');
    return {surface:getComputedStyle(app).touchAction,
      canceled:!app.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true}))};
  });
  expect.soft(policy).toEqual({surface:'none',canceled:true});
  await page.touchscreen.tap(355,185);
  await page.touchscreen.tap(355,185);
  const button=page.locator('.action-punch');
  await button.tap();
  await button.tap();
  await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.fighters.cpu.userData.health===90);
  expect(await page.evaluate(()=>visualViewport.scale)).toBe(1);
});

test('phone rendering stays within the court draw budget and adapts to sustained slow frames',async({page})=>{
  // Feed a stable 30 Hz frame stream to the real loop without depending on the CI GPU.
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch();
    const src=(await response.text()).replaceAll('requestAnimationFrame(frame);','');
    await route.fulfill({response,body:src+'\nwindow.frameTest={renderer,frame,startMatch,plantFeet};'});
  });
  await page.goto('/');
  await page.locator('#notice-continue').tap();
  await page.waitForFunction(()=>window.frameTest);
  await page.evaluate(()=>frameTest.startMatch());
  const stats=await page.evaluate(()=>{
    const {frame,renderer,plantFeet}=frameTest;
    const {player,cpu}=window.__SCOTTISH_SHOWDOWN__.fighters;
    cpu.userData.aiThink=1000;
    const initial=renderer.domElement.width;
    const pixels=[player,cpu].map(f=>{
      const material=f.userData.targetSkin.material;
      return [material.map,material.roughnessMap,material.normalMap,material.emissiveMap]
        .reduce((sum,t)=>sum+t.image.width*t.image.height,0);
    });
    let t=1000;
    for(let i=0;i<4;i++)frame(t+=1000/30);
    const burst=renderer.domElement.width;
    const calls=renderer.info.render.calls;
    // Keep the same simulation and clocks for the sustained-load check.
    renderer.render=()=>{};
    for(let i=0;i<65;i++)frame(t+=1000/30);
    const slow=renderer.domElement.width;
    let samples=0,maxError=0,skinReads=0;
    for(const f of [player,cpu]){
      const u=f.userData,probe=u.groundContact;
      for(const {mesh} of probe.samples){
        const read=mesh.getVertexPosition;
        mesh.getVertexPosition=function(...args){skinReads++;return read.apply(this,args)};
      }
      u.body.position.y=0;
      plantFeet(f);
      const cost=skinReads;
      let min=Infinity;
      for(const {mesh,indices} of probe.samples)for(const i of indices){
        min=Math.min(min,mesh.getVertexPosition(i,probe.point).applyMatrix4(mesh.matrixWorld).y);
        samples++;
      }
      skinReads=cost;
      maxError=Math.max(maxError,Math.abs(probe.rawMinY-min));
    }
    return {initial,burst,slow,calls,samples,skinReads,maxError,pixels,
      postFX:performance.getEntriesByType('resource').filter(r=>r.name.includes('/postprocessing/')).length};
  });
  expect.soft(stats.postFX).toBe(0);
  expect.soft(stats.calls).toBeGreaterThan(0);
  expect.soft(stats.calls).toBeLessThan(100);
  expect.soft(stats.burst).toBe(stats.initial);
  expect.soft(stats.slow).toBeLessThan(stats.initial);
  for(const pixels of stats.pixels)expect.soft(pixels).toBeLessThanOrEqual(4*1024*1024);
  expect.soft(stats.samples).toBeGreaterThan(100);
  expect.soft(stats.maxError).toBeLessThan(.00001);
  expect(stats.skinReads).toBeLessThan(stats.samples/4);
});
