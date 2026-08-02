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
      console.warn("Could not read progress from localStorage", e);
    }
    return {
      1: { stars: 0, highScore: 0 },
      2: { stars: 0, highScore: 0 },
      3: { stars: 0, highScore: 0 }
    };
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
