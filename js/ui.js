// ui.js - UI event handlers, global settings management, save/load dialogs

function getGlobalSettings() {
    return {
        // Bounce settings
        bounceWindow: bounceWindow,
        maxBounceEfficiency: maxBounceEfficiency,
        efficiencyExponent: efficiencyExponent,
        efficiencyOffset: efficiencyOffset,
        efficiencySegmentsEnabled: efficiencySegmentsEnabled,
        efficiencySegments: efficiencySegments,
        autoMaxAccuracy: autoMaxAccuracy,
        // Friction settings
        friction: friction,
        frictionEnabled: frictionEnabled,
        frictionMode: frictionMode,
        frictionOnlyWhenNotAccelerating: frictionOnlyWhenNotAccelerating,
        // Energy settings
        brakeMultiplier: brakeMultiplier,
        brakeSubtraction: brakeSubtraction,
        maxEnergy: maxEnergy,
        energyDecayRate: energyDecayRate,
        energyDecayDelay: energyDecayDelay,
        brakeLaunchWindow: brakeLaunchWindow,
        gravityBrakeCancel: gravityBrakeCancel,
        // Player settings
        playerSize: player.radiusUnits,
        // Ball settings
        ballSizeRatio: ballSizeRatio,
        ballBounceEfficiency: ballBounceEfficiency,
        // Goal settings
        goalWidth: goalWidth,
        goalHeight: goalHeight
    };
}

