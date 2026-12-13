import Matter from 'matter-js';

export const MATERIAL_CONFIGS = Object.freeze({
  glass: Object.freeze({
    hp: 35,
    density: 0.001,
    friction: 0.8,
    restitution: 0.02,
    color: '#a5f3fc',
    stroke: '#38bdf8'
  }),
  stone: Object.freeze({
    hp: 220,
    density: 0.006,
    friction: 0.95,
    restitution: 0.01,
    color: '#64748b',
    stroke: '#334155'
  }),
  wood: Object.freeze({
    hp: 90,
    density: 0.0025,
    friction: 0.85,
    restitution: 0.02,
    color: '#b45309',
    stroke: '#78350f'
  })
});

const DEFAULT_BLOCK_SIZE = 40;
const MIN_BLOCK_SIZE = 8;

/**
 * Block - 结构方块 (木头 / 冰块 / 石头)
 */
export class Block {
  constructor(x, y, width, height, material = 'wood') {
    const safeX = Number.isFinite(x) ? x : 0;
    const safeY = Number.isFinite(y) ? y : 0;
    this.width = Number.isFinite(width) && width >= MIN_BLOCK_SIZE ? width : DEFAULT_BLOCK_SIZE;
    this.height = Number.isFinite(height) && height >= MIN_BLOCK_SIZE ? height : DEFAULT_BLOCK_SIZE;
    this.material = Object.prototype.hasOwnProperty.call(MATERIAL_CONFIGS, material) ? material : 'wood';

    const config = MATERIAL_CONFIGS[this.material];
    this._cachedConfig = config;
    this.maxHp = config.hp;
    this.hp = config.hp;

    this.body = Matter.Bodies.rectangle(safeX, safeY, this.width, this.height, {
      density: config.density,
      friction: config.friction,
      restitution: config.restitution,
      label: `block-${this.material}`
    });
  }

  getMaterialConfig(material = this.material) {
    return Object.prototype.hasOwnProperty.call(MATERIAL_CONFIGS, material)
      ? MATERIAL_CONFIGS[material]
      : MATERIAL_CONFIGS.wood;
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
    const config = this._cachedConfig;
    const hw = this.width / 2;
    const hh = this.height / 2;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(angle);

    // 绘制主体
    ctx.fillStyle = config.color;
    ctx.fillRect(-hw, -hh, this.width, this.height);

    ctx.lineWidth = 2;
    ctx.strokeStyle = config.stroke;
    ctx.strokeRect(-hw, -hh, this.width, this.height);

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
      // 按尺寸比例限幅，避免在 24px 细石梁上溢出边界
      const s1 = Math.min(8, this.width * 0.22, this.height * 0.28);
      const s2 = Math.min(10, this.width * 0.24, this.height * 0.3);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(-this.width * 0.24, -this.height * 0.32, s1, s1);
      ctx.fillRect(this.width * 0.08, this.height * 0.04, s2, s2);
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
