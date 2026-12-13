import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import Matter from 'matter-js';

import {
  PRESET_LEVELS,
  BASE_GROUND_Y,
  BIRD_TYPES,
  BLOCK_MATERIALS,
  PIG_TYPES
} from '../src/levels/LevelData.js';
import { LevelManager, validateLevelData } from '../src/levels/LevelManager.js';
import {
  PhysicsWorld,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  GROUND_Y,
  PHYSICS_FIXED_DT
} from '../src/core/PhysicsWorld.js';
import { Bird, BIRD_COLLISION_GROUP } from '../src/game/Bird.js';
import { RedBird, ChuckBird, BombBird, BluesBird } from '../src/game/BirdTypes.js';
import { Block } from '../src/game/Block.js';
import { Pig } from '../src/game/Pig.js';
import { Slingshot } from '../src/game/Slingshot.js';
import { ParticleSystem, MAX_PARTICLES, MAX_FLOATING_TEXTS } from '../src/game/ParticleSystem.js';
import { SoundSynthesizer } from '../src/audio/SoundSynthesizer.js';

const BLOCK_DESTROY_SCORE = 500;
const REMAINING_BIRD_BONUS = 10000;

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    }
  };
}

function createMockCanvas2D(width = 1280, height = 720) {
  const calls = { clearRect: 0, fillRect: 0, arc: [] };
  const ctx = {
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'miter',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save() {},
    restore() {},
    setTransform() {},
    translate() {},
    rotate() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    fill() {},
    stroke() {},
    fillText() {},
    strokeText() {},
    clearRect() {
      calls.clearRect++;
    },
    fillRect() {
      calls.fillRect++;
    },
    arc(x, y, r) {
      calls.arc.push({ x, y, r });
    }
  };
  return {
    canvas: {
      width,
      height,
      getContext() {
        return ctx;
      }
    },
    ctx,
    calls
  };
}

function createMockAudioContext(initialState = 'running') {
  const created = { oscillators: 0, bufferSources: 0, gains: 0, filters: 0, resumed: 0, closed: 0 };
  const makeParam = (val = 0) => ({
    value: val,
    setValueAtTime(v) { this.value = v; },
    linearRampToValueAtTime(v) { this.value = v; },
    exponentialRampToValueAtTime(v) { this.value = v; },
    cancelScheduledValues() {}
  });

  class MockAudioContext {
    constructor() {
      this.state = initialState;
      this.currentTime = 0;
      this.sampleRate = 44100;
      this.destination = {};
    }
    createGain() {
      created.gains++;
      return { gain: makeParam(1), connect() {}, disconnect() {} };
    }
    createDynamicsCompressor() {
      return {
        threshold: makeParam(-12),
        knee: makeParam(18),
        ratio: makeParam(12),
        attack: makeParam(0.003),
        release: makeParam(0.15),
        connect() {},
        disconnect() {}
      };
    }
    createOscillator() {
      created.oscillators++;
      return {
        type: 'sine',
        frequency: makeParam(440),
        connect() {},
        disconnect() {},
        start() {},
        stop() {}
      };
    }
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData() { return data; }
      };
    }
    createBufferSource() {
      created.bufferSources++;
      return {
        buffer: null,
        loop: false,
        connect() {},
        disconnect() {},
        start() {},
        stop() {}
      };
    }
    createBiquadFilter() {
      created.filters++;
      return {
        type: 'bandpass',
        frequency: makeParam(400),
        connect() {},
        disconnect() {}
      };
    }
    resume() {
      created.resumed++;
      return Promise.resolve();
    }
    close() {
      created.closed++;
      this.state = 'closed';
      return Promise.resolve();
    }
  }

  return { MockAudioContext, created };
}