// Load global settings from saved data
function loadGlobalSettings(globalData) {
    if (!globalData) return;

    // Bounce settings
    bounceWindow = globalData.bounceWindow ?? bounceWindow;
    maxBounceEfficiency = globalData.maxBounceEfficiency ?? maxBounceEfficiency;
    efficiencyExponent = globalData.efficiencyExponent ?? efficiencyExponent;
    efficiencyOffset = globalData.efficiencyOffset ?? efficiencyOffset;
    efficiencySegmentsEnabled = globalData.efficiencySegmentsEnabled ?? efficiencySegmentsEnabled;
    efficiencySegments = globalData.efficiencySegments ?? efficiencySegments;
    autoMaxAccuracy = globalData.autoMaxAccuracy ?? autoMaxAccuracy;

    // Friction settings
    friction = globalData.friction ?? friction;
    frictionEnabled = globalData.frictionEnabled ?? frictionEnabled;
    frictionMode = globalData.frictionMode ?? frictionMode;
    frictionOnlyWhenNotAccelerating = globalData.frictionOnlyWhenNotAccelerating ?? frictionOnlyWhenNotAccelerating;

    // Energy settings
    brakeMultiplier = globalData.brakeMultiplier ?? brakeMultiplier;
    brakeSubtraction = globalData.brakeSubtraction ?? brakeSubtraction;
    maxEnergy = globalData.maxEnergy ?? maxEnergy;
    energyDecayRate = globalData.energyDecayRate ?? energyDecayRate;
    energyDecayDelay = globalData.energyDecayDelay ?? energyDecayDelay;
    brakeLaunchWindow = globalData.brakeLaunchWindow ?? brakeLaunchWindow;
    gravityBrakeCancel = globalData.gravityBrakeCancel ?? gravityBrakeCancel;

    // Update UI - Bounce settings
    document.getElementById('bounceWindow').value = bounceWindow;
    document.getElementById('bounceWindowValue').textContent = bounceWindow.toFixed(2);
    document.getElementById('maxBounceEfficiency').value = maxBounceEfficiency * 100;
    document.getElementById('maxBounceEfficiencyValue').textContent = (maxBounceEfficiency * 100).toFixed(0);
    document.getElementById('efficiencyExponent').value = efficiencyExponent;
    document.getElementById('efficiencyExponentValue').textContent = efficiencyExponent.toFixed(1);
    document.getElementById('efficiencyOffset').value = efficiencyOffset;
    document.getElementById('efficiencyOffsetValue').textContent = efficiencyOffset.toFixed(0);
    document.getElementById('efficiencySegmentsEnabled').checked = efficiencySegmentsEnabled;
    document.getElementById('efficiencySegments').value = efficiencySegments;
    document.getElementById('efficiencySegmentsValue').textContent = efficiencySegments;
    document.getElementById('autoMaxAccuracy').checked = autoMaxAccuracy;

    // Update UI - Friction settings
    document.getElementById('friction').value = friction;
    document.getElementById('frictionValue').textContent = friction.toFixed(3);
    document.getElementById('frictionEnabled').checked = frictionEnabled;
    document.getElementById('frictionModeSelect').value = frictionMode;
    document.getElementById('toggleFrictionMode').textContent = `Only When Not Accelerating: ${frictionOnlyWhenNotAccelerating ? 'ON' : 'OFF'}`;
    document.getElementById('toggleFrictionMode').style.background = frictionOnlyWhenNotAccelerating ? '#4af' : '#666';

    // Update UI - Energy settings
    document.getElementById('brakeMultiplier').value = brakeMultiplier;
    document.getElementById('brakeMultiplierValue').textContent = brakeMultiplier.toFixed(2);
    document.getElementById('brakeSubtraction').value = brakeSubtraction;
    document.getElementById('brakeSubtractionValue').textContent = brakeSubtraction.toFixed(1);
    document.getElementById('maxEnergy').value = maxEnergy;
    document.getElementById('energyDecayRate').value = energyDecayRate;
    document.getElementById('energyDecayDelay').value = energyDecayDelay;
    document.getElementById('energyDecayDelayValue').textContent = energyDecayDelay.toFixed(1);
    document.getElementById('brakeLaunchWindow').value = brakeLaunchWindow;
    document.getElementById('brakeLaunchWindowValue').textContent = brakeLaunchWindow.toFixed(2);
    document.getElementById('gravityBrakeCancel').value = gravityBrakeCancel;

    // Update UI - Player settings
    if (globalData.playerSize !== undefined) {
        for (const p of players) { p.radiusUnits = globalData.playerSize; }
        document.getElementById('playerSize').value = globalData.playerSize;
        document.getElementById('playerSizeValue').textContent = globalData.playerSize.toFixed(3);
    }

    // Update UI - Ball settings
    ballSizeRatio = globalData.ballSizeRatio ?? ballSizeRatio;
    ballBounceEfficiency = globalData.ballBounceEfficiency ?? ballBounceEfficiency;
    document.getElementById('ballSizeRatio').value = ballSizeRatio;
    document.getElementById('ballSizeRatioValue').textContent = ballSizeRatio.toFixed(1);
    document.getElementById('ballBounceEfficiency').value = ballBounceEfficiency;
    document.getElementById('ballBounceEfficiencyValue').textContent = ballBounceEfficiency.toFixed(0);

    // Update UI - Goal settings
    goalWidth = globalData.goalWidth ?? goalWidth;
    goalHeight = globalData.goalHeight ?? goalHeight;
    document.getElementById('goalWidth').value = goalWidth;
    document.getElementById('goalWidthValue').textContent = goalWidth.toFixed(2);
    document.getElementById('goalHeight').value = goalHeight;
    document.getElementById('goalHeightValue').textContent = goalHeight.toFixed(2);
}

document.getElementById('accel').addEventListener('input', e => {
    acceleration = parseFloat(e.target.value);
    document.getElementById('accelValue').textContent = acceleration.toFixed(1);
});

document.getElementById('friction').addEventListener('input', e => {
    const sliderValue = parseFloat(e.target.value);
    if (frictionMode === 'multiplication') {
        friction = Math.pow(1 - sliderValue, 1/12);  // Inverted: high slider = high friction = more slowdown
    } else {
        // For subtraction mode, convert slider to units/second to subtract
        // At 240Hz, we want reasonable values. Slider 0.1 = subtract 1 u/s, slider 1.0 = subtract 10 u/s
        friction = sliderValue * 10;
    }
    document.getElementById('frictionValue').textContent = sliderValue.toFixed(2);
});

document.getElementById('frictionEnabled').addEventListener('change', e => {
    frictionEnabled = e.target.checked;

    // Reset accuracy tracking for all players
    for (const p of players) { p.bounceAccuracySum = 0; p.bounceCount = 0; }
    document.getElementById('avgAccuracyDisplay').textContent = '-';
});

