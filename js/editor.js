// editor.js - Level editor: shape creation, selection, transform/scale/rotate dialogs

// Editor mode button handlers
document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const mode = btn.dataset.mode;
        console.log('Mode button clicked:', mode);
        editorMode = mode;
        document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        // Update mode display text
        let modeText = mode.charAt(0).toUpperCase() + mode.slice(1);
        if (mode === 'moveplayer') {
            modeText = 'Move Player';
        } else if (mode === 'setstart') {
            modeText = 'Set Start';
        } else if (mode === 'setbluegoal') {
            modeText = 'Set Blue Goal';
        } else if (mode === 'setredgoal') {
            modeText = 'Set Red Goal';
        }
        document.getElementById('currentMode').textContent = modeText;

        selectedShape = null;
        document.getElementById('selectedShape').textContent = 'None';
        hideTransformDialog(); // Hide all dialogs when changing modes
        hideScaleDialog();
        hideRotateDialog();

        if (mode === 'clear') {
            const now = performance.now();
            const timeSinceLastClick = now - lastClearClickTime;

            if (timeSinceLastClick < 300) {
                // Double-click confirmed - clear walls
                console.log('Double-click confirmed, clearing walls');
                walls = [];
                selectedShape = null;
                document.getElementById('selectedShape').textContent = 'None';
                levelHasUnsavedChanges = true;

                // Reset to rect mode
                editorMode = 'rect';
                document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
                document.querySelector('[data-mode="rect"]').classList.add('active');
                document.getElementById('currentMode').textContent = 'Rectangle';
                lastClearClickTime = 0; // Reset
            } else {
                // First click - update time and show hint
                lastClearClickTime = now;
                document.getElementById('currentMode').textContent = 'Click again to clear';
            }
            return; // Prevent further processing
        }
    });
});

// Transform Dialog Logic
const transformDialog = document.getElementById('transformDialog');
const absXInput = document.getElementById('absX');
const absYInput = document.getElementById('absY');
const relXInput = document.getElementById('relX');
const relYInput = document.getElementById('relY');
const transformAccept = document.getElementById('transformAccept');

let dialogOriginalValues = { x: 0, y: 0 }; // Store original position when dialog opens
let isUpdatingInputs = false; // Prevent circular updates

// Function to show transform dialog
function showTransformDialog(shape) {
    // Get shape position (handle different shape types)
    let shapeX, shapeY;
    if (isGoalSelected()) {
        // Goals store top-left corner, show center for convenience
        shapeX = shape.x + goalWidth / 2;
        shapeY = shape.y + goalHeight / 2;
    } else if (shape.type === 'rect') {
        // Rectangle position is top-left corner, show center for convenience
        shapeX = shape.x + shape.w / 2;
        shapeY = shape.y + shape.h / 2;
    } else if (shape.type === 'square') {
        // Square position is top-left corner, show center for convenience
        shapeX = shape.x + shape.w / 2;
        shapeY = shape.y + shape.w / 2;
    } else {
        // Circles and hollow shapes have center position
        shapeX = shape.x;
        shapeY = shape.y;
    }

    dialogOriginalValues = { x: shapeX, y: shapeY };

    // Set initial values
    isUpdatingInputs = true;
    absXInput.value = shapeX.toFixed(2);
    absYInput.value = shapeY.toFixed(2);
    relXInput.value = '0';
    relYInput.value = '0';
    isUpdatingInputs = false;

    // Position dialog only if not already visible (preserve user's position)
    if (!transformDialog.classList.contains('visible')) {
        transformDialog.style.left = '50%';
        transformDialog.style.top = '50%';
        transformDialog.style.transform = 'translate(-50%, -50%)';
    }
    transformDialog.classList.add('visible');
}

// Function to hide transform dialog
function hideTransformDialog() {
    transformDialog.classList.remove('visible');
}

// Sync absolute and relative inputs
absXInput.addEventListener('input', () => {
    if (isUpdatingInputs) return;
    isUpdatingInputs = true;
    const newAbsX = parseFloat(absXInput.value) || 0;
    const relX = newAbsX - dialogOriginalValues.x;
    relXInput.value = relX.toFixed(2);
    isUpdatingInputs = false;
});

absYInput.addEventListener('input', () => {
    if (isUpdatingInputs) return;
    isUpdatingInputs = true;
    const newAbsY = parseFloat(absYInput.value) || 0;
    const relY = newAbsY - dialogOriginalValues.y;
    relYInput.value = relY.toFixed(2);
    isUpdatingInputs = false;
});

relXInput.addEventListener('input', () => {
    if (isUpdatingInputs) return;
    isUpdatingInputs = true;
    const relX = parseFloat(relXInput.value) || 0;
    const newAbsX = dialogOriginalValues.x + relX;
    absXInput.value = newAbsX.toFixed(2);
    isUpdatingInputs = false;
});

relYInput.addEventListener('input', () => {
    if (isUpdatingInputs) return;
    isUpdatingInputs = true;
    const relY = parseFloat(relYInput.value) || 0;
    const newAbsY = dialogOriginalValues.y + relY;
    absYInput.value = newAbsY.toFixed(2);
    isUpdatingInputs = false;
});

