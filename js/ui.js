/**
 * ui.js - Menu screens, level progression persistence, and live HUD updates for Amber Alembic.
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'g0904_amber_alembic_save_v1';

  class UIManager {
    constructor(levels, audio) {
      this.levels = levels || [];
      this.audio = audio;
      this.progress = this.loadProgress();
      this.callbacks = {};
      this.currentScreen = 'menu';
    }

    getDefaultProgress() {
      return {
        unlockedLevel: 1,
        completed: {}, // { [levelId]: { bestScore, bestPurity, bestTime } }
        soundEnabled: true,
        volume: 0.6
      };
    }

    loadProgress() {
      try {
        if (typeof localStorage === 'undefined') return this.getDefaultProgress();
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return this.getDefaultProgress();
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: Math.max(1, Math.min(this.levels.length || 5, parsed.unlockedLevel || 1)),
          completed: parsed.completed || {},
          soundEnabled: parsed.soundEnabled !== undefined ? parsed.soundEnabled : true,
          volume: parsed.volume !== undefined ? parsed.volume : 0.6
        };
      } catch (err) {
        return this.getDefaultProgress();
      }
    }

    saveProgress() {
      try {
        if (typeof localStorage === 'undefined') return;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
      } catch (err) {
        // Ignore storage quota / privacy mode errors
      }
    }

    recordLevelCompletion(levelId, stats) {
      const prev = this.progress.completed[levelId];
      const bestScore = prev ? Math.max(prev.bestScore, stats.score) : stats.score;
      const bestPurity = prev ? Math.max(prev.bestPurity, stats.purity) : stats.purity;
      const bestTime = prev ? Math.min(prev.bestTime, stats.time) : stats.time;

      this.progress.completed[levelId] = { bestScore, bestPurity, bestTime };
      if (levelId >= this.progress.unlockedLevel && levelId < this.levels.length) {
        this.progress.unlockedLevel = levelId + 1;
      }
      this.saveProgress();
    }

    resetProgress() {
      this.progress = this.getDefaultProgress();
      this.saveProgress();
      if (this.audio) {
        this.audio.setEnabled(this.progress.soundEnabled);
        this.audio.setVolume(this.progress.volume);
      }
    }

    bindCallbacks(cbs) {
      this.callbacks = cbs || {};
      this.setupDOM();
    }

    setupDOM() {
      if (typeof document === 'undefined') return;

      this.els = {
        screens: {
          menu: document.getElementById('screen-menu'),
          levels: document.getElementById('screen-levels'),
          howto: document.getElementById('screen-howto'),
          settings: document.getElementById('screen-settings'),
          game: document.getElementById('screen-game')
        },
        overlays: {
          pause: document.getElementById('overlay-pause'),
          victory: document.getElementById('overlay-victory'),
          gameover: document.getElementById('overlay-gameover')
        },
        levelGrid: document.getElementById('level-grid'),
        // HUD elements
        hudLevel: document.getElementById('hud-level'),
        hudGravityArrow: document.getElementById('hud-gravity-arrow'),
        hudGravityLabel: document.getElementById('hud-gravity-label'),
        hudActionText: document.getElementById('hud-action-text'),
        hudActionPips: document.getElementById('hud-action-pips'),
        hudFlowStatus: document.getElementById('hud-flow-status'),
        hudProgressBar: document.getElementById('hud-progress-bar'),
        hudProgressText: document.getElementById('hud-progress-text'),
        hudFlasks: document.getElementById('hud-flasks'),
        hudResinStatus: document.getElementById('hud-resin-status'),
        hudTimerWrap: document.getElementById('hud-timer-wrap'),
        hudTimer: document.getElementById('hud-timer'),
        hudSelectedNode: document.getElementById('hud-selected-node'),
        hudToast: document.getElementById('hud-toast'),
        mobileControls: document.getElementById('mobile-controls'),
        btnFullscreen: document.getElementById('btn-fullscreen'),
        // Victory fields
        vicTitle: document.getElementById('vic-title'),
        vicSubtitle: document.getElementById('vic-subtitle'),
        vicElixirs: document.getElementById('vic-elixirs'),
        vicTemp: document.getElementById('vic-temp'),
        vicPurity: document.getElementById('vic-purity'),
        vicTime: document.getElementById('vic-time'),
        vicScore: document.getElementById('vic-score'),
        btnNextLevel: document.getElementById('btn-next-level'),
        // Game Over fields
        goReason: document.getElementById('go-reason'),
        goDetails: document.getElementById('go-details'),
        // Settings / Audio
        soundToggleBtns: document.querySelectorAll('.js-sound-toggle'),
        settingSound: document.getElementById('setting-sound'),
        settingVolume: document.getElementById('setting-volume'),
        settingVolumeVal: document.getElementById('setting-volume-val')
      };

      // Menu buttons
      this.on('btn-play', () => {
        if (this.audio) this.audio.init();
        const nextId = Math.min(this.progress.unlockedLevel, this.levels.length);
        if (this.callbacks.onStartLevel) this.callbacks.onStartLevel(nextId);
      });
      this.on('btn-levels', () => this.showScreen('levels'));
      this.on('btn-howto', () => this.showScreen('howto'));
      this.on('btn-settings', () => this.showScreen('settings'));

      document.querySelectorAll('.js-back-menu').forEach((btn) => {
        btn.addEventListener('click', () => this.showScreen('menu'));
      });

      // Sound toggles
      if (this.audio) {
        this.audio.setEnabled(this.progress.soundEnabled);
        this.audio.setVolume(this.progress.volume);
      }
      this.syncAudioUI();

      this.els.soundToggleBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.audio) this.audio.init();
          this.progress.soundEnabled = !this.progress.soundEnabled;
          if (this.audio) this.audio.setEnabled(this.progress.soundEnabled);
          this.saveProgress();
          this.syncAudioUI();
        });
      });

      if (this.els.settingSound) {
        this.els.settingSound.addEventListener('change', (e) => {
          this.progress.soundEnabled = e.target.checked;
          if (this.audio) this.audio.setEnabled(this.progress.soundEnabled);
          this.saveProgress();
          this.syncAudioUI();
        });
      }

      if (this.els.settingVolume) {
        this.els.settingVolume.addEventListener('input', (e) => {
          const v = parseFloat(e.target.value);
          this.progress.volume = v;
          if (this.audio) this.audio.setVolume(v);
          this.saveProgress();
          this.syncAudioUI();
        });
      }

      this.on('btn-reset-progress', () => {
        this.resetProgress();
        this.renderLevelSelect();
        this.syncAudioUI();
      });

      // HUD & Overlay buttons
      this.on('btn-pause', () => this.callbacks.onTogglePause && this.callbacks.onTogglePause());
      this.on('btn-resume', () => this.callbacks.onTogglePause && this.callbacks.onTogglePause());
      this.on('btn-restart', () => this.callbacks.onRestart && this.callbacks.onRestart());
      this.on('btn-fullscreen', () => this.toggleFullscreen());
      this.on('btn-pause-restart', () => this.callbacks.onRestart && this.callbacks.onRestart());
      this.on('btn-pause-levels', () => {
        this.hideOverlays();
        this.showScreen('levels');
        if (this.callbacks.onExitToMenu) this.callbacks.onExitToMenu();
      });

      this.on('btn-next-level', () => this.callbacks.onNextLevel && this.callbacks.onNextLevel());
      this.on('btn-vic-replay', () => this.callbacks.onRestart && this.callbacks.onRestart());
      this.on('btn-vic-levels', () => {
        this.hideOverlays();
        this.showScreen('levels');
        if (this.callbacks.onExitToMenu) this.callbacks.onExitToMenu();
      });

      this.on('btn-go-retry', () => this.callbacks.onRestart && this.callbacks.onRestart());
      this.on('btn-go-levels', () => {
        this.hideOverlays();
        this.showScreen('levels');
        if (this.callbacks.onExitToMenu) this.callbacks.onExitToMenu();
      });

      this.renderLevelSelect();
      this.showScreen('menu');
    }

    on(id, handler) {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', handler);
    }

    syncAudioUI() {
      if (!this.els) return;
      const enabled = this.progress.soundEnabled;
      this.els.soundToggleBtns.forEach((btn) => {
        btn.textContent = enabled ? 'Sound: ON' : 'Sound: OFF';
        btn.classList.toggle('is-muted', !enabled);
      });
      if (this.els.settingSound) this.els.settingSound.checked = enabled;
      if (this.els.settingVolume) this.els.settingVolume.value = String(this.progress.volume);
      if (this.els.settingVolumeVal) this.els.settingVolumeVal.textContent = `${Math.round(this.progress.volume * 100)}%`;
    }

    showScreen(name) {
      this.currentScreen = name;
      if (!this.els) return;
      Object.entries(this.els.screens).forEach(([key, el]) => {
        if (el) el.classList.toggle('is-active', key === name);
      });
      if (name === 'levels') {
        this.renderLevelSelect();
      }
    }

    hideOverlays() {
      if (!this.els) return;
      Object.values(this.els.overlays).forEach((el) => {
        if (el) el.classList.remove('is-visible');
      });
    }

    showOverlay(name) {
      this.hideOverlays();
      if (this.els && this.els.overlays[name]) {
        this.els.overlays[name].classList.add('is-visible');
      }
    }

    renderLevelSelect() {
      if (!this.els || !this.els.levelGrid) return;
      this.els.levelGrid.innerHTML = '';

      for (const lvl of this.levels) {
        const unlocked = lvl.id <= this.progress.unlockedLevel;
        const comp = this.progress.completed[lvl.id];

        const card = document.createElement('button');
        card.type = 'button';
        card.className = `level-card ${unlocked ? 'is-unlocked' : 'is-locked'} ${comp ? 'is-completed' : ''}`;
        card.disabled = !unlocked;

        card.innerHTML = `
          <div class="level-card-head">
            <span class="level-num">Level ${lvl.id}</span>
            <span class="level-diff diff-${lvl.difficulty.toLowerCase().replace(/[^a-z]/g, '-')}">${lvl.difficulty}</span>
          </div>
          <h3 class="level-title">${lvl.title}</h3>
          <p class="level-sub">${lvl.subtitle}</p>
          <div class="level-meta">
            ${
              comp
                ? `<span class="badge-done">Completed • ${comp.bestPurity}% Purity • ${comp.bestScore} pts</span>`
                : unlocked
                  ? '<span class="badge-ready">Ready to Play</span>'
                  : '<span class="badge-locked">Locked — Complete Previous Level</span>'
            }
          </div>
        `;

        if (unlocked) {
          card.addEventListener('click', () => {
            if (this.audio) this.audio.init();
            if (this.callbacks.onStartLevel) this.callbacks.onStartLevel(lvl.id);
          });
        }

        this.els.levelGrid.appendChild(card);
      }
    }

    showToast(msg) {
      if (!this.els || !this.els.hudToast || !msg) return;
      this.els.hudToast.textContent = msg;
      this.els.hudToast.classList.add('is-visible');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        if (this.els && this.els.hudToast) {
          this.els.hudToast.classList.remove('is-visible');
        }
      }, 2200);
    }

    toggleFullscreen() {
      if (typeof document === 'undefined') return;
      if (!document.fullscreenElement) {
        const target = document.documentElement;
        if (target && target.requestFullscreen) {
          target.requestFullscreen().catch(() => {});
        }
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }

    syncMobileControls(alembic, selectedNode) {
      if (!this.els || !this.els.mobileControls || !alembic) return;
      const container = this.els.mobileControls;
      const nodes = alembic.nodes || [];
      const sig = nodes.map((n) => n.id).join('|');

      if (container.dataset.sig !== sig) {
        container.dataset.sig = sig;
        container.innerHTML = '';
        for (const n of nodes) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.nodeId = n.id;
          btn.className = 'mobile-node-btn';
          btn.addEventListener('click', () => {
            if (this.audio) this.audio.init();
            if (this.callbacks.onTriggerNode) {
              this.callbacks.onTriggerNode(n.id);
            }
          });
          container.appendChild(btn);
        }
      }

      const btns = container.children;
      for (let i = 0; i < nodes.length && i < btns.length; i++) {
        const n = nodes[i];
        const btn = btns[i];
        let stateLabel = '';
        let stateClass = `node-${n.type}`;

        if (n.type === 'condenser') {
          stateLabel = n.clogged ? 'CLOGGED' : (n.active ? 'ON' : 'OFF');
          if (n.clogged) stateClass += ' is-danger';
          else if (n.active) stateClass += ' is-active';
        } else if (n.type === 'valve') {
          const route = n.routes && n.routes[n.routeIndex];
          stateLabel = route ? route.label : 'Switch';
        } else if (n.type === 'cooler') {
          if (n.cooldown > 0) {
            stateLabel = `${Math.ceil(n.cooldown)}s`;
            stateClass += ' is-cooldown';
          } else if (n.charges !== Infinity) {
            stateLabel = `Cool (${n.charges})`;
          } else {
            stateLabel = 'Cool';
          }
        } else if (n.type === 'purger') {
          stateLabel = n.cooldown > 0 ? `${Math.ceil(n.cooldown)}s` : 'Purge';
          if (n.cooldown > 0) stateClass += ' is-cooldown';
        } else if (n.type === 'baffle') {
          stateLabel = n.active ? 'Alt' : 'Base';
        }

        if (selectedNode && selectedNode.id === n.id) {
          stateClass += ' is-selected';
        }

        btn.className = `mobile-node-btn ${stateClass}`;
        btn.innerHTML = `<span class="m-node-name">${n.name}</span><span class="m-node-state">${stateLabel}</span>`;
      }
    }

    updateHUD(state) {
      if (!this.els || this.currentScreen !== 'game') return;

      const { level, gravity, vapor, flasks, alembic, resinStatus, selectedNode, elapsedTime, timeLimit } = state;

      if (this.els.hudLevel) {
        this.els.hudLevel.textContent = `L${level.id}: ${level.title}`;
      }

      const dir = gravity.getCurrentDirection();
      if (this.els.hudGravityArrow) {
        this.els.hudGravityArrow.textContent = dir.arrow;
        this.els.hudGravityArrow.style.transform = `rotate(${(gravity.displayAngle - Math.PI * 0.5) * (180 / Math.PI)}deg)`;
      }
      if (this.els.hudGravityLabel) {
        this.els.hudGravityLabel.textContent = dir.label;
      }

      if (this.els.hudActionText) {
        this.els.hudActionText.textContent = `${gravity.actionCount}/5`;
      }
      if (this.els.hudActionPips) {
        const pips = this.els.hudActionPips.children;
        for (let i = 0; i < pips.length; i++) {
          pips[i].classList.toggle('is-filled', i < gravity.actionCount);
        }
      }

      if (this.els.hudFlowStatus) {
        const activeVapor = vapor.particles.filter((p) => p.kind === 'vapor').length;
        const activeLiquid = vapor.particles.filter((p) => p.kind === 'liquid').length;
        this.els.hudFlowStatus.textContent = `${activeVapor} Vapor • ${activeLiquid} Drops`;
      }

      const progPct = Math.round(flasks.getProgressRatio() * 100);
      if (this.els.hudProgressBar) {
        this.els.hudProgressBar.style.width = `${progPct}%`;
      }
      if (this.els.hudProgressText) {
        this.els.hudProgressText.textContent = `${progPct}%`;
      }

      if (this.els.hudFlasks) {
        this.els.hudFlasks.innerHTML = flasks.flasks
          .map((f) => {
            const tempStatus = flasks.getTempStatus(f);
            const purity = flasks.getPurity(f);
            const tempPct = Math.min(100, Math.round((f.temp / f.maxTemp) * 100));
            return `
              <div class="hud-flask-card status-${tempStatus}">
                <div class="hud-flask-top">
                  <span class="hud-flask-name">${f.name}</span>
                  <span class="hud-flask-count">${Math.min(f.collected, f.targetAmount)}/${f.targetAmount}</span>
                </div>
                <div class="hud-temp-row">
                  <div class="hud-temp-track"><div class="hud-temp-fill status-${tempStatus}" style="width:${tempPct}%"></div></div>
                  <span class="hud-temp-val status-${tempStatus}">${Math.round(f.temp)}°C</span>
                </div>
                <div class="hud-purity-row">Purity: <strong>${purity}%</strong></div>
              </div>
            `;
          })
          .join('');
      }

      if (this.els.hudResinStatus) {
        const map = {
          none: { text: 'No Resin', cls: 'status-safe' },
          clear: { text: 'Clear', cls: 'status-safe' },
          warning: { text: 'Buildup', cls: 'status-warning' },
          blocked: { text: 'BLOCKED!', cls: 'status-critical' }
        };
        const info = map[resinStatus] || map.clear;
        this.els.hudResinStatus.textContent = info.text;
        this.els.hudResinStatus.className = `hud-badge ${info.cls}`;
      }

      if (this.els.hudTimerWrap && this.els.hudTimer) {
        if (timeLimit) {
          const rem = Math.max(0, Math.ceil(timeLimit - elapsedTime));
          const mins = Math.floor(rem / 60);
          const secs = String(rem % 60).padStart(2, '0');
          this.els.hudTimer.textContent = `${mins}:${secs}`;
          this.els.hudTimer.className = rem <= 30 ? 'status-critical' : rem <= 60 ? 'status-warning' : 'status-safe';
          this.els.hudTimerWrap.style.display = 'flex';
        } else {
          const secsTotal = Math.floor(elapsedTime);
          const mins = Math.floor(secsTotal / 60);
          const secs = String(secsTotal % 60).padStart(2, '0');
          this.els.hudTimer.textContent = `${mins}:${secs}`;
          this.els.hudTimer.className = '';
          this.els.hudTimerWrap.style.display = 'flex';
        }
      }

      if (this.els.hudSelectedNode) {
        this.els.hudSelectedNode.textContent = selectedNode
          ? `Selected [Space/E]: ${selectedNode.name}`
          : 'Click any mechanism to interact';
      }

      if (alembic) {
        this.syncMobileControls(alembic, selectedNode);
      }
    }

    showVictory(stats) {
      if (!this.els) return;
      const isFinal = stats.levelId >= this.levels.length;
      if (this.els.vicTitle) {
        this.els.vicTitle.textContent = isFinal
          ? 'Grand Amber Crucible Mastered!'
          : `Level ${stats.levelId} Complete!`;
      }
      if (this.els.vicSubtitle) {
        this.els.vicSubtitle.textContent = isFinal
          ? 'All pure elixirs isolated — the ancient amber laboratory hums in perfect harmony.'
          : `${stats.levelTitle} purified successfully.`;
      }
      if (this.els.vicElixirs) this.els.vicElixirs.textContent = `${stats.elixirsCollected}/${stats.elixirsTarget}`;
      if (this.els.vicTemp) this.els.vicTemp.textContent = `${Math.round(stats.peakTemp)}°C peak (${stats.tempRating})`;
      if (this.els.vicPurity) this.els.vicPurity.textContent = `${stats.purity}%`;
      if (this.els.vicTime) this.els.vicTime.textContent = `${stats.time.toFixed(1)}s`;
      if (this.els.vicScore) this.els.vicScore.textContent = `${stats.score}`;
      if (this.els.btnNextLevel) {
        this.els.btnNextLevel.style.display = isFinal ? 'none' : 'inline-flex';
      }
      this.showOverlay('victory');
    }

    showGameOver(reason, details) {
      if (!this.els) return;
      if (this.els.goReason) this.els.goReason.textContent = reason;
      if (this.els.goDetails) this.els.goDetails.textContent = details;
      this.showOverlay('gameover');
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = UIManager;
  } else {
    root.AmberAlembic = root.AmberAlembic || {};
    root.AmberAlembic.UIManager = UIManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
