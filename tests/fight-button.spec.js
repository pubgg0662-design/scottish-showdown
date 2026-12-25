const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const CHANDRA_PUNCH_ASSET = path.join(ROOT, 'assets', '3d', 'characters', 'chandra-mohan-punch.glb');
const CHANDRA_CROSS_ASSET = path.join(ROOT, 'assets', '3d', 'characters', 'chandra-cross-animation.glb');
const CHANDRA_UPPERCUT_ASSET = path.join(ROOT, 'assets', '3d', 'characters', 'chandra-uppercut-animation.glb');
const THREE_LOCAL = path.join(ROOT, 'node_modules', 'three', 'build', 'three.module.js');

function hasLocalThree() {
  return fs.existsSync(THREE_LOCAL);
}

// Keep this outside the routed tests. Playwright disables the browser's
// HTTP cache as soon as request interception is enabled.
test('a normal refresh loads matching combat files and Kesari returns control', async ({ page }) => {
  test.setTimeout(150000);
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));
  await page.goto('/');
  await page.locator('#notice-continue').click();
  await page.waitForFunction(() => window.__SCOTTISH_SHOWDOWN_READY__);
  const combatFiles = () => page.evaluate(() => performance.getEntriesByType('resource')
    .map(entry => new URL(entry.name))
    .filter(url => url.pathname.startsWith('/src/') || url.pathname.endsWith('-combat.glb'))
    .map(url => [url.pathname, url.search]));
  const before = new Map(await combatFiles());
  await page.reload();
  await page.locator('#start-button').click();
  await page.locator('#fight-button').click();
  await page.waitForFunction(() => window.__SCOTTISH_SHOWDOWN__.match.ready);
  const after = new Map(await combatFiles());
  const revision = after.get('/src/main.js');
  expect(revision).toBeTruthy();
  expect(revision).not.toBe(before.get('/src/main.js'));
  expect(after.get('/src/kesari.js')).toBe(revision);
  expect(after.get('/src/audience.js')).toBe(revision);
  expect(after.get('/assets/3d/animations/chandra-combat.glb')).toBe(revision);
  expect([...new Set(after.values())]).toEqual([revision]);

  await page.evaluate(() => {
    const {player, cpu} = window.__SCOTTISH_SHOWDOWN__.fighters;
    player.position.x = -5.75;
    cpu.position.x = 5.75;
    player.userData.meter = 100;
    cpu.userData.aiThink = 1000;
    cpu.userData.move = 0;
  });
  await page.keyboard.press('Space');
  await expect(page.locator('#signature-banner')).toBeVisible();
  await expect(page.locator('#signature-banner')).toContainText('BOLO ZUBAAN KESARI');
  const clock = await page.evaluate(() => window.__SCOTTISH_SHOWDOWN__.match.clock);
  await page.waitForFunction(() => window.__SCOTTISH_SHOWDOWN__.superSequence?.phase === 'spit', null, {timeout: 60000});
  await page.waitForFunction(t => {
    const g = window.__SCOTTISH_SHOWDOWN__;
    return g.match.ready && g.match.clock < t && g.fighters.cpu.userData.health === 60;
  }, clock);
  await page.keyboard.down('d');
  await page.waitForFunction(() => window.__SCOTTISH_SHOWDOWN__.fighters.player.position.x > -5.5);
  await page.keyboard.up('d');
  expect(errors).toEqual([]);
});

