/* ==========================================================================
   DUNGEON OF POKÉMON — Editable Game Configuration (4 Unique Phase Maps)
   Each Phase has its own unique 960x540 16-bit dungeon artwork and exact
   1-to-1 mapped platforms, staircases, pillars, ladders, and exit doors.
   ========================================================================== */

window.GAME_CONFIG = {
  SAVE_KEY: "dungeon_of_pokemon_part1_save_v3",
  VIRTUAL_WIDTH: 960,
  VIRTUAL_HEIGHT: 540,

  /* ------------------------------------------------------------------------
     1. DIFFICULTY & PLAYER PHYSICS
     ------------------------------------------------------------------------ */
  DIFFICULTY: {
    playerMaxHp: 6,
    playerSpeed: 250,
    jumpSpeed: 635,          // ~146px height, ~228px horizontal reach
    climbSpeed: 180,
    gravity: 1380,
    invulnDuration: 1.15,
    coyoteTime: 0.12,
    jumpBuffer: 0.13,
    enemyDamageScale: 1.0
  },

  /* ------------------------------------------------------------------------
     2. WEAPONS & REAL FINITE AMMO (No Infinite Spam!)
     ------------------------------------------------------------------------ */
  WEAPONS: {
    bow: {
      id: "bow",
      name: "Wooden Bow",
      shortName: "BOW",
      startAmmo: 16,
      maxAmmo: 24,
      minSpeed: 400,
      maxSpeed: 775,
      gravity: 620,
      damage: 16,
      cooldown: 0.22,
      color: "#ffe28a"
    },
    bomb: {
      id: "bomb",
      name: "Iron Bomb",
      shortName: "BOMB",
      startAmmo: 5,
      maxAmmo: 8,
      minSpeed: 260,
      maxSpeed: 545,
      gravity: 950,
      damage: 42,
      blastRadius: 96,
      fuseTime: 1.35,
      cooldown: 0.5,
      color: "#ff9f43"
    },
    flintlock: {
      id: "flintlock",
      name: "Old Flintlock",
      shortName: "FLINT",
      startAmmo: 6,
      maxAmmo: 10,
      minSpeed: 860,
      maxSpeed: 980,
      gravity: 55,
      damage: 32,
      cooldown: 0.6,
      color: "#d9f6ff"
    }
  },

  /* ------------------------------------------------------------------------
     3. DISTINCT 1-TO-1 COLLISION GEOMETRIES FOR ALL 4 UNIQUE PHASE MAPS
     ------------------------------------------------------------------------ */
  MAP_GEOMETRIES: {
    // PHASE 1: Crystal Entryway (map_phase1.jpg — exact uploaded image)
    phase1: {
      solids: [
        { x: 0,   y: 0,   w: 960, h: 62  },
        { x: 0,   y: 0,   w: 58,  h: 540 },
        { x: 904, y: 0,   w: 56,  h: 248 },
        { x: 904, y: 326, w: 56,  h: 214 },
        { x: 58,  y: 320, w: 362, h: 66  },
        { x: 58,  y: 386, w: 230, h: 154 },
        { x: 672, y: 452, w: 232, h: 88  }
      ],
      platforms: [
        { x: 478, y: 320, w: 134, h: 24 },
        { x: 642, y: 192, w: 158, h: 24 },
        { x: 772, y: 320, w: 136, h: 24 }
      ],
      ladders: [
        { x: 804, y: 316, w: 34, h: 138 }
      ],
      hazards: [
        { x: 288, y: 496, w: 384, h: 44 }
      ],
      exitDoor: { x: 868, y: 246, w: 46, h: 76 },
      chestPos: { x: 134, y: 288, w: 42, h: 32 },
      torches: [{ x: 162, y: 196 }, { x: 668, y: 254 }, { x: 866, y: 200 }]
    },

    // PHASE 2: Sunken Torch Vaults (map_phase2.jpg — Raised Torch Bridge + Stone Stairs)
    phase2: {
      solids: [
        { x: 0,   y: 0,   w: 960, h: 62  },
        { x: 0,   y: 0,   w: 58,  h: 540 },
        { x: 902, y: 0,   w: 58,  h: 210 },
        { x: 902, y: 324, w: 58,  h: 216 },
        { x: 58,  y: 320, w: 360, h: 66  }, // Left mossy ledge
        { x: 58,  y: 386, w: 230, h: 154 },
        { x: 670, y: 452, w: 234, h: 88  }  // Lower-right crystal floor
      ],
      platforms: [
        { x: 376, y: 286, w: 324, h: 26 },  // Central raised torch-lit stone bridge
        { x: 734, y: 416, w: 118, h: 18 },  // Stone staircase step 1
        { x: 768, y: 380, w: 118, h: 18 },  // Stone staircase step 2
        { x: 804, y: 346, w: 100, h: 18 },  // Stone staircase step 3
        { x: 830, y: 318, w: 76,  h: 18 }   // Upper landing at arched exit doorway
      ],
      ladders: [],
      hazards: [
        { x: 288, y: 496, w: 384, h: 44 }
      ],
      exitDoor: { x: 848, y: 222, w: 54, h: 98 },
      chestPos: { x: 134, y: 288, w: 42, h: 32 },
      torches: [{ x: 162, y: 196 }, { x: 432, y: 244 }, { x: 650, y: 244 }, { x: 814, y: 192 }]
    },

    // PHASE 3: Abyssal Cavern Depths (map_phase3.jpg — Ruined Pillar & Floating Chasm)
    phase3: {
      solids: [
        { x: 0,   y: 0,   w: 960, h: 62  },
        { x: 0,   y: 0,   w: 58,  h: 540 },
        { x: 912, y: 0,   w: 48,  h: 222 },
        { x: 912, y: 326, w: 48,  h: 214 },
        { x: 58,  y: 320, w: 362, h: 66  }, // Left crystal ledge
        { x: 58,  y: 386, w: 230, h: 154 },
        { x: 672, y: 452, w: 240, h: 88  }  // Lower-right crystal floor
      ],
      platforms: [
        { x: 432, y: 346, w: 78,  h: 22 },  // Collapsed stone pillar step
        { x: 546, y: 318, w: 84,  h: 22 },  // Mid-chasm floating mossy slab
        { x: 708, y: 320, w: 204, h: 24 }   // Right temple terrace -> arched exit doorway
      ],
      ladders: [],
      hazards: [
        { x: 288, y: 496, w: 384, h: 44 }
      ],
      exitDoor: { x: 874, y: 226, w: 46, h: 94 },
      chestPos: { x: 136, y: 288, w: 42, h: 32 },
      torches: [{ x: 162, y: 196 }, { x: 668, y: 254 }, { x: 758, y: 200 }, { x: 866, y: 200 }]
    },

    // FINAL BOSS: Ember Sanctum (map_boss.jpg — Full Flat Battle Floor + 2 Dodging Platforms)
    boss: {
      solids: [
        { x: 0,   y: 0,   w: 960, h: 62  },
        { x: 0,   y: 0,   w: 58,  h: 540 },
        { x: 902, y: 0,   w: 58,  h: 540 },
        { x: 58,  y: 452, w: 846, h: 88  }  // Continuous flat stone battle floor (no pit!)
      ],
      platforms: [
        { x: 248, y: 320, w: 132, h: 24 },  // Left floating mossy dodging platform
        { x: 542, y: 320, w: 154, h: 24 },  // Right floating mossy dodging platform
        { x: 786, y: 372, w: 86,  h: 24 }   // Gardevoir's stone shrine pedestal
      ],
      ladders: [],
      hazards: [],
      exitDoor: null,
      chestPos: { x: 112, y: 420, w: 42, h: 32 },
      torches: [{ x: 162, y: 196 }, { x: 668, y: 254 }, { x: 866, y: 200 }]
    }
  },

  /* ------------------------------------------------------------------------
     4. STORY DIALOGUE & NARRATION (Original English)
     ------------------------------------------------------------------------ */
  STORY: {
    introBeats: [
      {
        scene: "village",
        speaker: "NARRATOR",
        text: "In a quiet, old-time valley far from any legend, a boy named Neon lived an ordinary life — mending arrows by lantern light and knowing nothing of the Pokémon world."
      },
      {
        scene: "letter",
        speaker: "NARRATOR",
        showLetter: true,
        letterLines: [
          "Darkness has fallen over the Pokémon world. Wild Pokémon beneath the ancient crystal caverns have been driven into a frenzy, blocking every road.",
          "Gardevoir — the guardian who keeps the balance between our lands — has been sealed deep inside the Ember Sanctum by a raging Charizard.",
          "No trainer can reach her alone. Step through the light when it calls, and bring Gardevoir back safely."
        ],
        text: "One misty evening, a wax-sealed letter arrived on Neon's doorstep from a very distant land. Its message spoke of a world in danger — and a guardian named Gardevoir."
      },
      {
        scene: "portal",
        speaker: "NEON",
        text: "A... Pokémon world? I don't even know what a Pokémon is, and I have none of my own. Wait — the air is tearing open! The floor beneath me—!"
      },
      {
        scene: "portal_flash",
        speaker: "NARRATOR",
        text: "A swirling cyan portal pulled Neon out of his quiet cottage and dropped him onto the mossy stones of an ancient underground dungeon, clutching only his wooden bow and a quiver of arrows."
      }
    ],

    npcs: {
      mira: {
        name: "TRAINER MIRA",
        portrait: "mira",
        lines: [
          "Whoa — you just stepped out of a rift! You don't have a single Pokémon or Poké Ball, just a bow and arrows.",
          "Stay sharp, Neon! Butterfree, Zubat, and Rattata will actively hunt you down — watch for their attack flash before they strike!",
          "Your arrows aren't infinite, so aim carefully! Defeated foes and chests drop extra quivers. Cross the platforms and enter the glowing right-side doorway!"
        ],
        afterLines: [
          "Defeat enemies for arrow drops, dodge Zubat's dives, and head through the glowing cyan doorway on the right!"
        ]
      },
      bram: {
        name: "RANGER BRAM",
        portrait: "bram",
        unlockWeapon: "bomb",
        lines: [
          "You survived the Crystal Entryway! Welcome to the Sunken Torch Vaults — watch out for the raised torch bridge ahead.",
          "Marowak hurls returning bone boomerangs, Meowth stalks and pounces, and a wounded Onix bull-rushes anyone on the stone floor.",
          "Take my satchel of old iron powder bombs! Hold to aim the arc, release to blast heavy foes — and grab bomb pouches dropped in battle."
        ],
        afterLines: [
          "Switch between Bow (1) and Bombs (2). Climb the stone stairs on the right to reach the arched doorway!"
        ]
      },
      orin: {
        name: "KEEPER ORIN",
        portrait: "orin",
        unlockWeapon: "flintlock",
        lines: [
          "At last, the traveler summoned by our letter! Beyond these Abyssal Depths lies the Ember Sanctum where Charizard guards Gardevoir.",
          "Haunter teleports behind you to cast shadow orbs, Graveler curls into a fast rollout, and Houndoom chases with flame bursts.",
          "Take this antique black-powder flintlock! Shots are limited, so save them for tough foes — free Gardevoir, Neon!"
        ],
        afterLines: [
          "Use [3] for the Old Flintlock. Leap across the ruined chasm pillars to the eastern temple doorway!"
        ]
      }
    },

    bossIntro: [
      {
        speaker: "GARDEVOIR",
        portrait: "gardevoir",
        text: "Traveler... you came from beyond the rift! Watch the floating platforms — Charizard's dive-bombs and flame sweeps cover the whole floor!"
      },
      {
        speaker: "NEON",
        portrait: "neon",
        text: "Hold on, Gardevoir! I'll dodge his flames, watch my shots, and break that crystal cage open!"
      }
    ],

    endingParagraphs: [
      "With a final thunderous roar, Charizard yields and retreats into the upper vents of the cavern. The cyan crystal cage shatters into harmless sparks, freeing Gardevoir at last.",
      "Exhausted yet grateful, Gardevoir steadies Neon and weaves a shimmering return portal between the ancient dungeon bricks. Together, they step out of the cavern and back into Neon's quiet, old-time world.",
      "Gardevoir is safe for now — but the mystery of who sent the letter, and why the Pokémon world fell into chaos, has only just begun."
    ]
  },

  /* ------------------------------------------------------------------------
     5. ENEMY STATS (Aggressive, Smart AI — Tune Difficulty Here!)
     ------------------------------------------------------------------------ */
  ENEMIES: {
    butterfree: { name: "Butterfree", hp: 28, speed: 95,  damage: 1, w: 60, h: 52, behavior: "butterfree" },
    zubat:      { name: "Zubat",      hp: 22, speed: 125, damage: 1, w: 70, h: 38, behavior: "zubat" },
    rattata:    { name: "Rattata",    hp: 26, speed: 135, damage: 1, w: 54, h: 38, behavior: "rattata" },

    marowak:    { name: "Marowak",    hp: 48, speed: 105, damage: 1, w: 60, h: 52, behavior: "marowak" },
    meowth:     { name: "Meowth",     hp: 38, speed: 165, damage: 1, w: 46, h: 48, behavior: "meowth" },
    onix:       { name: "Weak Onix",  hp: 82, speed: 95,  damage: 1, w: 74, h: 66, behavior: "onix" },

    haunter:    { name: "Haunter",    hp: 58, speed: 110, damage: 1, w: 58, h: 52, behavior: "haunter" },
    graveler:   { name: "Graveler",   hp: 78, speed: 135, damage: 1, w: 70, h: 52, behavior: "graveler" },
    houndoom:   { name: "Houndoom",   hp: 68, speed: 155, damage: 1, w: 56, h: 52, behavior: "houndoom" },

    charizard:  { name: "Charizard",  hp: 280, speed: 165, damage: 1, w: 136, h: 116, behavior: "charizard" }
  },

  /* ------------------------------------------------------------------------
     6. FOUR UNIQUE PHASES (Zero Reused Maps Across Phases!)
     ------------------------------------------------------------------------ */
  PHASES: [
    {
      id: "phase1",
      mapKey: "phase1",
      phaseNumber: 1,
      subtitle: "PHASE 1 · EASY",
      title: "CRYSTAL ENTRYWAY",
      spawn: { x: 86, y: 264 },
      npcs: [{ id: "mira", x: 238, y: 262 }],
      enemies: [
        { type: "zubat",      x: 420, y: 135 },
        { type: "butterfree", x: 650, y: 120 },
        { type: "rattata",    x: 505, y: 280 },
        { type: "rattata",    x: 710, y: 410 }
      ]
    },
    {
      id: "phase2",
      mapKey: "phase2",
      phaseNumber: 2,
      subtitle: "PHASE 2 · MEDIUM",
      title: "SUNKEN TORCH VAULTS",
      spawn: { x: 86, y: 264 },
      npcs: [{ id: "bram", x: 238, y: 260 }],
      enemies: [
        { type: "meowth",  x: 460, y: 236 },
        { type: "marowak", x: 610, y: 232 },
        { type: "onix",    x: 710, y: 382 },
        { type: "zubat",   x: 520, y: 120 }
      ]
    },
    {
      id: "phase3",
      mapKey: "phase3",
      phaseNumber: 3,
      subtitle: "PHASE 3 · HARD",
      title: "ABYSSAL CAVERN DEPTHS",
      spawn: { x: 86, y: 264 },
      npcs: [{ id: "orin", x: 238, y: 262 }],
      enemies: [
        { type: "haunter",  x: 470, y: 145 },
        { type: "graveler", x: 740, y: 266 },
        { type: "houndoom", x: 725, y: 398 },
        { type: "haunter",  x: 690, y: 135 }
      ]
    },
    {
      id: "boss",
      mapKey: "boss",
      phaseNumber: 4,
      subtitle: "FINAL BOSS",
      title: "EMBER SANCTUM",
      isBossRoom: true,
      spawn: { x: 100, y: 396 },
      gardevoirPos: { x: 808, y: 302 },
      npcs: [],
      enemies: [
        { type: "charizard", x: 560, y: 135 }
      ]
    }
  ]
};
