/**
 * game.js - Main game simulation, Canvas 2D atmospheric renderer, and state controller.
 */
(function (root) {
  'use strict';

  class AmberAlembicGame {
    constructor(opts) {
      opts = opts || {};
      this.Physics = opts.Physics;
      this.GravitySystem = opts.GravitySystem;
      this.VaporSystem = opts.VaporSystem;
      this.FlaskSystem = opts.FlaskSystem;
      this.ResinSystem = opts.ResinSystem;
      this.AlembicSystem = opts.AlembicSystem;
      this.levels = opts.levels || [];
      this.audio = opts.audio || null;
      this.ui = opts.ui || null;
      this.canvas = opts.canvas || null;
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;

      this.gravity = new this.GravitySystem();
      this.vapor = new this.VaporSystem();
      this.flasks = new this.FlaskSystem();
      this.resin = new this.ResinSystem();
      this.alembic = new this.AlembicSystem();

      this.currentLevel = null;
      this.status = 'idle'; // 'idle' | 'playing' | 'paused' | 'victory' | 'gameover'
      this.elapsedTime = 0;
      this.peakTemp = 0;
      this.hoveredNode = null;
      this.mousePos = { x: -100, y: -100 };
      this.rafId = null;
      this.lastFrameTime = 0;
      this.hudAccum = 0;
      this.bgTime = 0;
    }

    loadLevel(levelId) {
      const def = this.levels.find((l) => l.id === levelId) || this.levels[0];
      if (!def) throw new Error(`Level ${levelId} not found`);

      this.currentLevel = def;
      this.gravity.reset();
      this.vapor.loadSources(def.vaporSources);
      this.flasks.loadFlasks(def.flasks);
      this.resin.loadEmitters(def.resinEmitters);
      this.alembic.load(def);

      this.status = 'playing';
      this.elapsedTime = 0;
      this.peakTemp = this.flasks.flasks.reduce((m, f) => Math.max(m, f.temp), 0);
      this.hudAccum = 0;

      if (this.ui) {
        this.ui.hideOverlays();
        this.ui.showScreen('game');
        this.syncHUD();
      }
    }

    restartLevel() {
      if (!this.currentLevel) return;
      this.loadLevel(this.currentLevel.id);
    }

    togglePause() {
      if (this.status === 'playing') {
        this.status = 'paused';
        if (this.ui) this.ui.showOverlay('pause');
      } else if (this.status === 'paused') {
        this.status = 'playing';
        this.lastFrameTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (this.ui) this.ui.hideOverlays();
      }
    }

    stopLoop() {
      if (this.rafId && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    startLoop() {
      this.stopLoop();
      if (!this.canvas || typeof requestAnimationFrame === 'undefined') return;
      this.lastFrameTime = performance.now();
      const tick = (now) => {
        const rawDt = (now - this.lastFrameTime) / 1000;
        this.lastFrameTime = now;
        const dt = Math.min(0.05, Math.max(0.001, rawDt));

        if (this.status === 'playing') {
          // Sub-step physics at <= 1/60s for rock-solid collision stability
          const steps = dt > 0.02 ? 2 : 1;
          const subDt = dt / steps;
          for (let s = 0; s < steps; s++) {
            this.update(subDt);
          }
        }
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    /**
     * Trigger an interactive node by object or id. Counts valid action toward gravity rotation.
     */
    triggerNode(nodeOrId) {
      if (this.status !== 'playing') return { validAction: false };
      const node = typeof nodeOrId === 'string' ? this.alembic.getNodeById(nodeOrId) : nodeOrId;
      if (!node) return { validAction: false };

      const res = this.alembic.activateNode(node, this.flasks, this.resin, this.vapor, this.audio);
      if (res.validAction) {
        const gravRes = this.gravity.registerValidAction();
        if (gravRes.rotated) {
          if (this.audio) this.audio.playGravityRotate();
          if (this.ui) {
            this.ui.showToast(`Gravity Shifted → ${gravRes.direction.label} (${gravRes.direction.arrow})`);
          }
        } else if (this.ui && res.message) {
          this.ui.showToast(res.message);
        }
        this.syncHUD();
      } else if (this.ui && res.message) {
        this.ui.showToast(res.message);
      }
      return res;
    }

    handleCanvasClick(worldX, worldY, hitPadding) {
      if (this.status !== 'playing') return;
      if (this.audio) this.audio.init();
      const hit = this.alembic.findNodeAt(worldX, worldY, hitPadding);
      if (hit) {
        this.alembic.selectedIndex = hit.index;
        this.triggerNode(hit.node);
      }
    }

    handleCanvasMove(worldX, worldY) {
      this.mousePos.x = worldX;
      this.mousePos.y = worldY;
      const hit = this.alembic.findNodeAt(worldX, worldY);
      this.hoveredNode = hit ? hit.node : null;
      if (this.canvas) {
        this.canvas.style.cursor = this.hoveredNode ? 'pointer' : 'default';
      }
    }

    /**
     * Advance simulation by dt seconds. Safe for headless Node.js simulation.
     */
    update(dt) {
      if (this.status !== 'playing' || !this.currentLevel) return;

      this.elapsedTime += dt;
      this.bgTime += dt;
      this.gravity.update(dt);

      const gravVec = this.gravity.getVector();
      const hardenedResin = this.resin.getHardenedObstacles();

      this.alembic.update(dt, gravVec, hardenedResin, this.Physics);
      this.resin.update(dt, gravVec, this.Physics, this.currentLevel.world, this.alembic, this.vapor, this.audio);
      this.vapor.update(dt, gravVec, this.Physics, this.currentLevel.world, this.alembic, this.resin, this.flasks, this.audio);
      this.flasks.update(dt, this.audio);

      for (const f of this.flasks.flasks) {
        if (f.temp > this.peakTemp) this.peakTemp = f.temp;
      }

      // Check Loss Conditions
      if (this.flasks.overheatedFlask) {
        this.triggerGameOver(
          'Flask Overheated',
          `${this.flasks.overheatedFlask.name} exceeded 100°C (${Math.round(this.flasks.overheatedFlask.temp)}°C). Condense vapor before it enters flasks and engage cooling coils earlier.`
        );
        return;
      }

      if (this.alembic.isUnrecoverablyBlocked(dt)) {
        this.triggerGameOver(
          'Alembic Obstructed',
          'Hardened amber resin sealed all active condensation pathways. Switch valves or rotate gravity to steer drips clear!'
        );
        return;
      }

      if (this.currentLevel.timeLimit && this.elapsedTime >= this.currentLevel.timeLimit) {
        this.triggerGameOver(
          'Purification Sequence Timed Out',
          'The Grand Amber Crucible destabilized before all pure elixirs were isolated.'
        );
        return;
      }

      // Check Victory Condition
      if (this.flasks.isAllComplete()) {
        this.triggerVictory();
        return;
      }

      this.hudAccum += dt;
      if (this.hudAccum >= 0.1) {
        this.hudAccum = 0;
        this.syncHUD();
      }
    }

    triggerVictory() {
      this.status = 'victory';
      if (this.audio) this.audio.playVictory();

      const purity = this.flasks.getOverallPurity();
      let collected = 0;
      let target = 0;
      for (const f of this.flasks.flasks) {
        collected += Math.min(f.collected, f.targetAmount);
        target += f.targetAmount;
      }

      const timeBonus = Math.max(0, Math.round((160 - this.elapsedTime) * 12));
      const tempBonus = this.peakTemp < 65 ? 500 : this.peakTemp < 85 ? 250 : 50;
      const score = Math.round(purity * 25 + timeBonus + tempBonus + this.currentLevel.id * 400);
      const tempRating = this.peakTemp < 65 ? 'Optimal' : this.peakTemp < 85 ? 'Warm' : 'Near-Critical';

      const stats = {
        levelId: this.currentLevel.id,
        levelTitle: this.currentLevel.title,
        elixirsCollected: collected,
        elixirsTarget: target,
        peakTemp: this.peakTemp,
        tempRating,
        purity,
        time: this.elapsedTime,
        score
      };

      if (this.ui) {
        this.ui.recordLevelCompletion(this.currentLevel.id, stats);
        this.syncHUD();
        this.ui.showVictory(stats);
      }
    }

    triggerGameOver(reason, details) {
      this.status = 'gameover';
      if (this.audio) this.audio.playGameOver();
      if (this.ui) {
        this.syncHUD();
        this.ui.showGameOver(reason, details);
      }
    }

    syncHUD() {
      if (!this.ui || !this.currentLevel) return;
      this.ui.updateHUD({
        level: this.currentLevel,
        gravity: this.gravity,
        vapor: this.vapor,
        flasks: this.flasks,
        alembic: this.alembic,
        resinStatus: this.resin.getHazardStatus(this.alembic),
        selectedNode: this.alembic.getSelectedNode(),
        elapsedTime: this.elapsedTime,
        timeLimit: this.currentLevel.timeLimit
      });
    }

    // =========================================================================
    // CANVAS 2D RENDERING
    // =========================================================================
    render() {
      if (!this.ctx || !this.currentLevel) return;
      const ctx = this.ctx;
      const world = this.currentLevel.world;
      const w = world.width;
      const h = world.height;

      ctx.save();
      ctx.clearRect(0, 0, w, h);

      this.drawCavernBackground(ctx, w, h, world);
      this.drawGravityWatermark(ctx, w, h);
      this.drawFossils(ctx, world.fossils || []);
      this.drawWallsAndSegments(ctx, world);
      this.drawGravityPlatforms(ctx);
      this.drawBaffles(ctx);
      this.drawPipes(ctx);
      this.drawVaporSources(ctx);
      this.drawResinEmitters(ctx);
      this.drawFlasks(ctx);
      this.drawNodes(ctx);
      this.drawResinDroplets(ctx);
      this.drawParticles(ctx);
      this.drawEffects(ctx);
      this.drawTutorialHints(ctx, w, h);

      ctx.restore();
    }

    drawCavernBackground(ctx, w, h) {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, w * 0.72);
      grad.addColorStop(0, '#361c0b');
      grad.addColorStop(0.55, '#211107');
      grad.addColorStop(1, '#120904');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle glowing amber resin veins in background rock
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 168, 45, 0.08)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        const y0 = 90 + i * 95;
        ctx.moveTo(0, y0);
        ctx.bezierCurveTo(w * 0.3, y0 + Math.sin(this.bgTime * 0.4 + i) * 18, w * 0.7, y0 - 25, w, y0 + 15);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawGravityWatermark(ctx, w, h) {
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      const flash = this.gravity.transitionFlash;
      ctx.globalAlpha = 0.06 + flash * 0.18;
      ctx.rotate(this.gravity.displayAngle - Math.PI * 0.5);

      ctx.strokeStyle = flash > 0.1 ? '#ffd54f' : '#ff9e1b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 88, 0, Math.PI * 2);
      ctx.stroke();

      // Down-pointing gravity arrow in rotated frame
      ctx.beginPath();
      ctx.moveTo(0, -52);
      ctx.lineTo(0, 52);
      ctx.moveTo(-22, 26);
      ctx.lineTo(0, 56);
      ctx.lineTo(22, 26);
      ctx.stroke();
      ctx.restore();
    }

    drawFossils(ctx, fossils) {
      for (const f of fossils) {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.angle || 0);
        ctx.scale(f.scale || 1, f.scale || 1);

        if (f.type === 'crystal') {
          ctx.fillStyle = 'rgba(255, 179, 36, 0.22)';
          ctx.strokeStyle = 'rgba(255, 213, 79, 0.45)';
          ctx.lineWidth = 1.5;
          const pts = [[-14, 18], [-8, -16], [0, -26], [10, -14], [14, 18]];
          ctx.beginPath();
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (f.type === 'leaf') {
          ctx.fillStyle = 'rgba(218, 128, 22, 0.16)';
          ctx.strokeStyle = 'rgba(255, 190, 85, 0.32)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, 22, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-20, 0);
          ctx.lineTo(20, 0);
          ctx.stroke();
        } else if (f.type === 'insect') {
          ctx.fillStyle = 'rgba(180, 95, 18, 0.25)';
          ctx.strokeStyle = 'rgba(255, 185, 70, 0.35)';
          ctx.lineWidth = 1.2;
          // Amber oval halo
          ctx.beginPath();
          ctx.ellipse(0, 0, 24, 16, 0, 0, Math.PI * 2);
          ctx.fill();
          // Insect silhouette
          ctx.fillStyle = 'rgba(42, 18, 6, 0.65)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 9, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(-2, -7, 8, 4, -0.4, 0, Math.PI * 2);
          ctx.ellipse(-2, 7, 8, 4, 0.4, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    drawWallsAndSegments(ctx, world) {
      for (const rect of world.walls) {
        ctx.save();
        if (rect.kind === 'copper') {
          const g = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
          g.addColorStop(0, '#c8753c');
          g.addColorStop(1, '#753c1a');
          ctx.fillStyle = g;
          ctx.strokeStyle = '#e89d65';
        } else {
          const g = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
          g.addColorStop(0, '#8d4c11');
          g.addColorStop(0.5, '#663208');
          g.addColorStop(1, '#431f04');
          ctx.fillStyle = g;
          ctx.strokeStyle = '#d98424';
        }
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      for (const seg of world.segments) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineWidth = seg.thickness || 10;
        ctx.strokeStyle = seg.kind === 'glass' ? 'rgba(130, 210, 255, 0.45)' : '#b86832';
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        ctx.lineWidth = 2;
        ctx.strokeStyle = seg.kind === 'glass' ? 'rgba(215, 244, 255, 0.78)' : '#e79e65';
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawGravityPlatforms(ctx) {
      for (const gp of this.alembic.gravityPlatforms) {
        ctx.save();
        // Draw slide rail track
        ctx.strokeStyle = 'rgba(255, 190, 90, 0.25)';
        ctx.lineWidth = 4;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        if (gp.slideAxis === 'x') {
          ctx.moveTo(gp.baseX - gp.slideRange, gp.baseY + gp.h * 0.5);
          ctx.lineTo(gp.baseX + gp.w + gp.slideRange, gp.baseY + gp.h * 0.5);
        } else {
          ctx.moveTo(gp.baseX + gp.w * 0.5, gp.baseY - gp.slideRange);
          ctx.lineTo(gp.baseX + gp.w * 0.5, gp.baseY + gp.h + gp.slideRange);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw platform body
        ctx.fillStyle = '#d4822a';
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(gp.x, gp.y, gp.w, gp.h, 6);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    drawBaffles(ctx) {
      for (const b of this.alembic.baffles) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineWidth = b.thickness;
        ctx.strokeStyle = b.toggled ? '#ff9e1b' : '#c27035';
        ctx.beginPath();
        ctx.moveTo(b.curX1, b.curY1);
        ctx.lineTo(b.curX2, b.curY2);
        ctx.stroke();

        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffe082';
        ctx.beginPath();
        ctx.moveTo(b.curX1, b.curY1);
        ctx.lineTo(b.curX2, b.curY2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawPipes(ctx) {
      for (const pipe of this.alembic.pipes) {
        if (pipe.points.length < 2) continue;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Outer copper tube
        ctx.lineWidth = 22;
        ctx.strokeStyle = pipe.blocked ? '#8c2323' : (pipe.open ? '#8c4e24' : '#432818');
        ctx.beginPath();
        pipe.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();

        // Inner glass bore
        ctx.lineWidth = 12;
        ctx.strokeStyle = pipe.blocked
          ? 'rgba(255, 80, 80, 0.35)'
          : pipe.open
            ? 'rgba(138, 212, 245, 0.24)'
            : 'rgba(30, 18, 12, 0.7)';
        ctx.beginPath();
        pipe.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();

        // Highlight rim
        if (pipe.open && !pipe.blocked) {
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(255, 200, 120, 0.45)';
          ctx.setLineDash([10, 12]);
          ctx.lineDashOffset = -this.bgTime * 42;
          ctx.beginPath();
          pipe.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }
    }

    drawVaporSources(ctx) {
      for (const src of this.vapor.sources) {
        const frac = this.VaporSystem.FRACTIONS[src.fraction];
        ctx.save();
        ctx.translate(src.x, src.y);

        // Glowing amber nozzle
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
        g.addColorStop(0, frac.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#5c3116';
        ctx.strokeStyle = frac.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fff8e1';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(frac.name.split(' ')[0].toUpperCase(), 0, -22);
        ctx.restore();
      }
    }

    drawResinEmitters(ctx) {
      for (const em of this.resin.emitters) {
        ctx.save();
        ctx.translate(em.x, em.y);

        // Dripping amber stalactite
        ctx.fillStyle = '#a44a00';
        ctx.strokeStyle = '#ff9800';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-14, -14);
        ctx.lineTo(14, -14);
        ctx.lineTo(0, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (em.warningProgress > 0) {
          ctx.fillStyle = '#ff9e1b';
          ctx.beginPath();
          ctx.arc(0, 10, 4 + em.warningProgress * 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawFlasks(ctx) {
      for (const f of this.flasks.flasks) {
        const frac = this.VaporSystem.FRACTIONS[f.targetFraction];
        const tempStatus = this.flasks.getTempStatus(f);
        const fillRatio = Math.min(1, f.collected / f.targetAmount);
        const purity = this.flasks.getPurity(f);

        ctx.save();
        const left = f.x - f.w * 0.5;
        const top = f.y - f.h * 0.5;

        // Glass body fill
        ctx.fillStyle = 'rgba(110, 195, 240, 0.14)';
        ctx.strokeStyle = f.flashTimer > 0
          ? (f.lastHitKind === 'contaminated' ? '#ff5252' : '#ffd54f')
          : 'rgba(175, 232, 255, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(left, top, f.w, f.h, 14);
        ctx.fill();
        ctx.stroke();

        // Liquid fill clipped inside flask
        if (fillRatio > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(left + 3, top + 3, f.w - 6, f.h - 6, 11);
          ctx.clip();

          const liqH = (f.h - 10) * fillRatio;
          const liqY = top + f.h - 4 - liqH;
          const slosh = Math.sin(f.sloshPhase) * 3;

          const lg = ctx.createLinearGradient(0, liqY, 0, top + f.h);
          lg.addColorStop(0, frac.color);
          lg.addColorStop(1, frac.liquidColor);
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.moveTo(left, top + f.h);
          ctx.lineTo(left, liqY + slosh);
          ctx.quadraticCurveTo(f.x, liqY - slosh, left + f.w, liqY + slosh);
          ctx.lineTo(left + f.w, top + f.h);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Flask label & progress
        ctx.fillStyle = '#fff3d6';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.min(f.collected, f.targetAmount)}/${f.targetAmount}`, f.x, f.y + 4);

        ctx.font = 'bold 11px sans-serif';
        ctx.fillStyle = frac.color;
        ctx.fillText(f.name, f.x, top + f.h + 16);
        ctx.fillStyle = purity >= 90 ? '#81c784' : purity >= 70 ? '#ffd54f' : '#ff6e6e';
        ctx.fillText(`${purity}% Pure`, f.x, top + f.h + 30);

        // Adjacent vertical Temperature Thermometer
        const gx = left + f.w + 10;
        const gy = top + 6;
        const gw = 10;
        const gh = f.h - 12;
        ctx.fillStyle = 'rgba(20, 12, 8, 0.85)';
        ctx.strokeStyle = 'rgba(255, 200, 120, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(gx, gy, gw, gh, 5);
        ctx.fill();
        ctx.stroke();

        const tempPct = Math.min(1, Math.max(0.05, f.temp / f.maxTemp));
        const th = gh * tempPct;
        ctx.fillStyle =
          tempStatus === 'critical' || tempStatus === 'overheated'
            ? '#ff4d4d'
            : tempStatus === 'warning'
              ? '#ffd54f'
              : '#4ade80';
        ctx.beginPath();
        ctx.roundRect(gx + 2, gy + gh - th, gw - 4, th, 3);
        ctx.fill();

        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${Math.round(f.temp)}°`, gx + gw + 4, gy + gh - th + 6);

        ctx.restore();
      }
    }

    drawNodes(ctx) {
      const selected = this.alembic.getSelectedNode();

      for (const n of this.alembic.nodes) {
        const isHovered = this.hoveredNode === n;
        const isSelected = selected === n;

        ctx.save();
        ctx.translate(n.x, n.y);

        // Subtle outer interactive ring so tap targets read clearly on small screens
        ctx.strokeStyle = 'rgba(255, 220, 140, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, n.r + 10, 0, Math.PI * 2);
        ctx.stroke();

        // Hover / selection ring
        if (isHovered || isSelected) {
          ctx.strokeStyle = isHovered ? '#fff59d' : 'rgba(255, 213, 79, 0.72)';
          ctx.lineWidth = isHovered ? 3 : 2;
          ctx.setLineDash(isSelected && !isHovered ? [4, 4] : []);
          ctx.beginPath();
          ctx.arc(0, 0, n.r + 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Purge radius preview on hover
        if (n.type === 'purger' && (isHovered || n.activeTimer > 0)) {
          ctx.strokeStyle = n.activeTimer > 0 ? 'rgba(126, 249, 255, 0.7)' : 'rgba(126, 249, 255, 0.25)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, n.purgeRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Base chamber circle
        let fill = '#4d2b14';
        let stroke = '#ff9e1b';
        if (n.type === 'condenser') {
          fill = n.active ? '#164b6e' : '#3d2514';
          stroke = n.clogged ? '#ff4d4d' : (n.active ? '#5ce1ff' : '#d68227');
        } else if (n.type === 'cooler') {
          fill = n.activeTimer > 0 ? '#1b648f' : '#183b54';
          stroke = n.cooldown > 0 ? '#6b7e8c' : '#4fc3f7';
        } else if (n.type === 'purger') {
          fill = '#233b42';
          stroke = n.cooldown > 0 ? '#6b7e8c' : '#7ef9ff';
        } else if (n.type === 'valve') {
          fill = '#593317';
          stroke = '#ffd54f';
        }

        // Glow if active
        if ((n.type === 'condenser' && n.active) || n.activeTimer > 0) {
          const glow = ctx.createRadialGradient(0, 0, n.r * 0.4, 0, 0, n.r * 1.7);
          glow.addColorStop(0, 'rgba(79, 195, 247, 0.35)');
          glow.addColorStop(1, 'rgba(79, 195, 247, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, 0, n.r * 1.7, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, n.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner symbol
        ctx.fillStyle = '#fff8e1';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if (n.type === 'condenser') {
          ctx.fillStyle = n.clogged ? '#ff6e6e' : (n.active ? '#80e5ff' : '#ffd54f');
          ctx.fillText(n.clogged ? 'CLOG' : (n.active ? 'ON' : 'OFF'), 0, 0);
        } else if (n.type === 'valve') {
          ctx.fillStyle = '#ffd54f';
          ctx.fillText('VALVE', 0, 0);
        } else if (n.type === 'cooler') {
          ctx.fillStyle = '#80e5ff';
          const lbl = n.cooldown > 0
            ? `${Math.ceil(n.cooldown)}s`
            : (n.charges !== Infinity ? `COOL(${n.charges})` : 'COOL');
          ctx.fillText(lbl, 0, 0);
        } else if (n.type === 'purger') {
          ctx.fillStyle = '#7ef9ff';
          ctx.fillText(n.cooldown > 0 ? `${Math.ceil(n.cooldown)}s` : 'PURGE', 0, 0);
        } else if (n.type === 'baffle') {
          ctx.fillStyle = '#ffd54f';
          ctx.fillText('GATE', 0, 0);
        }

        // Caption below node with subtle dark backdrop for mobile legibility
        ctx.textBaseline = 'alphabetic';
        ctx.font = 'bold 11px sans-serif';
        let sub = n.name;
        if (n.type === 'valve' && n.routes && n.routes[n.routeIndex]) {
          sub = `${n.name}: ${n.routes[n.routeIndex].label}`;
        }
        const tw = ctx.measureText ? ctx.measureText(sub).width : sub.length * 6.2;
        ctx.fillStyle = 'rgba(14, 7, 2, 0.72)';
        ctx.beginPath();
        ctx.roundRect(-tw * 0.5 - 5, n.r + 4, tw + 10, 15, 4);
        ctx.fill();
        ctx.fillStyle = '#ffe6b3';
        ctx.fillText(sub, 0, n.r + 15);

        ctx.restore();
      }
    }

    drawResinDroplets(ctx) {
      for (const d of this.resin.droplets) {
        ctx.save();
        ctx.translate(d.x, d.y);

        if (d.state === 'falling') {
          ctx.fillStyle = '#ff9800';
          ctx.strokeStyle = '#ffd54f';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, d.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (d.state === 'hardening') {
          const pct = Math.min(1, d.hardenTimer / d.hardenTime);
          ctx.fillStyle = pct > 0.5 ? '#c65d00' : '#ef7d00';
          ctx.strokeStyle = '#ffe082';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, d.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Hardening progress ring
          ctx.strokeStyle = '#ff4d4d';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, d.r + 4, -Math.PI * 0.5, -Math.PI * 0.5 + pct * Math.PI * 2);
          ctx.stroke();
        } else {
          // Hardened solid amber resin obstacle
          ctx.fillStyle = '#753100';
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, d.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Crystalline highlight facets
          ctx.strokeStyle = 'rgba(255, 200, 100, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-d.r * 0.4, -d.r * 0.3);
          ctx.lineTo(0, -d.r * 0.6);
          ctx.lineTo(d.r * 0.45, -d.r * 0.15);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    drawParticles(ctx) {
      for (const p of this.vapor.particles) {
        const frac = p.fracData;
        ctx.save();

        // Trail
        if (p.trail.length > 1) {
          ctx.strokeStyle = p.kind === 'liquid' ? frac.liquidColor : frac.glow;
          ctx.globalAlpha = p.kind === 'liquid' ? 0.45 : 0.25;
          ctx.lineWidth = p.kind === 'liquid' ? 4 : 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          p.trail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }

        ctx.globalAlpha = 1;
        if (p.kind === 'vapor') {
          const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r * 2.1);
          g.addColorStop(0, frac.color);
          g.addColorStop(0.5, frac.glow);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Condensed liquid elixir droplet
          ctx.fillStyle = frac.liquidColor;
          ctx.strokeStyle = frac.liquidCore;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    drawEffects(ctx) {
      for (const ef of this.vapor.effects) {
        const t = ef.age / ef.maxAge;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t);
        if (ef.kind === 'spark') {
          ctx.fillStyle = ef.color;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, 3.5 * (1 - t), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = 2.5 * (1 - t);
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, 8 + ef.r * t, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    drawTutorialHints(ctx, w, h) {
      const hints = this.currentLevel.tutorialHints;
      if (!hints || hints.length === 0) return;

      ctx.save();
      const boxW = 680;
      const boxH = 20 + hints.length * 17;
      const x = (w - boxW) * 0.5;
      const y = h - boxH - 6;

      ctx.fillStyle = 'rgba(20, 10, 4, 0.78)';
      ctx.strokeStyle = 'rgba(255, 190, 80, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, boxW, boxH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffe4ad';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      hints.forEach((line, idx) => {
        ctx.fillText(line, w * 0.5, y + 18 + idx * 17);
      });
      ctx.restore();
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AmberAlembicGame;
  } else {
    root.AmberAlembic = root.AmberAlembic || {};
    root.AmberAlembic.AmberAlembicGame = AmberAlembicGame;
  }
})(typeof window !== 'undefined' ? window : globalThis);