describe('PRESET_LEVELS geometry, schema, scoring, and Matter.js stability', () => {
  it('contains 20 valid preset levels with sequential IDs, canonical enums, and zero "bomb" entries', () => {
    assert.equal(PRESET_LEVELS.length, 20);
    assert.equal(BASE_GROUND_Y, GROUND_Y);

    const validBirds = new Set(BIRD_TYPES);
    const validMaterials = new Set(BLOCK_MATERIALS);
    const validPigs = new Set(PIG_TYPES);

    PRESET_LEVELS.forEach((lvl, idx) => {
      assert.equal(lvl.id, idx + 1, `Level ${idx} should have id ${idx + 1}`);
      assert.ok(lvl.birds.length > 0, `Level ${lvl.id} must have birds`);
      assert.ok(lvl.pigs.length > 0, `Level ${lvl.id} must have pigs`);

      for (const bird of lvl.birds) {
        assert.notEqual(bird, 'bomb', `Level ${lvl.id} must not use deprecated "bomb"`);
        assert.ok(validBirds.has(bird), `Level ${lvl.id} invalid bird "${bird}"`);
      }
      for (const b of lvl.blocks) {
        assert.ok(validMaterials.has(b.material), `Level ${lvl.id} invalid material "${b.material}"`);
      }
      for (const p of lvl.pigs) {
        assert.ok(validPigs.has(p.type), `Level ${lvl.id} invalid pig type "${p.type}"`);
      }

      const check = validateLevelData(lvl);
      assert.equal(check.valid, true, `Level ${lvl.id} failed validation: ${check.error}`);
    });
  });

  it('keeps all blocks and pigs within virtual world bounds with zero overlaps', () => {
    const EPS = 0.5;
    for (const lvl of PRESET_LEVELS) {
      for (let i = 0; i < lvl.blocks.length; i++) {
        const a = lvl.blocks[i];
        assert.ok(a.x - a.w / 2 >= 0 && a.x + a.w / 2 <= WORLD_WIDTH, `L${lvl.id} block[${i}] X out of bounds`);
        assert.ok(a.y - a.h / 2 >= 0 && a.y + a.h / 2 <= GROUND_Y + EPS, `L${lvl.id} block[${i}] Y out of bounds`);

        for (let j = i + 1; j < lvl.blocks.length; j++) {
          const b = lvl.blocks[j];
          const overlapX = (a.w + b.w) / 2 - Math.abs(a.x - b.x);
          const overlapY = (a.h + b.h) / 2 - Math.abs(a.y - b.y);
          assert.ok(
            overlapX <= EPS || overlapY <= EPS,
            `L${lvl.id} block[${i}] and block[${j}] overlap by (${overlapX.toFixed(2)}, ${overlapY.toFixed(2)})`
          );
        }
      }

      const pigObjs = lvl.pigs.map((p) => ({ ...p, r: new Pig(p.x, p.y, p.type).radius }));
      for (let i = 0; i < pigObjs.length; i++) {
        const p = pigObjs[i];
        assert.ok(p.x - p.r >= 0 && p.x + p.r <= WORLD_WIDTH, `L${lvl.id} pig[${i}] X out of bounds`);
        assert.ok(p.y - p.r >= 0 && p.y + p.r <= GROUND_Y + EPS, `L${lvl.id} pig[${i}] Y out of bounds`);

        for (let j = i + 1; j < pigObjs.length; j++) {
          const q = pigObjs[j];
          const dist = Math.hypot(p.x - q.x, p.y - q.y);
          assert.ok(dist >= p.r + q.r - EPS, `L${lvl.id} pig[${i}] & pig[${j}] overlap`);
        }

        for (let k = 0; k < lvl.blocks.length; k++) {
          const b = lvl.blocks[k];
          const closestX = Math.max(b.x - b.w / 2, Math.min(p.x, b.x + b.w / 2));
          const closestY = Math.max(b.y - b.h / 2, Math.min(p.y, b.y + b.h / 2));
          const dist = Math.hypot(p.x - closestX, p.y - closestY);
          assert.ok(
            dist >= p.r - EPS,
            `L${lvl.id} pig[${i}] overlaps block[${k}] (dist=${dist.toFixed(2)}, r=${p.r})`
          );
        }
      }
    }
  });

  it('has strictly increasing achievable starScores <= maxTheoreticalScore for all 20 levels', () => {
    for (const lvl of PRESET_LEVELS) {
      assert.equal(lvl.starScores.length, 3);
      const [s1, s2, s3] = lvl.starScores;
      assert.ok(s1 > 0 && s1 < s2 && s2 < s3, `L${lvl.id} starScores not strictly increasing`);

      const pigTotal = lvl.pigs.reduce((sum, p) => sum + new Pig(0, 0, p.type).scoreValue, 0);
      const blockTotal = lvl.blocks.length * BLOCK_DESTROY_SCORE;
      const maxBirdBonus = Math.max(0, lvl.birds.length - 1) * REMAINING_BIRD_BONUS;
      const maxTheoreticalScore = pigTotal + blockTotal + maxBirdBonus;

      assert.ok(
        s3 <= maxTheoreticalScore,
        `L${lvl.id} 3-star threshold (${s3}) exceeds maxTheoreticalScore (${maxTheoreticalScore})`
      );
    }
  });

  it('settles all 20 preset levels cleanly in Matter.js 0.19.0 over 120 steps', () => {
    for (const lvl of PRESET_LEVELS) {
      const physics = new PhysicsWorld();
      const entities = [];

      for (const b of lvl.blocks) {
        const block = new Block(b.x, b.y, b.w, b.h, b.material);
        entities.push({ body: block.body, initX: b.x, initY: b.y });
      }
      for (const p of lvl.pigs) {
        const pig = new Pig(p.x, p.y, p.type);
        entities.push({ body: pig.body, initX: p.x, initY: p.y });
      }

      physics.addBodies(entities.map((e) => e.body));
      for (let step = 0; step < 120; step++) {
        physics.step(PHYSICS_FIXED_DT);
      }

      let maxDisp = 0;
      for (const e of entities) {
        const disp = Math.hypot(e.body.position.x - e.initX, e.body.position.y - e.initY);
        if (disp > maxDisp) maxDisp = disp;
        const speed = Math.hypot(e.body.velocity.x, e.body.velocity.y);
        assert.ok(
          e.body.isSleeping || speed < 0.25,
          `L${lvl.id} body failed to settle (sleeping=${e.body.isSleeping}, speed=${speed.toFixed(3)})`
        );
      }
      assert.ok(maxDisp < 10, `L${lvl.id} excessive settling displacement: ${maxDisp.toFixed(2)}px`);
      physics.destroy();
    }
  });
});

