import Matter from 'matter-js';
import { PhysicsWorld } from './PhysicsWorld.js';
import { Slingshot, SLINGSHOT_MOUNT_HEIGHT } from '../game/Slingshot.js';
import { ParticleSystem } from '../game/ParticleSystem.js';
import { SoundSynthesizer } from '../audio/SoundSynthesizer.js';
import { LevelManager } from '../levels/LevelManager.js';
import { LevelEditor } from '../ui/LevelEditor.js';
import { UIManager } from '../ui/UIManager.js';
import { BASE_GROUND_Y } from '../levels/LevelData.js';

import { RedBird, ChuckBird, BombBird, BluesBird } from '../game/BirdTypes.js';
import { Block } from '../game/Block.js';
import { Pig } from '../game/Pig.js';

// ---- 游戏常量 ----
const GROUND_HEIGHT = 90;              // 地面区域高度 (px)
const SLINGSHOT_X = 220;               // 弹弓 X 坐标
const LOAD_BUFFER_MS = 800;            // 关卡加载后忽略碰撞的缓冲时间 (ms)
const MIN_COLLISION_IMPULSE = 2.0;     // 碰撞冲击力阈值 (忽略微小碰撞)
const BLOCK_DESTROY_SCORE = 500;       // 方块被摧毁基础分值
const BLOCK_DAMAGE_MULTIPLIER = 10;    // 碰撞冲击力 → 方块伤害倍率
const PIG_DAMAGE_MULTIPLIER = 18;      // 碰撞冲击力 → 猪伤害倍率
const BIRD_STOP_SPEED = 0.35;          // 判定小鸟停止的速度阈值
const BIRD_EVAL_TIMEOUT = 7500;        // 评估超时时间 (ms)
const BIRD_OUT_MARGIN = 100;           // 超出屏幕判定边距 (px)
const REMAINING_BIRD_BONUS = 10000;    // 每只剩余鸟的奖励分值
const RESIZE_DEBOUNCE_MS = 300;        // 窗口 resize 防抖延迟 (ms)
const BIRD_QUEUE_SPACING = 35;         // 排队小鸟之间的间距 (px)
const BIRD_QUEUE_OFFSET = 60;          // 排队小鸟距弹弓的起始偏移 (px)
const EXPLOSION_RADIUS = 220;          // 黑鸟爆炸半径
const EXPLOSION_FORCE = 0.35;          // 黑鸟爆炸力度

