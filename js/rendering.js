// rendering.js - Stats display and canvas rendering

function updateStatsDisplay(p, currentTime) {
    // Bounce ready indicator
    let withinBounceWindow = false;
    let displayPreservation = 0;

    p.wallCollisionStates.forEach((state, wall) => {
        if (state.bounceConsumed) return;
        const timeSinceWallHit = currentTime - state.collisionTime;
        const timeSinceBouncePressTime = currentTime - p.lastBouncePressTime;

        if (timeSinceWallHit >= 0 && timeSinceWallHit <= bounceWindow) {
            withinBounceWindow = true;
            let accuracy = 1.0 - (timeSinceWallHit / bounceWindow);
            accuracy = Math.pow(accuracy, efficiencyExponent);
            if (efficiencySegmentsEnabled) {
                const segmentIndex = Math.ceil(accuracy * efficiencySegments);
                accuracy = segmentIndex / efficiencySegments;
            }
            const preservation = accuracy * maxBounceEfficiency + (efficiencyOffset / 100);
            displayPreservation = Math.max(displayPreservation, preservation);
        } else if (timeSinceBouncePressTime >= 0 && timeSinceBouncePressTime <= bounceWindow) {
            withinBounceWindow = true;
            let accuracy = 1.0 - (timeSinceBouncePressTime / bounceWindow);
            accuracy = Math.pow(accuracy, efficiencyExponent);
            if (efficiencySegmentsEnabled) {
                const segmentIndex = Math.ceil(accuracy * efficiencySegments);
                accuracy = segmentIndex / efficiencySegments;
            }
            const preservation = accuracy * maxBounceEfficiency + (efficiencyOffset / 100);
            displayPreservation = Math.max(displayPreservation, preservation);
        }
    });

    document.getElementById('bounceReadyDisplay').textContent = withinBounceWindow ?
        `Yes (${(displayPreservation * 100).toFixed(0)}%)` : 'No';
    document.getElementById('lastAccuracyDisplay').textContent = p.lastBounceAccuracy >= 0 ?
        `${(p.lastBounceAccuracy * 100).toFixed(2)}%` : '-';
    document.getElementById('lastBounceDisplay').textContent = p.lastBounceEfficiency >= 0 ?
        `${(p.lastBounceEfficiency * 100).toFixed(2)}%` : '-';
    document.getElementById('avgAccuracyDisplay').textContent = p.bounceCount > 0 ?
        `${((p.bounceAccuracySum / p.bounceCount) * 100).toFixed(2)}% (n=${p.bounceCount})` : '-';

    // Brake bounce ready indicator
    let brakeBounceReady = false;
    let brakeBounceDisplayAccuracy = 0;
    if ((p.input.brake || p.input.gpBrake) && !p.brakeDisabledUntilRelease && p.currentEnergy > 0) {
        const timeSinceZero = currentTime - p.reachedZeroSpeedTime;
        const timeSinceBouncePress = currentTime - p.brakeBoostPressTime;

        if (timeSinceZero >= 0 && timeSinceZero <= brakeLaunchWindow) {
            brakeBounceReady = true;
            brakeBounceDisplayAccuracy = 1.0 - (timeSinceZero / brakeLaunchWindow);
        } else if (timeSinceBouncePress >= 0 && timeSinceBouncePress <= brakeLaunchWindow) {
            brakeBounceReady = true;
            brakeBounceDisplayAccuracy = 1.0 - (timeSinceBouncePress / brakeLaunchWindow);
        }
    }
    document.getElementById('brakeBounceReadyDisplay').textContent = brakeBounceReady ?
        `Yes (${(brakeBounceDisplayAccuracy * 100).toFixed(0)}%)` : 'No';
    document.getElementById('lastBrakeBounceAccuracyDisplay').textContent = p.lastBrakeBounceAccuracy >= 0 ?
        `${(p.lastBrakeBounceAccuracy * 100).toFixed(2)}%` : '-';

    // Stored speed from walls
    let maxStoredSpeed = 0;
    p.wallCollisionStates.forEach((state, wall) => {
        if (!state.bounceConsumed && state.speed > maxStoredSpeed) {
            maxStoredSpeed = state.speed;
        }
    });
    document.getElementById('storedSpeedDisplay').textContent = maxStoredSpeed.toFixed(2);
    document.getElementById('highestSpeedDisplay').textContent = p.highestSpeed.toFixed(2);

    const currentSpeed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    document.getElementById('posDisplay').textContent =
        `${p.x.toFixed(2)}, ${p.y.toFixed(2)}`;
    document.getElementById('velDisplay').textContent =
        `${p.vx.toFixed(2)}, ${p.vy.toFixed(2)}`;
    document.getElementById('speedDisplay').textContent = currentSpeed.toFixed(2);
}

