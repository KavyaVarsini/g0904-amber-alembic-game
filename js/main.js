/**
 * main.js - Application entry point wiring Canvas, Audio, UI, and Keyboard/Mouse controls.
 */
(function () {
  'use strict';

  const AA = window.AmberAlembic;
  if (!AA) return;

  const canvas = document.getElementById('game-canvas');
  const audio = new AA.AudioEngine();
  const ui = new AA.UIManager(AA.LEVELS, audio);

  const game = new AA.AmberAlembicGame({
    Physics: AA.Physics,
    GravitySystem: AA.GravitySystem,
    VaporSystem: AA.VaporSystem,
    FlaskSystem: AA.FlaskSystem,
    ResinSystem: AA.ResinSystem,
    AlembicSystem: AA.AlembicSystem,
    levels: AA.LEVELS,
    audio,
    ui,
    canvas
  });

  // Expose for debugging & browser verification
  window.__amberGame = game;

  ui.bindCallbacks({
    onStartLevel: (levelId) => {
      game.loadLevel(levelId);
      game.startLoop();
    },
    onTogglePause: () => {
      game.togglePause();
    },
    onRestart: () => {
      game.restartLevel();
      game.startLoop();
    },
    onNextLevel: () => {
      if (game.currentLevel && game.currentLevel.id < AA.LEVELS.length) {
        game.loadLevel(game.currentLevel.id + 1);
        game.startLoop();
      }
    },
    onExitToMenu: () => {
      game.stopLoop();
      game.status = 'idle';
    }
  });

  function toWorldCoords(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  if (canvas) {
    canvas.addEventListener('click', (e) => {
      const pt = toWorldCoords(e);
      game.handleCanvasClick(pt.x, pt.y);
    });

    canvas.addEventListener('mousemove', (e) => {
      const pt = toWorldCoords(e);
      game.handleCanvasMove(pt.x, pt.y);
    });
  }

  window.addEventListener('keydown', (e) => {
    if (ui.currentScreen !== 'game') return;

    const key = e.key.toLowerCase();
    if (key === 'escape') {
      e.preventDefault();
      if (game.status === 'playing' || game.status === 'paused') {
        game.togglePause();
      }
      return;
    }

    if (key === 'r') {
      e.preventDefault();
      game.restartLevel();
      game.startLoop();
      return;
    }

    if (game.status !== 'playing') return;

    if (key === 'arrowright' || key === 'arrowdown' || key === 'd' || key === 's') {
      e.preventDefault();
      const sel = game.alembic.cycleSelection(1);
      if (sel) ui.showToast(`Selected: ${sel.name}`);
      game.syncHUD();
    } else if (key === 'arrowleft' || key === 'arrowup' || key === 'a' || key === 'w') {
      e.preventDefault();
      const sel = game.alembic.cycleSelection(-1);
      if (sel) ui.showToast(`Selected: ${sel.name}`);
      game.syncHUD();
    } else if (key === ' ' || key === 'e') {
      e.preventDefault();
      audio.init();
      const sel = game.alembic.getSelectedNode();
      if (sel) {
        game.triggerNode(sel);
      }
    }
  });
})();
