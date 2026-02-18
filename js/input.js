// input.js - Keyboard, gamepad, and mouse input routing

// Input routing: map physical keys to player input objects
// Player 0: WASD/arrows + space + shift
// Player 1: IJKL + U (bounce) + O (brake)
const P0_KEY_MAP = {
    'w': 'up', 'arrowup': 'up',
    's': 'down', 'arrowdown': 'down',
    'a': 'left', 'arrowleft': 'left',
    'd': 'right', 'arrowright': 'right',
    ' ': 'bounce',
    'shift': 'brake'
};
const P1_KEY_MAP = {
    'i': 'up',
    'k': 'down',
    'j': 'left',
    'l': 'right',
    'u': 'bounce',
    'o': 'brake'
};

function routeKeyInput(key, pressed) {
    const action0 = P0_KEY_MAP[key];
    if (action0 && players[0]) {
        players[0].input[action0] = pressed;
    }
    const action1 = P1_KEY_MAP[key];
    if (action1 && players[1]) {
        players[1].input[action1] = pressed;
    }
}

// Event listeners
window.addEventListener('keydown', e => {
    if (e.target.type === 'range' &&
        ['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase())) {
        e.preventDefault();
    }
    if (e.key === ' ') {
        e.preventDefault();
    }
    const key = e.key.toLowerCase();
    keys[key] = true;
    routeKeyInput(key, true);
});
window.addEventListener('keyup', e => {
    if (e.target.type === 'range' &&
        ['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase())) {
        e.preventDefault();
    }
    if (e.key === ' ') {
        e.preventDefault();
    }
    const key = e.key.toLowerCase();
    keys[key] = false;
    routeKeyInput(key, false);
});

// === Gamepad support ===
const STICK_DEADZONE = 0.15;

// Auto-assign gamepads to players as they connect
window.addEventListener('gamepadconnected', (e) => {
    console.log(`Gamepad connected: ${e.gamepad.id} (index ${e.gamepad.index})`);
    // Check if this gamepad is already assigned to a player
    const alreadyAssigned = players.some(p => p.gamepadIndex === e.gamepad.index);
    if (alreadyAssigned) {
        console.log(`Gamepad ${e.gamepad.index} already assigned, skipping`);
        return;
    }
    // Assign to first player without a gamepad
    for (const p of players) {
        if (p.gamepadIndex === null) {
            p.gamepadIndex = e.gamepad.index;
            console.log(`Assigned gamepad ${e.gamepad.index} to Player ${p.id}`);
            break;
        }
    }
});

window.addEventListener('gamepaddisconnected', (e) => {
    console.log(`Gamepad disconnected: ${e.gamepad.id} (index ${e.gamepad.index})`);
    for (const p of players) {
        if (p.gamepadIndex === e.gamepad.index) {
            p.gamepadIndex = null;
            p.input.stickX = 0;
            p.input.stickY = 0;
            console.log(`Unassigned gamepad from Player ${p.id}`);
            break;
        }
    }
});

function applyDeadzone(v) {
    if (Math.abs(v) < STICK_DEADZONE) return 0;
    return (v - Math.sign(v) * STICK_DEADZONE) / (1 - STICK_DEADZONE);
}

function pollGamepads() {
    const gamepads = navigator.getGamepads();

    // Auto-assign any active unassigned gamepads to players
    for (let gi = 0; gi < gamepads.length; gi++) {
        const gp = gamepads[gi];
        if (!gp || !gp.connected) continue;
        // Skip if already assigned to a player
        if (players.some(p => p.gamepadIndex === gi)) continue;
        // Check if this gamepad has any stick activity or button press
        const hasInput = Math.abs(gp.axes[0]) > STICK_DEADZONE ||
                         Math.abs(gp.axes[1]) > STICK_DEADZONE ||
                         gp.buttons.some(b => b.pressed);
        if (!hasInput) continue;
        // Assign to first player without a gamepad
        for (const p of players) {
            if (p.gamepadIndex === null) {
                p.gamepadIndex = gi;
                console.log(`Auto-assigned gamepad ${gi} to Player ${p.id}`);
                break;
            }
        }
    }

    // Read input from assigned gamepads
    for (const p of players) {
        if (p.gamepadIndex === null) continue;
        const gp = gamepads[p.gamepadIndex];
        if (!gp) continue;

        // Left stick: axes[0] = X (-1 left, +1 right), axes[1] = Y (-1 up, +1 down)
        let sx = applyDeadzone(gp.axes[0] || 0);
        let sy = applyDeadzone(gp.axes[1] || 0);

        // Clamp magnitude to 1.0
        const mag = Math.sqrt(sx * sx + sy * sy);
        if (mag > 1) {
            sx /= mag;
            sy /= mag;
        }

        p.input.stickX = sx;
        p.input.stickY = sy;

        // Buttons: RB = bounce (index 5), LB = brake (index 4)
        p.input.gpBounce = gp.buttons[5]?.pressed || false;
        p.input.gpBrake = gp.buttons[4]?.pressed || false;
    }
}

// Track mouse position for energy boost direction and editor
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const canvasX = (e.clientX - rect.left) * scaleX;
    const canvasY = (e.clientY - rect.top) * scaleY;
    mouseX = pixelsToUnits(canvasX - canvasOffsetX);
    mouseY = pixelsToUnits(canvasY - canvasOffsetY);
    // Route to player 0's input for brake boost direction
    if (players[0]) {
        players[0].input.mouseX = mouseX;
        players[0].input.mouseY = mouseY;
    }
});
