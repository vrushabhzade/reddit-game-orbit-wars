// Tetromino shapes and their rotations
export type TetrominoType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

export interface Position {
    x: number;
    y: number;
}

export interface Tetromino {
    type: TetrominoType;
    shape: number[][];
    color: string;
    position: Position;
}

// Tetromino shapes (4x4 grid representation)
const SHAPES: Record<TetrominoType, number[][]> = {
    I: [
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
    ],
    O: [
        [0, 0, 0, 0],
        [0, 1, 1, 0],
        [0, 1, 1, 0],
        [0, 0, 0, 0],
    ],
    T: [
        [0, 0, 0, 0],
        [0, 1, 1, 1],
        [0, 0, 1, 0],
        [0, 0, 0, 0],
    ],
    S: [
        [0, 0, 0, 0],
        [0, 0, 1, 1],
        [0, 1, 1, 0],
        [0, 0, 0, 0],
    ],
    Z: [
        [0, 0, 0, 0],
        [0, 1, 1, 0],
        [0, 0, 1, 1],
        [0, 0, 0, 0],
    ],
    J: [
        [0, 0, 0, 0],
        [0, 1, 1, 1],
        [0, 0, 0, 1],
        [0, 0, 0, 0],
    ],
    L: [
        [0, 0, 0, 0],
        [0, 1, 1, 1],
        [0, 1, 0, 0],
        [0, 0, 0, 0],
    ],
};

const COLORS: Record<TetrominoType, string> = {
    I: '#00f0f0',
    O: '#f0f000',
    T: '#a000f0',
    S: '#00f000',
    Z: '#f00000',
    J: '#0000f0',
    L: '#f0a000',
};

export const GRID_WIDTH = 10;
export const GRID_HEIGHT = 20;

/**
 * Create a new random tetromino
 */
export const createTetromino = (): Tetromino => {
    const types: TetrominoType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
    const type = types[Math.floor(Math.random() * types.length)]!;

    return {
        type,
        shape: SHAPES[type],
        color: COLORS[type],
        position: { x: Math.floor(GRID_WIDTH / 2) - 2, y: 0 },
    };
};

/**
 * Rotate tetromino 90 degrees clockwise
 */
export const rotateTetromino = (tetromino: Tetromino): Tetromino => {
    // Don't rotate O piece
    if (tetromino.type === 'O') return tetromino;

    const n = tetromino.shape.length;
    const rotated = tetromino.shape.map((row, i) =>
        row.map((_, j) => tetromino.shape[n - 1 - j]?.[i] ?? 0)
    );

    return { ...tetromino, shape: rotated };
};

/**
 * Check if tetromino collides with grid or boundaries
 */
export const checkCollision = (
    tetromino: Tetromino,
    grid: number[][],
    offsetX: number = 0,
    offsetY: number = 0
): boolean => {
    for (let y = 0; y < tetromino.shape.length; y++) {
        const row = tetromino.shape[y];
        if (!row) continue;
        for (let x = 0; x < row.length; x++) {
            if (row[x]) {
                const newX = tetromino.position.x + x + offsetX;
                const newY = tetromino.position.y + y + offsetY;

                // Check boundaries
                if (newX < 0 || newX >= GRID_WIDTH || newY >= GRID_HEIGHT) {
                    return true;
                }

                // Check grid collision (only if not above grid)
                if (newY >= 0 && grid[newY]?.[newX]) {
                    return true;
                }
            }
        }
    }
    return false;
};

/**
 * Merge tetromino into grid
 */
export const mergeTetromino = (tetromino: Tetromino, grid: number[][]): number[][] => {
    const newGrid = grid.map(row => [...row]);

    for (let y = 0; y < tetromino.shape.length; y++) {
        const row = tetromino.shape[y];
        if (!row) continue;
        for (let x = 0; x < row.length; x++) {
            if (row[x]) {
                const gridY = tetromino.position.y + y;
                const gridX = tetromino.position.x + x;
                if (gridY >= 0 && gridY < GRID_HEIGHT && gridX >= 0 && gridX < GRID_WIDTH) {
                    const gridRow = newGrid[gridY];
                    if (gridRow) gridRow[gridX] = 1;
                }
            }
        }
    }

    return newGrid;
};

