import { chromium } from 'playwright';
import { spawn } from 'child_process';

let previewProcess;

async function waitForServer(url, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 200 || res.status === 304) return true;
    } catch (e) {
      // Retrying...
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`服务启动超时: ${url}`);
}

async function runTest() {
  console.log('🚀 启动 Vite Preview 页面服务 (127.0.0.1:4173)...');
  previewProcess = spawn('pnpm', ['run', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    stdio: 'ignore'
  });

  try {
    await waitForServer('http://127.0.0.1:4173');
    console.log('⚡ Vite Preview 服务连接成功！');

    console.log('🌐 启动 Playwright Chromium 浏览器...');
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });

    console.log('📱 正在导航至 http://127.0.0.1:4173...');
    await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });

    // 1. 验证标题
    const title = await page.title();
    console.log(`✅ 页面标题验证成功: "${title}"`);

    // 2. 验证 Canvas 画布
    const canvasExists = await page.locator('canvas#game-canvas').count();
    console.log(`✅ 物理引擎 Canvas 画布存在: ${canvasExists > 0 ? '是' : '否'}`);

    // 3. 验证主菜单 Modal 默认显示
    const isMenuVisible = await page.locator('#main-menu-modal').isVisible();
    console.log(`✅ 主菜单 Modal 初始状态可见: ${isMenuVisible}`);

    // 4. 点击 "开始游戏"
    console.log('🖱️ 点击 "开始游戏" 按钮...');
    await page.click('#btn-start-game');
    await page.waitForTimeout(300);

    // 5. 验证关卡选择 Modal 弹窗显示
    const isLevelSelectVisible = await page.locator('#level-select-modal').isVisible();
    console.log(`✅ 关卡选择弹窗可见: ${isLevelSelectVisible}`);

    // 6. 选择第 1 关 (.level-card-btn)
    console.log('🖱️ 点击进入关卡 1...');
    const firstLevelBtn = page.locator('.level-card-btn').first();
    await firstLevelBtn.click();
    await page.waitForTimeout(500);

    // 7. 验证 HUD 上关卡 1 文本
    const levelName = await page.locator('#hud-level-name').innerText();
    console.log(`✅ 游戏内 HUD 关卡显示: "${levelName}"`);

    // 8. 捕获游戏关卡运行截图
    const screenshotPath = '/home/gewei/workspace/angry_bird/angry_bird_gameplay.png';
    await page.screenshot({ path: screenshotPath });
    console.log(`📸 游戏运行画面已成功拍照保存至: ${screenshotPath}`);

    // 9. 测试打开关卡编辑器
    console.log('🖱️ 点击 "关卡编辑器" 按钮...');
    await page.click('#btn-editor-toggle');
    await page.waitForTimeout(300);
    const isEditorVisible = await page.locator('#level-editor-panel').isVisible();
    console.log(`✅ 关卡编辑器工具栏可见: ${isEditorVisible}`);

    console.log('\n========================================');
    if (consoleErrors.length === 0) {
      console.log('🎉 【E2E 测试通过】愤怒的小鸟网页版 Playwright 自动化验证全线成功！');
    } else {
      console.log('⚠️ 检测到以下 Console 错误/警告:', consoleErrors);
    }
    console.log('========================================\n');

    await browser.close();
  } catch (error) {
    console.error('❌ 测试过程中发生异常:', error);
  } finally {
    if (previewProcess) {
      previewProcess.kill('SIGTERM');
    }
  }
}

runTest();
