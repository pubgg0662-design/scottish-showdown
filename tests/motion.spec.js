const {test,expect}=require('@playwright/test');

test.use({viewport:{width:844,height:390},hasTouch:true});

test('both rigs play the imported moves at contact, through recovery and KO',async({page})=>{
  test.setTimeout(300000);
  const errors=[];
  page.on('pageerror', e=>errors.push(String(e)));
  page.on('console', m=>{
    if(/PropertyBinding|Falling back to the procedural|Trying shared Chandra/.test(m.text()))errors.push(m.text());
  });
  await page.goto('/');
  await page.locator('#notice-continue').click();
  await page.locator('#start-button').tap();
  await page.locator('[data-picker=cpu]').tap();
  await page.locator('#cpu-grid .roster-card').nth(2).tap();
  await expect(page.locator('#cpu-preview')).toContainText('BAPUU FAN');
  await page.locator('#fight-button').tap();
  await expect(page.locator('#fight-hud')).toBeVisible({timeout:60000});
  await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.match.ready);
  await expect(page.locator('.touch-controls')).toBeVisible();
  const results=await page.evaluate(async()=>{
    const g=window.__SCOTTISH_SHOWDOWN__,{player:p,cpu:c}=g.fighters;
    const cpu=c.userData,player=p.userData;
    cpu.aiThink=1e6;cpu.move=0;
    const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const until=async(check,label,maxFrames=360)=>{
      for(let i=0;i<maxFrames;i++){
        if(check())return;
        await next();
      }
      throw Error(label+' '+JSON.stringify(g.animation));
    };
    const tap=key=>{
      for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{key}));
    };
    const touch=(selector,type)=>document.querySelector(selector).dispatchEvent(new PointerEvent(type,{bubbles:true}));
    const position=async(gap)=>{
      await until(()=>player.action==='idle'&&cpu.action==='idle','waiting for recovery');
      p.position.x=-gap/2;c.position.x=gap/2;
      cpu.push=0;
      await next();
    };
    const results={};
    results.libraries=[player,cpu].map(u=>{
      const clips=u.mixer.animationController.actions;
      return ['idleCombat','kick','flyingKick','sweep','swept','throw','thrown','defeat']
        .every(key=>clips[key]?.getClip().tracks.length>=18);
    });
    await position(1.4);
    const foot=player.targetSkin.skeleton.getBoneByName('RightFoot');
    const before=foot.quaternion.clone();
    tap('k');
    results.beforeContact=cpu.health;
    await until(()=>cpu.health<100,'kick contact');
    results.kick=[cpu.health,player.actionElapsed,foot.quaternion.angleTo(before)];
    await position(1.4);
    cpu.blocking=true;
    tap('k');
    await until(()=>player.action==='idle','guard');
    results.block=cpu.health;
    cpu.blocking=false;
    // A target can retreat between startup and extension.
    tap('k');
    c.position.x=3;
    await until(()=>player.action==='idle','miss');
    results.miss=cpu.health;
    await position(2.38);
    touch('[data-key="ArrowRight"]','pointerdown');
    touch('[data-action="kick"]','pointerdown');
    touch('[data-key="ArrowRight"]','pointerup');
    await until(()=>cpu.health<92,'flying kick');
    results.flying=[g.animation.player,cpu.health,p.position.x];
    await until(()=>g.animation.cpu==='knockdown'&&c.position.y>.5,'launch');
    await until(()=>g.animation.cpu==='getUp'&&c.position.y===0,'stand after flying kick');
    await position(1.36);
    touch('[data-key="ArrowDown"]','pointerdown');
    touch('[data-action="kick"]','pointerdown');
    touch('[data-key="ArrowDown"]','pointerup');
    await until(()=>g.animation.cpu==='swept','sweep fall');
    results.sweep=[g.animation.player,cpu.health];
    await until(()=>g.animation.cpu==='getUp','stand after sweep');
    await position(1.05);
    const meterBeforeThrow=player.meter;
    tap('i');
    await until(()=>g.animation.cpu==='thrown','paired throw');
    results.pair=[g.animation.player,g.animation.cpu,cpu.health];
    tap('Escape');
    const time=player.actionElapsed;
    await next();await next();
    results.paused=g.input.paused&&time===player.actionElapsed;
    tap('Escape');
    results.landings=[];
    for(const prior of [74,70,66]){
      await until(()=>cpu.health<prior,'throw landing after '+prior);
      results.landings.push([cpu.health,p.position.x>c.position.x]);
      tap('k'); // Input must not break or extend the sequence.
    }
    await until(()=>player.action==='idle'&&cpu.action==='idle','stand up');
    results.recovered=[g.animation,cpu.health];
    results.meter=player.meter-meterBeforeThrow;
    // Chandra is now on the right. A guarded touch super must not
    // deal the regular attack damage as well as the projectile damage.
    cpu.blocking=true;player.meter=100;
    touch('[data-action="super"]','pointerdown');
    await until(()=>g.superSequence?.phase==='spit','mirrored release',900);
    results.atRelease=cpu.health;
    await until(()=>!g.superSequence,'mirrored recovery');
    results.guarded=[player.meter,cpu.health];
    cpu.blocking=false;
    // The toward input must reverse after the throw swaps sides.
    p.position.x=1;c.position.x=-1;cpu.health=5;
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'a'}));
    tap('k');
    window.dispatchEvent(new KeyboardEvent('keyup',{key:'a'}));
    results.reverse=player.action;
    await until(()=>g.animation.cpu==='knockdown'&&g.match.roundPlayer===1,'KO clip');
    results.ko=[cpu.health,g.match.roundPlayer];
    return results;
  });
  expect(results.libraries).toEqual([true,true]);
  expect(results.beforeContact).toBe(100);
  expect(results.kick[0]).toBe(92);
  expect(results.kick[1]).toBeGreaterThanOrEqual(.30);
  expect(results.kick[2]).toBeGreaterThan(.35);
  expect(results.block).toBe(92);
  expect(results.miss).toBe(92);
  expect(results.flying.slice(0,2)).toEqual(['flyingKick',82]);
  expect(results.flying[2]).toBeGreaterThan(-.55);
  expect(results.sweep).toEqual(['sweep',74]);
  expect(results.pair).toEqual(['throw','thrown',74]);
  expect(results.paused).toBe(true);
  expect(results.landings).toEqual([[70,true],[66,false],[62,true]]);
  expect(results.recovered).toEqual([{player:'idleCombat',cpu:'idleCombat'},62]);
  expect(results.meter).toBe(12);
  expect(results.atRelease).toBe(62);
  // The spray breaks guard once for 40 HP, even from the mirrored side.
  expect(results.guarded).toEqual([0,22]);
  expect(results.reverse).toBe('flyingKick');
  expect(results.ko).toEqual([0,1]);
  expect(errors).toEqual([]);
});

