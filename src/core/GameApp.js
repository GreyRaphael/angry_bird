import {
  PhysicsWorld,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  GROUND_Y,
  PHYSICS_FIXED_DT
} from './PhysicsWorld.js';
import { EnvironmentRenderer } from './EnvironmentRenderer.js';
import { CollisionDamageSystem } from './CollisionDamageSystem.js';
import { InputController } from './InputController.js';

import { Slingshot, SLINGSHOT_MOUNT_HEIGHT } from '../game/Slingshot.js';
import { ParticleSystem } from '../game/ParticleSystem.js';
import { SoundSynthesizer } from '../audio/SoundSynthesizer.js';
import { LevelManager } from '../levels/LevelManager.js';
import { LevelEditor } from '../ui/LevelEditor.js';
import { UIManager } from '../ui/UIManager.js';
import { RedBird, ChuckBird, BombBird, BluesBird } from '../game/BirdTypes.js';
import { Block } from '../game/Block.js';
import { Pig } from '../game/Pig.js';

// ---- 游戏常量 ----
const SLINGSHOT_X = 220;
const SLINGSHOT_ANCHOR_Y = GROUND_Y - SLINGSHOT_MOUNT_HEIGHT; // 550
const LOAD_BUFFER_MS = 800;
const BLOCK_DESTROY_SCORE = 500;
const REMAINING_BIRD_BONUS = 10000;
const BIRD_STOP_SPEED = 0.35;
const WORLD_SETTLE_SPEED = 0.45;
const MIN_EVAL_MS = 400;
const SETTLE_HOLD_MS = 300;
const BIRD_EVAL_TIMEOUT = 7500;
const BIRD_OUT_MARGIN = 100;
const ENTITY_OOB_MARGIN = 80;
const BIRD_QUEUE_SPACING = 35;
const BIRD_QUEUE_OFFSET = 60;
const EXPLOSION_RADIUS = 220;
const EXPLOSION_IMPULSE = 16;
const MAX_FRAME_DT = 100;
const MAX_SUBSTEPS = 5;
const VICTORY_MODAL_DELAY_MS = 600;
const MODAL_IDS = Object.freeze(['main-menu-modal', 'level-select-modal', 'game-over-modal']);

