import Matter from 'matter-js';
import { Bird } from './Bird.js';

/**
 * RedBird - 怒鸟 (基础碰撞)
 */
export class RedBird extends Bird {
  constructor(x, y) {
    super(x, y, 18, 'red');
  }
}

/**
 * ChuckBird - 黄鸟 (空中极速冲刺)
 */
export class ChuckBird extends Bird {
  constructor(x, y) {
    super(x, y, 17, 'yellow');
    Matter.Body.setDensity(this.body, 0.0028);
  }

  triggerAbility() {
    if (super.triggerAbility()) {
      const currentVel = this.body.velocity;
      const currentSpeed = Math.sqrt(currentVel.x * currentVel.x + currentVel.y * currentVel.y);
      const targetSpeed = Math.max(currentSpeed * 2.8, 28);

      const angle = currentSpeed > 0.1 ? Math.atan2(currentVel.y, currentVel.x) : 0;
      const newVx = Math.cos(angle) * targetSpeed;
      const newVy = Math.sin(angle) * targetSpeed;

      Matter.Body.setVelocity(this.body, { x: newVx, y: newVy });
      return true;
    }
    return false;
  }

  renderBirdBody(ctx) {
    // 黄鸟三角形身体
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(this.radius * 1.2, 0);
    ctx.lineTo(-this.radius, -this.radius);
    ctx.lineTo(-this.radius * 0.7, 0);
    ctx.lineTo(-this.radius, this.radius);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#d97706';
    ctx.stroke();

    // 头顶黑色羽毛
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.moveTo(-this.radius * 0.5, -this.radius * 0.7);
    ctx.lineTo(-this.radius * 1.2, -this.radius * 1.3);
    ctx.lineTo(-this.radius * 0.2, -this.radius * 0.9);
    ctx.fill();

    // 眼睛
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.radius * 0.3, -this.radius * 0.2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(this.radius * 0.35, -this.radius * 0.2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 嘴巴
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(this.radius * 0.5, -this.radius * 0.1);
    ctx.lineTo(this.radius * 1.1, 0);
    ctx.lineTo(this.radius * 0.5, this.radius * 0.2);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * BombBird - 黑鸟 (爆炸物理冲击波)
 */
export class BombBird extends Bird {
  constructor(x, y) {
    super(x, y, 22, 'black');
    Matter.Body.setDensity(this.body, 0.005); // 质量更高
  }

  renderBirdBody(ctx) {
    // 黑色球体
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#475569';
    ctx.stroke();

    // 额头红色圆点
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -this.radius * 0.5, 4, 0, Math.PI * 2);
    ctx.fill();

    // 眼睛
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.radius * 0.4, -this.radius * 0.2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(this.radius * 0.45, -this.radius * 0.2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 嘴巴
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(this.radius * 0.3, -this.radius * 0.1);
    ctx.lineTo(this.radius * 0.8, 0);
    ctx.lineTo(this.radius * 0.3, this.radius * 0.2);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * BluesBird - 蓝鸟 (空中分裂为 3 只小鸟)
 */
export class BluesBird extends Bird {
  constructor(x, y) {
    super(x, y, 13, 'blue');
    Matter.Body.setDensity(this.body, 0.0022);
  }

  renderBirdBody(ctx) {
    // 蓝色圆球
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1d4ed8';
    ctx.stroke();

    // 眼睛
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.radius * 0.4, -this.radius * 0.2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(this.radius * 0.45, -this.radius * 0.2, 2, 0, Math.PI * 2);
    ctx.fill();

    // 嘴巴
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(this.radius * 0.4, -this.radius * 0.1);
    ctx.lineTo(this.radius * 0.85, 0);
    ctx.lineTo(this.radius * 0.4, this.radius * 0.2);
    ctx.closePath();
    ctx.fill();
  }
}
