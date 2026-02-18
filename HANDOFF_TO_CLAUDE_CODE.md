# Movement Sandbox - Handoff Document for Claude Code

## Project Overview

This is a physics sandbox for a potential 5v5 competitive esport game. It's a single HTML file (`movement_sandbox.html`) containing all game logic, rendering, and a level editor. The immediate goal is to add multiplayer support.

## Current State

The game is fully playable single-player with sophisticated physics and two distinct "bounce" mechanics that reward precise timing.

### File Location
- Main file: `movement_sandbox.html` (single self-contained HTML file, ~3900 lines)
- Should be provided alongside this document

---

## Core Architecture

### Physics System
- **Fixed timestep**: 240Hz (`PHYSICS_TIMESTEP = 1/240`)
- **Unit system**: 1 game unit = 100 pixels
- **World size**: 8.0 × 6.0 units (800×600 pixels at 1:1 scale)
- **Player**: Circle with configurable radius (default 0.075 units)

### Rendering
- Canvas-based, runs at display refresh rate
- Physics accumulator pattern separates render from physics

### Input
- WASD/Arrow keys for movement
- Spacebar for both bounce mechanics
- Shift for brake system
- Mouse position tracked for brake boost direction

---

## Key Game Mechanics

### 1. Wall Bounce
When the player hits a wall, they can press spacebar within a timing window to "bounce" off with preserved/amplified speed.

**Variables:**
- `bounceWindow` (default 0.1s) - timing window
- `maxBounceEfficiency` (default 1.5 = 150%) - max speed multiplier
- `efficiencyExponent` - curve steepness for timing
- `efficiencyOffset` - minimum efficiency floor
- `efficiencySegmentsEnabled` / `efficiencySegments` - quantize accuracy into discrete tiers
- `autoMaxAccuracy` - cheat mode for testing

**Flow:**
1. Player collides with wall → collision time recorded in `wallCollisionStates` Map
2. Player presses spacebar → `lastSpacebarPressTime` recorded
3. Each physics tick checks if both events are within `bounceWindow`
4. If valid, calculates accuracy based on time difference, applies velocity boost in wall normal direction

### 2. Brake Bounce (Energy System)
Player can hold Shift to brake, converting lost speed into stored energy. When reaching zero speed, pressing spacebar (timed correctly) launches them toward the mouse cursor.

**Variables:**
- `brakeMultiplier` (0.95) - multiplicative deceleration per tick
- `brakeSubtraction` (0.5) - subtractive deceleration (u/s)
- `maxEnergy` (100) - energy cap
- `currentEnergy` - current stored energy
- `energyDecayRate` (10) - energy lost per second after delay
- `energyDecayDelay` (0.5s) - grace period before decay starts
- `brakeLaunchWindow` (0.1s) - timing window for brake bounce

**Flow:**
1. Hold Shift → acceleration disabled, brake applied, speed converted to energy
2. System tracks when player reaches zero speed (`reachedZeroSpeedTime`)
3. Spacebar while braking records time and direction toward mouse (`brakeBoostSpacebarTime`, `brakeBoostDirection`)
4. If spacebar and zero-speed are within `brakeLaunchWindow`, energy boost fires
5. After successful boost, `shiftDisabledUntilRelease = true` prevents immediate re-braking

**Additional energy sources:**
- Speed clamping also adds excess speed to energy (if you exceed max speed, overflow goes to energy)

---

## Settings Architecture

### Per-Level Settings (saved in each level)
- `acceleration`, `maxSpeed`
- `gravity`, `gravityEnabled`
- `inputEnabled` (w/a/s/d toggles)
- `playerStart`, `goal` positions
- `walls` array

### Global Settings (saved once per file, apply to all levels)
**Bounce Settings:**
- `bounceWindow`, `maxBounceEfficiency`, `efficiencyExponent`, `efficiencyOffset`
- `efficiencySegmentsEnabled`, `efficiencySegments`, `autoMaxAccuracy`

**Friction Settings:**
- `friction`, `frictionEnabled`, `frictionMode`, `frictionOnlyWhenNotAccelerating`

**Energy Settings:**
- `brakeMultiplier`, `brakeSubtraction`, `maxEnergy`
- `energyDecayRate`, `energyDecayDelay`, `brakeLaunchWindow`

### Save File Format
```json
{
  "version": 1,
  "currentLevel": 0,
  "global": { /* all global settings */ },
  "levels": [
    {
      "walls": [...],
      "physics": { /* per-level settings */ },
      "input": { "w": true, "a": true, "s": true, "d": true },
      "playerStart": { "x": 4, "y": 3 },
      "goal": { "x": 7, "y": 1, "radius": 0.3 }
    }
  ]
}
```

---

## Level Editor

Toggled via checkbox next to "Level Editor" heading. When disabled, editor clicks don't fire (for future gameplay clicks).

