// physics.js - Collision detection and physics engine

function checkCollision(circle, wall) {
    if (wall.type === 'circle') {
        const dx = circle.x - wall.x;
        const dy = circle.y - wall.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        return dist < (circle.radius + wall.radius);
    }

    if (wall.type === 'hollow' || wall.type === 'quarter') {
        const dx = circle.x - wall.x;
        const dy = circle.y - wall.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        // Collision if player overlaps with either inner or outer edge
        return (dist + circle.radius > wall.innerRadius &&
                dist - circle.radius < wall.outerRadius);
    }

    // For squares, use w for both dimensions
    const wallW = wall.w;
    const wallH = (wall.type === 'square') ? wall.w : wall.h;

    if (wall.angle && wall.angle !== 0) {
        const rectCenterX = wall.x + wallW / 2;
        const rectCenterY = wall.y + wallH / 2;
        const translatedX = circle.x - rectCenterX;
        const translatedY = circle.y - rectCenterY;
        const cos = Math.cos(-wall.angle);
        const sin = Math.sin(-wall.angle);
        const rotatedX = translatedX * cos - translatedY * sin;
        const rotatedY = translatedX * sin + translatedY * cos;
        const localCircle = {
            x: rotatedX + wallW / 2,
            y: rotatedY + wallH / 2,
            radius: circle.radius
        };
        const closestX = Math.max(0, Math.min(localCircle.x, wallW));
        const closestY = Math.max(0, Math.min(localCircle.y, wallH));
        const dx = localCircle.x - closestX;
        const dy = localCircle.y - closestY;
        return (dx * dx + dy * dy) < (circle.radius * circle.radius);
    } else {
        const closestX = Math.max(wall.x, Math.min(circle.x, wall.x + wallW));
        const closestY = Math.max(wall.y, Math.min(circle.y, wall.y + wallH));
        const dx = circle.x - closestX;
        const dy = circle.y - closestY;
        return (dx * dx + dy * dy) < (circle.radius * circle.radius);
    }
}

