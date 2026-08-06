/**
 * ParticleSystem - 处理烟雾、羽毛、碎片粒子与动态浮动得分文字
 * 性能优化：使用 swap-to-back + pop 替代 splice 避免 O(n²) 数组重排
 */
export class ParticleSystem {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.floatingTexts = [];
  }

  resize(width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
  }

  clear() {
    this.particles.length = 0;
    this.floatingTexts.length = 0;
  }

  // 1. 创建小鸟尾迹粒子 (Smoke/Trail)
  addTrailParticle(x, y, color = '#cbd5e1') {
    this.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 1.5,
      vy: (Math.random() - 0.5) * 1.5,
      radius: Math.random() * 4 + 3,
      color,
      alpha: 0.8,
      decay: 0.03 + Math.random() * 0.02,
      type: 'circle'
    });
  }

  // 2. 块体碰撞碎片 (Splinters / Debris)
  addDebris(x, y, color = '#b45309', count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 7 + 2;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        size: Math.random() * 6 + 3,
        color,
        alpha: 1.0,
        decay: 0.02 + Math.random() * 0.02,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.3,
        type: 'rect'
      });
    }
  }

  // 3. 黑鸟爆炸物理火花 (Explosion Sparks & Shockwave)
  addExplosion(x, y) {
    // 冲击波波纹
    this.particles.push({
      x, y,
      radius: 5,
      maxRadius: 180,
      color: '#fbbf24',
      alpha: 1.0,
      decay: 0.04,
      type: 'shockwave'
    });

    // 爆炸烟火
    const colors = ['#ef4444', '#f59e0b', '#fbbf24', '#3b82f6', '#1e293b'];
    for (let i = 0; i < 35; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 12 + 3;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: Math.random() * 8 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1.0,
        decay: 0.02 + Math.random() * 0.025,
        type: 'circle'
      });
    }
  }

  // 4. 浮动得分数字 (Floating Score Text, e.g. +5000)
  addFloatingScore(x, y, score = 5000, color = '#fbbf24') {
    this.floatingTexts.push({
      x, y,
      text: `+${score}`,
      color,
      alpha: 1.0,
      vy: -2,
      scale: 1.2
    });
  }

  updateAndRender() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 渲染普通粒子 (swap-to-back + pop 移除已消亡粒子，避免 splice 的 O(n) 重排)
    let len = this.particles.length;
    for (let i = len - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.alpha -= p.decay;

      if (p.alpha <= 0) {
        // swap-to-back + pop: O(1) 移除
        this.particles[i] = this.particles[len - 1];
        len--;
        continue;
      }

      this.ctx.save();
      this.ctx.globalAlpha = Math.max(p.alpha, 0);

      if (p.type === 'circle') {
        p.x += p.vx;
        p.y += p.vy;
        this.ctx.fillStyle = p.color;
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        this.ctx.fill();
      } else if (p.type === 'rect') {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.2; // 颗粒微重力
        p.rotation += p.vRot;
        this.ctx.translate(p.x, p.y);
        this.ctx.rotate(p.rotation);
        this.ctx.fillStyle = p.color;
        this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      } else if (p.type === 'shockwave') {
        p.radius += (p.maxRadius - p.radius) * 0.15;
        this.ctx.strokeStyle = p.color;
        this.ctx.lineWidth = 4;
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        this.ctx.stroke();
      }

      this.ctx.restore();
    }
    this.particles.length = len; // 截断数组移除尾部已交换的死粒子

    // 渲染得分浮动文字 (同样使用 swap-pop 策略)
    let ftLen = this.floatingTexts.length;
    for (let i = ftLen - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy;
      ft.alpha -= 0.02;

      if (ft.alpha <= 0) {
        this.floatingTexts[i] = this.floatingTexts[ftLen - 1];
        ftLen--;
        continue;
      }

      this.ctx.save();
      this.ctx.globalAlpha = Math.max(ft.alpha, 0);
      this.ctx.font = '900 24px "Outfit", sans-serif';
      this.ctx.fillStyle = ft.color;
      this.ctx.shadowColor = 'rgba(0,0,0,0.8)';
      this.ctx.shadowBlur = 8;
      this.ctx.textAlign = 'center';
      this.ctx.fillText(ft.text, ft.x, ft.y);
      this.ctx.restore();
    }
    this.floatingTexts.length = ftLen;
  }
}
