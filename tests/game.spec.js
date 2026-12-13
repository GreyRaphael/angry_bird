import { test, expect } from '@playwright/test';

test.describe('Angry Birds HTML5 - E2E Functional & UI Suite', () => {
  let consoleErrors = [];
  let pageErrors = [];

  test.beforeEach(async ({ page }) => {
    consoleErrors = [];
    pageErrors = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/');
    await page.waitForFunction(() => Boolean(window.gameApp && window.gameApp.slingshot));
  });

  test.afterEach(() => {
    expect(consoleErrors, 'Browser console errors detected').toEqual([]);
    expect(pageErrors, 'Uncaught page exceptions detected').toEqual([]);
  });

  test('1. Main menu, 20-level grid, clamped progress & corrupt localStorage recovery', async ({ page }) => {
    await expect(page.locator('#game-canvas')).toBeVisible();
    await expect(page.locator('#particle-canvas')).toBeVisible();
    await expect(page.locator('#main-menu-modal')).toBeVisible();

    // Seed corrupted & out-of-range progress and verify clamping + highScore rendering
    await page.evaluate(() => {
      localStorage.setItem(
        'angry_birds_progress',
        JSON.stringify({
          1: { stars: 99, highScore: 42000 },
          2: { stars: -5, highScore: 0 }
        })
      );
      window.gameApp.levelManager.progress = window.gameApp.levelManager.loadProgress();
    });

    await page.locator('#btn-start-game').click();
    await expect(page.locator('#level-select-modal')).toBeVisible();

    const cards = page.locator('#level-grid-container button.level-card-btn[type="button"]');
    await expect(cards).toHaveCount(20);
    await expect(cards.nth(0).locator('.level-stars')).toHaveText('★★★');
    await expect(cards.nth(0).locator('.level-highscore')).toHaveText('BEST 42000');
    await expect(cards.nth(1).locator('.level-stars')).toHaveText('☆☆☆');

    // Verify recovery from unparseable localStorage JSON on reload
    await page.evaluate(() => {
      localStorage.setItem('angry_birds_progress', '{corrupt-json');
    });
    await page.reload();
    await page.waitForFunction(() => Boolean(window.gameApp));
    await page.locator('#btn-start-game').click();
    await expect(cards).toHaveCount(20);
    await expect(cards.nth(0).locator('.level-stars')).toHaveText('☆☆☆');
  });

  test('2. Real slingshot drag-and-launch via worldToScreen & tip dismissal', async ({ page }) => {
    await page.locator('#btn-start-game').click();
    await page.locator('.level-card-btn').first().click();
    await expect(page.locator('#level-select-modal')).toBeHidden();
    await expect(page.locator('#hud-level-name')).toContainText('关卡 1');
    await expect(page.locator('#hud-score')).toHaveText('000000');
    await expect(page.locator('#game-tip-banner')).toBeVisible();

    const dragCoords = await page.evaluate(() => {
      const app = window.gameApp;
      const { x, y } = app.slingshot.anchor;
      return {
        start: app.worldToScreen(x, y),
        end: app.worldToScreen(x - 75, y + 35)
      };
    });

    await page.mouse.move(dragCoords.start.x, dragCoords.start.y);
    await page.mouse.down();
    await page.mouse.move(dragCoords.end.x, dragCoords.end.y, { steps: 8 });

    await expect
      .poll(() => page.evaluate(() => window.gameApp.slingshot.isDragging))
      .toBe(true);

    await page.mouse.up();

    await expect
      .poll(() =>
        page.evaluate(() => {
          const app = window.gameApp;
          const bird = app.activeBird;
          return {
            flyingCount: app.flyingBirds.length,
            vx: bird ? bird.body.velocity.x : 0,
            hasCurrentBird: Boolean(app.slingshot.currentBird),
            state: app.state
          };
        })
      )
      .toMatchObject({
        flyingCount: 1,
        hasCurrentBird: false,
        state: 'settling'
      });

    const launchSnapshot = await page.evaluate(() => {
      const b = window.gameApp.activeBird;
      return {
        vx: b?.body?.velocity?.x ?? 0,
        x: b?.body?.position?.x ?? 0,
        isSleeping: Boolean(b?.body?.isSleeping)
      };
    });
    expect(launchSnapshot.vx).toBeGreaterThan(10);
    expect(launchSnapshot.isSleeping).toBe(false);

    // Verify bird physically flies forward across frames (not frozen at release point)
    await expect
      .poll(() => page.evaluate(() => window.gameApp.activeBird?.body?.position?.x ?? 0))
      .toBeGreaterThan(launchSnapshot.x + 180);

    // Tip banner auto-dismisses immediately on first launch
    await expect(page.locator('#game-tip-banner')).toBeHidden();
  });

  test('3. Bird abilities: BombBird detonates on L3 and BluesBird splits cleanly on L4', async ({ page }) => {
    // --- Level 3: BombBird (type === 'black') ---
    await page.locator('#btn-start-game').click();
    await page.locator('.level-card-btn').nth(2).click();
    await expect(page.locator('#hud-level-name')).toContainText('关卡 3');

    const l3BirdType = await page.evaluate(() => window.gameApp.slingshot.currentBird?.type);
    expect(l3BirdType).toBe('black');

    const l3Coords = await page.evaluate(() => {
      const app = window.gameApp;
      const { x, y } = app.slingshot.anchor;
      return {
        start: app.worldToScreen(x, y),
        end: app.worldToScreen(x - 75, y + 40)
      };
    });

    await page.mouse.move(l3Coords.start.x, l3Coords.start.y);
    await page.mouse.down();
    await page.mouse.move(l3Coords.end.x, l3Coords.end.y, { steps: 6 });
    await page.mouse.up();

    await expect
      .poll(() => page.evaluate(() => window.gameApp.activeBird?.state))
      .toBe('flying');

    // Position bomb adjacent to the first pig and trigger detonation via Space
    const pigsBefore = await page.evaluate(() => {
      const app = window.gameApp;
      const pigPos = app.pigs[0].body.position;
      app.activeBird.setPos(pigPos.x - 10, pigPos.y - 10);
      return app.pigs.length;
    });

    await page.keyboard.press('Space');

    await expect
      .poll(() =>
        page.evaluate(() => {
          const app = window.gameApp;
          const b = app.activeBird;
          return {
            abilityUsed: Boolean(b?.abilityUsed),
            removed: Boolean(b?.removed),
            inWorld: b ? app.physics.getBodies().includes(b.body) : false,
            pigsCount: app.pigs.length
          };
        })
      )
      .toMatchObject({
        abilityUsed: true,
        removed: true,
        inWorld: false
      });

    const pigsAfter = await page.evaluate(() => window.gameApp.pigs.length);
    expect(pigsAfter).toBeLessThan(pigsBefore);

    // --- Level 4: BluesBird splits into 3 with non-retriggerable sub-birds ---
    await page.locator('#btn-menu').click();
    await page.locator('.level-card-btn').nth(3).click();
    await expect(page.locator('#hud-level-name')).toContainText('关卡 4');

    const l4Coords = await page.evaluate(() => {
      const app = window.gameApp;
      const { x, y } = app.slingshot.anchor;
      return {
        start: app.worldToScreen(x, y),
        end: app.worldToScreen(x - 80, y + 40)
      };
    });

    await page.mouse.move(l4Coords.start.x, l4Coords.start.y);
    await page.mouse.down();
    await page.mouse.move(l4Coords.end.x, l4Coords.end.y, { steps: 6 });
    await page.mouse.up();

    await expect
      .poll(() => page.evaluate(() => window.gameApp.activeBird?.state))
      .toBe('flying');

    await page.keyboard.press('Space');

    await expect
      .poll(() => page.evaluate(() => window.gameApp.flyingBirds.length))
      .toBe(3);

    const subBirdFlags = await page.evaluate(() =>
      window.gameApp.flyingBirds.slice(1).map((b) => b.canTriggerAbility)
    );
    expect(subBirdFlags).toEqual([false, false]);

    // Second Space must not spawn more sub-birds
    await page.keyboard.press('Space');
    const finalCount = await page.evaluate(() => window.gameApp.flyingBirds.length);
    expect(finalCount).toBe(3);
  });

  test('4. Non-destructive viewport resize & mobile viewport compatibility', async ({ page }) => {
    await page.locator('#btn-start-game').click();
    await page.locator('.level-card-btn').nth(1).click();
    await expect(page.locator('#hud-level-name')).toContainText('关卡 2');

    // Mutate score and verify resize preserves active level & score across debounce
    await page.evaluate(() => {
      window.gameApp.score = 12345;
      window.gameApp._updateHUD();
    });
    await expect(page.locator('#hud-score')).toHaveText('012345');

    await page.setViewportSize({ width: 960, height: 600 });
    await expect
      .poll(() => page.evaluate(() => window.gameApp.viewport.cssWidth))
      .toBe(960);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() => page.evaluate(() => window.gameApp.viewport.cssWidth))
      .toBe(390);

    await page.setViewportSize({ width: 1280, height: 720 });
    await expect
      .poll(() => page.evaluate(() => window.gameApp.viewport.cssWidth))
      .toBe(1280);

    const preserved = await page.evaluate(() => ({
      levelId: window.gameApp.currentLevelData?.id,
      score: window.gameApp.score,
      blocks: window.gameApp.blocks.length
    }));
    expect(preserved.levelId).toBe(2);
    expect(preserved.score).toBe(12345);
    expect(preserved.blocks).toBeGreaterThan(0);
    await expect(page.locator('#hud-score')).toHaveText('012345');
  });

  test('5. Level Editor: placement, undo/redo, eraser, invalid JSON guard & custom play isolation', async ({ page }) => {
    await page.locator('#btn-start-game').click();
    await page.locator('.level-card-btn').first().click();

    // Open editor from HUD (HUD should hide while editing)
    await page.locator('#btn-editor-toggle').click();
    await expect(page.locator('#level-editor-panel')).toBeVisible();
    await expect(page.locator('#hud-overlay')).toBeHidden();

    const placeBlockPt = await page.evaluate(() => window.gameApp.worldToScreen(803, 608));
    const placePigPt = await page.evaluate(() => window.gameApp.worldToScreen(922, 611));

    // Place a wood block (40x40) flush to GROUND_Y = 630
    await page.mouse.click(placeBlockPt.x, placeBlockPt.y);
    await expect
      .poll(() => page.evaluate(() => window.gameApp.editor.editorBlocks.length))
      .toBe(1);

    // Place a normal pig flush to GROUND_Y = 630
    await page.locator('.btn-tool[data-tool="pig-normal"]').click();
    await page.mouse.click(placePigPt.x, placePigPt.y);
    await expect
      .poll(() => page.evaluate(() => window.gameApp.editor.editorPigs.length))
      .toBe(1);

    // Undo / Redo
    await page.locator('#btn-editor-undo').click();
    await expect
      .poll(() => page.evaluate(() => window.gameApp.editor.editorPigs.length))
      .toBe(0);
    await page.locator('#btn-editor-redo').click();
    await expect
      .poll(() => page.evaluate(() => window.gameApp.editor.editorPigs.length))
      .toBe(1);

    // Eraser removes block on click, then undo restores it
    await page.locator('.btn-tool[data-tool="eraser"]').click();
    await page.mouse.click(placeBlockPt.x, placeBlockPt.y);
    await expect
      .poll(() => page.evaluate(() => window.gameApp.editor.editorBlocks.length))
      .toBe(0);
    await page.locator('#btn-editor-undo').click();
    await expect
      .poll(() => page.evaluate(() => window.gameApp.editor.editorBlocks.length))
      .toBe(1);

    // Invalid JSON import via filechooser shows error toast without crashing or mutating state
    const [fileChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.locator('#btn-editor-import').click()
    ]);
    await fileChooser.setFiles({
      name: 'invalid.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ blocks: {}, pigs: 1 }))
    });

    await expect(page.locator('#toast-container .toast-error')).toBeVisible();
    const countsAfterInvalid = await page.evaluate(() => ({
      blocks: window.gameApp.editor.editorBlocks.length,
      pigs: window.gameApp.editor.editorPigs.length
    }));
    expect(countsAfterInvalid).toEqual({ blocks: 1, pigs: 1 });

    // Play custom level: verify flush GROUND_Y alignment & custom victory does NOT pollute L1 progress
    const progressBefore = await page.evaluate(() => localStorage.getItem('angry_birds_progress'));
    await page.locator('#btn-editor-play').click();
    await expect(page.locator('#level-editor-panel')).toBeHidden();
    await expect(page.locator('#hud-overlay')).toBeVisible();

    const customCheck = await page.evaluate(() => {
      const app = window.gameApp;
      const b = app.blocks[0];
      const p = app.pigs[0];
      return {
        isCustomLevel: app.isCustomLevel,
        birds: app.currentLevelData.birds,
        blockBottom: b.body.position.y + b.height / 2,
        pigBottom: p.body.position.y + p.radius
      };
    });
    expect(customCheck.isCustomLevel).toBe(true);
    expect(customCheck.birds).toEqual(['red', 'yellow', 'black', 'blue']);
    expect(Math.abs(customCheck.blockBottom - 630)).toBeLessThan(1);
    expect(Math.abs(customCheck.pigBottom - 630)).toBeLessThan(1);

    // Trigger custom victory and ensure preset localStorage progress is untouched
    await page.evaluate(() => {
      window.gameApp.triggerLevelVictory();
    });
    await expect(page.locator('#game-over-modal')).toBeVisible();
    await expect(page.locator('#btn-result-next')).toBeHidden();

    const progressAfter = await page.evaluate(() => localStorage.getItem('angry_birds_progress'));
    expect(progressAfter).toBe(progressBefore);
  });

  test('6. Game-over modal: score sum integrity & conditional Next button visibility', async ({ page }) => {
    await page.locator('#btn-start-game').click();
    await page.locator('.level-card-btn').first().click();

    // Defeat: #btn-result-next must be hidden; pig + block + bird === total
    await page.evaluate(() => {
      window.gameApp.ui.showGameOver(false, 5000, 0, 6500, 0, 1500);
    });
    await expect(page.locator('#game-over-modal')).toBeVisible();
    await expect(page.locator('#btn-result-next')).toBeHidden();
    await expect(page.locator('#stat-pig-score')).toHaveText('5000');
    await expect(page.locator('#stat-block-score')).toHaveText('1500');
    await expect(page.locator('#stat-bird-bonus')).toHaveText('0');
    await expect(page.locator('#stat-total-score')).toHaveText('6500');

    // Victory on Level 1: #btn-result-next visible; 10000 + 2500 + 20000 === 32500
    await page.evaluate(() => {
      window.gameApp.ui.showGameOver(true, 10000, 20000, 32500, 3, 2500);
    });
    await expect(page.locator('#btn-result-next')).toBeVisible();
    await expect(page.locator('#stat-pig-score')).toHaveText('10000');
    await expect(page.locator('#stat-block-score')).toHaveText('2500');
    await expect(page.locator('#stat-bird-bonus')).toHaveText('20000');
    await expect(page.locator('#stat-total-score')).toHaveText('32500');

    // Victory on final level (Level 20): #btn-result-next hidden
    await page.evaluate(() => {
      window.gameApp.loadLevel(19);
      window.gameApp.ui.showGameOver(true, 15000, 10000, 27000, 2, 2000);
    });
    await expect(page.locator('#btn-result-next')).toBeHidden();
  });

  test('7. Sleeping bird launch regression: bird launches & flies after >1s idle wait on Level 1 + manual tip dismiss', async ({ page }) => {
    await page.locator('#btn-start-game').click();
    await page.locator('.level-card-btn').first().click();
    await expect(page.locator('#level-select-modal')).toBeHidden();
    await expect(page.locator('#game-tip-banner')).toBeVisible();

    // Verify manual close button still dismisses tip banner cleanly
    await page.locator('#btn-tip-dismiss').click();
    await expect(page.locator('#game-tip-banner')).toBeHidden();

    // Wait until Matter.js enableSleeping puts the static bird on the slingshot to sleep (>60 ticks / ~1s)
    await expect
      .poll(() => page.evaluate(() => Boolean(window.gameApp.slingshot.currentBird?.body?.isSleeping)), {
        timeout: 5000
      })
      .toBe(true);

    const dragCoords = await page.evaluate(() => {
      const app = window.gameApp;
      const { x, y } = app.slingshot.anchor;
      return {
        start: app.worldToScreen(x, y),
        end: app.worldToScreen(x - 75, y + 35)
      };
    });

    await page.mouse.move(dragCoords.start.x, dragCoords.start.y);
    await page.mouse.down();
    await page.mouse.move(dragCoords.end.x, dragCoords.end.y, { steps: 10 });
    await expect
      .poll(() => page.evaluate(() => window.gameApp.slingshot.isDragging))
      .toBe(true);
    await page.mouse.up();

    // Bird must wake immediately upon launch and physically fly across the world
    await expect
      .poll(() =>
        page.evaluate(() => {
          const b = window.gameApp.activeBird;
          return {
            flyingCount: window.gameApp.flyingBirds.length,
            isStatic: Boolean(b?.body?.isStatic),
            isSleeping: Boolean(b?.body?.isSleeping)
          };
        })
      )
      .toEqual({ flyingCount: 1, isStatic: false, isSleeping: false });

    const releaseX = await page.evaluate(() => window.gameApp.activeBird?.body?.position?.x ?? 0);
    await expect
      .poll(() => page.evaluate(() => window.gameApp.activeBird?.body?.position?.x ?? 0))
      .toBeGreaterThan(releaseX + 200);
  });
});
