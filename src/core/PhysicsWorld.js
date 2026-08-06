import Matter from 'matter-js';

/**
 * PhysicsWorld - Matter.js 物理世界封装
 * 管理刚体、弹性约束、重力与碰撞冲击判定
 */
export class PhysicsWorld {
  constructor() {
    this.Engine = Matter.Engine;
    this.World = Matter.World;
    this.Bodies = Matter.Bodies;
    this.Body = Matter.Body;
    this.Constraint = Matter.Constraint;
    this.Events = Matter.Events;

    this.engine = this.Engine.create({
      gravity: { x: 0, y: 1.0, scale: 0.0008 }
    });
    this.world = this.engine.world;

    this.ground = null;
    this.leftWall = null;
    this.rightWall = null;
    this.onCollisionCallback = null;

    this.initBounds();
    this.setupCollisionEvents();
  }

  initBounds(width = 1280, height = 720) {
    this.lastWidth = width;
    this.lastHeight = height;

    if (this.ground) this.World.remove(this.world, [this.ground, this.leftWall, this.rightWall]);

    const wallThickness = 200;
    const groundY = height - 90;

    // 地面：顶边缘正好位于 (height - 90)
    this.ground = this.Bodies.rectangle(
      width / 2,
      groundY + wallThickness / 2,
      width * 4,
      wallThickness,
      { isStatic: true, label: 'ground', friction: 0.9, restitution: 0.05 }
    );

    // 左侧防飞出边界
    this.leftWall = this.Bodies.rectangle(
      -wallThickness / 2,
      height / 2,
      wallThickness,
      height * 4,
      { isStatic: true, label: 'wall' }
    );

    // 右侧防飞出边界
    this.rightWall = this.Bodies.rectangle(
      width + wallThickness / 2 + 1000,
      height / 2,
      wallThickness,
      height * 4,
      { isStatic: true, label: 'wall' }
    );

    this.World.add(this.world, [this.ground, this.leftWall, this.rightWall]);
  }

  setupCollisionEvents() {
    this.Events.on(this.engine, 'collisionStart', (event) => {
      event.pairs.forEach((pair) => {
        const { bodyA, bodyB } = pair;

        const vx = bodyA.velocity.x - bodyB.velocity.x;
        const vy = bodyA.velocity.y - bodyB.velocity.y;
        const relativeSpeed = Math.sqrt(vx * vx + vy * vy);

        const mass = Math.min(bodyA.mass, bodyB.mass);
        const impulse = relativeSpeed * (mass > 0 ? mass : 1);

        if (this.onCollisionCallback) {
          this.onCollisionCallback(bodyA, bodyB, impulse, relativeSpeed);
        }
      });
    });
  }

  applyExplosionForce(origin, radius = 220, forceMagnitude = 0.35) {
    const bodies = Matter.Composite.allBodies(this.world);
    const affectedBodies = [];

    bodies.forEach((body) => {
      if (body.isStatic) return;

      const dx = body.position.x - origin.x;
      const dy = body.position.y - origin.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < radius && distance > 0.1) {
        const factor = (1 - distance / radius) * forceMagnitude;
        const forceX = (dx / distance) * factor * body.mass;
        const forceY = (dy / distance) * factor * body.mass - 0.06 * body.mass;

        this.Body.applyForce(body, body.position, { x: forceX, y: forceY });
        affectedBodies.push({ body, distance, damage: Math.round((1 - distance / radius) * 150) });
      }
    });

    return affectedBodies;
  }

  step(dt = 1000 / 60) {
    this.Engine.update(this.engine, dt);
  }

  clearWorld(width, height) {
    const w = width || this.lastWidth || 1280;
    const h = height || this.lastHeight || 720;
    this.World.clear(this.world, false);
    this.initBounds(w, h);
  }
}