describe('LevelManager & validateLevelData', () => {
  const originalLocalStorage = globalThis.localStorage;
  let memoryStorage;

  beforeEach(() => {
    memoryStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: memoryStorage,
      configurable: true,
      writable: true
    });
  });

  afterEach(() => {
    if (originalLocalStorage === undefined) {
      delete globalThis.localStorage;
    } else {
      Object.defineProperty(globalThis, 'localStorage', {
        value: originalLocalStorage,
        configurable: true,
        writable: true
      });
    }
  });

  it('recovers from corrupt JSON and non-object localStorage payloads', () => {
    memoryStorage.setItem('angry_birds_progress', '{not-valid-json');
    const lm1 = new LevelManager();
    assert.equal(Object.keys(lm1.progress).length, 20);
    assert.deepEqual(lm1.getProgress(1), { stars: 0, highScore: 0 });
    assert.equal(memoryStorage.getItem('angry_birds_progress'), null);

    memoryStorage.setItem('angry_birds_progress', '["bad-array"]');
    const lm2 = new LevelManager();
    assert.deepEqual(lm2.getProgress(1), { stars: 0, highScore: 0 });
    assert.equal(memoryStorage.getItem('angry_birds_progress'), null);
  });

  it('merges partial localStorage entries and clamps out-of-range/NaN stars and scores', () => {
    memoryStorage.setItem(
      'angry_birds_progress',
      JSON.stringify({
        1: { stars: 99, highScore: 42100.9 },
        2: { stars: -5, highScore: -100 },
        3: { stars: 'NaN', highScore: 'oops' },
        999: { stars: 3, highScore: 99999 }
      })
    );
    const lm = new LevelManager();
    assert.deepEqual(lm.getProgress(1), { stars: 3, highScore: 42100 });
    assert.deepEqual(lm.getProgress(2), { stars: 0, highScore: 0 });
    assert.deepEqual(lm.getProgress(3), { stars: 0, highScore: 0 });
    assert.deepEqual(lm.getProgress(20), { stars: 0, highScore: 0 });
    assert.equal(lm.progress[999], undefined);
  });

  it('ignores "custom" and invalid level IDs in saveProgress and rejects non-integer setLevel', () => {
    const lm = new LevelManager();
    assert.equal(lm.saveProgress('custom', 3, 50000), false);
    assert.equal(lm.saveProgress(999, 3, 50000), false);
    assert.equal(lm.saveProgress(1, 5, 25000), true);
    assert.deepEqual(lm.getProgress(1), { stars: 3, highScore: 25000 });

    assert.equal(lm.setLevel(1.5), false);
    assert.equal(lm.setLevel('0'), false);
    assert.equal(lm.setLevel(NaN), false);
    assert.equal(lm.setLevel(-1), false);
    assert.equal(lm.setLevel(20), false);
    assert.equal(lm.setLevel(19), true);
    assert.equal(lm.hasNextLevel(), false);
  });

  it('validates custom level payloads and normalizes legacy "bomb" to "black"', () => {
    const ok = validateLevelData({
      id: 'custom',
      name: 'Test',
      birds: ['red', 'bomb', 'yellow'],
      blocks: [{ x: 800, y: 610, w: 40, h: 40, material: 'wood' }],
      pigs: [{ x: 840, y: 613, type: 'normal' }],
      starScores: [10000, 20000, 30000]
    });
    assert.equal(ok.valid, true);
    assert.deepEqual(ok.data.birds, ['red', 'black', 'yellow']);

    assert.equal(validateLevelData(null).valid, false);
    assert.equal(validateLevelData({ blocks: {}, pigs: [] }).valid, false);
    assert.equal(validateLevelData({ blocks: [], pigs: 'nope' }).valid, false);
    assert.equal(
      validateLevelData({
        blocks: [{ x: 800, y: 600, w: 0, h: 40, material: 'wood' }],
        pigs: []
      }).valid,
      false
    );
    assert.equal(
      validateLevelData({
        blocks: [{ x: NaN, y: 600, w: 40, h: 40, material: 'wood' }],
        pigs: []
      }).valid,
      false
    );
    assert.equal(
      validateLevelData({
        blocks: [{ x: 800, y: 600, w: 40, h: 40, material: 'titanium' }],
        pigs: []
      }).valid,
      false
    );
    assert.equal(
      validateLevelData({
        blocks: [],
        pigs: [{ x: 800, y: 600, type: 'dragon' }]
      }).valid,
      false
    );
    assert.equal(
      validateLevelData({
        blocks: [],
        pigs: [],
        starScores: [30000, 20000, 10000]
      }).valid,
      false
    );
  });
});

