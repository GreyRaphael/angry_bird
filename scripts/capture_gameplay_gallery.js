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

async function selectLevel(page, levelIdx) {
  await page.evaluate((idx) => {
    window.gameApp.loadLevel(idx);
    document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
  }, levelIdx);
  await page.waitForTimeout(600);
}

async function captureGameplayGallery() {
  console.log('🚀 启动 Vite Preview 页面服务...');
  previewProcess = spawn('pnpm', ['run', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    stdio: 'ignore'
  });

  try {
    await waitForServer('http://127.0.0.1:4173');
    console.log('⚡ 服务连接成功，开始录制全流程游戏画面截图...');

    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

    const client = await page.context().newCDPSession(page);
    await client.send('Network.setCacheDisabled', { cacheDisabled: true });

    // 1. 主菜单
    await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    await page.screenshot({ path: '/home/gewei/workspace/angry_bird/gallery_01_main_menu.png' });
    console.log('📸 截图 1/9: gallery_01_main_menu.png (主菜单 UI)');

    // 2. 关卡选择
    await page.click('#btn-start-game');
    await page.waitForTimeout(300);
    await page.screenshot({ path: '/home/gewei/workspace/angry_bird/gallery_02_level_select.png' });
    console.log('📸 截图 2/9: gallery_02_level_select.png (关卡选择 Modal)');

    // 3. 关卡 1 初始开局
    await selectLevel(page, 0);
    await page.screenshot({ path: '/home/gewei/workspace/angry_bird/gallery_03_level1_start.png' });
    console.log('📸 截图 3/9: gallery_03_level1_start.png (关卡 1 初始开局)');

    // 4. 满弓拖拽弹弓与抛物线虚线
    const anchor = await page.evaluate(() => window.gameApp.slingshot.anchor);
    await page.mouse.move(anchor.x, anchor.y);
    await page.mouse.down();
    await page.mouse.move(anchor.x - 75, anchor.y + 35, { steps: 8 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: '/home/gewei/workspace/angry_bird/gallery_04_slingshot_drag.png' });
    console.log('📸 截图 4/9: gallery_04_slingshot_drag.png (满弓拉拽 & 预测虚线)');

    // 5. 松手发射 & 小鸟空中飞行
    await page.mouse.up();
    await page.waitForTimeout(300);
    await page.screenshot({ path: '/home/gewei/workspace/angry_bird/gallery_05_bird_in_flight.png' });
    console.log('📸 截图 5/9: gallery_05_bird_in_flight.png (小鸟空中高抛飞行)');

    // 6. 击中物理破坏与结算得分
    await page.waitForTimeout(1200);
    await page.screenshot({ path: '/home/gewei/workspace/angry_bird/gallery_06_impact_destruction.png' });
    console.log('📸 截图 6/9: gallery_06_impact_destruction.png (物理击中破坏 & 得分)');

    // 7. 关卡 2: 木冰双塔 初始开局
    await selectLevel(page, 1);
    await page.screenshot({ path: '/home/gewei/workspace/angry_bird/gallery_07_level2_start.png' });
    console.log('📸 截图 7/9: gallery_07_level2_start.png (关卡 2 初始双塔开局)');

    // 8. 关卡 3: 巨石城堡 初始开局
    await selectLevel(page, 2);
    await page.screenshot({ path: '/home/gewei/workspace/angry_bird/gallery_08_level3_start.png' });
    console.log('📸 截图 8/9: gallery_08_level3_start.png (关卡 3 初始巨石城堡开局)');

    // 9. 关卡编辑器
    await page.click('#btn-editor-toggle');
    await page.waitForTimeout(400);
    await page.mouse.click(800, 500);
    await page.waitForTimeout(200);
    await page.screenshot({ path: '/home/gewei/workspace/angry_bird/gallery_09_level_editor.png' });
    console.log('📸 截图 9/9: gallery_09_level_editor.png (关卡编辑器可视化摆放)');

    await browser.close();
    console.log('\n🎉 全流程 9 张游戏画面截图全部采集完成！');
  } catch (err) {
    console.error('❌ 截图采集异常:', err);
  } finally {
    if (previewProcess) {
      previewProcess.kill('SIGTERM');
    }
  }
}

captureGameplayGallery();
