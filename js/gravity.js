/**
 * gravity.js - Rotating gravity state machine for Amber Alembic.
 * Gravity starts pointing DOWN and rotates 90 degrees clockwise after every 5th valid player action.
 * Rotation order: DOWN -> LEFT -> UP -> RIGHT -> DOWN.
 */
(function (root) {
  'use strict';

  const DIRECTIONS = [
    { name: 'DOWN',  label: 'Down',  x: 0,  y: 1,  angle: Math.PI * 0.5, arrow: '↓' },
    { name: 'LEFT',  label: 'Left',  x: -1, y: 0,  angle: Math.PI,       arrow: '←' },
    { name: 'UP',    label: 'Up',    x: 0,  y: -1, angle: Math.PI * 1.5, arrow: '↑' },
    { name: 'RIGHT', label: 'Right', x: 1,  y: 0,  angle: 0,             arrow: '→' }
  ];

  const ACTIONS_PER_ROTATION = 5;

  class GravitySystem {
    constructor() {
      this.reset();
    }

    reset() {
      this.dirIndex = 0; // DOWN
      this.actionCount = 0;
      this.totalRotations = 0;
      this.totalValidActions = 0;
      this.displayAngle = DIRECTIONS[0].angle;
      this.targetAngle = DIRECTIONS[0].angle;
      this.vec = { x: DIRECTIONS[0].x, y: DIRECTIONS[0].y };
      this.transitionFlash = 0;
    }

    getCurrentDirection() {
      return DIRECTIONS[this.dirIndex];
    }

    getVector() {
      return { x: this.vec.x, y: this.vec.y };
    }

    getActionsRemaining() {
      return ACTIONS_PER_ROTATION - this.actionCount;
    }

    /**
     * Record a valid player action. Only valid gameplay actions should call this.
     * Returns { rotated: boolean, direction, actionCount }.
     */
    registerValidAction() {
      this.totalValidActions += 1;
      this.actionCount += 1;

      if (this.actionCount >= ACTIONS_PER_ROTATION) {
        this.actionCount = 0;
        this.rotateClockwise();
        return {
          rotated: true,
          direction: this.getCurrentDirection(),
          actionCount: this.actionCount
        };
      }

      return {
        rotated: false,
        direction: this.getCurrentDirection(),
        actionCount: this.actionCount
      };
    }

    rotateClockwise() {
      this.dirIndex = (this.dirIndex + 1) % DIRECTIONS.length;
      this.totalRotations += 1;
      const dir = DIRECTIONS[this.dirIndex];
      this.targetAngle += Math.PI * 0.5;
      this.vec.x = dir.x;
      this.vec.y = dir.y;
      this.transitionFlash = 1.0;
    }

    /**
     * Smoothly animate display angle and gravity transition vector.
     */
    update(dt) {
      if (this.transitionFlash > 0) {
        this.transitionFlash = Math.max(0, this.transitionFlash - dt * 2.2);
      }

      const diff = this.targetAngle - this.displayAngle;
      if (Math.abs(diff) > 0.001) {
        const rate = 1 - Math.exp(-10 * dt);
        this.displayAngle += diff * rate;
      } else {
        this.displayAngle = this.targetAngle;
      }
    }

    /**
     * Returns animated unit vector for smooth visual effects.
     */
    getAnimatedVector() {
      return {
        x: Math.cos(this.displayAngle),
        y: Math.sin(this.displayAngle)
      };
    }
  }

  GravitySystem.DIRECTIONS = DIRECTIONS;
  GravitySystem.ACTIONS_PER_ROTATION = ACTIONS_PER_ROTATION;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GravitySystem;
  } else {
    root.AmberAlembic = root.AmberAlembic || {};
    root.AmberAlembic.GravitySystem = GravitySystem;
  }
})(typeof window !== 'undefined' ? window : globalThis);
