import Matter from 'matter-js';

// ---- 共享虚拟世界常量（单一事实来源） ----
export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_HEIGHT = 90;
export const GROUND_Y = WORLD_HEIGHT - GROUND_HEIGHT; // 630
export const PHYSICS_FIXED_DT = 1000 / 60;
export const PHYSICS_GRAVITY = Object.freeze({ x: 0, y: 1.0, scale: 0.0008 });

const WALL_THICKNESS = 200;
const RIGHT_WALL_EXTRA_OFFSET = 1000;
const MAX_EXPLOSION_SPEED = 24; // 限制单帧速度上限，杜绝爆炸穿透 (tunneling)
const MAX_EXPLOSION_DAMAGE = 180;

/**
 * PhysicsWorld - Matter.js 物理世界封装
 * 管理虚拟世界边界、刚体生命周期、休眠/求解器调优、法向碰撞冲量与爆炸冲击波
 */
export class PhysicsWorld {
  constructor() {
    this.engine = Matter.Engine.create({
      gravity: { ...PHYSICS_GRAVITY },
      enableSleeping: true,
      positionIterations: 8,
      velocityIterations: 6
    });
    this.world = this.engine.world;

    this.lastWidth = WORLD_WIDTH;
    this.lastHeight = WORLD_HEIGHT;

    this.ground = null;
    this.leftWall = null;
    this.rightWall = null;
    this.onCollisionCallback = null;

    this._pendingRemovals = new Set();
    this._collisionHandler = null;

    this.initBounds(WORLD_WIDTH, WORLD_HEIGHT, GROUND_HEIGHT);
    this.setupCollisionEvents();
  }

  getGravity() {
    return {
      x: this.engine.gravity.x,
      y: this.engine.gravity.y,
      scale: this.engine.gravity.scale
    };
  }

  initBounds(width = WORLD_WIDTH, height = WORLD_HEIGHT, groundHeight = GROUND_HEIGHT) {
    this.lastWidth = width;
    this.lastHeight = height;

    const existing = [this.ground, this.leftWall, this.rightWall].filter(Boolean);
    if (existing.length > 0) {
      Matter.Composite.remove(this.world, existing);
    }

    const groundY = height - groundHeight;

    // 地面：顶边缘正好位于 groundY (630)
    this.ground = Matter.Bodies.rectangle(
      width / 2,
      groundY + WALL_THICKNESS / 2,
      width * 4,
      WALL_THICKNESS,
      { isStatic: true, label: 'ground', friction: 0.9, restitution: 0.05 }
    );

    // 左侧边界（右面位于 x = 0）
    this.leftWall = Matter.Bodies.rectangle(
      -WALL_THICKNESS / 2,
      height / 2,
      WALL_THICKNESS,
      height * 4,
      { isStatic: true, label: 'wall' }
    );

    // 右侧远处缓冲边界（左面位于 width + 1000）
    this.rightWall = Matter.Bodies.rectangle(
      width + WALL_THICKNESS / 2 + RIGHT_WALL_EXTRA_OFFSET,
      height / 2,
      WALL_THICKNESS,
      height * 4,
      { isStatic: true, label: 'wall' }
    );

    Matter.Composite.add(this.world, [this.ground, this.leftWall, this.rightWall]);
  }

  addBody(body) {
    if (!body) return;
    Matter.Composite.add(this.world, body);
  }

  addBodies(bodies) {
    if (!Array.isArray(bodies) || bodies.length === 0) return;
    Matter.Composite.add(this.world, bodies);
  }

  removeBody(body) {
    if (!body) return;
    this._pendingRemovals.delete(body);
    Matter.Composite.remove(this.world, body);
    this.wakeDynamicBodies();
  }

  /**
   * 在碰撞回调等引擎步进期间延迟排队移除刚体，避免在 collisionStart 内直接修改世界
   */
  queueRemoveBody(body) {
    if (!body) return;
    this._pendingRemovals.add(body);
  }

  flushRemovals() {
    if (this._pendingRemovals.size === 0) return;
    const bodiesToRemove = Array.from(this._pendingRemovals);
    this._pendingRemovals.clear();
    Matter.Composite.remove(this.world, bodiesToRemove);
    // 移除支撑块后唤醒动态刚体，避免上层方块因休眠悬空
    this.wakeDynamicBodies();
  }

