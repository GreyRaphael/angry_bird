import { WORLD_WIDTH, WORLD_HEIGHT, GROUND_Y } from '../core/PhysicsWorld.js';
import { validateLevelData } from '../levels/LevelManager.js';

const GRID_SIZE = 40;
const MIN_PLACE_X = 380;
const MAX_PLACE_X = WORLD_WIDTH - 40;
const MIN_PLACE_Y = 40;
const ERASE_MARGIN = 6;
const MAX_HISTORY = 50;
const DEFAULT_CUSTOM_BIRDS = Object.freeze(['red', 'yellow', 'black', 'blue']);

const SHAPE_DIMS = Object.freeze({
  square: Object.freeze({ w: 40, h: 40 }),
  'plank-h': Object.freeze({ w: 120, h: 24 }),
  'plank-v': Object.freeze({ w: 24, h: 120 })
});

const PIG_RADII = Object.freeze({
  normal: 17,
  helmet: 20,
  king: 26
});

const MATERIAL_STYLE = Object.freeze({
  wood: Object.freeze({ fill: '#b45309', stroke: '#fde68a' }),
  glass: Object.freeze({ fill: '#a5f3fc', stroke: '#38bdf8' }),
  stone: Object.freeze({ fill: '#64748b', stroke: '#cbd5e1' })
});

/**
 * LevelEditor - 可视化关卡编辑器（基于 1280×720 虚拟世界坐标系）
 * 支持 GROUND_Y 网格对齐、放置边界约束与去重、AABB 橡皮擦、
 * 实时幽灵预览、撤销/重做及严格校验的 JSON 导入导出。
 */
export class LevelEditor {
  constructor(canvas, gameApp) {
    this.canvas = canvas;
    this.gameApp = gameApp;
    this.worldWidth = WORLD_WIDTH;
    this.worldHeight = WORLD_HEIGHT;
    this.groundY = GROUND_Y;
    this.active = false;
    this.selectedTool = 'wood'; // wood | glass | stone | pig-normal | pig-helmet | pig-king | eraser
    this.selectedShape = 'square'; // square | plank-h | plank-v

    this.editorBlocks = [];
    this.editorPigs = [];
    this.editorBirds = [...DEFAULT_CUSTOM_BIRDS];

    this._hoverWorldPos = null;
    this._undoStack = [];
    this._redoStack = [];
    this._abortController = new AbortController();

    this.setupUIEvents();
    this._syncShapeSelectState();
    this._syncHistoryButtons();
  }

  _notify(message, type = 'info', duration = 3000) {
    if (this.gameApp?.ui?.showToast) {
      this.gameApp.ui.showToast(message, type, duration);
    } else {
      console.log(`[LevelEditor:${type}] ${message}`);
    }
  }

  _cloneEntities() {
    return {
      blocks: this.editorBlocks.map((b) => ({ ...b })),
      pigs: this.editorPigs.map((p) => ({ ...p }))
    };
  }

  _pushHistory() {
    this._undoStack.push(this._cloneEntities());
    if (this._undoStack.length > MAX_HISTORY) {
      this._undoStack.shift();
    }
    this._redoStack = [];
    this._syncHistoryButtons();
  }

  _syncHistoryButtons() {
    const btnUndo = document.getElementById('btn-editor-undo');
    const btnRedo = document.getElementById('btn-editor-redo');
    if (btnUndo) btnUndo.disabled = this._undoStack.length === 0;
    if (btnRedo) btnRedo.disabled = this._redoStack.length === 0;
  }

  _syncShapeSelectState() {
    const shapeSelect = document.getElementById('editor-shape-select');
    if (!shapeSelect) return;
    const isBlockTool = this.selectedTool === 'wood' || this.selectedTool === 'glass' || this.selectedTool === 'stone';
    shapeSelect.disabled = !isBlockTool;
  }

