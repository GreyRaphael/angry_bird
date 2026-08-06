import { chromium } from 'playwright';
import { spawn } from 'child_process';

let devProcess;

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

async function verifyDevServer() {
  console.log('🚀 启动 Vite Dev 开发服务器 (pnpm run dev --force)...');
  devProcess = spawn('pnpm', ['run', 'dev', '--force', '--port', '3000'], {
    stdio: 'ignore'
  });

  try {
    await waitForServer('http://localhost:3000');
    console.log('⚡ Dev 开发服务器已在 http://localhost:3000 成功响应！');

    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

    // 禁用浏览器 HTTP 强缓存，确保读取最新的开发源码
    const client = await page.context().newCDPSession(page);
    await client.send('Network.setCacheDisabled', { cacheDisabled: true });

    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);

    // 进入游戏并点击关卡 1: 初试身手
    await page.click('#btn-start-game');
    await page.waitForTimeout(300);
    await page.locator('.level-card-btn').first().click();
    await page.waitForTimeout(500);

    const devData = await page.evaluate(() => {
      const app = window.gameApp;
      const groundY = app.canvas.height - 90;
      return {
        anchorY: app.slingshot.anchor.y,
        groundY,
        slingshotHeight: groundY - app.slingshot.anchor.y,
        slingshotMaxRadius: app.slingshot.maxRadius
      };
    });

    console.log('\n================================================================================');
    console.log(` 📍 Dev 模式地面 Top Y 坐标      : ${devData.groundY} px`);
    console.log(` 📍 Dev 模式弹弓顶部 Top Y 坐标  : ${devData.anchorY} px (高度: ${devData.slingshotHeight}px)`);
    console.log(` 📍 Dev 模式弹弓最大拖拽半径 maxRadius: ${devData.slingshotMaxRadius} px`);
    console.log('================================================================================\n');

    // 截取 Dev 模式下的实际网页截图
    const devScreenshotPath = '/home/gewei/workspace/angry_bird/dev_mode_live.png';
    await page.screenshot({ path: devScreenshotPath });
    console.log(`📸 Dev 模式 Live 实时渲染截图已保存至: ${devScreenshotPath}`);

    await browser.close();
  } catch (err) {
    console.error('❌ Dev 模式验证异常:', err);
  } finally {
    if (devProcess) {
      devProcess.kill('SIGTERM');
    }
  }
}

verifyDevServer();
