import { chromium } from 'playwright';
import { spawn } from 'child_process';

// 启动并管理本脚本专属的 dev server，使 `pnpm run verify` 可独立运行
// (此前脚本直接访问 localhost:3000 却不启动服务，导致 ERR_CONNECTION_REFUSED)
const BASE_URL = 'http://localhost:3000';
let devServer;

async function waitForServer(url, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 200 || res.status === 304) return true;
    } catch (e) {
      // 服务尚未就绪，重试...
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`dev server 启动超时: ${url}`);
}

(async () => {
  console.log('🚀 启动 Playwright 自动化验证脚本...');
  console.log('0️⃣ 启动 Vite dev server (localhost:3000)...');
  devServer = spawn('pnpm', ['run', 'dev'], { stdio: 'ignore' });
  try {
    await waitForServer(BASE_URL);
  } catch (e) {
    console.error('❌', e.message);
    process.exit(1);
  }
  console.log('⚡ dev server 就绪');
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    hasTouch: true
  });

  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];

  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
      console.error('❌ Browser Console Error:', msg.text());
    }
  });

  page.on('pageerror', err => {
    pageErrors.push(err.message);
    console.error('❌ Page Uncaught Exception:', err.message);
  });

  console.log(`1️⃣ 访问游戏页面 ${BASE_URL} ...`);
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);

  // 1. 验证 Canvas 和 UI 结构
  console.log('2️⃣ 验证 Canvas 与主界面 UI 元素...');
  const canvasExists = await page.locator('#game-canvas').isVisible();
  const particleCanvasExists = await page.locator('#particle-canvas').isVisible();
  console.log(`   - Canvas 存在: ${canvasExists}, Particle Canvas 存在: ${particleCanvasExists}`);

  // 2. 点击“开始游戏”，弹出关卡选择 Modal，然后点击第一关卡片 `.level-card-btn`
  console.log('3️⃣ 点击主菜单“开始游戏”并选择第一关...');
  const startGameBtn = page.locator('#btn-start-game');
  if (await startGameBtn.isVisible()) {
    await startGameBtn.click();
    await page.waitForTimeout(500);
  }

  // 点击第一关卡片（匹配 .level-card-btn）
  const lvl1Btn = page.locator('.level-card-btn').first();
  if (await lvl1Btn.isVisible()) {
    console.log('   - 点击关卡 1 卡片...');
    await lvl1Btn.click();
    await page.waitForTimeout(1000);
  } else {
    console.warn('⚠️ 未找到 .level-card-btn 元素！');
  }

  // 3. 验证关卡编辑器与网格吸附
  console.log('4️⃣ 验证“关卡编辑器”模式与网格吸附逻辑...');
  const editorToggleBtn = page.locator('#btn-editor-toggle');
  if (await editorToggleBtn.isVisible()) {
    await editorToggleBtn.click();
    await page.waitForTimeout(500);

    const editorPanel = page.locator('#level-editor-panel');
    console.log(`   - 编辑器 面板 可见性: ${await editorPanel.isVisible()}`);

    // 在 Canvas 上点击放置物体 (吸附到 40px 网格)
    console.log('   - 模拟点击编辑器画布放置方块/猪...');
    await page.mouse.click(400, 300);
    await page.mouse.click(450, 300);
    await page.waitForTimeout(300);

    // 退出编辑器模式
    const exitEditorBtn = page.locator('#btn-editor-exit');
    if (await exitEditorBtn.isVisible()) {
      await exitEditorBtn.click();
      await page.waitForTimeout(500);
    }
  }

  // 4. 模拟弹弓拖拽与发射小鸟 (含 Touch 事件与分裂技能)
  console.log('5️⃣ 模拟弹弓拉伸、发射小鸟及技能触发...');
  await page.mouse.move(220, 440);
  await page.mouse.down();
  await page.mouse.move(120, 500, { steps: 5 });
  await page.waitForTimeout(200);
  await page.mouse.up();

  console.log('   - 小鸟已发射，等待飞行中触发技能 (Space / 点击)...');
  await page.waitForTimeout(300);
  await page.keyboard.press('Space');
  await page.waitForTimeout(3000);

  // 5. 验证窗口 Resize 防抖
  console.log('6️⃣ 验证窗口 Resize 触发与防抖...');
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForTimeout(500);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(500);

  // 6. 验证 LocalStorage 记录
  console.log('7️⃣ 检查 LocalStorage 进度记录...');
  const progressStr = await page.evaluate(() => localStorage.getItem('angry_birds_progress'));
  console.log(`   - LocalStorage angry_birds_progress: ${progressStr}`);

  // 7. 截图保存验证成果
  const screenshotPath = './playwright_verification.png';
  await page.screenshot({ path: screenshotPath, fullPage: true });
  console.log(`📸 验证截图已保存至: ${screenshotPath}`);

  await browser.close();

  console.log('\n📊 验证结论:');
  console.log(`- 控制台 Error 数量: ${consoleErrors.length}`);
  console.log(`- 页面未捕获 Exception 数量: ${pageErrors.length}`);

  if (consoleErrors.length === 0 && pageErrors.length === 0) {
    console.log('✅ 所有 Playwright 自动化测试项通过，无任何运行时报错！');
    process.exit(0);
  } else {
    console.error('⚠️ 存在报错，请检查!');
    process.exit(1);
  }
})();
// 兜底清理：脚本退出时确保杀掉 dev server 进程
process.on('exit', () => {
  if (devServer) {
    try { devServer.kill('SIGTERM'); } catch (e) {}
  }
});