### Wall Types
- **Rectangle**: Arbitrary width/height, rotatable
- **Square**: Equal sides, rotatable  
- **Circle**: Solid filled circle
- **Hollow Circle**: Ring with configurable thickness
- **Hollow Quarter**: Quarter of a hollow circle

### Editor Modes
- Create shapes (click-drag)
- Transform (move shapes)
- Scale (resize)
- Rotate (click-drag rotation)
- Delete (click to remove)
- Clear All (double-click)
- Move Player, Set Start, Set Goal

### Multi-Level Support
- Previous/Next Level buttons
- Prompts to save changes when switching
- Levels stored in array, navigated by index

---

## Collision System

### Per-Wall Collision Tracking
Each wall (including boundaries) has its own collision state in `wallCollisionStates` Map:
```javascript
{
  collisionTime: number,
  normal: { x, y },
  speed: number,
  bounceConsumed: boolean,
  justCollided: boolean
}
```

### Multi-Wall Bounces
When hitting multiple walls simultaneously (corners), normals are weighted by perpendicular impact speed and averaged.

### Boundary Collisions
Four invisible "boundary walls" for arena edges, use same tracking system as regular walls.

---

## UI Layout

Three columns:
1. **Left**: Level editor panel (below canvas)
2. **Center**: Game canvas (800×600) + stats display + Level Parameters
3. **Right**: Global settings (Bounce, Friction, Energy)

### Stats Display Sections
- Basic stats (position, velocity, speed, FPS)
- **Wall Bounce** box: Ready indicator, Last Accuracy, Last Efficiency
- **Brake Bounce** box: Ready indicator, Last Accuracy
- Avg Accuracy, Stored Speed, Highest Speed

---

## Multiplayer Implementation Plan

### Recommended Architecture: Host-as-Server (Listen Server)

One player runs authoritative physics, others connect as clients.

### What Needs to Be Built

#### 1. Server Code (Node.js)
```
server.js:
- WebSocket server (ws library)
- Room/lobby management
- Relay inputs from clients to host
- Relay game state from host to clients
```

#### 2. Client Networking
```
Add to movement_sandbox.html:
- WebSocket connection logic
- If host: run physics, broadcast state at ~20-30Hz
- If client: send inputs, receive state, render interpolated positions
- Client-side prediction for local player
```

#### 3. State Synchronization
What to sync (host → clients):
- All player positions and velocities
- Energy values per player
- Wall collision states (for bounce indicators)
- Game events (successful bounces, goals)

What to sync (clients → host):
- Input state (WASD, spacebar, shift)
- Mouse position (for brake boost direction)

#### 4. Player Management
- Player objects array instead of single `player`
- Each player has: id, position, velocity, energy, color
- Input routing based on player id

### Suggested Implementation Order

1. **Refactor for multiple players** (no networking yet)
   - Player array, render multiple circles
   - Bot inputs (random or basic AI) to test

2. **Basic WebSocket connection**
   - Host creates room, gets room code
   - Clients join with code
   - Console log when connected

3. **State broadcast (no prediction)**
   - Host sends positions at 20Hz
   - Clients render received positions
   - Will feel laggy but proves connectivity

4. **Input sending**
   - Clients send inputs to host
   - Host applies to correct player
   - Playable but mushy

5. **Client-side prediction**
   - Clients predict own movement locally
   - Reconcile when server state arrives
   - Now feels responsive

---

## Key Code Locations

### Physics Update
`function updatePhysics()` - main physics loop, handles:
- Input processing
- Gravity, acceleration
- Friction
- Brake system + energy
- Collision detection
- Wall bounce logic
- Brake bounce logic

### Rendering
`function draw()` - renders:
- Walls (various types)
- Player circle
- Energy bar (top-left)
- Player start indicator (green)
- Goal (gold circle)

### Event Listeners
- Keyboard: lines ~963-982
- Mouse tracking: lines ~985-993
- Slider controls: scattered throughout ~1000-1200

### Save/Load
- `getGlobalSettings()` / `loadGlobalSettings()` - global settings
- `saveCurrentLevelState()` / `loadLevel()` - per-level data
- File save: around line 2670
- File load: around line 2700

---

## Testing the Current Build

1. Open `movement_sandbox.html` in browser
2. Use WASD to move, spacebar near walls to bounce
3. Hold Shift to brake, press spacebar when stopping to brake-boost toward mouse
4. Toggle "Level Editor" checkbox to switch between edit and play mode
5. Create walls, set start/goal, save/load levels

---

## Questions to Consider for Multiplayer

1. **What's the game mode?** (Deathmatch? Capture points? Racing?)
2. **How do players interact?** (Collision? Projectiles? Both?)
3. **Respawn mechanics?**
4. **Team structure?** (5v5 implies teams - how do teams work?)

These will affect what state needs syncing and how players are rendered differently.

---

## Files to Transfer

1. `movement_sandbox.html` - the complete game
2. This handoff document

The user wants to add multiplayer. Start with the refactor for multiple players, then add networking. Good luck!
