const {test,expect}=require('@playwright/test');

// Step the actual combat simulation at 60 Hz, independent of graphics speed.
// The clock override and direct access to the fight are confined to this page.
test('round cues, combos, jump contacts, rival supers and sudden death',async({page})=>{
  test.setTimeout(120000);
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/src/main.js',async route=>{
    const response=await route.fetch();
    const code=(await response.text()).replaceAll('requestAnimationFrame(frame);','');
    await route.fulfill({response,body:code+ `
      window.testFight={round,startMatch,setAction,
        step(seconds){
          for(let i=0;i<Math.round(seconds*60);i++){
            const dt=1/60;
            if(hitStop>0){hitStop=Math.max(0,hitStop-dt);continue;}
            gameTime+=dt;
            updateEffects(dt);
            updateGame(dt,gameTime);
            updateCamera(dt);
          }
        }
      };`});
  });
  await page.goto('/');
  await page.waitForFunction(()=>window.testFight);
  await page.evaluate(()=>testFight.startMatch());
  const result=await page.evaluate(()=>{
    const {round,step,setAction}=testFight;
    const g=window.__SCOTTISH_SHOWDOWN__,{player:p,cpu:c}=g.fighters;
    const a=p.userData,b=c.userData;
    const key=(type,key)=>window.dispatchEvent(new KeyboardEvent(type,{key}));
    const press=k=>{key('keydown',k);key('keyup',k);};
    const banner=()=>document.getElementById('combat-banner').textContent;
    const r={cues:[banner()]};
    b.aiThink=1e4;
    press('j');step(1.42);
    r.cues.push(banner());
    r.start=[a.action,g.match.clock];
    step(.77);
    p.position.x=-.52;c.position.x=.52;
    press('j');press('j');press('j');
    const damage=[],states=[];
    let hp=b.health;
    for(let i=0;i<195;i++){
      step(1/60);
      if(b.health!==hp){hp=b.health;damage.push(hp);}
      if(b.action!==states.at(-1))states.push(b.action);
      if(b.action==='knockdown'&&c.position.y>.5)r.combo=document.getElementById('hit-counter').textContent;
    }
    r.punches={damage,states};
    // The rival can also start a super. Cancel a queued attack and reject
    // pause, movement, guard, touch controls and follow-ups until it finishes.
    p.position.x=-.54;c.position.x=.54;
    b.meter=100;
    press('j');press('j');
    setAction(c,'super');
    const now=g.match.clock;
    for(const k of ['j','k','w','d','Shift','Escape','?'])key('keydown',k);
    document.querySelector('[data-key=ArrowLeft]').dispatchEvent(new PointerEvent('pointerdown'));
    step(.57);
    r.lock=[g.superSequence?.key,g.input.paused,a.health,b.health,g.input.keys.length,g.match.clock===now];
    step(.46);
    r.unlocked=[g.match.ready,p.position.x<-.54,a.queue.length];
    step(.35);
    p.position.x=-.56;c.position.x=.56;
    key('keydown','w');step(.27);key('keyup','w');
    r.rise=p.position.y;
    press('k');step(.22);
    r.air=[a.action,p.position.y,b.health];
    step(.32);
    r.airHit=[b.action,b.health];
    step(2.5);
    r.land=[p.position.y,a.jumpState,b.action];
    round.seconds=.02;
    step(.28);r.cues.push(banner());
    step(2.6);r.cues.push(banner());
    step(2.25);
    a.health=0;
    step(.2);r.cues.push(banner());
    step(2.65);r.cues.push(banner());
    b.aiThink=1e4;
    step(2.15);
    round.seconds=.02;step(.13);
    r.tie=[round.tiebreak,g.match.roundPlayer,g.match.roundCpu];
    p.position.x=-.54;c.position.x=.54;
    press('j');step(.4);
    r.result=[g.match.roundPlayer,g.match.roundCpu,g.match.matchOver];
    return r;
  });
  expect(errors).toEqual([]);
  expect(result.start).toEqual(['idle',60]);
  expect(result.punches.damage).toEqual([95,90,80]);
  expect(result.combo).toBe('3 HITS');
  expect(result.punches.states.slice(-3)).toEqual(['knockdown','getUp','idle']);
  expect(result.lock).toEqual(['standard',false,76,80,0,true]);
  expect(result.unlocked).toEqual([true,true,0]);
  expect(result.rise).toBeGreaterThan(.65);
  expect(result.air[0]).toBe('airKick');
  expect(result.air[1]).toBeLessThan(1.4);
  expect(result.airHit).toEqual(['knockdown',72]);
  expect(result.land).toEqual([0,'grounded','idle']);
  expect(result.cues).toEqual(['ROUND 1','FIGHT!','TIME UP!','ROUND 2','GHEE KHATAM!','FINAL ROUND']);
  expect(result.tie).toEqual([true,1,1]);
  expect(result.result).toEqual([2,1,true]);
});
