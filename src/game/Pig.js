import Matter from 'matter-js';

/**
 * Pig - 绿猪敌人
 */
export class Pig {
  constructor(x, y, type = 'normal') {
    this.type = type;
    
    const config = this.getPigConfig(type);
    this.radius = config.radius;
    this.maxHp = config.hp;
    this.hp = config.hp;
    this.scoreValue = config.score;

    this.body = Matter.Bodies.circle(x, y, this.radius, {
      density: 0.002,
      friction: 0.5,
      restitution: 0.2,
      label: `pig-${type}`
    });
  }

  getPigConfig(type) {
    switch (type) {
      case 'helmet':
        return { radius: 20, hp: 130, score: 8000, name: '头盔猪' };
      case 'king':
        return { radius: 26, hp: 220, score: 15000, name: '猪国王' };
      case 'normal':
      default:
        return { radius: 17, hp: 50, score: 5000, name: '普通猪' };
    }
  }

  takeDamage(damage) {
    this.hp -= damage;
    return this.hp <= 0;
  }

  draw(ctx) {
    const pos = this.body.position;
    const angle = this.body.angle;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(angle);

    // 绿猪皮肤
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#15803d';
    ctx.stroke();

    // 猪耳朵
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(-this.radius * 0.7, -this.radius * 0.7, 6, 0, Math.PI * 2);
    ctx.arc(this.radius * 0.7, -this.radius * 0.7, 6, 0, Math.PI * 2);
    ctx.fill();

    // 眼睛
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-this.radius * 0.35, -this.radius * 0.2, 5, 0, Math.PI * 2);
    ctx.arc(this.radius * 0.35, -this.radius * 0.2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(-this.radius * 0.35, -this.radius * 0.2, 2.5, 0, Math.PI * 2);
    ctx.arc(this.radius * 0.35, -this.radius * 0.2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 猪大鼻孔
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(0, this.radius * 0.15, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#16a34a';
    ctx.stroke();

    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.arc(-3, this.radius * 0.15, 2, 0, Math.PI * 2);
    ctx.arc(3, this.radius * 0.15, 2, 0, Math.PI * 2);
    ctx.fill();

    // 特殊装备 (头盔猪 / 国王猪)
    if (this.type === 'helmet') {
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(0, -this.radius * 0.3, this.radius * 0.95, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.stroke();
    } else if (this.type === 'king') {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(-this.radius * 0.7, -this.radius * 0.7);
      ctx.lineTo(-this.radius * 0.7, -this.radius * 1.3);
      ctx.lineTo(-this.radius * 0.3, -this.radius * 0.9);
      ctx.lineTo(0, -this.radius * 1.4);
      ctx.lineTo(this.radius * 0.3, -this.radius * 0.9);
      ctx.lineTo(this.radius * 0.7, -this.radius * 1.3);
      ctx.lineTo(this.radius * 0.7, -this.radius * 0.7);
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
      ctx.moveTo(-this.radius * 0.6, -this.radius * 0.4);
      ctx.lineTo(-this.radius * 0.1, -this.radius * 0.1);
      ctx.stroke();
    }

    ctx.restore();
  }
}
