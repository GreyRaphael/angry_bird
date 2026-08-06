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

async function verifyHeightAndPlane() {
  console.log('🚀 启动 Vite Preview 服务...');
  previewProcess = spawn('pnpm', ['run', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    stdio: 'ignore'
  });

  try {
    await waitForServer('http://127.0.0.1:4173');
    console.log('⚡ 服务连接成功，开始精准验证【弹弓高度与地表/建筑物比例】...');

    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

    await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);

    await page.click('#btn-start-game');
    await page.waitForTimeout(300);
    await page.locator('.level-card-btn').first().click();
    await page.waitForTimeout(500);

    const report = await page.evaluate(() => {
      const app = window.gameApp;
      const groundY = app.canvas.height - 90;
      const anchorY = app.slingshot.anchor.y;

      // 建筑底层木块 Y 坐标 (最下层立柱: y=570, h=120)
      const firstBlock = app.blocks[0];
      const buildingBottomY = firstBlock.body.position.y + firstBlock.height / 2;
      const building1stRoofY = firstBlock.body.position.y - firstBlock.height / 2;

      // 建筑最高层木块
      let minBlockTopY = Infinity;
      app.blocks.forEach(b => {
        const topY = b.body.position.y - b.height / 2;
        if (topY < minBlockTopY) minBlockTopY = topY;
      });

      return {
        groundY,
        anchorY,
        slingshotHeightAboveGround: groundY - anchorY,
        buildingBottomY,
        building1stRoofY,
        buildingTopRoofY: minBlockTopY
      };
    });

    console.log('\n================================================================================');
    console.log(` 📍 1. 物理/视觉地面基准面 (Ground Y)       : ${report.groundY} px`);
    console.log(` 📍 2. 建筑物底面 (Building Bottom Y)        : ${report.buildingBottomY} px`);
    console.log(` 📍 3. 弹弓顶部/发射锚点 (Slingshot Top Y)   : ${report.anchorY} px (高于地面 ${report.slingshotHeightAboveGround}px)`);
    console.log(` 📍 4. 建筑物一层楼顶 (1st Floor Roof Y)     : ${report.building1stRoofY} px`);
    console.log(` 📍 5. 建筑物最高顶楼 (Building Top Roof Y)  : ${report.buildingTopRoofY} px`);
    console.log('================================================================================\n');

    // 保存当前测试截图供直观比对
    const screenshotPath = '/home/gewei/workspace/angry_bird/slingshot_height_verification.png';
    await page.screenshot({ path: screenshotPath });
    console.log(`📸 页面实时画面截图已保存: ${screenshotPath}`);

    await browser.close();
  } catch (err) {
    console.error('❌ 验证异常:', err);
  } finally {
    if (previewProcess) {
      previewProcess.kill('SIGTERM');
    }
  }
}

verifyHeightAndPlane();
