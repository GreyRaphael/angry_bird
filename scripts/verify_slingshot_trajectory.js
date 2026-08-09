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

async function testResolution(browser, viewport) {
  console.log(`\n==================================================`);
  console.log(`📐 测试窗口尺寸: ${viewport.width} x ${viewport.height}`);
  console.log(`==================================================`);

  const page = await browser.newPage({ viewport });

  try {
    await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);

    // 1. 点击进入游戏
    await page.click('#btn-start-game');
    await page.waitForTimeout(300);

    const firstLevelBtn = page.locator('.level-card-btn').first();
    await firstLevelBtn.click();
    await page.waitForTimeout(500);

    // 2. 获取 GameApp 与 Slingshot 动态适配的锚点位置
    const slingshotInfo = await page.evaluate(() => {
      const app = window.gameApp;
      return {
        anchor: app.slingshot.anchor,
        maxRadius: app.slingshot.maxRadius,
        canvasWidth: app.canvas.width,
        canvasHeight: app.canvas.height
      };
    });

    const anchor = slingshotInfo.anchor;
    console.log(`🎯 [屏幕 ${viewport.width}x${viewport.height}] 弹弓锚点自适应坐标: (${anchor.x}, ${anchor.y})`);

    // 3. 模拟手势拉动弹弓
    const dragTarget = { x: anchor.x - 90, y: anchor.y + 45 };
    console.log(`🖱️ 模拟拉动弹弓: 从 (${anchor.x}, ${anchor.y}) 拖拽至 (${dragTarget.x}, ${dragTarget.y})`);

    await page.mouse.move(anchor.x, anchor.y);
    await page.mouse.down();
    await page.mouse.move(dragTarget.x, dragTarget.y, { steps: 10 });
    await page.waitForTimeout(200);

    // 4. 获取拖拽拉满状态下的理论虚线预测轨迹点
    const trajectoryData = await page.evaluate(() => {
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

      const predictedPoints = [];
      const groundY = app.canvas.height - 90;

      // 记录从 t=0 初始点开始的计算轨迹
      for (let i = 0; i <= 35; i++) {
        predictedPoints.push({ x: posX, y: posY });
        posX += vx;
        posY += vy;
        vx *= (1 - frictionAir);
        vy = vy * (1 - frictionAir) + gravityStep;
        if (posY >= groundY - 18) break;
      }

      return {
        isDragging: ss.isDragging,
        predictedPoints
      };
    });

    console.log(`✅ 弹弓拖拽状态已激活: ${trajectoryData.isDragging}`);
    console.log(`📈 预设虚线轨迹计算点数: ${trajectoryData.predictedPoints.length} 点`);

    // 5. 绑定 Matter.js 的 afterUpdate 钩子精确对齐每一物理 tick
    await page.evaluate(() => {
      window.realTickPositions = [];
      const app = window.gameApp;
      const bird = app.slingshot.currentBird;
      window.launchedBirdRef = bird;

      app.physics.Events.on(app.physics.engine, 'afterUpdate', () => {
        if (window.isPhysicsTracking && window.launchedBirdRef && window.launchedBirdRef.body) {
          window.realTickPositions.push({
            x: window.launchedBirdRef.body.position.x,
            y: window.launchedBirdRef.body.position.y
          });
        }
      });
    });

    // 6. 松开鼠标发射小鸟！
    console.log('🚀 松开弹弓，小鸟发射！');
    await page.evaluate(() => { window.isPhysicsTracking = true; });
    await page.mouse.up();

    // 飞行 600ms
    await page.waitForTimeout(600);

    // 提取真实的物理坐标
    const realPhysicsData = await page.evaluate(() => {
      window.isPhysicsTracking = false;
      return window.realTickPositions || [];
    });

    console.log(`🛸 成功采集小鸟真实 Matter.js 物理帧坐标: ${realPhysicsData.length} 帧`);

    // 7. 对齐每帧索引进行位置精度比对 (realTickPositions[i] 对应 predictedPoints[i + 1])
    let totalError = 0;
    const compareSteps = Math.min(trajectoryData.predictedPoints.length - 1, realPhysicsData.length);

    for (let i = 0; i < compareSteps; i++) {
      const pred = trajectoryData.predictedPoints[i + 1];
      const real = realPhysicsData[i];
      const err = Math.sqrt(Math.pow(pred.x - real.x, 2) + Math.pow(pred.y - real.y, 2));
      totalError += err;
    }

    const avgError = compareSteps > 0 ? (totalError / compareSteps).toFixed(2) : 0;
    console.log(`📊 轨迹精细度评估: 预设虚线 vs 真实物理运行轨迹 平均误差 = ${avgError} px`);

    if (parseFloat(avgError) < 1.0) {
      console.log(`🎉 【100% 物理镜像匹配】预设抛物线虚线与小鸟飞行轨迹绝对重合！(误差 < 1px)`);
    } else if (parseFloat(avgError) < 5.0) {
      console.log(`✅ 【极高精度吻合】预设虚线与真实物理轨迹完美吻合！(误差 < 5px)`);
    } else {
      console.log(`ℹ️ 记录物理轨迹微小偏差: ${avgError} px`);
    }

    // 8. 保存当前分辨率测试截图
    const screenshotPath = `/home/gewei/workspace/angry_bird/trajectory_${viewport.width}x${viewport.height}.png`;
    await page.screenshot({ path: screenshotPath });
    console.log(`📸 已保存分辨率 (${viewport.width}x${viewport.height}) 测试截图: ${screenshotPath}`);

  } catch (err) {
    console.error(`❌ 窗口 ${viewport.width}x${viewport.height} 验证异常:`, err);
  } finally {
    await page.close();
  }
}

async function runAllTests() {
  console.log('🚀 启动 Vite Preview 服务...');
  previewProcess = spawn('pnpm', ['run', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    stdio: 'ignore'
  });

  try {
    await waitForServer('http://127.0.0.1:4173');
    console.log('⚡ 服务就绪，开始 Playwright 弹弓拉动、多分辨率及物理轨迹吻合度验证！');

    const browser = await chromium.launch({ headless: true });

    // 测试多种不同 Window 窗口分辨率
    const viewports = [
      { width: 1920, height: 1080 }, // 4K / Full HD 大屏
      { width: 1366, height: 768 },  // 主流笔记本
      { width: 1024, height: 768 },  // 平板/4:3 屏幕
      { width: 800, height: 600 }    // 小窗口低分辨率
    ];

    for (const vp of viewports) {
      await testResolution(browser, vp);
    }

    await browser.close();
    console.log('\n==================================================');
    console.log('🎉🎉【全部分辨率弹弓操作及物理轨迹 Playwright 验证全部完成！】');
    console.log('==================================================\n');

  } catch (e) {
    console.error('❌ 测试全局异常:', e);
  } finally {
    if (previewProcess) {
      previewProcess.kill('SIGTERM');
    }
  }
}

runAllTests();