export class GameApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.particleCanvas = document.getElementById('particle-canvas');
    this.ctx = this.canvas.getContext('2d');

    this.physics = new PhysicsWorld();
    this.particles = new ParticleSystem(this.particleCanvas);
    this.sound = new SoundSynthesizer();
    this.levelManager = new LevelManager();

    this.slingshot = new Slingshot(SLINGSHOT_X, 520);
    this.ui = new UIManager(this);
    this.editor = new LevelEditor(this.canvas, this);

    this.birdsQueue = [];
    this.activeBird = null;
    this.flyingBirds = []; // 追踪所有飞行中的鸟（含蓝鸟分裂子弹）
    this.blocks = [];
    this.pigs = [];

    this.score = 0;
    this.pigScore = 0;
    this.isEvaluating = false;
    this.levelCompleted = false;
    this.evalTimer = 0;
    this.loadTime = 0; // 静置缓冲时间防止开局破损
    this._resizeTimer = null; // resize 防抖计时器

    this.initCanvasSize();
    this.setupEventListeners();
    this.setupPhysicsCallbacks();
  }

  initCanvasSize() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.canvas.width = width;
    this.canvas.height = height;
    this.particles.resize(width, height);

    const groundY = height - GROUND_HEIGHT;
    this.physics.initBounds(width, height);
    this.slingshot.anchor = { x: SLINGSHOT_X, y: groundY - SLINGSHOT_MOUNT_HEIGHT };
  }

  setupEventListeners() {
    // 窗口 resize 防抖：避免每次微小尺寸变化都重置关卡
    window.addEventListener('resize', () => {
      clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(() => {
        this.initCanvasSize();
        this.restartCurrentLevel();
      }, RESIZE_DEBOUNCE_MS);
    });

    const getEventPos = (e) => {
      if (e.touches && e.touches.length > 0) {
        return { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
      if (e.changedTouches && e.changedTouches.length > 0) {
        return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
      }
      return { x: e.clientX ?? 0, y: e.clientY ?? 0 };
    };

    const onPointerDown = (e) => {
      this.sound.ensureContext();
      const { x, y } = getEventPos(e);

      if (this.editor.active) {
        this.editor.handleCanvasClick(x, y);
        return;
      }

      if (this.slingshot.handlePointerDown(x, y)) {
        return;
      }

      if (this.activeBird && this.activeBird.state === 'flying') {
        this.triggerBirdAbility(this.activeBird);
      }
    };

    const onPointerMove = (e) => {
      if (this.editor.active) return;
      // 拖拽弹弓时阻止移动端页面滚动
      if (this.slingshot.isDragging && e.cancelable) {
        e.preventDefault();
      }
      const { x, y } = getEventPos(e);
      this.slingshot.handlePointerMove(x, y);
    };

    const onPointerUp = () => {
      if (this.editor.active) return;
      this.slingshot.handlePointerUp();
    };

    this.canvas.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);
    window.addEventListener('mouseleave', onPointerUp);
    window.addEventListener('blur', onPointerUp);

    // 触摸事件使用 passive: false 以允许 preventDefault 阻止滚动
    this.canvas.addEventListener('touchstart', onPointerDown, { passive: false });
    window.addEventListener('touchmove', onPointerMove, { passive: false });
    window.addEventListener('touchend', onPointerUp);
    window.addEventListener('touchcancel', onPointerUp);

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        if (this.activeBird && this.activeBird.state === 'flying') {
          this.triggerBirdAbility(this.activeBird);
        }
      }
    });

    this.slingshot.onStretchCallback = (tension) => {
      this.sound.playSlingshotStretch(tension);
    };

    this.slingshot.onLaunchCallback = (bird) => {
      this.sound.playSwoosh();
      this.activeBird = bird;
      this.flyingBirds.push(bird);
      this.isEvaluating = true;
      this.evalTimer = Date.now();
    };
  }

  setupPhysicsCallbacks() {
    this.physics.onCollisionCallback = (bodyA, bodyB, impulse, speed) => {
      // 刚加载前缓冲期属于静止微调状态，忽略开局破坏
      if (Date.now() - this.loadTime < LOAD_BUFFER_MS) return;
      if (impulse < MIN_COLLISION_IMPULSE) return;

      // 静态地面碰撞不造成结构破坏 (防止建筑底座在地面被重力静压力震碎)
      if (bodyA.label === 'ground' || bodyB.label === 'ground') return;

      const block = this.blocks.find(b => b.body === bodyA || b.body === bodyB);
      if (block) {
        this.sound.playImpact(block.material, impulse);
        const pos = block.body.position;
        this.particles.addDebris(pos.x, pos.y, block.getMaterialConfig(block.material).color, Math.min(Math.round(impulse * 2), 10));

        if (block.takeDamage(impulse * BLOCK_DAMAGE_MULTIPLIER)) {
          Matter.World.remove(this.physics.world, block.body);
          this.blocks = this.blocks.filter(b => b !== block);
          this.score += BLOCK_DESTROY_SCORE;
          this.ui.updateHUD(this.levelManager.getCurrentLevel().name, this.score);
        }
      }

      const pig = this.pigs.find(p => p.body === bodyA || p.body === bodyB);
      if (pig) {
        if (pig.takeDamage(impulse * PIG_DAMAGE_MULTIPLIER)) {
          this.sound.playPigPop();
          const pos = pig.body.position;
          this.particles.addExplosion(pos.x, pos.y);
          this.particles.addFloatingScore(pos.x, pos.y, pig.scoreValue);

          Matter.World.remove(this.physics.world, pig.body);
          this.pigs = this.pigs.filter(p => p !== pig);

          this.score += pig.scoreValue;
          this.pigScore += pig.scoreValue;
          this.ui.updateHUD(this.levelManager.getCurrentLevel().name, this.score);

          // 猪全灭即刻触发胜利逻辑
          if (this.pigs.length === 0) {
            this.triggerLevelVictory();
          }
        }
      }
    };
  }

  triggerBirdAbility(bird) {
    if (!bird || !bird.triggerAbility()) return;

    if (bird.type === 'yellow') {
      this.sound.playBoost();
      const pos = bird.body.position;
      for (let i = 0; i < 15; i++) {
        this.particles.addTrailParticle(pos.x, pos.y, '#f59e0b');
      }
    } else if (bird.type === 'black') {
      this.sound.playExplosion();
      const pos = bird.body.position;
      this.particles.addExplosion(pos.x, pos.y);
      this.physics.applyExplosionForce(pos, EXPLOSION_RADIUS, EXPLOSION_FORCE);
    } else if (bird.type === 'blue') {
      this.sound.playSplit();
      const pos = bird.body.position;
      const vel = bird.body.velocity;

      [-0.2, 0.2].forEach(angleOffset => {
        const subBird = new BluesBird(pos.x, pos.y);
        // 分裂子弹不允许再次触发技能，避免二次分裂/重复爆发
        subBird.canTriggerAbility = false;
        Matter.World.add(this.physics.world, subBird.body);

        const speed = Math.hypot(vel.x, vel.y);
        const currentAngle = Math.atan2(vel.y, vel.x) + angleOffset;
        subBird.launch({
          x: Math.cos(currentAngle) * speed,
          y: Math.sin(currentAngle) * speed
        });

        // 追踪分裂子弹用于渲染和清理
        this.flyingBirds.push(subBird);
      });
    }
  }

  createBirdInstance(type, x, y) {
    switch (type) {
      case 'yellow': return new ChuckBird(x, y);
      case 'black': return new BombBird(x, y);
      case 'blue': return new BluesBird(x, y);
      case 'red':
      default: return new RedBird(x, y);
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
    const levelData = this.levelManager.getCurrentLevel();
    this.loadLevelData(levelData);
  }

  loadLevelData(levelData) {
    this.physics.clearWorld(this.canvas.width, this.canvas.height);
    this.particles.clear();

    this.score = 0;
    this.pigScore = 0;
    this.isEvaluating = false;
    this.levelCompleted = false;
    this.loadTime = Date.now();

    this.blocks = [];
    this.pigs = [];
    this.birdsQueue = [];
    this.activeBird = null;
    this.flyingBirds = [];

    const groundY = this.canvas.height - GROUND_HEIGHT;
    const offsetY = groundY - BASE_GROUND_Y;

    // 创建小鸟队列
    levelData.birds.forEach(birdType => {
      this.birdsQueue.push(this.createBirdInstance(birdType, 0, 0));
    });

    // 创建结构方块 (偏移量精准对齐当前地面)
    levelData.blocks.forEach(b => {
      const block = new Block(b.x, b.y + offsetY, b.w, b.h, b.material);
      Matter.World.add(this.physics.world, block.body);
      this.blocks.push(block);
    });

    // 创建绿猪敌人
    levelData.pigs.forEach(p => {
      const pig = new Pig(p.x, p.y + offsetY, p.type);
      Matter.World.add(this.physics.world, pig.body);
      this.pigs.push(pig);
    });

    this.ui.updateHUD(levelData.name, this.score);
    this.prepareNextBird();
  }

  prepareNextBird() {
    const groundY = this.canvas.height - GROUND_HEIGHT;
    if (this.birdsQueue.length > 0) {
      const nextBird = this.birdsQueue.shift();
      Matter.World.add(this.physics.world, nextBird.body);
      this.slingshot.attachBird(nextBird);

      // 排队待命的小鸟按各自半径精准贴合在地面草坪上
      this.birdsQueue.forEach((bird, i) => {
        bird.setPos(this.slingshot.anchor.x - BIRD_QUEUE_OFFSET - i * BIRD_QUEUE_SPACING, groundY - bird.radius);
      });
    }
  }

  /**
   * 清理所有已发射/飞行中的小鸟物理 body，防止累积
   */
  cleanupFlyingBirds() {
    this.flyingBirds.forEach(bird => {
      try {
        Matter.World.remove(this.physics.world, bird.body);
      } catch (e) {
        // body 可能已在 clearWorld 中被移除，忽略
      }
    });
    this.flyingBirds = [];
    this.activeBird = null;
  }

  triggerLevelVictory() {
    if (this.levelCompleted) return;
    this.levelCompleted = true;
    this.isEvaluating = false;

    // 延迟 600ms 以展现消灭绿猪的特效与得分浮动文字
    setTimeout(() => {
      if (!this.levelCompleted) return;

      this.cleanupFlyingBirds();

      const remainingBirdsCount = this.birdsQueue.length + (this.slingshot.currentBird ? 1 : 0);
      const birdBonus = remainingBirdsCount * REMAINING_BIRD_BONUS;
      const totalScore = this.score + birdBonus;

      const levelData = this.levelManager.getCurrentLevel();
      let stars = 1;
      if (totalScore >= levelData.starScores[2]) stars = 3;
      else if (totalScore >= levelData.starScores[1]) stars = 2;

      this.levelManager.saveProgress(levelData.id, stars, totalScore);
      this.ui.showGameOver(true, this.pigScore, birdBonus, totalScore, stars);
    }, 600);
  }

  evaluateState() {
    if (!this.isEvaluating || !this.activeBird) return;

    const speed = Math.hypot(this.activeBird.body.velocity.x, this.activeBird.body.velocity.y);
    const timeElapsed = Date.now() - this.evalTimer;
    const pos = this.activeBird.body.position;
    const isOut = pos.x > this.canvas.width + BIRD_OUT_MARGIN ||
                  pos.x < -BIRD_OUT_MARGIN ||
                  pos.y > this.canvas.height + BIRD_OUT_MARGIN ||
                  pos.y < -BIRD_OUT_MARGIN;

    if (speed < BIRD_STOP_SPEED || isOut || timeElapsed > BIRD_EVAL_TIMEOUT) {
      this.isEvaluating = false;

      // 清理当前飞行中的所有小鸟（含分裂子弹）
      this.cleanupFlyingBirds();

      if (this.pigs.length === 0) {
        this.triggerLevelVictory();
      } else if (this.birdsQueue.length === 0) {
        this.ui.showGameOver(false, this.pigScore, 0, this.score, 0);
      } else {
        this.prepareNextBird();
      }
    }
  }

  startEditorMode() {
    this.editor.enable();
  }

  exitEditorMode() {
    this.editor.disable();
  }

  start() {
    this.ui.showModal('main-menu-modal');
    this.loadLevel(0);

    const loop = () => {
      this.update();
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  update() {
    if (!this.editor.active) {
      this.physics.step();

      // 实时检测：如果所有绿猪已被清除，自动触发通关弹出框，无需再次拉动弹弓
      if (!this.levelCompleted && this.pigs.length === 0 && Date.now() - this.loadTime > LOAD_BUFFER_MS) {
        this.triggerLevelVictory();
      }

      this.evaluateState();

      // 为所有飞行中的鸟添加尾迹粒子
      this.flyingBirds.forEach(bird => {
        if (bird.state === 'flying' || bird.state === 'ability_used') {
          const pos = bird.body.position;
          if (Math.random() < 0.6) {
            this.particles.addTrailParticle(pos.x, pos.y);
          }
        }
      });
    }
  }

  render() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    this.renderEnvironment();

    if (this.editor.active) {
      this.editor.drawOverlay(this.ctx);
      return;
    }

    this.slingshot.drawSlingshotStructure(this.ctx, 'back');

    this.birdsQueue.forEach(bird => bird.draw(this.ctx));
    this.blocks.forEach(block => block.draw(this.ctx));
    this.pigs.forEach(pig => pig.draw(this.ctx));

    if (this.slingshot.currentBird) {
      this.slingshot.currentBird.draw(this.ctx);
    }

    // 渲染所有飞行中的鸟（含蓝鸟分裂子弹）
    this.flyingBirds.forEach(bird => {
      if (bird !== this.slingshot.currentBird) {
        bird.draw(this.ctx);
      }
    });

    const groundY = this.canvas.height - GROUND_HEIGHT;
    this.slingshot.drawSlingshotStructure(this.ctx, 'front');
    this.slingshot.drawTrajectory(this.ctx, groundY);

    this.particles.updateAndRender();
  }

  renderEnvironment() {
    const sky = this.ctx.createLinearGradient(0, 0, 0, this.canvas.height);
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(0.6, '#1e1b4b');
    sky.addColorStop(1, '#311042');
    this.ctx.fillStyle = sky;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    this.ctx.fillStyle = 'rgba(30, 27, 75, 0.5)';
    this.ctx.beginPath();
    this.ctx.moveTo(0, this.canvas.height - 120);
    this.ctx.quadraticCurveTo(this.canvas.width * 0.25, this.canvas.height - 240, this.canvas.width * 0.5, this.canvas.height - 140);
    this.ctx.quadraticCurveTo(this.canvas.width * 0.75, this.canvas.height - 260, this.canvas.width, this.canvas.height - 120);
    this.ctx.lineTo(this.canvas.width, this.canvas.height);
    this.ctx.lineTo(0, this.canvas.height);
    this.ctx.fill();

    const groundY = this.canvas.height - GROUND_HEIGHT;
    this.ctx.fillStyle = '#065f46';
    this.ctx.fillRect(0, groundY, this.canvas.width, GROUND_HEIGHT);

    this.ctx.fillStyle = '#10b981';
    this.ctx.fillRect(0, groundY, this.canvas.width, 6);
  }
}