document.getElementById('frictionModeSelect').addEventListener('change', e => {
    frictionMode = e.target.value;

    // Recalculate friction value with current slider position
    const sliderValue = parseFloat(document.getElementById('friction').value);
    if (frictionMode === 'multiplication') {
        friction = Math.pow(1 - sliderValue, 1/12);
    } else {
        friction = sliderValue * 10;
    }

    // Reset accuracy tracking for all players
    for (const p of players) { p.bounceAccuracySum = 0; p.bounceCount = 0; }
    document.getElementById('avgAccuracyDisplay').textContent = '-';
});

document.getElementById('toggleFrictionMode').addEventListener('click', e => {
    frictionOnlyWhenNotAccelerating = !frictionOnlyWhenNotAccelerating;
    e.target.textContent = `Only When Not Accelerating: ${frictionOnlyWhenNotAccelerating ? 'ON' : 'OFF'}`;
    e.target.style.background = frictionOnlyWhenNotAccelerating ? '#4af' : '#666';

    // Reset accuracy tracking for all players
    for (const p of players) { p.bounceAccuracySum = 0; p.bounceCount = 0; }
    document.getElementById('avgAccuracyDisplay').textContent = '-';
});

document.getElementById('resetHighestSpeed').addEventListener('click', () => {
    for (const p of players) { p.highestSpeed = 0; }
    document.getElementById('highestSpeedDisplay').textContent = '0.00';
});

document.getElementById('maxSpeed').addEventListener('input', e => {
    maxSpeed = parseFloat(e.target.value);
    document.getElementById('maxSpeedValue').textContent = maxSpeed.toFixed(1);
});

document.getElementById('bounceWindow').addEventListener('input', e => {
    bounceWindow = parseFloat(e.target.value);
    document.getElementById('bounceWindowValue').textContent = bounceWindow.toFixed(2);
});

document.getElementById('maxBounceEfficiency').addEventListener('input', e => {
    const percentValue = parseFloat(e.target.value);
    maxBounceEfficiency = percentValue / 100;
    document.getElementById('maxBounceEfficiencyValue').textContent = percentValue.toFixed(0);
});

document.getElementById('efficiencyExponent').addEventListener('input', e => {
    efficiencyExponent = parseFloat(e.target.value);
    document.getElementById('efficiencyExponentValue').textContent = efficiencyExponent.toFixed(1);
});

document.getElementById('efficiencyOffset').addEventListener('input', e => {
    efficiencyOffset = parseFloat(e.target.value);
    document.getElementById('efficiencyOffsetValue').textContent = efficiencyOffset.toFixed(0);
});

document.getElementById('efficiencySegmentsEnabled').addEventListener('change', e => {
    efficiencySegmentsEnabled = e.target.checked;
});

document.getElementById('efficiencySegments').addEventListener('input', e => {
    efficiencySegments = parseInt(e.target.value);
    document.getElementById('efficiencySegmentsValue').textContent = efficiencySegments;
});

document.getElementById('autoMaxAccuracy').addEventListener('change', e => {
    autoMaxAccuracy = e.target.checked;
});

document.getElementById('launchBtn').addEventListener('click', () => {
    const launchX = parseFloat(document.getElementById('launchX').value) || 0;
    const launchY = parseFloat(document.getElementById('launchY').value) || 0;
    player.vx += launchX;
    player.vy += launchY;
});

document.getElementById('playerSize').addEventListener('input', e => {
    player.radiusUnits = parseFloat(e.target.value);
    document.getElementById('playerSizeValue').textContent = player.radiusUnits.toFixed(3);
});

document.getElementById('gravity').addEventListener('input', e => {
    gravity = parseFloat(e.target.value);
    document.getElementById('gravityValue').textContent = gravity.toFixed(1);
});

document.getElementById('gravityEnabled').addEventListener('change', e => {
    gravityEnabled = e.target.checked;
});

document.getElementById('gravityMode').addEventListener('change', e => {
    gravityMode = e.target.value;
});

document.getElementById('brakeMultiplier').addEventListener('input', e => {
    brakeMultiplier = parseFloat(e.target.value);
    document.getElementById('brakeMultiplierValue').textContent = brakeMultiplier.toFixed(2);
});

