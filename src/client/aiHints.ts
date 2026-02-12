import {
    Tetromino,
    rotateTetromino,
    checkCollision,
    evaluatePlacement,
    GRID_WIDTH,
} from './gameLogic';

export interface HintResult {
    position: { x: number; y: number };
    rotation: number;
    score: number;
    tetromino: Tetromino;
}

/**
 * Calculate the best placement for the current piece using AI
 */
export const calculateBestPlacement = (
    currentPiece: Tetromino,
    grid: number[][]
): HintResult | null => {
    let bestPlacement: HintResult | null = null;
    let bestScore = -Infinity;

    // Try all rotations (0, 90, 180, 270 degrees)
    let testPiece = { ...currentPiece };
    for (let rotation = 0; rotation < 4; rotation++) {
        // Try all horizontal positions
        for (let x = -2; x < GRID_WIDTH + 2; x++) {
            const positionedPiece: Tetromino = {
                ...testPiece,
                position: { x, y: 0 },
            };

            // Drop piece to lowest valid position
            let y = 0;
            while (!checkCollision(positionedPiece, grid, 0, y + 1)) {
                y++;
            }

            const finalPiece: Tetromino = {
                ...positionedPiece,
                position: { x, y },
            };

            // Check if this position is valid
            if (!checkCollision(finalPiece, grid)) {
                const score = evaluatePlacement(grid, finalPiece);

                if (score > bestScore) {
                    bestScore = score;
                    bestPlacement = {
                        position: { x, y },
                        rotation,
                        score,
                        tetromino: finalPiece,
                    };
                }
            }
        }

        // Rotate for next iteration
        testPiece = rotateTetromino(testPiece);
    }

    return bestPlacement;
};

/**
 * Get ghost piece (preview of where piece will land)
 */
export const getGhostPiece = (
    currentPiece: Tetromino,
    grid: number[][]
): Tetromino => {
    let ghostPiece = { ...currentPiece };
    let y = currentPiece.position.y;

    // Drop until collision
    while (!checkCollision({ ...ghostPiece, position: { ...ghostPiece.position, y: y + 1 } }, grid)) {
        y++;
    }

    return {
        ...ghostPiece,
        position: { ...ghostPiece.position, y },
    };
};