// === PER-PLAYER PHYSICS ===
// Processes physics for a single player: input, movement, collision, bouncing
function updatePlayerPhysics(p, dt, currentTime) {
    // Helper: Check if wall normal changed significantly
    function normalChanged(wall, newNormal) {
        const state = p.wallCollisionStates.get(wall);
        if (!state) return true;
        const lastNormal = state.normal;
        const dotProduct = lastNormal.x * newNormal.x + lastNormal.y * newNormal.y;
        return dotProduct < 0.5;
    }

    // Helper: Update per-wall bounce state on collision
    function updateWallBounceState(wall, normal, speed) {
        const MIN_BOUNCE_SPEED = 0.5;
        if (speed < MIN_BOUNCE_SPEED) return;
        const state = p.wallCollisionStates.get(wall);
        const wasAgainstThisWall = state && (currentTime - state.collisionTime) < 0.1;
        if (!wasAgainstThisWall || normalChanged(wall, normal)) {
            p.wallCollisionStates.set(wall, {
                collisionTime: currentTime,
                normal: { x: normal.x, y: normal.y },
                speed: speed,
                bounceConsumed: false,
                justCollided: true
            });
        }
    }

    let ax = 0, ay = 0, isAccelerating = false;

    // Combine keyboard + gamepad inputs
    const brakeInput = p.input.brake || p.input.gpBrake;
    const bounceInput = p.input.bounce || p.input.gpBounce;

    const isBraking = brakeInput && !p.brakeDisabledUntilRelease;

    if (!isBraking) {
        // Analog stick input (takes priority if non-zero)
        if (p.input.stickX !== 0 || p.input.stickY !== 0) {
            if (inputEnabled.a || inputEnabled.d) ax += p.input.stickX * acceleration;
            if (inputEnabled.w || inputEnabled.s) ay += p.input.stickY * acceleration;
            isAccelerating = (ax !== 0 || ay !== 0);
        } else {
            // Keyboard input (binary)
            if (p.input.up && inputEnabled.w) { ay -= acceleration; isAccelerating = true; }
            if (p.input.down && inputEnabled.s) { ay += acceleration; isAccelerating = true; }
            if (p.input.left && inputEnabled.a) { ax -= acceleration; isAccelerating = true; }
            if (p.input.right && inputEnabled.d) { ax += acceleration; isAccelerating = true; }
        }
    }

    // Apply gravity (skip if braking below gravity brake cancel speed)
    const currentSpeedForGravity = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    const gravityBrakeCancelled = isBraking && gravityBrakeCancel > 0 && currentSpeedForGravity < gravityBrakeCancel;

    if (gravityEnabled && !gravityBrakeCancelled) {
        if (gravityMode === 'center-float') {
            // Horizontal pull toward center X.
            // Center third of the field (inner 1/3) = zero gravity.
            // Outer thirds ramp linearly from 0 to full gravity at the edges.
            const centerX = GAME_WIDTH_UNITS / 2;
            const dx = centerX - p.x;
            const absDx = Math.abs(dx);
            const deadzone = GAME_WIDTH_UNITS / 6; // 1/3 of half-width = center third
            if (absDx > deadzone) {
                const rampDist = absDx - deadzone;
                const maxRamp = GAME_WIDTH_UNITS / 2 - deadzone; // remaining distance to edge
                const force = gravity * (rampDist / maxRamp);
                p.vx += Math.sign(dx) * force * dt;
            }
        } else {
            // Normal downward gravity
            p.vy += gravity * dt;
        }
    }

    const bounceJustPressed = bounceInput && !p.bounceWasPressed;
    p.bounceWasPressed = bounceInput;

    if (bounceJustPressed) {
        p.lastBouncePressTime = currentTime;

        // If braking with energy, record bounce press time and direction
        if (brakeInput && !p.brakeDisabledUntilRelease && p.currentEnergy > 0) {
            p.brakeBoostPressTime = currentTime;
            // Direction: use left stick if active (controller), otherwise mouse
            if (p.input.stickX !== 0 || p.input.stickY !== 0) {
                const mag = Math.sqrt(p.input.stickX * p.input.stickX + p.input.stickY * p.input.stickY);
                p.brakeBoostDirection.x = p.input.stickX / mag;
                p.brakeBoostDirection.y = p.input.stickY / mag;
            } else {
                const dx = p.input.mouseX - p.x;
                const dy = p.input.mouseY - p.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist > 0) {
                    p.brakeBoostDirection.x = dx / dist;
                    p.brakeBoostDirection.y = dy / dist;
                }
            }
        }
    }

    p.vx += ax * dt;
    p.vy += ay * dt;

    let speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    if (speed > maxSpeed) {
        const excessSpeed = speed - maxSpeed;
        p.currentEnergy = Math.min(maxEnergy, p.currentEnergy + excessSpeed);
        p.lastEnergyGainTime = currentTime;
        p.vx = (p.vx / speed) * maxSpeed;
        p.vy = (p.vy / speed) * maxSpeed;
    }

    if (frictionEnabled && (!frictionOnlyWhenNotAccelerating || !isAccelerating)) {
        if (frictionMode === 'multiplication') {
            p.vx *= friction;
            p.vy *= friction;
        } else {
            const currentSpeed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
            if (currentSpeed > 0) {
                const frictionAmount = friction * dt;
                const newSpeed = Math.max(0, currentSpeed - frictionAmount);
                const scale = newSpeed / currentSpeed;
                p.vx *= scale;
                p.vy *= scale;
            }
        }
    }

    // Brake system - stores lost speed as energy
    if (!brakeInput) {
        p.brakeDisabledUntilRelease = false;
    }

    if (brakeInput && !p.brakeDisabledUntilRelease) {
        const speedBefore = Math.sqrt(p.vx * p.vx + p.vy * p.vy);

        if (speedBefore > 0.01) {
            p.wasMovingWhileBraking = true;
        }

        p.vx *= brakeMultiplier;
        p.vy *= brakeMultiplier;

        const speedAfterMult = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        if (speedAfterMult > 0) {
            const brakeAmount = brakeSubtraction * dt;
            const newSpeed = Math.max(0, speedAfterMult - brakeAmount);
            const scale = newSpeed / speedAfterMult;
            p.vx *= scale;
            p.vy *= scale;
        }

        const speedAfter = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        const speedLost = speedBefore - speedAfter;
        if (speedLost > 0) {
            p.currentEnergy = Math.min(maxEnergy, p.currentEnergy + speedLost);
            p.lastEnergyGainTime = currentTime;
        }

        if (p.wasMovingWhileBraking && speedAfter < 0.01) {
            p.reachedZeroSpeedTime = currentTime;
            p.wasMovingWhileBraking = false;
            p.energyBoostConsumed = false;
        }

        // Energy boost execution
        if (!p.energyBoostConsumed && p.currentEnergy > 0) {
            const timeSinceZero = currentTime - p.reachedZeroSpeedTime;
            const timeSinceBouncePress = currentTime - p.brakeBoostPressTime;

            let canBoost = false;
            let accuracy = 0;

            if (timeSinceZero >= 0 && timeSinceZero <= brakeLaunchWindow && timeSinceBouncePress >= 0 && timeSinceBouncePress <= brakeLaunchWindow) {
                const timeDiff = Math.abs(p.reachedZeroSpeedTime - p.brakeBoostPressTime);
                if (timeDiff <= brakeLaunchWindow) {
                    canBoost = true;
                    accuracy = 1.0 - (timeDiff / brakeLaunchWindow);
                }
            }

            if (canBoost) {
                const boostSpeed = p.currentEnergy * accuracy;
                p.vx = p.brakeBoostDirection.x * boostSpeed;
                p.vy = p.brakeBoostDirection.y * boostSpeed;

                p.lastBrakeBounceAccuracy = accuracy;
                p.currentEnergy = 0;
                p.energyBoostConsumed = true;
                p.brakeBoostPressTime = VERY_OLD_TIME;
                p.brakeDisabledUntilRelease = true;
            }
        }
    } else {
        p.wasMovingWhileBraking = false;
        p.reachedZeroSpeedTime = VERY_OLD_TIME;
        p.energyBoostConsumed = false;
    }

    // Energy decay
    if (p.currentEnergy > 0 && energyDecayRate > 0) {
        const timeSinceGain = currentTime - p.lastEnergyGainTime;
        if (timeSinceGain >= energyDecayDelay) {
            p.currentEnergy = Math.max(0, p.currentEnergy - energyDecayRate * dt);
        }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    const radiusUnits = p.radiusUnits;

    // === BOUNDARY COLLISION DETECTION ===
    if (p.x - radiusUnits < 0) {
        p.x = radiusUnits;
        const nx = 1, ny = 0;
        const dot = p.vx * nx + p.vy * ny;
        updateWallBounceState(boundaryWalls.left, { x: nx, y: ny }, Math.abs(dot));
        p.vx = 0;
    }
    if (p.x + radiusUnits > GAME_WIDTH_UNITS) {
        p.x = GAME_WIDTH_UNITS - radiusUnits;
        const nx = -1, ny = 0;
        const dot = p.vx * nx + p.vy * ny;
        updateWallBounceState(boundaryWalls.right, { x: nx, y: ny }, Math.abs(dot));
        p.vx = 0;
    }
    if (p.y - radiusUnits < 0) {
        p.y = radiusUnits;
        const nx = 0, ny = 1;
        const dot = p.vx * nx + p.vy * ny;
        updateWallBounceState(boundaryWalls.top, { x: nx, y: ny }, Math.abs(dot));
        p.vy = 0;
    }
    if (p.y + radiusUnits > GAME_HEIGHT_UNITS) {
        p.y = GAME_HEIGHT_UNITS - radiusUnits;
        const nx = 0, ny = -1;
        const dot = p.vx * nx + p.vy * ny;
        updateWallBounceState(boundaryWalls.bottom, { x: nx, y: ny }, Math.abs(dot));
        p.vy = 0;
    }

    // === WALL OBJECT COLLISION DETECTION ===
    walls.forEach(wall => {
        const playerWithRadius = { x: p.x, y: p.y, radius: radiusUnits };

        if (checkCollision(playerWithRadius, wall)) {
            const centerX = p.x;
            const centerY = p.y;
            let nx, ny;

            if (wall.type === 'circle') {
                const dx = centerX - wall.x;
                const dy = centerY - wall.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < (radiusUnits + wall.radius) && dist > 0) {
                    nx = dx / dist;
                    ny = dy / dist;
                    const overlap = (radiusUnits + wall.radius) - dist;
                    p.x += nx * overlap;
                    p.y += ny * overlap;

                    const dot = p.vx * nx + p.vy * ny;
                    if (dot < 0) {
                        updateWallBounceState(wall, { x: nx, y: ny }, Math.abs(dot));
                        p.vx -= nx * dot;
                        p.vy -= ny * dot;
                    }
                }
            } else if (wall.type === 'rect') {
                const rectCenterX = wall.x + wall.w / 2;
                const rectCenterY = wall.y + wall.h / 2;
                const translatedX = centerX - rectCenterX;
                const translatedY = centerY - rectCenterY;
                const angle = wall.angle || 0;
                const cos = Math.cos(-angle);
                const sin = Math.sin(-angle);
                const rotatedX = translatedX * cos - translatedY * sin;
                const rotatedY = translatedX * sin + translatedY * cos;
                const localClosestX = Math.max(-wall.w / 2, Math.min(rotatedX, wall.w / 2));
                const localClosestY = Math.max(-wall.h / 2, Math.min(rotatedY, wall.h / 2));
                const cosInv = Math.cos(angle);
                const sinInv = Math.sin(angle);
                const worldClosestX = localClosestX * cosInv - localClosestY * sinInv;
                const worldClosestY = localClosestX * sinInv + localClosestY * cosInv;
                const closestX = worldClosestX + rectCenterX;
                const closestY = worldClosestY + rectCenterY;
                const dx = centerX - closestX;
                const dy = centerY - closestY;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < radiusUnits && dist > 0) {
                    const overlap = radiusUnits - dist;
                    nx = dx / dist;
                    ny = dy / dist;
                    p.x += nx * overlap;
                    p.y += ny * overlap;
                    const dot = p.vx * nx + p.vy * ny;
                    if (dot < 0) {
                        updateWallBounceState(wall, { x: nx, y: ny }, Math.abs(dot));
                        p.vx -= nx * dot;
                        p.vy -= ny * dot;
                    }
                }
            } else if (wall.type === 'square') {
                const rectCenterX = wall.x + wall.w / 2;
                const rectCenterY = wall.y + wall.w / 2;
                const translatedX = centerX - rectCenterX;
                const translatedY = centerY - rectCenterY;
                const angle = wall.angle || 0;
                const cos = Math.cos(-angle);
                const sin = Math.sin(-angle);
                const rotatedX = translatedX * cos - translatedY * sin;
                const rotatedY = translatedX * sin + translatedY * cos;
                const localClosestX = Math.max(-wall.w / 2, Math.min(rotatedX, wall.w / 2));
                const localClosestY = Math.max(-wall.w / 2, Math.min(rotatedY, wall.w / 2));
                const cosInv = Math.cos(angle);
                const sinInv = Math.sin(angle);
                const worldClosestX = localClosestX * cosInv - localClosestY * sinInv;
                const worldClosestY = localClosestX * sinInv + localClosestY * cosInv;
                const closestX = worldClosestX + rectCenterX;
                const closestY = worldClosestY + rectCenterY;
                const dx = centerX - closestX;
                const dy = centerY - closestY;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < radiusUnits && dist > 0) {
                    const overlap = radiusUnits - dist;
                    nx = dx / dist;
                    ny = dy / dist;
                    p.x += nx * overlap;
                    p.y += ny * overlap;
                    const dot = p.vx * nx + p.vy * ny;
                    if (dot < 0) {
                        updateWallBounceState(wall, { x: nx, y: ny }, Math.abs(dot));
                        p.vx -= nx * dot;
                        p.vy -= ny * dot;
                    }
                }
            } else if (wall.type === 'hollow' || wall.type === 'quarter') {
                const dx = centerX - wall.x;
                const dy = centerY - wall.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                let inAngularRange = true;
                if (wall.type === 'quarter') {
                    let angle = Math.atan2(dy, dx);
                    if (angle < 0) angle += Math.PI * 2;
                    let startAngle = wall.startAngle || 0;
                    let endAngle = wall.endAngle || Math.PI / 2;
                    if (startAngle < 0) startAngle += Math.PI * 2;
                    if (endAngle < 0) endAngle += Math.PI * 2;
                    startAngle = startAngle % (Math.PI * 2);
                    endAngle = endAngle % (Math.PI * 2);
                    if (startAngle <= endAngle) {
                        inAngularRange = angle >= startAngle && angle <= endAngle;
                    } else {
                        inAngularRange = angle >= startAngle || angle <= endAngle;
                    }
                }

                if (dist > 0 && inAngularRange) {
                    const outerDist = dist - wall.outerRadius;
                    const innerDist = wall.innerRadius - dist;

                    if (outerDist > -radiusUnits && outerDist < radiusUnits) {
                        nx = dx / dist;
                        ny = dy / dist;
                        const overlap = radiusUnits - outerDist;
                        p.x += nx * overlap;
                        p.y += ny * overlap;
                        const dot = p.vx * nx + p.vy * ny;
                        if (dot < 0) {
                            updateWallBounceState(wall, { x: nx, y: ny }, Math.abs(dot));
                            p.vx -= nx * dot;
                            p.vy -= ny * dot;
                        }
                    } else if (innerDist > -radiusUnits && innerDist < radiusUnits) {
                        nx = -dx / dist;
                        ny = -dy / dist;
                        const overlap = radiusUnits - innerDist;
                        p.x += nx * overlap;
                        p.y += ny * overlap;
                        const dot = p.vx * nx + p.vy * ny;
                        if (dot < 0) {
                            updateWallBounceState(wall, { x: nx, y: ny }, Math.abs(dot));
                            p.vx -= nx * dot;
                            p.vy -= ny * dot;
                        }
                    }
                }

                if (wall.type === 'quarter' && dist > 0) {
                    const startAngle = wall.startAngle || 0;
                    const endAngle = wall.endAngle || Math.PI / 2;
                    for (let edgeAngle of [startAngle, endAngle]) {
                        const edgeStartX = wall.x + Math.cos(edgeAngle) * wall.innerRadius;
                        const edgeStartY = wall.y + Math.sin(edgeAngle) * wall.innerRadius;
                        const edgeEndX = wall.x + Math.cos(edgeAngle) * wall.outerRadius;
                        const edgeEndY = wall.y + Math.sin(edgeAngle) * wall.outerRadius;
                        const edgeDx = edgeEndX - edgeStartX;
                        const edgeDy = edgeEndY - edgeStartY;
                        const edgeLength = Math.sqrt(edgeDx * edgeDx + edgeDy * edgeDy);
                        if (edgeLength > 0) {
                            const t = Math.max(0, Math.min(1,
                                ((centerX - edgeStartX) * edgeDx + (centerY - edgeStartY) * edgeDy) / (edgeLength * edgeLength)
                            ));
                            const closestX = edgeStartX + t * edgeDx;
                            const closestY = edgeStartY + t * edgeDy;
                            const distToEdge = Math.sqrt(
                                (centerX - closestX) * (centerX - closestX) +
                                (centerY - closestY) * (centerY - closestY)
                            );
                            if (distToEdge < radiusUnits) {
                                nx = (centerX - closestX) / distToEdge;
                                ny = (centerY - closestY) / distToEdge;
                                const overlap = radiusUnits - distToEdge;
                                p.x += nx * overlap;
                                p.y += ny * overlap;
                                const dot = p.vx * nx + p.vy * ny;
                                if (dot < 0) {
                                    updateWallBounceState(wall, { x: nx, y: ny }, Math.abs(dot));
                                    p.vx -= nx * dot;
                                    p.vy -= ny * dot;
                                }
                                break;
                            }
                        }
                    }
                }
            }
        }
    });

    // === BOUNCE EXECUTION ===
    const staleThreshold = bounceWindow * 2;
    p.wallCollisionStates.forEach((state, wall) => {
        const timeSinceHit = currentTime - state.collisionTime;
        if (state.bounceConsumed && timeSinceHit > staleThreshold) {
            p.wallCollisionStates.delete(wall);
        }
    });

    let validBounces = [];

    p.wallCollisionStates.forEach((state, wall) => {
        if (state.bounceConsumed) return;

        const timeSinceWallHit = currentTime - state.collisionTime;
        const timeSinceBouncePressTime = currentTime - p.lastBouncePressTime;

        let canBounceThisWall = false;
        let accuracy = 0;

        if (bounceJustPressed && timeSinceWallHit >= 0 && timeSinceWallHit <= bounceWindow) {
            canBounceThisWall = true;
            accuracy = 1.0 - (timeSinceWallHit / bounceWindow);
        }
        else if (state.justCollided && timeSinceBouncePressTime >= 0 && timeSinceBouncePressTime <= bounceWindow) {
            canBounceThisWall = true;
            accuracy = 1.0 - (timeSinceBouncePressTime / bounceWindow);
        }

        if (canBounceThisWall && autoMaxAccuracy) {
            accuracy = 1.0;
        }

        if (canBounceThisWall) {
            validBounces.push({ wall: wall, state: state, accuracy: accuracy });
        }
    });

    p.wallCollisionStates.forEach((state, wall) => {
        state.justCollided = false;
    });

    if (validBounces.length > 0) {
        let weightedNormalX = 0, weightedNormalY = 0;
        let totalWeight = 0;
        let avgAccuracy = 0;
        let totalSpeed = 0;

        for (const bounce of validBounces) {
            const weight = bounce.state.speed;
            weightedNormalX += bounce.state.normal.x * weight;
            weightedNormalY += bounce.state.normal.y * weight;
            totalWeight += weight;
            avgAccuracy += bounce.accuracy;
            totalSpeed += bounce.state.speed;
        }

        avgAccuracy /= validBounces.length;
        const avgSpeed = totalSpeed / validBounces.length;

        let finalNormalX, finalNormalY;
        if (totalWeight > 0) {
            const normalLength = Math.sqrt(weightedNormalX * weightedNormalX + weightedNormalY * weightedNormalY);
            if (normalLength > 0) {
                finalNormalX = weightedNormalX / normalLength;
                finalNormalY = weightedNormalY / normalLength;
            } else {
                finalNormalX = validBounces[0].state.normal.x;
                finalNormalY = validBounces[0].state.normal.y;
            }
        } else {
            finalNormalX = validBounces[0].state.normal.x;
            finalNormalY = validBounces[0].state.normal.y;
        }

        let effectiveAccuracy = Math.pow(avgAccuracy, efficiencyExponent);
        if (efficiencySegmentsEnabled) {
            const segmentIndex = Math.ceil(effectiveAccuracy * efficiencySegments);
            effectiveAccuracy = segmentIndex / efficiencySegments;
        }

        const baseEfficiency = effectiveAccuracy * maxBounceEfficiency;
        const preservationPercent = baseEfficiency + (efficiencyOffset / 100);
        const bounceSpeed = avgSpeed * preservationPercent;

        p.vx += finalNormalX * bounceSpeed;
        p.vy += finalNormalY * bounceSpeed;

        for (const bounce of validBounces) {
            bounce.state.bounceConsumed = true;
        }

        p.justBounced = true;
        p.lastBouncePressTime = VERY_OLD_TIME;
        p.lastBounceEfficiency = preservationPercent;
        p.lastBounceAccuracy = avgAccuracy;
        p.bounceAccuracySum += avgAccuracy;
        p.bounceCount++;
    }

    // Final max speed clamp (after all velocity changes including bounces)
    let currentSpeed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    if (currentSpeed > maxSpeed) {
        const excessSpeed = currentSpeed - maxSpeed;
        p.currentEnergy = Math.min(maxEnergy, p.currentEnergy + excessSpeed);
        p.lastEnergyGainTime = currentTime;
        p.vx = (p.vx / currentSpeed) * maxSpeed;
        p.vy = (p.vy / currentSpeed) * maxSpeed;
        currentSpeed = maxSpeed;
    }

    if (currentSpeed > p.highestSpeed) {
        p.highestSpeed = currentSpeed;
    }
}

