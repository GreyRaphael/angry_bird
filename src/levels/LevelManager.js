import {
  PRESET_LEVELS,
  BIRD_TYPES,
  BLOCK_MATERIALS,
  PIG_TYPES
} from './LevelData.js';

const STORAGE_KEY = 'angry_birds_progress';

const VALID_BIRD_SET = new Set(BIRD_TYPES);
const VALID_MATERIAL_SET = new Set(BLOCK_MATERIALS);
const VALID_PIG_SET = new Set(PIG_TYPES);

const MAX_BLOCKS = 200;
const MAX_PIGS = 50;
const MAX_BIRDS = 20;
const MIN_COORD = -500;
const MAX_COORD = 3000;
const MIN_BLOCK_SIZE = 4;
const MAX_BLOCK_SIZE = 1000;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteInRange(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function sanitizeStars(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(3, Math.max(0, Math.floor(num)));
}

function sanitizeScore(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.floor(num);
}

/**
 * 校验并标准化关卡数据（用于自定义关卡导入、编辑器验证等）
 * - 兼容旧版 `'bomb'` 鸟类型并规范化为 `'black'`
 * - 返回 `{ valid: true, data }` 或 `{ valid: false, error }`
 */
export function validateLevelData(raw) {
  if (!isPlainObject(raw)) {
    return { valid: false, error: 'Level data must be a plain object.' };
  }

  if (!Array.isArray(raw.blocks)) {
    return { valid: false, error: 'Level data "blocks" must be an array.' };
  }
  if (!Array.isArray(raw.pigs)) {
    return { valid: false, error: 'Level data "pigs" must be an array.' };
  }
  if (raw.blocks.length > MAX_BLOCKS) {
    return { valid: false, error: `Too many blocks (max ${MAX_BLOCKS}).` };
  }
  if (raw.pigs.length > MAX_PIGS) {
    return { valid: false, error: `Too many pigs (max ${MAX_PIGS}).` };
  }

  const sanitizedBlocks = [];
  for (let i = 0; i < raw.blocks.length; i++) {
    const b = raw.blocks[i];
    if (!isPlainObject(b)) {
      return { valid: false, error: `blocks[${i}] must be an object.` };
    }
    if (!isFiniteInRange(b.x, MIN_COORD, MAX_COORD) || !isFiniteInRange(b.y, MIN_COORD, MAX_COORD)) {
      return { valid: false, error: `blocks[${i}] has invalid coordinates.` };
    }
    if (!isFiniteInRange(b.w, MIN_BLOCK_SIZE, MAX_BLOCK_SIZE) || !isFiniteInRange(b.h, MIN_BLOCK_SIZE, MAX_BLOCK_SIZE)) {
      return { valid: false, error: `blocks[${i}] dimensions must be in [${MIN_BLOCK_SIZE}, ${MAX_BLOCK_SIZE}].` };
    }
    if (typeof b.material !== 'string' || !VALID_MATERIAL_SET.has(b.material)) {
      return { valid: false, error: `blocks[${i}] has invalid material "${b.material}".` };
    }
    sanitizedBlocks.push({
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
      material: b.material
    });
  }

  const sanitizedPigs = [];
  for (let i = 0; i < raw.pigs.length; i++) {
    const p = raw.pigs[i];
    if (!isPlainObject(p)) {
      return { valid: false, error: `pigs[${i}] must be an object.` };
    }
    if (!isFiniteInRange(p.x, MIN_COORD, MAX_COORD) || !isFiniteInRange(p.y, MIN_COORD, MAX_COORD)) {
      return { valid: false, error: `pigs[${i}] has invalid coordinates.` };
    }
    if (typeof p.type !== 'string' || !VALID_PIG_SET.has(p.type)) {
      return { valid: false, error: `pigs[${i}] has invalid type "${p.type}".` };
    }
    sanitizedPigs.push({
      x: p.x,
      y: p.y,
      type: p.type
    });
  }

  const data = {
    blocks: sanitizedBlocks,
    pigs: sanitizedPigs
  };

  if (raw.birds !== undefined) {
    if (!Array.isArray(raw.birds) || raw.birds.length === 0 || raw.birds.length > MAX_BIRDS) {
      return { valid: false, error: `Level data "birds" must be a non-empty array (max ${MAX_BIRDS}).` };
    }
    const sanitizedBirds = [];
    for (let i = 0; i < raw.birds.length; i++) {
      const rawType = raw.birds[i];
      if (typeof rawType !== 'string') {
        return { valid: false, error: `birds[${i}] must be a string.` };
      }
      const normalized = rawType === 'bomb' ? 'black' : rawType;
      if (!VALID_BIRD_SET.has(normalized)) {
        return { valid: false, error: `birds[${i}] has invalid bird type "${rawType}".` };
      }
      sanitizedBirds.push(normalized);
    }
    data.birds = sanitizedBirds;
  }

  if (raw.starScores !== undefined) {
    if (!Array.isArray(raw.starScores) || raw.starScores.length !== 3) {
      return { valid: false, error: 'Level data "starScores" must be a 3-element array.' };
    }
    const [s1, s2, s3] = raw.starScores;
    if (
      typeof s1 !== 'number' || !Number.isFinite(s1) ||
      typeof s2 !== 'number' || !Number.isFinite(s2) ||
      typeof s3 !== 'number' || !Number.isFinite(s3) ||
      !(s1 > 0 && s1 < s2 && s2 < s3)
    ) {
      return { valid: false, error: 'Level data "starScores" must be 3 strictly increasing positive numbers.' };
    }
    data.starScores = [s1, s2, s3];
  }

  if (raw.id !== undefined) {
    if (typeof raw.id === 'number' && Number.isFinite(raw.id)) {
      data.id = raw.id;
    } else if (typeof raw.id === 'string' && raw.id.length > 0) {
      data.id = raw.id;
    }
  }
  if (typeof raw.name === 'string') {
    data.name = raw.name;
  }
  if (typeof raw.description === 'string') {
    data.description = raw.description;
  }

  return { valid: true, data };
}

/**
 * LevelManager - 管理关卡索引、星星记录与本地存储
 */
export class LevelManager {
  constructor() {
    this.currentLevelIndex = 0;
    this.levels = PRESET_LEVELS;
    this._validLevelIds = new Set(this.levels.map(lvl => lvl.id));
    this.progress = this.loadProgress();
  }

  _createDefaultProgress() {
    const defaultProgress = {};
    this.levels.forEach(lvl => {
      defaultProgress[lvl.id] = { stars: 0, highScore: 0 };
    });
    return defaultProgress;
  }

  loadProgress() {
    const merged = this._createDefaultProgress();
    if (typeof localStorage === 'undefined') {
      return merged;
    }

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === null) {
        return merged;
      }

      const parsed = JSON.parse(saved);
      if (!isPlainObject(parsed)) {
        try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
        console.warn('Corrupted progress shape in localStorage, reset.');
        return merged;
      }

      this.levels.forEach(lvl => {
        if (Object.prototype.hasOwnProperty.call(parsed, lvl.id)) {
          const entry = parsed[lvl.id];
          if (isPlainObject(entry)) {
            merged[lvl.id] = {
              stars: sanitizeStars(entry.stars),
              highScore: sanitizeScore(entry.highScore)
            };
          }
        }
      });
      return merged;
    } catch (e) {
      // 数据损坏时主动清除，防止下次加载仍失败
      try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
      console.warn('Could not read progress from localStorage, reset.', e);
      return merged;
    }
  }

  saveProgress(levelId, stars, score) {
    if (levelId === 'custom' || !this._validLevelIds.has(levelId)) {
      return false;
    }

    if (!isPlainObject(this.progress[levelId])) {
      this.progress[levelId] = { stars: 0, highScore: 0 };
    }

    const safeStars = sanitizeStars(stars);
    const safeScore = sanitizeScore(score);
    const currentData = this.progress[levelId];
    currentData.stars = Math.max(sanitizeStars(currentData.stars), safeStars);
    currentData.highScore = Math.max(sanitizeScore(currentData.highScore), safeScore);

    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
      } catch (e) {
        console.warn('Could not save progress to localStorage', e);
      }
    }
    return true;
  }

  getProgress(levelId) {
    const entry = this.progress[levelId];
    if (!isPlainObject(entry)) {
      return { stars: 0, highScore: 0 };
    }
    return {
      stars: sanitizeStars(entry.stars),
      highScore: sanitizeScore(entry.highScore)
    };
  }

  getAllLevelsWithProgress() {
    return this.levels.map(lvl => ({
      ...lvl,
      progress: this.getProgress(lvl.id)
    }));
  }

  getLevel(index) {
    if (Number.isInteger(index) && index >= 0 && index < this.levels.length) {
      return this.levels[index];
    }
    return null;
  }

  getCurrentLevel() {
    return this.levels[this.currentLevelIndex];
  }

  setLevel(index) {
    if (Number.isInteger(index) && index >= 0 && index < this.levels.length) {
      this.currentLevelIndex = index;
      return true;
    }
    return false;
  }

  hasNextLevel() {
    return this.currentLevelIndex + 1 < this.levels.length;
  }

  nextLevel() {
    if (this.hasNextLevel()) {
      this.currentLevelIndex++;
      return this.getCurrentLevel();
    }
    return null;
  }
}
