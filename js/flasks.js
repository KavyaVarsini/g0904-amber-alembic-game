/**
 * flasks.js - Elixir collection flasks, purity calculation, and temperature regulation.
 */
(function (root) {
  'use strict';

  class FlaskSystem {
    constructor() {
      this.flasks = [];
      this.overheatedFlask = null;
    }

    loadFlasks(flaskDefs) {
      this.flasks = (flaskDefs || []).map((f, idx) => ({
        id: f.id || `flask-${idx}`,
        name: f.name || `Flask ${idx + 1}`,
        x: f.x,
        y: f.y,
        w: f.w || 68,
        h: f.h || 84,
        mouthSide: f.mouthSide || 'top', // 'top' | 'left' | 'right' | 'bottom' | 'any'
        targetFraction: f.targetFraction || 'auric',
        targetAmount: f.targetAmount || 12,
        collected: 0,
        contaminated: 0,
        temp: f.startTemp !== undefined ? f.startTemp : 30,
        ambientTemp: f.ambientTemp !== undefined ? f.ambientTemp : 26,
        maxTemp: f.maxTemp || 100,
        warningTemp: f.warningTemp || 74,
        criticalTemp: f.criticalTemp || 88,
        passiveCoolRate: f.passiveCoolRate !== undefined ? f.passiveCoolRate : 1.5,
        coolingBuffer: 0, // Active cryo cooling degrees remaining
        warnedHigh: false,
        sloshPhase: Math.random() * Math.PI * 2,
        flashTimer: 0,
        lastHitKind: null
      }));
      this.overheatedFlask = null;
    }

    getFlaskById(id) {
      return this.flasks.find((f) => f.id === id) || null;
    }

    applyCooling(flaskId, amount) {
      const flask = this.getFlaskById(flaskId);
      if (!flask) return;
      flask.coolingBuffer += amount;
    }

    getPurity(flask) {
      const total = flask.collected + flask.contaminated * 1.5;
      if (flask.collected === 0 && flask.contaminated === 0) return 100;
      if (total <= 0) return 100;
      return Math.max(0, Math.min(100, Math.round((flask.collected / total) * 100)));
    }

    getOverallPurity() {
      if (this.flasks.length === 0) return 100;
      let sum = 0;
      for (const f of this.flasks) {
        sum += this.getPurity(f);
      }
      return Math.round(sum / this.flasks.length);
    }

    getTempStatus(flask) {
      if (flask.temp >= flask.maxTemp) return 'overheated';
      if (flask.temp >= flask.criticalTemp) return 'critical';
      if (flask.temp >= flask.warningTemp) return 'warning';
      return 'safe';
    }

    isAllComplete() {
      if (this.flasks.length === 0) return false;
      return this.flasks.every((f) => f.collected >= f.targetAmount);
    }

    getProgressRatio() {
      if (this.flasks.length === 0) return 0;
      let collected = 0;
      let target = 0;
      for (const f of this.flasks) {
        collected += Math.min(f.collected, f.targetAmount);
        target += f.targetAmount;
      }
      return target > 0 ? collected / target : 0;
    }

    /**
     * Check if a particle enters a flask's mouth or collides with the flask glass body.
     */
    tryCollectParticle(p, physics, vaporSystem, audio) {
      for (const f of this.flasks) {
        const left = f.x - f.w * 0.5;
        const right = f.x + f.w * 0.5;
        const top = f.y - f.h * 0.5;
        const bottom = f.y + f.h * 0.5;

        // Generous mouth capture box aligned with mouthSide (or full interior if any)
        const mouthPad = 14;
        const inBox =
          p.x >= left - 4 && p.x <= right + 4 &&
          p.y >= top - mouthPad && p.y <= bottom + 4;

        if (!inBox) continue;

        // Check if entering through open mouth or already inside
        const nearTop = p.y <= top + 20;
        const nearBottom = p.y >= bottom - 20;
        const nearLeft = p.x <= left + 20;
        const nearRight = p.x >= right - 20;

        const mouthOpen =
          f.mouthSide === 'any' ||
          (f.mouthSide === 'top' && nearTop) ||
          (f.mouthSide === 'bottom' && nearBottom) ||
          (f.mouthSide === 'left' && nearLeft) ||
          (f.mouthSide === 'right' && nearRight);

        if (mouthOpen) {
          this.absorbParticle(f, p, vaporSystem, audio);
          return true;
        }

        // Otherwise, treat flask glass body as a solid container wall!
        physics.resolveCircleRect(
          p,
          { x: left, y: top, w: f.w, h: f.h },
          0.35,
          0.92
        );
      }
      return false;
    }

    absorbParticle(flask, p, vaporSystem, audio) {
      const frac = p.fracData;
      const isPureLiquid = p.kind === 'liquid' && p.fraction === flask.targetFraction;

      if (isPureLiquid) {
        if (flask.collected < flask.targetAmount) {
          flask.collected += 1;
        }
        flask.temp = Math.min(flask.maxTemp + 5, flask.temp + frac.heatPerDrop);
        flask.flashTimer = 0.35;
        flask.lastHitKind = 'pure';
        if (vaporSystem) {
          vaporSystem.spawnEffect(flask.x, flask.y - flask.h * 0.2, frac.liquidColor, 'ring', 24);
        }
        if (audio) {
          audio.playLiquidCollect(flask.collected / flask.targetAmount);
        }
      } else {
        // Uncondensed hot vapor or wrong fraction liquid!
        flask.contaminated += 1;
        const heatGain = p.kind === 'vapor' ? frac.heatPerVapor : frac.heatPerDrop * 1.9;
        flask.temp = Math.min(flask.maxTemp + 5, flask.temp + heatGain);
        flask.flashTimer = 0.45;
        flask.lastHitKind = 'contaminated';
        if (vaporSystem) {
          vaporSystem.spawnEffect(flask.x, flask.y - flask.h * 0.2, '#ff4d4d', 'ring', 26);
        }
      }
    }

    update(dt, audio) {
      for (const f of this.flasks) {
        f.sloshPhase += dt * 3.0;
        if (f.flashTimer > 0) f.flashTimer = Math.max(0, f.flashTimer - dt);

        // Passive cooling toward ambient
        if (f.temp > f.ambientTemp) {
          f.temp = Math.max(f.ambientTemp, f.temp - f.passiveCoolRate * dt);
        }

        // Active cryo cooling buffer
        if (f.coolingBuffer > 0) {
          const coolStep = Math.min(f.coolingBuffer, 18 * dt);
          f.coolingBuffer -= coolStep;
          f.temp = Math.max(f.ambientTemp - 6, f.temp - coolStep);
        }

        // Warning & overheat checks
        if (f.temp >= f.warningTemp && !f.warnedHigh) {
          f.warnedHigh = true;
          if (audio) audio.playTempWarning();
        } else if (f.temp < f.warningTemp - 6) {
          f.warnedHigh = false;
        }

        if (f.temp >= f.maxTemp && !this.overheatedFlask) {
          this.overheatedFlask = f;
          if (audio) audio.playOverheat();
        }
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FlaskSystem;
  } else {
    root.AmberAlembic = root.AmberAlembic || {};
    root.AmberAlembic.FlaskSystem = FlaskSystem;
  }
})(typeof window !== 'undefined' ? window : globalThis);
