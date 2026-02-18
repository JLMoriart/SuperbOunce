// levels.js - Level management, save/load, navigation

function saveCurrentLevelState() {
    const levelData = {
        walls: walls,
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
        playerStart: playerStartPosition,
        blueGoal: blueGoal,
        redGoal: redGoal,
        goal: goalPosition  // Legacy compat
    };

    console.log('saveCurrentLevelState: currentLevelIndex =', currentLevelIndex);
    console.log('saveCurrentLevelState: levels.length =', levels.length);
    console.log('saveCurrentLevelState: levels[currentLevelIndex] exists?', !!levels[currentLevelIndex]);
    console.log('saveCurrentLevelState: walls.length =', walls.length);

    if (levels[currentLevelIndex]) {
        console.log('Updating existing level at index', currentLevelIndex);
        levels[currentLevelIndex] = levelData;
    } else {
        console.log('Pushing new level, will be at index', levels.length);
        levels.push(levelData);
    }

    console.log('After save: levels.length =', levels.length);
    console.log('After save: levels array:', levels);

    levelHasUnsavedChanges = false;
}

function loadLevel(levelIndex) {
    console.log('loadLevel called with index:', levelIndex);
    console.log('levels.length:', levels.length);

    if (levelIndex < 0 || levelIndex >= levels.length) {
        console.log('Invalid level index, returning');
        return;
    }

    const levelData = levels[levelIndex];
    console.log('Loading level data:', levelData);
    console.log('Level has', levelData.walls?.length || 0, 'walls');

    // Clear per-wall collision states for all players
    for (const p of players) { p.wallCollisionStates.clear(); }

    // Load walls
    walls = levelData.walls || [];

    // Load physics
    if (levelData.physics) {
        acceleration = levelData.physics.acceleration ?? acceleration;
        maxSpeed = levelData.physics.maxSpeed ?? maxSpeed;
        gravity = levelData.physics.gravity ?? gravity;
        gravityEnabled = levelData.physics.gravityEnabled ?? gravityEnabled;
        gravityMode = levelData.physics.gravityMode ?? gravityMode;

        // Update UI sliders
        document.getElementById('accel').value = acceleration;
        document.getElementById('accelValue').textContent = acceleration.toFixed(1);
        document.getElementById('maxSpeed').value = maxSpeed;
        document.getElementById('maxSpeedValue').textContent = maxSpeed.toFixed(1);
        document.getElementById('gravity').value = gravity;
        document.getElementById('gravityValue').textContent = gravity.toFixed(1);
        document.getElementById('gravityEnabled').checked = gravityEnabled;
        document.getElementById('gravityMode').value = gravityMode;
    }

    // Load input
    if (levelData.input) {
        inputEnabled.w = levelData.input.w ?? true;
        inputEnabled.a = levelData.input.a ?? true;
        inputEnabled.s = levelData.input.s ?? true;
        inputEnabled.d = levelData.input.d ?? true;

        // Update UI toggles
        document.getElementById('toggleW').textContent = `W: ${inputEnabled.w ? 'ON' : 'OFF'}`;
        document.getElementById('toggleW').style.background = inputEnabled.w ? '#4af' : '#666';
        document.getElementById('toggleA').textContent = `A: ${inputEnabled.a ? 'ON' : 'OFF'}`;
        document.getElementById('toggleA').style.background = inputEnabled.a ? '#4af' : '#666';
        document.getElementById('toggleS').textContent = `S: ${inputEnabled.s ? 'ON' : 'OFF'}`;
        document.getElementById('toggleS').style.background = inputEnabled.s ? '#4af' : '#666';
        document.getElementById('toggleD').textContent = `D: ${inputEnabled.d ? 'ON' : 'OFF'}`;
        document.getElementById('toggleD').style.background = inputEnabled.d ? '#4af' : '#666';
    }

    // Load player start and goals
    playerStartPosition = levelData.playerStart || null;
    blueGoal = levelData.blueGoal || null;
    redGoal = levelData.redGoal || null;
    goalPosition = levelData.goal || null; // Legacy compat

    // Position player at start
    if (playerStartPosition) {
        player.x = playerStartPosition.x;
        player.y = playerStartPosition.y;
    } else {
        player.x = GAME_WIDTH_UNITS / 2;
        player.y = GAME_HEIGHT_UNITS / 2;
    }
    player.vx = 0;
    player.vy = 0;
    player.currentEnergy = 0;

    // Reset player 2 position
    if (players[1]) {
        players[1].x = (playerStartPosition ? playerStartPosition.x : GAME_WIDTH_UNITS / 2) + 1;
        players[1].y = playerStartPosition ? playerStartPosition.y : GAME_HEIGHT_UNITS / 2;
        players[1].vx = 0;
        players[1].vy = 0;
        players[1].currentEnergy = 0;
    }

    // Reset ball to center
    ball.x = GAME_WIDTH_UNITS / 2;
    ball.y = GAME_HEIGHT_UNITS / 2;
    ball.vx = 0;
    ball.vy = 0;

    currentLevelIndex = levelIndex;
    levelHasUnsavedChanges = false;
    goalReached = false; // Reset for loaded level
}

