import Matter from 'matter-js';
import { Bird } from './Bird.js';

export const BIRD_TYPES = Object.freeze({
  RED: 'red',
  YELLOW: 'yellow',
  BLACK: 'black',
  BLUE: 'blue'
});

const CHUCK_BOOST_MULTIPLIER = 2.8;
const CHUCK_MIN_BOOST_SPEED = 28;
const CHUCK_MAX_BOOST_SPEED = 42; // 速度封顶，防止高速穿透方块
const BOMB_DEFAULT_RADIUS = 220;
const BOMB_DEFAULT_IMPULSE = 16;
const BLUES_SPLIT_ANGLE = 0.2;
const BLUES_SPAWN_OFFSET_MULTIPLIER = 2.2;

/**
 * RedBird - 怒鸟 (基础均衡打击，无主动技能)
 */
export class RedBird extends Bird {
  constructor(x, y) {
    super(x, y, 18, BIRD_TYPES.RED, 0.003);
    this.canTriggerAbility = false;
  }
}

/**
 * ChuckBird - 黄鸟 (空中极速冲刺)
 */
export class ChuckBird extends Bird {
  constructor(x, y) {
    super(x, y, 17, BIRD_TYPES.YELLOW, 0.0028);
  }

  triggerAbility(context) {
    if (!super.triggerAbility(context)) return false;

    const currentVel = this.body.velocity;
    const currentSpeed = Math.hypot(currentVel.x, currentVel.y);
    const targetSpeed = Math.min(
      Math.max(currentSpeed * CHUCK_BOOST_MULTIPLIER, CHUCK_MIN_BOOST_SPEED),
      CHUCK_MAX_BOOST_SPEED
    );

    const angle = currentSpeed > 0.1 ? Math.atan2(currentVel.y, currentVel.x) : 0;
    Matter.Sleeping.set(this.body, false);
    Matter.Body.setVelocity(this.body, {
      x: Math.cos(angle) * targetSpeed,
      y: Math.sin(angle) * targetSpeed
    });

    context?.sound?.playBoost?.();
    if (context?.particles) {
      const pos = this.body.position;
      for (let i = 0; i < 15; i++) {
        context.particles.addTrailParticle(pos.x, pos.y, '#f59e0b');
      }
    }
    return true;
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
    ctx.closePath();
    ctx.fill();

    this.drawEye(ctx, this.radius * 0.3, -this.radius * 0.2, 5, 2.5, '#000');
    this.drawBeak(ctx, this.radius * 0.5, this.radius * 1.1, -this.radius * 0.1, this.radius * 0.2, '#ef4444', false);
  }
}

/**
 * BombBird - 黑鸟 (爆炸冲击波与直接范围伤害)
 */
export class BombBird extends Bird {
  constructor(x, y) {
    super(x, y, 22, BIRD_TYPES.BLACK, 0.005);
    this.allowPostCollisionAbility = true;
  }

  triggerAbility(context) {
    if (!super.triggerAbility(context)) return false;

    const pos = this.body.position;
    context?.sound?.playExplosion?.();
    context?.particles?.addExplosion?.(pos.x, pos.y);

    if (context?.physics) {
      const radius = context.explosionRadius ?? BOMB_DEFAULT_RADIUS;
      const impulse = context.explosionImpulse ?? BOMB_DEFAULT_IMPULSE;
      const affected = context.physics.applyExplosionForce(pos, radius, impulse, this.body);
      context.applyExplosionDamage?.(affected);
    }

    this.removed = true;
    context?.removeBird?.(this);
    return true;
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

    // 额头引信红点
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -this.radius * 0.5, 4, 0, Math.PI * 2);
    ctx.fill();

    this.drawEye(ctx, this.radius * 0.4, -this.radius * 0.2, 5, 2.5, '#ef4444');
    this.drawBeak(ctx, this.radius * 0.3, this.radius * 0.8, -this.radius * 0.1, this.radius * 0.2, '#f59e0b', false);
  }
}

/**
 * BluesBird - 蓝鸟 (空中分裂为 3 只小鸟，法向分离偏移避免重叠弹开)
 */
export class BluesBird extends Bird {
  constructor(x, y) {
    super(x, y, 13, BIRD_TYPES.BLUE, 0.0022);
  }

  triggerAbility(context) {
    if (!super.triggerAbility(context)) return false;

    context?.sound?.playSplit?.();

    const pos = this.body.position;
    const vel = this.body.velocity;
    const speed = Math.hypot(vel.x, vel.y);
    const baseAngle = speed > 0.001 ? Math.atan2(vel.y, vel.x) : 0;

    // 垂直于飞行方向的单位法向量，用于无重叠偏移生成子鸟
    const perpX = -Math.sin(baseAngle);
    const perpY = Math.cos(baseAngle);
    const offsetDist = this.radius * BLUES_SPAWN_OFFSET_MULTIPLIER;

    const directions = [-1, 1];
    for (let i = 0; i < directions.length; i++) {
      const dir = directions[i];
      const spawnX = pos.x + perpX * dir * offsetDist;
      const spawnY = pos.y + perpY * dir * offsetDist;

      const subBird = new BluesBird(spawnX, spawnY);
      subBird.canTriggerAbility = false;

      const splitAngle = baseAngle + dir * BLUES_SPLIT_ANGLE;
      subBird.launch({
        x: Math.cos(splitAngle) * speed,
        y: Math.sin(splitAngle) * speed
      });

      context?.spawnSubBird?.(subBird);
    }

    return true;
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

    this.drawEye(ctx, this.radius * 0.4, -this.radius * 0.2, 4, 2, '#000');
    this.drawBeak(ctx, this.radius * 0.4, this.radius * 0.85, -this.radius * 0.1, this.radius * 0.2, '#f97316', false);
  }
}
