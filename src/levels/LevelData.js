/**
 * LevelData - 预置关卡数据配置 (以 BASE_GROUND_Y = 630 为基准面精准对齐)
 */
export const BASE_GROUND_Y = 630;

export const BIRD_TYPES = Object.freeze(['red', 'yellow', 'black', 'blue']);
export const BLOCK_MATERIALS = Object.freeze(['wood', 'stone', 'glass']);
export const PIG_TYPES = Object.freeze(['normal', 'helmet', 'king']);

export const PRESET_LEVELS = [
  {
    id: 1,
    name: '关卡 1: 初试身手',
    description: '基础木质结构，适合熟练弹弓手感。',
    starScores: [10000, 22000, 28000],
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
    starScores: [18000, 36000, 46000],
    birds: ['yellow', 'blue', 'red', 'black'],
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
    starScores: [36000, 50000, 62000],
    birds: ['black', 'yellow', 'blue', 'red'],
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
  },

  // ===== 关卡 4-20：递进难度，覆盖木/冰/石结构与多鸟技能 =====

  {
    id: 4,
    name: '关卡 4: 冰桥长廊',
    description: '脆弱冰桥横跨长廊，蓝鸟分裂可一击多破。',
    starScores: [15000, 34000, 42000],
    birds: ['blue', 'yellow', 'red', 'blue'],
    blocks: [
      // 底层木柱支撑
      { x: 760, y: 570, w: 32, h: 120, material: 'wood' },
      { x: 920, y: 570, w: 32, h: 120, material: 'wood' },
      { x: 1080, y: 570, w: 32, h: 120, material: 'wood' },
      // 长冰桥横梁
      { x: 920, y: 498, w: 360, h: 24, material: 'glass' },
      // 上层冰柱与顶梁
      { x: 840, y: 446, w: 24, h: 80, material: 'glass' },
      { x: 1000, y: 446, w: 24, h: 80, material: 'glass' },
      { x: 920, y: 394, w: 220, h: 24, material: 'glass' }
    ],
    pigs: [
      { x: 840, y: 613, type: 'normal' },
      { x: 1000, y: 613, type: 'normal' },
      { x: 920, y: 469, type: 'normal' }
    ]
  },

  {
    id: 5,
    name: '关卡 5: 双子石塔',
    description: '两座重型石塔夹击绿猪，用黑鸟爆炸连摧毁。',
    starScores: [18000, 38000, 46000],
    birds: ['black', 'blue', 'yellow', 'black'],
    blocks: [
      // 左石塔 (与右石塔间距 60px，保证中庭头盔猪左右各有 10px 余量)
      { x: 790, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 870, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 830, y: 498, w: 120, h: 24, material: 'stone' },
      { x: 780, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 880, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 830, y: 374, w: 120, h: 24, material: 'stone' },
      // 右石塔
      { x: 970, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 1050, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 1010, y: 498, w: 120, h: 24, material: 'stone' },
      { x: 960, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 1060, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 1010, y: 374, w: 120, h: 24, material: 'stone' }
    ],
    pigs: [
      { x: 920, y: 610, type: 'helmet' },
      { x: 830, y: 469, type: 'normal' },
      { x: 1010, y: 469, type: 'normal' }
    ]
  },

  {
    id: 6,
    name: '关卡 6: 金字木塔',
    description: '三层木塔逐层收窄，黄鸟冲刺贯穿顶部。',
    starScores: [15000, 34000, 42000],
    birds: ['yellow', 'red', 'blue', 'yellow'],
    blocks: [
      // 底层木柱
      { x: 860, y: 570, w: 32, h: 120, material: 'wood' },
      { x: 980, y: 570, w: 32, h: 120, material: 'wood' },
      { x: 920, y: 498, w: 180, h: 24, material: 'wood' },
      // 二层 (净空 46px，为普通猪留足左右 6px 余量)
      { x: 885, y: 446, w: 24, h: 80, material: 'wood' },
      { x: 955, y: 446, w: 24, h: 80, material: 'wood' },
      { x: 920, y: 394, w: 120, h: 24, material: 'glass' },
      // 三层尖塔
      { x: 920, y: 342, w: 24, h: 80, material: 'glass' }
    ],
    pigs: [
      { x: 920, y: 613, type: 'normal' },
      { x: 920, y: 469, type: 'normal' },
      { x: 920, y: 285, type: 'normal' }
    ]
  },

  {
    id: 7,
    name: '关卡 7: 冰晶堡垒',
    description: '全冰结构极易碎，蓝鸟散弹效率拉满。',
    starScores: [20000, 38000, 46000],
    birds: ['blue', 'blue', 'yellow', 'red'],
    blocks: [
      { x: 820, y: 570, w: 24, h: 120, material: 'glass' },
      { x: 1020, y: 570, w: 24, h: 120, material: 'glass' },
      { x: 920, y: 498, w: 240, h: 24, material: 'glass' },
      { x: 870, y: 446, w: 24, h: 80, material: 'glass' },
      { x: 970, y: 446, w: 24, h: 80, material: 'glass' },
      { x: 920, y: 394, w: 160, h: 24, material: 'glass' },
      { x: 920, y: 342, w: 24, h: 80, material: 'glass' }
    ],
    pigs: [
      { x: 870, y: 613, type: 'normal' },
      { x: 970, y: 613, type: 'normal' },
      { x: 920, y: 469, type: 'normal' },
      { x: 920, y: 285, type: 'normal' }
    ]
  },

  {
    id: 8,
    name: '关卡 8: 石木夹心',
    description: '外石内木的夹层结构，黑鸟爆破穿透外壳后内部崩塌。',
    starScores: [28000, 44000, 53000],
    birds: ['black', 'yellow', 'black', 'blue'],
    blocks: [
      // 外层石墙
      { x: 820, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 1020, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 920, y: 498, w: 240, h: 24, material: 'stone' },
      // 内层木柱
      { x: 880, y: 446, w: 24, h: 80, material: 'wood' },
      { x: 960, y: 446, w: 24, h: 80, material: 'wood' },
      // 顶层石板
      { x: 920, y: 394, w: 180, h: 24, material: 'stone' }
    ],
    pigs: [
      { x: 920, y: 610, type: 'helmet' },
      { x: 920, y: 469, type: 'normal' },
      { x: 920, y: 356, type: 'king' }
    ]
  },

  {
    id: 9,
    name: '关卡 9: 三连拱门',
    description: '三道拱门并排，蓝鸟分裂可同时打击三个目标。',
    starScores: [20000, 38000, 47000],
    birds: ['blue', 'black', 'yellow', 'red'],
    blocks: [
      // 拱门一 (净空 48px，普通猪左右各有 7px 余量)
      { x: 744, y: 570, w: 24, h: 120, material: 'wood' },
      { x: 816, y: 570, w: 24, h: 120, material: 'wood' },
      { x: 780, y: 498, w: 96, h: 24, material: 'wood' },
      // 拱门二
      { x: 884, y: 570, w: 24, h: 120, material: 'glass' },
      { x: 956, y: 570, w: 24, h: 120, material: 'glass' },
      { x: 920, y: 498, w: 96, h: 24, material: 'glass' },
      // 拱门三
      { x: 1024, y: 570, w: 24, h: 120, material: 'stone' },
      { x: 1096, y: 570, w: 24, h: 120, material: 'stone' },
      { x: 1060, y: 498, w: 96, h: 24, material: 'stone' }
    ],
    pigs: [
      { x: 780, y: 613, type: 'normal' },
      { x: 920, y: 613, type: 'normal' },
      { x: 1060, y: 613, type: 'normal' },
      { x: 920, y: 469, type: 'normal' }
    ]
  },

  {
    id: 10,
    name: '关卡 10: 悬空危楼',
    description: '上层石板悬挑于木柱之上，击碎支撑即可整层崩塌。',
    starScores: [18000, 36000, 45000],
    birds: ['black', 'yellow', 'blue', 'black'],
    blocks: [
      // 细木柱支撑
      { x: 860, y: 570, w: 24, h: 120, material: 'wood' },
      { x: 980, y: 570, w: 24, h: 120, material: 'wood' },
      // 悬挑石板
      { x: 920, y: 498, w: 280, h: 24, material: 'stone' },
      // 上层结构 (净空 56px，为头盔猪留足左右 8px 余量)
      { x: 880, y: 446, w: 24, h: 80, material: 'glass' },
      { x: 960, y: 446, w: 24, h: 80, material: 'glass' },
      { x: 920, y: 394, w: 160, h: 24, material: 'wood' },
      { x: 920, y: 342, w: 24, h: 80, material: 'glass' }
    ],
    pigs: [
      { x: 920, y: 613, type: 'normal' },
      { x: 920, y: 466, type: 'helmet' },
      { x: 920, y: 285, type: 'normal' }
    ]
  },

  {
    id: 11,
    name: '关卡 11: 王座阶梯',
    description: '层层阶梯直抵猪国王，每层都有守卫，需要精准突破。',
    starScores: [39000, 60000, 72000],
    birds: ['black', 'yellow', 'blue', 'black', 'red'],
    blocks: [
      // 一阶
      { x: 820, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 1020, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 920, y: 498, w: 260, h: 24, material: 'stone' },
      // 二阶
      { x: 880, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 960, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 920, y: 374, w: 180, h: 24, material: 'stone' },
      // 三阶王座 (顶梁紧贴冰柱顶面 y=282)
      { x: 920, y: 322, w: 40, h: 80, material: 'glass' },
      { x: 920, y: 270, w: 120, h: 24, material: 'stone' }
    ],
    pigs: [
      { x: 880, y: 610, type: 'helmet' },
      { x: 960, y: 610, type: 'helmet' },
      { x: 920, y: 466, type: 'helmet' },
      { x: 920, y: 232, type: 'king' }
    ]
  },

  {
    id: 12,
    name: '关卡 12: 迷宫长墙',
    description: '绵长石墙分隔多只绿猪，需要多角度发射逐一击破。',
    starScores: [23000, 48000, 58000],
    birds: ['yellow', 'blue', 'black', 'red', 'yellow'],
    blocks: [
      // 长墙分段
      { x: 760, y: 570, w: 24, h: 120, material: 'stone' },
      { x: 840, y: 570, w: 24, h: 120, material: 'wood' },
      { x: 920, y: 570, w: 24, h: 120, material: 'stone' },
      { x: 1000, y: 570, w: 24, h: 120, material: 'wood' },
      { x: 1080, y: 570, w: 24, h: 120, material: 'stone' },
      { x: 920, y: 498, w: 360, h: 24, material: 'wood' },
      // 上层点缀
      { x: 840, y: 446, w: 24, h: 80, material: 'glass' },
      { x: 1000, y: 446, w: 24, h: 80, material: 'glass' },
      { x: 920, y: 394, w: 220, h: 24, material: 'stone' }
    ],
    pigs: [
      { x: 800, y: 613, type: 'normal' },
      { x: 880, y: 613, type: 'normal' },
      { x: 1040, y: 613, type: 'normal' },
      { x: 920, y: 466, type: 'helmet' }
    ]
  },

  {
    id: 13,
    name: '关卡 13: 终极要塞',
    description: '集大成的终极要塞：石墙、木塔、冰顶与猪国王齐备，全力出击！',
    starScores: [44000, 64000, 77000],
    birds: ['black', 'yellow', 'blue', 'black', 'yellow'],
    blocks: [
      // 外城墙
      { x: 780, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 1060, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 920, y: 498, w: 320, h: 24, material: 'stone' },
      // 内部木塔
      { x: 860, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 980, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 920, y: 374, w: 180, h: 24, material: 'wood' },
      // 冰顶尖塔 (净空 52px，顶梁与尖塔均严丝合缝贴合)
      { x: 882, y: 322, w: 24, h: 80, material: 'glass' },
      { x: 958, y: 322, w: 24, h: 80, material: 'glass' },
      { x: 920, y: 270, w: 120, h: 24, material: 'stone' },
      { x: 920, y: 218, w: 24, h: 80, material: 'glass' }
    ],
    pigs: [
      { x: 860, y: 610, type: 'helmet' },
      { x: 980, y: 610, type: 'helmet' },
      { x: 920, y: 466, type: 'helmet' },
      { x: 920, y: 345, type: 'normal' },
      { x: 920, y: 152, type: 'king' }
    ]
  },

  {
    id: 14,
    name: '关卡 14: 钢铁交叉阵',
    description: '重型石立柱与木横梁构成交叉阵地，黑鸟爆破是破局关键。',
    starScores: [36000, 50000, 61000],
    birds: ['black', 'yellow', 'blue', 'black'],
    blocks: [
      { x: 780, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 920, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 1060, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 920, y: 498, w: 340, h: 24, material: 'wood' },
      { x: 850, y: 436, w: 24, h: 100, material: 'stone' },
      { x: 990, y: 436, w: 24, h: 100, material: 'stone' },
      { x: 920, y: 374, w: 200, h: 24, material: 'stone' },
      { x: 920, y: 322, w: 24, h: 80, material: 'glass' }
    ],
    pigs: [
      { x: 850, y: 610, type: 'helmet' },
      { x: 990, y: 610, type: 'helmet' },
      { x: 920, y: 460, type: 'king' },
      { x: 920, y: 265, type: 'normal' }
    ]
  },

  {
    id: 15,
    name: '关卡 15: 冰风金字塔',
    description: '全冰阶梯金字塔，蓝鸟三分弹效果极佳，可一举全歼外围防线。',
    starScores: [28000, 45000, 55000],
    birds: ['blue', 'blue', 'yellow', 'black'],
    blocks: [
      { x: 760, y: 570, w: 24, h: 120, material: 'glass' },
      { x: 860, y: 570, w: 24, h: 120, material: 'glass' },
      { x: 960, y: 570, w: 24, h: 120, material: 'glass' },
      { x: 1060, y: 570, w: 24, h: 120, material: 'glass' },
      { x: 910, y: 498, w: 340, h: 24, material: 'glass' },
      { x: 830, y: 446, w: 24, h: 80, material: 'glass' },
      { x: 910, y: 446, w: 24, h: 80, material: 'glass' },
      { x: 990, y: 446, w: 24, h: 80, material: 'glass' },
      { x: 910, y: 394, w: 220, h: 24, material: 'glass' },
      { x: 870, y: 342, w: 24, h: 80, material: 'glass' },
      { x: 950, y: 342, w: 24, h: 80, material: 'glass' },
      { x: 910, y: 290, w: 120, h: 24, material: 'glass' }
    ],
    pigs: [
      { x: 810, y: 613, type: 'normal' },
      { x: 1010, y: 613, type: 'normal' },
      { x: 870, y: 469, type: 'normal' },
      { x: 950, y: 469, type: 'normal' },
      { x: 910, y: 258, type: 'helmet' }
    ]
  },

  {
    id: 16,
    name: '关卡 16: 悬空浮空岛',
    description: '重型石梁架设于细木柱上方，击毁地基即可引发连锁坍塌。',
    starScores: [33000, 54000, 66000],
    birds: ['yellow', 'black', 'blue', 'red', 'yellow'],
    blocks: [
      { x: 820, y: 570, w: 24, h: 120, material: 'wood' },
      { x: 1020, y: 570, w: 24, h: 120, material: 'wood' },
      { x: 920, y: 498, w: 280, h: 24, material: 'stone' },
      { x: 860, y: 436, w: 40, h: 100, material: 'stone' },
      { x: 980, y: 436, w: 40, h: 100, material: 'stone' },
      { x: 920, y: 374, w: 180, h: 24, material: 'stone' },
      { x: 920, y: 322, w: 24, h: 80, material: 'glass' },
      { x: 920, y: 270, w: 100, h: 24, material: 'wood' }
    ],
    pigs: [
      { x: 920, y: 613, type: 'normal' },
      { x: 920, y: 466, type: 'helmet' },
      { x: 870, y: 336, type: 'king' },
      { x: 920, y: 241, type: 'normal' }
    ]
  },

  {
    id: 17,
    name: '关卡 17: 重装地道堡垒',
    description: '低重心重型石头地堡，防御极其稳固，需要多次黑鸟重型爆破。',
    starScores: [39000, 52000, 63000],
    birds: ['black', 'black', 'yellow', 'blue'],
    blocks: [
      { x: 760, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 880, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 1000, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 880, y: 498, w: 300, h: 24, material: 'stone' },
      { x: 820, y: 436, w: 40, h: 100, material: 'stone' },
      { x: 940, y: 436, w: 40, h: 100, material: 'stone' },
      { x: 880, y: 374, w: 200, h: 24, material: 'stone' }
    ],
    pigs: [
      { x: 820, y: 610, type: 'helmet' },
      { x: 940, y: 610, type: 'helmet' },
      { x: 880, y: 460, type: 'king' },
      { x: 880, y: 342, type: 'helmet' }
    ]
  },

  {
    id: 18,
    name: '关卡 18: 螺旋双生塔',
    description: '左右高塔由天桥相连，兼具木材弹性与石质刚性。',
    starScores: [36000, 58000, 70000],
    birds: ['yellow', 'blue', 'black', 'yellow', 'red'],
    blocks: [
      // 左塔 (底层净空 48px，二层头盔猪位于石柱右侧平台上)
      { x: 750, y: 570, w: 32, h: 120, material: 'wood' },
      { x: 830, y: 570, w: 32, h: 120, material: 'wood' },
      { x: 790, y: 498, w: 120, h: 24, material: 'wood' },
      { x: 790, y: 436, w: 24, h: 100, material: 'stone' },
      { x: 790, y: 374, w: 120, h: 24, material: 'wood' },
      // 右塔 (底层净空 56px，头盔猪左右各有 8px 余量)
      { x: 1006, y: 570, w: 32, h: 120, material: 'stone' },
      { x: 1094, y: 570, w: 32, h: 120, material: 'stone' },
      { x: 1050, y: 498, w: 136, h: 24, material: 'stone' },
      { x: 1050, y: 436, w: 24, h: 100, material: 'glass' },
      { x: 1050, y: 374, w: 120, h: 24, material: 'stone' },
      // 跨空天桥 (紧贴双塔顶面 y=362)
      { x: 920, y: 350, w: 340, h: 24, material: 'glass' }
    ],
    pigs: [
      { x: 790, y: 613, type: 'normal' },
      { x: 1050, y: 610, type: 'helmet' },
      { x: 826, y: 466, type: 'helmet' },
      { x: 920, y: 312, type: 'king' }
    ]
  },

  {
    id: 19,
    name: '关卡 19: 诸神之殿',
    description: '四柱式经典神殿格局，多重屋檐与三角冰顶守护猪王。',
    starScores: [41000, 62000, 75000],
    birds: ['black', 'yellow', 'blue', 'black', 'yellow'],
    blocks: [
      { x: 760, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 860, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 960, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 1060, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 910, y: 498, w: 380, h: 24, material: 'stone' },
      { x: 820, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 1000, y: 436, w: 24, h: 100, material: 'wood' },
      { x: 910, y: 374, w: 240, h: 24, material: 'stone' },
      { x: 870, y: 322, w: 24, h: 80, material: 'glass' },
      { x: 950, y: 322, w: 24, h: 80, material: 'glass' },
      { x: 910, y: 270, w: 140, h: 24, material: 'stone' },
      { x: 910, y: 218, w: 24, h: 80, material: 'glass' }
    ],
    pigs: [
      { x: 810, y: 610, type: 'helmet' },
      { x: 1010, y: 610, type: 'helmet' },
      { x: 910, y: 469, type: 'normal' },
      { x: 910, y: 345, type: 'normal' },
      { x: 910, y: 152, type: 'king' }
    ]
  },

  {
    id: 20,
    name: '关卡 20: 猪王终极堡垒',
    description: '20关终极考验：三重石壁、双重木核与双猪王统帅的关底大要塞！',
    starScores: [56000, 82000, 98000],
    birds: ['black', 'yellow', 'blue', 'black', 'yellow', 'red'],
    blocks: [
      // 一层外墙与立柱
      { x: 740, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 860, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 980, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 1100, y: 570, w: 40, h: 120, material: 'stone' },
      { x: 920, y: 498, w: 420, h: 24, material: 'stone' },
      // 二层核心
      { x: 800, y: 436, w: 32, h: 100, material: 'wood' },
      { x: 920, y: 436, w: 32, h: 100, material: 'stone' },
      { x: 1040, y: 436, w: 32, h: 100, material: 'wood' },
      { x: 920, y: 374, w: 300, h: 24, material: 'stone' },
      // 三层木冰结构
      { x: 860, y: 322, w: 24, h: 80, material: 'wood' },
      { x: 980, y: 322, w: 24, h: 80, material: 'wood' },
      { x: 920, y: 270, w: 180, h: 24, material: 'glass' },
      // 四层尖塔
      { x: 920, y: 218, w: 40, h: 80, material: 'stone' },
      { x: 920, y: 166, w: 100, h: 24, material: 'glass' }
    ],
    pigs: [
      { x: 800, y: 610, type: 'helmet' },
      { x: 1040, y: 610, type: 'helmet' },
      { x: 920, y: 604, type: 'king' },
      { x: 860, y: 469, type: 'normal' },
      { x: 980, y: 469, type: 'normal' },
      { x: 870, y: 232, type: 'king' }
    ]
  }
];
