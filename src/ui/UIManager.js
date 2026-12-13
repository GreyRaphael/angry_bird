/**
 * UIManager - 界面 HUD、Modal 弹窗、非阻塞 Toast 通知与胜利/失败动画
 * 懒加载 canvas-confetti，支持 AbortController 完整事件清理与键盘无障碍操作。
 */
export class UIManager {
  constructor(gameApp) {
    this.gameApp = gameApp;
    this._abortController = new AbortController();
    this._starTimers = [];
    this._toastTimers = new Set();
    this._editorReturnToMenu = false;
    this._tipDismissed = false;

    this.setupEventListeners();
  }

  _bindClick(id, handler) {
    const el = document.getElementById(id);
    if (!el) return null;
    el.addEventListener('click', handler, { signal: this._abortController.signal });
    return el;
  }

  setupEventListeners() {
    const signal = this._abortController.signal;

    // 主菜单 Play 按钮
    this._bindClick('btn-start-game', () => {
      this.gameApp.sound?.playClick?.();
      this.hideModal('main-menu-modal');
      this.showModal('level-select-modal');
      this.renderLevelSelectGrid();
    });

    // 主菜单 打开关卡编辑器
    this._bindClick('btn-open-editor', () => {
      this.gameApp.sound?.playClick?.();
      this._editorReturnToMenu = true;
      this.hideModal('main-menu-modal');
      this.gameApp.startEditorMode();
    });

    // HUD 按钮绑定
    this._bindClick('btn-menu', () => {
      this.gameApp.sound?.playClick?.();
      this.hideModal('game-over-modal');
      this.showModal('level-select-modal');
      this.renderLevelSelectGrid();
    });

    this._bindClick('btn-restart', () => {
      this.gameApp.sound?.playClick?.();
      this.gameApp.restartCurrentLevel();
    });

    this._bindClick('btn-sound', () => {
      const muted = Boolean(this.gameApp.sound?.toggleMute?.());
      const iconOn = document.getElementById('sound-icon-on');
      const iconOff = document.getElementById('sound-icon-off');
      const btnSound = document.getElementById('btn-sound');
      if (iconOn) iconOn.classList.toggle('hidden', muted);
      if (iconOff) iconOff.classList.toggle('hidden', !muted);
      if (btnSound) btnSound.setAttribute('aria-pressed', String(muted));
    });

    this._bindClick('btn-editor-toggle', () => {
      this.gameApp.sound?.playClick?.();
      this._editorReturnToMenu = false;
      this.gameApp.startEditorMode();
    });

    this._bindClick('btn-editor-exit', () => {
      this.gameApp.sound?.playClick?.();
      this._exitEditorToOrigin();
    });

    this._bindClick('btn-back-menu', () => {
      this.gameApp.sound?.playClick?.();
      this.hideModal('level-select-modal');
      this.showModal('main-menu-modal');
    });

    // 结算界面按钮
    this._bindClick('btn-result-restart', () => {
      this.gameApp.sound?.playClick?.();
      this.hideModal('game-over-modal');
      this.gameApp.restartCurrentLevel();
    });

    this._bindClick('btn-result-levels', () => {
      this.gameApp.sound?.playClick?.();
      this.hideModal('game-over-modal');
      this.showModal('level-select-modal');
      this.renderLevelSelectGrid();
    });

    this._bindClick('btn-result-next', () => {
      this.gameApp.sound?.playClick?.();
      this.hideModal('game-over-modal');
      this.gameApp.loadNextLevel();
    });

    // 操作提示条手动关闭
    this._bindClick('btn-tip-dismiss', () => {
      this.dismissTipBanner();
    });

    // 关卡选择网格事件委托（避免重复渲染累积监听器）
    const levelGrid = document.getElementById('level-grid-container');
    if (levelGrid) {
      levelGrid.addEventListener('click', (e) => {
        const card = e.target?.closest?.('.level-card-btn');
        if (!card || !levelGrid.contains(card)) return;
        const idx = Number(card.dataset.levelIndex);
        if (!Number.isInteger(idx)) return;
        this.gameApp.sound?.playClick?.();
        this.hideModal('level-select-modal');
        this.gameApp.loadLevel(idx);
      }, { signal });
    }

    // 首次发射后自动隐藏底部操作提示条
    window.addEventListener('pointerup', () => {
      if (!this._tipDismissed && this.gameApp.state === 'settling') {
        this.dismissTipBanner();
      }
    }, { signal });

    // Escape 键关闭可关闭弹窗或退出编辑器
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;

      const levelSelectModal = document.getElementById('level-select-modal');
      if (levelSelectModal && !levelSelectModal.classList.contains('hidden')) {
        e.preventDefault();
        this.hideModal('level-select-modal');
        if (this.gameApp.state === 'menu') {
          this.showModal('main-menu-modal');
        }
        return;
      }

      if (this.gameApp.editor?.active) {
        e.preventDefault();
        this._exitEditorToOrigin();
      }
    }, { signal });
  }

  _exitEditorToOrigin() {
    this.gameApp.exitEditorMode();
    if (this._editorReturnToMenu) {
      this._editorReturnToMenu = false;
      this.showModal('main-menu-modal');
    }
  }

  dismissTipBanner() {
    this._tipDismissed = true;
    const banner = document.getElementById('game-tip-banner');
    if (banner) {
      banner.classList.add('hidden');
    }
  }

  updateHUD(levelName, score) {
    const levelEl = document.getElementById('hud-level-name');
    const scoreEl = document.getElementById('hud-score');
    if (levelEl) {
      levelEl.textContent = String(levelName ?? '');
    }
    if (scoreEl) {
      const safeScore = Number.isFinite(Number(score)) ? Math.max(0, Math.floor(Number(score))) : 0;
      scoreEl.textContent = String(safeScore).padStart(6, '0');
    }
  }

  _clearStarTimers() {
    for (let i = 0; i < this._starTimers.length; i++) {
      clearTimeout(this._starTimers[i]);
    }
    this._starTimers = [];
  }

  _resetStars() {
    const starsContainer = document.getElementById('result-stars');
    if (!starsContainer) return;
    starsContainer.querySelectorAll('.star-icon').forEach((star) => {
      star.classList.remove('active');
    });
  }

  showModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  hideModal(id) {
    if (id === 'game-over-modal') {
      this._clearStarTimers();
      this._resetStars();
    }
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  /**
   * 非阻塞 Toast 提示
   * @param {string} message
   * @param {'info'|'success'|'warning'|'error'} [type='info']
   * @param {number} [duration=3000]
   */
  showToast(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    // 限制同屏最多 4 条通知，避免堆叠溢出
    while (container.children.length >= 4) {
      container.firstElementChild?.remove();
    }

    const validType = type === 'success' || type === 'warning' || type === 'error' ? type : 'info';
    const toast = document.createElement('div');
    toast.className = `toast toast-${validType}`;
    toast.textContent = String(message ?? '');
    container.appendChild(toast);

    const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 3000;
    const hideTimer = setTimeout(() => {
      this._toastTimers.delete(hideTimer);
      toast.classList.add('toast-leaving');
      const removeTimer = setTimeout(() => {
        this._toastTimers.delete(removeTimer);
        toast.remove();
      }, 260);
      this._toastTimers.add(removeTimer);
    }, safeDuration);
    this._toastTimers.add(hideTimer);
  }

  renderLevelSelectGrid() {
    const container = document.getElementById('level-grid-container');
    if (!container) return;
    container.replaceChildren();

    const levelManager = this.gameApp.levelManager;
    const levels = Array.isArray(levelManager?.levels) ? levelManager.levels : [];
    const fragment = document.createDocumentFragment();

    levels.forEach((lvl, idx) => {
      const rawProgress = typeof levelManager.getProgress === 'function'
        ? levelManager.getProgress(lvl.id)
        : (levelManager.progress?.[lvl.id] || { stars: 0, highScore: 0 });

      const stars = Math.max(0, Math.min(3, Math.floor(Number(rawProgress?.stars) || 0)));
      const highScore = Math.max(0, Math.floor(Number(rawProgress?.highScore) || 0));

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'level-card-btn';
      card.dataset.levelIndex = String(idx);
      card.setAttribute(
        'aria-label',
        `选择${lvl.name ?? `关卡 ${lvl.id}`}，已获 ${stars} 星${highScore > 0 ? `，最高分 ${highScore}` : ''}`
      );

      const numEl = document.createElement('div');
      numEl.className = 'level-num';
      numEl.textContent = String(lvl.id ?? idx + 1);

      const nameEl = document.createElement('div');
      nameEl.className = 'level-name-sub';
      nameEl.textContent = String(lvl.name ?? '');

      const starsEl = document.createElement('div');
      starsEl.className = stars > 0 ? 'level-stars active-1' : 'level-stars';
      starsEl.setAttribute('aria-hidden', 'true');
      starsEl.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);

      card.append(numEl, nameEl, starsEl);

      if (highScore > 0) {
        const highScoreEl = document.createElement('div');
        highScoreEl.className = 'level-highscore';
        highScoreEl.textContent = `BEST ${highScore}`;
        card.appendChild(highScoreEl);
      }

      fragment.appendChild(card);
    });

    container.appendChild(fragment);
  }

  showGameOver(isVictory, pigScore = 0, birdBonus = 0, totalScore = 0, stars = 0, blockScore = 0) {
    // 清理上一次未完成的星级定时动画并重置状态，防止竞态串台
    this._clearStarTimers();
    this._resetStars();

    const resultTitle = document.getElementById('result-title');
    const starsContainer = document.getElementById('result-stars');
    const pigScoreEl = document.getElementById('stat-pig-score');
    const blockScoreEl = document.getElementById('stat-block-score');
    const birdBonusEl = document.getElementById('stat-bird-bonus');
    const totalScoreEl = document.getElementById('stat-total-score');
    const nextBtn = document.getElementById('btn-result-next');

    const safePigScore = Math.max(0, Math.floor(Number(pigScore) || 0));
    const safeBlockScore = Math.max(0, Math.floor(Number(blockScore) || 0));
    const safeBirdBonus = Math.max(0, Math.floor(Number(birdBonus) || 0));
    const safeTotalScore = Math.max(0, Math.floor(Number(totalScore) || 0));
    const safeStars = Math.max(0, Math.min(3, Math.floor(Number(stars) || 0)));

    if (pigScoreEl) pigScoreEl.textContent = String(safePigScore);
    if (blockScoreEl) blockScoreEl.textContent = String(safeBlockScore);
    if (birdBonusEl) birdBonusEl.textContent = String(safeBirdBonus);
    if (totalScoreEl) totalScoreEl.textContent = String(safeTotalScore);

    // 仅在非自定义关卡胜利且存在下一关时显示“下一关”按钮
    const hasNext = Boolean(
      isVictory &&
      !this.gameApp.isCustomLevel &&
      this.gameApp.levelManager?.hasNextLevel?.()
    );
    if (nextBtn) {
      nextBtn.classList.toggle('hidden', !hasNext);
    }

    if (isVictory) {
      if (resultTitle) {
        resultTitle.textContent = '🎉 关卡胜利！';
        resultTitle.style.color = '#10b981';
      }

      if (starsContainer) {
        const starEls = starsContainer.querySelectorAll('.star-icon');
        starEls.forEach((star, idx) => {
          if (idx < safeStars) {
            const timerId = setTimeout(() => {
              star.classList.add('active');
            }, (idx + 1) * 300);
            this._starTimers.push(timerId);
          }
        });
      }

      // 按需懒加载 canvas-confetti，不阻塞首屏包体
      import('canvas-confetti')
        .then((mod) => {
          const confetti = mod?.default || mod;
          if (typeof confetti === 'function') {
            confetti({
              particleCount: 100,
              spread: 70,
              origin: { y: 0.6 },
              zIndex: 200
            });
          }
        })
        .catch((err) => {
          console.warn('Failed to load canvas-confetti:', err);
        });

      this.gameApp.sound?.playVictory?.();
    } else {
      if (resultTitle) {
        resultTitle.textContent = '💥 关卡失败';
        resultTitle.style.color = '#ef4444';
      }
      // GameApp.triggerLevelDefeat() 在进入 'ended' 状态时已播放失败音效，避免重复叠加；
      // 若外部直接调用 showGameOver(false, ...) 则在此兜底播放。
      if (this.gameApp?.state !== 'ended') {
        this.gameApp.sound?.playDefeat?.();
      }
    }

    this.showModal('game-over-modal');
  }

  destroy() {
    this._clearStarTimers();
    this._toastTimers.forEach((timerId) => clearTimeout(timerId));
    this._toastTimers.clear();
    this._abortController.abort();
  }
}
