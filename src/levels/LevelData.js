/**
 * LevelData - 预置关卡数据配置 (以 BASE_GROUND_Y = 630 为基准面精准对齐)
 */
export const BASE_GROUND_Y = 630;

export const PRESET_LEVELS = [
  {
    id: 1,
    name: '关卡 1: 初试身手',
    description: '基础木质结构，适合熟练弹弓手感。',
    starScores: [10000, 20000, 28000],
    birds: ['red', 'yellow', 'red'],
    blocks: [
      // 1层 木立柱 (加宽为 32px 基础，物理支撑极度稳固)
      { x: 850, y: 570, w: 32, h: 120, material: 'wood' },
      { x: 990, y: 570, w: 32, h: 120, material: 'wood' },
      // 1层 横梁
      { x: 920, y: 498, w: 180, h: 24, material: 'wood' },
      // 2层 冰柱
      { x: 870, y: 446, w: 24, h: 80, material: 'glass' },
      { x: 970, y: 446, w: 24, h: 80, material: 'glass' },
      // 2层 顶层横梁
      { x: 920, y: 394, w: 140, h: 24, material: 'wood' }
    ],
    pigs: [
      { x: 920, y: 613, type: 'normal' },
      { x: 920, y: 469, type: 'normal' }
    ]
  },

  {
    id: 2,
    name: '关卡 2: 木冰双塔',
    description: '混合木材与脆弱冰块，利用黄鸟加速或蓝鸟散弹精准摧毁。',
    starScores: [22000, 38000, 52000],
    birds: ['yellow', 'blue', 'red', 'bomb'],
    blocks: [
      // 左塔底层
      { x: 780, y: 570, w: 24, h: 120, material: 'wood' },
      { x: 860, y: 570, w: 24, h: 120, material: 'glass' },
      { x: 820, y: 498, w: 120, h: 24, material: 'wood' },
      // 左塔二层 (双立柱支撑保证抗震稳固)
      { x: 790, y: 436, w: 24, h: 100, material: 'glass' },
      { x: 850, y: 436, w: 24, h: 100, material: 'glass' },
      { x: 820, y: 374, w: 100, h: 24, material: 'glass' },

      // 右塔底层
      { x: 980, y: 570, w: 24, h: 120, material: 'glass' },
      { x: 1060, y: 570, w: 24, h: 120, material: 'wood' },
      { x: 1020, y: 498, w: 120, h: 24, material: 'wood' },
      // 右塔二层 (双立柱支撑保证抗震稳固)
      { x: 990, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 1050, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 1020, y: 374, w: 100, h: 24, material: 'wood' }
    ],
    pigs: [
      { x: 820, y: 613, type: 'normal' },
      { x: 1020, y: 610, type: 'helmet' },
      { x: 920, y: 613, type: 'normal' }
    ]
  },

  {
    id: 3,
    name: '关卡 3: 巨石城堡',
    description: '沉重的坚固石头防御城堡，使用黑鸟的重型物理爆炸将其彻底夷为平地！',
    starScores: [35000, 55000, 75000],
    birds: ['bomb', 'yellow', 'blue', 'red'],
    blocks: [
      // 1层 重型石柱
      { x: 840, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 940, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 1040, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 940, y: 498, w: 260, h: 24, material: 'stone' },

      // 2层 木柱与石顶
      { x: 880, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 1000, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 940, y: 374, w: 180, h: 24, material: 'stone' },

      // 3层 尖塔
      { x: 940, y: 322, w: 40, h: 80, material: 'glass' }
    ],
    pigs: [
      { x: 890, y: 610, type: 'helmet' },
      { x: 990, y: 610, type: 'helmet' },
      { x: 940, y: 460, type: 'king' },
      { x: 940, y: 265, type: 'normal' }
    ]
  }
];
