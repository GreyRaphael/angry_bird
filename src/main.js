import { GameApp } from './core/GameApp.js';

function bootstrap() {
  if (window.gameApp) return;
  const app = new GameApp();
  window.gameApp = app;
  app.start();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