export class GameApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.particleCanvas = document.getElementById('particle-canvas');
    if (!this.canvas || !this.particleCanvas) {
      throw new Error('GameApp initialization failed: missing #game-canvas or #particle-canvas');
    }

    this.ctx = this.canvas.getContext('2d');
    this.particleCtx = this.particleCanvas.getContext('2d');
    if (!this.ctx || !this.particleCtx) {
      throw new Error('GameApp initialization failed: 2D canvas context unavailable');
    }

    // 虚拟世界视口映射参数 (1280×720 等比居中 + HiDPI)
    this.viewport = {
      cssWidth: WORLD_WIDTH,
      cssHeight: WORLD_HEIGHT,
      dpr: 1,
      scale: 1,
      offsetX: 0,
      offsetY: 0
    };

    this.physics = new PhysicsWorld();
    this.environment = new EnvironmentRenderer();
    this.particles = new ParticleSystem(this.particleCanvas);
    this.sound = new SoundSynthesizer();
    this.levelManager = new LevelManager();

    this.slingshot = new Slingshot(SLINGSHOT_X, SLINGSHOT_ANCHOR_Y);
    this.ui = new UIManager(this);
    this.editor = new LevelEditor(this.canvas, this);

    this.birdsQueue = [];
    this.activeBird = null;
    this.flyingBirds = [];
    this.blocks = [];
    this.pigs = [];

    this.currentLevelData = null;
    this.isCustomLevel = false;

    this.score = 0;
    this.pigScore = 0;
    this.blockScore = 0;

    // 显式游戏状态机: menu | playing | settling | ended | editor
    this.state = 'menu';
    this.isEvaluating = false;
    this.levelCompleted = false;
    this.levelElapsedMs = 0;
    this.evalElapsedMs = 0;
    this.settleQuietMs = 0;

    this._victoryTimer = null;
    this._rafId = null;
    this._lastFrameTime = 0;
    this._accumulator = 0;
    this._particlesWereActive = false;

    this.collisionSystem = new CollisionDamageSystem({
      physics: this.physics,
      particles: this.particles,
      sound: this.sound,
      getLevelElapsedMs: () => this.levelElapsedMs,
      onBlockDestroyed: (block) => this._handleBlockDestroyed(block),
      onPigDestroyed: (pig) => this._handlePigDestroyed(pig)
    });

    this.initCanvasSize();
    this._setupSlingshotCallbacks();
    this._setupPhysicsCallbacks();
    this.input = new InputController(this);
  }

  initCanvasSize() {
    const cssWidth = Math.max(1, this.canvas.clientWidth || window.innerWidth || WORLD_WIDTH);
    const cssHeight = Math.max(1, this.canvas.clientHeight || window.innerHeight || WORLD_HEIGHT);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);

    const backingWidth = Math.round(cssWidth * dpr);
    const backingHeight = Math.round(cssHeight * dpr);

    this.canvas.width = backingWidth;
    this.canvas.height = backingHeight;
    this.particles.resize(backingWidth, backingHeight);

    const scale = Math.min(cssWidth / WORLD_WIDTH, cssHeight / WORLD_HEIGHT);
    const offsetX = (cssWidth - WORLD_WIDTH * scale) / 2;
    const offsetY = (cssHeight - WORLD_HEIGHT * scale) / 2;

    this.viewport.cssWidth = cssWidth;
    this.viewport.cssHeight = cssHeight;
    this.viewport.dpr = dpr;
    this.viewport.scale = scale;
    this.viewport.offsetX = offsetX;
    this.viewport.offsetY = offsetY;

    this.slingshot.anchor.x = SLINGSHOT_X;
    this.slingshot.anchor.y = SLINGSHOT_ANCHOR_Y;
    this.environment.invalidate(dpr * scale);
    this._particlesWereActive = true;
  }

  /**
   * 仅更新画布尺寸、世界映射与背景缓存，绝不重置当前关卡或破坏编辑器状态
   */
  handleViewportResize() {
    this.initCanvasSize();
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const scale = this.viewport.scale || 1;
    return {
      x: (localX - this.viewport.offsetX) / scale,
      y: (localY - this.viewport.offsetY) / scale
    };
  }

  worldToScreen(wx, wy) {
    const rect = this.canvas.getBoundingClientRect();
    const scale = this.viewport.scale || 1;
    return {
      x: rect.left + this.viewport.offsetX + wx * scale,
      y: rect.top + this.viewport.offsetY + wy * scale
    };
  }

  isAnyModalOpen() {
    for (let i = 0; i < MODAL_IDS.length; i++) {
      const el = document.getElementById(MODAL_IDS[i]);
      if (el && !el.classList.contains('hidden')) {
        return true;
      }
    }
    return false;
  }

  _setupSlingshotCallbacks() {
    this.slingshot.onStretchCallback = (tension) => {
      this.sound.playSlingshotStretch(tension);
    };

    this.slingshot.onLaunchCallback = (bird) => {
      this.sound.playSwoosh();
      this.ui.dismissTipBanner();
      this.activeBird = bird;
      this.flyingBirds.push(bird);
      this.collisionSystem.registerBird(bird);
      this.state = 'settling';
      this.isEvaluating = true;
      this.evalElapsedMs = 0;
      this.settleQuietMs = 0;
    };
  }

  _setupPhysicsCallbacks() {
    this.physics.onCollisionCallback = (bodyA, bodyB, impulse, normalSpeed) => {
      this.collisionSystem.handleCollision(bodyA, bodyB, impulse, normalSpeed);
    };
  }

  _handleBlockDestroyed(block) {
    const idx = this.blocks.indexOf(block);
    if (idx !== -1) {
      this.blocks[idx] = this.blocks[this.blocks.length - 1];
      this.blocks.pop();
    }
    this.blockScore += BLOCK_DESTROY_SCORE;
    this.score += BLOCK_DESTROY_SCORE;
    this._updateHUD();
  }

  _handlePigDestroyed(pig) {
    const idx = this.pigs.indexOf(pig);
    if (idx !== -1) {
      this.pigs[idx] = this.pigs[this.pigs.length - 1];
      this.pigs.pop();
    }
    this.pigScore += pig.scoreValue;
    this.score += pig.scoreValue;
    this._updateHUD();

    if (this.pigs.length === 0) {
      this.triggerLevelVictory();
    }
  }

  _updateHUD() {
    const levelName = this.currentLevelData?.name || this.levelManager.getCurrentLevel()?.name || '';
    this.ui.updateHUD(levelName, this.score);
  }

  canTriggerActiveBirdAbility() {
    return Boolean(this.activeBird && this.activeBird.canActivateAbility());
  }

  triggerActiveBirdAbility() {
    return this.triggerBirdAbility(this.activeBird);
  }

  triggerBirdAbility(bird) {
    if (!bird) return false;

    const abilityContext = {
      physics: this.physics,
      particles: this.particles,
      sound: this.sound,
      explosionRadius: EXPLOSION_RADIUS,
      explosionImpulse: EXPLOSION_IMPULSE,
      applyExplosionDamage: (affected) => {
        this.collisionSystem.applyExplosionDamage(affected);
      },
      removeBird: (targetBird) => {
        if (!targetBird) return;
        this.collisionSystem.unregisterBird(targetBird);
        this.physics.removeBody(targetBird.body);
      },
      spawnSubBird: (subBird) => {
        if (!subBird) return;
        this.physics.addBody(subBird.body);
        this.collisionSystem.registerBird(subBird);
        this.flyingBirds.push(subBird);
      }
    };

    return bird.triggerAbility(abilityContext);
  }

  createBirdInstance(type, x, y) {
    switch (type) {
      case 'yellow':
        return new ChuckBird(x, y);
      case 'black':
      case 'bomb':
        return new BombBird(x, y);
      case 'blue':
        return new BluesBird(x, y);
      case 'red':
      default:
        return new RedBird(x, y);
    }
  }

  loadLevel(index) {
    if (!this.levelManager.setLevel(index)) return;
    const levelData = this.levelManager.getCurrentLevel();
    this.loadLevelData(levelData);
  }

  loadNextLevel() {
    const nextLevelData = this.levelManager.nextLevel();
    if (nextLevelData) {
      this.loadLevelData(nextLevelData);
    } else {
      this.ui.showModal('level-select-modal');
    }
  }

  restartCurrentLevel() {
    const levelData = this.currentLevelData || this.levelManager.getCurrentLevel();
    if (levelData) {
      this.loadLevelData(levelData);
    }
  }

  _clearParticleLayer() {
    this.particleCtx.setTransform(1, 0, 0, 1, 0, 0);
    this.particles.clear();
    this.particleCtx.clearRect(0, 0, this.particleCanvas.width, this.particleCanvas.height);
    this._particlesWereActive = false;
  }

  loadLevelData(levelData) {
    if (!levelData) return;

    clearTimeout(this._victoryTimer);
    this._victoryTimer = null;

    this.currentLevelData = levelData;
    this.isCustomLevel = levelData.id === 'custom';

    this.physics.clearWorld(WORLD_WIDTH, WORLD_HEIGHT);
    this.collisionSystem.reset();
    this.slingshot.reset();
    this._clearParticleLayer();

    this.score = 0;
    this.pigScore = 0;
    this.blockScore = 0;
    this.isEvaluating = false;
    this.levelCompleted = false;
    this.levelElapsedMs = 0;
    this.evalElapsedMs = 0;
    this.settleQuietMs = 0;
    this.state = this.editor.active ? 'editor' : (this.isAnyModalOpen() ? 'menu' : 'playing');

    this.blocks = [];
    this.pigs = [];
    this.birdsQueue = [];
    this.activeBird = null;
    this.flyingBirds = [];

    // 创建小鸟队列
    const birds = Array.isArray(levelData.birds) ? levelData.birds : [];
    for (let i = 0; i < birds.length; i++) {
      this.birdsQueue.push(this.createBirdInstance(birds[i], 0, 0));
    }

    // 在统一 1280×720 虚拟世界坐标系下直接生成方块（GROUND_Y = 630）
    const blocks = Array.isArray(levelData.blocks) ? levelData.blocks : [];
    const blockBodies = [];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const block = new Block(b.x, b.y, b.w, b.h, b.material);
      this.blocks.push(block);
      this.collisionSystem.registerBlock(block);
      blockBodies.push(block.body);
    }
    this.physics.addBodies(blockBodies);

    // 生成绿猪敌人
    const pigs = Array.isArray(levelData.pigs) ? levelData.pigs : [];
    const pigBodies = [];
    for (let i = 0; i < pigs.length; i++) {
      const p = pigs[i];
      const pig = new Pig(p.x, p.y, p.type);
      this.pigs.push(pig);
      this.collisionSystem.registerPig(pig);
      pigBodies.push(pig.body);
    }
    this.physics.addBodies(pigBodies);

    this._updateHUD();
    this.prepareNextBird();
  }

  prepareNextBird() {
    if (this.birdsQueue.length > 0) {
      const nextBird = this.birdsQueue.shift();
      this.physics.addBody(nextBird.body);
      this.slingshot.attachBird(nextBird);

      // 排队待命的小鸟按各自半径精准贴合在 GROUND_Y 草坪上
      for (let i = 0; i < this.birdsQueue.length; i++) {
        const bird = this.birdsQueue[i];
        bird.setPos(
          this.slingshot.anchor.x - BIRD_QUEUE_OFFSET - i * BIRD_QUEUE_SPACING,
          GROUND_Y - bird.radius
        );
      }
    } else {
      this.slingshot.reset();
    }
  }

  cleanupFlyingBirds() {
    for (let i = 0; i < this.flyingBirds.length; i++) {
      const bird = this.flyingBirds[i];
      this.collisionSystem.unregisterBird(bird);
      if (!bird.removed) {
        this.physics.removeBody(bird.body);
        bird.removed = true;
      }
    }
    this.flyingBirds = [];
    this.activeBird = null;
  }

  triggerLevelVictory() {
    if (this.levelCompleted || this.state === 'ended') return;
    this.levelCompleted = true;
    this.state = 'ended';
    this.isEvaluating = false;
    this.slingshot.isDragging = false;

    // 在延迟前立即锁定剩余小鸟数量，避免 600ms 延迟期间状态漂移
    const remainingBirdsCount = this.birdsQueue.length + (this.slingshot.currentBird ? 1 : 0);

    clearTimeout(this._victoryTimer);
    this._victoryTimer = setTimeout(() => {
      this._victoryTimer = null;
      if (!this.levelCompleted || this.state !== 'ended' || this.editor.active) return;

      this.cleanupFlyingBirds();

      const birdBonus = remainingBirdsCount * REMAINING_BIRD_BONUS;
      const totalScore = this.score + birdBonus;

      const levelData = this.currentLevelData || this.levelManager.getCurrentLevel();
      const starScores = Array.isArray(levelData?.starScores) ? levelData.starScores : [0, Infinity, Infinity];
      let stars = 1;
      if (totalScore >= starScores[2]) stars = 3;
      else if (totalScore >= starScores[1]) stars = 2;

      if (!this.isCustomLevel && levelData && levelData.id !== undefined) {
        this.levelManager.saveProgress(levelData.id, stars, totalScore);
      }
      this.ui.showGameOver(true, this.pigScore, birdBonus, totalScore, stars, this.blockScore);
    }, VICTORY_MODAL_DELAY_MS);
  }

  triggerLevelDefeat() {
    if (this.levelCompleted || this.state === 'ended') return;
    this.state = 'ended';
    this.isEvaluating = false;
    this.slingshot.isDragging = false;

    this.sound.playDefeat?.();
    this.ui.showGameOver(false, this.pigScore, 0, this.score, 0, this.blockScore);
  }

  _isEntityOutOfBounds(pos, margin) {
    return (
      pos.x > WORLD_WIDTH + margin ||
      pos.x < -margin ||
      pos.y > WORLD_HEIGHT + margin
    );
  }

  _cleanupOutOfBoundsEntities() {
    // 清理被击飞出有效游戏区域的绿猪，防止其掉在屏幕外造成关卡软锁
    for (let i = this.pigs.length - 1; i >= 0; i--) {
      const pig = this.pigs[i];
      if (this._isEntityOutOfBounds(pig.body.position, ENTITY_OOB_MARGIN)) {
        this.collisionSystem.unregisterPig(pig);
        this.physics.removeBody(pig.body);
        const clampedX = Math.min(Math.max(pig.body.position.x, 40), WORLD_WIDTH - 40);
        const clampedY = Math.min(Math.max(pig.body.position.y, 40), WORLD_HEIGHT - 40);
        this.sound.playPigPop();
        this.particles.addExplosion(clampedX, clampedY);
        this.particles.addFloatingScore(clampedX, clampedY, pig.scoreValue);
        this._handlePigDestroyed(pig);
      }
    }

    // 清理飞出有效区域的方块残骸，避免其永不静止拖慢回合结算
    for (let i = this.blocks.length - 1; i >= 0; i--) {
      const block = this.blocks[i];
      if (this._isEntityOutOfBounds(block.body.position, ENTITY_OOB_MARGIN)) {
        this.collisionSystem.unregisterBlock(block);
        this.physics.removeBody(block.body);
        this.blocks[i] = this.blocks[this.blocks.length - 1];
        this.blocks.pop();
      }
    }
  }

  _hasActiveWorldMotion() {
    for (let i = 0; i < this.blocks.length; i++) {
      const body = this.blocks[i].body;
      if (!body.isSleeping && Math.hypot(body.velocity.x, body.velocity.y) > WORLD_SETTLE_SPEED) {
        return true;
      }
    }
    for (let i = 0; i < this.pigs.length; i++) {
      const body = this.pigs[i].body;
      if (!body.isSleeping && Math.hypot(body.velocity.x, body.velocity.y) > WORLD_SETTLE_SPEED) {
        return true;
      }
    }
    return false;
  }

  evaluateState(dt) {
    if (!this.isEvaluating || this.state === 'ended' || this.flyingBirds.length === 0) return;

    this.evalElapsedMs += dt;

    // 检查所有飞行中的小鸟（包含蓝鸟分裂出的子鸟），避免提前销毁仍在飞行的子鸟
    // 同时取消 pos.y < -margin 越界判定，保护高抛抛物线射击
    let allBirdsSettled = true;
    for (let i = 0; i < this.flyingBirds.length; i++) {
      const bird = this.flyingBirds[i];
      if (bird.removed) continue;

      const pos = bird.body.position;
      const isOut = this._isEntityOutOfBounds(pos, BIRD_OUT_MARGIN);
      if (isOut) continue;

      const speed = Math.hypot(bird.body.velocity.x, bird.body.velocity.y);
      if (this.evalElapsedMs < MIN_EVAL_MS || (!bird.body.isSleeping && speed >= BIRD_STOP_SPEED)) {
        allBirdsSettled = false;
        break;
      }
    }

    const timedOut = this.evalElapsedMs >= BIRD_EVAL_TIMEOUT;
    if (!timedOut) {
      if (!allBirdsSettled || this._hasActiveWorldMotion()) {
        this.settleQuietMs = 0;
        return;
      }
      this.settleQuietMs += dt;
      if (this.settleQuietMs < SETTLE_HOLD_MS) {
        return;
      }
    }

    this.isEvaluating = false;
    this.cleanupFlyingBirds();

    if (this.pigs.length === 0) {
      this.triggerLevelVictory();
    } else if (this.birdsQueue.length === 0) {
      this.triggerLevelDefeat();
    } else {
      this.state = 'playing';
      this.prepareNextBird();
    }
  }

  startEditorMode() {
    clearTimeout(this._victoryTimer);
    this._victoryTimer = null;
    this.slingshot.isDragging = false;
    this._clearParticleLayer();
    this.state = 'editor';
    this.editor.enable();
  }

  exitEditorMode() {
    this.editor.disable();
    this.state = this.isAnyModalOpen() ? 'menu' : 'playing';
  }

  start() {
    if (this._rafId !== null) return;

    this.ui.showModal('main-menu-modal');
    this.loadLevel(0);

    this._lastFrameTime = performance.now();
    this._accumulator = 0;

    const loop = (now) => {
      this._rafId = requestAnimationFrame(loop);

      const rawDt = now - this._lastFrameTime;
      this._lastFrameTime = now;
      const clampedDt = Math.min(Math.max(rawDt, 0), MAX_FRAME_DT);

      this._accumulator += clampedDt;
      let steps = 0;
      while (this._accumulator >= PHYSICS_FIXED_DT && steps < MAX_SUBSTEPS) {
        this.fixedUpdate(PHYSICS_FIXED_DT);
        this._accumulator -= PHYSICS_FIXED_DT;
        steps++;
      }
      if (steps >= MAX_SUBSTEPS) {
        this._accumulator = 0;
      }

      this.render(clampedDt);
    };

    this._rafId = requestAnimationFrame(loop);
  }

  stop() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  fixedUpdate(dt = PHYSICS_FIXED_DT) {
    if (this.editor.active || this.isAnyModalOpen()) {
      return;
    }

    if (this.state === 'menu') {
      this.state = 'playing';
    }

    this.physics.step(dt);
    this.levelElapsedMs += dt;

    this._cleanupOutOfBoundsEntities();

    if (this.state !== 'ended' && !this.levelCompleted && this.pigs.length === 0 && this.levelElapsedMs > LOAD_BUFFER_MS) {
      this.triggerLevelVictory();
    }

    this.evaluateState(dt);

    // 固定步长下为所有飞行中的鸟生成尾迹，保证各刷新率屏幕密度一致
    for (let i = 0; i < this.flyingBirds.length; i++) {
      const bird = this.flyingBirds[i];
      if (!bird.removed && (bird.state === 'flying' || bird.state === 'ability_used')) {
        const pos = bird.body.position;
        if (Math.random() < 0.6) {
          this.particles.addTrailParticle(pos.x, pos.y);
        }
      }
    }
  }

  /**
   * 保留 update() 兼容入口（供外部或测试脚本手动推进单帧）
   */
  update(dt = PHYSICS_FIXED_DT) {
    this.fixedUpdate(dt);
  }

  _applyWorldTransform(ctx) {
    const { dpr, scale, offsetX, offsetY } = this.viewport;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
  }

  render(dt = PHYSICS_FIXED_DT) {
    const ctx = this.ctx;
    const { offsetX, offsetY } = this.viewport;

    // 仅在非 16:9 出现黑边时填充视口底色，主世界区域由不透明离屏背景直接覆写
    if (offsetX > 0.5 || offsetY > 0.5) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    this._applyWorldTransform(ctx);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.clip();

    this.environment.render(ctx);

    if (this.editor.active) {
      this.editor.drawOverlay(ctx);
      ctx.restore();
      return;
    }

    this.slingshot.drawSlingshotStructure(ctx, 'back');

    for (let i = 0; i < this.birdsQueue.length; i++) {
      this.birdsQueue[i].draw(ctx);
    }
    for (let i = 0; i < this.blocks.length; i++) {
      this.blocks[i].draw(ctx);
    }
    for (let i = 0; i < this.pigs.length; i++) {
      this.pigs[i].draw(ctx);
    }

    if (this.slingshot.currentBird) {
      this.slingshot.currentBird.draw(ctx);
    }

    for (let i = 0; i < this.flyingBirds.length; i++) {
      const bird = this.flyingBirds[i];
      if (bird !== this.slingshot.currentBird && !bird.removed) {
        bird.draw(ctx);
      }
    }

    this.slingshot.drawSlingshotStructure(ctx, 'front');
    this.slingshot.drawTrajectory(ctx, GROUND_Y, this.physics.getGravity());

    ctx.restore();

    this._renderParticles(dt);
  }

  _renderParticles(dt) {
    const hasActive =
      (this.particles.particles?.length ?? 0) > 0 ||
      (this.particles.floatingTexts?.length ?? 0) > 0 ||
      Boolean(this.particles._dirty);

    if (!hasActive && !this._particlesWereActive) {
      return;
    }

    // 先以单位矩阵清空整个粒子后备缓冲，确保 letterbox 边缘无残留
    this.particleCtx.setTransform(1, 0, 0, 1, 0, 0);
    this.particleCtx.clearRect(0, 0, this.particleCanvas.width, this.particleCanvas.height);

    if (hasActive) {
      this._applyWorldTransform(this.particleCtx);
      this.particles.updateAndRender(dt);
      this._particlesWereActive = true;
    } else {
      this._particlesWereActive = false;
    }
  }

  destroy() {
    this.stop();
    clearTimeout(this._victoryTimer);
    this._victoryTimer = null;

    this.input?.destroy?.();
    this.environment?.destroy?.();
    this.physics?.destroy?.();
    this.sound?.destroy?.();
    this.slingshot?.reset?.();
    this.collisionSystem?.reset?.();
    this._clearParticleLayer();
  }
}
