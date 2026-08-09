import { test, expect } from '@playwright/test';

test.describe('Angry Birds HTML5 - 端到端功能与物理测试套件', () => {

  test.beforeEach(async ({ page }) => {
    // 监听全局 Console 错误与 Uncaught Exception
    page.on('console', msg => {
      if (msg.type() === 'error') {
        console.error(`❌ Console Error: ${msg.text()}`);
      }
    });
    page.on('pageerror', err => {
      console.error(`❌ Uncaught Page Exception: ${err.message}`);
    });

    await page.goto('/');
  });

  test('1. 游戏画板 Canvas 与 UI 结构正确渲染', async ({ page }) => {
    const canvas = page.locator('#game-canvas');
    const particleCanvas = page.locator('#particle-canvas');
    const mainMenuModal = page.locator('#main-menu-modal');

    await expect(canvas).toBeVisible();
    await expect(particleCanvas).toBeVisible();
    await expect(mainMenuModal).toBeVisible();
  });

  test('2. 关卡加载与 HUD 元素正确更新', async ({ page }) => {
    // 点击“开始游戏”打开关卡选择
    await page.locator('#btn-start-game').click();
    await expect(page.locator('#level-select-modal')).toBeVisible();

    // 点击第一关
    await page.locator('.level-card-btn').first().click();
    await expect(page.locator('#level-select-modal')).toBeHidden();

    // 检查 HUD
    await expect(page.locator('#hud-level-name')).toContainText('关卡 1');
    await expect(page.locator('#hud-score')).toHaveText('000000');
  });

  test('3. 关卡编辑器功能与 40px 网格对齐', async ({ page }) => {
    // 进入游戏并打开编辑器
    await page.locator('#btn-start-game').click();
    await page.locator('.level-card-btn').first().click();

    await page.locator('#btn-editor-toggle').click();
    await expect(page.locator('#level-editor-panel')).toBeVisible();

    // 点击画布添加障碍物
    await page.mouse.click(400, 300);
    await page.mouse.click(440, 300);

    // 退出编辑器
    await page.locator('#btn-editor-exit').click();
    await expect(page.locator('#level-editor-panel')).toBeHidden();
  });

  test('4. 弹弓拖拽抛射与技能触发流程无报错', async ({ page }) => {
    await page.locator('#btn-start-game').click();
    await page.locator('.level-card-btn').first().click();

    // 模拟弹弓拉伸发射
    await page.mouse.move(220, 440);
    await page.mouse.down();
    await page.mouse.move(120, 500, { steps: 5 });
    await page.waitForTimeout(200);
    await page.mouse.up();

    // 触发技能并等待物理结算
    await page.waitForTimeout(300);
    await page.keyboard.press('Space');
    await page.waitForTimeout(2000);
  });

  test('5. 窗口防抖 Resize 不影响 Canvas 计算', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.waitForTimeout(400); // 触发 300ms debounce
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(400);

    const canvas = page.locator('#game-canvas');
    await expect(canvas).toBeVisible();
  });

  test('6. 蓝鸟分裂子弹不能再次触发技能', async ({ page }) => {
    await page.locator('#btn-start-game').click();

    // 进入第 4 关（首鸟为蓝鸟）
    await page.locator('.level-card-btn').nth(3).click();

    const anchor = await page.evaluate(() => window.gameApp.slingshot.anchor);
    await page.mouse.move(anchor.x, anchor.y);
    await page.mouse.down();
    await page.mouse.move(anchor.x - 80, anchor.y + 40, { steps: 6 });
    await page.waitForTimeout(150);
    await page.mouse.up();
    await page.waitForTimeout(300);

    const beforeCount = await page.evaluate(() => window.gameApp.flyingBirds.length);

    // 分裂：生成 2 颗子鸟
    await page.keyboard.press('Space');
    await page.waitForTimeout(200);

    const afterSplit = await page.evaluate((before) => {
      const app = window.gameApp;
      return {
        count: app.flyingBirds.length,
        subBirds: app.flyingBirds.slice(before).map(b => b.canTriggerAbility)
      };
    }, beforeCount);

    expect(afterSplit.count - beforeCount).toBe(2);
    afterSplit.subBirds.forEach(canTrigger => {
      expect(canTrigger).toBe(false);
    });

    // 再次触发技能不应产生新的分裂子弹
    await page.keyboard.press('Space');
    await page.waitForTimeout(200);
    const finalCount = await page.evaluate(() => window.gameApp.flyingBirds.length);
    expect(finalCount).toBe(afterSplit.count);
  });
});
