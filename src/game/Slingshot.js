import { PHYSICS_FIXED_DT, PHYSICS_GRAVITY } from '../core/PhysicsWorld.js';

// 弹弓物理与渲染基准常量
export const SLINGSHOT_MOUNT_HEIGHT = 80;

const LAUNCH_SPEED_FACTOR = 0.33;
const SLINGSHOT_MAX_RADIUS = 85;
const MIN_STRETCH_DIST = 15;
const GRAB_RADIUS = 80;
const MIN_BACK_RATIO = 0.065; // 确保拉动始终位于左半球（vx > 0）
const TRAJECTORY_MAX_STEPS = 180;

/**
 * Slingshot - 弹弓与半隐式 Verlet 轨迹预测
 */
export class Slingshot {
  constructor(anchorX, anchorY) {
    this.anchor = { x: anchorX, y: anchorY };
    this.maxRadius = SLINGSHOT_MAX_RADIUS;
    this.currentBird = null;

    this.isDragging = false;
    this.dragPos = { x: anchorX, y: anchorY };

    this.onLaunchCallback = null;
    this.onStretchCallback = null;

    // 预分配轨迹点缓冲，避免瞄准时每帧产生 180+ 临时对象与 rgba 字符串 GC
    this._trajX = new Float32Array(TRAJECTORY_MAX_STEPS + 1);
    this._trajY = new Float32Array(TRAJECTORY_MAX_STEPS + 1);
  }

  reset() {
    this.currentBird = null;
    this.isDragging = false;
    this.dragPos.x = this.anchor.x;
    this.dragPos.y = this.anchor.y;
  }

  attachBird(bird) {
    this.isDragging = false;
    this.currentBird = bird || null;
    this.dragPos.x = this.anchor.x;
    this.dragPos.y = this.anchor.y;
    if (this.currentBird) {
      this.currentBird.setPos(this.anchor.x, this.anchor.y);
      this.currentBird.state = 'aiming';
    }
  }

  handlePointerDown(x, y) {
    if (!this.currentBird || this.currentBird.state !== 'aiming') return false;

    const dx = x - this.anchor.x;
    const dy = y - this.anchor.y;
    const dist = Math.hypot(dx, dy);

    if (dist < GRAB_RADIUS) {
      this.isDragging = true;
      this.updateDragPos(x, y);
      return true;
    }
    return false;
  }

  handlePointerMove(x, y) {
    if (!this.isDragging) return;
    this.updateDragPos(x, y);
  }

  handlePointerUp() {
    if (!this.isDragging) return;
    this.isDragging = false;

    if (!this.currentBird) {
      this.dragPos.x = this.anchor.x;
      this.dragPos.y = this.anchor.y;
      return;
    }

    const dx = this.anchor.x - this.dragPos.x;
    const dy = this.anchor.y - this.dragPos.y;
    const stretchDist = Math.hypot(dx, dy);

    if (stretchDist >= MIN_STRETCH_DIST) {
      const vx = dx * LAUNCH_SPEED_FACTOR;
      const vy = dy * LAUNCH_SPEED_FACTOR;

      const launchedBird = this.currentBird;
      this.currentBird = null;
      this.dragPos.x = this.anchor.x;
      this.dragPos.y = this.anchor.y;

      launchedBird.launch({ x: vx, y: vy });

      if (this.onLaunchCallback) {
        this.onLaunchCallback(launchedBird);
      }
    } else {
      // 拉伸不足取消发射，同时重置 dragPos 与小鸟位置
      this.dragPos.x = this.anchor.x;
      this.dragPos.y = this.anchor.y;
      this.currentBird.setPos(this.anchor.x, this.anchor.y);
    }
  }

  updateDragPos(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;

    const rawDx = x - this.anchor.x;
    const rawDy = y - this.anchor.y;

    // 笛卡尔左半球约束：始终保持 dx <= -|dy| * MIN_BACK_RATIO，杜绝向后发射且跨越 dy=0 无角度跳变
    const minLeftDx = -Math.abs(rawDy) * MIN_BACK_RATIO;
    const dx = rawDx > minLeftDx ? minLeftDx : rawDx;
    const dy = rawDy;

    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, this.maxRadius);
    const scale = dist > 0 ? clampedDist / dist : 0;

    this.dragPos.x = this.anchor.x + dx * scale;
    this.dragPos.y = this.anchor.y + dy * scale;

    if (this.currentBird) {
      this.currentBird.setPos(this.dragPos.x, this.dragPos.y);
    }