// === BALL PHYSICS ===
function updateBallPhysics(dt) {
    const b = ball;
    const radiusUnits = b.radiusUnits;

    // Apply gravity (same as players)
    if (gravityEnabled) {
        if (gravityMode === 'center-float') {
            const centerX = GAME_WIDTH_UNITS / 2;
            const dx = centerX - b.x;
            const absDx = Math.abs(dx);
            const deadzone = GAME_WIDTH_UNITS / 6;
            if (absDx > deadzone) {
                const rampDist = absDx - deadzone;
                const maxRamp = GAME_WIDTH_UNITS / 2 - deadzone;
                const force = gravity * (rampDist / maxRamp);
                b.vx += Math.sign(dx) * force * dt;
            }
        } else {
            b.vy += gravity * dt;
        }
    }

    // Apply friction (same as players, no acceleration check)
    if (frictionEnabled) {
        if (frictionMode === 'multiplication') {
            b.vx *= friction;
            b.vy *= friction;
        } else {
            const currentSpeed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
            if (currentSpeed > 0) {
                const frictionAmount = friction * dt;
                const newSpeed = Math.max(0, currentSpeed - frictionAmount);
                const scale = newSpeed / currentSpeed;
                b.vx *= scale;
                b.vy *= scale;
            }
        }
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;

    const restitution = ballBounceEfficiency / 100;

    // Boundary collisions (bounce)
    if (b.x - radiusUnits < 0) {
        b.x = radiusUnits;
        b.vx = Math.abs(b.vx) * restitution;
    }
    if (b.x + radiusUnits > GAME_WIDTH_UNITS) {
        b.x = GAME_WIDTH_UNITS - radiusUnits;
        b.vx = -Math.abs(b.vx) * restitution;
    }
    if (b.y - radiusUnits < 0) {
        b.y = radiusUnits;
        b.vy = Math.abs(b.vy) * restitution;
    }
    if (b.y + radiusUnits > GAME_HEIGHT_UNITS) {
        b.y = GAME_HEIGHT_UNITS - radiusUnits;
        b.vy = -Math.abs(b.vy) * restitution;
    }

    // Wall collisions (bounce)
    walls.forEach(wall => {
        const ballCircle = { x: b.x, y: b.y, radius: radiusUnits };
        if (!checkCollision(ballCircle, wall)) return;

        if (wall.type === 'circle') {
            const dx = b.x - wall.x;
            const dy = b.y - wall.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > 0 && dist < radiusUnits + wall.radius) {
                const nx = dx / dist;
                const ny = dy / dist;
                const overlap = (radiusUnits + wall.radius) - dist;
                b.x += nx * overlap;
                b.y += ny * overlap;
                const dot = b.vx * nx + b.vy * ny;
                if (dot < 0) {
                    b.vx -= (1 + restitution) * dot * nx;
                    b.vy -= (1 + restitution) * dot * ny;
                }
            }
        } else if (wall.type === 'rect' || wall.type === 'square') {
            const wallW = wall.w;
            const wallH = (wall.type === 'square') ? wall.w : wall.h;
            const rectCenterX = wall.x + wallW / 2;
            const rectCenterY = wall.y + wallH / 2;
            const angle = wall.angle || 0;
            const cos = Math.cos(-angle);
            const sin = Math.sin(-angle);
            const tx = b.x - rectCenterX;
            const ty = b.y - rectCenterY;
            const rx = tx * cos - ty * sin;
            const ry = tx * sin + ty * cos;
            const closestX = Math.max(-wallW / 2, Math.min(rx, wallW / 2));
            const closestY = Math.max(-wallH / 2, Math.min(ry, wallH / 2));
            const cosI = Math.cos(angle);
            const sinI = Math.sin(angle);
            const wcx = closestX * cosI - closestY * sinI + rectCenterX;
            const wcy = closestX * sinI + closestY * cosI + rectCenterY;
            const dx = b.x - wcx;
            const dy = b.y - wcy;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < radiusUnits && dist > 0) {
                const nx = dx / dist;
                const ny = dy / dist;
                const overlap = radiusUnits - dist;
                b.x += nx * overlap;
                b.y += ny * overlap;
                const dot = b.vx * nx + b.vy * ny;
                if (dot < 0) {
                    b.vx -= (1 + restitution) * dot * nx;
                    b.vy -= (1 + restitution) * dot * ny;
                }
            }
        } else if (wall.type === 'hollow' || wall.type === 'quarter') {
            const dx = b.x - wall.x;
            const dy = b.y - wall.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > 0) {
                // Outer edge
                if (dist + radiusUnits > wall.outerRadius && dist - radiusUnits < wall.outerRadius) {
                    const nx = dx / dist;
                    const ny = dy / dist;
                    const overlap = (dist + radiusUnits) - wall.outerRadius;
                    b.x -= nx * overlap;
                    b.y -= ny * overlap;
                    const dot = b.vx * nx + b.vy * ny;
                    if (dot > 0) {
                        b.vx -= (1 + restitution) * dot * nx;
                        b.vy -= (1 + restitution) * dot * ny;
                    }
                }
                // Inner edge
                else if (dist - radiusUnits < wall.innerRadius && dist + radiusUnits > wall.innerRadius) {
                    const nx = -dx / dist;
                    const ny = -dy / dist;
                    const overlap = wall.innerRadius - (dist - radiusUnits);
                    b.x += nx * overlap;
                    b.y += ny * overlap;
                    const dot = b.vx * nx + b.vy * ny;
                    if (dot < 0) {
                        b.vx -= (1 + restitution) * dot * nx;
                        b.vy -= (1 + restitution) * dot * ny;
                    }
                }
            }
        }
    });
}

