// player.js - Player factory, player array, player-to-player collision

// Game state - Player factory and array
function createPlayer(id, color, startX, startY) {
    return {
        id: id,
        color: color,
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        radiusUnits: 0.075,  // Player radius in game units (0.075 units = 7.5px at 100px/unit)
        // Energy system
        currentEnergy: 0,
        lastEnergyGainTime: 0,
        // Brake boost state
        reachedZeroSpeedTime: -999,
        wasMovingWhileBraking: false,
        brakeBoostPressTime: -999,
        brakeBoostDirection: { x: 0, y: 0 },
        energyBoostConsumed: false,
        brakeDisabledUntilRelease: false,
        lastBrakeBounceAccuracy: -1,
        // Per-wall collision tracking
        wallCollisionStates: new Map(),
        // Bounce state
        bounceWasPressed: false,
        lastBouncePressTime: -999,
        lastBounceEfficiency: -1,
        lastBounceAccuracy: -1,
        justBounced: false,
        // Stats
        bounceAccuracySum: 0,
        bounceCount: 0,
        highestSpeed: 0,
        // Per-player input
        input: {
            up: false, down: false, left: false, right: false,
            bounce: false, brake: false,
            mouseX: startX, mouseY: startY,
            stickX: 0, stickY: 0, // Analog stick (-1 to 1), 0 = no input
            gpBounce: false, gpBrake: false // Gamepad button state (polled)
        },
        gamepadIndex: null // Which gamepad controls this player (null = none)
    };
}

const players = [];
// Players are initialized after physics vars are declared (see below)
let player; // Alias to players[0] for backwards compatibility

let playerBounceRestitution = 1.0; // 1.0 = perfectly elastic

// === PLAYER-TO-PLAYER COLLISION ===
function resolvePlayerCollisions(allPlayers) {
    for (let i = 0; i < allPlayers.length; i++) {
        for (let j = i + 1; j < allPlayers.length; j++) {
            const a = allPlayers[i];
            const b = allPlayers[j];

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const minDist = a.radiusUnits + b.radiusUnits;

            if (dist < minDist && dist > 0) {
                // Collision normal (from a to b)
                const nx = dx / dist;
                const ny = dy / dist;

                // Separate players equally
                const overlap = minDist - dist;
                a.x -= nx * overlap * 0.5;
                a.y -= ny * overlap * 0.5;
                b.x += nx * overlap * 0.5;
                b.y += ny * overlap * 0.5;

                // Elastic collision response (equal mass)
                const dvx = a.vx - b.vx;
                const dvy = a.vy - b.vy;
                const dvDotN = dvx * nx + dvy * ny;

                // Only resolve if moving toward each other
                if (dvDotN > 0) {
                    a.vx -= dvDotN * nx * playerBounceRestitution;
                    a.vy -= dvDotN * ny * playerBounceRestitution;
                    b.vx += dvDotN * nx * playerBounceRestitution;
                    b.vy += dvDotN * ny * playerBounceRestitution;
                }
            }
        }
    }
}
