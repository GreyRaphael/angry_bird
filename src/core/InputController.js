const RESIZE_DEBOUNCE_MS = 120;

/**
 * InputController - 统一指针事件、键盘快捷键与视口缩放控制器
 * 使用 Pointer Events + setPointerCapture + AbortController 彻底消除触屏双触发、
 * 修复 window.mouseleave 失效问题并支持完整事件解绑清理。
 */
export class InputController {
  /**
   * @param {import('./GameApp.js').GameApp} app
   */
  constructor(app) {
    this.app = app;
    this._abortController = new AbortController();
    this._activePointerId = null;
    this._resizeTimer = null;

    this._bindEvents();
  }

  _bindEvents() {
    const signal = this._abortController.signal;
    const canvas = this.app.canvas;

    // 禁用画布默认触摸滚动与缩放手势，确保拖拽弹弓流畅
    if (canvas && canvas.style) {
      canvas.style.touchAction = 'none';
    }

    const onPointerDown = (e) => {
      // 鼠标仅响应主键
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this._activePointerId !== null && e.pointerId !== this._activePointerId) return;

      this.app.sound?.ensureContext?.();

      if (this.app.isAnyModalOpen()) return;

      const { x, y } = this.app.screenToWorld(e.clientX, e.clientY);

      if (this.app.editor.active) {
        this.app.editor.handleCanvasClick(x, y);
        return;
      }

      if (this.app.state === 'ended') return;

      if (this.app.slingshot.handlePointerDown(x, y)) {
        this._activePointerId = e.pointerId;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (_) {
          // 合成测试事件可能不支持 pointerCapture，由 window 监听器兜底
        }
        return;
      }

      this.app.triggerActiveBirdAbility();
    };

    const onPointerMove = (e) => {
      if (this.app.editor.active) return;
      if (!this.app.slingshot.isDragging) return;
      if (this._activePointerId !== null && e.pointerId !== this._activePointerId) return;

      const { x, y } = this.app.screenToWorld(e.clientX, e.clientY);
      this.app.slingshot.handlePointerMove(x, y);
    };

    const onPointerUp = (e) => {
      if (e && this._activePointerId !== null && e.pointerId !== undefined && e.pointerId !== this._activePointerId) {
        return;
      }

      if (this._activePointerId !== null) {
        try {
          if (canvas.hasPointerCapture?.(this._activePointerId)) {
            canvas.releasePointerCapture(this._activePointerId);
          }
        } catch (_) {
          // 忽略已释放的 pointerId
        }
        this._activePointerId = null;
      }

      if (this.app.editor.active) return;
      this.app.slingshot.handlePointerUp();
    };

    const onKeyDown = (e) => {
      if (e.code !== 'Space') return;
      if (this.app.editor.active || this.app.isAnyModalOpen() || this.app.state === 'ended') {
        return;
      }
      if (this.app.canTriggerActiveBirdAbility()) {
        e.preventDefault();
        this.app.triggerActiveBirdAbility();
      }
    };

    const onResize = () => {
      clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(() => {
        this.app.handleViewportResize();
      }, RESIZE_DEBOUNCE_MS);
    };

    canvas.addEventListener('pointerdown', onPointerDown, { signal });
    window.addEventListener('pointermove', onPointerMove, { signal });
    window.addEventListener('pointerup', onPointerUp, { signal });
    window.addEventListener('pointercancel', onPointerUp, { signal });
    window.addEventListener('blur', () => onPointerUp(), { signal });
    window.addEventListener('keydown', onKeyDown, { signal });
    window.addEventListener('resize', onResize, { signal });
  }

  destroy() {
    clearTimeout(this._resizeTimer);
    this._resizeTimer = null;
    this._activePointerId = null;
    this._abortController.abort();
  }
}