// Accept button - apply transform
transformAccept.addEventListener('click', () => {
    if (!selectedShape) return;

    const newX = parseFloat(absXInput.value) || 0;
    const newY = parseFloat(absYInput.value) || 0;

    // Apply position based on shape type
    if (isGoalSelected()) {
        // Convert from center to top-left corner using goal dimensions
        selectedShape.x = newX - goalWidth / 2;
        selectedShape.y = newY - goalHeight / 2;
        levelHasUnsavedChanges = true;
    } else if (selectedShape.type === 'rect') {
        // Convert from center to top-left corner
        selectedShape.x = newX - selectedShape.w / 2;
        selectedShape.y = newY - selectedShape.h / 2;
    } else if (selectedShape.type === 'square') {
        // Convert from center to top-left corner
        selectedShape.x = newX - selectedShape.w / 2;
        selectedShape.y = newY - selectedShape.w / 2;
    } else {
        // Circles and hollow shapes use center position
        selectedShape.x = newX;
        selectedShape.y = newY;
    }

    hideTransformDialog();
});

// Make dialog draggable by header
let isDragging = false;
let dragOffsetX = 0;
let dragOffsetY = 0;

const dialogHeader = document.getElementById('transformDialogHeader');

dialogHeader.addEventListener('mousedown', (e) => {
    isDragging = true;
    const rect = transformDialog.getBoundingClientRect();
    dragOffsetX = e.clientX - rect.left;
    dragOffsetY = e.clientY - rect.top;
    transformDialog.style.transform = 'none'; // Remove centering transform
});

document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    transformDialog.style.left = (e.clientX - dragOffsetX) + 'px';
    transformDialog.style.top = (e.clientY - dragOffsetY) + 'px';
});

document.addEventListener('mouseup', () => {
    isDragging = false;
});

// ==================== SCALE DIALOG LOGIC ====================
const scaleDialog = document.getElementById('scaleDialog');
const absScaleInput = document.getElementById('absScale');
const relScaleInput = document.getElementById('relScale');
const scaleAccept = document.getElementById('scaleAccept');

let scaleOriginalValue = 0;
let isUpdatingScaleInputs = false;

function showScaleDialog(shape) {
    // Get shape's current length/radius
    if (shape.type === 'rect') {
        // For rectangles, use the length dimension
        scaleOriginalValue = shape.w > shape.h ? shape.w : shape.h;
    } else if (shape.type === 'square') {
        // For squares, use the width (which equals height)
        scaleOriginalValue = shape.w;
    } else if (shape.type === 'circle') {
        scaleOriginalValue = shape.radius;
    } else if (shape.type === 'hollow' || shape.type === 'quarter') {
        scaleOriginalValue = shape.outerRadius;
    }

    isUpdatingScaleInputs = true;
    absScaleInput.value = scaleOriginalValue.toFixed(2);
    relScaleInput.value = '100';
    isUpdatingScaleInputs = false;

    // Position dialog only if not already visible (preserve user's position)
    if (!scaleDialog.classList.contains('visible')) {
        scaleDialog.style.left = '50%';
        scaleDialog.style.top = '50%';
        scaleDialog.style.transform = 'translate(-50%, -50%)';
    }
    scaleDialog.classList.add('visible');
}

function hideScaleDialog() {
    scaleDialog.classList.remove('visible');
}

absScaleInput.addEventListener('input', () => {
    if (isUpdatingScaleInputs) return;
    isUpdatingScaleInputs = true;
    const newAbs = parseFloat(absScaleInput.value) || 0;
    const percent = (newAbs / scaleOriginalValue) * 100;
    relScaleInput.value = percent.toFixed(1);
    isUpdatingScaleInputs = false;
});

relScaleInput.addEventListener('input', () => {
    if (isUpdatingScaleInputs) return;
    isUpdatingScaleInputs = true;
    const percent = parseFloat(relScaleInput.value) || 100;
    const newAbs = scaleOriginalValue * (percent / 100);
    absScaleInput.value = newAbs.toFixed(2);
    isUpdatingScaleInputs = false;
});

scaleAccept.addEventListener('click', () => {
    if (!selectedShape) return;

    const newValue = parseFloat(absScaleInput.value) || 0;

    if (selectedShape.type === 'rect') {
        // Calculate current center
        const centerX = selectedShape.x + selectedShape.w / 2;
        const centerY = selectedShape.y + selectedShape.h / 2;

        // Scale the length dimension
        if (selectedShape.w > selectedShape.h) {
            selectedShape.w = Math.max(WALL_THICKNESS * 2, newValue);
        } else {
            selectedShape.h = Math.max(WALL_THICKNESS * 2, newValue);
        }

        // Recalculate position to maintain center
        selectedShape.x = centerX - selectedShape.w / 2;
        selectedShape.y = centerY - selectedShape.h / 2;
    } else if (selectedShape.type === 'square') {
        // Calculate current center
        const centerX = selectedShape.x + selectedShape.w / 2;
        const centerY = selectedShape.y + selectedShape.w / 2;

        // Scale the square (both dimensions equal)
        selectedShape.w = Math.max(0.05, newValue);

        // Recalculate position to maintain center
        selectedShape.x = centerX - selectedShape.w / 2;
        selectedShape.y = centerY - selectedShape.w / 2;
    } else if (selectedShape.type === 'circle') {
        selectedShape.radius = Math.max(0.1, newValue);
    } else if (selectedShape.type === 'hollow' || selectedShape.type === 'quarter') {
        selectedShape.outerRadius = Math.max(WALL_THICKNESS * 2, newValue);
        selectedShape.innerRadius = selectedShape.outerRadius - WALL_THICKNESS;
    }

    hideScaleDialog();
});

