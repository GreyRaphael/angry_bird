import { PRESET_LEVELS } from './LevelData.js';

/**
 * LevelManager - 管理关卡关卡索引、星星解锁记录与本地存储
 */
export class LevelManager {
  constructor() {
    this.currentLevelIndex = 0;
    this.levels = PRESET_LEVELS;
    this.progress = this.loadProgress();
  }

  loadProgress() {
    try {
      const saved = localStorage.getItem('angry_birds_progress');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      // 数据损坏时主动清除，防止下次加载仍失败
      try { localStorage.removeItem('angry_birds_progress'); } catch (_) {}
      console.warn("Could not read progress from localStorage, reset.", e);
    }
    // 从关卡数据动态生成默认进度（新增关卡时无需手动更新此处）
    const defaultProgress = {};
    this.levels.forEach(lvl => {
      defaultProgress[lvl.id] = { stars: 0, highScore: 0 };
    });
    return defaultProgress;
  }

  saveProgress(levelId, stars, score) {
    if (!this.progress[levelId]) {
      this.progress[levelId] = { stars: 0, highScore: 0 };
    }
    const currentData = this.progress[levelId];
    currentData.stars = Math.max(currentData.stars, stars);
    currentData.highScore = Math.max(currentData.highScore, score);

    try {
      localStorage.setItem('angry_birds_progress', JSON.stringify(this.progress));
    } catch (e) {
      console.warn("Could not save progress to localStorage", e);
    }
  }

  getCurrentLevel() {
    return this.levels[this.currentLevelIndex];
  }

  setLevel(index) {
    if (index >= 0 && index < this.levels.length) {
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
