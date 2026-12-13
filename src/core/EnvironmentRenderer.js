import { WORLD_WIDTH, WORLD_HEIGHT, GROUND_HEIGHT, GROUND_Y } from './PhysicsWorld.js';

/**
 * EnvironmentRenderer - 静态场景离屏缓存渲染器
 * 将天空渐变、远山与地面草坪预渲染到离屏 Canvas，每帧仅一次 drawImage，
 * 消除每帧 createLinearGradient 与冗余 clearRect 开销。
 */
export class EnvironmentRenderer {
  constructor() {
    this._cacheCanvas = null;
    this._cacheDpr = 1;
    this._dirty = true;
  }

  invalidate(dpr = 1) {
    const clampedDpr = Number.isFinite(dpr) && dpr > 0 ? Math.min(dpr, 3) : 1;
    if (this._cacheDpr !== clampedDpr || !this._cacheCanvas) {
      this._cacheDpr = clampedDpr;
      this._dirty = true;
    }
  }

  _rebuildCache() {
    if (typeof document === 'undefined') {
      this._dirty = false;
      return;
    }

    if (!this._cacheCanvas) {
      this._cacheCanvas = document.createElement('canvas');
    }

    const dpr = this._cacheDpr;
    this._cacheCanvas.width = Math.round(WORLD_WIDTH * dpr);
    this._cacheCanvas.height = Math.round(WORLD_HEIGHT * dpr);

    const ctx = this._cacheCanvas.getContext('2d');
    if (!ctx) {
      this._dirty = false;
      return;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._drawScene(ctx);
    this._dirty = false;
  }

  _drawScene(ctx) {
    // 1. 星空暮色渐变背景（完全不透明，无需在主画布先 clearRect）
    const sky = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(0.6, '#1e1b4b');
    sky.addColorStop(1, '#311042');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // 2. 远山剪影（两层景深）
    ctx.fillStyle = 'rgba(30, 27, 75, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, WORLD_HEIGHT - 120);
    ctx.quadraticCurveTo(WORLD_WIDTH * 0.25, WORLD_HEIGHT - 240, WORLD_WIDTH * 0.5, WORLD_HEIGHT - 140);
    ctx.quadraticCurveTo(WORLD_WIDTH * 0.75, WORLD_HEIGHT - 260, WORLD_WIDTH, WORLD_HEIGHT - 120);
    ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
    ctx.lineTo(0, WORLD_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // 3. 地面草坪与顶部草缘高光
    ctx.fillStyle = '#065f46';
    ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, GROUND_HEIGHT);

    ctx.fillStyle = '#10b981';
    ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 6);
  }

  render(ctx) {
    if (this._dirty) {
      this._rebuildCache();
    }

    if (this._cacheCanvas && this._cacheCanvas.width > 0 && this._cacheCanvas.height > 0) {
      ctx.drawImage(this._cacheCanvas, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    } else {
      this._drawScene(ctx);
    }
  }

  destroy() {
    if (this._cacheCanvas) {
      this._cacheCanvas.width = 0;
      this._cacheCanvas.height = 0;
      this._cacheCanvas = null;
    }
    this._dirty = true;
  }
}
