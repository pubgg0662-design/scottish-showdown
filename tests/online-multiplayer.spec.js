const {test,expect}=require('@playwright/test');
const {PeerServer}=require('peer');
const fs=require('node:fs');

// Real PeerJS connections between isolated browser profiles. Only the signalling
// service and ICE config are local, so this test needs no external accounts.
async function openGame(browser,baseURL,port,touch,errors){
  const context=await browser.newContext({baseURL,hasTouch:touch,isMobile:touch,
    viewport:touch?{width:793,height:357}:{width:960,height:440},
    ...(touch?{userAgent:'Android Chrome Mobile ScottishShowdownAndroid'}:{})});
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(String(error)));
  const sdk=fs.readFileSync(require.resolve('peerjs/dist/peerjs.min.js'),'utf8');
  await page.route('**/peerjs.min.js',route=>route.fulfill({
    contentType:'application/javascript',body:sdk+'\n'+
      'window.Peer=class extends window.Peer {constructor(id,opts){super(id,{...opts,host:"127.0.0.1",port:'+port+',path:"/local",secure:false});}};'
  }));
  await page.route('**/src/net/iceConfig.js*',route=>route.fulfill({
    contentType:'application/javascript',body:'export async function getIceServers(){return [];}'
  }));
  // Two full software-rendered 3D arenas can starve the connection timers.
  // Exercise both real rigs, animation mixers and simulations without rasterising.
  if(!process.env.SHOWDOWN_GPU)await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace('if(live||renderRequested){','if(false){');
    await route.fulfill({response,body});
  });
  await page.goto('/index.html',{waitUntil:'domcontentloaded'});
  await page.locator('#notice-continue').click();
  await page.locator('#start-button').click();
  await page.locator('#friend-button').click();
  return page;
}

