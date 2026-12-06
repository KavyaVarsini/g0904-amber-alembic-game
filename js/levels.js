/**
 * levels.js - Five handcrafted levels for Amber Alembic on a 1000x620 world grid.
 */
(function (root) {
  'use strict';

  const WORLD_WIDTH = 1000;
  const WORLD_HEIGHT = 620;

  const LEVELS = [
    // =========================================================================
    // LEVEL 1: Amber Awakening (Easy)
    // =========================================================================
    {
      id: 1,
      title: 'Amber Awakening',
      difficulty: 'Easy',
      subtitle: 'Introduction to Vapor Condensation & Temperature',
      description: 'Open the intake valve and activate the condensation node to distill pure Auric Elixir without overheating the flask.',
      timeLimit: null,
      world: {
        width: WORLD_WIDTH,
        height: WORLD_HEIGHT,
        wallPadding: 20,
        walls: [
          { x: 60, y: 80, w: 880, h: 16, kind: 'amber' },
          { x: 60, y: 556, w: 880, h: 20, kind: 'amber' },
          { x: 60, y: 96, w: 18, h: 460, kind: 'amber' },
          { x: 922, y: 96, w: 18, h: 460, kind: 'amber' },
          // Decorative support pedestal under flask
          { x: 520, y: 532, w: 160, h: 24, kind: 'copper' }
        ],
        segments: [
          // Protective funnel guiding condensed elixir into Auric Flask
          { x1: 525, y1: 375, x2: 568, y2: 432, thickness: 12, kind: 'glass' },
          { x1: 675, y1: 375, x2: 632, y2: 432, thickness: 12, kind: 'glass' }
        ],
        fossils: [
          { type: 'leaf', x: 140, y: 460, angle: -0.4, scale: 1.1 },
          { type: 'insect', x: 855, y: 185, angle: 0.35, scale: 1.0 },
          { type: 'crystal', x: 115, y: 535, scale: 1.1 },
          { type: 'crystal', x: 885, y: 535, scale: 0.9 }
        ]
      },
      vaporSources: [
        {
          id: 'src-1',
          x: 150,
          y: 230,
          dirX: 1,
          dirY: 0,
          fraction: 'auric',
          interval: 0.58,
          speed: 84,
          pipeId: 'p1'
        }
      ],
      pipes: [
        { id: 'p1', points: [{ x: 165, y: 230 }, { x: 335, y: 230 }], radius: 18, flowSpeed: 135, targetNodeId: 'v1', required: true },
        { id: 'p-hold', points: [{ x: 360, y: 205 }, { x: 360, y: 135 }, { x: 225, y: 135 }, { x: 225, y: 205 }], radius: 16, flowSpeed: 120, open: true, required: false },
        { id: 'p2', points: [{ x: 385, y: 230 }, { x: 575, y: 230 }], radius: 18, flowSpeed: 140, open: false, targetNodeId: 'c1', required: true },
        { id: 'p3', points: [{ x: 600, y: 255 }, { x: 600, y: 392 }], radius: 18, flowSpeed: 150, open: true, required: true }
      ],
      nodes: [
        {
          id: 'c1',
          type: 'condenser',
          name: 'Auric Condenser',
          x: 600,
          y: 230,
          r: 26,
          active: false,
          accepts: ['auric'],
          outPipeId: 'p3',
          outDir: { x: 0, y: 1 },
          canClog: false,
          hint: 'Click to turn ON condensation before opening vapor flow.'
        },
        {
          id: 'v1',
          type: 'valve',
          name: 'Intake Valve',
          x: 360,
          y: 230,
          r: 24,
          routes: [
            { label: 'Holding Loop', pipeId: 'p-hold' },
            { label: 'To Condenser', pipeId: 'p2' }
          ],
          routeIndex: 0,
          canClog: false,
          hint: 'Switch to "To Condenser" to direct vapor into the alembic.'
        },
        {
          id: 'cool1',
          type: 'cooler',
          name: 'Cryo Vent',
          x: 775,
          y: 475,
          r: 24,
          targetFlaskIds: ['f1'],
          coolAmount: 24,
          maxCooldown: 3.5,
          hint: 'Click to cool the Auric Flask if temperature rises.'
        }
      ],
      flasks: [
        {
          id: 'f1',
          name: 'Auric Flask',
          x: 600,
          y: 484,
          w: 74,
          h: 88,
          mouthSide: 'any',
          targetFraction: 'auric',
          targetAmount: 10,
          startTemp: 28,
          ambientTemp: 24,
          passiveCoolRate: 1.8
        }
      ],
      resinEmitters: [],
      tutorialHints: [
        '1. Click the Auric Condenser (blue coil) to activate condensation.',
        '2. Click the Intake Valve to switch vapor to "To Condenser".',
        '3. Watch the Flask Temperature & the Gravity Counter (rotates every 5 actions).'
      ]
    },

    // =========================================================================
    // LEVEL 2: Resin Pressure Chamber (Medium)
    // =========================================================================
    {
      id: 2,
      title: 'Resin Pressure Chamber',
      difficulty: 'Medium',
      subtitle: 'Shifting Gravity & Hardening Resin Drips',
      description: 'Manage rising vapor pressure and route around dripping amber resin. Remember: every 5th valid action rotates gravity 90° clockwise!',
      timeLimit: null,
      world: {
        width: WORLD_WIDTH,
        height: WORLD_HEIGHT,
        wallPadding: 20,
        walls: [
          { x: 40, y: 45, w: 920, h: 16, kind: 'amber' },
          { x: 40, y: 562, w: 920, h: 20, kind: 'amber' },
          { x: 40, y: 61, w: 18, h: 501, kind: 'amber' },
          { x: 942, y: 61, w: 18, h: 501, kind: 'amber' },
          // Protective stone overhang shielding lower condenser from vertical drips
          { x: 560, y: 342, w: 150, h: 18, kind: 'amber' },
          // Central resin catch basin shelf
          { x: 425, y: 292, w: 74, h: 16, kind: 'amber' }
        ],
        segments: [
          // Flask funnel
          { x1: 725, y1: 375, x2: 765, y2: 432, thickness: 12, kind: 'glass' },
          { x1: 875, y1: 375, x2: 835, y2: 432, thickness: 12, kind: 'glass' },
          // Lower chute guiding c2 output up/across into flask mouth
          { x1: 680, y1: 482, x2: 755, y2: 455, thickness: 10, kind: 'copper' }
        ],
        fossils: [
          { type: 'insect', x: 145, y: 475, angle: -0.25, scale: 1.2 },
          { type: 'leaf', x: 870, y: 155, angle: 0.4, scale: 1.15 },
          { type: 'crystal', x: 90, y: 538, scale: 1.0 }
        ]
      },
      vaporSources: [
        {
          id: 'src-2',
          x: 118,
          y: 295,
          dirX: 1,
          dirY: 0,
          fraction: 'auric',
          interval: 0.48,
          speed: 96,
          pipeId: 'p-in'
        }
      ],
      pipes: [
        { id: 'p-in', points: [{ x: 135, y: 295 }, { x: 255, y: 295 }], radius: 18, flowSpeed: 150, targetNodeId: 'v1', required: true },
        { id: 'p-upper', points: [{ x: 295, y: 275 }, { x: 430, y: 175 }, { x: 605, y: 175 }], radius: 18, flowSpeed: 155, open: true, targetNodeId: 'c1', required: true },
        { id: 'p-out1', points: [{ x: 658, y: 175 }, { x: 800, y: 175 }, { x: 800, y: 382 }], radius: 18, flowSpeed: 165, open: true, required: true },
        { id: 'p-lower', points: [{ x: 295, y: 315 }, { x: 430, y: 420 }, { x: 605, y: 420 }], radius: 18, flowSpeed: 155, open: false, targetNodeId: 'c2', required: true },
        { id: 'p-out2', points: [{ x: 658, y: 420 }, { x: 760, y: 420 }], radius: 18, flowSpeed: 165, open: true, required: true }
      ],
      nodes: [
        {
          id: 'v1',
          type: 'valve',
          name: 'Split Valve',
          x: 280,
          y: 295,
          r: 24,
          routes: [
            { label: 'Upper Route', pipeId: 'p-upper' },
            { label: 'Lower Bypass', pipeId: 'p-lower' }
          ],
          routeIndex: 0,
          canClog: false,
          hint: 'Switch between Upper Route and shielded Lower Bypass.'
        },
        {
          id: 'c1',
          type: 'condenser',
          name: 'Upper Condenser',
          x: 632,
          y: 175,
          r: 25,
          active: false,
          accepts: ['auric'],
          outPipeId: 'p-out1',
          outDir: { x: 1, y: 0 },
          canClog: true,
          hint: 'Exposed to ceiling resin drips when gravity points Down!'
        },
        {
          id: 'c2',
          type: 'condenser',
          name: 'Lower Condenser',
          x: 632,
          y: 420,
          r: 25,
          active: false,
          accepts: ['auric'],
          outPipeId: 'p-out2',
          outDir: { x: 1, y: 0 },
          canClog: true,
          hint: 'Shielded beneath the amber ledge.'
        },
        {
          id: 'cool1',
          type: 'cooler',
          name: 'Cryo Coil',
          x: 895,
          y: 492,
          r: 24,
          targetFlaskIds: ['f1'],
          coolAmount: 26,
          maxCooldown: 4.0,
          hint: 'Cool the Auric Flask to prevent overheating.'
        }
      ],
      flasks: [
        {
          id: 'f1',
          name: 'Auric Flask',
          x: 800,
          y: 486,
          w: 74,
          h: 88,
          mouthSide: 'any',
          targetFraction: 'auric',
          targetAmount: 16,
          startTemp: 32,
          ambientTemp: 28,
          passiveCoolRate: 1.35
        }
      ],
      resinEmitters: [
        { id: 'r1', x: 632, y: 74, interval: 4.2, initialDelay: 2.4, hardenTime: 1.6, radius: 12 },
        { id: 'r2', x: 462, y: 74, interval: 4.8, initialDelay: 1.2, hardenTime: 1.6, radius: 11 }
      ],
      tutorialHints: [
        'Tip: Ceiling resin drips threaten the Upper Condenser under Down gravity.',
        'Switch the Split Valve to Lower Bypass or rotate gravity to steer drips away!'
      ]
    },

    // =========================================================================
    // LEVEL 3: Twin Elixir Laboratory (Medium-Hard)
    // =========================================================================
    {
      id: 3,
      title: 'Twin Elixir Laboratory',
      difficulty: 'Medium-Hard',
      subtitle: 'Dual Vapor Fractions & Independent Temperatures',
      description: 'Separate Auric and Cinnabar vapors into their matching flasks. Prevent cross-contamination and cool both flasks independently.',
      timeLimit: null,
      world: {
        width: WORLD_WIDTH,
        height: WORLD_HEIGHT,
        wallPadding: 20,
        walls: [
          { x: 40, y: 45, w: 920, h: 16, kind: 'amber' },
          { x: 40, y: 562, w: 920, h: 20, kind: 'amber' },
          { x: 40, y: 61, w: 18, h: 501, kind: 'amber' },
          { x: 942, y: 61, w: 18, h: 501, kind: 'amber' },
          // Protective caps over condensers
          { x: 495, y: 115, w: 90, h: 14, kind: 'amber' },
          { x: 495, y: 375, w: 90, h: 14, kind: 'amber' },
          // Divider shelf separating upper and lower flasks
          { x: 675, y: 365, w: 170, h: 16, kind: 'copper' }
        ],
        segments: [
          // Auric flask funnel
          { x1: 700, y1: 225, x2: 730, y2: 268, thickness: 10, kind: 'glass' },
          { x1: 820, y1: 225, x2: 790, y2: 268, thickness: 10, kind: 'glass' },
          // Cinnabar flask funnel
          { x1: 700, y1: 455, x2: 730, y2: 482, thickness: 10, kind: 'glass' },
          { x1: 820, y1: 455, x2: 790, y2: 482, thickness: 10, kind: 'glass' }
        ],
        fossils: [
          { type: 'leaf', x: 110, y: 305, angle: 0.2, scale: 1.0 },
          { type: 'insect', x: 890, y: 115, angle: -0.5, scale: 1.1 },
          { type: 'crystal', x: 85, y: 538, scale: 1.0 }
        ]
      },
      vaporSources: [
        {
          id: 'src-auric',
          x: 112,
          y: 175,
          dirX: 1,
          dirY: 0,
          fraction: 'auric',
          interval: 0.56,
          initialDelay: 2.0,
          speed: 92,
          pipeId: 'pa-in'
        },
        {
          id: 'src-crimson',
          x: 112,
          y: 445,
          dirX: 1,
          dirY: 0,
          fraction: 'crimson',
          interval: 0.62,
          initialDelay: 2.0,
          speed: 86,
          pipeId: 'pb-in'
        }
      ],
      pipes: [
        { id: 'pa-in', points: [{ x: 128, y: 175 }, { x: 255, y: 175 }], radius: 17, flowSpeed: 145, targetNodeId: 'va', required: true },
        { id: 'pa-good', points: [{ x: 305, y: 175 }, { x: 515, y: 175 }], radius: 17, flowSpeed: 150, open: true, targetNodeId: 'ca', required: true },
        { id: 'pa-cross', points: [{ x: 280, y: 200 }, { x: 280, y: 305 }, { x: 515, y: 425 }], radius: 17, flowSpeed: 140, open: false, targetNodeId: 'cb', required: false },
        { id: 'pa-out', points: [{ x: 565, y: 175 }, { x: 760, y: 175 }, { x: 760, y: 235 }], radius: 17, flowSpeed: 160, open: true, required: true },

        { id: 'pb-in', points: [{ x: 128, y: 445 }, { x: 255, y: 445 }], radius: 17, flowSpeed: 145, targetNodeId: 'vb', required: true },
        { id: 'pb-cross', points: [{ x: 280, y: 420 }, { x: 400, y: 305 }, { x: 515, y: 195 }], radius: 17, flowSpeed: 140, open: true, targetNodeId: 'ca', required: false },
        { id: 'pb-good', points: [{ x: 305, y: 445 }, { x: 515, y: 445 }], radius: 17, flowSpeed: 150, open: false, targetNodeId: 'cb', required: true },
        { id: 'pb-out', points: [{ x: 565, y: 445 }, { x: 760, y: 445 }, { x: 760, y: 465 }], radius: 17, flowSpeed: 160, open: true, required: true }
      ],
      nodes: [
        {
          id: 'va',
          type: 'valve',
          name: 'Auric Valve',
          x: 280,
          y: 175,
          r: 23,
          routes: [
            { label: 'Auric Line', pipeId: 'pa-good' },
            { label: 'Cross-Link', pipeId: 'pa-cross' }
          ],
          routeIndex: 0,
          canClog: false,
          hint: 'Keep routed to Auric Line.'
        },
        {
          id: 'vb',
          type: 'valve',
          name: 'Cinnabar Valve',
          x: 280,
          y: 445,
          r: 23,
          routes: [
            { label: 'Cross-Link (Mix!)', pipeId: 'pb-cross' },
            { label: 'Cinnabar Line', pipeId: 'pb-good' }
          ],
          routeIndex: 0,
          canClog: false,
          hint: 'Switch immediately to Cinnabar Line to stop cross-contamination!'
        },
        {
          id: 'ca',
          type: 'condenser',
          name: 'Auric Condenser',
          x: 540,
          y: 175,
          r: 24,
          active: false,
          accepts: ['auric'],
          outPipeId: 'pa-out',
          outDir: { x: 1, y: 0 },
          canClog: true,
          hint: 'Condenses Auric Vapor.'
        },
        {
          id: 'cb',
          type: 'condenser',
          name: 'Cinnabar Condenser',
          x: 540,
          y: 445,
          r: 24,
          active: false,
          accepts: ['crimson'],
          outPipeId: 'pb-out',
          outDir: { x: 1, y: 0 },
          canClog: true,
          hint: 'Condenses Cinnabar Vapor.'
        },
        {
          id: 'cool-a',
          type: 'cooler',
          name: 'Auric Cooler',
          x: 888,
          y: 312,
          r: 22,
          targetFlaskIds: ['fa'],
          coolAmount: 24,
          maxCooldown: 4.0
        },
        {
          id: 'cool-b',
          type: 'cooler',
          name: 'Cinnabar Cooler',
          x: 888,
          y: 515,
          r: 22,
          targetFlaskIds: ['fb'],
          coolAmount: 24,
          maxCooldown: 4.0
        }
      ],
      flasks: [
        {
          id: 'fa',
          name: 'Auric Flask',
          x: 760,
          y: 315,
          w: 70,
          h: 82,
          mouthSide: 'any',
          targetFraction: 'auric',
          targetAmount: 13,
          startTemp: 32,
          ambientTemp: 28,
          passiveCoolRate: 1.25
        },
        {
          id: 'fb',
          name: 'Cinnabar Flask',
          x: 760,
          y: 515,
          w: 70,
          h: 76,
          mouthSide: 'any',
          targetFraction: 'crimson',
          targetAmount: 13,
          startTemp: 34,
          ambientTemp: 28,
          passiveCoolRate: 1.25
        }
      ],
      resinEmitters: [
        { id: 'r1', x: 425, y: 74, interval: 4.0, initialDelay: 2.0, hardenTime: 1.6, radius: 11 },
        { id: 'r2', x: 645, y: 74, interval: 4.6, initialDelay: 3.2, hardenTime: 1.6, radius: 11 }
      ],
      tutorialHints: [
        '1. Switch Cinnabar Valve to "Cinnabar Line" to stop contamination.',
        '2. Activate both Auric & Cinnabar Condensers and monitor each flask temp.'
      ]
    },

    // =========================================================================
    // LEVEL 4: The Rotating Amber Vault (Hard)
    // =========================================================================
    {
      id: 4,
      title: 'The Rotating Amber Vault',
      difficulty: 'Hard',
      subtitle: 'Multi-Stage Chambers, Gravity Platforms & Resin Purgers',
      description: 'Adapt to all four gravity directions! Use gravity-sensitive platforms, resin-clearing purge jets, and sequential condensation chambers.',
      timeLimit: null,
      world: {
        width: WORLD_WIDTH,
        height: WORLD_HEIGHT,
        wallPadding: 20,
        walls: [
          { x: 40, y: 45, w: 920, h: 16, kind: 'amber' },
          { x: 40, y: 562, w: 920, h: 20, kind: 'amber' },
          { x: 40, y: 61, w: 18, h: 501, kind: 'amber' },
          { x: 942, y: 61, w: 18, h: 501, kind: 'amber' },
          // Vault chamber dividers
          { x: 485, y: 61, w: 16, h: 200, kind: 'amber' },
          { x: 485, y: 350, w: 16, h: 212, kind: 'amber' }
        ],
        segments: [
          // Auric funnel
          { x1: 155, y1: 420, x2: 192, y2: 468, thickness: 10, kind: 'glass' },
          { x1: 285, y1: 420, x2: 248, y2: 468, thickness: 10, kind: 'glass' },
          // Celestial funnel
          { x1: 715, y1: 420, x2: 752, y2: 468, thickness: 10, kind: 'glass' },
          { x1: 845, y1: 420, x2: 808, y2: 468, thickness: 10, kind: 'glass' }
        ],
        fossils: [
          { type: 'insect', x: 500, y: 515, angle: 0.15, scale: 1.2 },
          { type: 'leaf', x: 100, y: 270, angle: -0.3, scale: 1.0 },
          { type: 'crystal', x: 905, y: 265, scale: 1.15 }
        ]
      },
      gravityPlatforms: [
        { id: 'gp1', baseX: 280, baseY: 315, w: 120, h: 16, slideAxis: 'x', slideRange: 55 },
        { id: 'gp2', baseX: 640, baseY: 295, w: 16, h: 95, slideAxis: 'y', slideRange: 45 }
      ],
      baffles: [
        {
          id: 'baf1',
          x1: 290, y1: 355, x2: 390, y2: 405,
          altX1: 290, altY1: 405, altX2: 390, altY2: 355,
          thickness: 12
        }
      ],
      vaporSources: [
        {
          id: 'src-auric4',
          x: 112,
          y: 135,
          dirX: 1,
          dirY: 0,
          fraction: 'auric',
          interval: 0.54,
          speed: 96,
          pipeId: 'p4-a1'
        },
        {
          id: 'src-cel4',
          x: 888,
          y: 135,
          dirX: -1,
          dirY: 0,
          fraction: 'celestial',
          interval: 0.58,
          speed: 104,
          pipeId: 'p4-c1'
        }
      ],
      pipes: [
        { id: 'p4-a1', points: [{ x: 128, y: 135 }, { x: 235, y: 135 }], radius: 17, flowSpeed: 155, targetNodeId: 'c4-1', required: true },
        { id: 'p4-a2', points: [{ x: 285, y: 135 }, { x: 375, y: 135 }, { x: 375, y: 235 }], radius: 17, flowSpeed: 160, open: true, targetNodeId: 'c4-2', required: true },
        { id: 'p4-a3', points: [{ x: 375, y: 285 }, { x: 220, y: 385 }, { x: 220, y: 435 }], radius: 17, flowSpeed: 165, open: true, required: true },

        { id: 'p4-c1', points: [{ x: 872, y: 135 }, { x: 755, y: 135 }], radius: 17, flowSpeed: 160, targetNodeId: 'v4-1', required: true },
        { id: 'p4-c-vent', points: [{ x: 730, y: 160 }, { x: 730, y: 255 }, { x: 865, y: 255 }], radius: 16, flowSpeed: 140, open: true, required: false },
        { id: 'p4-c2', points: [{ x: 705, y: 135 }, { x: 605, y: 135 }], radius: 17, flowSpeed: 165, open: false, targetNodeId: 'c4-3', required: true },
        { id: 'p4-c3', points: [{ x: 580, y: 160 }, { x: 580, y: 375 }, { x: 780, y: 375 }, { x: 780, y: 435 }], radius: 17, flowSpeed: 170, open: true, required: true }
      ],
      nodes: [
        {
          id: 'c4-1',
          type: 'condenser',
          name: 'Stage 1 Auric Coil',
          x: 260,
          y: 135,
          r: 23,
          active: false,
          accepts: ['auric'],
          outPipeId: 'p4-a2',
          outDir: { x: 1, y: 0 },
          canClog: true,
          hint: 'Primary Auric condensation chamber.'
        },
        {
          id: 'c4-2',
          type: 'condenser',
          name: 'Stage 2 Refining Coil',
          x: 375,
          y: 260,
          r: 23,
          active: true,
          accepts: ['auric'],
          outPipeId: 'p4-a3',
          outDir: { x: 0, y: 1 },
          canClog: true,
          hint: 'Refines Auric elixir into the vault funnel.'
        },
        {
          id: 'v4-1',
          type: 'valve',
          name: 'Ether Diverter',
          x: 730,
          y: 135,
          r: 23,
          routes: [
            { label: 'Holding Vent', pipeId: 'p4-c-vent' },
            { label: 'To Ether Coil', pipeId: 'p4-c2' }
          ],
          routeIndex: 0,
          canClog: false
        },
        {
          id: 'c4-3',
          type: 'condenser',
          name: 'Ether Condenser',
          x: 580,
          y: 135,
          r: 23,
          active: false,
          accepts: ['celestial'],
          outPipeId: 'p4-c3',
          outDir: { x: 0, y: 1 },
          canClog: true
        },
        {
          id: 'purge-l',
          type: 'purger',
          name: 'West Resin Purger',
          x: 345,
          y: 195,
          r: 22,
          purgeRadius: 135,
          maxCooldown: 3.5,
          hint: 'Clears hardened resin near West chambers!'
        },
        {
          id: 'purge-r',
          type: 'purger',
          name: 'East Resin Purger',
          x: 635,
          y: 195,
          r: 22,
          purgeRadius: 135,
          maxCooldown: 3.5,
          hint: 'Clears hardened resin near East chambers!'
        },
        {
          id: 'baf-ctrl',
          type: 'baffle',
          name: 'Vault Gate',
          x: 340,
          y: 380,
          r: 18,
          baffleId: 'baf1',
          hint: 'Toggles the amber deflector gate.'
        },
        {
          id: 'cool4-1',
          type: 'cooler',
          name: 'West Cryo Valve',
          x: 105,
          y: 500,
          r: 22,
          targetFlaskIds: ['f4-a'],
          coolAmount: 26,
          maxCooldown: 4.0
        },
        {
          id: 'cool4-2',
          type: 'cooler',
          name: 'East Cryo Valve',
          x: 895,
          y: 500,
          r: 22,
          targetFlaskIds: ['f4-c'],
          coolAmount: 26,
          maxCooldown: 4.0
        }
      ],
      flasks: [
        {
          id: 'f4-a',
          name: 'Auric Flask',
          x: 220,
          y: 505,
          w: 70,
          h: 82,
          mouthSide: 'any',
          targetFraction: 'auric',
          targetAmount: 15,
          startTemp: 34,
          ambientTemp: 30,
          passiveCoolRate: 1.15
        },
        {
          id: 'f4-c',
          name: 'Ether Flask',
          x: 780,
          y: 505,
          w: 70,
          h: 82,
          mouthSide: 'any',
          targetFraction: 'celestial',
          targetAmount: 15,
          startTemp: 36,
          ambientTemp: 30,
          passiveCoolRate: 1.1
        }
      ],
      resinEmitters: [
        { id: 'r4-1', x: 260, y: 74, interval: 3.2, initialDelay: 1.5, hardenTime: 1.5, radius: 11 },
        { id: 'r4-2', x: 580, y: 74, interval: 3.0, initialDelay: 2.2, hardenTime: 1.5, radius: 11 },
        { id: 'r4-3', x: 375, y: 74, interval: 3.8, initialDelay: 2.8, hardenTime: 1.5, radius: 11 }
      ],
      tutorialHints: [
        'Use the West & East Resin Purgers before hardened resin seals the condensers!',
        'Watch sliding gravity platforms and keep both flasks cool.'
      ]
    },

    // =========================================================================
    // LEVEL 5: Grand Amber Crucible (Hard)
    // =========================================================================
    {
      id: 5,
      title: 'Grand Amber Crucible',
      difficulty: 'Hard',
      subtitle: 'Final Purification Sequence — Three Elixirs Under Pressure',
      description: 'Master all alembic mechanics simultaneously! Isolate Auric, Cinnabar, and Ether elixirs using limited coolant charges before time runs out.',
      timeLimit: 180,
      world: {
        width: WORLD_WIDTH,
        height: WORLD_HEIGHT,
        wallPadding: 20,
        walls: [
          { x: 35, y: 45, w: 930, h: 16, kind: 'amber' },
          { x: 35, y: 562, w: 930, h: 20, kind: 'amber' },
          { x: 35, y: 61, w: 18, h: 501, kind: 'amber' },
          { x: 947, y: 61, w: 18, h: 501, kind: 'amber' },
          // Crucible chamber dividers
          { x: 338, y: 290, w: 14, h: 272, kind: 'amber' },
          { x: 648, y: 290, w: 14, h: 272, kind: 'amber' }
        ],
        segments: [
          { x1: 130, y1: 425, x2: 162, y2: 472, thickness: 10, kind: 'glass' },
          { x1: 250, y1: 425, x2: 218, y2: 472, thickness: 10, kind: 'glass' },

          { x1: 440, y1: 425, x2: 472, y2: 472, thickness: 10, kind: 'glass' },
          { x1: 560, y1: 425, x2: 528, y2: 472, thickness: 10, kind: 'glass' },

          { x1: 750, y1: 425, x2: 782, y2: 472, thickness: 10, kind: 'glass' },
          { x1: 870, y1: 425, x2: 838, y2: 472, thickness: 10, kind: 'glass' }
        ],
        fossils: [
          { type: 'insect', x: 92, y: 370, angle: -0.35, scale: 1.15 },
          { type: 'insect', x: 905, y: 370, angle: 0.4, scale: 1.15 },
          { type: 'leaf', x: 500, y: 84, angle: 0.1, scale: 1.2 },
          { type: 'crystal', x: 75, y: 538, scale: 1.1 },
          { type: 'crystal', x: 925, y: 538, scale: 1.1 }
        ]
      },
      gravityPlatforms: [
        { id: 'gp5-1', baseX: 460, baseY: 315, w: 80, h: 14, slideAxis: 'x', slideRange: 45 }
      ],
      vaporSources: [
        {
          id: 'src5-a',
          x: 92,
          y: 140,
          dirX: 1,
          dirY: 0,
          fraction: 'auric',
          interval: 0.56,
          speed: 98,
          pipeId: 'p5-a1'
        },
        {
          id: 'src5-b',
          x: 500,
          y: 100,
          dirX: 0,
          dirY: 1,
          fraction: 'crimson',
          interval: 0.58,
          speed: 92,
          pipeId: 'p5-b1'
        },
        {
          id: 'src5-c',
          x: 908,
          y: 140,
          dirX: -1,
          dirY: 0,
          fraction: 'celestial',
          interval: 0.56,
          speed: 106,
          pipeId: 'p5-c1'
        }
      ],
      pipes: [
        // Auric network (left)
        { id: 'p5-a1', points: [{ x: 108, y: 140 }, { x: 190, y: 140 }], radius: 16, flowSpeed: 160, targetNodeId: 'v5-a', required: true },
        { id: 'p5-a-loop', points: [{ x: 215, y: 115 }, { x: 215, y: 78 }, { x: 115, y: 78 }, { x: 115, y: 115 }], radius: 15, flowSpeed: 140, open: true, required: false },
        { id: 'p5-a2', points: [{ x: 215, y: 165 }, { x: 215, y: 245 }], radius: 16, flowSpeed: 165, open: false, targetNodeId: 'c5-a', required: true },
        { id: 'p5-a3', points: [{ x: 215, y: 295 }, { x: 190, y: 375 }, { x: 190, y: 440 }], radius: 16, flowSpeed: 170, open: true, required: true },

        // Cinnabar network (center)
        { id: 'p5-b1', points: [{ x: 500, y: 115 }, { x: 500, y: 170 }], radius: 16, flowSpeed: 155, targetNodeId: 'v5-b', required: true },
        { id: 'p5-b-loop', points: [{ x: 475, y: 195 }, { x: 390, y: 195 }, { x: 390, y: 120 }, { x: 475, y: 120 }], radius: 15, flowSpeed: 140, open: true, required: false },
        { id: 'p5-b2', points: [{ x: 500, y: 220 }, { x: 500, y: 270 }], radius: 16, flowSpeed: 165, open: false, targetNodeId: 'c5-b', required: true },
        { id: 'p5-b3', points: [{ x: 500, y: 320 }, { x: 500, y: 380 }], radius: 16, flowSpeed: 165, open: true, targetNodeId: 'c5-b2', required: true },
        { id: 'p5-b4', points: [{ x: 500, y: 418 }, { x: 500, y: 448 }], radius: 16, flowSpeed: 170, open: true, required: true },

        // Ether network (right)
        { id: 'p5-c1', points: [{ x: 892, y: 140 }, { x: 810, y: 140 }], radius: 16, flowSpeed: 165, targetNodeId: 'v5-c', required: true },
        { id: 'p5-c-loop', points: [{ x: 785, y: 115 }, { x: 785, y: 78 }, { x: 885, y: 78 }, { x: 885, y: 115 }], radius: 15, flowSpeed: 140, open: true, required: false },
        { id: 'p5-c2', points: [{ x: 785, y: 165 }, { x: 785, y: 245 }], radius: 16, flowSpeed: 165, open: false, targetNodeId: 'c5-c', required: true },
        { id: 'p5-c3', points: [{ x: 785, y: 295 }, { x: 810, y: 375 }, { x: 810, y: 440 }], radius: 16, flowSpeed: 170, open: true, required: true }
      ],
      nodes: [
        {
          id: 'v5-a',
          type: 'valve',
          name: 'Auric Intake',
          x: 215,
          y: 140,
          r: 22,
          routes: [
            { label: 'Hold Loop', pipeId: 'p5-a-loop' },
            { label: 'Auric Chamber', pipeId: 'p5-a2' }
          ],
          routeIndex: 0,
          canClog: false
        },
        {
          id: 'c5-a',
          type: 'condenser',
          name: 'Auric Chamber',
          x: 215,
          y: 270,
          r: 23,
          active: false,
          accepts: ['auric'],
          outPipeId: 'p5-a3',
          outDir: { x: 0, y: 1 },
          canClog: true
        },
        {
          id: 'v5-b',
          type: 'valve',
          name: 'Cinnabar Intake',
          x: 500,
          y: 195,
          r: 22,
          routes: [
            { label: 'Hold Loop', pipeId: 'p5-b-loop' },
            { label: 'Cinnabar Chamber', pipeId: 'p5-b2' }
          ],
          routeIndex: 0,
          canClog: false
        },
        {
          id: 'c5-b',
          type: 'condenser',
          name: 'Cinnabar Chamber',
          x: 500,
          y: 295,
          r: 23,
          active: false,
          accepts: ['crimson'],
          outPipeId: 'p5-b3',
          outDir: { x: 0, y: 1 },
          canClog: true
        },
        {
          id: 'c5-b2',
          type: 'condenser',
          name: 'Crucible Polisher',
          x: 500,
          y: 398,
          r: 20,
          active: true,
          accepts: ['crimson'],
          outPipeId: 'p5-b4',
          outDir: { x: 0, y: 1 },
          canClog: false
        },
        {
          id: 'v5-c',
          type: 'valve',
          name: 'Ether Intake',
          x: 785,
          y: 140,
          r: 22,
          routes: [
            { label: 'Hold Loop', pipeId: 'p5-c-loop' },
            { label: 'Ether Chamber', pipeId: 'p5-c2' }
          ],
          routeIndex: 0,
          canClog: false
        },
        {
          id: 'c5-c',
          type: 'condenser',
          name: 'Ether Chamber',
          x: 785,
          y: 270,
          r: 23,
          active: false,
          accepts: ['celestial'],
          outPipeId: 'p5-c3',
          outDir: { x: 0, y: 1 },
          canClog: true
        },
        {
          id: 'purge5-l',
          type: 'purger',
          name: 'West Crucible Purger',
          x: 285,
          y: 240,
          r: 21,
          purgeRadius: 130,
          maxCooldown: 3.5
        },
        {
          id: 'purge5-r',
          type: 'purger',
          name: 'East Crucible Purger',
          x: 715,
          y: 240,
          r: 21,
          purgeRadius: 130,
          maxCooldown: 3.5
        },
        {
          id: 'cool5-l',
          type: 'cooler',
          name: 'West Coolant Bank',
          x: 92,
          y: 505,
          r: 22,
          targetFlaskIds: ['f5-a', 'f5-b'],
          coolAmount: 25,
          maxCooldown: 3.5,
          charges: 5,
          hint: 'Limited charges (5)! Cools Auric & Cinnabar flasks.'
        },
        {
          id: 'cool5-r',
          type: 'cooler',
          name: 'East Coolant Bank',
          x: 908,
          y: 505,
          r: 22,
          targetFlaskIds: ['f5-b', 'f5-c'],
          coolAmount: 25,
          maxCooldown: 3.5,
          charges: 5,
          hint: 'Limited charges (5)! Cools Cinnabar & Ether flasks.'
        }
      ],
      flasks: [
        {
          id: 'f5-a',
          name: 'Auric Flask',
          x: 190,
          y: 508,
          w: 66,
          h: 80,
          mouthSide: 'any',
          targetFraction: 'auric',
          targetAmount: 13,
          startTemp: 34,
          ambientTemp: 30,
          passiveCoolRate: 1.15
        },
        {
          id: 'f5-b',
          name: 'Cinnabar Flask',
          x: 500,
          y: 508,
          w: 66,
          h: 80,
          mouthSide: 'any',
          targetFraction: 'crimson',
          targetAmount: 13,
          startTemp: 35,
          ambientTemp: 31,
          passiveCoolRate: 1.15
        },
        {
          id: 'f5-c',
          name: 'Ether Flask',
          x: 810,
          y: 508,
          w: 66,
          h: 80,
          mouthSide: 'any',
          targetFraction: 'celestial',
          targetAmount: 13,
          startTemp: 36,
          ambientTemp: 31,
          passiveCoolRate: 1.1
        }
      ],
      resinEmitters: [
        { id: 'r5-1', x: 215, y: 72, interval: 2.8, initialDelay: 1.5, hardenTime: 1.4, radius: 11 },
        { id: 'r5-2', x: 500, y: 72, interval: 3.1, initialDelay: 2.2, hardenTime: 1.4, radius: 11 },
        { id: 'r5-3', x: 785, y: 72, interval: 2.8, initialDelay: 2.8, hardenTime: 1.4, radius: 11 }
      ],
      tutorialHints: [
        '1. Activate all 3 Chambers before switching the Intake Valves open!',
        '2. Coolant Banks have 5 charges each. Purge resin around the chambers regularly.'
      ]
    }
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LEVELS;
  } else {
    root.AmberAlembic = root.AmberAlembic || {};
    root.AmberAlembic.LEVELS = LEVELS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