document.getElementById('brakeSubtraction').addEventListener('input', e => {
    brakeSubtraction = parseFloat(e.target.value);
    document.getElementById('brakeSubtractionValue').textContent = brakeSubtraction.toFixed(1);
});

document.getElementById('maxEnergy').addEventListener('input', e => {
    maxEnergy = parseFloat(e.target.value) || 100;
    for (const p of players) { if (p.currentEnergy > maxEnergy) p.currentEnergy = maxEnergy; }
});

document.getElementById('energyDecayRate').addEventListener('input', e => {
    energyDecayRate = parseFloat(e.target.value) || 0;
});

document.getElementById('energyDecayDelay').addEventListener('input', e => {
    energyDecayDelay = parseFloat(e.target.value);
    document.getElementById('energyDecayDelayValue').textContent = energyDecayDelay.toFixed(1);
});

document.getElementById('brakeLaunchWindow').addEventListener('input', e => {
    brakeLaunchWindow = parseFloat(e.target.value);
    document.getElementById('brakeLaunchWindowValue').textContent = brakeLaunchWindow.toFixed(2);
});

document.getElementById('gravityBrakeCancel').addEventListener('input', e => {
    gravityBrakeCancel = parseFloat(e.target.value) || 0;
});

document.getElementById('ballSizeRatio').addEventListener('input', e => {
    ballSizeRatio = parseFloat(e.target.value);
    document.getElementById('ballSizeRatioValue').textContent = ballSizeRatio.toFixed(1);
});

document.getElementById('ballBounceEfficiency').addEventListener('input', e => {
    ballBounceEfficiency = parseFloat(e.target.value);
    document.getElementById('ballBounceEfficiencyValue').textContent = ballBounceEfficiency.toFixed(0);
});

document.getElementById('goalWidth').addEventListener('input', e => {
    goalWidth = parseFloat(e.target.value);
    document.getElementById('goalWidthValue').textContent = goalWidth.toFixed(2);
});

document.getElementById('goalHeight').addEventListener('input', e => {
    goalHeight = parseFloat(e.target.value);
    document.getElementById('goalHeightValue').textContent = goalHeight.toFixed(2);
});

document.getElementById('editorEnabled').addEventListener('change', e => {
    editorEnabled = e.target.checked;
    document.getElementById('editorControls').style.display = editorEnabled ? 'block' : 'none';
});

document.getElementById('modeSelect').addEventListener('change', e => {
    const mode = e.target.value;
    if (mode === 'gravity_climb') {
        // Set up Gravity Climb mode
        gravity = 20.0;
        document.getElementById('gravity').value = 20;
        document.getElementById('gravityValue').textContent = '20.0';

        inputEnabled.w = false;
        inputEnabled.s = false;
        document.getElementById('toggleW').textContent = 'W: OFF';
        document.getElementById('toggleW').style.background = '#666';
        document.getElementById('toggleS').textContent = 'S: OFF';
        document.getElementById('toggleS').style.background = '#666';
    } else {
        // Default mode
        gravity = 0;
        document.getElementById('gravity').value = 0;
        document.getElementById('gravityValue').textContent = '0.0';

        inputEnabled.w = true;
        inputEnabled.s = true;
        document.getElementById('toggleW').textContent = 'W: ON';
        document.getElementById('toggleW').style.background = '#4af';
        document.getElementById('toggleS').textContent = 'S: ON';
        document.getElementById('toggleS').style.background = '#4af';
    }
});

document.getElementById('toggleW').addEventListener('click', e => {
    inputEnabled.w = !inputEnabled.w;
    e.target.textContent = `W: ${inputEnabled.w ? 'ON' : 'OFF'}`;
    e.target.style.background = inputEnabled.w ? '#4af' : '#666';
});
document.getElementById('toggleA').addEventListener('click', e => {
    inputEnabled.a = !inputEnabled.a;
    e.target.textContent = `A: ${inputEnabled.a ? 'ON' : 'OFF'}`;
    e.target.style.background = inputEnabled.a ? '#4af' : '#666';
});
document.getElementById('toggleS').addEventListener('click', e => {
    inputEnabled.s = !inputEnabled.s;
    e.target.textContent = `S: ${inputEnabled.s ? 'ON' : 'OFF'}`;
    e.target.style.background = inputEnabled.s ? '#4af' : '#666';
});
document.getElementById('toggleD').addEventListener('click', e => {
    inputEnabled.d = !inputEnabled.d;
    e.target.textContent = `D: ${inputEnabled.d ? 'ON' : 'OFF'}`;
    e.target.style.background = inputEnabled.d ? '#4af' : '#666';
});


