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

async function runDiagnostic() {
  console.log('🚀 启动 Vite Preview 服务...');
  previewProcess = spawn('pnpm', ['run', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    stdio: 'ignore'
  });

  try {
    await waitForServer('http://127.0.0.1:4173');
    console.log('⚡ 服务连接成功，开始精准诊断弹弓拉动距离与落点偏差问题...');

    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

    await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);

    // 进入游戏第 1 关
    await page.click('#btn-start-game');
    await page.waitForTimeout(300);
    await page.locator('.level-card-btn').first().click();
    await page.waitForTimeout(500);

    // 测试不同拉动距离 (Pull Distances: 20px, 40px, 60px, 80px, 100px)
    const pullDistances = [20, 40, 60, 80, 100];

    console.log('\n========================================================================================');
    console.log('📊 拉动距离 (px) | 预测落点 X (px) | 实际落点 X (px) | 预测虚线视觉感 | 实际飞行表现与诊断');
    console.log('========================================================================================');

    for (const pullDist of pullDistances) {
      // 重新加载关卡以测试全新的小鸟
      await page.evaluate(() => {
        window.gameApp.restartCurrentLevel();
      });
      await page.waitForTimeout(300);

      const anchor = await page.evaluate(() => window.gameApp.slingshot.anchor);

      // 计算往左下方拉动的坐标 (45 度仰角)
      const pullX = Math.round(anchor.x - pullDist * Math.cos(Math.PI / 4));
      const pullY = Math.round(anchor.y + pullDist * Math.sin(Math.PI / 4));

      // 拖拽弹弓
      await page.mouse.move(anchor.x, anchor.y);
      await page.mouse.down();
      await page.mouse.move(pullX, pullY, { steps: 5 });
      await page.waitForTimeout(100);

      // 获取算法预测的终点坐标 (最后一颗虚线散点)
      const predictedLandingX = await page.evaluate(() => {
        const app = window.gameApp;
        const ss = app.slingshot;
        const dx = ss.anchor.x - ss.dragPos.x;
        const dy = ss.anchor.y - ss.dragPos.y;
        const launchSpeedFactor = 0.33;
        let posX = ss.dragPos.x;
        let posY = ss.dragPos.y;
        let vx = dx * launchSpeedFactor;
        let vy = dy * launchSpeedFactor;
        const frictionAir = 0.01;
        const gravityStep = 1.0 * 0.0008 * (16.666 * 16.666);
        const groundY = app.canvas.height - 90;

        let finalX = posX;
        for (let i = 0; i < 180; i++) {
          posX += vx;
          posY += vy;
          vx *= (1 - frictionAir);
          vy = vy * (1 - frictionAir) + gravityStep;
          finalX = posX;
          if (posY >= groundY - 18) break;
        }
        return Math.round(finalX);
      });

      // 松开弹弓发射
      await page.mouse.up();

      // 等待 1.5 秒让小鸟完全飞行落地或撞击
      await page.waitForTimeout(1500);

      // 获得实际落地 X 坐标
      const actualLandingX = await page.evaluate(() => {
        const bird = window.gameApp.activeBird;
        return bird && bird.body ? Math.round(bird.body.position.x) : 0;
      });

      const diff = Math.abs(predictedLandingX - actualLandingX);
      console.log(`   ${pullDist.toString().padStart(4)} px       |    ${predictedLandingX.toString().padStart(5)} px     |    ${actualLandingX.toString().padStart(5)} px    | 差值: ${diff.toString().padStart(3)}px | ${diff > 100 ? '⚠️ 严重偏差！实际掉落极近' : '✅ 正常落地'}`);
    }

    console.log('========================================================================================\n');

    await browser.close();
  } catch (err) {
    console.error('❌ 诊断发生异常:', err);
  } finally {
    if (previewProcess) {
      previewProcess.kill('SIGTERM');
    }
  }
}

runDiagnostic();