describe('Bird / BirdTypes, Slingshot, and PhysicsWorld invariants', () => {
  it('preserves exact custom density per bird type after launch', () => {
    const cases = [
      { bird: new RedBird(100, 100), expectedDensity: 0.003 },
      { bird: new ChuckBird(100, 100), expectedDensity: 0.0028 },
      { bird: new BombBird(100, 100), expectedDensity: 0.005 },
      { bird: new BluesBird(100, 100), expectedDensity: 0.0022 }
    ];

    for (const { bird, expectedDensity } of cases) {
      assert.equal(bird.body.collisionFilter.group, BIRD_COLLISION_GROUP);
      assert.equal(bird.body.isStatic, true);
      bird.launch({ x: 10, y: -5 });
      assert.equal(bird.body.isStatic, false);
      assert.ok(
        Math.abs(bird.body.density - expectedDensity) < 1e-6,
        `${bird.type} density expected ${expectedDensity}, got ${bird.body.density}`
      );
    }
  });

  it('enforces RedBird no-ability and ChuckBird speed cap <= 42', () => {
    const red = new RedBird(200, 300);
    red.launch({ x: 12, y: -6 });
    assert.equal(red.canActivateAbility(), false);
    assert.equal(red.triggerAbility(), false);

    const chuck = new ChuckBird(200, 300);
    chuck.launch({ x: 25, y: 0 });
    assert.equal(chuck.triggerAbility(), true);
    const boostedSpeed = Math.hypot(chuck.body.velocity.x, chuck.body.velocity.y);
    assert.ok(boostedSpeed <= 42 + 1e-6, `Chuck speed should cap at 42, got ${boostedSpeed}`);
    assert.ok(boostedSpeed >= 28);
    assert.equal(chuck.triggerAbility(), false, 'Chuck ability must only trigger once');
  });

  it('splits BluesBird perpendicularly with collision group -1 and non-triggerable sub-birds', () => {
    const blue = new BluesBird(400, 300);
    blue.launch({ x: 15, y: 0 });
    const spawned = [];
    const triggered = blue.triggerAbility({
      spawnSubBird(sub) {
        spawned.push(sub);
      }
    });

    assert.equal(triggered, true);
    assert.equal(spawned.length, 2);
    for (const sub of spawned) {
      assert.equal(sub.body.collisionFilter.group, BIRD_COLLISION_GROUP);
      assert.equal(sub.canTriggerAbility, false);
      assert.equal(sub.triggerAbility(), false);
      // Horizontal flight => perpendicular offset along Y
      assert.ok(Math.abs(sub.body.position.x - 400) < 1e-6);
      assert.ok(Math.abs(sub.body.position.y - 300) > sub.radius * 2);
    }
    assert.ok(spawned[0].body.position.y < 300 && spawned[1].body.position.y > 300);
  });

  it('applies BombBird blast damage, caps explosion velocity <= 24, and removes bomb body', () => {
    const physics = new PhysicsWorld();
    const bomb = new BombBird(600, 500);
    const targetPig = new Pig(640, 500, 'normal');
    physics.addBodies([bomb.body, targetPig.body]);

    bomb.launch({ x: 5, y: 0 });
    bomb.hasCollided = true; // BombBird allows post-collision detonation
    assert.equal(bomb.canActivateAbility(), true);

    let damagedEntries = [];
    let removedBird = null;
    const ok = bomb.triggerAbility({
      physics,
      explosionRadius: 220,
      explosionImpulse: 30, // intentionally high to test velocity cap
      applyExplosionDamage(affected) {
        damagedEntries = affected;
      },
      removeBird(b) {
        removedBird = b;
        physics.removeBody(b.body);
      }
    });

    assert.equal(ok, true);
    assert.equal(bomb.removed, true);
    assert.equal(removedBird, bomb);
    assert.equal(physics.getBodies().includes(bomb.body), false);
    assert.equal(damagedEntries.length, 1);
    assert.equal(damagedEntries[0].body, targetPig.body);
    assert.ok(damagedEntries[0].damage > 100);

    const speed = Math.hypot(targetPig.body.velocity.x, targetPig.body.velocity.y);
    assert.ok(speed <= 24 + 1e-6, `Explosion velocity must cap at 24, got ${speed}`);
    physics.destroy();
  });

  it('clamps Slingshot drags forward-only (vx > 0) and matches Matter.js Verlet flight (< 0.5px over 90 steps)', () => {
    const anchorX = 220;
    const anchorY = 550;
    const slingshot = new Slingshot(anchorX, anchorY);
    const bird = new RedBird(anchorX, anchorY);
    slingshot.attachBird(bird);

    // Drag to the RIGHT of anchor => must clamp to left hemisphere so launch vx > 0
    assert.equal(slingshot.handlePointerDown(anchorX + 10, anchorY + 20), true);
    slingshot.handlePointerMove(anchorX + 60, anchorY + 40);
    assert.ok(slingshot.dragPos.x < anchorX, `dragPos.x (${slingshot.dragPos.x}) must remain < anchor.x`);

    let launched = null;
    slingshot.onLaunchCallback = (b) => { launched = b; };
    slingshot.handlePointerUp();
    assert.ok(launched && launched.body.velocity.x > 0, 'Launch must always go forward (vx > 0)');

    // Verlet trajectory accuracy test over 90 steps
    const physics = new PhysicsWorld();
    const bird2 = new RedBird(anchorX, anchorY);
    physics.addBody(bird2.body);
    const slingshot2 = new Slingshot(anchorX, anchorY);
    slingshot2.attachBird(bird2);

    assert.equal(slingshot2.handlePointerDown(anchorX, anchorY), true);
    slingshot2.handlePointerMove(anchorX - 50, anchorY + 65);

    const { ctx } = createMockCanvas2D();
    slingshot2.drawTrajectory(ctx, GROUND_Y, physics.getGravity());
    const predX = Float32Array.from(slingshot2._trajX);
    const predY = Float32Array.from(slingshot2._trajY);

    slingshot2.handlePointerUp();

    let maxDrift = 0;
    for (let step = 1; step <= 90; step++) {
      physics.step(PHYSICS_FIXED_DT);
      const drift = Math.hypot(
        bird2.body.position.x - predX[step],
        bird2.body.position.y - predY[step]
      );
      if (drift > maxDrift) maxDrift = drift;
    }

    assert.ok(maxDrift < 0.5, `Trajectory drift over 90 steps should be < 0.5px, got ${maxDrift.toFixed(6)}px`);
    physics.destroy();
  });

  it('wakes sleeping static birds on launch after sitting idle on the slingshot (> 60 ticks)', () => {
    const physics = new PhysicsWorld();
    const anchorX = 220;
    const anchorY = 550;
    const slingshot = new Slingshot(anchorX, anchorY);
    const bird = new RedBird(anchorX, anchorY);

    physics.addBody(bird.body);
    slingshot.attachBird(bird);

    // Step 90 frames (1.5s) while bird sits static on slingshot so Matter.js puts it to sleep
    for (let i = 0; i < 90; i++) {
      physics.step(PHYSICS_FIXED_DT);
    }
    assert.equal(bird.body.isSleeping, true, 'Static bird should be asleep after > 60 idle ticks');

    assert.equal(slingshot.handlePointerDown(anchorX, anchorY), true);
    slingshot.handlePointerMove(anchorX - 70, anchorY + 35);

    const { ctx } = createMockCanvas2D();
    slingshot.drawTrajectory(ctx, GROUND_Y, physics.getGravity());
    const predX = Float32Array.from(slingshot._trajX);
    const predY = Float32Array.from(slingshot._trajY);

    const launchPosX = bird.body.position.x;
    slingshot.handlePointerUp();

    assert.equal(bird.body.isStatic, false, 'Launched bird must be dynamic');
    assert.equal(bird.body.isSleeping, false, 'Launched bird must be woken from sleep');

    let maxDrift = 0;
    for (let step = 1; step <= 45; step++) {
      physics.step(PHYSICS_FIXED_DT);
      const drift = Math.hypot(
        bird.body.position.x - predX[step],
        bird.body.position.y - predY[step]
      );
      if (drift > maxDrift) maxDrift = drift;
    }

    assert.ok(
      bird.body.position.x - launchPosX > 300,
      `Launched bird must physically advance forward, moved ${(bird.body.position.x - launchPosX).toFixed(1)}px`
    );
    assert.ok(maxDrift < 0.5, `Woken bird trajectory drift should be < 0.5px, got ${maxDrift.toFixed(6)}px`);

    // ChuckBird boost must also wake a sleeping body before applying boost velocity
    const chuck = new ChuckBird(300, 300);
    physics.addBody(chuck.body);
    chuck.launch({ x: 5, y: 0 });
    Matter.Sleeping.set(chuck.body, true);
    assert.equal(chuck.triggerAbility(), true);
    assert.equal(chuck.body.isSleeping, false);

    physics.destroy();
  });
});

