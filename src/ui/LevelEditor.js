/**
 * LevelEditor - 可视化关卡编辑器
 * 支持摆放 Block/Pig，导出/导入 JSON，一键开启物理测试
 */
export class LevelEditor {
  constructor(canvas, gameApp) {
    this.canvas = canvas;
    this.gameApp = gameApp;
    this.active = false;
    this.selectedTool = 'wood'; // wood | glass | stone | pig-normal | pig-helmet | pig-king | eraser
    this.selectedShape = 'square'; // square | plank-h | plank-v

    this.editorBlocks = [];
    this.editorPigs = [];

    this.setupUIEvents();
  }

  setupUIEvents() {
    // 材质/敌人工具选择
    document.querySelectorAll('.btn-tool[data-tool]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.btn-tool[data-tool]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.selectedTool = btn.dataset.tool;
      });
    });

    // 形状尺寸下拉框
    const shapeSelect = document.getElementById('editor-shape-select');
    if (shapeSelect) {
      shapeSelect.addEventListener('change', (e) => {
        this.selectedShape = e.target.value;
      });
    }

    // 清空画板按钮
    const btnClear = document.getElementById('editor-clear') || document.getElementById('btn-editor-clear');
    if (btnClear) {
      btnClear.addEventListener('click', () => {
        this.editorBlocks = [];
        this.editorPigs = [];
      });
    }

    // 试玩本关按钮
    const btnPlay = document.getElementById('btn-editor-play');
    if (btnPlay) {
      btnPlay.addEventListener('click', () => {
        this.testCustomLevel();
      });
    }

    // 导出 JSON
    const btnExport = document.getElementById('btn-editor-export');
    if (btnExport) {
      btnExport.addEventListener('click', () => {
        this.exportJSON();
      });
    }

    // 导入 JSON
    const btnImport = document.getElementById('btn-editor-import');
    if (btnImport) {
      btnImport.addEventListener('click', () => {
        this.importJSON();
      });
    }
  }

  enable() {
    this.active = true;
    document.getElementById('level-editor-panel').classList.remove('hidden');
  }

  disable() {
    this.active = false;
    document.getElementById('level-editor-panel').classList.add('hidden');
  }

  handleCanvasClick(x, y) {
    if (!this.active) return;

    // 吸附到 40px 网格 (与编辑器网格线对齐)
    const GRID_SIZE = 40;
    const snapX = Math.round(x / GRID_SIZE) * GRID_SIZE;
    const snapY = Math.round(y / GRID_SIZE) * GRID_SIZE;

    if (this.selectedTool === 'eraser') {
      // 抹除近距离元素
      this.editorBlocks = this.editorBlocks.filter(b => Math.hypot(b.x - x, b.y - y) > 30);
      this.editorPigs = this.editorPigs.filter(p => Math.hypot(p.x - x, p.y - y) > 25);
      return;
    }

    if (this.selectedTool.startsWith('pig-')) {
      const pigType = this.selectedTool.replace('pig-', '');
      this.editorPigs.push({ x: snapX, y: snapY, type: pigType });
    } else {
      let w = 40, h = 40;
      if (this.selectedShape === 'plank-h') { w = 120; h = 24; }
      else if (this.selectedShape === 'plank-v') { w = 24; h = 120; }

      this.editorBlocks.push({
        x: snapX,
        y: snapY,
        w, h,
        material: this.selectedTool
      });
    }
  }

  drawOverlay(ctx) {
    if (!this.active) return;

    // 绘制编辑网格指示线
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < this.canvas.width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < this.canvas.height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.canvas.width, y);
      ctx.stroke();
    }

    // 渲染编辑器中的方块
    this.editorBlocks.forEach(b => {
      ctx.fillStyle = b.material === 'wood' ? '#b45309' : (b.material === 'glass' ? '#a5f3fc' : '#64748b');
      ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
      ctx.strokeStyle = '#fff';
      ctx.strokeRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
    });

    // 渲染编辑器中的猪
    this.editorPigs.forEach(p => {
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    });

    ctx.restore();
  }

  testCustomLevel() {
    if (this.editorPigs.length === 0) {
      alert("请至少放置 1 只绿猪以开始测试！");
      return;
    }

    const customLevelData = {
      id: 'custom',
      name: '自定义关卡',
      description: '玩家自创关卡',
      starScores: [15000, 30000, 45000],
      birds: ['red', 'yellow', 'bomb', 'blue'],
      blocks: [...this.editorBlocks],
      pigs: [...this.editorPigs]
    };

    this.disable();
    this.gameApp.loadLevelData(customLevelData);
  }

  exportJSON() {
    const data = JSON.stringify({ blocks: this.editorBlocks, pigs: this.editorPigs }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'angry_birds_custom_level.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  importJSON() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const parsed = JSON.parse(event.target.result);
            if (parsed.blocks && parsed.pigs) {
              this.editorBlocks = parsed.blocks;
              this.editorPigs = parsed.pigs;
              alert("自定义关卡读取成功！");
            }
          } catch (err) {
            alert("JSON 格式无效！");
          }
        };
        reader.readAsText(file);
      }
    };
    input.click();
  }
}
