const MAX_PARTICLES = 400;
const MAX_FLOATING_TEXTS = 40;
const BASE_FRAME_MS = 1000 / 60;
const EXPLOSION_COLORS = ['#ef4444', '#f59e0b', '#fbbf24', '#3b82f6', '#1e293b'];

/**
 * ParticleSystem - 处理烟雾、羽毛、碎片粒子与动态浮动得分文字
 * 性能优化：
 * - 固定上限对象池 + swap-pop 回收，消除爆炸/坍塌期间的 GC 抖动
 * - 基于 dt 的帧率无关积分（60Hz/120Hz/144Hz 表现一致）
 * - _dirty 脏标记跳过空画布 clearRect，并减少 Canvas 状态切换与阴影开销
 */
export class ParticleSystem {
  constructor(canvas) {
    this.canvas = canvas || null;
    this.ctx = this.canvas && typeof this.canvas.getContext === 'function'
      ? this.canvas.getContext('2d')
      : null;

    this.particles = [];
    this.floatingTexts = [];
    this._particlePool = [];
    this._floatingTextPool = [];
    this._dirty = false;
  }

  _clearCanvas() {
    if (!this.ctx || !this.canvas) return;
    if (typeof this.ctx.setTransform === 'function') {
      this.ctx.save();
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.ctx.restore();
    } else {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  _acquireParticle() {
    if (this.particles.length >= MAX_PARTICLES) return null;
    const p = this._particlePool.length > 0 ? this._particlePool.pop() : {};
    this.particles.push(p);
    return p;
  }

  _acquireFloatingText() {
    if (this.floatingTexts.length >= MAX_FLOATING_TEXTS) return null;
    const ft = this._floatingTextPool.length > 0 ? this._floatingTextPool.pop() : {};
    this.floatingTexts.push(ft);
    return ft;
  }

  resize(width, height) {
    if (!this.canvas) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this._dirty = false;
  }

  clear() {
    for (let i = 0; i < this.particles.length; i++) {
      if (this._particlePool.length < MAX_PARTICLES) {
        this._particlePool.push(this.particles[i]);
      }
    }
    this.particles.length = 0;

    for (let i = 0; i < this.floatingTexts.length; i++) {
      if (this._floatingTextPool.length < MAX_FLOATING_TEXTS) {
        this._floatingTextPool.push(this.floatingTexts[i]);
      }
    }
    this.floatingTexts.length = 0;

    this._clearCanvas();
    this._dirty = false;
  }

  // 1. 创建小鸟尾迹粒子 (Smoke/Trail)
  addTrailParticle(x, y, color = '#cbd5e1') {
    const p = this._acquireParticle();
    if (!p) return;
    p.type = 'circle';
    p.x = x;
    p.y = y;
    p.vx = (Math.random() - 0.5) * 1.5;
    p.vy = (Math.random() - 0.5) * 1.5;
    p.radius = Math.random() * 4 + 3;
    p.color = color;
    p.alpha = 0.8;
    p.decay = 0.03 + Math.random() * 0.02;
  }

  // 兼容别名
  spawnTrail(x, y, color = '#cbd5e1') {
    this.addTrailParticle(x, y, color);
  }

  // 2. 块体碰撞碎片 (Splinters / Debris)
  addDebris(x, y, color = '#b45309', count = 12) {
    const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 12;
    for (let i = 0; i < n; i++) {
      const p = this._acquireParticle();
      if (!p) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 7 + 2;
      p.type = 'rect';
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 1.5;
      p.size = Math.random() * 6 + 3;
      p.color = color;
      p.alpha = 1.0;
      p.decay = 0.02 + Math.random() * 0.02;
      p.rotation = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 0.3;
    }
  }

  // 兼容别名
  spawnDebris(x, y, color = '#b45309', count = 12) {
    this.addDebris(x, y, color, count);
  }

  // 3. 黑鸟爆炸物理火花 (Explosion Sparks & Shockwave)
  addExplosion(x, y) {
    // 冲击波波纹
    const wave = this._acquireParticle();
    if (wave) {
      wave.type = 'shockwave';
      wave.x = x;
      wave.y = y;
      wave.radius = 5;
      wave.maxRadius = 180;
      wave.color = '#fbbf24';
      wave.alpha = 1.0;
      wave.decay = 0.04;
    }

    // 爆炸烟火
    for (let i = 0; i < 35; i++) {
      const p = this._acquireParticle();
      if (!p) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 12 + 3;
      p.type = 'circle';
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.radius = Math.random() * 8 + 4;
      p.color = EXPLOSION_COLORS[Math.floor(Math.random() * EXPLOSION_COLORS.length)];
      p.alpha = 1.0;
      p.decay = 0.02 + Math.random() * 0.025;
    }
  }

  // 兼容别名
  spawnExplosion(x, y) {
    this.addExplosion(x, y);
  }

  // 兼容别名：绿猪消除气泡特效
  spawnPigPop(x, y, color = '#4ade80') {
    const wave = this._acquireParticle();
    if (wave) {
      wave.type = 'shockwave';
      wave.x = x;
      wave.y = y;
      wave.radius = 6;
      wave.maxRadius = 70;
      wave.color = color;
      wave.alpha = 0.9;
      wave.decay = 0.05;
    }

    for (let i = 0; i < 16; i++) {
      const p = this._acquireParticle();
      if (!p) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 6 + 2;
      p.type = 'circle';
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.radius = Math.random() * 6 + 3;
      p.color = color;
      p.alpha = 0.95;
      p.decay = 0.03 + Math.random() * 0.02;
    }
  }

  // 4. 浮动得分数字 (Floating Score Text, e.g. +5000)
  addFloatingScore(x, y, score = 5000, color = '#fbbf24') {
    const ft = this._acquireFloatingText();
    if (!ft) return;
    ft.x = x;
    ft.y = y;
    ft.text = typeof score === 'string' ? score : `+${score}`;
    ft.color = color;
    ft.alpha = 1.0;
    ft.vy = -2;
  }

  // 兼容别名
  spawnFloatingText(x, y, text, color = '#fbbf24') {
    this.addFloatingScore(x, y, text, color);
  }

  updateAndRender(dt = BASE_FRAME_MS) {
    const ctx = this.ctx;
    if (!ctx || !this.canvas) return;

    if (this.particles.length === 0 && this.floatingTexts.length === 0) {
      if (!this._dirty) return;
      this._clearCanvas();
      this._dirty = false;
      return;
    }

    const clampedDt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 100) : BASE_FRAME_MS;
    const scale = clampedDt / BASE_FRAME_MS;
    const shockwaveLerp = 1 - Math.pow(1 - 0.15, scale);

    this._clearCanvas();

    let drewAnything = false;

    // 渲染普通粒子 (swap-to-back + 对象池回收)
    let len = this.particles.length;
    for (let i = len - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.alpha -= p.decay * scale;

      if (p.alpha <= 0) {
        if (this._particlePool.length < MAX_PARTICLES) {
          this._particlePool.push(p);
        }
        this.particles[i] = this.particles[len - 1];
        len--;
        continue;
      }

      drewAnything = true;
      ctx.globalAlpha = p.alpha;

      if (p.type === 'circle') {
        p.x += p.vx * scale;
        p.y += p.vy * scale;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'rect') {
        p.x += p.vx * scale;
        p.y += p.vy * scale;
        p.vy += 0.2 * scale; // 颗粒微重力
        p.rotation += p.vRot * scale;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      } else if (p.type === 'shockwave') {
        p.radius += (p.maxRadius - p.radius) * shockwaveLerp;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    this.particles.length = len;
    ctx.globalAlpha = 1;

    // 渲染得分浮动文字 (同样使用 swap-pop + 对象池回收，样式循环外提升，strokeText 替代昂贵 shadowBlur)
    let ftLen = this.floatingTexts.length;
    if (ftLen > 0) {
      ctx.font = '900 24px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';

      for (let i = ftLen - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y += ft.vy * scale;
        ft.alpha -= 0.02 * scale;

        if (ft.alpha <= 0) {
          if (this._floatingTextPool.length < MAX_FLOATING_TEXTS) {
            this._floatingTextPool.push(ft);
          }
          this.floatingTexts[i] = this.floatingTexts[ftLen - 1];
          ftLen--;
          continue;
        }

        drewAnything = true;
        ctx.globalAlpha = ft.alpha;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      this.floatingTexts.length = ftLen;
      ctx.globalAlpha = 1;
    }

    this._dirty = drewAnything;
  }
}

export { MAX_PARTICLES, MAX_FLOATING_TEXTS };