document.getElementById('normalSpeed').addEventListener('click', () => {
    timeScale = 1.0;
    document.getElementById('normalSpeed').style.background = '#4af';
    document.getElementById('halfSpeed').style.background = '#666';
    document.getElementById('quarterSpeed').style.background = '#666';
});
document.getElementById('halfSpeed').addEventListener('click', () => {
    timeScale = 0.5;
    document.getElementById('normalSpeed').style.background = '#666';
    document.getElementById('halfSpeed').style.background = '#4af';
    document.getElementById('quarterSpeed').style.background = '#666';
});
document.getElementById('quarterSpeed').addEventListener('click', () => {
    timeScale = 0.25;
    document.getElementById('normalSpeed').style.background = '#666';
    document.getElementById('halfSpeed').style.background = '#666';
    document.getElementById('quarterSpeed').style.background = '#4af';
});

document.getElementById('toggleFullscreen').addEventListener('click', () => {
    if (!document.fullscreenElement) {
        canvas.requestFullscreen().catch(err => {
            console.log('Error attempting to enable fullscreen:', err);
        });
    } else {
        document.exitFullscreen();
    }
});

document.getElementById('toggleVelocityArrow').addEventListener('click', (e) => {
    showVelocityArrow = !showVelocityArrow;
    e.target.textContent = `Velocity Arrow: ${showVelocityArrow ? 'ON' : 'OFF'}`;
});

document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) {
        const screenWidth = window.screen.width;
        const screenHeight = window.screen.height;
        const screenAspect = screenWidth / screenHeight;

        if (screenAspect > GAME_ASPECT_RATIO) {
            renderHeight = screenHeight;
            renderWidth = Math.round(screenHeight * GAME_ASPECT_RATIO);
            canvasOffsetX = (screenWidth - renderWidth) / 2;
            canvasOffsetY = 0;
        } else {
            renderWidth = screenWidth;
            renderHeight = Math.round(screenWidth / GAME_ASPECT_RATIO);
            canvasOffsetX = 0;
            canvasOffsetY = (screenHeight - renderHeight) / 2;
        }

        canvas.width = screenWidth;
        canvas.height = screenHeight;
        renderScale = renderWidth / GAME_WIDTH_UNITS;
    } else {
        renderWidth = 1067;
        renderHeight = 600;
        canvas.width = renderWidth;
        canvas.height = renderHeight;
        canvasOffsetX = 0;
        canvasOffsetY = 0;
        renderScale = renderWidth / GAME_WIDTH_UNITS;
    }
});

// Save Level functionality
const saveButton = document.getElementById('saveLevel');
const saveDialog = document.getElementById('saveDialog');
const saveFilenameInput = document.getElementById('saveFilename');
const saveConfirmBtn = document.getElementById('saveConfirmBtn');
const saveCancelBtn = document.getElementById('saveCancelBtn');
console.log('Save button element:', saveButton);