  undo() {
    if (!this.active || this._undoStack.length === 0) return false;
    this._redoStack.push(this._cloneEntities());
    const prev = this._undoStack.pop();
    this.editorBlocks = prev.blocks;
    this.editorPigs = prev.pigs;
    this._syncHistoryButtons();
    return true;
  }

  redo() {
    if (!this.active || this._redoStack.length === 0) return false;
    this._undoStack.push(this._cloneEntities());
    const next = this._redoStack.pop();
    this.editorBlocks = next.blocks;
    this.editorPigs = next.pigs;
    this._syncHistoryButtons();
    return true;
  }

  setupUIEvents() {
    const signal = this._abortController.signal;

    // 材质/敌人工具选择
    document.querySelectorAll('.btn-tool[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.btn-tool[data-tool]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.selectedTool = btn.dataset.tool;
        this._syncShapeSelectState();
      }, { signal });
    });

    // 形状尺寸下拉框
    const shapeSelect = document.getElementById('editor-shape-select');
    if (shapeSelect) {
      shapeSelect.addEventListener('change', (e) => {
        this.selectedShape = e.target.value;
      }, { signal });
    }

    // 撤销 / 重做按钮
    const btnUndo = document.getElementById('btn-editor-undo');
    if (btnUndo) {
      btnUndo.addEventListener('click', () => this.undo(), { signal });
    }

    const btnRedo = document.getElementById('btn-editor-redo');
    if (btnRedo) {
      btnRedo.addEventListener('click', () => this.redo(), { signal });
    }

    // 清空画板按钮
    const btnClear = document.getElementById('btn-editor-clear');
    if (btnClear) {
      btnClear.addEventListener('click', () => {
        if (this.editorBlocks.length === 0 && this.editorPigs.length === 0) return;
        this._pushHistory();
        this.editorBlocks = [];
        this.editorPigs = [];
        this._notify('已清空画板', 'info');
      }, { signal });
    }

    // 试玩本关按钮
    const btnPlay = document.getElementById('btn-editor-play');
    if (btnPlay) {
      btnPlay.addEventListener('click', () => {
        this.testCustomLevel();
      }, { signal });
    }

    // 导出 JSON
    const btnExport = document.getElementById('btn-editor-export');
    if (btnExport) {
      btnExport.addEventListener('click', () => {
        this.exportJSON();
      }, { signal });
    }

    // 导入 JSON
    const btnImport = document.getElementById('btn-editor-import');
    if (btnImport) {
      btnImport.addEventListener('click', () => {
        this.importJSON();
      }, { signal });
    }

    // 悬停幽灵预览（在编辑器激活时将屏幕指针转为虚拟世界坐标）
    if (this.canvas) {
      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.active) return;
        if (typeof this.gameApp?.screenToWorld === 'function') {
          const { x, y } = this.gameApp.screenToWorld(e.clientX, e.clientY);
          this.handlePointerMove(x, y);
        }
      }, { signal });

      this.canvas.addEventListener('pointerleave', () => {
        this._hoverWorldPos = null;
      }, { signal });
    }

    // 编辑器快捷键: Ctrl/Cmd+Z 撤销, Ctrl/Cmd+Y / Ctrl+Shift+Z 重做
    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (!(e.ctrlKey || e.metaKey)) return;

      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        this.undo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        this.redo();
      }
    }, { signal });
  }

  enable() {
    this.active = true;
    this._hoverWorldPos = null;
    const panel = document.getElementById('level-editor-panel');
    if (panel) panel.classList.remove('hidden');
    const hud = document.getElementById('hud-overlay');
    if (hud) hud.classList.add('hidden');
    this._syncShapeSelectState();
    this._syncHistoryButtons();
  }

  disable() {
    this.active = false;
    this._hoverWorldPos = null;
    const panel = document.getElementById('level-editor-panel');
    if (panel) panel.classList.add('hidden');
    const hud = document.getElementById('hud-overlay');
    if (hud) hud.classList.remove('hidden');
  }

  handlePointerMove(x, y) {
    if (!this.active) return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    this._hoverWorldPos = { x, y };
  }

  _getPigRadius(type) {
    return PIG_RADII[type] ?? PIG_RADII.normal;
  }

  _isBlockHit(block, x, y) {
    return (
      Math.abs(x - block.x) <= block.w / 2 + ERASE_MARGIN &&
      Math.abs(y - block.y) <= block.h / 2 + ERASE_MARGIN
    );
  }

  _isPigHit(pig, x, y) {
    const r = this._getPigRadius(pig.type);
    return Math.hypot(pig.x - x, pig.y - y) <= r + 10;
  }

  /**
   * 将虚拟世界坐标对齐至基于 GROUND_Y 的 40px 网格，并做放置区域与重叠检查
   */
  _computePlacement(x, y) {
    const isPig = this.selectedTool.startsWith('pig-');
    const pigType = isPig ? this.selectedTool.replace('pig-', '') : null;
    const dims = isPig
      ? { w: this._getPigRadius(pigType) * 2, h: this._getPigRadius(pigType) * 2 }
      : (SHAPE_DIMS[this.selectedShape] || SHAPE_DIMS.square);

    const halfW = dims.w / 2;
    const halfH = dims.h / 2;

    const minSnapX = Math.ceil(Math.max(MIN_PLACE_X, halfW) / GRID_SIZE) * GRID_SIZE;
    const maxSnapX = Math.floor(Math.min(MAX_PLACE_X, WORLD_WIDTH - halfW) / GRID_SIZE) * GRID_SIZE;
    const rawSnapX = Math.round(x / GRID_SIZE) * GRID_SIZE;
    const snapX = Math.max(minSnapX, Math.min(maxSnapX, rawSnapX));

    const maxK = Math.max(0, Math.floor((GROUND_Y - (MIN_PLACE_Y + dims.h)) / GRID_SIZE));
    const rawK = Math.round((GROUND_Y - (y + halfH)) / GRID_SIZE);
    const k = Math.max(0, Math.min(maxK, rawK));
    const snapBottom = GROUND_Y - k * GRID_SIZE;
    const snapY = snapBottom - halfH;

    const inBounds =
      x >= MIN_PLACE_X &&
      x <= WORLD_WIDTH &&
      y >= 0 &&
      y <= GROUND_Y &&
      snapX >= MIN_PLACE_X &&
      snapX <= MAX_PLACE_X &&
      snapY - halfH >= MIN_PLACE_Y &&
      snapY + halfH <= GROUND_Y;

    const duplicate =
      this.editorBlocks.some((b) => Math.abs(b.x - snapX) < 1 && Math.abs(b.y - snapY) < 1) ||
      this.editorPigs.some((p) => Math.abs(p.x - snapX) < 1 && Math.abs(p.y - snapY) < 1);

    return {
      isPig,
      pigType,
      material: isPig ? null : this.selectedTool,
      x: snapX,
      y: snapY,
      w: dims.w,
      h: dims.h,
      radius: isPig ? halfW : 0,
      inBounds,
      duplicate,
      valid: inBounds && !duplicate
    };
  }

  handleCanvasClick(x, y) {
    if (!this.active) return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;

    if (this.selectedTool === 'eraser') {
      const nextBlocks = this.editorBlocks.filter((b) => !this._isBlockHit(b, x, y));
      const nextPigs = this.editorPigs.filter((p) => !this._isPigHit(p, x, y));
      if (nextBlocks.length !== this.editorBlocks.length || nextPigs.length !== this.editorPigs.length) {
        this._pushHistory();
        this.editorBlocks = nextBlocks;
        this.editorPigs = nextPigs;
      }
      return;
    }

    const placement = this._computePlacement(x, y);
    if (!placement.inBounds) {
      this._notify('请将元素放置在右侧建造区域内（高于地面且避开弹弓区）', 'warning', 2200);
      return;
    }
    if (placement.duplicate) {
      this._notify('该网格位置已有元素，请勿重叠放置', 'warning', 1800);
      return;
    }

    this._pushHistory();
    if (placement.isPig) {
      this.editorPigs.push({
        x: placement.x,
        y: placement.y,
        type: placement.pigType
      });
    } else {
      this.editorBlocks.push({
        x: placement.x,
        y: placement.y,
        w: placement.w,
        h: placement.h,
        material: placement.material
      });
    }
  }

  _drawEditorBlock(ctx, b, isHighlighted = false) {
    const style = MATERIAL_STYLE[b.material] || MATERIAL_STYLE.wood;
    const left = b.x - b.w / 2;
    const top = b.y - b.h / 2;

    ctx.fillStyle = style.fill;
    ctx.fillRect(left, top, b.w, b.h);
    ctx.strokeStyle = isHighlighted ? '#ef4444' : style.stroke;
    ctx.lineWidth = isHighlighted ? 3 : 1.5;
    ctx.strokeRect(left, top, b.w, b.h);
  }

  _drawEditorPig(ctx, p, isHighlighted = false) {
    const r = this._getPigRadius(p.type);

    ctx.save();
    ctx.translate(p.x, p.y);

    // 绿猪本体
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isHighlighted ? '#ef4444' : '#ffffff';
    ctx.lineWidth = isHighlighted ? 3 : 1.5;
    ctx.stroke();

    // 眼睛
    const eyeR = r * 0.24;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-r * 0.34, -r * 0.16, eyeR, 0, Math.PI * 2);
    ctx.arc(r * 0.34, -r * 0.16, eyeR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-r * 0.34, -r * 0.16, eyeR * 0.45, 0, Math.PI * 2);
    ctx.arc(r * 0.34, -r * 0.16, eyeR * 0.45, 0, Math.PI * 2);
    ctx.fill();

    // 鼻孔
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.16, r * 0.38, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 头盔猪 / 国王猪区分标识
    if (p.type === 'helmet') {
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(0, -r * 0.28, r * 0.94, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (p.type === 'king') {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, -r * 0.68);
      ctx.lineTo(-r * 0.65, -r * 1.22);
      ctx.lineTo(-r * 0.26, -r * 0.88);
      ctx.lineTo(0, -r * 1.32);
      ctx.lineTo(r * 0.26, -r * 0.88);
      ctx.lineTo(r * 0.65, -r * 1.22);
      ctx.lineTo(r * 0.65, -r * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawGhostPreview(ctx) {
    if (!this._hoverWorldPos) return;
    const { x, y } = this._hoverWorldPos;

    if (this.selectedTool === 'eraser') {
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
      ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    const preview = this._computePlacement(x, y);
    ctx.save();
    ctx.globalAlpha = 0.55;
    if (preview.isPig) {
      ctx.fillStyle = preview.valid ? '#22c55e' : '#ef4444';
      ctx.beginPath();
      ctx.arc(preview.x, preview.y, preview.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = preview.valid ? '#ffffff' : '#fecaca';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
    } else {
      const style = MATERIAL_STYLE[preview.material] || MATERIAL_STYLE.wood;
      ctx.fillStyle = preview.valid ? style.fill : '#ef4444';
      ctx.fillRect(preview.x - preview.w / 2, preview.y - preview.h / 2, preview.w, preview.h);
      ctx.strokeStyle = preview.valid ? '#ffffff' : '#fecaca';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(preview.x - preview.w / 2, preview.y - preview.h / 2, preview.w, preview.h);
    }
    ctx.restore();
  }

  drawOverlay(ctx) {
    if (!this.active) return;

    ctx.save();

    // 左侧弹弓禁放区提示遮罩
    ctx.fillStyle = 'rgba(239, 68, 68, 0.08)';
    ctx.fillRect(0, 0, MIN_PLACE_X, GROUND_Y);

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(MIN_PLACE_X, 0);
    ctx.lineTo(MIN_PLACE_X, GROUND_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.font = '700 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('弹弓区（请于右侧建造）', MIN_PLACE_X / 2, GROUND_Y - 16);

    // 绘制基于 1280×720 虚拟世界与 GROUND_Y 对齐的 40px 网格线
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = GRID_SIZE; x < WORLD_WIDTH; x += GRID_SIZE) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, GROUND_Y);
    }
    for (let y = GROUND_Y; y >= 0; y -= GRID_SIZE) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
    }
    ctx.stroke();

    // 地面参考线高亮
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(WORLD_WIDTH, GROUND_Y);
    ctx.stroke();

    const isErasing = this.selectedTool === 'eraser' && this._hoverWorldPos !== null;

    // 渲染编辑器中的方块
    for (let i = 0; i < this.editorBlocks.length; i++) {
      const b = this.editorBlocks[i];
      const highlighted = isErasing && this._isBlockHit(b, this._hoverWorldPos.x, this._hoverWorldPos.y);
      this._drawEditorBlock(ctx, b, highlighted);
    }

    // 渲染编辑器中的猪（区分普通/头盔/猪国王）
    for (let i = 0; i < this.editorPigs.length; i++) {
      const p = this.editorPigs[i];
      const highlighted = isErasing && this._isPigHit(p, this._hoverWorldPos.x, this._hoverWorldPos.y);
      this._drawEditorPig(ctx, p, highlighted);
    }

    // 幽灵预览
    this._drawGhostPreview(ctx);

    ctx.restore();
  }

  testCustomLevel() {
    if (this.editorPigs.length === 0) {
      this._notify('请至少放置 1 只绿猪以开始试玩！', 'warning');
      return;
    }

    const customLevelData = {
      id: 'custom',
      name: '自定义关卡',
      description: '玩家自创关卡',
      starScores: [15000, 30000, 45000],
      birds: [...this.editorBirds],
      blocks: this.editorBlocks.map((b) => ({ ...b })),
      pigs: this.editorPigs.map((p) => ({ ...p }))
    };

    this.disable();
    this.gameApp.loadLevelData(customLevelData);
  }

  exportJSON() {
    const payload = {
      name: '自定义关卡',
      birds: [...this.editorBirds],
      blocks: this.editorBlocks.map((b) => ({ ...b })),
      pigs: this.editorPigs.map((p) => ({ ...p }))
    };
    const data = JSON.stringify(payload, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'angry_birds_custom_level.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this._notify('已导出自定义关卡 JSON', 'success');
  }

  importJSON() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        let parsed;
        try {
          parsed = JSON.parse(String(event.target?.result ?? ''));
        } catch (_) {
          this._notify('JSON 格式无效，请检查文件内容！', 'error', 4000);
          return;
        }

        const validation = validateLevelData(parsed);
        if (!validation.valid) {
          this._notify(`关卡数据校验失败：${validation.error}`, 'error', 4500);
          return;
        }

        this._pushHistory();
        this.editorBlocks = validation.data.blocks;
        this.editorPigs = validation.data.pigs;
        this.editorBirds = Array.isArray(validation.data.birds) && validation.data.birds.length > 0
          ? validation.data.birds
          : [...DEFAULT_CUSTOM_BIRDS];

        this._notify(
          `自定义关卡导入成功（${this.editorBlocks.length} 方块，${this.editorPigs.length} 绿猪）`,
          'success'
        );
      };
      reader.onerror = () => {
        this._notify('读取文件失败，请重试！', 'error', 3500);
      };
      reader.readAsText(file);
    };
    input.click();
  }

  destroy() {
    this._abortController.abort();
    this._hoverWorldPos = null;
    this._undoStack = [];
    this._redoStack = [];
  }
}