test.describe('Scottish Showdown - Fight button regression', () => {
  test.setTimeout(120000);
  test.beforeEach(async ({ page }) => {
    // Asset fetches can take longer on a cold browser cache.
    page.setDefaultTimeout(30000);

    // Serve Three.js and its add-ons locally when the CDN is unreachable (CI/sandbox/offline).
    await page.route('https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js', async (route) => {
      if (hasLocalThree()) {
        const body = fs.readFileSync(THREE_LOCAL);
        await route.fulfill({ status: 200, contentType: 'application/javascript', body });
      } else {
        await route.continue();
      }
    });
    await page.route('https://unpkg.com/three@0.161.0/build/three.module.js', async (route) => {
      if (hasLocalThree()) {
        const body = fs.readFileSync(THREE_LOCAL);
        await route.fulfill({ status: 200, contentType: 'application/javascript', body });
      } else {
        await route.continue();
      }
    });

    const addonRoot = path.join(ROOT, 'node_modules', 'three', 'examples', 'jsm');
    await page.route('https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/**', async (route) => {
      const requestUrl = new URL(route.request().url());
      const relativePath = requestUrl.pathname.split('/examples/jsm/')[1];
      const localPath = path.join(addonRoot, ...relativePath.split('/'));
      if (fs.existsSync(localPath)) {
        await route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: fs.readFileSync(localPath)
        });
      } else {
        await route.continue();
      }
    });
  });

  test('clicking Fight starts a playable match (no silent failure)', async ({ page }) => {
    const pageErrors = [];
    const consoleErrors = [];
    const modelDiagnostics = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('console', (msg) => {
      const line = `${msg.type()}: ${msg.text()}`;
      if (msg.type() === 'error') consoleErrors.push(msg.text());
      if (/\.glb|CORS|Falling back to the procedural|GLTFLoader/i.test(line)) {
        modelDiagnostics.push(line);
      }
    });
    page.on('requestfailed', (request) => {
      if (/\.glb(?:\?|$)/i.test(request.url())) {
        modelDiagnostics.push(`request failed: ${request.url()} — ${request.failure()?.errorText || 'unknown network error'}`);
      }
    });
    page.on('response', (response) => {
      if (/\.glb(?:\?|$)/i.test(response.url())) {
        modelDiagnostics.push(`GLB HTTP ${response.status()}: ${response.url()}`);
      }
    });

    // Serve the game from a static server root.
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.locator('#notice-continue').click();
    // The start screen is present in static HTML; wait for async Three.js imports,
    // game listeners, roster initialization and the explicit ready signal.
    await page.waitForFunction(() => window.__SCOTTISH_SHOWDOWN_READY__ === true, null, { timeout: 30000 });
    // Wait for the app to initialize (Three.js module loads async).
    await expect(page.locator('#start-screen')).toHaveClass(/active/, { timeout: 15000 });

    // Start screen is visible (asserted above after load).
    await expect(page.locator('#select-screen')).not.toHaveClass(/active/);

    // Enter the arena (select screen).
    await page.locator('#start-button').click();
    await expect(page.locator('#select-screen')).toHaveClass(/active/);
    await expect(page.locator('#start-screen')).not.toHaveClass(/active/);

    const names = ['KESARI KING', 'BODYBUILDER', 'BAPUU FAN', 'DIRECTOR BABU', 'Dahi chura king', 'BHUBHU'];
    for (const side of ['player', 'cpu']) {
      const cards = page.locator('#' + side + '-grid .roster-card');
      await expect(cards).toHaveText(names);
      const titles = await cards.evaluateAll(nodes => nodes.map(card => card.title.split(' · ')[0]));
      expect(titles).toEqual(names);
    }
    await expect(page.locator('#player-preview b')).toHaveText('KESARI KING');
    await expect(page.locator('#cpu-preview b')).toHaveText('BODYBUILDER');

    // Click Fight.
    await page.locator('#fight-button').click();

    // GLB parsing and skeleton retargeting are asynchronous. The selection
    // screen intentionally remains visible until both fighters are ready.
    // Wait for the HUD transition first, then assert that selection closed.
    await expect(page.locator('#fight-hud')).toBeVisible({ timeout: 60000 });
    await expect(page.locator('#select-screen')).not.toHaveClass(/active/);
    await expect(page.locator('#start-screen')).not.toHaveClass(/active/);

    // The HUD uses the same names as the roster.
    await expect(page.locator('#player-name')).toHaveText('KESARI KING');
    await expect(page.locator('#cpu-name')).toHaveText('BODYBUILDER');
    await expect(page.locator('#stage-label')).toHaveText('PLAYGROUND');
    await expect(page.locator('#round-label')).toHaveText('ROUND 1');

    // The fight banner announces the round.
    await expect(page.locator('#combat-banner')).toContainText('ROUND 1');

    // The debug hook confirms both fighters exist and are positioned.
    const state = await page.evaluate(() => {
      const g = window.__SCOTTISH_SHOWDOWN__;
      return {
        stage: g?.stage,
        stageCount: g?.stageCount,
        hasPlayer: !!g?.fighters?.player,
        hasCpu: !!g?.fighters?.cpu,
        playerX: g?.fighters?.player?.position?.x ?? null,
        cpuX: g?.fighters?.cpu?.position?.x ?? null,
        playerHealth: g?.fighters?.player?.userData?.health ?? null,
        cpuHealth: g?.fighters?.cpu?.userData?.health ?? null,
        playerName: g?.fighters?.player?.userData?.profile?.name ?? null,
        cpuName: g?.fighters?.cpu?.userData?.profile?.name ?? null,
        characterPipeline: g?.characterPipeline ?? null,
      };
    });

    expect(state.stage).toBe('playground');
    expect(state.stageCount).toBe(1);
    expect(state.hasPlayer).toBe(true);
    expect(state.hasCpu).toBe(true);
    expect(state.playerX).toBeLessThan(0);
    expect(state.cpuX).toBeGreaterThan(0);
    expect(state.playerHealth).toBe(100);
    expect(state.cpuHealth).toBe(100);
    expect(state.playerName).toBe('KESARI KING');
    expect(state.cpuName).toBe('BODYBUILDER');

    // The default matchup is also the smoke test for both remote GLB loads,
    // independent skeleton cloning, and the real fighting-animation retarget.
    const pipelineDiagnostics = [
      JSON.stringify(state.characterPipeline),
      modelDiagnostics.join(' | ') || 'No GLB request/loader diagnostics were captured.'
    ].join(' | ');
    expect(state.characterPipeline?.player?.rigged, pipelineDiagnostics).toBe(true);
    expect(state.characterPipeline?.cpu?.rigged, pipelineDiagnostics).toBe(true);
    expect(state.characterPipeline.player.boneCount).toBeGreaterThanOrEqual(17);
    expect(state.characterPipeline.cpu.boneCount).toBeGreaterThanOrEqual(17);
    // Both rigged characters must be normalized to the doorway-safe scale.
    expect(state.characterPipeline.player.characterHeight).toBeGreaterThan(1.8);
    expect(state.characterPipeline.player.characterHeight).toBeLessThan(2.1);
    expect(state.characterPipeline.cpu.characterHeight).toBeGreaterThan(1.8);
    expect(state.characterPipeline.cpu.characterHeight).toBeLessThan(2.1);

    // Both rigs expose calibrated ankle-to-sole contacts; their corrected sole
    // heights must remain on or above the playground court plane while idle.
    for (const side of ['player', 'cpu']) {
      const contact = state.characterPipeline[side].floorContact;
      expect(contact, `${side} rig did not initialize foot-floor contacts`).not.toBeNull();
      expect(contact.correctedMinY).toBeGreaterThanOrEqual(-0.001);
    }

    // Inject a temporary model-origin drop and verify the runtime lifts the pose
    // back onto the floor instead of allowing either rig to pass through it.
    await page.evaluate(() => {
      window.__SCOTTISH_SHOWDOWN__.fighters.player.userData.model.position.y -= .25;
    });
    await page.waitForTimeout(120);
    const floorRecovery = await page.evaluate(() => {
      const f = window.__SCOTTISH_SHOWDOWN__.fighters.player;
      return {
        bodyLift: f.userData.body.position.y,
        correctedMinY: f.userData.groundContact?.correctedMinY ?? null
      };
    });
    await page.evaluate(() => {
      window.__SCOTTISH_SHOWDOWN__.fighters.player.userData.model.position.y += .25;
    });
    expect(floorRecovery.bodyLift).toBeGreaterThan(.20);
    expect(floorRecovery.correctedMinY).toBeGreaterThanOrEqual(-0.001);

    // The physics root itself is also clamped, even if another system writes a
    // negative Y value while the fighter is grounded.
    await page.evaluate(() => {
      window.__SCOTTISH_SHOWDOWN__.fighters.player.position.y = -.4;
    });
    await page.waitForTimeout(100);
    const groundedRootY = await page.evaluate(() =>
      window.__SCOTTISH_SHOWDOWN__.fighters.player.position.y
    );
    expect(groundedRootY).toBe(0);

    // Crouching must not move the complete character root downward through the
    // floor; the pose is created by the skeleton/body scale instead.
    await page.keyboard.down('s');
    await page.waitForTimeout(180);
    const crouchFloor = await page.evaluate(() => ({
      player: window.__SCOTTISH_SHOWDOWN__.characterPipeline.player.floorContact,
      cpu: window.__SCOTTISH_SHOWDOWN__.characterPipeline.cpu.floorContact
    }));
    await page.keyboard.up('s');
    expect(crouchFloor.player.correctedMinY).toBeGreaterThanOrEqual(-0.001);
    expect(crouchFloor.cpu.correctedMinY).toBeGreaterThanOrEqual(-0.001);

    // No fatal page errors / no match-start failure.
    const fatal = pageErrors.filter(e => !/favicon/i.test(e));
    expect(fatal, `page errors: ${fatal.join(' | ')}`).toEqual([]);
    const startFailures = consoleErrors.filter(e => /failed to start match|ReferenceError|TypeError/i.test(e));
    expect(startFailures, `console errors: ${startFailures.join(' | ')}`).toEqual([]);
  });

  test('quit to select then start a second match works (no duplicate listeners/loops)', async ({ page }) => {
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.locator('#notice-continue').click();
    // The start screen is present in static HTML; wait for async Three.js imports,
    // game listeners, roster initialization and the explicit ready signal.
    await page.waitForFunction(() => window.__SCOTTISH_SHOWDOWN_READY__ === true, null, { timeout: 30000 });
    await expect(page.locator('#start-screen')).toHaveClass(/active/, { timeout: 15000 });
    await page.locator('#start-button').click();
    await page.locator('#fight-button').click();
    await expect(page.locator('#fight-hud')).toBeVisible({ timeout: 30000 });

    // Quit to select and start again.
    await page.keyboard.press('Escape'); // pause
    await expect(page.locator('#pause-overlay')).toBeVisible();
    await page.locator('#quit-button').click();
    await expect(page.locator('#select-screen')).toHaveClass(/active/);

    // Start a second match.
    await page.locator('#fight-button').click();
    await expect(page.locator('#fight-hud')).toBeVisible({ timeout: 30000 });

    const state = await page.evaluate(() => {
      const g = window.__SCOTTISH_SHOWDOWN__;
      return {
        hasPlayer: !!g?.fighters?.player,
        hasCpu: !!g?.fighters?.cpu,
        playerHealth: g?.fighters?.player?.userData?.health ?? null,
        cpuHealth: g?.fighters?.cpu?.userData?.health ?? null,
      };
    });
    expect(state.hasPlayer).toBe(true);
    expect(state.hasCpu).toBe(true);
    expect(state.playerHealth).toBe(100);
    expect(state.cpuHealth).toBe(100);
  });

  test('rematch after a completed match restarts cleanly', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.locator('#notice-continue').click();
    // The start screen is present in static HTML; wait for async Three.js imports,
    // game listeners, roster initialization and the explicit ready signal.
    await page.waitForFunction(() => window.__SCOTTISH_SHOWDOWN_READY__ === true, null, { timeout: 30000 });
    await expect(page.locator('#start-screen')).toHaveClass(/active/, { timeout: 15000 });
    await page.locator('#start-button').click();
    await page.locator('#fight-button').click();
    await expect(page.locator('#fight-hud')).toBeVisible({ timeout: 30000 });

    // Make the outcome deterministic: the CPU must not attack while this test
    // forces two player wins. Keep the player alive so simultaneous knockouts
    // cannot award a round to the CPU.
    await page.evaluate(() => {
      const { player, cpu } = window.__SCOTTISH_SHOWDOWN__?.fighters || {};

      if (!player?.userData || !cpu?.userData) {
        throw new Error('Both fighters must be available');
      }

      player.userData.health = 100;
      cpu.userData.aiThink = 10000;
      cpu.userData.cooldown = 10000;
      cpu.userData.move = 0;
      cpu.userData.blocking = false;
      cpu.userData.action = 'idle';
      cpu.userData.actionTime = 0;
      cpu.userData.health = 0;
    });

    // Wait until the game records the knockout.
    await expect(page.locator('#player-score'))
      .toHaveText('1', { timeout: 60000 });

    // Wait for the engine's round state, not only the HUD. The game also has
    // a wall-clock transition fallback so this remains deterministic under load.
    await expect.poll(() => page.evaluate(() => {
      const state = window.__SCOTTISH_SHOWDOWN__?.match;
      return state ? {
        roundNumber: state.roundNumber,
        roundTimer: state.roundTimer,
        matchOver: state.matchOver
      } : null;
    }), { timeout: 15000 }).toEqual({
      roundNumber: 2,
      roundTimer: 0,
      matchOver: false
    });

    await expect(page.locator('#round-label')).toHaveText('ROUND 2');
    await expect(page.locator('#cpu-score')).toHaveText('0');

    // Trigger the second knockout with the same deterministic player-win setup.
    await page.evaluate(() => {
      const { player, cpu } = window.__SCOTTISH_SHOWDOWN__?.fighters || {};

      if (!player?.userData || !cpu?.userData) {
        throw new Error('Both fighters must be available');
      }

      player.userData.health = 100;
      cpu.userData.aiThink = 10000;
      cpu.userData.cooldown = 10000;
      cpu.userData.move = 0;
      cpu.userData.blocking = false;
      cpu.userData.action = 'idle';
      cpu.userData.actionTime = 0;
      cpu.userData.health = 0;
    });

    // Wait until the game records the second player win before checking
    // the presentation layer. The failure message includes internal round state.
    await expect.poll(() => page.evaluate(() => {
      const state = window.__SCOTTISH_SHOWDOWN__?.match;
      return state ? {
        playerRounds: state.roundPlayer,
        cpuRounds: state.roundCpu,
        roundNumber: state.roundNumber,
        roundTimer: Number(state.roundTimer.toFixed(2)),
        matchOver: state.matchOver
      } : null;
    }), { timeout: 15000 }).toEqual({
      playerRounds: 2,
      cpuRounds: 0,
      roundNumber: 2,
      roundTimer: expect.any(Number),
      matchOver: true
    });

    // Wait for the actual result-overlay class transition and include the
    // final round timer in the failure snapshot for easier diagnosis.
    await expect.poll(() => page.evaluate(() => {
      const state = window.__SCOTTISH_SHOWDOWN__?.match;
      return state ? {
        matchOver: state.matchOver,
        roundTimer: Number(state.roundTimer.toFixed(2)),
        resultVisible: state.resultVisible
      } : null;
    }), { timeout: 15000 }).toMatchObject({
      matchOver: true,
      resultVisible: true
    });
    await expect(page.locator('#result-player-name')).toHaveText('KESARI KING');
    await expect(page.locator('#result-cpu-name')).toHaveText('BODYBUILDER');
    await expect(page.locator('#result-title')).toHaveText('YOU WIN!');
    await expect(page.locator('#result-headline')).toHaveText('KESARI KING SWEEPS THE COURT!');
    await expect(page.locator('#result-portrait')).toHaveAttribute('src',/chandra-mohan\.webp$/);
    await expect(page.locator('#result-kicker')).toHaveText('Knockout');
    await expect(page.locator('#result-player-score')).toHaveText('2');
    await expect(page.locator('#result-cpu-score')).toHaveText('0');

    // Rematch.
    await page.locator('#rematch-button').click();
    await expect(page.locator('#result-overlay')).toBeHidden();
    await expect(page.locator('#fight-hud')).toBeVisible({ timeout: 30000 });

    const state = await page.evaluate(() => {
      const g = window.__SCOTTISH_SHOWDOWN__;
      return {
        hasPlayer: !!g?.fighters?.player,
        hasCpu: !!g?.fighters?.cpu,
        playerHealth: g?.fighters?.player?.userData?.health ?? null,
        cpuHealth: g?.fighters?.cpu?.userData?.health ?? null,
      };
    });
    expect(state.hasPlayer).toBe(true);
    expect(state.hasCpu).toBe(true);
    expect(state.playerHealth).toBe(100);
    expect(state.cpuHealth).toBe(100);

    const fatal = pageErrors.filter(e => !/favicon/i.test(e));
    expect(fatal, `page errors: ${fatal.join(' | ')}`).toEqual([]);
  });


  test('Chandra loads his KinemIQ rig and resolves contextual punch combos', async ({ page }) => {
    test.setTimeout(180000);
    test.skip(!fs.existsSync(CHANDRA_PUNCH_ASSET) || !fs.existsSync(CHANDRA_CROSS_ASSET) || !fs.existsSync(CHANDRA_UPPERCUT_ASSET), 'Add Chandra model, cross and uppercut GLBs under assets/3d/characters to run this integration test.');
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.locator('#notice-continue').click();
    await page.waitForFunction(() => window.__SCOTTISH_SHOWDOWN_READY__ === true, null, { timeout: 30000 });
    await expect(page.locator('#start-screen')).toHaveClass(/active/, { timeout: 15000 });
    await page.locator('#start-button').click();
    await page.locator('#fight-button').click();
    await expect(page.locator('#fight-hud')).toBeVisible({ timeout: 60000 });
    await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.match.ready);

    const state = await page.evaluate(() => {
      const g = window.__SCOTTISH_SHOWDOWN__;
      return { pipeline:g.characterPipeline, cpuRigged:g.characterPipeline.cpu?.rigged };
    });
    expect(state.pipeline.player?.rigged).toBe(true);
    expect(state.pipeline.player?.coreBoneCount, JSON.stringify(state.pipeline.player)).toBe(65);
    expect(state.pipeline.player?.fingerBoneCount).toBeGreaterThanOrEqual(30);
    expect(state.pipeline.player?.customPunchClip).toBe('Punch_-_jab_right');
    expect(state.pipeline.player?.customPunchFingerTrackCount).toBeGreaterThanOrEqual(10);
    expect(state.pipeline.player?.boxingGuardClip).toBe('Chandra_Boxing_Guard');
    expect(state.pipeline.player?.customChandraAnimations?.cross).toBe('Punch_-_cross_right_2');
    expect(state.pipeline.player?.customChandraAnimations?.uppercut).toBe('Punch_-_uppercut');
    expect(state.pipeline.player?.characterHeight).toBeGreaterThan(1.8);
    expect(state.pipeline.player?.characterHeight).toBeLessThan(2.1);
    expect(state.cpuRigged).toBe(true);
    expect(state.pipeline.cpu?.boneCount).toBe(65);

    const fingerMotion = await page.evaluate(() => {
      const fighter = window.__SCOTTISH_SHOWDOWN__.fighters.player;
      const u = fighter.userData;
      const controller = u.mixer.animationController;
      const fingerBones = ['RightHandIndex1','RightHandMiddle1','RightHandThumb1']
        .map(name => u.targetSkin.skeleton.getBoneByName(name))
        .filter(Boolean);
      if (fingerBones.length < 2) throw new Error('Chandra right-hand finger bones are missing.');

      // Advance the real GLB clip directly in fixed simulation steps. Waiting for
      // rendered frames made this assertion flaky on low-powered machines because
      // the short punch state could expire before the 28th RAF callback.
      const start = fingerBones.map(bone => bone.quaternion.clone());
      controller.play('punch', 0);
      let maxAngle = 0;
      for (let i = 0; i < 20; i++) {
        u.mixer.update(.025);
        fighter.updateMatrixWorld(true);
        fingerBones.forEach((bone,index) => {
          maxAngle = Math.max(maxAngle,start[index].angleTo(bone.quaternion));
        });
      }
      return {
        maxAngle,
        activeAnimation:controller.currentName,
        clipName:controller.actions.punch?.getClip?.().name || null,
        duration:controller.actions.punch?.getClip?.().duration || 0
      };
    });
    expect(fingerMotion.activeAnimation).toBe('punch');
    expect(fingerMotion.clipName).toContain('Punch_-_jab_right');
    expect(fingerMotion.duration).toBeGreaterThan(0);
    expect(fingerMotion.maxAngle).toBeGreaterThan(.01);

    const additionalAttackMotion = await page.evaluate(() => {
      const fighter = window.__SCOTTISH_SHOWDOWN__.fighters.player;
      const u = fighter.userData;
      const controller = u.mixer.animationController;
      const rightArm = u.targetSkin.skeleton.getBoneByName('RightArm');
      const sample = name => {
        const before = rightArm.quaternion.clone();
        controller.play(name,0);
        for(let i=0;i<10;i++) u.mixer.update(.025);
        return {
          active:controller.currentName,
          clip:controller.actions[name]?.getClip?.().name || null,
          angle:before.angleTo(rightArm.quaternion)
        };
      };
      return {cross:sample('cross'),uppercut:sample('uppercut')};
    });
    expect(additionalAttackMotion.cross.active).toBe('cross');
    expect(additionalAttackMotion.cross.clip).toBe('Punch_-_cross_right_2');
    expect(additionalAttackMotion.cross.angle).toBeGreaterThan(.01);
    expect(additionalAttackMotion.uppercut.active).toBe('uppercut');
    expect(additionalAttackMotion.uppercut.clip).toBe('Punch_-_uppercut');
    expect(additionalAttackMotion.uppercut.angle).toBeGreaterThan(.01);

    // FightKaro-style contextual punch routing: the same J input advances the
    // sequence; crouch and opponent-relative forward direction select variants.
    // The whole input sequence runs inside one browser evaluation so slow test
    // round-trips cannot push follow-up key presses outside the combo window.
    const comboResults = await page.evaluate(async () => {
      const {player,cpu}=window.__SCOTTISH_SHOWDOWN__.fighters;
      cpu.userData.aiThink=100000;
      cpu.userData.cooldown=100000;
      cpu.userData.move=0;
      cpu.position.x=5.4;
      player.position.x=-2.4;
      player.userData.cooldown=0;
      player.userData.action='idle';
      player.userData.actionTime=0;
      player.userData.punchUntil=0;

      const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
      const state=()=>{
        const u=player.userData;
        return {resolved:u.lastResolvedPunch||null,action:u.action,animation:u.mixer.animationController.currentName};
      };
      const results={steps:[],jabCombo:[],lowJab:[],forward:null,recovered:null};
      const deadline=Date.now()+45000;
      // Follow-ups wait for the preceding contact and a short hit stop.
      const waitFor=async(label,predicate,maxFrames=36)=>{
        let ok=false;
        for(let i=0;i<maxFrames;i++){
          if(predicate(state())){ok=true;break;}
          if(Date.now()>deadline||i===maxFrames-1)break;
          await nextFrame();
        }
        results.steps.push({label,ok,state:state()});
        return ok;
      };
      const press=async(key)=>{
        window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
        window.dispatchEvent(new KeyboardEvent('keyup',{key,bubbles:true}));
      };
      const resetPlayer=()=>{
        player.userData.cooldown=0;
        player.userData.action='idle';
        player.userData.actionTime=0;
        player.userData.punchUntil=0;
      };

      // J -> Jab, J -> Cross, J -> Uppercut while the previous punch is active.
      await press('j');
      await waitFor('jab',s=>s.resolved==='punch'&&s.action==='punch'&&s.animation==='punch');
      results.jabCombo.push(state());
      await press('j');
      await waitFor('cross',s=>s.resolved==='cross'&&s.action==='cross'&&s.animation==='cross');
      results.jabCombo.push(state());
      await press('j');
      await waitFor('uppercut',s=>s.resolved==='uppercut'&&s.action==='uppercut'&&s.animation==='uppercut');
      results.jabCombo.push(state());

      // Reset to a neutral guard after the completed combo.
      resetPlayer();

      // Down + J is a low jab; another J completes the uppercut route even after
      // the player releases Down between presses.
      window.dispatchEvent(new KeyboardEvent('keydown',{key:'s',bubbles:true}));
      await press('j');
      await waitFor('lowJab',s=>s.resolved==='lowJab'&&s.action==='lowJab'&&s.animation==='punch');
      results.lowJab.push(state());
      window.dispatchEvent(new KeyboardEvent('keyup',{key:'s',bubbles:true}));
      await press('j');
      await waitFor('lowJabToUppercut',s=>s.resolved==='uppercut'&&s.action==='uppercut'&&s.animation==='uppercut');
      results.lowJab.push(state());

      // Forward is determined relative to the opponent, not by a fixed right key.
      resetPlayer();
      window.dispatchEvent(new KeyboardEvent('keydown',{key:'d',bubbles:true}));
      await press('j');
      await waitFor('forwardPunch',s=>s.resolved==='forwardPunch'&&s.action==='forwardPunch'&&s.animation==='cross');
      results.forward=state();
      window.dispatchEvent(new KeyboardEvent('keyup',{key:'d',bubbles:true}));

      // Attacks return to the boxing-guard idle once their recovery finishes.
      // Set the remaining recovery short so the transition is observed in a
      // few frames even on a machine with slow software rendering.
      player.userData.actionTime=.03;
      await waitFor('recovered',s=>s.action==='idle'&&s.animation==='idleCombat',8);
      results.recovered=state();
      return results;
    });

    expect(comboResults.steps.filter(step=>!step.ok), JSON.stringify(comboResults)).toEqual([]);
    expect(comboResults.jabCombo).toEqual([
      {resolved:'punch',action:'punch',animation:'punch'},
      {resolved:'cross',action:'cross',animation:'cross'},
      {resolved:'uppercut',action:'uppercut',animation:'uppercut'}
    ]);
    expect(comboResults.lowJab).toEqual([
      {resolved:'lowJab',action:'lowJab',animation:'punch'},
      {resolved:'uppercut',action:'uppercut',animation:'uppercut'}
    ]);
    expect(comboResults.forward).toEqual({resolved:'forwardPunch',action:'forwardPunch',animation:'cross'});
    expect(comboResults.recovered).toMatchObject({action:'idle',animation:'idleCombat'});
  });

  test('Chandra Mohan and Dahi chura king trigger their signature super sequences', async ({ page }) => {
    test.setTimeout(180000);
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.locator('#notice-continue').click();
    await page.waitForFunction(() => window.__SCOTTISH_SHOWDOWN_READY__ === true, null, { timeout: 30000 });
    await expect(page.locator('#start-screen')).toHaveClass(/active/, { timeout: 15000 });
    await page.locator('#start-button').click();

    // Chandra Mohan's dedicated super.
    await page.locator('#player-grid .roster-card').filter({ hasText: 'KESARI KING' }).click();
    await page.locator('#fight-button').click();
    await expect(page.locator('#fight-hud')).toBeVisible({ timeout: 60000 });
    await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.match.ready);
    await page.evaluate(() => {
      const { player, cpu } = window.__SCOTTISH_SHOWDOWN__.fighters;
      player.userData.meter = 100;
      player.userData.cooldown = 0;
      cpu.userData.aiThink = 10000;
      cpu.userData.cooldown = 10000;
      cpu.userData.move = 0;
      cpu.position.x = player.position.x + 1.2;
    });
    await page.keyboard.press('l');
    await expect.poll(() => page.evaluate(() => window.__SCOTTISH_SHOWDOWN__.superSequence))
      .toMatchObject({ key: 'kesari', name: 'BOLO ZUBAAN KESARI' });
    const sequence=await page.evaluate(async()=>{
      const g=window.__SCOTTISH_SHOWDOWN__;
      const {player,cpu}=g.fighters;
      const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const phases=new Set(), hits=[];
      let health=100, locked=false;
      const start=g.match.clock;
      const x=player.position.x;
      cpu.userData.aiThink=0;
      cpu.userData.cooldown=0;
      const toggle=()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
      while(g.superSequence){
        const {phase,elapsed}=g.superSequence;
        phases.add(phase);
        if(phase==='pour'&&!locked){
          toggle();
          for(const key of ['d','w','j','k','i','l','Shift','?'])window.dispatchEvent(new KeyboardEvent('keydown',{key}));
          document.querySelector('#pause-button').click();
          document.querySelector('[data-action=kick]').dispatchEvent(new PointerEvent('pointerdown'));
          await next();await next();
          locked=!g.input.paused&&!g.input.keys.length&&g.match.clock===start&&
            g.superSequence.elapsed>elapsed&&player.position.x===x&&player.userData.action==='super'&&
            cpu.userData.action==='idle'&&document.getElementById('help-overlay').classList.contains('hidden');
        }
        if(health!==cpu.userData.health){
          health=cpu.userData.health;
          hits.push([elapsed,health]);
        }
        await next();
      }
      cpu.userData.aiThink=1000;
      return {phases:[...phases],hits,locked,meter:player.userData.meter,action:player.userData.action};
    });
    expect(sequence.phases).toEqual(expect.arrayContaining(['draw','pour','chew','spit','recover']));
    expect(sequence.locked).toBe(true);
    expect(sequence.hits).toHaveLength(1);
    expect(sequence.hits[0][0]).toBeGreaterThan(2.3);
    expect(sequence.hits[0][1]).toBe(60);
    expect(sequence.meter).toBe(0);
    expect(sequence.action).toBe('idle');

    // Return to selection and load Dahi chura king as Player 1.
    await page.locator('#pause-button').click();
    await expect(page.locator('#pause-overlay')).toBeVisible();
    await page.locator('#quit-button').click();
    await expect(page.locator('#select-screen')).toHaveClass(/active/);
    await page.locator('#player-grid .roster-card').filter({ hasText: 'Dahi chura king' }).click();
    await page.locator('#fight-button').click();
    await expect(page.locator('#fight-hud')).toBeVisible({ timeout: 60000 });
    await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.match.ready);

    await page.evaluate(() => {
      const { player, cpu } = window.__SCOTTISH_SHOWDOWN__.fighters;
      player.userData.meter = 100;
      player.userData.cooldown = 0;
      cpu.userData.aiThink = 10000;
      cpu.userData.cooldown = 10000;
      cpu.userData.move = 0;
      cpu.position.x = player.position.x + 1.2;
    });
    await page.keyboard.press('l');
    await expect.poll(() => page.evaluate(() => window.__SCOTTISH_SHOWDOWN__.superSequence))
      .toMatchObject({ key: 'gud-meteor', name: 'GUD METEOR' });
    await expect.poll(
      () => page.evaluate(() => window.__SCOTTISH_SHOWDOWN__.superSequence),
      { timeout: 45000 }
    ).toBeNull();

    const fatal = pageErrors.filter(e => !/favicon/i.test(e));
    expect(fatal, `page errors: ${fatal.join(' | ')}`).toEqual([]);
  });

  test('A moves left, D moves right, and Shift blocks independently', async ({ page }) => {
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.locator('#notice-continue').click();
    // The start screen is present in static HTML; wait for async Three.js imports,
    // game listeners, roster initialization and the explicit ready signal.
    await page.waitForFunction(() => window.__SCOTTISH_SHOWDOWN_READY__ === true, null, { timeout: 30000 });
    await expect(page.locator('#start-screen')).toHaveClass(/active/, { timeout: 15000 });
    await page.locator('#start-button').click();
    await page.locator('#fight-button').click();
    await expect(page.locator('#fight-hud')).toBeVisible({ timeout: 30000 });
    await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.match.ready);

    const startX = await page.evaluate(() => window.__SCOTTISH_SHOWDOWN__.fighters.player.position.x);
    await page.keyboard.down('a');
    await page.waitForFunction((x) => window.__SCOTTISH_SHOWDOWN__.fighters.player.position.x < x - .25, startX);
    await page.keyboard.up('a');
    await page.keyboard.down('d');
    await page.waitForFunction((x) => window.__SCOTTISH_SHOWDOWN__.fighters.player.position.x > x + .25, startX);
    await page.keyboard.up('d');

    await page.keyboard.down('Shift');
    await expect.poll(() => page.evaluate(() => window.__SCOTTISH_SHOWDOWN__.fighters.player.userData.blocking)).toBe(true);
    await page.keyboard.up('Shift');
  });

  test('fighters can exchange sides and both keep facing the opponent', async ({ page }) => {
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.locator('#notice-continue').click();
    // The start screen is present in static HTML; wait for async Three.js imports,
    // game listeners, roster initialization and the explicit ready signal.
    await page.waitForFunction(() => window.__SCOTTISH_SHOWDOWN_READY__ === true, null, { timeout: 30000 });
    await expect(page.locator('#start-screen')).toHaveClass(/active/, { timeout: 15000 });
    await page.locator('#start-button').click();
    await page.locator('#fight-button').click();
    await expect(page.locator('#fight-hud')).toBeVisible({ timeout: 30000 });

    // First arrangement: the player is left of the CPU and must face right.
    await page.evaluate(() => {
      const { player, cpu } = window.__SCOTTISH_SHOWDOWN__.fighters;
      cpu.userData.aiThink = 10000;
      cpu.userData.cooldown = 10000;
      cpu.userData.move = 0;
      player.userData.move = 0;
      player.position.x = -1.2;
      cpu.position.x = 1.2;
    });
    await page.waitForFunction(() => {
      const { player, cpu } = window.__SCOTTISH_SHOWDOWN__.fighters;
      return player.rotation.y > 0 && cpu.rotation.y < 0;
    });
    const leftSide = await page.evaluate(() => {
      const { player, cpu } = window.__SCOTTISH_SHOWDOWN__.fighters;
      return {
        playerLeft: player.position.x < cpu.position.x,
        playerFacesRight: player.rotation.y > 0,
        cpuFacesLeft: cpu.rotation.y < 0
      };
    });
    expect(leftSide).toEqual({
      playerLeft: true,
      playerFacesRight: true,
      cpuFacesLeft: true
    });

    // Swap their world positions: each fighter must turn through the opponent.
    await page.evaluate(() => {
      const { player, cpu } = window.__SCOTTISH_SHOWDOWN__.fighters;
      player.userData.move = 0;
      cpu.userData.move = 0;
      player.position.x = 1.2;
      cpu.position.x = -1.2;
    });
    await page.waitForFunction(() => {
      const { player, cpu } = window.__SCOTTISH_SHOWDOWN__.fighters;
      return player.rotation.y < 0 && cpu.rotation.y > 0;
    });
    const rightSide = await page.evaluate(() => {
      const { player, cpu } = window.__SCOTTISH_SHOWDOWN__.fighters;
      return {
        playerRight: player.position.x > cpu.position.x,
        playerFacesLeft: player.rotation.y < 0,
        cpuFacesRight: cpu.rotation.y > 0
      };
    });
    expect(rightSide).toEqual({
      playerRight: true,
      playerFacesLeft: true,
      cpuFacesRight: true
    });
  });

  test('forward jump at point-blank range lands an air kick and keeps the takeoff side', async ({ page }) => {
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await page.locator('#notice-continue').click();
    // The start screen is present in static HTML; wait for async Three.js imports,
    // game listeners, roster initialization and the explicit ready signal.
    await page.waitForFunction(() => window.__SCOTTISH_SHOWDOWN_READY__ === true, null, { timeout: 30000 });
    await expect(page.locator('#start-screen')).toHaveClass(/active/, { timeout: 15000 });
    await page.locator('#start-button').click();
    await page.locator('#fight-button').click();
    await expect(page.locator('#fight-hud')).toBeVisible({ timeout: 30000 });
    await page.waitForFunction(()=>window.__SCOTTISH_SHOWDOWN__.match.ready);

    // Keep the CPU stationary so this test measures the player's real approach and jump.
    await page.evaluate(() => {
      const cpu = window.__SCOTTISH_SHOWDOWN__.fighters.cpu;
      cpu.userData.aiThink = 1000;
      cpu.userData.cooldown = 1000;
    });

    // Approach until ordinary grounded collision keeps the fighters just outside contact.
    await page.keyboard.down('d');
    await page.waitForFunction(() => {
      const g = window.__SCOTTISH_SHOWDOWN__;
      return g.fighters.player.position.x > g.fighters.cpu.position.x - 1.0;
    }, null, { timeout: 60000 });
    await page.keyboard.up('d');

    const approach = await page.evaluate(() => {
      const g = window.__SCOTTISH_SHOWDOWN__;
      return Math.abs(g.fighters.player.position.x - g.fighters.cpu.position.x);
    });
    expect(approach).toBeLessThan(1.1);

    // Press Kick while rising with forward held, just as in a live fight.
    await page.keyboard.down('d');
    await page.keyboard.press('w');
    await page.waitForFunction(() => window.__SCOTTISH_SHOWDOWN__.jump.player.height > .6);
    await page.keyboard.press('k');
    await page.waitForFunction(() => {
      const { player, cpu } = window.__SCOTTISH_SHOWDOWN__.fighters;
      return cpu.userData.health < 100 && player.userData.jumpState === 'grounded';
    }, null, { timeout: 8000 });
    await page.keyboard.up('d');

    const result = await page.evaluate(() => {
      const { player, cpu } = window.__SCOTTISH_SHOWDOWN__.fighters;
      return {
        hp: cpu.userData.health,
        grounded: player.position.y === 0,
        sameSide: player.position.x < cpu.position.x,
        facing: player.rotation.y > 0 && cpu.rotation.y < 0
      };
    });
    expect(result).toEqual({ hp: 92, grounded: true, sameSide: true, facing: true });
  });
});
