/**
 * Challenge System - Encode/Decode board states for sharing
 */

export interface Challenge {
    id: string;
    code: string;
    creator: string;
    createdAt: number;
    difficulty: 'easy' | 'medium' | 'hard' | 'expert';
    mode: 'survival' | 'score_attack' | 'time_trial';
    boardState: number[][];
    metadata: {
        bestScore: number;
        attempts: number;
        completions: number;
        successRate: number;
    };
}

export interface ChallengeScore {
    username: string;
    score: number;
    timestamp: number;
    moves: number;
}

/**
 * Encode board state to compact base64 string
 */
export const encodeBoardState = (grid: number[][]): string => {
    // Flatten grid to 1D array
    const flat = grid.flat();

    // Convert to binary string (0 or 1 for each cell)
    const binary = flat.map(cell => (cell ? '1' : '0')).join('');

    // Convert binary to hex for compactness
    let hex = '';
    for (let i = 0; i < binary.length; i += 4) {
        const chunk = binary.slice(i, i + 4);
        hex += parseInt(chunk, 2).toString(16);
    }

    // Encode to base64
    return btoa(hex);
};

/**
 * Decode base64 string back to board state
 */
export const decodeBoardState = (code: string, width: number = 10, height: number = 20): number[][] => {
    try {
        // Decode from base64
        const hex = atob(code);

        // Convert hex to binary
        let binary = '';
        for (let i = 0; i < hex.length; i++) {
            binary += parseInt(hex[i]!, 16).toString(2).padStart(4, '0');
        }

        // Convert binary to grid
        const grid: number[][] = [];
        for (let y = 0; y < height; y++) {
            const row: number[] = [];
            for (let x = 0; x < width; x++) {
                const index = y * width + x;
                row.push(binary[index] === '1' ? 1 : 0);
            }
            grid.push(row);
        }

        return grid;
    } catch (error) {
        console.error('Failed to decode challenge:', error);
        throw new Error('Invalid challenge code');
    }
};

/**
 * Calculate difficulty based on board state
 */
export const calculateDifficulty = (grid: number[][]): 'easy' | 'medium' | 'hard' | 'expert' => {
    let filledCells = 0;
    let holes = 0;
    let maxHeight = 0;

    const width = grid[0]?.length ?? 0;
    const height = grid.length;

    // Count filled cells and calculate max height
    for (let y = 0; y < height; y++) {
        const row = grid[y];
        if (!row) continue;

        for (let x = 0; x < width; x++) {
            if (row[x]) {
                filledCells++;
                maxHeight = Math.max(maxHeight, height - y);
            }
        }
    }

    // Count holes (empty cells with filled cells above)
    for (let x = 0; x < width; x++) {
        let foundBlock = false;
        for (let y = 0; y < height; y++) {
            const cell = grid[y]?.[x];
            if (cell) {
                foundBlock = true;
            } else if (foundBlock && !cell) {
                holes++;
            }
        }
    }

    // Calculate difficulty score
    const fillPercentage = (filledCells / (width * height)) * 100;
    const holeRatio = holes / Math.max(filledCells, 1);
    const heightRatio = maxHeight / height;

    const difficultyScore = fillPercentage * 0.4 + holeRatio * 100 * 0.3 + heightRatio * 100 * 0.3;

    if (difficultyScore < 20) return 'easy';
    if (difficultyScore < 40) return 'medium';
    if (difficultyScore < 60) return 'hard';
    return 'expert';
};

/**
 * Generate unique challenge ID
 */
export const generateChallengeId = (): string => {
    return `ch_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
};

/**
 * Create challenge object from board state
 */
export const createChallenge = (
    grid: number[][],
    creator: string,
    mode: Challenge['mode'] = 'survival'
): Challenge => {
    const code = encodeBoardState(grid);
    const difficulty = calculateDifficulty(grid);

    return {
        id: generateChallengeId(),
        code,
        creator,
        createdAt: Date.now(),
        difficulty,
        mode,
        boardState: grid,
        metadata: {
            bestScore: 0,
            attempts: 0,
            completions: 0,
            successRate: 0,
        },
    };
};

/**
 * Format challenge for Reddit comment
 */
export const formatChallengeForReddit = (challenge: Challenge): string => {
    const difficultyEmoji = {
        easy: '🟢',
        medium: '🟡',
        hard: '🟠',
        expert: '🔴',
    };

    const modeEmoji = {
        survival: '⏱️',
        score_attack: '🎯',
        time_trial: '⚡',
    };

    return `
🎮 **Orbit Wars Challenge** 🎮

${difficultyEmoji[challenge.difficulty]} **Difficulty**: ${challenge.difficulty.toUpperCase()}
${modeEmoji[challenge.mode]} **Mode**: ${challenge.mode.replace('_', ' ').toUpperCase()}
👤 **Created by**: u/${challenge.creator}

**Challenge Code**: \`${challenge.code}\`

📊 **Stats**:
- Best Score: ${challenge.metadata.bestScore}
- Attempts: ${challenge.metadata.attempts}
- Success Rate: ${challenge.metadata.successRate.toFixed(1)}%

---
*Copy the code and paste it in-game to try this challenge!*
  `.trim();
};

/**
 * Format high score for Reddit comment
 */
export const formatHighScoreForReddit = (username: string, score: number, challengeId?: string): string => {
    if (challengeId) {
        return `🏆 **New High Score!** 🏆\n\nu/${username} scored **${score}** points on challenge \`${challengeId}\`!\n\nCan you beat it? 🎯`;
    }

    return `🏆 **New High Score!** 🏆\n\nu/${username} scored **${score}** points!\n\nThink you can do better? 🎯`;
};

/**
 * Format achievement unlock for Reddit comment
 */
export const formatAchievementForReddit = (username: string, achievementTitle: string, achievementIcon: string): string => {
    return `${achievementIcon} **Achievement Unlocked!** ${achievementIcon}\n\nu/${username} unlocked: **${achievementTitle}**\n\nKeep up the great work! 🎮`;
};