// Make scale dialog draggable
const scaleDialogHeader = document.getElementById('scaleDialogHeader');
let isScaleDragging = false;
let scaleDragOffsetX = 0;
let scaleDragOffsetY = 0;

scaleDialogHeader.addEventListener('mousedown', (e) => {
    isScaleDragging = true;
    const rect = scaleDialog.getBoundingClientRect();
    scaleDragOffsetX = e.clientX - rect.left;
    scaleDragOffsetY = e.clientY - rect.top;
    scaleDialog.style.transform = 'none';
});

document.addEventListener('mousemove', (e) => {
    if (!isScaleDragging) return;
    scaleDialog.style.left = (e.clientX - scaleDragOffsetX) + 'px';
    scaleDialog.style.top = (e.clientY - scaleDragOffsetY) + 'px';
});

document.addEventListener('mouseup', () => {
    isScaleDragging = false;
});

// ==================== ROTATE DIALOG LOGIC ====================
const rotateDialog = document.getElementById('rotateDialog');
const absPiRadInput = document.getElementById('absPiRad');
const absDegInput = document.getElementById('absDeg');
const relPiRadInput = document.getElementById('relPiRad');
const relDegInput = document.getElementById('relDeg');
const rotateAccept = document.getElementById('rotateAccept');

let rotateOriginalValue = 0; // In radians
let isUpdatingRotateInputs = false;

function showRotateDialog(shape) {
    // Get current rotation (only for rects, squares, and quarters)
    if (shape.type === 'rect' || shape.type === 'square') {
        rotateOriginalValue = shape.angle || 0;
    } else if (shape.type === 'quarter') {
        // For quarters, use startAngle as the reference
        rotateOriginalValue = shape.startAngle || 0;
    } else {
        return; // Don't show for shapes that can't rotate
    }

    isUpdatingRotateInputs = true;
    absPiRadInput.value = (rotateOriginalValue / Math.PI).toFixed(3);
    absDegInput.value = (rotateOriginalValue * 180 / Math.PI).toFixed(1);
    relPiRadInput.value = '0';
    relDegInput.value = '0';
    isUpdatingRotateInputs = false;

    // Position dialog only if not already visible (preserve user's position)
    if (!rotateDialog.classList.contains('visible')) {
        rotateDialog.style.left = '50%';
        rotateDialog.style.top = '50%';
        rotateDialog.style.transform = 'translate(-50%, -50%)';
    }
    rotateDialog.classList.add('visible');
}

function hideRotateDialog() {
    rotateDialog.classList.remove('visible');
}

// Update all inputs when absolute πr changes
absPiRadInput.addEventListener('input', () => {
    if (isUpdatingRotateInputs) return;
    isUpdatingRotateInputs = true;
    const piRad = parseFloat(absPiRadInput.value) || 0;
    const rad = piRad * Math.PI;
    absDegInput.value = (rad * 180 / Math.PI).toFixed(1);
    relPiRadInput.value = (piRad - (rotateOriginalValue / Math.PI)).toFixed(3);
    relDegInput.value = ((rad - rotateOriginalValue) * 180 / Math.PI).toFixed(1);
    isUpdatingRotateInputs = false;
});

// Update all inputs when absolute degrees changes
absDegInput.addEventListener('input', () => {
    if (isUpdatingRotateInputs) return;
    isUpdatingRotateInputs = true;
    const deg = parseFloat(absDegInput.value) || 0;
    const rad = deg * Math.PI / 180;
    absPiRadInput.value = (rad / Math.PI).toFixed(3);
    relPiRadInput.value = ((rad - rotateOriginalValue) / Math.PI).toFixed(3);
    relDegInput.value = (deg - (rotateOriginalValue * 180 / Math.PI)).toFixed(1);
    isUpdatingRotateInputs = false;
});

// Update all inputs when relative πr changes
relPiRadInput.addEventListener('input', () => {
    if (isUpdatingRotateInputs) return;
    isUpdatingRotateInputs = true;
    const relPiRad = parseFloat(relPiRadInput.value) || 0;
    const newRad = rotateOriginalValue + (relPiRad * Math.PI);
    absPiRadInput.value = (newRad / Math.PI).toFixed(3);
    absDegInput.value = (newRad * 180 / Math.PI).toFixed(1);
    relDegInput.value = (relPiRad * 180).toFixed(1);
    isUpdatingRotateInputs = false;
});

// Update all inputs when relative degrees changes
relDegInput.addEventListener('input', () => {
    if (isUpdatingRotateInputs) return;
    isUpdatingRotateInputs = true;
    const relDeg = parseFloat(relDegInput.value) || 0;
    const relRad = relDeg * Math.PI / 180;
    const newRad = rotateOriginalValue + relRad;
    absPiRadInput.value = (newRad / Math.PI).toFixed(3);
    absDegInput.value = (newRad * 180 / Math.PI).toFixed(1);
    relPiRadInput.value = (relRad / Math.PI).toFixed(3);
    isUpdatingRotateInputs = false;
});

rotateAccept.addEventListener('click', () => {
    if (!selectedShape) return;

    const newAngle = parseFloat(absPiRadInput.value) * Math.PI;

    if (selectedShape.type === 'rect' || selectedShape.type === 'square') {
        selectedShape.angle = newAngle;
    } else if (selectedShape.type === 'quarter') {
        const deltaAngle = newAngle - rotateOriginalValue;
        selectedShape.startAngle += deltaAngle;
        selectedShape.endAngle += deltaAngle;
    }

    hideRotateDialog();
});