test('a roster fighter steps into a grab and an early KO ends the chain',async({page})=>{
  test.setTimeout(240000);
  await page.goto('/');
  await page.locator('#notice-continue').click();
  await page.locator('#start-button').tap();
  await page.locator('#player-grid .roster-card').nth(1).tap();
  await page.locator('[data-picker=cpu]').tap();
  await page.locator('#cpu-grid .roster-card').first().tap();
  await page.locator('#fight-button').tap();
  await expect(page.locator('#fight-hud')).toBeVisible({timeout:60000});
  await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.match.ready);
  const result=await page.evaluate(async()=>{
    const g=window.__SCOTTISH_SHOWDOWN__,{player:p,cpu:c}=g.fighters;
    const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const key=(type,key)=>window.dispatchEvent(new KeyboardEvent(type,{key}));
    Object.assign(c.userData,{aiThink:1e6,move:0,health:6,blocking:true});
    c.position.x=p.position.x+2.4;
    key('keydown','d');
    await next();
    const startup=p.userData.walkSpeed;
    while(c.position.x-p.position.x>1.18)await next();
    const walking=[g.animation.player,p.userData.walkSpeed];
    key('keyup','d');
    key('keydown','i');key('keyup','i');
    while(g.animation.player!=='victory')await next();
    return {startup,walking,health:c.userData.health,meter:p.userData.meter,
      down:c.userData.stayDown,winner:g.animation.player,rounds:g.match.roundPlayer};
  });
  expect(result.startup).toBeGreaterThan(0);
  expect(result.startup).toBeLessThan(result.walking[1]);
  expect(result.walking[0]).toBe('walkForward');
  expect(result.walking[1]).toBeCloseTo(1.54,1);
  // Start at 50 Shakti and gain four for each of the two landings before KO.
  expect(result).toMatchObject({health:0,meter:58,down:true,winner:'victory',rounds:1});
});
