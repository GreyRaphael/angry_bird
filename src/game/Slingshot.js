import Matter from 'matter-js';

// 弹弓物理与渲染基准常量（作为唯一事实来源，供游戏逻辑和各验证脚本共用）
export const LAUNCH_SPEED_FACTOR = 0.33;
export const SLINGSHOT_MOUNT_HEIGHT = 80;
export const SLINGSHOT_MAX_RADIUS = 85;

/**
 * Slingshot - 弹弓与轨迹预测算法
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
  }

  attachBird(bird) {
    this.currentBird = bird;
    this.dragPos = { x: this.anchor.x, y: this.anchor.y };
    if (this.currentBird) {
      this.currentBird.setPos(this.anchor.x, this.anchor.y);
      this.currentBird.state = 'aiming';
    }
  }

  handlePointerDown(x, y) {
    if (!this.currentBird || this.currentBird.state !== 'aiming') return false;

    const dx = x - this.anchor.x;
    const dy = y - this.anchor.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 80) {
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

    if (!this.currentBird) return;

    const dx = this.anchor.x - this.dragPos.x;
    const dy = this.anchor.y - this.dragPos.y;
    const stretchDist = Math.sqrt(dx * dx + dy * dy);

    if (stretchDist > 15) {
      // 计算发射速度向量：拉伸量越大初速度越大
      const vx = dx * LAUNCH_SPEED_FACTOR;
      const vy = dy * LAUNCH_SPEED_FACTOR;

      const launchedBird = this.currentBird;
      this.currentBird = null;

      launchedBird.launch({ x: vx, y: vy });

      if (this.onLaunchCallback) {
        this.onLaunchCallback(launchedBird);
      }
    } else {
      // 距离太小取消发射放回原位
      this.currentBird.setPos(this.anchor.x, this.anchor.y);
    }
  }

  updateDragPos(x, y) {
    if (typeof x !== 'number' || Number.isNaN(x) || typeof y !== 'number' || Number.isNaN(y)) return;

    const dx = x - this.anchor.x;
    const dy = y - this.anchor.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // 极坐标角度约束：仅允许在弹弓后方 (左半球) 拉伸，保持向量角度 100% 连续无畸变
    let angle = Math.atan2(dy, dx);
    if (Math.cos(angle) > 0.05) {
      angle = dy >= 0 ? Math.PI * 0.48 : -Math.PI * 0.48;
    }

    const clampedDist = Math.min(dist, this.maxRadius);
    this.dragPos.x = this.anchor.x + Math.cos(angle) * clampedDist;
    this.dragPos.y = this.anchor.y + Math.sin(angle) * clampedDist;

    if (this.currentBird) {
      this.currentBird.setPos(this.dragPos.x, this.dragPos.y);
    }

    if (this.onStretchCallback) {
      this.onStretchCallback(clampedDist / this.maxRadius);
    }
  }

  // 渲染物理 100% 对齐的抛物线轨迹虚线 (基准面精确对齐弹弓底座木架根部)
  drawTrajectory(ctx, groundY) {
    if (!this.isDragging) return;

    const targetGroundY = groundY || (this.anchor.y + SLINGSHOT_MOUNT_HEIGHT);
    const dx = this.anchor.x - this.dragPos.x;
    const dy = this.anchor.y - this.dragPos.y;
    const stretchDist = Math.sqrt(dx * dx + dy * dy);

    if (stretchDist < 15) return;

    let posX = this.dragPos.x;
    let posY = this.dragPos.y;
    let vx = dx * LAUNCH_SPEED_FACTOR;
    let vy = dy * LAUNCH_SPEED_FACTOR;

    // Matter.js 真实物理步长与空气阻力参数
    const frictionAir = 0.01; // Matter 默认每帧空气阻力 1%
    const gravityStep = 1.0 * 0.0008 * (16.666 * 16.666); // 约 0.2222 px/frame^2

    const points = [];
    const maxSteps = 180;

    for (let i = 0; i < maxSteps; i++) {
      points.push({ x: posX, y: posY });

      posX += vx;
      posY += vy;

      // X 与 Y 轴同时施加空气阻力衰减
      vx *= (1 - frictionAir);
      vy = vy * (1 - frictionAir) + gravityStep;

      // 若轨迹触及地面，提前截断虚线 (18px 代表红鸟半径，使终点精准平铺于地表)
      if (targetGroundY && posY >= targetGroundY - 18) {
        points.push({ x: posX, y: targetGroundY - 18 });
        break;
      }
    }

    // 绘制脉动发光虚线轨迹
    ctx.save();
    const totalPoints = points.length;
    points.forEach((pt, index) => {
      if (index % 2 === 0) {
        const alpha = (1 - index / totalPoints) * 0.85;
        const radius = Math.max((1 - index / totalPoints) * 5, 2);

        ctx.fillStyle = `rgba(251, 191, 36, ${alpha})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  drawSlingshotStructure(ctx, layer = 'back') {
    const leftFork = { x: this.anchor.x - 16, y: this.anchor.y - 12 };
    const rightFork = { x: this.anchor.x + 16, y: this.anchor.y - 12 };

    if (layer === 'back') {
      // 后皮筋与后木架 (木架底座精准对齐 groundY 地面顶边缘)
      ctx.save();
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 14;
      ctx.lineCap = 'butt'; // 改为 butt 消除延伸笔触，使底座物理与视觉 100% 齐平

      // 弹弓木头支架底座 (80px 高度，基准面与建筑物地面 100% 对齐)
      ctx.beginPath();
      ctx.moveTo(this.anchor.x, this.anchor.y + SLINGSHOT_MOUNT_HEIGHT);
      ctx.lineTo(this.anchor.x, this.anchor.y);
      ctx.lineTo(leftFork.x, leftFork.y);
      ctx.moveTo(this.anchor.x, this.anchor.y);
      ctx.lineTo(rightFork.x, rightFork.y);
      ctx.stroke();

      if (this.isDragging) {
        // 后皮筋 (连接左叉与小鸟)
        ctx.strokeStyle = '#27272a';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(leftFork.x, leftFork.y);
        ctx.lineTo(this.dragPos.x - 10, this.dragPos.y);
        ctx.stroke();
      }
      ctx.restore();
    } else if (layer === 'front') {
      if (this.isDragging) {
        // 前皮筋 (连接右叉与小鸟)
        ctx.save();
        ctx.strokeStyle = '#3f3f46';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(rightFork.x, rightFork.y);
        ctx.lineTo(this.dragPos.x + 10, this.dragPos.y);
        ctx.stroke();

        // 弹弓皮兜
        ctx.fillStyle = '#71717a';
        ctx.beginPath();
        ctx.arc(this.dragPos.x, this.dragPos.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
}