// Make rotate dialog draggable
const rotateDialogHeader = document.getElementById('rotateDialogHeader');
let isRotateDragging = false;
let rotateDragOffsetX = 0;
let rotateDragOffsetY = 0;

rotateDialogHeader.addEventListener('mousedown', (e) => {
    isRotateDragging = true;
    const rect = rotateDialog.getBoundingClientRect();
    rotateDragOffsetX = e.clientX - rect.left;
    rotateDragOffsetY = e.clientY - rect.top;
    rotateDialog.style.transform = 'none';
});

document.addEventListener('mousemove', (e) => {
    if (!isRotateDragging) return;
    rotateDialog.style.left = (e.clientX - rotateDragOffsetX) + 'px';
    rotateDialog.style.top = (e.clientY - rotateDragOffsetY) + 'px';
});

document.addEventListener('mouseup', () => {
    isRotateDragging = false;
});

// Canvas click handler for editor
canvas.addEventListener('click', (e) => {
    // If editor is disabled, don't process editor clicks
    if (!editorEnabled) return;

    const rect = canvas.getBoundingClientRect();

    // Calculate click position accounting for canvas display size vs internal size
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const canvasX = (e.clientX - rect.left) * scaleX;
    const canvasY = (e.clientY - rect.top) * scaleY;

    const clickX = pixelsToUnits(canvasX - canvasOffsetX);
    const clickY = pixelsToUnits(canvasY - canvasOffsetY);

    console.log('Click debug:');
    console.log('  clientX:', e.clientX, 'clientY:', e.clientY);
    console.log('  rect.left:', rect.left, 'rect.top:', rect.top);
    console.log('  rect.width:', rect.width, 'rect.height:', rect.height);
    console.log('  canvas.width:', canvas.width, 'canvas.height:', canvas.height);
    console.log('  scaleX:', scaleX, 'scaleY:', scaleY);
    console.log('  canvasX:', canvasX, 'canvasY:', canvasY);
    console.log('  canvasOffsetX:', canvasOffsetX, 'canvasOffsetY:', canvasOffsetY);
    console.log('  renderScale:', renderScale);
    console.log('  clickX (units):', clickX, 'clickY (units):', clickY);
    console.log('  editorMode:', editorMode);
    console.log('  walls count:', walls.length);

    // Shape placement modes
    if (editorMode === 'rect') {
        walls.push({ type: 'rect', x: clickX - 0.5, y: clickY - WALL_THICKNESS/2, w: 1, h: WALL_THICKNESS, angle: 0 });
        levelHasUnsavedChanges = true;
    } else if (editorMode === 'square') {
        const size = 1;
        walls.push({ type: 'square', x: clickX - size/2, y: clickY - size/2, w: size, angle: 0 });
        levelHasUnsavedChanges = true;
    } else if (editorMode === 'circle') {
        walls.push({ type: 'circle', x: clickX, y: clickY, radius: 0.5 });
        levelHasUnsavedChanges = true;
    } else if (editorMode === 'hollow') {
        const outerRadius = 0.8;
        walls.push({ type: 'hollow', x: clickX, y: clickY, outerRadius: outerRadius, innerRadius: outerRadius - WALL_THICKNESS });
        levelHasUnsavedChanges = true;
    } else if (editorMode === 'quarter') {
        const outerRadius = 0.8;
        walls.push({ type: 'quarter', x: clickX, y: clickY, outerRadius: outerRadius, innerRadius: outerRadius - WALL_THICKNESS, startAngle: 0, endAngle: Math.PI / 2 });
        levelHasUnsavedChanges = true;
    } else if (editorMode === 'moveplayer') {
        // Move player to clicked location
        player.x = clickX;
        player.y = clickY;
        // Reset velocity
        player.vx = 0;
        player.vy = 0;
        console.log('Player moved to:', clickX, clickY);
    } else if (editorMode === 'setstart') {
        // Set player start position
        playerStartPosition = { x: clickX, y: clickY };
        levelHasUnsavedChanges = true;
        console.log('Player start position set to:', clickX, clickY);
    } else if (editorMode === 'setbluegoal') {
        // Set blue goal position (top-left corner centered on click)
        blueGoal = { x: clickX - goalWidth / 2, y: clickY - goalHeight / 2 };
        levelHasUnsavedChanges = true;
        console.log('Blue goal set to:', blueGoal.x, blueGoal.y);
    } else if (editorMode === 'setredgoal') {
        // Set red goal position (top-left corner centered on click)
        redGoal = { x: clickX - goalWidth / 2, y: clickY - goalHeight / 2 };
        levelHasUnsavedChanges = true;
        console.log('Red goal set to:', redGoal.x, redGoal.y);
    } else if (editorMode === 'delete') {
        // Find and delete clicked shape
        let deleted = false;

        // Check goals first (they render on top, so should be checked first)
        if (pointInGoal(clickX, clickY, blueGoal)) {
            console.log('  DELETED blue goal');
            blueGoal = null;
            levelHasUnsavedChanges = true;
            deleted = true;
        } else if (pointInGoal(clickX, clickY, redGoal)) {
            console.log('  DELETED red goal');
            redGoal = null;
            levelHasUnsavedChanges = true;
            deleted = true;
        }

        if (!deleted) {
            console.log('  Delete mode - checking', walls.length, 'shapes');
            for (let i = walls.length - 1; i >= 0; i--) {
                const shape = walls[i];
                console.log('  Checking shape', i, '- type:', shape.type);
                if (shape.type === 'rect') {
                    console.log('    rect bounds: x:', shape.x, 'y:', shape.y, 'w:', shape.w, 'h:', shape.h);
                    console.log('    click would need to be: x between', shape.x, 'and', shape.x + shape.w);
                    console.log('    click would need to be: y between', shape.y, 'and', shape.y + shape.h);
                } else if (shape.type === 'circle') {
                    console.log('    circle: center:', shape.x, shape.y, 'radius:', shape.radius);
                }
                const hit = pointInShape(clickX, clickY, shape);
                console.log('    Hit:', hit);
                if (hit) {
                    console.log('  DELETED shape', i);
                    walls.splice(i, 1);
                    break;
                }
            }
        }
    } else if (editorMode === 'duplicate') {
        // First click selects a shape, second click on same shape duplicates it
        let clickedShape = null;

        // Check goals first
        if (pointInGoal(clickX, clickY, blueGoal)) {
            clickedShape = blueGoal;
        } else if (pointInGoal(clickX, clickY, redGoal)) {
            clickedShape = redGoal;
        }

        // Check walls
        if (!clickedShape) {
            for (let i = walls.length - 1; i >= 0; i--) {
                if (pointInShape(clickX, clickY, walls[i])) {
                    clickedShape = walls[i];
                    break;
                }
            }
        }

        if (clickedShape && clickedShape === selectedShape) {
            // Second click on same shape — duplicate it
            if (isGoalSelected()) {
                alert('Goals cannot be duplicated (only one of each)');
            } else {
                const clone = JSON.parse(JSON.stringify(clickedShape));
                // Offset slightly so it's visible
                clone.x += 0.2;
                clone.y += 0.2;
                walls.push(clone);
                selectedShape = clone;
                document.getElementById('selectedShape').textContent = clone.type + ' (copy)';
                levelHasUnsavedChanges = true;
                console.log('  DUPLICATED shape');
            }
        } else if (clickedShape) {
            // First click — select the shape
            selectedShape = clickedShape;
            if (clickedShape === blueGoal) {
                document.getElementById('selectedShape').textContent = 'Blue Goal';
            } else if (clickedShape === redGoal) {
                document.getElementById('selectedShape').textContent = 'Red Goal';
            } else {
                document.getElementById('selectedShape').textContent = clickedShape.type;
            }
            console.log('  SELECTED for duplicate');
        } else {
            selectedShape = null;
            document.getElementById('selectedShape').textContent = 'None';
        }
    } else if (editorMode === 'transform' || editorMode === 'scale' || editorMode === 'rotate') {
        // Find clicked shape
        selectedShape = null;

        // Check goals first (they render on top)
        if (pointInGoal(clickX, clickY, blueGoal)) {
            selectedShape = blueGoal;
            document.getElementById('selectedShape').textContent = 'Blue Goal';
            console.log('  SELECTED blue goal');
        } else if (pointInGoal(clickX, clickY, redGoal)) {
            selectedShape = redGoal;
            document.getElementById('selectedShape').textContent = 'Red Goal';
            console.log('  SELECTED red goal');
        }

        // Check walls if no goal was hit
        if (!selectedShape) {
            console.log('  Selection mode - checking', walls.length, 'shapes');
            for (let i = walls.length - 1; i >= 0; i--) {
                const shape = walls[i];
                console.log('  Checking shape', i, '- type:', shape.type);
                if (shape.type === 'rect') {
                    console.log('    rect bounds: x:', shape.x, 'y:', shape.y, 'w:', shape.w, 'h:', shape.h);
                }
                const hit = pointInShape(clickX, clickY, shape);
                console.log('    Hit:', hit);
                if (hit) {
                    selectedShape = shape;
                    document.getElementById('selectedShape').textContent = shape.type;
                    console.log('  SELECTED shape', i);
                    break;
                }
            }
        }

        // Show appropriate dialog based on mode and selection
        if (selectedShape) {
            if (editorMode === 'transform') {
                showTransformDialog(selectedShape);
            } else if (editorMode === 'scale') {
                if (isGoalSelected()) {
                    // Goals can't be scaled - their size is set via global settings
                    alert('Goal size is set via Goal settings (X Size / Y Size)');
                    hideScaleDialog();
                } else {
                    showScaleDialog(selectedShape);
                }
            } else if (editorMode === 'rotate') {
                if (isGoalSelected()) {
                    // Goals don't rotate
                    alert('Goals cannot be rotated');
                    hideRotateDialog();
                } else {
                    showRotateDialog(selectedShape);
                }
            }
        } else {
            // If no shape was selected, hide all dialogs
            hideTransformDialog();
            hideScaleDialog();
            hideRotateDialog();
            document.getElementById('selectedShape').textContent = 'None';
        }
    }
});