function advanceToNextLevel() {
    console.log('advanceToNextLevel called, levelHasUnsavedChanges:', levelHasUnsavedChanges);

    // Always prompt to save if there are unsaved changes
    if (levelHasUnsavedChanges) {
        console.log('Showing save changes dialog...');

        // Show save changes dialog
        const saveChangesDialog = document.getElementById('saveChangesDialog');
        const saveChangesMessage = document.getElementById('saveChangesMessage');
        const saveChangesSaveBtn = document.getElementById('saveChangesSaveBtn');
        const saveChangesDontSaveBtn = document.getElementById('saveChangesDontSaveBtn');

        saveChangesMessage.textContent = `Save changes to Level ${currentLevelIndex + 1}?`;
        saveChangesDialog.style.left = '50%';
        saveChangesDialog.style.top = '50%';
        saveChangesDialog.style.transform = 'translate(-50%, -50%)';
        saveChangesDialog.classList.add('visible');

        // Set up one-time event handlers
        const handleSave = () => {
            saveCurrentLevelState();
            saveChangesDialog.classList.remove('visible');
            continueToNextLevel();
            cleanup();
        };

        const handleDontSave = () => {
            saveChangesDialog.classList.remove('visible');
            continueToNextLevel();
            cleanup();
        };

        const cleanup = () => {
            saveChangesSaveBtn.removeEventListener('click', handleSave);
            saveChangesDontSaveBtn.removeEventListener('click', handleDontSave);
        };

        saveChangesSaveBtn.addEventListener('click', handleSave);
        saveChangesDontSaveBtn.addEventListener('click', handleDontSave);

        return; // Wait for user response
    }

    // No changes, proceed directly
    continueToNextLevel();
}

function continueToNextLevel() {
    // Check if there's a next level
    if (currentLevelIndex + 1 < levels.length) {
        // Load next existing level
        loadLevel(currentLevelIndex + 1);
        goalReached = false; // Reset for new level
    } else {
        // Create blank level - DON'T increment index yet
        // The blank level will be saved to levels[currentLevelIndex + 1] when user saves
        walls = [];
        playerStartPosition = null;
        goalPosition = null;
        blueGoal = null;
        redGoal = null;
        player.x = GAME_WIDTH_UNITS / 2;
        player.y = GAME_HEIGHT_UNITS / 2;
        player.vx = 0;
        player.vy = 0;
        ball.x = GAME_WIDTH_UNITS / 2;
        ball.y = GAME_HEIGHT_UNITS / 2;
        ball.vx = 0;
        ball.vy = 0;
        levelHasUnsavedChanges = false;
        goalReached = false; // Reset for new level
        for (const p of players) { p.wallCollisionStates.clear(); }
        // Now increment to the new blank level index
        currentLevelIndex++;
    }
}

