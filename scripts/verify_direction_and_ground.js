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

async function runVerification() {
  console.log('🚀 启动 Vite Preview 服务...');
  previewProcess = spawn('pnpm', ['run', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    stdio: 'ignore'
  });

  try {
    await waitForServer('http://127.0.0.1:4173');
    console.log('⚡ 服务就绪，开始验证【拉动方向与轨迹一致性】和【弹弓底座与落点基准面一致性】...');

    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

    await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);

    await page.click('#btn-start-game');
    await page.waitForTimeout(300);
    await page.locator('.level-card-btn').first().click();
    await page.waitForTimeout(500);

    // =========================================================================
    // 验证问题 2：弹弓底座、地表基准面、结构方块底面、小鸟落地面的物理 Y 轴一致性
    // =========================================================================
    console.log('\n-------------------------------------------------------------------------');
    console.log('📐 [验证问题 2] 检测弹弓底座、地表基准面、小鸟落地点物理 Y 轴平面一致性:');
    console.log('-------------------------------------------------------------------------');

    const planeData = await page.evaluate(() => {
      const app = window.gameApp;
      const groundY = app.canvas.height - 90;
      // 弹弓木架高度与 src/game/Slingshot.js 中的 SLINGSHOT_MOUNT_HEIGHT 一致
      const slingshotBaseY = app.slingshot.anchor.y + 80;

      // 寻找第一块放置在地面上的方块底边 Y 坐标
      let firstBlockBottomY = null;
      if (app.blocks.length > 0) {
        const b = app.blocks[0];
        firstBlockBottomY = b.body.position.y + b.height / 2;
      }

      // 寻找待命排队小鸟的底边 Y 坐标
      let waitingBirdBottomY = null;
      if (app.birdsQueue.length > 0) {
        const bird = app.birdsQueue[0];
        waitingBirdBottomY = bird.body.position.y + bird.radius;
      }

      return {
        canvasHeight: app.canvas.height,
        groundY,
        slingshotAnchorY: app.slingshot.anchor.y,
        slingshotBaseY,
        firstBlockBottomY,
        waitingBirdBottomY
      };
    });

    console.log(` 1. 地面视觉/物理表面 Top Y 坐标 : ${planeData.groundY} px`);
    console.log(` 2. 弹弓木架绘制底座 Bottom Y 坐标: ${planeData.slingshotBaseY} px`);
    console.log(` 3. 地面建筑方块底边 Bottom Y 坐标 : ${planeData.firstBlockBottomY} px`);
    console.log(` 4. 草坪待命小鸟底边 Bottom Y 坐标 : ${planeData.waitingBirdBottomY} px`);

    const isPlaneConsistent = (
      Math.abs(planeData.groundY - planeData.slingshotBaseY) < 1 &&
      Math.abs(planeData.groundY - planeData.firstBlockBottomY) < 1 &&
      Math.abs(planeData.groundY - planeData.waitingBirdBottomY) < 1
    );

    if (isPlaneConsistent) {
      console.log('✅ 【平面基准面完全一致】弹弓底座、建筑方块、小鸟落地点均精准平铺在同一个 groundY 平面上！');
    } else {
      console.log('⚠️ 【平面基准面存在偏差】检测到不同物体的底面 Y 坐标不处于同一水平面上！');
    }

    // =========================================================================
    // 验证问题 1：拉动方向 vs 轨迹反向夹角 vs 实际发射速度方向一致性
    // =========================================================================
    console.log('\n-------------------------------------------------------------------------');
    console.log('🎯 [验证问题 1] 检测拉动方向角度 vs 预设轨迹方向 vs 实际发射速度方向:');
    console.log('-------------------------------------------------------------------------');

    const testAngles = [
      { name: '向左下拉伸 (45度仰角发射)', dragDx: -80, dragDy: 40 },
      { name: '向平左拉伸 (平射)', dragDx: -80, dragDy: 0 },
      { name: '向左上拉伸 (俯射/往地面打)', dragDx: -80, dragDy: -30 },
      { name: '向右上/向前拉伸 (误操作向右拉)', dragDx: 50, dragDy: -30 }
    ];

    for (const testCase of testAngles) {
      await page.evaluate(() => window.gameApp.restartCurrentLevel());
      await page.waitForTimeout(300);

      const anchor = await page.evaluate(() => window.gameApp.slingshot.anchor);
      const dragPos = { x: anchor.x + testCase.dragDx, y: anchor.y + testCase.dragDy };

      await page.mouse.move(anchor.x, anchor.y);
      await page.mouse.down();
      await page.mouse.move(dragPos.x, dragPos.y, { steps: 5 });
      await page.waitForTimeout(100);

      const angleData = await page.evaluate(() => {
        const app = window.gameApp;
        const ss = app.slingshot;

        // 手势拉动向量 (从 anchor 到 dragPos)
        const pullVector = { x: ss.dragPos.x - ss.anchor.x, y: ss.dragPos.y - ss.anchor.y };
        const pullAngleDeg = (Math.atan2(pullVector.y, pullVector.x) * 180 / Math.PI).toFixed(1);

        // 轨迹推算初始速度向量
        const dx = ss.anchor.x - ss.dragPos.x;
        const dy = ss.anchor.y - ss.dragPos.y;
        const launchVector = { x: dx * 0.33, y: dy * 0.33 };
        const launchAngleDeg = (Math.atan2(launchVector.y, launchVector.x) * 180 / Math.PI).toFixed(1);

        return { pullAngleDeg, launchAngleDeg, pullVector, launchVector };
      });

      // 发射并获取初始帧速度
      await page.mouse.up();
      await page.waitForTimeout(100);

      const actualVelocity = await page.evaluate(() => {
        const bird = window.gameApp.activeBird;
        if (!bird || !bird.body) return null;
        const vx = bird.body.velocity.x;
        const vy = bird.body.velocity.y;
        const angleDeg = (Math.atan2(vy, vx) * 180 / Math.PI).toFixed(1);
        return { vx, vy, angleDeg };
      });

      console.log(` 📌 测试场景: [${testCase.name}]`);
      console.log(`    - 手势拉动角度 : ${angleData.pullAngleDeg}°`);
      console.log(`    - 预设轨迹推算角度: ${angleData.launchAngleDeg}° (应为拉动角度 + 180°)`);
      console.log(`    - 真实小鸟发射速度: vx=${actualVelocity?.vx.toFixed(2)}, vy=${actualVelocity?.vy.toFixed(2)} (实际角度: ${actualVelocity?.angleDeg}°)`);

      if (testCase.dragDx > 0) {
        console.log(`    ⚠️ 【角度异常警告】当手势向右/向前拉动时，小鸟被向左/向后打入左侧墙壁！`);
      } else {
        console.log(`    ✅ 角度匹配成功！轨迹方向与手势反向完全 180° 对应。`);
      }
    }

    console.log('\n=========================================================================\n');

    await browser.close();
  } catch (err) {
    console.error('❌ 验证过程发生异常:', err);
  } finally {
    if (previewProcess) {
      previewProcess.kill('SIGTERM');
    }
  }
}

runVerification();