if (!saveButton) {
    console.error('Save Level button not found!');
} else {
    saveButton.addEventListener('click', () => {
        console.log('Save Level button clicked');

        // Always generate a fresh timestamp filename
        const now = new Date();
        const timestamp = now.getFullYear() + '-' +
            String(now.getMonth() + 1).padStart(2, '0') + '-' +
            String(now.getDate()).padStart(2, '0') + '_' +
            String(now.getHours()).padStart(2, '0') + '-' +
            String(now.getMinutes()).padStart(2, '0') + '-' +
            String(now.getSeconds()).padStart(2, '0');
        const defaultFilename = `level_${timestamp}`;

        // Show save dialog
        saveFilenameInput.value = defaultFilename;
        saveDialog.style.left = '50%';
        saveDialog.style.top = '50%';
        saveDialog.style.transform = 'translate(-50%, -50%)';
        saveDialog.classList.add('visible');
        saveFilenameInput.focus();
        saveFilenameInput.select();
    });

    // Cancel button
    saveCancelBtn.addEventListener('click', () => {
        saveDialog.classList.remove('visible');
        console.log('Save cancelled by user');
    });

    // Confirm button - actually save the file
    saveConfirmBtn.addEventListener('click', async () => {
        try {
            const userFilename = saveFilenameInput.value.trim();
            if (!userFilename) {
                alert('Please enter a filename');
                return;
            }

            const filename = userFilename.endsWith('.json') ? userFilename : `${userFilename}.json`;

            // Save current level state to levels array
            saveCurrentLevelState();

            // Create file data with levels array
            const fileData = {
                version: 1,
                fieldWidth: GAME_WIDTH_UNITS,
                currentLevel: 0,
                global: getGlobalSettings(),
                levels: levels
            };

            const jsonString = JSON.stringify(fileData, null, 2);

            // Try server save first, fall back to download
            try {
                const resp = await fetch(`/api/levels/${encodeURIComponent(filename)}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: jsonString
                });
                if (resp.ok) {
                    console.log(`Saved to server: levels/${filename}`);
                    currentSaveFilename = filename;
                } else {
                    throw new Error('Server save failed');
                }
            } catch (fetchErr) {
                // Fallback: download as file (when not using server)
                console.log('Server not available, falling back to download');
                const blob = new Blob([jsonString], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }

            saveDialog.classList.remove('visible');
        } catch (error) {
            console.error('Error saving level:', error);
        }
    });
}

// Load Level functionality
document.getElementById('loadLevel').addEventListener('click', async () => {
    const loadDialog = document.getElementById('loadDialog');
    const loadFileList = document.getElementById('loadFileList');

    // Try to fetch file list from server
    try {
        const resp = await fetch('/api/levels');
        if (!resp.ok) throw new Error('Server not available');
        const files = await resp.json();

        // Build file list UI
        if (files.length === 0) {
            loadFileList.innerHTML = '<div style="color: #888; padding: 10px;">No saved levels found. Use "Load from file..." to load a .json file.</div>';
        } else {
            loadFileList.innerHTML = files.map(f => `
                <div style="display: flex; align-items: center; padding: 6px 8px; cursor: pointer; border-radius: 4px; margin-bottom: 2px;"
                     onmouseover="this.style.background='#444'" onmouseout="this.style.background='transparent'"
                     class="load-file-item" data-filename="${f}">
                    <span style="flex: 1; font-size: 13px;">${f}</span>
                </div>
            `).join('');

            // Add click handlers
            loadFileList.querySelectorAll('.load-file-item').forEach(el => {
                el.addEventListener('click', async () => {
                    const fname = el.dataset.filename;
                    try {
                        const fileResp = await fetch(`/api/levels/${encodeURIComponent(fname)}`);
                        const data = await fileResp.json();
                        if (loadLevelData(data, fname)) {
                            console.log(`Loaded from server: levels/${fname}`);
                        }
                    } catch (err) {
                        alert('Error loading file: ' + err.message);
                    }
                    loadDialog.classList.remove('visible');
                });
            });
        }

        // Show dialog
        loadDialog.style.left = '50%';
        loadDialog.style.top = '50%';
        loadDialog.style.transform = 'translate(-50%, -50%)';
        loadDialog.classList.add('visible');
    } catch (fetchErr) {
        // Server not available - fall back to file input
        document.getElementById('fileInput').click();
    }
});

// Cancel button for load dialog
document.getElementById('loadCancelBtn').addEventListener('click', () => {
    document.getElementById('loadDialog').classList.remove('visible');
});

// "Load from file..." button in load dialog
document.getElementById('loadFromFileBtn').addEventListener('click', () => {
    document.getElementById('loadDialog').classList.remove('visible');
    document.getElementById('fileInput').click();
});

// File input handler (fallback / manual file load)
document.getElementById('fileInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const data = JSON.parse(event.target.result);
            if (loadLevelData(data, file.name)) {
                console.log('Loaded from file:', file.name);
            }
        } catch (error) {
            alert('Error loading level: ' + error.message);
        }
    };
    reader.readAsText(file);
    e.target.value = '';
});