// Level navigation buttons
document.getElementById('prevLevel').addEventListener('click', () => {
    if (currentLevelIndex > 0) {
        // Check for unsaved changes
        if (levelHasUnsavedChanges) {
            const saveChangesDialog = document.getElementById('saveChangesDialog');
            const saveChangesMessage = document.getElementById('saveChangesMessage');
            const saveChangesSaveBtn = document.getElementById('saveChangesSaveBtn');
            const saveChangesDontSaveBtn = document.getElementById('saveChangesDontSaveBtn');

            saveChangesMessage.textContent = `Save changes to Level ${currentLevelIndex + 1}?`;
            saveChangesDialog.style.left = '50%';
            saveChangesDialog.style.top = '50%';
            saveChangesDialog.style.transform = 'translate(-50%, -50%)';
            saveChangesDialog.classList.add('visible');

            const handleSave = () => {
                saveCurrentLevelState();
                saveChangesDialog.classList.remove('visible');
                loadLevel(currentLevelIndex - 1);
                cleanup();
            };

            const handleDontSave = () => {
                saveChangesDialog.classList.remove('visible');
                loadLevel(currentLevelIndex - 1);
                cleanup();
            };

            const cleanup = () => {
                saveChangesSaveBtn.removeEventListener('click', handleSave);
                saveChangesDontSaveBtn.removeEventListener('click', handleDontSave);
            };

            saveChangesSaveBtn.addEventListener('click', handleSave);
            saveChangesDontSaveBtn.addEventListener('click', handleDontSave);
        } else {
            loadLevel(currentLevelIndex - 1);
        }
    } else {
        alert('Already at first level');
    }
});

document.getElementById('nextLevel').addEventListener('click', () => {
    if (currentLevelIndex + 1 < levels.length) {
        // Check for unsaved changes
        if (levelHasUnsavedChanges) {
            const saveChangesDialog = document.getElementById('saveChangesDialog');
            const saveChangesMessage = document.getElementById('saveChangesMessage');
            const saveChangesSaveBtn = document.getElementById('saveChangesSaveBtn');
            const saveChangesDontSaveBtn = document.getElementById('saveChangesDontSaveBtn');

            saveChangesMessage.textContent = `Save changes to Level ${currentLevelIndex + 1}?`;
            saveChangesDialog.style.left = '50%';
            saveChangesDialog.style.top = '50%';
            saveChangesDialog.style.transform = 'translate(-50%, -50%)';
            saveChangesDialog.classList.add('visible');

            const handleSave = () => {
                saveCurrentLevelState();
                saveChangesDialog.classList.remove('visible');
                loadLevel(currentLevelIndex + 1);
                cleanup();
            };

            const handleDontSave = () => {
                saveChangesDialog.classList.remove('visible');
                loadLevel(currentLevelIndex + 1);
                cleanup();
            };

            const cleanup = () => {
                saveChangesSaveBtn.removeEventListener('click', handleSave);
                saveChangesDontSaveBtn.removeEventListener('click', handleDontSave);
            };

            saveChangesSaveBtn.addEventListener('click', handleSave);
            saveChangesDontSaveBtn.addEventListener('click', handleDontSave);
        } else {
            loadLevel(currentLevelIndex + 1);
        }
    } else {
        alert('Already at last level');
    }
});

document.getElementById('moveLevelUp').addEventListener('click', () => {
    if (currentLevelIndex <= 0) {
        alert('Already at first level');
        return;
    }
    // Save current state before swapping
    saveCurrentLevelState();
    // Swap with previous level in array
    const temp = levels[currentLevelIndex - 1];
    levels[currentLevelIndex - 1] = levels[currentLevelIndex];
    levels[currentLevelIndex] = temp;
    currentLevelIndex--;
    levelHasUnsavedChanges = false;
});

