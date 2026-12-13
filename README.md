# 🐦 Angry Birds HTML5 - 愤怒的小鸟 2D 物理版 `v1.2.0`

> 基于 HTML5 Canvas + Matter.js 刚体物理引擎 + Web Audio API 纯代码合成音效打造的现代 Web 2D 物理破坏游戏。

![License](https://img.shields.io/badge/license-ISC-blue.svg)
![Version](https://img.shields.io/badge/version-1.2.0-emerald.svg)
![Vite](https://img.shields.io/badge/build-Vite%208.2-purple.svg)
![Playwright](https://img.shields.io/badge/testing-Node%20%2B%20Playwright-green.svg)

---

## 🌟 项目特性

### 1. ⚙️ 2D 刚体物理系统与统一虚拟视口
* **1280×720 虚拟世界 + HiDPI 自适应**：通过 `GameApp` 统一坐标映射（`screenToWorld` / `worldToScreen`）和 DPR 缩放，在任意屏幕比例下保持物理一致，窗口缩放不再重置关卡进度。
* **Matter.js 0.19.0 物理调优**：启用刚体休眠（`enableSleeping: true`）、8 轮位置迭代求解与延迟队列移除（`queueRemoveBody` / `flushRemovals`），所有 20 个预设关卡开局稳定无自毁。
* **法向碰撞冲量与爆炸冲击波**：按碰撞法线方向相对速度与约化质量计算真实冲量；黑鸟爆炸施加径向衰减冲击波（速度封顶防穿透）并直接结算范围伤害。
* **半隐式 Verlet 轨迹预测**：`Slingshot` 预测算法与 Matter.js 步进积分严格一致，左半球前向约束避免反向发射与角度跳变。

### 2. 🐦 4 种小鸟与 20 个递进预设关卡
* 🔴 **红鸟 (`RedBird`)**：均衡物理撞击（`density = 0.003`）。
* 🟡 **黄鸟 (`ChuckBird`)**：空中触发二次极速冲刺（速度封顶防穿墙，`density = 0.0028`）。
* 🖤 **黑鸟 (`BombBird`)**：高密度重击（`density = 0.005`），支持碰撞前/后主动引爆 220px 范围冲击波。
* 🔵 **蓝鸟 (`BluesBird`)**：空中沿飞行法向无重叠分裂为 3 只小鸟，共享负碰撞组且子鸟不可二次分裂。
* **20 个预置关卡**：涵盖木块、冰块、石块结构与普通猪、头盔猪、猪国王组合，所有星级阈值均经过可达性校验。

### 3. 🎨 渲染与粒子系统优化
* **离屏缓存环境渲染 (`EnvironmentRenderer`)**：渐变夜空、远山与草地按缩放倍率缓存至离屏 Canvas，消除每帧重复渐变绘制。
* **对象池 + Swap-Pop 粒子系统 (`ParticleSystem`)**：固定上限对象池（400 粒子 / 40 浮动文字）与 `O(1)` Swap-Pop 回收，支持基于 `dt` 的帧率无关积分与空画布脏标记跳过。
* **零外部阻塞资源 & 按需分包**：无外链阻塞字体；`canvas-confetti` 按需懒加载，`matter-js` 独立打包为 vendor chunk。

### 4. 🎵 纯 Web Audio 声音合成器 (`SoundSynthesizer`)
* 零外部音频文件，纯 Web Audio API 合成拉伸、发射、加速、爆炸、分裂、分材质撞击、猪消除、按钮点击及胜负音效。
* 经由 `masterGain` + `DynamicsCompressorNode` 限幅防爆音，预生成可复用白噪音缓冲，支持按材质独立限流与 `AudioContext` 挂起态保护。

### 5. 🛠️ 增强版关卡编辑器 (`LevelEditor`)
* **对齐 `GROUND_Y` 的 40px 网格吸附**：摆放方块与绿猪自动贴合地面网格，内置弹弓禁放区提示与防重叠检查。
* **完整编辑体验**：支持实时幽灵预览、AABB 精确橡皮擦、撤销/重做（`Ctrl+Z` / `Ctrl+Y`）、清空画板及不同类型绿猪可视化区分。
* **严格校验的 JSON 导入/导出与安全试玩**：通过 `validateLevelData` 校验结构、维度和枚举并兼容旧版 `'bomb'` 标记；自定义关卡试玩与预设关卡 `localStorage` 进度完全隔离。

### 6. 🧪 自动化单元测试与 Playwright E2E 测试
* **Node 单元测试 (`tests/unit.test.js`)**：使用 Node 内置 `node:test`，零额外依赖，覆盖全部 20 关几何/重叠/星级/Matter.js 120 步稳定性、`LevelManager` 容错校验、4 种小鸟/弹弓 Verlet 精度以及粒子与音效不变式。
* **Playwright E2E 测试 (`tests/game.spec.js`)**：自动捕获并断言零 `console.error` 与零 `pageerror`，覆盖 20 关网格渲染、`localStorage` 容错、真实弹弓发射、黑鸟/蓝鸟技能、无损缩放、编辑器完整工作流与结算弹窗校验。

---

## 🛠️ 技术栈

* **构建工具**：[Vite 8.2](https://vitejs.dev/) + ES Modules
* **物理引擎**：[Matter.js 0.19.0](https://brm.io/matter-js/)
* **胜利特效**：`canvas-confetti`（按需懒加载）
* **音频引擎**：Web Audio API 原生合成
* **自动化测试**：Node `node:test` + [Playwright](https://playwright.dev/)

---

## 🚀 快速开始

### 1. 安装依赖
推荐使用 `pnpm`：
```bash
cd angry_bird
pnpm install
```

### 2. 启动开发服务器
```bash
pnpm run dev
```
启动后在浏览器访问 `http://localhost:3000` 即可开始游戏。

### 3. 构建生产包与本地预览
```bash
pnpm run build
pnpm run preview
```
编译产物位于 `dist/` 目录，默认配置相对路径 `base: './'`，可直接部署到任意子路径静态托管服务。

### 4. 运行测试与全量验证
```bash
# 源码语法检查
pnpm run check

# 运行 Node 单元测试（含 20 关 Matter.js 物理稳定性测试）
pnpm run test:unit

# 运行 Playwright 端到端浏览器测试
pnpm test

# 一键执行全流程验证（语法检查 + 单元测试 + 生产构建 + E2E 测试）
pnpm run verify
```

---

## 🎮 游戏操作说明

* **拖拽弹弓**：鼠标或触屏按住小鸟向后拖拽瞄准，松开发射。
* **触发技能**：小鸟飞行中按 **【空格键】** 或 **点击/轻触画布** 触发专属技能（黄鸟加速、黑鸟爆炸、蓝鸟分裂）。
* **关卡编辑器**：点击主菜单或顶部 HUD「关卡编辑器」进入；支持 `Ctrl/Cmd+Z` 撤销、`Ctrl/Cmd+Y` 重做、`Escape` 退出或关闭弹窗。

---

## 📁 项目目录结构

```text
angry_bird/
├── index.html                        # 页面主入口 (Canvas、HUD、Modal、Editor、Toast)
├── package.json                      # 依赖与脚本配置
├── playwright.config.js              # Playwright E2E 测试配置
├── vite.config.js                    # Vite 构建与分包配置
├── .gitignore                        # Git 忽略规则
├── src/
│   ├── main.js                       # 游戏启动入口
│   ├── style.css                     # 响应式全局样式 (HUD、Modal、Editor、Toast、A11y)
│   ├── audio/
│   │   └── SoundSynthesizer.js       # Web Audio 合成器与动态压缩限幅
│   ├── core/
│   │   ├── GameApp.js                # 主循环、固定步长调度与状态机
│   │   ├── PhysicsWorld.js           # Matter.js 封装、休眠调优与爆炸冲量
│   │   ├── CollisionDamageSystem.js  # 碰撞伤害映射与延迟销毁队列
│   │   ├── EnvironmentRenderer.js    # 离屏缓存背景与地形渲染
│   │   └── InputController.js        # 统一指针/键盘事件与防抖缩放监听
│   ├── game/
│   │   ├── Bird.js                   # 小鸟基类与碰撞组定义
│   │   ├── BirdTypes.js              # 红/黄/黑/蓝小鸟多态技能实现
│   │   ├── Block.js                  # 木/冰/石方块材质与破损渲染
│   │   ├── Pig.js                    # 普通/头盔/猪国王敌人
│   │   ├── Slingshot.js              # 弹弓约束与 Verlet 轨迹预测
│   │   └── ParticleSystem.js         # 对象池 + Swap-Pop 粒子与浮动得分
│   ├── levels/
│   │   ├── LevelData.js              # 20 个预置关卡数据与枚举常量
│   │   └── LevelManager.js           # 关卡进度管理、数据校验与 localStorage 容错
│   └── ui/
│       ├── LevelEditor.js            # 关卡编辑器（对齐网格、幽灵预览、撤销重做、导入导出）
│       └── UIManager.js              # HUD、Modal、Toast 通知与懒加载胜利彩带
└── tests/
    ├── unit.test.js                  # Node 单元测试与 20 关物理稳定性验证
    └── game.spec.js                  # Playwright E2E 自动化测试套件
```

---

## 📝 更新日志

### `v1.2.0`
* 🏗️ **核心架构解耦**：将 `GameApp` 拆分为 `PhysicsWorld`、`CollisionDamageSystem`、`EnvironmentRenderer` 与 `InputController`，引入 `1280×720` 统一虚拟视口与无损缩放。
* ⚖️ **物理与关卡修复**：修复 20 个预置关卡几何与星级阈值、`'bomb' -> 'black'` 鸟种映射、小鸟密度保留、蓝鸟法向分裂与 Verlet 轨迹精准对齐。
* ⚡ **音频与渲染优化**：粒子系统升级为固定上限对象池 + `dt` 缩放；`SoundSynthesizer` 增加动态压缩器、预生成噪声缓冲与挂起态防护；`canvas-confetti` 改为懒加载，`matter-js` 独立分包。
* 🛠️ **UI 与编辑器强化**：修复编辑器跨分辨率对齐、自定义关卡隔离、严格 JSON 校验、撤销/重做、幽灵预览、非阻塞 Toast 及移动端响应式与无障碍支持。
* 🧪 **测试工程化**：新增 `tests/unit.test.js`，重构 `tests/game.spec.js`（零错误断言与状态轮询），清理历史临时脚本并整合 `pnpm run verify`。
