import { GameApp } from './core/GameApp.js';

window.addEventListener('DOMContentLoaded', () => {
  const app = new GameApp();
  window.gameApp = app;
  app.start();
});