// Mouse drag handlers for transform/scale/rotate
canvas.addEventListener('mousedown', (e) => {
    if (!editorEnabled) return;
    if (editorMode !== 'transform' && editorMode !== 'scale' && editorMode !== 'rotate') return;
    if (!selectedShape) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const canvasX = (e.clientX - rect.left) * scaleX;
    const canvasY = (e.clientY - rect.top) * scaleY;
    const mouseX = pixelsToUnits(canvasX - canvasOffsetX);
    const mouseY = pixelsToUnits(canvasY - canvasOffsetY);

    // Start drag - store mouse position and shape state
    dragStart = { x: mouseX, y: mouseY };
    shapeBeforeDrag = JSON.parse(JSON.stringify(selectedShape)); // Deep copy

    // For scale mode with rectangles, store where on the length axis we clicked
    if (editorMode === 'scale' && (selectedShape.type === 'rect' || selectedShape.type === 'square')) {
        const centerX = selectedShape.x + selectedShape.w / 2;
        const centerY = (selectedShape.type === 'rect') ? selectedShape.y + selectedShape.h / 2 : selectedShape.y + selectedShape.w / 2;
        const angle = selectedShape.angle || 0;
        const isHorizontal = (selectedShape.type === 'rect') ? selectedShape.w > selectedShape.h : true; // squares are always treated as horizontal

        // Calculate click position relative to center
        const relX = mouseX - centerX;
        const relY = mouseY - centerY;

        // Project onto length axis to get distance along length from center
        let distanceAlongLength;
        if (isHorizontal) {
            const lengthAxisX = Math.cos(angle);
            const lengthAxisY = Math.sin(angle);
            distanceAlongLength = relX * lengthAxisX + relY * lengthAxisY;
        } else {
            const lengthAxisX = -Math.sin(angle);
            const lengthAxisY = Math.cos(angle);
            distanceAlongLength = relX * lengthAxisX + relY * lengthAxisY;
        }

        // Store as fraction of half-length (-1 to 1, where 0 is center)
        const currentLength = (selectedShape.type === 'rect') ? (isHorizontal ? selectedShape.w : selectedShape.h) : selectedShape.w;
        dragStart.lengthFraction = distanceAlongLength / (currentLength / 2);
    }

    // For rotate mode, store initial angle from center to click point
    if (editorMode === 'rotate') {
        let centerX, centerY;

        if (selectedShape.type === 'rect') {
            centerX = selectedShape.x + selectedShape.w / 2;
            centerY = selectedShape.y + selectedShape.h / 2;
        } else if (selectedShape.type === 'square') {
            centerX = selectedShape.x + selectedShape.w / 2;
            centerY = selectedShape.y + selectedShape.w / 2;
        } else if (selectedShape.type === 'quarter' || selectedShape.type === 'hollow') {
            centerX = selectedShape.x;
            centerY = selectedShape.y;
        }

        // Calculate angle from center to initial click point
        const relX = mouseX - centerX;
        const relY = mouseY - centerY;
        dragStart.initialAngleFromCenter = Math.atan2(relY, relX);
    }
});

