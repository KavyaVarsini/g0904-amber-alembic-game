'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Physics = require('../js/physics.js');
const GravitySystem = require('../js/gravity.js');
const VaporSystem = require('../js/vapor.js');
const FlaskSystem = require('../js/flasks.js');
const ResinSystem = require('../js/resin.js');
const AlembicSystem = require('../js/alembic.js');
const LEVELS = require('../js/levels.js');
const AmberAlembicGame = require('../js/game.js');

function createMockCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    save: noop,
    restore: noop,
    clearRect: noop,
    fillRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    bezierCurveTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    setLineDash: noop,
    fillText: noop,
    measureText: (txt) => ({ width: String(txt).length * 6.5 }),
    createRadialGradient: () => grad,
    createLinearGradient: () => grad
  };
}

test('index.html references valid scripts and contains every HUD/UI element ID used by ui.js', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const requiredIds = [
    'screen-menu', 'screen-levels', 'screen-howto', 'screen-settings', 'screen-game',
    'overlay-pause', 'overlay-victory', 'overlay-gameover',
    'level-grid', 'game-canvas', 'mobile-controls',
    'hud-level', 'hud-gravity-arrow', 'hud-gravity-label', 'hud-action-text', 'hud-action-pips',
    'hud-flow-status', 'hud-progress-bar', 'hud-progress-text', 'hud-flasks', 'hud-resin-status',
    'hud-timer-wrap', 'hud-timer', 'hud-selected-node', 'hud-toast',
    'vic-title', 'vic-subtitle', 'vic-elixirs', 'vic-temp', 'vic-purity', 'vic-time', 'vic-score',
    'btn-next-level', 'btn-vic-replay', 'btn-vic-levels',
    'go-reason', 'go-details', 'btn-go-retry', 'btn-go-levels',
    'btn-play', 'btn-levels', 'btn-howto', 'btn-settings',
    'setting-sound', 'setting-volume', 'setting-volume-val', 'btn-reset-progress',
    'btn-fullscreen', 'btn-pause', 'btn-resume', 'btn-restart', 'btn-pause-restart', 'btn-pause-levels'
  ];

  for (const id of requiredIds) {
    assert.ok(html.includes(`id="${id}"`), `Missing element id="${id}" in index.html`);
  }

  const scriptMatches = [...html.matchAll(/src="([^"]+\.js)"/g)].map((m) => m[1]);
  assert.ok(scriptMatches.length >= 11);
  for (const rel of scriptMatches) {
    const full = path.join(__dirname, '..', rel);
    assert.ok(fs.existsSync(full), `Missing script referenced in index.html: ${rel}`);
  }
});

test('Canvas 2D render() executes cleanly without errors across all 5 levels', () => {
  const mockCanvas = {
    width: 1000,
    height: 620,
    style: {},
    getContext: () => createMockCtx()
  };

  const game = new AmberAlembicGame({
    Physics,
    GravitySystem,
    VaporSystem,
    FlaskSystem,
    ResinSystem,
    AlembicSystem,
    levels: LEVELS,
    audio: null,
    ui: null,
    canvas: mockCanvas
  });

  for (const lvl of LEVELS) {
    game.loadLevel(lvl.id);
    for (let i = 0; i < 120; i++) {
      game.update(1 / 60);
      game.render();
    }
  }
});