describe('ParticleSystem & SoundSynthesizer invariants', () => {
  it('enforces pool caps, recycles expired particles, scales by dt, and clears canvas cleanly', () => {
    const { canvas, calls } = createMockCanvas2D();
    const ps = new ParticleSystem(canvas);

    for (let i = 0; i < MAX_PARTICLES + 50; i++) {
      ps.addTrailParticle(100, 100);
    }
    assert.equal(ps.particles.length, MAX_PARTICLES);

    for (let i = 0; i < MAX_FLOATING_TEXTS + 10; i++) {
      ps.addFloatingScore(100, 100, 500);
    }
    assert.equal(ps.floatingTexts.length, MAX_FLOATING_TEXTS);

    const clearsBefore = calls.clearRect;
    ps.clear();
    assert.equal(ps.particles.length, 0);
    assert.equal(ps.floatingTexts.length, 0);
    assert.equal(calls.clearRect, clearsBefore + 1);
    assert.equal(ps._particlePool.length, MAX_PARTICLES);

    // Idle update skips clearRect when _dirty is false
    const clearsAfterClear = calls.clearRect;
    ps.updateAndRender(16.6667);
    assert.equal(calls.clearRect, clearsAfterClear);

    // dt scaling: 33.333ms moves twice as far as 16.6667ms
    ps.addFloatingScore(100, 200, 5000);
    ps.updateAndRender(1000 / 60);
    const yAfter1x = ps.floatingTexts[0].y;
    ps.updateAndRender(2000 / 60);
    const yAfter2x = ps.floatingTexts[0].y;
    assert.ok(Math.abs((200 - yAfter1x) - 2) < 1e-6);
    assert.ok(Math.abs((yAfter1x - yAfter2x) - 4) < 1e-6);
  });

  it('safely handles suspended AudioContext, mute toggling, throttling, and destroy', () => {
    const originalAC = globalThis.AudioContext;
    const { MockAudioContext, created } = createMockAudioContext('suspended');
    globalThis.AudioContext = MockAudioContext;

    try {
      const sound = new SoundSynthesizer();
      // While suspended: triggers resume, does NOT throw or schedule oscillators
      sound.playSwoosh();
      sound.playExplosion();
      sound.playImpact('wood', 5);
      assert.ok(created.resumed >= 1);
      assert.equal(created.oscillators, 0);
      assert.equal(created.bufferSources, 0);

      // Running state: plays tones and enforces mute + per-material throttle
      sound.ctx.state = 'running';
      sound.playImpact('wood', 5);
      sound.playImpact('wood', 5); // throttled
      sound.playImpact('glass', 5); // separate throttle key => allowed
      assert.equal(created.oscillators, 2);

      assert.equal(sound.toggleMute(), true);
      assert.equal(sound.masterGain.gain.value, 0);
      sound.playClick();
      assert.equal(created.oscillators, 2);

      sound.destroy();
      assert.equal(created.closed, 1);
      assert.equal(sound.ctx, null);
      assert.equal(sound.initialized, false);
    } finally {
      if (originalAC === undefined) {
        delete globalThis.AudioContext;
      } else {
        globalThis.AudioContext = originalAC;
      }
    }
  });
});