/**
 * Clear completed lines and return number of lines cleared
 */
export const clearLines = (grid: number[][]): { grid: number[][], linesCleared: number } => {
    const newGrid = grid.filter(row => row.some(cell => cell === 0));
    const linesCleared = GRID_HEIGHT - newGrid.length;

    // Add new empty rows at the top
    for (let i = 0; i < linesCleared; i++) {
        newGrid.unshift(Array(GRID_WIDTH).fill(0));
    }

    return { grid: newGrid, linesCleared };
};

/**
 * Calculate score based on lines cleared
 */
export const calculateScore = (linesCleared: number): number => {
    const scores = [0, 100, 300, 500, 800];
    return scores[Math.min(linesCleared, 4)] ?? 0;
};

/**
 * Create empty grid
 */
export const createEmptyGrid = (): number[][] => {
    return Array(GRID_HEIGHT).fill(null).map(() => Array(GRID_WIDTH).fill(0));
};

/**
 * Count holes in the grid (empty cells with filled cells above)
 */
export const countHoles = (grid: number[][]): number => {
    let holes = 0;
    for (let x = 0; x < GRID_WIDTH; x++) {
        let foundBlock = false;
        for (let y = 0; y < GRID_HEIGHT; y++) {
            const cell = grid[y]?.[x];
            if (cell) {
                foundBlock = true;
            } else if (foundBlock && !cell) {
                holes++;
            }
        }
    }
    return holes;
};

/**
 * Calculate aggregate height of all columns
 */
export const calculateHeight = (grid: number[][]): number => {
    let totalHeight = 0;
    for (let x = 0; x < GRID_WIDTH; x++) {
        for (let y = 0; y < GRID_HEIGHT; y++) {
            if (grid[y]?.[x]) {
                totalHeight += GRID_HEIGHT - y;
                break;
            }
        }
    }
    return totalHeight;
};

/**
 * Calculate bumpiness (difference in heights between adjacent columns)
 */
export const calculateBumpiness = (grid: number[][]): number => {
    const heights: number[] = [];
    for (let x = 0; x < GRID_WIDTH; x++) {
        let height = 0;
        for (let y = 0; y < GRID_HEIGHT; y++) {
            if (grid[y]?.[x]) {
                height = GRID_HEIGHT - y;
                break;
            }
        }
        heights.push(height);
    }

    let bumpiness = 0;
    for (let i = 0; i < heights.length - 1; i++) {
        bumpiness += Math.abs((heights[i] ?? 0) - (heights[i + 1] ?? 0));
    }
    return bumpiness;
};

/**
 * Evaluate a piece placement for AI hints
 * Returns a score (higher is better)
 */
export const evaluatePlacement = (grid: number[][], tetromino: Tetromino): number => {
    const testGrid = mergeTetromino(tetromino, grid);
    const { linesCleared } = clearLines(testGrid);

    const holes = countHoles(testGrid);
    const height = calculateHeight(testGrid);
    const bumpiness = calculateBumpiness(testGrid);

    // Scoring weights (tuned for good gameplay)
    const score =
        (linesCleared * 100) -  // Prioritize line clears
        (holes * 50) -           // Penalize holes heavily
        (height * 5) -           // Prefer lower height
        (bumpiness * 10);        // Prefer flat surface

    return score;
};

/**
 * Detect combo (consecutive line clears without missing)
 */
export interface ComboResult {
    isCombo: boolean;
    comboCount: number;
    bonusMultiplier: number;
}

export const calculateComboBonus = (comboCount: number): number => {
    if (comboCount < 2) return 1;
    if (comboCount === 2) return 1.5;
    if (comboCount === 3) return 2;
    if (comboCount === 4) return 2.5;
    return 3; // 5+ combo
};
