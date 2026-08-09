import Matter from 'matter-js';

/**
 * Bird - 小鸟基类
 */
export class Bird {
  constructor(x, y, radius, type = 'red') {
    this.type = type;
    this.radius = radius;
    this.initialPos = { x, y };

    this.body = Matter.Bodies.circle(x, y, radius, {
      density: 0.003,
      friction: 0.5,
      restitution: 0.4,
      label: `bird-${type}`,
      isStatic: true // 准备上弹时静态
    });

    this.state = 'idle'; // idle | aiming | flying | ability_used | dead
    this.abilityUsed = false;
    this.canTriggerAbility = true; // 分裂子弹等派生体置 false，防止二次触发技能
    this.flightTime = 0;
  }

  setPos(x, y) {
    Matter.Body.setPosition(this.body, { x, y });
  }

  launch(velocity) {
    Matter.Body.setStatic(this.body, false);
    Matter.Body.setVelocity(this.body, velocity);
    this.state = 'flying';
  }

  triggerAbility() {
    if (this.canTriggerAbility && this.state === 'flying' && !this.abilityUsed) {
      this.abilityUsed = true;
      this.state = 'ability_used';
      return true;
    }
    return false;
  }

  draw(ctx) {
    const pos = this.body.position;
    const angle = this.body.angle;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(angle);

    this.renderBirdBody(ctx);

    ctx.restore();
  }

  renderBirdBody(ctx) {
    // 基础描边球体
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#991b1b';
    ctx.stroke();

    // 默认眼睛
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.radius * 0.4, -this.radius * 0.2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(this.radius * 0.45, -this.radius * 0.2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 愤怒眉毛
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.moveTo(this.radius * 0.1, -this.radius * 0.5);
    ctx.lineTo(this.radius * 0.7, -this.radius * 0.25);
    ctx.lineTo(this.radius * 0.1, -this.radius * 0.35);
    ctx.fill();

    // 嘴巴
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(this.radius * 0.4, -this.radius * 0.1);
    ctx.lineTo(this.radius * 0.9, 0);
    ctx.lineTo(this.radius * 0.4, this.radius * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}
