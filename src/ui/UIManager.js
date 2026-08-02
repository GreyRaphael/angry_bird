import confetti from 'canvas-confetti';

/**
 * UIManager - 界面 HUD、Modal 弹窗与胜利/失败动画
 */
export class UIManager {
  constructor(gameApp) {
    this.gameApp = gameApp;
    this.setupEventListeners();
  }

  setupEventListeners() {
    // 主菜单 Play 按钮
    document.getElementById('btn-start-game').addEventListener('click', () => {
      this.gameApp.sound.playClick();
      this.hideModal('main-menu-modal');
      this.showModal('level-select-modal');
      this.renderLevelSelectGrid();
    });

    // 主菜单 打开关卡编辑器
    document.getElementById('btn-open-editor').addEventListener('click', () => {
      this.gameApp.sound.playClick();
      this.hideModal('main-menu-modal');
      this.gameApp.startEditorMode();
    });

    // HUD 按钮绑定
    document.getElementById('btn-menu').addEventListener('click', () => {
      this.gameApp.sound.playClick();
      this.showModal('level-select-modal');
      this.renderLevelSelectGrid();
    });

    document.getElementById('btn-restart').addEventListener('click', () => {
      this.gameApp.sound.playClick();
      this.gameApp.restartCurrentLevel();
    });

    document.getElementById('btn-sound').addEventListener('click', () => {
      const muted = this.gameApp.sound.toggleMute();
      document.getElementById('sound-icon-on').classList.toggle('hidden', muted);
      document.getElementById('sound-icon-off').classList.toggle('hidden', !muted);
    });

    document.getElementById('btn-editor-toggle').addEventListener('click', () => {
      this.gameApp.sound.playClick();
      this.gameApp.startEditorMode();
    });

    document.getElementById('btn-editor-exit').addEventListener('click', () => {
      this.gameApp.sound.playClick();
      this.gameApp.exitEditorMode();
      this.showModal('main-menu-modal');
    });

    document.getElementById('btn-back-menu').addEventListener('click', () => {
      this.gameApp.sound.playClick();
      this.hideModal('level-select-modal');
      this.showModal('main-menu-modal');
    });

    // 结算界面按钮
    document.getElementById('btn-result-restart').addEventListener('click', () => {
      this.gameApp.sound.playClick();
      this.hideModal('game-over-modal');
      this.gameApp.restartCurrentLevel();
    });

    document.getElementById('btn-result-levels').addEventListener('click', () => {
      this.gameApp.sound.playClick();
      this.hideModal('game-over-modal');
      this.showModal('level-select-modal');
      this.renderLevelSelectGrid();
    });

    document.getElementById('btn-result-next').addEventListener('click', () => {
      this.gameApp.sound.playClick();
      this.hideModal('game-over-modal');
      this.gameApp.loadNextLevel();
    });
  }

  updateHUD(levelName, score) {
    document.getElementById('hud-level-name').innerText = levelName;
    document.getElementById('hud-score').innerText = String(score).padStart(6, '0');
  }

  showModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  hideModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  renderLevelSelectGrid() {
    const container = document.getElementById('level-grid-container');
    container.innerHTML = '';

    const levels = this.gameApp.levelManager.levels;
    const progress = this.gameApp.levelManager.progress;

    levels.forEach((lvl, idx) => {
      const lvlData = progress[lvl.id] || { stars: 0, highScore: 0 };
      const card = document.createElement('div');
      card.className = 'level-card-btn';
      
      let starsHtml = '★★★';
      card.innerHTML = `
        <div class="level-num">${lvl.id}</div>
        <div class="level-name-sub">${lvl.name}</div>
        <div class="level-stars ${lvlData.stars > 0 ? 'active-1' : ''}">${lvlData.stars > 0 ? '★'.repeat(lvlData.stars) + '☆'.repeat(3 - lvlData.stars) : '☆☆☆'}</div>
      `;

      card.addEventListener('click', () => {
        this.gameApp.sound.playClick();
        this.hideModal('level-select-modal');
        this.gameApp.loadLevel(idx);
      });

      container.appendChild(card);
    });
  }

  showGameOver(isVictory, pigScore, birdBonus, totalScore, stars = 0) {
    const resultTitle = document.getElementById('result-title');
    const starsContainer = document.getElementById('result-stars');

    document.getElementById('stat-pig-score').innerText = pigScore;
    document.getElementById('stat-bird-bonus').innerText = birdBonus;
    document.getElementById('stat-total-score').innerText = totalScore;

    if (isVictory) {
      resultTitle.innerText = "🎉 关卡胜利！";
      resultTitle.style.color = "#10b981";

      // 渲染获得星级
      starsContainer.querySelectorAll('.star-icon').forEach((star, idx) => {
        if (idx < stars) {
          setTimeout(() => {
            star.classList.add('active');
          }, (idx + 1) * 300);
        } else {
          star.classList.remove('active');
        }
      });

      // 触发通关彩带粒子
      try {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (e) {}

      this.gameApp.sound.playVictory();
    } else {
      resultTitle.innerText = "💥 关卡失败";
      resultTitle.style.color = "#ef4444";
      starsContainer.querySelectorAll('.star-icon').forEach(star => star.classList.remove('active'));
    }

    this.showModal('game-over-modal');
  }
}
