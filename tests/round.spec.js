const {test,expect}=require('@playwright/test');

// Step the actual combat simulation at 60 Hz, independent of graphics speed.
// The clock override and direct access to the fight are confined to this page.
async function loadFight(page){
  await page.route(url=>url.pathname==='/src/main.js',async route=>{
    const response=await route.fetch();
    const code=(await response.text()).replaceAll('requestAnimationFrame(frame);','');
    await route.fulfill({response,body:code+ `
      window.testFight={round,startMatch,setAction,scene,stageGroup,camera,
        callName(buffer){
          return Object.keys(announcer?.clips||{}).find(name=>announcer.clips[name]===buffer);
        },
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
  await page.locator('#notice-continue').click();
  await page.waitForFunction(()=>window.testFight);
}

test('spectators fill the rear and both sidelines outside the fighting lane',async({page})=>{
  await loadFight(page);
  const crowd=await page.evaluate(()=>window.__SCOTTISH_SHOWDOWN__.audience);
  expect(crowd.outsideLane).toBe(true);
  const rear=crowd.spots.filter(({z})=>z<=-4.8);
  expect(rear.length).toBeGreaterThanOrEqual(40);
  for(const side of [-1,1]){
    const sideline=crowd.spots.filter(({x,z})=>side*x>=8.05 && z>-4.8);
    expect(sideline.length).toBeGreaterThanOrEqual(16);
    expect(sideline.some(({z})=>z>2)).toBe(true);
    expect(sideline.some(({z})=>z<-2)).toBe(true);
  }
});

test('held crouch plants the rear knee and keeps the guard through a low jab',async({page})=>{
  test.setTimeout(90000);
  await loadFight(page);
  await page.evaluate(()=>testFight.startMatch());
  const result=await page.evaluate(()=>{
    const {step,setAction}=testFight;
    const game=window.__SCOTTISH_SHOWDOWN__;
    const {player:p,cpu:c}=game.fighters;
    const key=(type,key)=>window.dispatchEvent(new KeyboardEvent(type,{key}));
    const touch=type=>document.querySelector('[data-key=ArrowDown]').dispatchEvent(new PointerEvent(type));
    const pose=f=>{
      const {model,mixer}=f.userData;
      const point=name=>model.getObjectByName(name).getWorldPosition(f.position.clone()).sub(f.position);
      const sign=Math.sign((f===p?c:p).position.x-f.position.x);
      return {
        rear:point('RightLeg').y,front:point('LeftLeg').y,
        stance:sign*(point('LeftFoot').x-point('RightFoot').x),
        guard:Math.min(point('LeftHand').y,point('RightHand').y),
        height:point('Head').y,clip:mixer.animationController.currentName
      };
    };
    c.userData.aiThink=1000;
    step(2.2);
    p.position.x=-.55;c.position.x=.55;
    key('keydown','s');
    step(.35);
    const held=pose(p);
    setAction(c,'punch');
    step(.6);
    key('keydown','j');key('keyup','j');
    step(.18);
    const jab=pose(p);
    step(.65);
    key('keyup','s');step(.35);
    const up=pose(p);
    p.position.x=1;c.position.x=-1;
    step(.55);
    touch('pointerdown');
    c.userData.crouching=true;
    step(.5);
    const reversed=[pose(p),pose(c)];
    touch('pointerup');step(.3);
    key('keydown','w');key('keyup','w');step(.03);
    const jump=game.animation.player;
    step(.29);
    return {held,jab,up,reversed,jump,rise:p.position.y,hp:[p.userData.health,c.userData.health]};
  });
  for(const pose of [result.held,...result.reversed]){
    expect(pose.clip).toBe('crouching');
    expect(pose.rear).toBeGreaterThan(0);
    expect(pose.rear).toBeLessThan(.13);
    expect(pose.front).toBeGreaterThan(.45);
    expect(pose.stance).toBeGreaterThan(.58);
    expect(pose.guard).toBeGreaterThan(pose.height-.35);
  }
  expect(result.jab.clip).toBe('punch');
  expect(result.jab.rear).toBeCloseTo(result.held.rear,2);
  expect(result.hp).toEqual([100,96]);
  expect(result.up.height).toBeGreaterThan(result.held.height+.3);
  expect(result.jump).toBe('jumpAnticipation');
  expect(result.rise).toBeGreaterThan(.5);
});

test('forward jumps use the open-court arc and air kicks connect from either side',async({page})=>{
  test.setTimeout(90000);
  await loadFight(page);
  await page.evaluate(()=>testFight.startMatch());
  const results=await page.evaluate(()=>{
    const {step}=testFight;
    const {player:p,cpu:c}=window.__SCOTTISH_SHOWDOWN__.fighters;
    c.userData.aiThink=1000;
    step(2.2);
    const touch=(selector,down)=>document.querySelector(selector).dispatchEvent(
      new PointerEvent(down?'pointerdown':'pointerup'));
    function jump(distance,side,kickFrame){
      p.position.x=-side*distance/2;c.position.x=side*distance/2;
      step(.5);
      const toward=side===1?'[data-key=ArrowRight]':'[data-key=ArrowLeft]';
      const hp=c.userData.health;
      touch(toward,true);
      touch('[data-key=ArrowUp]',true);touch('[data-key=ArrowUp]',false);
      let peak=0,minimumGap=Infinity,landing=-1,footHeight=null;
      for(let i=0;i<75;i++){
        if(i===kickFrame)touch('[data-action=kick]',true);
        step(1/60);
        peak=Math.max(peak,p.position.y);
        minimumGap=Math.min(minimumGap,side*(c.position.x-p.position.x));
        if(c.userData.health<hp && footHeight===null){
          footHeight=p.userData.model.getObjectByName('LeftFoot').getWorldPosition(p.position.clone()).y;
        }
        if(landing<0 && p.userData.jumpState==='landing')landing=i;
      }
      touch(toward,false);
      step(2.5);
      return {peak,minimumGap,landing,footHeight,damage:hp-c.userData.health};
    }
    return [jump(4.9,1),jump(.96,1),jump(4.9,1,15),jump(2.8,1,15),jump(1.1,-1,19),jump(2,1,0)];
  });
  const [open,close,miss,forward,reversed,quick]=results;
  expect(open.peak).toBeCloseTo(1.34,2);
  expect(open.landing).toBe(48);
  expect(close.landing).toBe(open.landing);
  for(const result of results){
    expect(result.peak).toBeCloseTo(open.peak,2);
    expect(result.minimumGap).toBeGreaterThan(.95);
  }
  expect(miss.damage).toBe(0);
  for(const hit of [forward,reversed,quick]){
    expect(hit.damage).toBe(8);
    expect(hit.footHeight).toBeGreaterThan(1.4);
    expect(hit.footHeight).toBeLessThan(1.95);
  }
});

test('rapid kicks and mixed strings survive recoil and hit a rising fighter once',async({page})=>{
  test.setTimeout(90000);
  await loadFight(page);
  await page.evaluate(()=>testFight.startMatch());
  const result=await page.evaluate(()=>{
    const {step}=testFight;
    const {player:p,cpu:c}=window.__SCOTTISH_SHOWDOWN__.fighters;
    const a=p.userData,b=c.userData;
    b.aiThink=1e5;
    step(2.2);
    const key=(key,down)=>dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key}));
    const tap=k=>{key(k,true);key(k,false);};
    const touch=action=>document.querySelector('[data-action='+action+']').dispatchEvent(new PointerEvent('pointerdown'));
    function string(gap,actions){
      p.position.x=-gap/2;c.position.x=gap/2;
      const hp=b.health,meter=a.meter;
      for(const action of actions)touch(action);
      const damage=[];
      let last=hp;
      for(let i=0;i<160;i++){
        step(1/60);
        if(b.health!==last){damage.push(last-b.health);last=b.health;}
      }
      return [damage,a.meter-meter,a.action,a.queue.length];
    }
    // Start empty so the 100-point cap doesn't hide the gains from later strings.
    a.meter=0;
    const kicks=string(1.63,['kick','kick','kick','kick']);
    const mixed=string(1.63,['kick','punch','kick']);
    const finish=string(1.2,['punch','punch','kick']);
    p.position.x=-.55;c.position.x=.55;
    key('s',true);tap('k');key('s',false);
    step(.98);
    const prone=[b.health,b.action];
    tap('k');
    step(.55);
    const floor=b.health;
    for(let i=0;i<90&&b.action!=='getUp';i++)step(1/60);
    const wake=b.action;
    tap('k');
    step(.52);
    const contact=[b.health,b.action,a.meter];
    step(.8);
    a.meter=0;
    b.blocking=true;
    const blocked=string(1.15,['punch','kick','kick']);
    b.blocking=false;
    const miss=string(5,['punch','punch','kick']);
    return {kicks,mixed,finish,prone,floor,wake,contact,blocked,miss};
  });
  expect(result.kicks).toEqual([[8,8,8],30,'idle',0]);
  expect(result.mixed).toEqual([[8,5,8],27,'idle',0]);
  expect(result.finish).toEqual([[5,5,8],25,'idle',0]);
  expect(result.prone).toEqual([29,'swept']);
  expect(result.floor).toBe(29);
  expect(result.wake).toBe('getUp');
  expect(result.contact).toEqual([21,'hit',100]);
  expect(result.blocked).toEqual([[],0,'idle',0]);
  expect(result.miss).toEqual([[],0,'idle',0]);
});

test('Easy and Normal can guard and chain a punish, with more time to react on Easy',async({page})=>{
  test.setTimeout(120000);
  await loadFight(page);
  await page.locator('#start-button').click();
  for(const mode of ['easy','normal']){
    await page.locator('[data-difficulty='+mode+']').click();
    await page.evaluate(()=>testFight.startMatch());
    const result=await page.evaluate(()=>{
      const {step,round,setAction}=testFight;
      const {player:p,cpu:c}=window.__SCOTTISH_SHOWDOWN__.fighters;
      const b=c.userData;
      const opener=b.aiThink;
      round.intro=0;
      p.position.x=-.56;c.position.x=.56;
      const random=Math.random;
      try{
        Math.random=()=>.32;
        b.aiThink=0;
        setAction(p,'kick');
        step(1/60);
        const guard=b.blocking;
        for(let i=0;i<60&&b.action==='idle';i++)step(1/60);
        return {opener,guard,hp:b.health,action:b.action,links:b.queue.length};
      }finally{Math.random=random;}
    });
    expect(result).toEqual({opener:mode==='easy'?.4:.23,guard:true,hp:100,action:'punch',links:2});
    await page.keyboard.press('Escape');
    await page.locator('#quit-button').click();
  }
});

test('Recess freezes play, preserves settings and returns from controls without resuming',async({page})=>{
  test.setTimeout(90000);
  await loadFight(page);
  await page.evaluate(()=>testFight.startMatch());
  await page.evaluate(()=>testFight.step(2.25));
  const clock=()=>page.evaluate(()=>window.__SCOTTISH_SHOWDOWN__.match.clock);
  const time=await clock();
  await page.locator('#pause-button').click();
  await expect(page.locator('#resume-button')).toBeFocused();
  await page.locator('#sound-button').click();
  await expect(page.locator('#sound-button')).toHaveAttribute('aria-pressed','false');
  const width=()=>page.locator('#game-canvas').evaluate(canvas=>canvas.width);
  const original=await width();
  await page.locator('#graphics-button').click();
  expect(await width()).toBeLessThan(original);
  await page.locator('#pause-help').click();
  await expect(page.locator('#help-overlay')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause-help')).toBeFocused();
  await page.keyboard.press('j');
  await page.evaluate(()=>testFight.step(.5));
  expect(await clock()).toBe(time);
  await page.locator('#resume-button').click();
  await page.evaluate(()=>testFight.step(.25));
  expect(await clock()).toBeLessThan(time);
  await page.keyboard.press('Escape');
  await expect(page.locator('#sound-button')).toContainText('Off');
  await expect(page.locator('#graphics-button')).toContainText('Smooth');
  await page.locator('#graphics-button').click();
  expect(await width()).toBe(original);
  await page.locator('#sound-button').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause-overlay')).toBeHidden();
  await expect(page.locator('#fight-hud')).not.toHaveAttribute('inert','');
});

test('a final-round loss shows the verdict and prints the actual winner and score',async({page})=>{
  test.setTimeout(90000);
  await loadFight(page);
  await page.locator('#start-button').click();
  await page.locator('[data-difficulty=normal]').click();
  await page.evaluate(()=>testFight.startMatch());
  await page.evaluate(()=>{
    const {step,round}=testFight;
    const {player,cpu}=window.__SCOTTISH_SHOWDOWN__.fighters;
    for(const loser of [cpu,player]){
      step(2.15);
      loser.userData.health=0;
      step(2.8);
    }
    step(2.15);
    player.userData.health=40;
    round.seconds=.01;
    step(3.2);
  });
  await expect(page.locator('#combat-banner')).toHaveText('YOU LOSE');
  await page.keyboard.press('Escape');
  await page.evaluate(()=>testFight.step(1.25));
  await expect(page.locator('#result-title')).toHaveText('YOU LOSE');
  await expect(page.locator('#result-headline')).toHaveText('BODYBUILDER WINS THE DECIDER!');
  await expect(page.locator('#result-portrait')).toHaveAttribute('src',/sahil\.webp$/);
  await expect(page.locator('#result-player-score')).toHaveText('1');
  await expect(page.locator('#result-cpu-score')).toHaveText('2');
  await expect(page.locator('#result-kicker')).toHaveText('Time up');
  await expect(page.locator('#result-cpu-label')).toHaveText('CPU · normal');
  await expect(page.locator('#fight-hud')).toBeHidden();
  for(const [width,height] of [[1280,568],[390,844],[768,1024],[640,360]]){
    await page.setViewportSize({width,height});
    for(const selector of ['.newspaper','#result-title','#rematch-button','#result-select-button']){
      await expect(page.locator(selector)).toBeInViewport({ratio:.99});
    }
  }
  await page.locator('#result-select-button').click();
  await expect(page.locator('#select-screen')).toBeVisible();
});

test('Hard chains hits, punishes a held guard and spends full Shakti as soon as legal',async({page})=>{
  test.setTimeout(90000);
  await loadFight(page);
  await page.locator('#start-button').click();
  await page.locator('[data-difficulty=hard]').click();
  await page.evaluate(()=>testFight.startMatch());
  const result=await page.evaluate(()=>{
    const {step}=testFight;
    const game=window.__SCOTTISH_SHOWDOWN__;
    const {player:p,cpu:c}=game.fighters;
    const a=p.userData,b=c.userData;
    Math.random=()=>.34;
    const ready=condition=>{
      for(let i=0;i<720;i++){
        if(condition())return;
        step(1/60);
      }
      throw Error('Stalled at '+JSON.stringify([game.animation,game.match]));
    };
    const place=()=>{p.position.x=-.55;c.position.x=.55;};
    place();
    const actions=[],hp=[],initialMeter=b.meter;
    for(let i=0;i<220 && a.action!=='knockdown';i++){
      step(1/60);
      if(b.action!=='idle'&&actions.at(-1)!==b.action)actions.push(b.action);
      if(hp.at(-1)!==a.health)hp.push(a.health);
    }
    const combo=[actions,hp,b.meter-initialMeter];
    b.meter=100;b.aiThink=1000;
    step(.95);
    const waiting=[b.meter,game.superSequence];
    p.position.x=-5.75;c.position.x=5.75;
    ready(()=>a.action==='idle');
    step(1/60);
    const cast=[game.superSequence?.key,b.meter,game.match.ready];
    ready(()=>!game.superSequence);
    ready(()=>a.action==='idle');
    place();
    dispatchEvent(new KeyboardEvent('keydown',{key:'Shift'}));
    b.aiThink=0;
    step(.24);
    const after=[a.health,b.meter],guard=[b.action,a.action];
    dispatchEvent(new KeyboardEvent('keyup',{key:'Shift'}));
    b.aiThink=1000;
    ready(()=>a.action==='idle'&&b.action==='idle');
    // If the jab fills the meter, cancel the queued cross and uppercut.
    place();
    b.meter=93;b.aiThink=0;
    ready(()=>b.meter===100);
    const full=[b.action,b.queue.length];
    ready(()=>!!game.superSequence);
    return {initialMeter,combo,waiting,cast,after,guard,full,next:[a.health,b.meter,b.action]};
  });
  expect(result.initialMeter).toBe(50);
  expect(result.combo).toEqual([['punch','cross','uppercut'],[100,95,90,80],26]);
  expect(result.waiting).toEqual([100,null]);
  expect(result.cast).toEqual(['sahil',0,false]);
  expect(result.after).toEqual([40,0]);
  expect(result.guard).toEqual(['throw','thrown']);
  expect(result.full).toEqual(['punch',0]);
  expect(result.next).toEqual([23,0,'super']);
});

test('round cues, combos, jump contacts, rival supers and sudden death',async({page})=>{
  test.setTimeout(120000);
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await loadFight(page);
  await page.evaluate(()=>{
    const start=AudioBufferSourceNode.prototype.start;
    window.calls=[];
    AudioBufferSourceNode.prototype.start=function(...args){
      const name=testFight.callName(this.buffer);
      if(name)window.calls.push([name,document.getElementById('combat-banner').textContent]);
      return start.apply(this,args);
    };
  });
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
    step(8.53);
    r.unlocked=[g.match.ready,p.position.x<-.54,a.queue.length];
    step(.35);
    // The default rival can land the collapse across the whole court.
    p.position.x=-5.75;c.position.x=5.75;
    const beforeDistant=a.health;
    b.meter=100;
    // Easy also uses a full meter, even with a long think delay.
    step(9.10);
    r.distant=[beforeDistant-a.health,b.meter,g.match.ready];
    a.health=100; // Start the jump and timeout scenario with a fresh life bar.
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
    r.signs=[g.audience.signs];
    step(1.3);r.winner=banner();
    step(1.3);r.cues.push(banner());
    r.signs.push(g.audience.signs);
    step(2.25);
    a.health=0;
    step(.2);r.cues.push(banner());
    r.signs.push(g.audience.signs);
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
  expect(result.lock).toEqual(['sahil',false,100,80,0,true]);
  expect(result.unlocked).toEqual([true,true,0]);
  expect(result.distant).toEqual([40,0,true]);
  expect(result.rise).toBeGreaterThan(.65);
  expect(result.air[0]).toBe('airKick');
  expect(result.air[1]).toBeLessThan(1.4);
  expect(result.airHit).toEqual(['knockdown',72]);
  expect(result.land).toEqual([0,'grounded','idle']);
  expect(result.cues).toEqual(['ROUND 1','FIGHT!','TIME UP!','ROUND 2','GHEE KHATAM!','FINAL ROUND']);
  expect(result.winner).toBe('KESARI KING WINS!');
  expect(result.signs).toEqual([['KESARI KING'],['SS','GO!','FIGHT!'],['BODYBUILDER']]);
  // The first round times out and sudden death ends on points. Only round 2 is a KO.
  expect(await page.evaluate(()=>window.calls)).toEqual([
    ['round-1','ROUND 1'],['fight','FIGHT!'],
    ['round-2','ROUND 2'],['fight','FIGHT!'],['ghee-khatam','GHEE KHATAM!'],
    ['final-round','FINAL ROUND'],['fight','FIGHT!']
  ]);
  expect(result.tie).toEqual([true,1,1]);
  expect(result.result).toEqual([2,1,true]);
});

test('Gud Meteor and Kesari King hit across the entire arena and finish before KO',async({page})=>{
  test.setTimeout(120000);
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await loadFight(page);
  await page.locator('#start-button').click();
  await page.locator('[data-picker=cpu]').click();
  await page.locator('#cpu-grid .roster-card').filter({hasText:'Dahi chura king'}).click();
  await expect(page.locator('#cpu-preview')).toContainText('GUD METEOR');
  await page.evaluate(()=>testFight.startMatch());
  const results=await page.evaluate(()=>{
    const {step,setAction,scene}=testFight;
    const g=window.__SCOTTISH_SHOWDOWN__,{player,cpu}=g.fighters;
    cpu.userData.aiThink=1e6;
    step(2.25);
    function cast(gap,guard,hp=100,reverse=false){
      const owner=reverse?player:cpu,rival=reverse?cpu:player;
      const v=rival.userData,a=owner.userData;
      v.health=hp;v.blocking=guard;a.meter=100;
      player.position.x=-5.75;cpu.position.x=player.position.x+gap;
      const time=g.match.clock;
      if(!setAction(owner,'super'))throw Error('Super did not start');
      if(v.blocking)throw Error('Guard survived a super');
      const phases=[],damage=[],heights=[];
      const prop=scene.getObjectByName('Gud • jaggery block');
      let last=hp,frames=0;
      const strip=document.getElementById('signature-banner');
      const title=strip.querySelector('b').textContent;
      for(;frames<640&&g.superSequence;frames++){
        if(frames===30||frames===91){
          if(strip.classList.contains('hidden'))throw Error('Banner cut short');
        }
        if(frames===99&&!strip.classList.contains('hidden'))throw Error('Banner overran hold');
        const {phase,elapsed}=g.superSequence;
        if(!reverse&&gap===11.5&&elapsed<2.55&&rival.position.y>0){
          throw Error('Lift started before the whirlwind arrived');
        }
        if(phase!==phases.at(-1))phases.push(phase);
        if(frames===75){
          for(const key of ['Shift','w','j','l','Escape'])window.dispatchEvent(new KeyboardEvent('keydown',{key}));
          document.querySelector('[data-action=kick]').dispatchEvent(new PointerEvent('pointerdown'));
        }
        if(g.match.ready||g.input.paused||g.input.keys.length||g.match.clock!==time||
           g.match.roundCpu||player.position.x!==-5.75)throw Error('Cinematic lock failed at '+elapsed);
        heights.push(rival.position.y);
        if(v.health!==last){
          last=v.health;
          damage.push([phase,elapsed,last]);
          if(!reverse&&(!prop.visible||prop.parent.position.x!==rival.position.x))throw Error('Meteor off target');
        }
        step(1/60);
      }
      const peaks=heights.filter((h,i)=>h>.93&&h>heights[i-1]&&h>=heights[i+1]);
      const end={action:v.action,ko:g.match.roundCpu,ground:rival.position.y,
        spent:a.meter===0,cleared:!g.superSequence&&!scene.getObjectByName('Gud Meteor')};
      step(1);
      return {peaks:peaks.length,phases,damage,end,after:v.action,title,seconds:frames/60};
    }
    return [cast(1.21,true),cast(11.5,true),cast(11.5,false),cast(11.5,true,100,true),cast(11.5,false,40)];
  });
  expect(errors).toEqual([]);
  const [close,guard,far,king,ko]=results;
  for(const r of results){
    if(r!==king)expect(r.phases).toEqual(['summon','whirlwind','meteor','drop','impact','recover']);
    expect(r.end).toMatchObject({ground:0,spent:true,cleared:true});
    expect(r.seconds).toBeGreaterThan(9.7);
    expect(r.seconds).toBeLessThan(9.95);
    expect(r.damage).toHaveLength(1);
    expect(r.damage[0][1]).toBeCloseTo(7.3,1);
  }
  expect(close.peaks).toBe(3);
  expect(close.damage[0][2]).toBe(60);
  expect(close.end.action).toBe('getUp');
  expect(close.after).toBe('idle');
  expect(guard.peaks).toBe(3);
  expect(guard.damage[0][2]).toBe(60);
  expect(far.peaks).toBe(3);
  expect(far.damage[0][2]).toBe(60);
  expect(far.title).toBe('GUD METEOR!');
  expect(king.title).toBe('BOLO ZUBAAN KESARI!');
  expect(king.damage[0][2]).toBe(60);
  expect(ko.damage[0][2]).toBe(0);
  expect(ko.end.ko).toBe(1);
  expect(ko.after).toBe('churaToss');
});

test('Sanjay traces the rig, fires two eye beams and releases the round after the launch',async({page})=>{
  test.setTimeout(120000);
  let loads=0,anthemLoads=0;
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',r=>{
    if(r.url().includes('Mbapu-rigged.glb'))loads++;
    if(r.url().includes('sanjay-world-cup.mp3'))anthemLoads++;
  });
  await loadFight(page);
  await page.locator('#start-button').click();
  await page.locator('#player-grid .roster-card').filter({hasText:'BAPUU FAN'}).click();
  await expect(page.locator('#player-preview')).toContainText('REANIMATION JUTSU');
  await page.evaluate(()=>testFight.startMatch());
  const result=await page.evaluate(()=>{
    const {step,scene}=testFight;
    const g=window.__SCOTTISH_SHOWDOWN__,{player:p,cpu:q}=g.fighters;
    const a=p.userData,b=q.userData;
    b.aiThink=1e5;step(2.23);
    // Observe the actual decoded clip and start cue, ignoring short effects.
    const startSource=AudioBufferSourceNode.prototype.start;
    const starts=[];
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.duration>8)starts.push([this.buffer.duration,g.superSequence?.elapsed]);
      return startSource.apply(this,args);
    };
    const lights=()=>scene.children.filter(o=>o.isLight).map(o=>[o.intensity,o.color.getHex()]);
    const start=lights(),fog=scene.fog.color.getHex();
    const strip=document.getElementById('signature-banner');
    const press=key=>{
      for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{key}));
    };
    let cache;
    function cast(x,y,shield,hp){
      p.position.x=x;q.position.x=y;
      b.blocking=shield;b.health=hp;a.meter=100;
      const now=g.match.clock;
      press('l');
      const rig=scene.getObjectByName('Bapu • registered sketch and skin');
      const skin=rig.getObjectByProperty('isSkinnedMesh',true);
      const plane=scene.getObjectByName('Bapu • chalk tracing');
      if(cache&&cache!==skin)throw Error('Rebuilt the summon');
      const priorMapVersion=plane.material.map.version;
      cache=skin;
      const ticks=[],phases=[],cones=[];
      let old=hp,frames=0,peak=0,beams=false;
      for(;frames<555&&g.superSequence;frames++){
        const {phase,elapsed}=g.superSequence;
        if(phase!==phases.at(-1))phases.push(phase);
        if(frames===1&&plane.material.map.version===priorMapVersion)
          throw Error('Cleared tracing was not marked for upload');
        if(frames===38){
          if(strip.querySelector('b').textContent!=='REANIMATION JUTSU!'||strip.classList.contains('hidden')||g.animation.player!=='bapuCast')throw Error('Missing cut-in');
          for(const k of ['d','j','l','Escape','Shift'])press(k);
        }
        if(frames===83&&!strip.classList.contains('hidden'))throw Error('Banner overran 1.3s');
        if(frames===228){
          if(!plane.visible||rig.children[0].visible||lights()[1][0]>=start[1][0])throw Error('Missing storm or tracing');
          const map=plane.material.map.image;
          const pixels=map.getContext('2d').getImageData(0,0,map.width,map.height).data;
          let ink=0;
          for(let i=3;i<pixels.length;i+=4)if(pixels[i])ink++;
          if(ink<6000)throw Error('Empty tracing');
          scene.getObjectByName('Bapu • air sketch').traverse(o=>{if(o.isSpotLight)cones.push(o.intensity);});
        }
        if(frames===296&&(!plane.visible||!rig.children[0].visible||!skin.material.opacity))throw Error('No crossfade');
        if(frames===368){
          const [one,two]=[1,2].map(i=>scene.getObjectByName('Bapu • beam '+i));
          const lens=o=>o.position.clone().sub(o.position.clone().set(0,o.scale.y/2,0).applyQuaternion(o.quaternion));
          const head=skin.skeleton.getBoneByName('Head');
          const source=head.getWorldPosition(head.position.clone());
          beams=one.visible&&two.visible&&one.quaternion.angleTo(two.quaternion)<.001&&
            lens(one).distanceTo(lens(two))>.06&&[one,two].every(o=>lens(o).distanceTo(source)<.22);
        }
        peak=Math.max(peak,q.position.y);
        if(old!==b.health){old=b.health;ticks.push([elapsed,old]);}
        if(g.match.clock!==now||g.match.roundPlayer||g.input.paused||g.input.keys.length||g.match.ready)
          throw Error('Cinematic lock failed at '+elapsed);
        step(1/60);
      }
      if(JSON.stringify(lights())!==JSON.stringify(start)||scene.fog.color.getHex()!==fog||
        scene.getObjectByName('Bapu • air sketch')||document.body.classList.contains('cinematic')||
        document.querySelector('#pause-button').disabled||document.querySelector('#touch-controls').inert)
        throw Error('Leaked cinematic state');
      const end={phases,ticks,beams,peak,spot:cones[0],time:frames/60,ready:g.match.ready,
        health:b.health,meter:a.meter,ko:g.match.roundPlayer,x:q.position.x,y:q.position.y,action:b.action};
      step(.32);
      return end;
    }
    return {casts:[cast(-.5,.5,false,100),cast(5.75,-5.75,true,100),cast(-5.75,-4.76,false,9)],starts};
  });
  expect(loads).toBe(1);
  expect(anthemLoads).toBe(1);
  expect(result.starts).toHaveLength(3);
  for(const [duration,elapsed] of result.starts){
    expect(duration).toBeCloseTo(8.63,1);
    expect(elapsed).toBeCloseTo(.05,2);
  }
  expect(errors).toEqual([]);
  const [clean,guard,ko]=result.casts;
  for(const r of result.casts){
    expect(r.phases).toEqual(['sketch','storm','materialize','charge','laser','impact','recover']);
    expect(r.time).toBeGreaterThanOrEqual(8.8);
    expect(r.time).toBeLessThan(9);
    expect(r.beams).toBe(true);
    expect(r.spot).toBeGreaterThan(0);
    expect(r.meter).toBe(0);
    expect(r.y).toBe(0);
  }
  expect(clean.ticks.map(t=>t[1])).toEqual([96,92,88,84,60]);
  [5.8,6.1,6.4,6.7,7].forEach((t,i)=>expect(clean.ticks[i][0]).toBeCloseTo(t,1));
  expect(clean.peak).toBeGreaterThan(1);
  expect(clean.x).toBeGreaterThan(4);
  expect(clean).toMatchObject({ready:true,action:'idle'});
  expect(guard).toMatchObject({ready:true,health:60,ticks:clean.ticks});
  expect(guard.peak).toBeGreaterThan(1);
  expect(ko).toMatchObject({ready:false,health:0,ko:1,action:'knockdown'});
});

test('Bihu snares across the court, shocks six times and restores the match on exit, guard and KO',async({page})=>{
  test.setTimeout(120000);
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await loadFight(page);
  await page.locator('#start-button').click();
  await page.locator('#player-grid .roster-card').filter({hasText:'BHUBHU'}).click();
  await expect(page.locator('#player-preview')).toContainText('ARDUINO KA JHATKA');
  await page.evaluate(()=>testFight.startMatch());
  const results=await page.evaluate(async()=>{
    const {step,scene,startMatch,setAction}=testFight;
    const g=window.__SCOTTISH_SHOWDOWN__,strip=document.getElementById('signature-banner');
    const lights=scene.children.filter(o=>o.isLight).map(o=>[o,o.intensity]);
    const press=key=>{
      for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{key}));
    };
    let kit;
    async function cast(x,y,guard,hp,interrupt=false){
      const {player,cpu}=g.fighters,a=player.userData,b=cpu.userData;
      b.aiThink=1e5;step(.05+g.match.intro);
      const original=new Map();
      b.body.traverse(mesh=>{if(mesh.isMesh)original.set(mesh,mesh.material);});
      const restored=()=>[...original].every(([mesh,mat])=>mesh.material===mat);
      const shocked=()=>[...original].every(([mesh,mat])=>mesh.material!==mat&&mesh.material.wireframe);
      const clock=g.match.clock;
      player.position.x=x;cpu.position.x=y;
      b.health=hp;b.blocking=guard;a.meter=99;
      if(setAction(player,'super'))throw Error('Super without full meter');
      a.meter=100;press(' ');
      const board=scene.getObjectByName('Arduino Uno');
      if(!board||kit&&kit!==board)throw Error('Missing or rebuilt board');
      kit=board;
      const phases=[],damage=[],times=[];
      let peak=0,prev=hp,frames=0,swaps=0,xray=false;
      for(;frames<550&&g.superSequence;frames++){
        const {phase,elapsed}=g.superSequence;
        if(phase!==phases.at(-1))phases.push(phase);
        if(frames===39){
          if(strip.querySelector('b').textContent!=='ARDUINO KA JHATKA!'||
            strip.classList.contains('hidden')||g.animation.player!=='bihuCast')throw Error('Missing Bihu cut-in');
          for(const k of ['l','d','j','Escape','w','Shift'])press(k);
          document.querySelector('[data-action=kick]').dispatchEvent(new PointerEvent('pointerdown'));
        }
        if(frames===80&&!strip.classList.contains('hidden'))throw Error('Late banner');
        if(frames===232){
          if(!scene.getObjectByName('Arduino IDE').visible)throw Error('No upload');
          for(let i=1;i<=6;i++){
            const lead=scene.getObjectByName('Jumper '+i);
            const xs=lead.geometry.attributes.position;
            if(!lead.visible||Math.abs(xs.getX(xs.count-1)-cpu.position.x)>.94)
              throw Error('Unattached lead '+i);
          }
        }
        if(phase==='shock'){
          if(!scene.getObjectByName('Jhatka discharge').visible)throw Error('No electricity');
          if(b.action!=='hit')throw Error('Snare released early');
          if(shocked()!==xray){swaps++;xray=!xray;}
          if(interrupt&&xray){
            await startMatch();
            if(!restored())throw Error('Rematch left a wireframe on the original model');
            break;
          }
        }else if(!restored())throw Error('Shock outside the discharge');
        if(g.match.ready||g.input.paused||g.input.keys.length||g.match.clock!==clock||g.match.roundPlayer)
          throw Error('Lost input or round lock at '+elapsed);
        if(b.health!==prev){damage.push(b.health);times.push(elapsed);prev=b.health;}
        peak=Math.max(peak,cpu.position.y);
        step(1/60);
      }
      if(!restored()||lights.some(([o,n])=>o.intensity!==n)||scene.getObjectByName('Arduino Ka Jhatka')||
        document.body.classList.contains('cinematic')||document.querySelector('#pause-button').disabled||
        document.querySelector('#touch-controls').inert||g.superSequence)throw Error('Leaked Jhatka effects');
      return {phases,damage,times,peak,swaps,frames,ready:g.match.ready,action:b.action,ko:g.match.roundPlayer,meter:a.meter};
    }
    await cast(-1,1,false,100,true);
    return [await cast(-.6,.6,false,100),await cast(5.75,-5.75,true,100),await cast(-5.75,5.75,false,7)];
  });
  expect(errors).toEqual([]);
  const [clean,guard,ko]=results;
  for(const r of results){
    expect(r.phases).toEqual(['connect','snare','upload','shock','overload','recover']);
    expect(r.frames/60).toBeGreaterThanOrEqual(8.8);
    expect(r.frames/60).toBeLessThan(9);
    expect(r.swaps).toBeGreaterThan(14);
    expect(r.meter).toBe(0);
  }
  expect(clean.damage).toEqual([97,94,91,88,85,82,60]);
  clean.times.forEach((at,i)=>expect(at).toBeCloseTo(5.2+.3*i,1));
  expect(clean.peak).toBeGreaterThan(1);
  expect(clean).toMatchObject({ready:true,action:'idle'});
  expect(guard).toMatchObject({damage:clean.damage,ready:true});
  expect(guard.peak).toBeGreaterThan(1);
  expect(ko).toMatchObject({damage:[4,1,0],action:'knockdown',ready:false,ko:1});
});

test('CPU Bihu targets a jumper at custom speed and releases reduced-motion effects on page exit',async({page})=>{
  test.setTimeout(90000);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route(url=>url.pathname==='/src/jhatka.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replace(/SUPER_SPEED_SCALE\s*=\s*[\d.]+/,'SUPER_SPEED_SCALE=1.25')});
  });
  await loadFight(page);
  await page.locator('#start-button').click();
  await page.locator('[data-picker=cpu]').click();
  await page.locator('#cpu-grid .roster-card').filter({hasText:'BHUBHU'}).click();
  await page.evaluate(()=>testFight.startMatch());
  const result=await page.evaluate(()=>{
    const {step,scene,setAction}=testFight;
    const g=window.__SCOTTISH_SHOWDOWN__,{player:p,cpu:q}=g.fighters;
    const mesh=p.userData.targetSkin,original=mesh.material;
    const rim=scene.children.find(node=>node.isPointLight);
    const light=()=>[rim.color.getHex(),rim.intensity,...rim.position.toArray()];
    const before=light();
    q.userData.aiThink=1e6;
    step(2.2);
    p.position.x=-5.75;q.position.x=5.75;
    for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{key:'w'}));
    step(.25);
    const airborne=p.position.y>0;
    q.userData.meter=100;setAction(q,'super');
    step(4.2);
    const steady=mesh.material;
    for(let i=0;i<76;i++){
      if(!steady.wireframe||mesh.material!==steady)throw Error('Reduced motion flickered');
      step(1/60);
    }
    step(1.72);
    const completed=g.match.ready&&mesh.material===original&&p.userData.action==='idle';
    q.userData.meter=100;setAction(q,'super');
    step(4.37);
    const active=mesh.material.wireframe;
    window.dispatchEvent(new PageTransitionEvent('pagehide'));
    return {before,after:light(),airborne,completed,active,hp:p.userData.health,
      released:g.match.ready&&mesh.material===original&&!scene.getObjectByName('Arduino Ka Jhatka')};
  });
  expect(result.before).toEqual(result.after);
  expect(result).toMatchObject({airborne:true,completed:true,active:true,released:true,hp:57});
});

test('Geet seals the campus, lands ten pulses and shatters it before KO or recovery',async({page})=>{
  test.setTimeout(120000);
  const errors=[];
  page.on('pageerror',err=>errors.push(String(err)));
  await loadFight(page);
  await page.locator('#start-button').click();
  await page.locator('#player-grid .roster-card').filter({hasText:'DIRECTOR BABU'}).click();
  await expect(page.locator('#player-preview')).toContainText('DOMAIN EXPANSION: MALEVOLENT CAMPUS');
  await page.evaluate(()=>testFight.startMatch());
  const result=await page.evaluate(async()=>{
    const {scene,stageGroup,step,camera,setAction,startMatch}=testFight;
    const g=window.__SCOTTISH_SHOWDOWN__,banner=document.getElementById('signature-banner');
    const sky=scene.background,order=stageGroup.renderOrder;
    const lighting=()=>JSON.stringify([scene.fog.color.getHex(),scene.children.filter(o=>o.isLight)
      .map(o=>[o.intensity,o.color.getHex(),...o.position.toArray()])]);
    const normal=lighting();
    let pool;
    async function cast(x,y,guard,hp,exit){
      const {player:p,cpu:q}=g.fighters;
      const a=p.userData,b=q.userData;
      b.aiThink=1e6;
      step(g.match.intro+.08);
      p.position.x=x;q.position.x=y;
      const clock=g.match.clock;
      a.meter=99;b.health=hp;b.blocking=guard;
      if(setAction(p,'super'))throw Error('Cast without a full meter');
      a.meter=100;
      if(!setAction(p,'super'))throw Error('Activation failed');
      const domain=scene.getObjectByName('Malevolent Campus');
      if(!domain||pool&&domain!==pool)throw Error('Domain kit missing or rebuilt');
      pool=domain;
      const find=name=>domain.getObjectByName('Campus • '+name);
      const school=domain.getObjectByName('Scottish • midnight gate');
      const phases=[],health=[],times=[];
      let peak=0,last=hp,frames=0,blades=false,shards=false,cross=false;
      for(;g.superSequence&&frames<555;frames++){
        const {phase,elapsed}=g.superSequence;
        if(phase!==phases.at(-1))phases.push(phase);
        if(frames===42){
          if(g.animation.player!=='campusCast'||banner.classList.contains('hidden')||
             banner.querySelector('b').textContent!=='DOMAIN EXPANSION: MALEVOLENT CAMPUS')throw Error('Wrong banner or pose');
          for(const key of ['d','w','j','Shift','Escape','l','?'])window.dispatchEvent(new KeyboardEvent('keydown',{key}));
          document.querySelector('[data-action=kick]').dispatchEvent(new PointerEvent('pointerdown'));
        }
        if(elapsed>1.32&&!banner.classList.contains('hidden'))throw Error('Banner still visible');
        if(elapsed>2.49&&elapsed<6.8){
          if(stageGroup.visible||!find('obsidian water').visible||!find('blood moon').visible||
             !find('barrier').visible||!find('embers').isInstancedMesh)throw Error('Domain failed to close');
        }
        if(elapsed>4.72&&elapsed<6.76){
          if(!school.visible||school.position.y<-.05||!find('fractured pillars').visible)
            throw Error('School did not rise');
        }
        if(phase==='barrage'&&find('slash barrage').count>0)blades=true;
        if(phase==='cross'&&find('final X').count===2)cross=true;
        if(phase==='shatter'&&find('broken glass').count>50)shards=true;
        if(elapsed>4.83&&elapsed<7&&b.action!=='hit')throw Error('Opponent escaped hit-stun');
        if(b.health!==last){last=b.health;health.push(last);times.push(elapsed);}
        if(g.match.clock!==clock||g.match.roundPlayer||g.match.ready||g.input.paused||g.input.keys.length||
           !Number.isFinite(camera.position.length()))throw Error('Cinematic lock failed at '+elapsed);
        if(exit==='rematch'&&elapsed>4.77){await startMatch();break;}
        if(exit==='pagehide'&&shards){window.dispatchEvent(new PageTransitionEvent('pagehide'));break;}
        peak=Math.max(peak,q.position.y);
        step(1/60);
      }
      if(g.superSequence||scene.background!==sky||normal!==lighting()||!stageGroup.visible||
         stageGroup.renderOrder!==order||domain.parent||scene.getObjectByName('Malevolent Campus')||
         document.body.classList.contains('cinematic')||document.getElementById('pause-button').disabled||
         document.getElementById('touch-controls').inert||q.position.y!==0)throw Error('Domain cleanup failed on '+(exit||'finish'));
      return {phases,health,times,blades,shards,cross,peak,seconds:frames/60,
        ready:g.match.ready,action:b.action,ko:g.match.roundPlayer,meter:a.meter};
    }
    await cast(-1,1,false,100,'rematch');
    await cast(-.6,.6,false,100,'pagehide');
    return [await cast(-.52,.52,false,100),await cast(5.75,-5.75,true,100),await cast(-5.75,5.75,false,5)];
  });
  expect(errors).toEqual([]);
  const [hit,guard,ko]=result;
  for(const r of result){
    expect(r.phases).toEqual(['seal','barrier','shrine','barrage','cross','shatter','recover']);
    expect(r.seconds).toBeGreaterThanOrEqual(8.8);
    expect(r.seconds).toBeLessThan(9);
    expect(r).toMatchObject({blades:true,shards:true,cross:true,meter:0});
  }
  expect(hit.health).toEqual([98,96,94,92,90,88,86,84,82,80,60]);
  hit.times.forEach((t,i)=>expect(t).toBeCloseTo(i===10?7:4.8+.2*i,1));
  expect(hit.peak).toBeGreaterThan(1.3);
  expect(hit).toMatchObject({ready:true,action:'idle'});
  expect(guard).toMatchObject({ready:true,health:hit.health});
  expect(guard.peak).toBeGreaterThan(1.3);
  expect(ko).toMatchObject({ready:false,ko:1,health:[3,1,0],action:'knockdown'});
});

test('Sahil breaks the school over the rival and restores it after a hit, guard, KO or interruption',async({page})=>{
  test.setTimeout(120000);
  const errors=[];
  page.on('pageerror',err=>errors.push(String(err)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{
    window.screams=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.duration>8)window.screams.push({source:this,offset:args[1],stopped:false});
      return start.apply(this,args);
    };
    const stop=AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.stop=function(...args){
      const entry=window.screams.find(s=>s.source===this);
      if(entry)entry.stopped=true;
      return stop.apply(this,args);
    };
  });
  await loadFight(page);
  await page.locator('#start-button').click();
  await page.locator('#player-grid .roster-card').filter({hasText:'BODYBUILDER'}).click();
  await expect(page.locator('#player-preview')).toContainText('LEGENDARY SUPER BODYBUILDER');
  await page.locator('[data-picker=cpu]').click();
  await page.locator('#cpu-grid .roster-card').filter({hasText:'Dahi chura king'}).click();
  await page.evaluate(()=>testFight.startMatch());
  const result=await page.evaluate(async()=>{
    const {scene,step,camera,setAction,stageGroup,startMatch}=testFight;
    const g=window.__SCOTTISH_SHOWDOWN__,banner=document.getElementById('signature-banner');
    const school=stageGroup.userData.facade;
    let kit;
    async function cast(x,y,guard=false,hp=100,exit=''){
      const {player:p,cpu:q}=g.fighters;
      const a=p.userData,b=q.userData;
      b.aiThink=1e6;step(g.match.intro+.1);
      p.position.x=x;q.position.x=y;
      const snapshot=()=>JSON.stringify([p.scale.toArray(),school.map(o=>o.visible),scene.fog.color.getHex(),
        scene.children.filter(o=>o.isLight).map(o=>[o.color.getHex(),o.intensity,...o.position.toArray()]),
        a.targetSkin.skeleton.getBoneByName('LeftHand').scale.toArray(),a.sahilSkin]);
      const normal=snapshot(),clock=g.match.clock;
      b.health=hp;b.blocking=guard;
      a.meter=99;
      if(setAction(p,'super'))throw Error('Partial meter');
      a.meter=100;
      if(!setAction(p,'super'))throw Error('Cast failed');
      const root=scene.getObjectByName('Legendary Super Sahil');
      if(!root||kit&&kit!==root)throw Error('Kit missing or rebuilt');
      kit=root;
      const slab=root.getObjectByName('Sahil • falling school');
      const phases=[],losses=[],times=[];
      let peak=0,frames=0;
      for(;g.superSequence&&frames<550;frames++){
        const {elapsed,phase}=g.superSequence;
        if(phase!==phases.at(-1))phases.push(phase);
        if(frames===45){
          if(banner.classList.contains('hidden')||banner.querySelector('b').textContent!=='LEGENDARY SUPER BODYBUILDER!'||
             g.animation.player!=='sahilCast')throw Error('Wrong cut-in');
          for(const key of ['l','j','w','Shift','Escape','d'])window.dispatchEvent(new KeyboardEvent('keydown',{key}));
        }
        if(elapsed>1.31&&!banner.classList.contains('hidden'))throw Error('Late banner');
        if(elapsed>3.4&&elapsed<7){
          if(p.scale.x!==1.28||!root.getObjectByName('Sahil • ground wave').visible||
             !a.sahilSkin.uAura.value||Math.abs(a.groundContact.correctedMinY)>.001)throw Error('Missing power-up');
          if(q.position.x!==y)throw Error('Rival moved before contact');
        }
        if(elapsed>4.62&&elapsed<7){
          if(!slab.visible||slab.position.x!==y||school[0].visible||!root.getObjectByName('Sahil • fractured school').visible)
            throw Error('Wrong facade section');
          if(exit==='rematch'){await startMatch();break;}
          if(exit==='pagehide'){window.dispatchEvent(new PageTransitionEvent('pagehide'));break;}
        }
        if(phase==='barrage'&&elapsed>5.42&&elapsed<6.98&&b.action!=='hit')throw Error('Escaped stun');
        if(phase==='crush'&&elapsed<7.04&&Math.abs(slab.position.z-q.position.z)>.01)throw Error('Slab missed lane');
        if(g.match.clock!==clock||g.match.ready||g.input.keys.length||g.input.paused||
          !Number.isFinite(camera.position.length()))throw Error('Lost cinematic lock');
        peak=Math.max(peak,q.position.y);
        const before=b.health;step(1/60);
        if(before!==b.health){losses.push(before-b.health);times.push(g.superSequence.elapsed);}
      }
      if(g.superSequence||root.parent||normal!==snapshot()||document.body.classList.contains('cinematic')||
         document.getElementById('touch-controls').inert||!banner.classList.contains('hidden'))throw Error('Cleanup failed '+exit);
      if(!window.screams.at(-1)?.stopped||window.screams.at(-1).offset!==1)throw Error('Audio lifecycle');
      return {phases,losses,times,peak,frames,action:b.action,meter:a.meter,ready:g.match.ready,ko:g.match.roundPlayer};
    }
    await cast(-1,1,false,100,'rematch');
    await cast(-5.75,5.75,false,100,'pagehide');
    return [await cast(-.54,.54),await cast(5.75,-5.75,true),await cast(-5.75,5.75,false,7)];
  });
  expect(errors).toEqual([]);
  const [clean,guard,ko]=result;
  expect(clean.phases).toEqual(['brace','transform','roar','fracture','barrage','crush','recover']);
  expect(clean).toMatchObject({losses:[3,3,3,3,3,3,22],meter:0,action:'idle',ready:true});
  expect(clean.peak).toBeGreaterThan(1.3);
  expect(clean.frames/60).toBeCloseTo(8.9,1);
  clean.times.forEach((t,i)=>expect(t).toBeCloseTo(i===6?7:5.4+.28*i,1));
  expect(guard).toMatchObject({losses:clean.losses,meter:0,ready:true});
  expect(guard.peak).toBeGreaterThan(1.3);
  expect(ko).toMatchObject({losses:[3,3,1],ko:1,ready:false,action:'knockdown'});
});

test('CPU Sahil still lands the slab with a missing recording, reduced motion and a faster clock',async({page})=>{
  test.setTimeout(90000);
  await page.emulateMedia({reducedMotion:'reduce'});
  const errors=[];
  let fallback=false;
  page.on('pageerror',err=>errors.push(String(err)));
  page.on('console',msg=>{if(msg.text().includes('Using built-in super effect for ./assets/audio/sahil-scream.mp3'))fallback=true;});
  await page.route('**/assets/audio/sahil-scream.mp3',route=>route.fulfill({status:404,body:''}));
  await page.route(url=>url.pathname==='/src/sahil.js',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replace(/SUPER_SPEED_SCALE\s*=\s*[\d.]+/,'SUPER_SPEED_SCALE=1.25')});
  });
  await loadFight(page);
  await page.locator('#start-button').click();
  await page.evaluate(()=>testFight.startMatch());
  const result=await page.evaluate(()=>{
    const {setAction,step,scene,stageGroup}=testFight;
    const g=window.__SCOTTISH_SHOWDOWN__,{player:p,cpu:q}=g.fighters;
    q.userData.aiThink=1e6;
    step(g.match.intro+.15);
    p.position.x=-5.75;q.position.x=5.75;
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'w'}));
    step(.3);
    const y=p.position.y;
    q.userData.meter=100;
    if(!setAction(q,'super'))throw Error('CPU failed to start');
    step(4.2);
    const slab=scene.getObjectByName('Sahil • falling school');
    const hit=slab.visible&&slab.position.x===-5.75&&!stageGroup.userData.facade[0].visible;
    step(3.04);
    return {y,hit,ready:g.match.ready,hp:p.userData.health,
      clean:q.scale.x===1&&stageGroup.userData.facade.every(o=>o.visible)&&!slab.parent.parent};
  });
  expect(errors).toEqual([]);
  expect(fallback).toBe(true);
  expect(result.y).toBeGreaterThan(.7);
  expect(result).toMatchObject({hit:true,ready:true,hp:60,clean:true});
});

for(const pair of [
  [['DIRECTOR BABU',65],['KESARI KING',101]],
  [['BODYBUILDER',65],['BAPUU FAN',65]],
  [['BHUBHU',65],['Dahi chura king',65]]
]){
  test(pair.map(([name])=>name).join(' and ')+' face the opponent through supers on either side',async({page})=>{
    test.setTimeout(120000);
    const errors=[];
    page.on('pageerror',err=>errors.push(String(err)));
    await page.addInitScript(()=>{
      const start=AudioBufferSourceNode.prototype.start;
      window.voiceLengths=[];
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.buffer?.duration>2)window.voiceLengths.push(this.buffer.duration);
        return start.apply(this,args);
      };
    });
    await loadFight(page);
    await page.locator('#start-button').click();
    await expect(page.locator('#player-grid .roster-card')).toHaveCount(6);
    await expect(page.locator('#player-grid')).not.toContainText('I.W.');
    const portraits=await page.locator('.roster-card img').evaluateAll(async images=>{
      await Promise.all(images.map(img=>img.decode()));
      return images.map(img=>[new URL(img.src).pathname,img.naturalWidth]);
    });
    expect(portraits).toHaveLength(12);
    expect(new Set(portraits.map(([url])=>url)).size).toBe(6);
    for(const [url,width] of portraits){
      expect(url).toMatch(/^\/assets\/3d\/portraits\//);
      expect(width).toBe(512);
    }
    await page.locator('#player-grid .roster-card').filter({hasText:pair[0][0]}).click();
    await page.locator('[data-picker=cpu]').click();
    await page.locator('#cpu-grid .roster-card').filter({hasText:pair[1][0]}).click();
    await page.evaluate(()=>testFight.startMatch());
    const result=await page.evaluate(()=>{
      const {step,setAction}=testFight,g=window.__SCOTTISH_SHOWDOWN__;
      const {player:p,cpu:q}=g.fighters;
      q.userData.aiThink=1e6;step(2.25);
      const casts=[];
      for(const owner of [p,q])for(const direction of [-1,1]){
        const target=owner===p?q:p;
        const rig=owner.userData.targetSkin.skeleton,head=rig.getBoneByName('Head');
        owner.position.x=-2.6*direction;target.position.x=2.6*direction;
        target.userData.health=100;target.userData.blocking=false;
        owner.userData.meter=100;
        if(!setAction(owner,'super'))throw Error('No super '+owner.userData.profile.name);
        const key=g.superSequence.key;
        const portrait=document.querySelector('#signature-banner img').src;
        const hud=document.querySelector(owner===p?'#player-face':'#cpu-face');
        if(portrait!==hud.src||portrait!==new URL(owner.userData.profile.portrait,location.href).href)
          throw Error('Wrong portrait for '+key);
        let worst=1,apex=0;
        for(let frame=0;g.superSequence&&frame<660;frame++){
          const {elapsed,duration}=g.superSequence;
          if(elapsed>.38&&elapsed<duration-.58){
            head.updateWorldMatrix(true,false);
            const m=head.matrixWorld.elements;
            const horizontal=Math.hypot(m[8],m[10]);
            if(horizontal>.08)worst=Math.min(worst,direction*m[8]/horizontal);
            if(key==='campus'&&elapsed>.61&&elapsed<1.02){
              const tip=side=>{
                const index=rig.getBoneByName(side+'HandIndex4');
                index.updateWorldMatrix(true,false);
                return index.matrixWorld.elements;
              };
              const l=tip('Left'),r=tip('Right');
              apex=Math.max(apex,Math.hypot(l[12]-r[12],l[13]-r[13],l[14]-r[14]));
              const height=l[13]-rig.getBoneByName('LeftHand').matrixWorld.elements[13];
              if(height<.13)throw Error('Index height '+height+' at '+elapsed+'s, gap '+apex);
            }
          }
          step(1/60);
        }
        casts.push({key,direction,worst,apex,hp:target.userData.health,ready:g.match.ready});
        step(1.6);
      }
      return {casts,bones:[g.characterPipeline.player.boneCount,g.characterPipeline.cpu.boneCount],voice:window.voiceLengths};
    });
    expect(errors).toEqual([]);
    expect(result.bones).toEqual(pair.map(([,count])=>count));
    for(const cast of result.casts){
      expect(cast,JSON.stringify(result.casts)).toMatchObject({hp:60,ready:true});
      expect(cast.worst,JSON.stringify(result.casts)).toBeGreaterThan(.72);
      if(cast.key==='campus')expect(cast.apex).toBeLessThan(.014);
    }
    if(pair[0][0]==='DIRECTOR BABU'){
      expect(result.voice.filter(n=>Math.abs(n-5.36)<.06)).toHaveLength(2);
      expect(result.voice.filter(n=>Math.abs(n-6.06)<.06)).toHaveLength(2);
    }
    if(pair[1][0]==='Dahi chura king'){
      expect(result.voice.filter(n=>Math.abs(n-6)<.01)).toHaveLength(2);
    }
    if(pair[0][0]==='BHUBHU'){
      expect(result.voice.filter(n=>Math.abs(n-7.628)<.01)).toHaveLength(2);
    }
  });
}
