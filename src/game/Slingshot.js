import Matter from 'matter-js';

/**
 * Slingshot - 弹弓与轨迹预测算法
 */
export class Slingshot {
  constructor(anchorX, anchorY) {
    this.anchor = { x: anchorX, y: anchorY };
    this.maxRadius = 115;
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
      // 计算发射速度向量
      const launchSpeedFactor = 0.22;
      const vx = dx * launchSpeedFactor;
      const vy = dy * launchSpeedFactor;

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
    const dx = x - this.anchor.x;
    const dy = y - this.anchor.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > this.maxRadius) {
      const angle = Math.atan2(dy, dx);
      this.dragPos.x = this.anchor.x + Math.cos(angle) * this.maxRadius;
      this.dragPos.y = this.anchor.y + Math.sin(angle) * this.maxRadius;
    } else {
      this.dragPos.x = x;
      this.dragPos.y = y;
    }

    if (this.currentBird) {
      this.currentBird.setPos(this.dragPos.x, this.dragPos.y);
    }

    if (this.onStretchCallback) {
      this.onStretchCallback(dist / this.maxRadius);
    }
  }

  // 渲染虚拟物理解析步进轨迹虚线
  drawTrajectory(ctx, gravity = 1.2) {
    if (!this.isDragging) return;

    const dx = this.anchor.x - this.dragPos.x;
    const dy = this.anchor.y - this.dragPos.y;
    const stretchDist = Math.sqrt(dx * dx + dy * dy);

    if (stretchDist < 15) return;

    let posX = this.dragPos.x;
    let posY = this.dragPos.y;
    let vx = dx * 0.22;
    let vy = dy * 0.22;

    const points = [];
    const stepCount = 32;
    const dt = 1;

    for (let i = 0; i < stepCount; i++) {
      points.push({ x: posX, y: posY });
      posX += vx * dt;
      posY += vy * dt;
      vy += gravity * 0.45 * dt; // 重力模拟衰减
      vx *= 0.998; // 空气摩擦力
    }

    // 绘制脉动发光虚线轨迹
    ctx.save();
    points.forEach((pt, index) => {
      if (index % 2 === 0) {
        const alpha = (1 - index / stepCount) * 0.8;
        const radius = Math.max((1 - index / stepCount) * 6, 2);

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
      // 后皮筋与后木架
      ctx.save();
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';

      // 弹弓木头支架底座
      ctx.beginPath();
      ctx.moveTo(this.anchor.x, this.anchor.y + 110);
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
