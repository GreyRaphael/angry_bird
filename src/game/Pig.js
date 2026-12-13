import Matter from 'matter-js';

export const PIG_CONFIGS = Object.freeze({
  normal: Object.freeze({ radius: 17, hp: 50, score: 5000 }),
  helmet: Object.freeze({ radius: 20, hp: 130, score: 8000 }),
  king: Object.freeze({ radius: 26, hp: 220, score: 15000 })
});

/**
 * Pig - 绿猪敌人 (普通 / 头盔 / 国王)
 */
export class Pig {
  constructor(x, y, type = 'normal') {
    const safeX = Number.isFinite(x) ? x : 0;
    const safeY = Number.isFinite(y) ? y : 0;
    this.type = Object.prototype.hasOwnProperty.call(PIG_CONFIGS, type) ? type : 'normal';

    const config = PIG_CONFIGS[this.type];
    this.radius = config.radius;
    this.maxHp = config.hp;
    this.hp = config.hp;
    this.scoreValue = config.score;

    this.body = Matter.Bodies.circle(safeX, safeY, this.radius, {
      density: 0.002,
      friction: 0.5,
      restitution: 0.2,
      label: `pig-${this.type}`
    });
  }

  getPigConfig(type = this.type) {
    return Object.prototype.hasOwnProperty.call(PIG_CONFIGS, type)
      ? PIG_CONFIGS[type]
      : PIG_CONFIGS.normal;
  }

  takeDamage(damage) {
    if (this.hp <= 0 || !Number.isFinite(damage) || damage <= 0) {
      return false;
    }
    this.hp = Math.max(0, this.hp - damage);
    return this.hp <= 0;
  }

  draw(ctx) {
    const pos = this.body.position;
    const angle = this.body.angle;
    const r = this.radius;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(angle);

    // 绿猪皮肤
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#15803d';
    ctx.stroke();

    // 猪耳朵（按半径比例缩放）
    const earR = r * 0.34;
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(-r * 0.7, -r * 0.7, earR, 0, Math.PI * 2);
    ctx.arc(r * 0.7, -r * 0.7, earR, 0, Math.PI * 2);
    ctx.fill();

    // 眼睛（按半径比例缩放）
    const eyeR = r * 0.28;
    const pupilR = r * 0.14;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-r * 0.35, -r * 0.2, eyeR, 0, Math.PI * 2);
    ctx.arc(r * 0.35, -r * 0.2, eyeR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(-r * 0.35, -r * 0.2, pupilR, 0, Math.PI * 2);
    ctx.arc(r * 0.35, -r * 0.2, pupilR, 0, Math.PI * 2);
    ctx.fill();

    // 猪大鼻孔（按半径比例缩放）
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.15, r * 0.45, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#16a34a';
    ctx.stroke();

    const nostrilR = r * 0.11;
    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.arc(-r * 0.17, r * 0.15, nostrilR, 0, Math.PI * 2);
    ctx.arc(r * 0.17, r * 0.15, nostrilR, 0, Math.PI * 2);
    ctx.fill();

    // 特殊装备 (头盔猪 / 国王猪)
    if (this.type === 'helmet') {
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(0, -r * 0.3, r * 0.95, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.stroke();
    } else if (this.type === 'king') {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, -r * 0.7);
      ctx.lineTo(-r * 0.7, -r * 1.3);
      ctx.lineTo(-r * 0.3, -r * 0.9);
      ctx.lineTo(0, -r * 1.4);
      ctx.lineTo(r * 0.3, -r * 0.9);
      ctx.lineTo(r * 0.7, -r * 1.3);
      ctx.lineTo(r * 0.7, -r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ca8a04';
      ctx.stroke();
    }

    // 受伤黑眼圈/伤痕
    if (this.hp / this.maxHp < 0.6) {
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.4);
      ctx.lineTo(-r * 0.1, -r * 0.1);
      ctx.stroke();
    }

    ctx.restore();
  }
}