    if (this.onStretchCallback) {
      this.onStretchCallback(clampedDist / this.maxRadius);
    }
  }

  /**
   * 渲染与 Matter.js 0.19.0 半隐式 Verlet 步进严格一致的预测轨迹
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} groundY
   * @param {{x: number, y: number, scale: number}} [gravity]
   */
  drawTrajectory(ctx, groundY, gravity = PHYSICS_GRAVITY) {
    if (!this.isDragging) return;

    const targetGroundY = groundY || (this.anchor.y + SLINGSHOT_MOUNT_HEIGHT);
    const dx = this.anchor.x - this.dragPos.x;
    const dy = this.anchor.y - this.dragPos.y;
    const stretchDist = Math.hypot(dx, dy);

    if (stretchDist < MIN_STRETCH_DIST) return;

    const birdRadius = this.currentBird?.radius ?? 18;
    const frictionAir = this.currentBird?.body?.frictionAir ?? 0.01;
    const dtSq = PHYSICS_FIXED_DT * PHYSICS_FIXED_DT;
    const gx = (gravity?.x ?? 0) * (gravity?.scale ?? PHYSICS_GRAVITY.scale) * dtSq;
    const gy = (gravity?.y ?? PHYSICS_GRAVITY.y) * (gravity?.scale ?? PHYSICS_GRAVITY.scale) * dtSq;
    const airDecay = 1 - frictionAir;

    let posX = this.dragPos.x;
    let posY = this.dragPos.y;
    let vx = dx * LAUNCH_SPEED_FACTOR;
    let vy = dy * LAUNCH_SPEED_FACTOR;

    let count = 0;
    for (let i = 0; i < TRAJECTORY_MAX_STEPS; i++) {
      this._trajX[count] = posX;
      this._trajY[count] = posY;
      count++;

      // 与 Matter.js Body.update 保持一致：先更新速度（空气阻力 + 重力），再积分位置
      vx = vx * airDecay + gx;
      vy = vy * airDecay + gy;
      posX += vx;
      posY += vy;

      if (targetGroundY && posY >= targetGroundY - birdRadius) {
        this._trajX[count] = posX;
        this._trajY[count] = targetGroundY - birdRadius;
        count++;
        break;
      }
    }

    ctx.save();
    ctx.fillStyle = '#fbbf24';
    for (let i = 0; i < count; i += 2) {
      const t = 1 - i / count;
      ctx.globalAlpha = t * 0.85;
      const radius = Math.max(t * 5, 2);

      ctx.beginPath();
      ctx.arc(this._trajX[i], this._trajY[i], radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawSlingshotStructure(ctx, layer = 'back') {
    const leftForkX = this.anchor.x - 16;
    const leftForkY = this.anchor.y - 12;
    const rightForkX = this.anchor.x + 16;
    const rightForkY = this.anchor.y - 12;

    // 计算皮兜沿拉伸方向向后偏移的锚点（拖拽时紧贴小鸟背面）
    const pullDx = this.dragPos.x - this.anchor.x;
    const pullDy = this.dragPos.y - this.anchor.y;
    const pullDist = Math.hypot(pullDx, pullDy);
    const birdR = this.currentBird?.radius ?? 14;
    const pouchOffset = this.isDragging && pullDist > 1 ? birdR * 0.55 : 0;
    const dirX = pullDist > 1 ? pullDx / pullDist : -1;
    const dirY = pullDist > 1 ? pullDy / pullDist : 0;
    const pouchX = this.isDragging ? this.dragPos.x + dirX * pouchOffset : this.anchor.x;
    const pouchY = this.isDragging ? this.dragPos.y + dirY * pouchOffset : this.anchor.y + 4;

    if (layer === 'back') {
      ctx.save();
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 14;
      ctx.lineCap = 'butt';

      // 弹弓木架支架 (底座精准齐平 GROUND_Y)
      ctx.beginPath();
      ctx.moveTo(this.anchor.x, this.anchor.y + SLINGSHOT_MOUNT_HEIGHT);
      ctx.lineTo(this.anchor.x, this.anchor.y);
      ctx.lineTo(leftForkX, leftForkY);
      ctx.moveTo(this.anchor.x, this.anchor.y);
      ctx.lineTo(rightForkX, rightForkY);
      ctx.stroke();

      // 后皮筋（静止时展示自然垂挂的橡皮筋，拉伸时连接至皮兜）
      ctx.strokeStyle = '#27272a';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(leftForkX, leftForkY);
      ctx.lineTo(pouchX, pouchY);
      ctx.stroke();

      // 皮兜绘制在 back 层（小鸟背后），避免遮挡小鸟面部
      ctx.fillStyle = '#52525b';
      ctx.beginPath();
      ctx.arc(pouchX, pouchY, this.isDragging ? 11 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (layer === 'front') {
      ctx.save();
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rightForkX, rightForkY);
      ctx.lineTo(pouchX, pouchY);
      ctx.stroke();
      ctx.restore();
    }
  }
}
