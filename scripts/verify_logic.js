import { chromium } from 'playwright';

const BASE_URL = 'http://localhost:3000';
const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`);
}

async function waitForServer(url, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 200) return true;
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`server not reachable: ${url}`);
}

async function main() {
  await waitForServer(BASE_URL);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(300);

  // Enter level 1 directly
  await page.evaluate(() => {
    window.gameApp.loadLevel(0);
    document.querySelectorAll('.modal-overlay').forEach((m) => m.classList.add('hidden'));
  });
  await page.waitForTimeout(600); // physics settle

  // 1. State invariants after load
  const st = await page.evaluate(() => {
    const app = window.gameApp;
    const groundY = app.canvas.height - 90;
    const slingshotBottom = app.slingshot.anchor.y + 80;
    const firstBlockBottom = app.blocks.length
      ? app.blocks[0].body.position.y + app.blocks[0].height / 2
      : null;
    const waitingBirdBottom = app.birdsQueue.length
      ? app.birdsQueue[0].body.position.y + app.birdsQueue[0].radius
      : null;
    const activeBird = app.activeBird;
    return {
      groundY,
      slingshotBottom,
      firstBlockBottom,
      waitingBirdBottom,
      blocks: app.blocks.length,
      pigs: app.pigs.length,
      queue: app.birdsQueue.length,
      hasActive: !!activeBird,
      activeIsAiming: activeBird ? activeBird.state === 'aiming' : false,
      currentBirdAiming: app.slingshot.currentBird
        ? app.slingshot.currentBird.state === 'aiming'
        : false,
    };
  });

  check('level1: blocks present', st.blocks > 0, `blocks=${st.blocks}`);
  check('level1: pigs present', st.pigs > 0, `pigs=${st.pigs}`);
  check('level1: bird queue present', st.queue > 0, `queue=${st.queue}`);
  check('level1: bird attached to slingshot & aiming', st.currentBirdAiming);
  check(
    'plane: slingshot base on ground',
    Math.abs(st.slingshotBottom - st.groundY) < 1,
    `base=${st.slingshotBottom} ground=${st.groundY}`
  );
  if (st.firstBlockBottom !== null) {
    check(
      'plane: block base on ground (within 1.5px)',
      Math.abs(st.firstBlockBottom - st.groundY) < 1.5,
      `blockBottom=${st.firstBlockBottom} ground=${st.groundY}`
    );
  }
  if (st.waitingBirdBottom !== null) {
    check(
      'plane: waiting bird bottom on ground (within 3px)',
      Math.abs(st.waitingBirdBottom - st.groundY) < 3,
      `birdBottom=${st.waitingBirdBottom} ground=${st.groundY}`
    );
  }

  // 2. Trajectory prediction vs launch direction & magnitude
  const anchor = await page.evaluate(() => window.gameApp.slingshot.anchor);
  await page.mouse.move(anchor.x, anchor.y);
  await page.mouse.down();
  await page.mouse.move(anchor.x - 70, anchor.y + 35, { steps: 6 });
  await page.waitForTimeout(120);

  const traj = await page.evaluate(() => {
    const ss = window.gameApp.slingshot;
    return {
      isDragging: ss.isDragging,
      drag: { x: ss.dragPos.x, y: ss.dragPos.y },
      anchor: { x: ss.anchor.x, y: ss.anchor.y },
    };
  });
  check('slingshot: isDragging true while held', traj.isDragging);

  // Capture predicted launch velocity (same formula as Slingshot.handlePointerUp)
  const pred = await page.evaluate(() => {
    const ss = window.gameApp.slingshot;
    const dx = ss.anchor.x - ss.dragPos.x;
    const dy = ss.anchor.y - ss.dragPos.y;
    const f = 0.42;
    return { vx: dx * f, vy: dy * f };
  });

  await page.mouse.up();
  await page.waitForTimeout(80);

  const actual = await page.evaluate(() => {
    const b = window.gameApp.activeBird;
    if (!b) return null;
    return { vx: b.body.velocity.x, vy: b.body.velocity.y, state: b.state };
  });
  check('launch: activeBird set & flying', actual && actual.state === 'flying');

  if (actual && pred) {
    // After launch + ~1-2 physics steps, air resistance reduces velocity slightly.
    // Direction (angle) should match prediction; magnitude drifts within ~10%.
    const predAng = Math.atan2(pred.vy, pred.vx);
    const actAng = Math.atan2(actual.vy, actual.vx);
    const angErr = Math.abs(predAng - actAng);
    check(
      'launch: direction (angle) matches prediction',
      angErr < 0.05,
      `predAng=${(predAng * 180 / Math.PI).toFixed(1)} actAng=${(actAng * 180 / Math.PI).toFixed(1)}`
    );
    const magRatio = Math.hypot(actual.vx, actual.vy) / Math.hypot(pred.vx, pred.vy);
    check(
      'launch: magnitude within 12% of predicted (air resistance)',
      magRatio > 0.88 && magRatio < 1.02,
      `pred=${Math.hypot(pred.vx, pred.vy).toFixed(2)} actual=${Math.hypot(actual.vx, actual.vy).toFixed(2)} ratio=${magRatio.toFixed(3)}`
    );
  }

  // 3. Wait for bird to stop or leave
  await page.waitForTimeout(2000);

  // 4. Trigger ability: level 2 has yellow first
  await page.evaluate(() => window.gameApp.loadLevel(1));
  await page.waitForTimeout(400);

  const anchor2 = await page.evaluate(() => window.gameApp.slingshot.anchor);
  await page.mouse.move(anchor2.x, anchor2.y);
  await page.mouse.down();
  await page.mouse.move(anchor2.x - 80, anchor2.y + 40, { steps: 6 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  await page.waitForTimeout(200);

  const beforeAbility = await page.evaluate(() => {
    const b = window.gameApp.activeBird;
    return b ? { state: b.state, abilityUsed: b.abilityUsed, type: b.type } : null;
  });
  check('level2: first bird is yellow', beforeAbility && beforeAbility.type === 'yellow');
  check('level2: bird flying before ability', beforeAbility && beforeAbility.state === 'flying');

  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  const afterAbility = await page.evaluate(() => {
    const b = window.gameApp.activeBird;
    return b ? { state: b.state, abilityUsed: b.abilityUsed } : null;
  });
  check(
    'yellow: ability triggered (state -> ability_used)',
    afterAbility && afterAbility.state === 'ability_used' && afterAbility.abilityUsed
  );

  // 5. Editor grid snapping
  await page.evaluate(() => {
    window.gameApp.editor.editorBlocks = [];
    window.gameApp.editor.editorPigs = [];
    window.gameApp.startEditorMode();
  });
  await page.waitForTimeout(150);
  await page.mouse.click(403, 297);
  await page.waitForTimeout(100);
  const snap = await page.evaluate(() => {
    if (window.gameApp.editor.editorBlocks.length === 0) return null;
    const b = window.gameApp.editor.editorBlocks[0];
    return { x: b.x, y: b.y, snappedX: b.x % 40 === 0, snappedY: b.y % 40 === 0 };
  });
  check(
    'editor: placed block snapped to 40px grid',
    snap && snap.snappedX && snap.snappedY,
    `pos=(${snap && snap.x},${snap && snap.y})`
  );

  // editor pig placement
  await page.evaluate(() => {
    document.querySelectorAll('.btn-tool[data-tool]').forEach((b) => b.classList.remove('active'));
    const pigBtn = document.querySelector('.btn-tool[data-tool="pig-normal"]');
    if (pigBtn) {
      pigBtn.classList.add('active');
      window.gameApp.editor.selectedTool = 'pig-normal';
    }
  });
  await page.mouse.click(600, 400);
  await page.waitForTimeout(100);
  const pigSnap = await page.evaluate(() => {
    if (window.gameApp.editor.editorPigs.length === 0) return null;
    const p = window.gameApp.editor.editorPigs[0];
    return { x: p.x, y: p.y, snappedX: p.x % 40 === 0, snappedY: p.y % 40 === 0 };
  });
  check(
    'editor: placed pig snapped to 40px grid',
    pigSnap && pigSnap.snappedX && pigSnap.snappedY,
    `pos=(${pigSnap && pigSnap.x},${pigSnap && pigSnap.y})`
  );

  // 6. Page errors
  check('no pageerrors during verification', pageErrors.length === 0, `count=${pageErrors.length}`);

  await page.screenshot({ path: './playwright_logic_verification.png' });
  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.log('Failures:');
    failed.forEach((f) => console.log(`  - ${f.name}: ${f.detail}`));
    process.exit(1);
  }
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(2);
});