document.getElementById('moveLevelDown').addEventListener('click', () => {
    if (currentLevelIndex >= levels.length - 1) {
        alert('Already at last level');
        return;
    }
    // Save current state before swapping
    saveCurrentLevelState();
    // Swap with next level in array
    const temp = levels[currentLevelIndex + 1];
    levels[currentLevelIndex + 1] = levels[currentLevelIndex];
    levels[currentLevelIndex] = temp;
    currentLevelIndex++;
    levelHasUnsavedChanges = false;
});

// === Shared level data loading logic ===
function loadLevelData(data, filename) {
    const version = data.version || 1;
    if (version !== 1) {
        alert('Unknown file version: ' + version);
        return false;
    }

    // Load global settings if present
    if (data.global) {
        loadGlobalSettings(data.global);
    } else {
        // Backwards compatibility: old files stored globals in per-level physics
        const firstLevel = Array.isArray(data.levels) ? data.levels[0] : data;
        if (firstLevel && firstLevel.physics) {
            const legacyGlobal = {
                bounceWindow: firstLevel.physics.bounceWindow,
                maxBounceEfficiency: firstLevel.physics.maxBounceEfficiency,
                efficiencyExponent: firstLevel.physics.efficiencyExponent,
                efficiencyOffset: firstLevel.physics.efficiencyOffset,
                efficiencySegmentsEnabled: firstLevel.physics.efficiencySegmentsEnabled,
                efficiencySegments: firstLevel.physics.efficiencySegments,
                autoMaxAccuracy: firstLevel.physics.autoMaxAccuracy,
                brakeMultiplier: firstLevel.physics.brakeMultiplier,
                brakeSubtraction: firstLevel.physics.brakeSubtraction,
                maxEnergy: firstLevel.physics.maxEnergy,
                energyDecayRate: firstLevel.physics.energyDecayRate,
                energyDecayDelay: firstLevel.physics.energyDecayDelay
            };
            loadGlobalSettings(legacyGlobal);
        }
    }

    // Check if this is an old 4:3 level (no fieldWidth stored, or fieldWidth === 8)
    // and offset all positions to center in the new 16:9 field
    const savedFieldWidth = data.fieldWidth || OLD_GAME_WIDTH_UNITS;
    const needsOffset = Math.abs(savedFieldWidth - GAME_WIDTH_UNITS) > 0.01;
    const offsetX = needsOffset ? (GAME_WIDTH_UNITS - savedFieldWidth) / 2 : 0;

    function offsetLevel(levelData) {
        if (offsetX === 0) return levelData;
        const copy = JSON.parse(JSON.stringify(levelData)); // deep clone
        if (copy.walls) {
            for (const wall of copy.walls) {
                if (wall.x !== undefined) wall.x += offsetX;
            }
        }
        if (copy.playerStart && copy.playerStart.x !== undefined) {
            copy.playerStart.x += offsetX;
        }
        if (copy.goal && copy.goal.x !== undefined) {
            copy.goal.x += offsetX;
        }
        if (copy.blueGoal && copy.blueGoal.x !== undefined) {
            copy.blueGoal.x += offsetX;
        }
        if (copy.redGoal && copy.redGoal.x !== undefined) {
            copy.redGoal.x += offsetX;
        }
        return copy;
    }

    // Load levels
    if (Array.isArray(data.levels)) {
        levels = data.levels.map(offsetLevel);
        currentLevelIndex = 0;
        loadLevel(0);
    } else if (Array.isArray(data.walls)) {
        levels = [offsetLevel({
            walls: data.walls, physics: data.physics,
            input: data.input, playerStart: data.playerStart,
            blueGoal: data.blueGoal, redGoal: data.redGoal, goal: data.goal
        })];
        currentLevelIndex = 0;
        loadLevel(0);
    } else {
        alert('Invalid level file: no level data found');
        return false;
    }

    selectedShape = null;
    document.getElementById('selectedShape').textContent = 'None';
    if (filename) currentSaveFilename = filename;
    return true;
}