function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // Fill entire canvas with black
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw diagonal stripes in letterbox/pillarbox areas
    if (canvasOffsetX > 0 || canvasOffsetY > 0) {
        const pattern = ctx.createPattern(createStripePattern(), 'repeat');
        ctx.fillStyle = pattern;
        if (canvasOffsetX > 0) {
            // Pillarbox - left and right bars
            ctx.fillRect(0, 0, canvasOffsetX, canvas.height);
            ctx.fillRect(canvasOffsetX + renderWidth, 0, canvasOffsetX, canvas.height);
        } else if (canvasOffsetY > 0) {
            // Letterbox - top and bottom bars
            ctx.fillRect(0, 0, canvas.width, canvasOffsetY);
            ctx.fillRect(0, canvasOffsetY + renderHeight, canvas.width, canvasOffsetY);
        }
    }

    ctx.translate(canvasOffsetX, canvasOffsetY);

    // Draw center-float gravity zone gradients
    if (gravityMode === 'center-float' && gravityEnabled) {
        const fieldW = renderWidth;
        const fieldH = renderHeight;
        const thirdW = fieldW / 3;
        const maxAlpha = 0.15; // Subtle maximum opacity at edges

        // Left third: transparent at right edge (deadzone boundary) → blue at left edge
        const leftGrad = ctx.createLinearGradient(0, 0, thirdW, 0);
        leftGrad.addColorStop(0, `rgba(40, 120, 255, ${maxAlpha})`);
        leftGrad.addColorStop(1, 'rgba(40, 120, 255, 0)');
        ctx.fillStyle = leftGrad;
        ctx.fillRect(0, 0, thirdW, fieldH);

        // Right third: transparent at left edge (deadzone boundary) → red at right edge
        const rightGrad = ctx.createLinearGradient(fieldW - thirdW, 0, fieldW, 0);
        rightGrad.addColorStop(0, 'rgba(255, 60, 60, 0)');
        rightGrad.addColorStop(1, `rgba(255, 60, 60, ${maxAlpha})`);
        ctx.fillStyle = rightGrad;
        ctx.fillRect(fieldW - thirdW, 0, thirdW, fieldH);

        // Dotted lines at gravity zone boundaries
        ctx.setLineDash([6, 8]);
        ctx.lineWidth = 1;

        // Left boundary (blue)
        ctx.strokeStyle = 'rgba(40, 120, 255, 0.35)';
        ctx.beginPath();
        ctx.moveTo(thirdW, 0);
        ctx.lineTo(thirdW, fieldH);
        ctx.stroke();

        // Right boundary (red)
        ctx.strokeStyle = 'rgba(255, 60, 60, 0.35)';
        ctx.beginPath();
        ctx.moveTo(fieldW - thirdW, 0);
        ctx.lineTo(fieldW - thirdW, fieldH);
        ctx.stroke();

        ctx.setLineDash([]);
    }

    ctx.fillStyle = '#444';
    walls.forEach(wall => {
        if (wall.type === 'circle') {
            ctx.beginPath();
            ctx.arc(
                unitsToPixels(wall.x),
                unitsToPixels(wall.y),
                unitsToPixels(wall.radius),
                0,
                Math.PI * 2
            );
            ctx.fill();
        } else if (wall.type === 'hollow') {
            // Draw hollow circle (ring)
            ctx.beginPath();
            ctx.arc(
                unitsToPixels(wall.x),
                unitsToPixels(wall.y),
                unitsToPixels(wall.outerRadius),
                0,
                Math.PI * 2
            );
            ctx.arc(
                unitsToPixels(wall.x),
                unitsToPixels(wall.y),
                unitsToPixels(wall.innerRadius),
                0,
                Math.PI * 2,
                true  // Counter-clockwise for inner circle
            );
            ctx.fill('evenodd');
        } else if (wall.type === 'quarter') {
            // Draw quarter ring
            const x = unitsToPixels(wall.x);
            const y = unitsToPixels(wall.y);
            const outer = unitsToPixels(wall.outerRadius);
            const inner = unitsToPixels(wall.innerRadius);
            const start = wall.startAngle || 0;
            const end = wall.endAngle || Math.PI / 2;

            ctx.beginPath();
            // Outer arc
            ctx.arc(x, y, outer, start, end);
            // Line to inner arc
            ctx.lineTo(
                x + Math.cos(end) * inner,
                y + Math.sin(end) * inner
            );
            // Inner arc (backwards)
            ctx.arc(x, y, inner, end, start, true);
            // Close path
            ctx.closePath();
            ctx.fill();
        } else if (wall.type === 'rect') {
            ctx.save();
            const wallCenterX = unitsToPixels(wall.x + wall.w / 2);
            const wallCenterY = unitsToPixels(wall.y + wall.h / 2);
            ctx.translate(wallCenterX, wallCenterY);
            if (wall.angle) ctx.rotate(wall.angle);
            ctx.fillRect(
                -unitsToPixels(wall.w) / 2,
                -unitsToPixels(wall.h) / 2,
                unitsToPixels(wall.w),
                unitsToPixels(wall.h)
            );
            ctx.restore();
        } else if (wall.type === 'square') {
            ctx.save();
            const wallCenterX = unitsToPixels(wall.x + wall.w / 2);
            const wallCenterY = unitsToPixels(wall.y + wall.w / 2);
            ctx.translate(wallCenterX, wallCenterY);
            if (wall.angle) ctx.rotate(wall.angle);
            ctx.fillRect(
                -unitsToPixels(wall.w) / 2,
                -unitsToPixels(wall.w) / 2,
                unitsToPixels(wall.w),
                unitsToPixels(wall.w)
            );
            ctx.restore();
        }

        // Highlight selected shape
        if (wall === selectedShape) {
            ctx.strokeStyle = '#ff0';
            ctx.lineWidth = 3;
            ctx.setLineDash([5, 5]);
            if (wall.type === 'circle') {
                ctx.beginPath();
                ctx.arc(
                    unitsToPixels(wall.x),
                    unitsToPixels(wall.y),
                    unitsToPixels(wall.radius) + 5,
                    0,
                    Math.PI * 2
                );
                ctx.stroke();
            } else if (wall.type === 'hollow' || wall.type === 'quarter') {
                ctx.beginPath();
                ctx.arc(
                    unitsToPixels(wall.x),
                    unitsToPixels(wall.y),
                    unitsToPixels(wall.outerRadius) + 5,
                    wall.startAngle || 0,
                    wall.endAngle || Math.PI * 2
                );
                ctx.stroke();
            } else if (wall.type === 'rect') {
                ctx.save();
                const wallCenterX = unitsToPixels(wall.x + wall.w / 2);
                const wallCenterY = unitsToPixels(wall.y + wall.h / 2);
                ctx.translate(wallCenterX, wallCenterY);
                if (wall.angle) ctx.rotate(wall.angle);
                ctx.strokeRect(
                    -unitsToPixels(wall.w) / 2 - 5,
                    -unitsToPixels(wall.h) / 2 - 5,
                    unitsToPixels(wall.w) + 10,
                    unitsToPixels(wall.h) + 10
                );
                ctx.restore();
            } else if (wall.type === 'square') {
                ctx.save();
                const wallCenterX = unitsToPixels(wall.x + wall.w / 2);
                const wallCenterY = unitsToPixels(wall.y + wall.w / 2);
                ctx.translate(wallCenterX, wallCenterY);
                if (wall.angle) ctx.rotate(wall.angle);
                ctx.strokeRect(
                    -unitsToPixels(wall.w) / 2 - 5,
                    -unitsToPixels(wall.w) / 2 - 5,
                    unitsToPixels(wall.w) + 10,
                    unitsToPixels(wall.w) + 10
                );
                ctx.restore();
            }
            ctx.setLineDash([]);
        }
    });

    // Draw player start position indicator (semi-transparent green circle)
    if (playerStartPosition) {
        ctx.fillStyle = 'rgba(0, 255, 0, 0.3)';
        ctx.beginPath();
        ctx.arc(
            unitsToPixels(playerStartPosition.x),
            unitsToPixels(playerStartPosition.y),
            unitsToPixels(players[0].radiusUnits),
            0,
            Math.PI * 2
        );
        ctx.fill();
    }

    // Draw blue goal (semi-transparent blue rectangle)
    if (blueGoal) {
        ctx.fillStyle = 'rgba(68, 170, 255, 0.3)';
        ctx.fillRect(
            unitsToPixels(blueGoal.x),
            unitsToPixels(blueGoal.y),
            unitsToPixels(goalWidth),
            unitsToPixels(goalHeight)
        );
        ctx.strokeStyle = 'rgba(68, 170, 255, 0.6)';
        ctx.lineWidth = 2;
        ctx.strokeRect(
            unitsToPixels(blueGoal.x),
            unitsToPixels(blueGoal.y),
            unitsToPixels(goalWidth),
            unitsToPixels(goalHeight)
        );

        // Highlight if selected
        if (blueGoal === selectedShape) {
            ctx.strokeStyle = '#ff0';
            ctx.lineWidth = 3;
            ctx.setLineDash([5, 5]);
            ctx.strokeRect(
                unitsToPixels(blueGoal.x) - 5,
                unitsToPixels(blueGoal.y) - 5,
                unitsToPixels(goalWidth) + 10,
                unitsToPixels(goalHeight) + 10
            );
            ctx.setLineDash([]);
        }
    }

    // Draw red goal (semi-transparent red rectangle)
    if (redGoal) {
        ctx.fillStyle = 'rgba(255, 68, 68, 0.3)';
        ctx.fillRect(
            unitsToPixels(redGoal.x),
            unitsToPixels(redGoal.y),
            unitsToPixels(goalWidth),
            unitsToPixels(goalHeight)
        );
        ctx.strokeStyle = 'rgba(255, 68, 68, 0.6)';
        ctx.lineWidth = 2;
        ctx.strokeRect(
            unitsToPixels(redGoal.x),
            unitsToPixels(redGoal.y),
            unitsToPixels(goalWidth),
            unitsToPixels(goalHeight)
        );

        // Highlight if selected
        if (redGoal === selectedShape) {
            ctx.strokeStyle = '#ff0';
            ctx.lineWidth = 3;
            ctx.setLineDash([5, 5]);
            ctx.strokeRect(
                unitsToPixels(redGoal.x) - 5,
                unitsToPixels(redGoal.y) - 5,
                unitsToPixels(goalWidth) + 10,
                unitsToPixels(goalHeight) + 10
            );
            ctx.setLineDash([]);
        }
    }

    // Draw ball
    {
        const bx = unitsToPixels(ball.x);
        const by = unitsToPixels(ball.y);
        const bRadius = unitsToPixels(ball.radiusUnits);
        ctx.fillStyle = '#ccc';
        ctx.beginPath();
        ctx.arc(bx, by, bRadius, 0, Math.PI * 2);
        ctx.fill();
        // Subtle outline
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    // Draw all players
    for (const p of players) {
        const px = unitsToPixels(p.x);
        const py = unitsToPixels(p.y);
        const scaledRadius = unitsToPixels(p.radiusUnits);

        // Velocity arrow (local player only)
        if (p === players[0] && showVelocityArrow && (p.vx !== 0 || p.vy !== 0)) {
            ctx.strokeStyle = '#f44';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + unitsToPixels(p.vx) * 0.1, py + unitsToPixels(p.vy) * 0.1);
            ctx.stroke();
        }

        // Player circle
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, scaledRadius, 0, Math.PI * 2);
        ctx.fill();
    }

    // Draw energy bar for local player (upper left corner, fills from bottom to top)
    const barX = 10;
    const barY = 10;
    const barWidth = 20;
    const barHeight = 100;
    const energyPercent = maxEnergy > 0 ? players[0].currentEnergy / maxEnergy : 0;
    const filledHeight = barHeight * energyPercent;

    // Bar background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(barX, barY, barWidth, barHeight);

    // Bar fill (from bottom to top)
    ctx.fillStyle = '#0f0';
    ctx.fillRect(barX, barY + barHeight - filledHeight, barWidth, filledHeight);

    // Bar border
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barWidth, barHeight);
}
