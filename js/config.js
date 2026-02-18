// config.js - Canvas setup, unit constants, coordinate conversion

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UNIT SYSTEM: 100 pixels = 1 game unit
const PIXELS_PER_UNIT = 100;

// Canvas and viewport management
const GAME_ASPECT_RATIO = 16 / 9;
const GAME_WIDTH_UNITS = 10.67;  // Game world is 10.67x6 units (16:9)
const GAME_HEIGHT_UNITS = 6.0;
const OLD_GAME_WIDTH_UNITS = 8.0;  // For centering imported old 4:3 levels
let renderWidth = 1067;
let renderHeight = 600;
let canvasOffsetX = 0;
let canvasOffsetY = 0;
let renderScale = renderWidth / GAME_WIDTH_UNITS;  // ~100 pixels per game unit

function unitsToPixels(units) {
    return units * renderScale;
}

function pixelsToUnits(pixels) {
    return pixels / renderScale;
}

function createStripePattern() {
    const patternCanvas = document.createElement('canvas');
    const patternSize = 20;
    patternCanvas.width = patternSize;
    patternCanvas.height = patternSize;
    const patternCtx = patternCanvas.getContext('2d');

    patternCtx.fillStyle = '#0a0a0a';
    patternCtx.fillRect(0, 0, patternSize, patternSize);

    patternCtx.strokeStyle = '#1a1a1a';
    patternCtx.lineWidth = 1;
    patternCtx.beginPath();
    patternCtx.moveTo(0, patternSize);
    patternCtx.lineTo(patternSize, 0);
    patternCtx.stroke();

    return patternCanvas;
}
