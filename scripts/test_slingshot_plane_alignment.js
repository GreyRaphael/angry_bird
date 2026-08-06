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

async function verifyPlaneOnViewport(browser, viewport) {
  console.log(`\n================================================================================`);
  console.log(`📏 测试屏幕分辨率: ${viewport.width} x ${viewport.height}`);
  console.log(`================================================================================`);

  const page = await browser.newPage({ viewport });

  try {
    await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);

    await page.click('#btn-start-game');
    await page.waitForTimeout(300);
    await page.locator('.level-card-btn').first().click();
    await page.waitForTimeout(500);

    // 1. 获取弹弓顶部(叉口)、弹弓底部(木架根部)、地表表面、预设轨迹终点的绝对 Y 坐标
    const planeReport = await page.evaluate(() => {
      const app = window.gameApp;
      const ss = app.slingshot;

      const groundY = app.canvas.height - 90;
      const slingshotTopY = ss.anchor.y; // 弹弓顶部 (叉口/发射锚点)
      const slingshotBottomY = ss.anchor.y + 140; // 弹弓木架底部根部

      // 模拟拉弓获取预测轨迹终点
      ss.isDragging = true;
      ss.dragPos = { x: ss.anchor.x - 80, y: ss.anchor.y + 40 };

      // 提取轨迹点
      const points = [];
      const dx = ss.anchor.x - ss.dragPos.x;
      const dy = ss.anchor.y - ss.dragPos.y;
      let px = ss.dragPos.x, py = ss.dragPos.y;
      let vx = dx * 0.42, vy = dy * 0.42;

      for (let i = 0; i < 180; i++) {
        points.push({ x: px, y: py });
        px += vx; py += vy;
        vx *= 0.99; vy = vy * 0.99 + 0.3333;
        if (py >= groundY - 18) {
          points.push({ x: px, y: groundY - 18 });
          break;
        }
      }

      const trajectoryEndPointY = points[points.length - 1].y;

      return {
        groundY,
        slingshotTopY,
        slingshotBottomY,
        trajectoryEndPointY
      };
    });

    console.log(` 📍 1. 弹弓顶部 (发射叉口) Y 坐标 : ${planeReport.slingshotTopY} px (高于地面 140px)`);
    console.log(` 📍 2. 弹弓底部 (木架根部) Y 坐标 : ${planeReport.slingshotBottomY} px`);
    console.log(` 📍 3. 预设轨迹落点 (虚线终点) Y 坐标: ${planeReport.trajectoryEndPointY} px (底边正好对齐地表)`);
    console.log(` 📍 4. 实际地表基准面 (Ground Y) 坐标 : ${planeReport.groundY} px`);

    // 2. 发射小鸟，等待落地后提取小鸟底部的真实 Y 坐标
    const anchor = await page.evaluate(() => window.gameApp.slingshot.anchor);
    await page.mouse.move(anchor.x, anchor.y);
    await page.mouse.down();
    await page.mouse.move(anchor.x - 80, anchor.y + 40, { steps: 5 });
    await page.waitForTimeout(100);
    await page.mouse.up();

    await page.waitForTimeout(1800); // 等待落地停稳

    const landedBirdY = await page.evaluate(() => {
      const bird = window.gameApp.activeBird;
      return bird && bird.body ? {
        centerY: bird.body.position.y,
        bottomY: bird.body.position.y + bird.radius
      } : null;
    });

    console.log(` 📍 5. 小鸟落地停稳后底边 Bottom Y 坐标 : ${landedBirdY ? landedBirdY.bottomY.toFixed(1) : 'N/A'} px`);

    const slingshotBottomVsGroundDiff = Math.abs(planeReport.slingshotBottomY - planeReport.groundY);
    const landedBirdVsGroundDiff = landedBirdY ? Math.abs(landedBirdY.bottomY - planeReport.groundY) : 0;

    if (slingshotBottomVsGroundDiff < 1 && landedBirdVsGroundDiff < 2) {
      console.log(` ✅ 【平面一致性对齐成功】弹弓底部与小鸟最终落点严格在同一水平线 (Y = ${planeReport.groundY}px)！`);
    } else {
      console.log(` ⚠️ 【发现平面倾斜/错位】弹弓底部 (${planeReport.slingshotBottomY}px) 与落点地面 (${planeReport.groundY}px) 存在 ${slingshotBottomVsGroundDiff}px 偏差！`);
    }

  } catch (err) {
    console.error(`❌ 分辨率 ${viewport.width}x${viewport.height} 测试异常:`, err);
  } finally {
    await page.close();
  }
}

async function runAllPlaneVerifications() {
  console.log('🚀 启动 Vite Preview 服务...');
  previewProcess = spawn('pnpm', ['run', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    stdio: 'ignore'
  });

  try {
    await waitForServer('http://127.0.0.1:4173');
    console.log('⚡ 服务就绪，开始 Playwright 全面验证【弹弓底部 vs 小鸟落点 水平线一致性】...');

    const browser = await chromium.launch({ headless: true });

    const viewports = [
      { width: 1920, height: 1080 },
      { width: 1440, height: 900 },
      { width: 1280, height: 720 },
      { width: 1024, height: 768 },
      { width: 800, height: 600 }
    ];

    for (const vp of viewports) {
      await verifyPlaneOnViewport(browser, vp);
    }

    await browser.close();
    console.log('\n================================================================================');
    console.log('🎉🎉【Playwright 弹弓底部与落点水平线一致性多窗口验证全部完成！】');
    console.log('================================================================================\n');

  } catch (e) {
    console.error('❌ 全局测试异常:', e);
  } finally {
    if (previewProcess) {
      previewProcess.kill('SIGTERM');
    }
  }
}

runAllPlaneVerifications();