canvas.addEventListener('mousemove', (e) => {
    if (!editorEnabled) return;
    if (!dragStart || !selectedShape) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const canvasX = (e.clientX - rect.left) * scaleX;
    const canvasY = (e.clientY - rect.top) * scaleY;
    const mouseX = pixelsToUnits(canvasX - canvasOffsetX);
    const mouseY = pixelsToUnits(canvasY - canvasOffsetY);

    const dx = mouseX - dragStart.x;
    const dy = mouseY - dragStart.y;

    if (editorMode === 'transform') {
        // Move shape (works for all types including goals)
        selectedShape.x = shapeBeforeDrag.x + dx;
        selectedShape.y = shapeBeforeDrag.y + dy;
        if (isGoalSelected()) {
            levelHasUnsavedChanges = true;
        }
    } else if (editorMode === 'scale') {
        // Scale shape - maintaining constant thickness and keeping clicked point under cursor

        if (selectedShape.type === 'rect') {
            // Calculate the original center of the rectangle
            const originalCenterX = shapeBeforeDrag.x + shapeBeforeDrag.w / 2;
            const originalCenterY = shapeBeforeDrag.y + shapeBeforeDrag.h / 2;

            // Determine if horizontal (wider than tall) or vertical
            const isHorizontal = shapeBeforeDrag.w > shapeBeforeDrag.h;

            // Get rotation angle (default to 0 if not defined)
            const angle = shapeBeforeDrag.angle || 0;

            // Calculate where the mouse is now relative to the center
            const currentRelX = mouseX - originalCenterX;
            const currentRelY = mouseY - originalCenterY;

            // Project current mouse position onto length axis
            let currentDistanceAlongLength;
            if (isHorizontal) {
                const lengthAxisX = Math.cos(angle);
                const lengthAxisY = Math.sin(angle);
                currentDistanceAlongLength = currentRelX * lengthAxisX + currentRelY * lengthAxisY;
            } else {
                const lengthAxisX = -Math.sin(angle);
                const lengthAxisY = Math.cos(angle);
                currentDistanceAlongLength = currentRelX * lengthAxisX + currentRelY * lengthAxisY;
            }

            // The point we clicked should be at lengthFraction of the new half-length
            // currentDistanceAlongLength = lengthFraction * (newLength / 2)
            // Solve for newLength:
            const lengthFraction = dragStart.lengthFraction || 0;

            let newLength;
            if (Math.abs(lengthFraction) < 0.01) {
                // Clicked very close to center - fall back to simple scaling
                const originalLength = isHorizontal ? shapeBeforeDrag.w : shapeBeforeDrag.h;
                const dragDistance = currentDistanceAlongLength;
                newLength = originalLength + dragDistance * 2; // *2 because it grows both directions
            } else {
                // Calculate length so clicked point stays under cursor
                newLength = (currentDistanceAlongLength / lengthFraction) * 2;
            }

            // Clamp to minimum size
            newLength = Math.max(WALL_THICKNESS * 2, newLength);

            // Set dimensions
            if (isHorizontal) {
                selectedShape.w = newLength;
                selectedShape.h = WALL_THICKNESS;
            } else {
                selectedShape.w = WALL_THICKNESS;
                selectedShape.h = newLength;
            }

            // Adjust position so center remains at original location
            selectedShape.x = originalCenterX - selectedShape.w / 2;
            selectedShape.y = originalCenterY - selectedShape.h / 2;

        } else if (selectedShape.type === 'square') {
            // Square scaling - keep it square and glue clicked point to cursor
            const originalCenterX = shapeBeforeDrag.x + shapeBeforeDrag.w / 2;
            const originalCenterY = shapeBeforeDrag.y + shapeBeforeDrag.w / 2;

            const angle = shapeBeforeDrag.angle || 0;

            // Calculate where the mouse is now relative to the center
            const currentRelX = mouseX - originalCenterX;
            const currentRelY = mouseY - originalCenterY;

            // Project current mouse position onto horizontal axis (treat squares as horizontal)
            const lengthAxisX = Math.cos(angle);
            const lengthAxisY = Math.sin(angle);
            const currentDistanceAlongLength = currentRelX * lengthAxisX + currentRelY * lengthAxisY;

            const lengthFraction = dragStart.lengthFraction || 0;

            let newSize;
            if (Math.abs(lengthFraction) < 0.01) {
                // Clicked near center - simple scaling
                const dragDistance = currentDistanceAlongLength;
                newSize = shapeBeforeDrag.w + dragDistance * 2;
            } else {
                // Calculate size so clicked point stays under cursor
                newSize = (currentDistanceAlongLength / lengthFraction) * 2;
            }

            // Clamp to minimum size
            newSize = Math.max(0.05, newSize);

            // Set both dimensions equal (it's a square!)
            selectedShape.w = newSize;

            // Adjust position so center remains at original location
            selectedShape.x = originalCenterX - selectedShape.w / 2;
            selectedShape.y = originalCenterY - selectedShape.w / 2;

        } else if (selectedShape.type === 'circle') {
            // For circles, use radial distance from center
            const originalCenterX = shapeBeforeDrag.x;
            const originalCenterY = shapeBeforeDrag.y;

            // Calculate vector from circle center to mouse
            const fromCenterX = mouseX - originalCenterX;
            const fromCenterY = mouseY - originalCenterY;
            const distanceFromCenter = Math.sqrt(fromCenterX * fromCenterX + fromCenterY * fromCenterY);

            // Scale based on how far from center the mouse is
            const scaleAmount = distanceFromCenter / shapeBeforeDrag.radius;
            selectedShape.radius = Math.max(0.1, shapeBeforeDrag.radius * scaleAmount);

            // Center position doesn't change for circles

        } else if (selectedShape.type === 'hollow' || selectedShape.type === 'quarter') {
            // For hollow shapes, use radial distance from center
            const originalCenterX = shapeBeforeDrag.x;
            const originalCenterY = shapeBeforeDrag.y;

            // Calculate vector from shape center to mouse
            const fromCenterX = mouseX - originalCenterX;
            const fromCenterY = mouseY - originalCenterY;
            const distanceFromCenter = Math.sqrt(fromCenterX * fromCenterX + fromCenterY * fromCenterY);

            // Scale based on how far from center the mouse is
            const scaleAmount = distanceFromCenter / shapeBeforeDrag.outerRadius;
            selectedShape.outerRadius = Math.max(WALL_THICKNESS * 2, shapeBeforeDrag.outerRadius * scaleAmount);
            selectedShape.innerRadius = selectedShape.outerRadius - WALL_THICKNESS;

            // Center position doesn't change for hollow shapes
        }
    } else if (editorMode === 'rotate') {
        // Rotate shape based on how mouse position rotates around the center
        let centerX, centerY;

        if (selectedShape.type === 'rect') {
            // Rectangle center is based on its dimensions
            centerX = shapeBeforeDrag.x + shapeBeforeDrag.w / 2;
            centerY = shapeBeforeDrag.y + shapeBeforeDrag.h / 2;
        } else if (selectedShape.type === 'square') {
            // Square center
            centerX = shapeBeforeDrag.x + shapeBeforeDrag.w / 2;
            centerY = shapeBeforeDrag.y + shapeBeforeDrag.w / 2;
        } else if (selectedShape.type === 'quarter' || selectedShape.type === 'hollow') {
            // Circular shapes have explicit center
            centerX = shapeBeforeDrag.x;
            centerY = shapeBeforeDrag.y;
        }

        // Calculate current angle from center to mouse
        const relX = mouseX - centerX;
        const relY = mouseY - centerY;
        const currentAngleFromCenter = Math.atan2(relY, relX);

        // Calculate rotation delta (how much we've rotated around center)
        const rotationDelta = currentAngleFromCenter - dragStart.initialAngleFromCenter;

        // Apply rotation
        if (selectedShape.type === 'rect' || selectedShape.type === 'square') {
            selectedShape.angle = shapeBeforeDrag.angle + rotationDelta;
        } else if (selectedShape.type === 'quarter') {
            selectedShape.startAngle = shapeBeforeDrag.startAngle + rotationDelta;
            selectedShape.endAngle = shapeBeforeDrag.endAngle + rotationDelta;
        }
    }
});

