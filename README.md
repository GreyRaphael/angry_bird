# 🐦 Angry Birds HTML5 - 愤怒的小鸟 2D 物理增强版 `v1.1.0`

> 基于 HTML5 Canvas + Matter.js 刚体物理引擎 + Web Audio API 纯代码合成音效打造的现代 Web 2D 破坏体验。

![License](https://img.shields.io/badge/license-ISC-blue.svg)
![Version](https://img.shields.io/badge/version-1.1.0-emerald.svg)
![Vite](https://img.shields.io/badge/build-Vite%208.2-purple.svg)
![Playwright](https://img.shields.io/badge/testing-Playwright%20E2E-green.svg)

---

## 🌟 项目特性

### 1. ⚙️ 高真实度 2D 刚体物理系统
* **Matter.js 引擎集成**：模拟重力、碰撞摩擦力、反弹系数与动量传递。
* **物理冲击力计算**：根据相对碰撞速度与物体质量实时计算碰撞冲击力（Impulse），动态扣减方块与敌人 HP。
* **黑鸟爆炸力场**：应用径向爆炸冲量公式，根据距离计算衰减冲量与结构伤害。

### 2. 🐦 丰富的小鸟技能机制
* 🔴 **红鸟 (Red)**：基础物理碰撞，具备平衡的质量与打击力。
* 🟡 **黄鸟 (Chuck)**：空中飞行时触发二次极速冲刺，穿透力极强。
* 🖤 **黑鸟 (Bomb)**：爆炸范围打击，产生 220px 物理冲击波并触发震撼烟火粒子。
* 🔵 **蓝鸟 (Blues)**：空中一分为三，以不同角度散射攻击多目标，分裂子弹具备全生命周期渲染与物理清理。

### 3. 🎨 渲染与粒子性能优化
* **高清 Canvas 2D 矢量渲染**：支持平滑的动态云层背景、地面草地、弹弓轨迹线预测与小鸟动画。
* **Swap-to-Back + Pop 粒子系统**：粒子消亡删除算法时间复杂度优化为 \(O(1)\)，在密集爆炸与碎片抛射时始终保持 60 FPS 流畅帧率。

### 4. 🎵 纯 Web Audio 声音合成器 (SoundSynthesizer)
* 无需外挂音频文件，使用 OscillatorNode / NoiseBuffer 实时合成皮筋拉伸、空气嗖嗖声、材质碰撞声、爆炸声与猪消除啵啵声。
* **音效限流机制 (Audio Throttling)**：多物体链式倒塌时自动限流防破音与 CPU 飙升。

### 5. 🛠️ 自定义关卡编辑器 (Level Editor)
* **40px 自动网格吸附**：摆放方块与绿猪自动贴合网格交叉点，实现可视化精准对齐。
* **丰富元素库**：提供木块 (Wood)、冰块 (Glass)、石块 (Stone) 及正方/横板/竖板等形状；提供普通猪、头盔猪、猪国王等不同 HP 敌人。
* **JSON 导出/导入/试玩**：支持实时试玩自定义关卡，并提供 JSON 数据的保存与导入。

### 6. 🧪 Playwright 自动化 E2E 测试工程
* 配套标准的 [playwright.config.js](playwright.config.js) 配置文件与 [tests/game.spec.js](tests/game.spec.js) 断言测试套件。
* 覆盖 Canvas 挂载、关卡切换、编辑器吸附、抛射与技能触发、防抖 Resize 及 LocalStorage 容错 5 大核心流程。

---

## 🛠️ 技术栈

* **前端框架/构建工具**：[Vite](https://vitejs.dev/) + ES6 Modules
* **物理引擎**：[Matter.js](https://brm.io/matter-js/)
* **特效工具**：`canvas-confetti` (胜利彩带)
* **音频驱动**：Web Audio API 原生合成
* **测试自动化**：[Playwright](https://playwright.dev/)

---

## 🚀 快速开始

### 1. 环境准备
推荐使用 `pnpm` 作为包管理器：
```bash
# 克隆/进入项目目录
cd angry_bird

# 安装项目依赖
pnpm install
```

### 2. 启动开发服务器
```bash
pnpm run dev
```
启动后在浏览器访问 `http://localhost:3000` 即可开始游戏。

### 3. 构建生产包
```bash
pnpm run build
```
编译产物将存放在 `dist/` 目录。

### 4. 运行 Playwright 自动化测试
```bash
# 运行标准 Playwright 断言测试套件
pnpm test

# 运行全流程单文件浏览器验证脚本并更新验证截图
pnpm run verify
```

---

## 🎮 游戏操作说明

* **拖拽弹弓**：鼠标按住（或触摸屏按住）小鸟向后拉伸，调整角度与力度后松开触发发射。
* **触发技能**：小鸟在空中飞行过程中，**按下【空格键】** 或 **点击屏幕** 即可释放专属技能。
* **重新开始 / 主菜单**：点击顶部 HUD 按钮可随时重新加载关卡或切换至主菜单。

---

## 📁 项目目录结构

```text
angry_bird/
├── index.html                  # 页面主入口 (HTML5 & UI Modal 结构)
├── package.json                # 项目依赖与 npm scripts
├── playwright.config.js        # Playwright E2E 测试配置文件
├── vite.config.js              # Vite 构建配置
├── .gitignore                  # Git 忽略文件配置
├── src/                        # 源代码目录
│   ├── main.js                 # 游戏启动入口
│   ├── style.css               # 游戏全局 CSS 样式 (Modal, HUD, Editor)
│   ├── audio/
│   │   └── SoundSynthesizer.js # Web Audio 纯代码合成音效系统
│   ├── core/
│   │   ├── GameApp.js          # 游戏主逻辑控制器 (循环、状态评估、事件监听)
│   │   └── PhysicsWorld.js     # Matter.js 物理世界与碰撞事件封装
│   ├── game/
│   │   ├── Bird.js             # 小鸟基类
│   │   ├── BirdTypes.js        # 红/黄/黑/蓝小鸟子类实现
│   │   ├── Block.js            # 结构方块 (木/冰/石) 与 HP 渲染
│   │   ├── Pig.js              # 绿猪敌人 (普通/头盔/猪国王)
│   │   ├── Slingshot.js        # 弹弓拉伸、皮筋绘制与抛物线预测
│   │   └── ParticleSystem.js   # 烟雾、羽毛、碎片与得分浮动粒子
│   ├── levels/
│   │   ├── LevelData.js        # 预设关卡布局数据
│   │   └── LevelManager.js     # 关卡加载、关卡解锁与 LocalStorage 进度管理
│   └── ui/
│       ├── LevelEditor.js      # 关卡编辑器逻辑 (网格吸附、放置、抹除)
│       └── UIManager.js        # HUD 更新、Modal 弹窗显隐与胜利动画
├── scripts/                    # 自动化脚本与独立验证工具
│   ├── verify_playwright.js    # Playwright 独立浏览器 E2E 验证脚本
│   └── ...                     # 其它辅助测试脚本
└── tests/                      # Playwright 自动化测试用例
    └── game.spec.js            # 5 大核心功能断言规范脚本
```

---

## 📝 更新日志 (Changelog)

### `v1.1.0` (2026-08-06)
* ✨ **Playwright 测试工程化**：建立 `playwright.config.js` 与 `tests/game.spec.js` 规范断言套件，新增 `pnpm test` 与 `pnpm run verify` 命令。
* 🐛 **蓝鸟子弹追踪修复**：新增 `flyingBirds` 全生命周期管理，修复分裂子弹渲染、尾迹粒子及物理 Body 残留清理 (P0)。
* ⚡ **粒子渲染性能大增**：粒子系统升级为 Swap-to-Back + Pop 算法，彻底解决爆炸帧率卡顿 (O(n²) → O(n))。
* 🛠️ **编辑器网格吸附**：放置物体自动 40px 网格对齐，解决非整数坐标重叠与像素错位。
* 🔊 **音频防抖限流**：SoundSynthesizer 新增多音效播放时间间隔限制，避免多重碰撞破音。
* 📱 **移动端触摸优化**：更新 Touch 事件 `passive: false`，解决弹弓拉伸时整页滑动问题。
* 📂 **工程目录规范化**：归类根目录文件至 `scripts/`，配置完善的 `.gitignore`。