// === BALL-PLAYER COLLISION ===
function resolveBallPlayerCollisions() {
    const b = ball;
    const bRadius = b.radiusUnits;

    for (const p of players) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const minDist = bRadius + p.radiusUnits;

        if (dist < minDist && dist > 0) {
            // Collision normal (from player to ball)
            const nx = dx / dist;
            const ny = dy / dist;

            // Separate: push ball out, player stays (ball is passive)
            const overlap = minDist - dist;
            b.x += nx * overlap;
            b.y += ny * overlap;

            // Elastic collision — equal mass (ball weighs same as player)
            const dvx = p.vx - b.vx;
            const dvy = p.vy - b.vy;
            const dvDotN = dvx * nx + dvy * ny;

            // Only resolve if moving toward each other
            if (dvDotN > 0) {
                p.vx -= dvDotN * nx * playerBounceRestitution;
                p.vy -= dvDotN * ny * playerBounceRestitution;
                b.vx += dvDotN * nx * playerBounceRestitution;
                b.vy += dvDotN * ny * playerBounceRestitution;
            }
        }
    }
}

// === MAIN PHYSICS UPDATE ===
function updatePhysics() {
    const dt = PHYSICS_TIMESTEP * timeScale;
    const currentTime = performance.now() / 1000;

    for (const p of players) {
        updatePlayerPhysics(p, dt, currentTime);
    }

    resolvePlayerCollisions(players);

    updateBallPhysics(dt);
    resolveBallPlayerCollisions();

    updateStatsDisplay(players[0], currentTime);

    // Check ball-in-goal (ball must be completely inside the goal rectangle)
    const b = ball;
    const bR = b.radiusUnits;

    function ballFullyInsideGoal(goal) {
        if (!goal) return false;
        return (b.x - bR >= goal.x &&
                b.x + bR <= goal.x + goalWidth &&
                b.y - bR >= goal.y &&
                b.y + bR <= goal.y + goalHeight);
    }

    if (ballFullyInsideGoal(blueGoal)) {
        // Blue team scored — reset ball
        b.x = GAME_WIDTH_UNITS / 2;
        b.y = GAME_HEIGHT_UNITS / 2;
        b.vx = 0;
        b.vy = 0;
    }

    if (ballFullyInsideGoal(redGoal)) {
        // Red team scored — reset ball
        b.x = GAME_WIDTH_UNITS / 2;
        b.y = GAME_HEIGHT_UNITS / 2;
        b.vx = 0;
        b.vy = 0;
    }
}