test('friends can pick, cancel, fight on both devices, pause and leave',async({browser,baseURL})=>{
  test.setTimeout(240000);
  const errors=[];
  const server=await new Promise(resolve=>PeerServer({host:'127.0.0.1',port:0,path:'/local'},resolve));
  const pages=[];
  try{
    for(const touch of [false,true])pages.push(await openGame(browser,baseURL,server.address().port,touch,errors));
    const [host,guest]=pages;
    const both=fn=>Promise.all(pages.map(pg=>fn(pg)));
    await host.locator('#create-room-button').click();
    await expect(host.locator('#room-code-view')).toBeVisible({timeout:15000});
    const code=await host.locator('#room-code').innerText();
    expect(code).toMatch(/^[A-Z0-9]{4}$/);
    await guest.locator('#room-input').fill(code.toLowerCase());
    await guest.locator('#room-input').press('Enter');
    await both(async pg=>{
      await expect(pg.locator('#ready-button')).toBeVisible({timeout:20000});
      await expect(pg.locator('#online-lobby')).toBeHidden();
      await expect(pg.locator('.match-settings')).toBeHidden();
      await expect(pg.locator('#fight-button')).toBeHidden();
    });
    const p1=host.locator('#player-grid button'),p2=guest.locator('#cpu-grid button');
    await expect(p1.nth(1)).toBeDisabled();
    await expect(p2.nth(0)).toBeDisabled();
    await host.keyboard.press('ArrowRight');
    await expect(p2.nth(2)).toBeDisabled();
    await p1.nth(4).click();
    await expect(p2.nth(4)).toBeDisabled();
    await p2.nth(0).tap();
    await both(async pg=>{
      await expect(pg.locator('#cpu-preview b')).toHaveText('KESARI KING');
      await expect(pg.locator('#player-preview b')).toHaveText('Dahi chura king');
    });
    await guest.locator('#ready-button').tap();
    await expect(host.locator('#guest-status')).toContainText('READY');
    await expect(p2.nth(1)).toBeDisabled();
    await expect(host.locator('#host-status')).toContainText('PICKING');
    await guest.locator('#ready-button').tap();
    await expect(host.locator('#guest-status')).toContainText('PICKING');
    await host.locator('#ready-button').click();
    await guest.locator('#ready-button').tap();

    const waitForFight=()=>both(pg=>pg.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.match.ready,null,{timeout:90000}));
    await waitForFight();
    await both(async pg=>{
      await expect(pg.locator('#player-name')).toHaveText('DAHI CHURA KING');
      await expect(pg.locator('#cpu-name')).toHaveText('KESARI KING');
    });
    await guest.keyboard.down('a');
    await both(pg=>pg.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.fighters.cpu.position.x < -1.12));
    await guest.keyboard.up('a');
    await guest.locator('.action-kick').tap();
    await both(pg=>pg.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.fighters.player.userData.health===92));
    await guest.locator('#pause-button').tap();
    await both(pg=>expect(pg.locator('#pause-overlay')).toBeVisible());
    const clocks=await both(pg=>pg.evaluate(()=>window.__SCOTTISH_SHOWDOWN__.match.clock));
    expect(clocks[0]).toBe(clocks[1]);
    await host.locator('#resume-button').click();
    await host.keyboard.down('d');
    await host.waitForFunction(()=>{
      const {player,cpu}=window.__SCOTTISH_SHOWDOWN__.fighters;
      return player.userData.action==='idle'&&cpu.position.x-player.position.x<1.1;
    });
    await host.keyboard.up('d');
    await host.keyboard.press('j');
    await both(pg=>pg.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.fighters.cpu.userData.health===95));
    await host.keyboard.press('Escape');
    await both(pg=>expect(pg.locator('#pause-overlay')).toBeVisible());
    // Stage two short rounds on both peers while the shared clock is stopped.
    await both(pg=>pg.evaluate(()=>{
      const {player,cpu}=window.__SCOTTISH_SHOWDOWN__.fighters;
      player.userData.health=20;
      cpu.userData.meter=100;
    }));
    await guest.locator('#resume-button').tap();
    await both(pg=>pg.waitForFunction(()=>{
      const {player,cpu}=window.__SCOTTISH_SHOWDOWN__.fighters;
      return window.__SCOTTISH_SHOWDOWN__.match.ready &&
        player.userData.action==='idle' && cpu.userData.action==='idle';
    }));
    // A real held guard on the host must not cancel a guest's super on either peer.
    await host.keyboard.down('Shift');
    await both(pg=>pg.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.fighters.player.userData.blocking));
    await guest.locator('.action-super').tap();
    await both(pg=>pg.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.superSequence?.key==='kesari'));
    await both(pg=>pg.waitForFunction(()=>{
      const m=window.__SCOTTISH_SHOWDOWN__.match;
      return m.roundNumber===2 && m.roundCpu===1 && m.ready;
    },null,{timeout:90000}));
    await host.keyboard.up('Shift');
    await host.keyboard.press('Escape');
    await both(pg=>expect(pg.locator('#pause-overlay')).toBeVisible());
    await both(pg=>pg.evaluate(()=>{window.__SCOTTISH_SHOWDOWN__.fighters.player.userData.health=0}));
    await host.locator('#resume-button').click();
    await both(pg=>expect(pg.locator('#result-overlay')).toBeVisible({timeout:35000}));
    await expect(host.locator('#result-title')).toHaveText('YOU LOSE');
    await expect(guest.locator('#result-title')).toHaveText('YOU WIN!');
    await guest.locator('#rematch-button').tap();
    await expect(host.locator('#guest-status')).toContainText('READY');
    await host.locator('#ready-button').click();
    await waitForFight();
    await host.keyboard.press('Escape');
    await both(pg=>expect(pg.locator('#pause-overlay')).toBeVisible());
    await guest.locator('#quit-button').tap();
    await both(pg=>expect(pg.locator('#online-select-view')).toBeVisible());
    await host.locator('#back-start').click();
    await both(pg=>expect(pg.locator('#friend-button')).toBeVisible({timeout:12000}));
    expect(errors).toEqual([]);
  }finally{
    await Promise.all(pages.map(pg=>pg.context().close()));
    server.close();
  }
});
