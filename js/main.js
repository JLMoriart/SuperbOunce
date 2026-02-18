// main.js - Global variables, initialization, game loop

// Player start position for levels (null = use default center)
let playerStartPosition = null;

// Goal positions for levels (rectangles, x/y = top-left corner)
let blueGoal = null; // { x, y } - placed by editor, uses goalWidth/goalHeight
let redGoal = null;  // { x, y } - placed by editor, uses goalWidth/goalHeight
let goalWidth = 0.5;   // Goal rectangle width in game units
let goalHeight = 1.0;  // Goal rectangle height in game units

// Legacy goal (kept for backwards compat with old level files)
let goalPosition = null; // { x, y, radius }
let goalReached = false;

// Multi-level support
let levels = []; // Array of level objects
let currentLevelIndex = 0;
let levelHasUnsavedChanges = false;
let currentSaveFilename = null; // Track which file is currently loaded

// Initialize with current blank state as level 0 (called after physics vars are declared)
function initializeFirstLevel() {
    levels = [{
        walls: [],
        physics: {
            acceleration: acceleration,
            maxSpeed: maxSpeed,
            gravity: gravity,
            gravityEnabled: gravityEnabled,
            gravityMode: gravityMode
        },
        input: {
            w: inputEnabled.w,
            a: inputEnabled.a,
            s: inputEnabled.s,
            d: inputEnabled.d
        },
        playerStart: null,
        goal: null
    }];
}

// Physics parameters
let acceleration = 10;
let friction = 0.5;  // Subtraction mode: slider value (0.05) * 10
let frictionEnabled = true;  // Default ON
let frictionOnlyWhenNotAccelerating = false;  // Default OFF - always apply friction
let frictionMode = 'subtraction';  // Default to subtraction mode
let maxSpeed = 20;
let timeScale = 1.0;
let bounceWindow = 0.1;
let gravity = 20;
let gravityEnabled = true;
let gravityMode = 'normal'; // 'normal' = down, 'center-float' = horizontal pull toward center

// Brake/Energy system (global settings - shared across all players)
let brakeMultiplier = 0.95;  // Multiplicative deceleration when holding brake
let brakeSubtraction = 0.5;  // Subtractive deceleration when holding brake
let maxEnergy = 100;
let energyDecayRate = 10;  // Energy lost per second during decay
let energyDecayDelay = 0.5;  // Seconds after gaining energy before decay starts
let brakeLaunchWindow = 0.1;  // Timing window for brake launch
let gravityBrakeCancel = 1.0;  // When braking below this speed (u/s), gravity is cancelled
// Per-player energy/brake state now lives in player objects

// Input enables
let inputEnabled = { w: true, a: true, s: true, d: true };

// Bounce efficiency curve
let maxBounceEfficiency = 1.5;
const BOUNCE_CURVE_EXPONENT = 2;
let efficiencyExponent = 1; // Exponent for timing (higher = more strict)
let efficiencyOffset = 0; // Minimum efficiency percentage (0-100, added to calculated efficiency)
let efficiencySegmentsEnabled = false; // Whether to quantize efficiency
let efficiencySegments = 2; // Number of segments to quantize to
let autoMaxAccuracy = false; // Automatically give max accuracy on bounces

// Constants
const FRICTION_FRAMERATE_NORMALIZATION = 60;
const VERY_OLD_TIME = -999;
const PHYSICS_HZ = 240;
const PHYSICS_TIMESTEP = 1 / PHYSICS_HZ;

// Wall thickness constant (in game units)
const WALL_THICKNESS = 0.2;

// Display toggles
let showVelocityArrow = false;

// Input tracking
const keys = {};

// Walls (defined in game units, not pixels)
let walls = [];

// Boundary "wall" objects for per-wall collision tracking
// These aren't rendered but allow boundaries to use the same tracking system as walls
const boundaryWalls = {
    left: { type: 'boundary', id: 'left' },
    right: { type: 'boundary', id: 'right' },
    top: { type: 'boundary', id: 'top' },
    bottom: { type: 'boundary', id: 'bottom' }
};

// Ball settings
let ballSizeRatio = 2.0;  // Ball radius = player radius * this ratio
let ballBounceEfficiency = 80;  // Percentage of speed retained when ball bounces off walls (0-100)

// Ball object
const ball = {
    x: GAME_WIDTH_UNITS / 2,
    y: GAME_HEIGHT_UNITS / 2,
    vx: 0,
    vy: 0,
    get radiusUnits() { return players.length > 0 ? players[0].radiusUnits * ballSizeRatio : 0.15; }
};

// Editor state
let editorEnabled = false;
let editorMode = 'rect';
let selectedShape = null;
let dragStart = null;
let shapeBeforeDrag = null;
let lastClearClickTime = 0; // For double-click Clear All

// Mouse position tracking (in game units)
let mouseX = 0;
let mouseY = 0;

// FPS tracking
let lastTime = 0;
let fps = 60;
let physicsAccumulator = 0;

// Initialize first level now that all variables are declared
initializeFirstLevel();

// Initialize players now that all variables are declared
players.push(createPlayer(0, '#4af', GAME_WIDTH_UNITS / 2, GAME_HEIGHT_UNITS / 2));
players.push(createPlayer(1, '#f44', GAME_WIDTH_UNITS / 2 + 1, GAME_HEIGHT_UNITS / 2));
player = players[0]; // Alias for backwards compatibility (editor, save/load)

function gameLoop(currentTime) {
    const deltaTime = (currentTime - lastTime) / 1000;
    lastTime = currentTime;

    pollGamepads();

    fps = Math.round(1 / deltaTime);
    document.getElementById('fpsDisplay').textContent = fps;

    physicsAccumulator += deltaTime;

    const maxPhysicsSteps = 10;
    let physicsSteps = 0;

    while (physicsAccumulator >= PHYSICS_TIMESTEP && physicsSteps < maxPhysicsSteps) {
        updatePhysics();
        physicsAccumulator -= PHYSICS_TIMESTEP;
        physicsSteps++;
    }

    if (physicsAccumulator > PHYSICS_TIMESTEP * maxPhysicsSteps) {
        physicsAccumulator = 0;
    }

    draw();
    requestAnimationFrame(gameLoop);
}

// Auto-load most recently modified level from server on page open
(async function autoLoadMostRecentLevel() {
    try {
        const resp = await fetch('/api/levels');
        if (!resp.ok) return;
        const files = await resp.json();
        if (files.length === 0) return;

        const mostRecent = files[0]; // Server returns sorted by mtime, newest first
        const fileResp = await fetch(`/api/levels/${encodeURIComponent(mostRecent)}`);
        if (!fileResp.ok) return;
        const data = await fileResp.json();
        if (loadLevelData(data, mostRecent)) {
            console.log(`Auto-loaded most recent level: ${mostRecent}`);
        }
    } catch (err) {
        // Server not available - just start with default empty level
        console.log('No server available for auto-load, using defaults');
    }
})();

lastTime = performance.now();
requestAnimationFrame(gameLoop);
