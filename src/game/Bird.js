import Matter from 'matter-js';

// 共享负碰撞组：所有小鸟及蓝鸟分裂子弹之间互不碰撞
export const BIRD_COLLISION_GROUP = -1;

/**
 * Bird - 小鸟基类
 * 在构造刚体时直接传入真实 density，确保 Matter.js 静态快照 (_original) 保留各鸟种密度
 */
export class Bird {
  constructor(x, y, radius, type = 'red', density = 0.003) {
    this.type = type;
    this.radius = radius;
    this.density = density;

    this.body = Matter.Bodies.circle(x, y, radius, {
      density,
      friction: 0.5,
      restitution: 0.4,
      frictionAir: 0.01,
      label: `bird-${type}`,
      collisionFilter: { group: BIRD_COLLISION_GROUP },
      isStatic: true // 准备上弹时保持静态
    });

    this.state = 'idle'; // idle | aiming | flying | ability_used
    this.abilityUsed = false;
    this.canTriggerAbility = true; // 派生子弹或无技能鸟（红鸟）置 false
    this.hasCollided = false;
    this.allowPostCollisionAbility = false;
    this.removed = false;
  }

  setPos(x, y) {
    Matter.Body.setPosition(this.body, { x, y });
  }

  launch(velocity) {
    Matter.Body.setStatic(this.body, false);
    Matter.Sleeping.set(this.body, false);
    Matter.Body.setVelocity(this.body, velocity);
    this.state = 'flying';
  }

  canActivateAbility() {
    if (!this.canTriggerAbility || this.state !== 'flying' || this.abilityUsed) {
      return false;
    }
    if (this.hasCollided && !this.allowPostCollisionAbility) {
      return false;
    }
    return true;
  }

  /**
   * 多态技能触发入口：基类负责状态机校验与切换，子类覆写实现具体技能
   * @param {object} [context]
   * @returns {boolean} 是否成功触发技能
   */
  triggerAbility(context) {
    if (!this.canActivateAbility()) {
      return false;
    }
    this.abilityUsed = true;
    this.state = 'ability_used';
    return true;
  }

  draw(ctx) {
    if (this.removed) return;
    const pos = this.body.position;
    const angle = this.body.angle;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(angle);

    this.renderBirdBody(ctx);

    ctx.restore();
  }

  drawEye(ctx, x, y, eyeRadius = 5, pupilRadius = 2.5, pupilColor = '#000') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, eyeRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pupilColor;
    ctx.beginPath();
    ctx.arc(x + eyeRadius * 0.15, y, pupilRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBeak(ctx, xStart, xTip, yTop, yBottom, fillColor = '#f59e0b', stroke = false) {
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.moveTo(xStart, yTop);
    ctx.lineTo(xTip, 0);
    ctx.lineTo(xStart, yBottom);
    ctx.closePath();
    ctx.fill();
    if (stroke) {
      ctx.stroke();
    }
  }

  renderBirdBody(ctx) {
    // 基础红色圆球
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#991b1b';
    ctx.stroke();

    // 眼睛
    this.drawEye(ctx, this.radius * 0.4, -this.radius * 0.2, 5, 2.5, '#000');

    // 愤怒眉毛
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.moveTo(this.radius * 0.1, -this.radius * 0.5);
    ctx.lineTo(this.radius * 0.7, -this.radius * 0.25);
    ctx.lineTo(this.radius * 0.1, -this.radius * 0.35);
    ctx.closePath();
    ctx.fill();

    // 嘴巴
    this.drawBeak(
      ctx,
      this.radius * 0.4,
      this.radius * 0.9,
      -this.radius * 0.1,
      this.radius * 0.2,
      '#f59e0b',
      true
    );
  }
}