canvas.addEventListener('mouseup', (e) => {
    dragStart = null;
    shapeBeforeDrag = null;
});

// Helper to check if point is inside a goal rectangle
function pointInGoal(x, y, goal) {
    if (!goal) return false;
    return x >= goal.x && x <= goal.x + goalWidth &&
           y >= goal.y && y <= goal.y + goalHeight;
}

// Helper to check if selectedShape is a goal
function isGoalSelected() {
    return selectedShape === blueGoal || selectedShape === redGoal;
}

// Helper to check if point is inside a shape
function pointInShape(x, y, shape) {
    if (shape.type === 'rect') {
        if (shape.angle && shape.angle !== 0) {
            // Rotated rectangle - transform click to local coordinates
            const rectCenterX = shape.x + shape.w / 2;
            const rectCenterY = shape.y + shape.h / 2;

            console.log('      Rotated rect check:');
            console.log('        shape.x:', shape.x, 'shape.y:', shape.y);
            console.log('        shape.w:', shape.w, 'shape.h:', shape.h);
            console.log('        shape.angle:', shape.angle, '(', (shape.angle * 180 / Math.PI).toFixed(1), 'degrees)');
            console.log('        rectCenter:', rectCenterX, rectCenterY);

            // Translate to origin
            const translatedX = x - rectCenterX;
            const translatedY = y - rectCenterY;
            console.log('        translated:', translatedX, translatedY);

            // Rotate by -angle (inverse rotation)
            const cos = Math.cos(-shape.angle);
            const sin = Math.sin(-shape.angle);
            const localX = translatedX * cos - translatedY * sin;
            const localY = translatedX * sin + translatedY * cos;
            console.log('        local coords:', localX, localY);
            console.log('        bounds: x in [-', shape.w/2, ',', shape.w/2, '], y in [-', shape.h/2, ',', shape.h/2, ']');

            // Check against local bounds
            const hit = localX >= -shape.w / 2 && localX <= shape.w / 2 &&
                        localY >= -shape.h / 2 && localY <= shape.h / 2;
            console.log('        result:', hit);
            return hit;
        } else {
            // Non-rotated rectangle
            console.log('      Non-rotated rect check:');
            console.log('        bounds: x in [', shape.x, ',', shape.x + shape.w, '], y in [', shape.y, ',', shape.y + shape.h, ']');
            console.log('        click:', x, y);
            const hit = x >= shape.x && x <= shape.x + shape.w &&
                        y >= shape.y && y <= shape.y + shape.h;
            console.log('        result:', hit);
            return hit;
        }
    } else if (shape.type === 'square') {
        if (shape.angle && shape.angle !== 0) {
            // Rotated square - transform click to local coordinates
            const squareCenterX = shape.x + shape.w / 2;
            const squareCenterY = shape.y + shape.w / 2;

            const translatedX = x - squareCenterX;
            const translatedY = y - squareCenterY;

            const cos = Math.cos(-shape.angle);
            const sin = Math.sin(-shape.angle);
            const localX = translatedX * cos - translatedY * sin;
            const localY = translatedX * sin + translatedY * cos;

            return localX >= -shape.w / 2 && localX <= shape.w / 2 &&
                   localY >= -shape.w / 2 && localY <= shape.w / 2;
        } else {
            // Non-rotated square
            return x >= shape.x && x <= shape.x + shape.w &&
                   y >= shape.y && y <= shape.y + shape.w;
        }
    } else if (shape.type === 'circle') {
        const dx = x - shape.x;
        const dy = y - shape.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        return dist <= shape.radius;
    } else if (shape.type === 'hollow') {
        const dx = x - shape.x;
        const dy = y - shape.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        return dist >= shape.innerRadius && dist <= shape.outerRadius;
    } else if (shape.type === 'quarter') {
        const dx = x - shape.x;
        const dy = y - shape.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // Calculate angle from center to click point
        let angle = Math.atan2(dy, dx);
        if (angle < 0) angle += Math.PI * 2;  // Normalize to [0, 2π]

        // Normalize shape angles to [0, 2π]
        let startAngle = shape.startAngle || 0;
        let endAngle = shape.endAngle || Math.PI / 2;
        if (startAngle < 0) startAngle += Math.PI * 2;
        if (endAngle < 0) endAngle += Math.PI * 2;

        // Additional normalization: bring both angles into [0, 2π] by modulo
        startAngle = startAngle % (Math.PI * 2);
        endAngle = endAngle % (Math.PI * 2);

        // Check if distance is within the ring
        const distanceInRange = dist >= shape.innerRadius && dist <= shape.outerRadius;

        // Check if angle is within angular range
        // Handle wrap-around case where the arc crosses the 0/2π boundary
        let angleInRange;
        if (startAngle <= endAngle) {
            // Normal case: angular range doesn't wrap around
            angleInRange = angle >= startAngle && angle <= endAngle;
        } else {
            // Wrap-around case: angular range crosses 0/2π boundary
            // Point is in range if angle >= start OR angle <= end
            angleInRange = angle >= startAngle || angle <= endAngle;
        }

        return distanceInRange && angleInRange;
    }
    return false;
}
