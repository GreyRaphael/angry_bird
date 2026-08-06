import Matter from 'matter-js';

/**
 * Block - 结构方块 (木头 / 冰块 / 石头)
 */
export class Block {
  constructor(x, y, width, height, material = 'wood') {
    this.width = width;
    this.height = height;
    this.material = material;

    const config = this.getMaterialConfig(material);
    this._cachedConfig = config; // 缓存材质配置，避免每帧重新创建
    this.maxHp = config.hp;
    this.hp = config.hp;

    this.body = Matter.Bodies.rectangle(x, y, width, height, {
      density: config.density,
      friction: config.friction,
      restitution: config.restitution,
      label: `block-${material}`
    });
  }

  getMaterialConfig(material) {
    switch (material) {
      case 'glass':
        return { hp: 35, density: 0.001, friction: 0.8, restitution: 0.02, color: '#a5f3fc', stroke: '#38bdf8' };
      case 'stone':
        return { hp: 220, density: 0.006, friction: 0.95, restitution: 0.01, color: '#64748b', stroke: '#334155' };
      case 'wood':
      default:
        return { hp: 90, density: 0.0025, friction: 0.85, restitution: 0.02, color: '#b45309', stroke: '#78350f' };
    }
  }

  takeDamage(damage) {
    this.hp -= damage;
    return this.hp <= 0;
  }

  draw(ctx) {
    const pos = this.body.position;
    const angle = this.body.angle;
    const config = this._cachedConfig;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(angle);

    // 绘制主体
    ctx.fillStyle = config.color;
    ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);

    ctx.lineWidth = 2;
    ctx.strokeStyle = config.stroke;
    ctx.strokeRect(-this.width / 2, -this.height / 2, this.width, this.height);

    // 材质细节纹理
    if (this.material === 'wood') {
      ctx.strokeStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath();
      ctx.moveTo(-this.width * 0.4, -this.height * 0.2);
      ctx.lineTo(this.width * 0.4, -this.height * 0.2);
      ctx.moveTo(-this.width * 0.3, this.height * 0.2);
      ctx.lineTo(this.width * 0.3, this.height * 0.2);
      ctx.stroke();
    } else if (this.material === 'glass') {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.moveTo(-this.width * 0.3, -this.height * 0.3);
      ctx.lineTo(this.width * 0.1, -this.height * 0.3);
      ctx.stroke();
    } else if (this.material === 'stone') {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(-this.width * 0.2, -this.height * 0.3, 8, 8);
      ctx.fillRect(this.width * 0.1, this.height * 0.1, 10, 10);
    }

    // 破损裂纹线 (HP < 70% 与 < 35%)
    const hpRatio = this.hp / this.maxHp;
    if (hpRatio < 0.7) {
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-this.width * 0.2, -this.height * 0.4);
      ctx.lineTo(0, 0);
      ctx.lineTo(this.width * 0.2, -this.height * 0.2);
      ctx.stroke();
    }
    if (hpRatio < 0.35) {
      ctx.beginPath();
      ctx.moveTo(this.width * 0.3, this.height * 0.3);
      ctx.lineTo(0, 0);
      ctx.lineTo(-this.width * 0.3, this.height * 0.2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