  wakeDynamicBodies() {
    const bodies = Matter.Composite.allBodies(this.world);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (!b.isStatic && b.isSleeping) {
        Matter.Sleeping.set(b, false);
      }
    }
  }

  getBodies() {
    return Matter.Composite.allBodies(this.world);
  }

  setupCollisionEvents() {
    this._collisionHandler = (event) => {
      if (!this.onCollisionCallback) return;

      const pairs = event.pairs;
      for (let i = 0; i < pairs.length; i++) {
        const pair = pairs[i];
        const { bodyA, bodyB, collision } = pair;

        const invMassSum = bodyA.inverseMass + bodyB.inverseMass;
        if (invMassSum <= 0) continue; // 忽略静态-静态配对

        const normal = collision && collision.normal ? collision.normal : { x: 0, y: 1 };
        const vx = bodyA.velocity.x - bodyB.velocity.x;
        const vy = bodyA.velocity.y - bodyB.velocity.y;
        // 仅投影到碰撞法线方向，避免侧向摩擦滑行误算为正面撞击
        const normalSpeed = Math.abs(vx * normal.x + vy * normal.y);

        // 约化质量: (mA * mB) / (mA + mB) = 1 / (invMassA + invMassB)
        const effectiveMass = 1 / invMassSum;
        const impulse = normalSpeed * effectiveMass;

        this.onCollisionCallback(bodyA, bodyB, impulse, normalSpeed, pair);
      }
    };

    Matter.Events.on(this.engine, 'collisionStart', this._collisionHandler);
  }

  /**
   * 在 origin 处施加径向衰减爆炸冲击波，速度冲量限幅防止刚体穿透
   * @param {{x: number, y: number}} origin
   * @param {number} radius
   * @param {number} maxImpulseSpeed - 爆炸中心最大速度增量 (px/frame)
   * @param {Matter.Body|null} excludeBody - 可选排除刚体（如炸弹鸟自身）
   * @returns {Array<{body: Matter.Body, distance: number, falloff: number, damage: number}>}
   */
  applyExplosionForce(origin, radius = 220, maxImpulseSpeed = 16, excludeBody = null) {
    if (!origin || !Number.isFinite(origin.x) || !Number.isFinite(origin.y) || radius <= 0) {
      return [];
    }

    const bodies = Matter.Composite.allBodies(this.world);
    const affectedBodies = [];
    const wakeRadius = radius * 1.5;

    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      if (body.isStatic || body === excludeBody) continue;

      const dx = body.position.x - origin.x;
      const dy = body.position.y - origin.y;
      const distance = Math.hypot(dx, dy);

      if (distance < wakeRadius && body.isSleeping) {
        Matter.Sleeping.set(body, false);
      }

      if (distance >= radius) continue;

      const falloff = 1 - distance / radius;
      const nx = distance > 0.001 ? dx / distance : 0;
      const ny = distance > 0.001 ? dy / distance : -1;

      const dvx = nx * falloff * maxImpulseSpeed;
      // 向上掀飞分量同样按径向衰减，消除边界突变
      const dvy = ny * falloff * maxImpulseSpeed - falloff * (maxImpulseSpeed * 0.28);

      let nextVx = body.velocity.x + dvx;
      let nextVy = body.velocity.y + dvy;
      const speed = Math.hypot(nextVx, nextVy);
      if (speed > MAX_EXPLOSION_SPEED) {
        const scale = MAX_EXPLOSION_SPEED / speed;
        nextVx *= scale;
        nextVy *= scale;
      }

      Matter.Body.setVelocity(body, { x: nextVx, y: nextVy });
      affectedBodies.push({
        body,
        distance,
        falloff,
        damage: Math.round(falloff * MAX_EXPLOSION_DAMAGE)
      });
    }

    return affectedBodies;
  }

  step(dt = PHYSICS_FIXED_DT) {
    Matter.Engine.update(this.engine, dt);
    this.flushRemovals();
  }

  clearWorld(width = WORLD_WIDTH, height = WORLD_HEIGHT) {
    this._pendingRemovals.clear();
    Matter.Composite.clear(this.world, false);
    // 先置空边界引用，避免 initBounds 对已清除的刚体重复调用 remove
    this.ground = null;
    this.leftWall = null;
    this.rightWall = null;
    this.initBounds(width, height, GROUND_HEIGHT);
  }

  destroy() {
    if (this._collisionHandler) {
      Matter.Events.off(this.engine, 'collisionStart', this._collisionHandler);
      this._collisionHandler = null;
    }
    this._pendingRemovals.clear();
    Matter.Composite.clear(this.world, false);
    Matter.Engine.clear(this.engine);
    this.ground = null;
    this.leftWall = null;
    this.rightWall = null;
    this.onCollisionCallback = null;
  }
}
