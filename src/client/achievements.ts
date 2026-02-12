export interface Achievement {
    id: string;
    title: string;
    description: string;
    icon: string;
    unlocked: boolean;
    unlockedAt?: number;
}

export const ACHIEVEMENTS: Achievement[] = [
    {
        id: 'first_line',
        title: 'First Steps',
        description: 'Clear your first line',
        icon: '🎯',
        unlocked: false,
    },
    {
        id: 'tetris',
        title: 'Tetris Master',
        description: 'Clear 4 lines at once',
        icon: '💎',
        unlocked: false,
    },
    {
        id: 'combo_5',
        title: 'Combo King',
        description: 'Achieve a 5× combo',
        icon: '🔥',
        unlocked: false,
    },
    {
        id: 'speed_demon',
        title: 'Speed Demon',
        description: 'Clear 10 lines in under 1 minute',
        icon: '⚡',
        unlocked: false,
    },
    {
        id: 'century',
        title: 'Century Club',
        description: 'Score 1000 points',
        icon: '💯',
        unlocked: false,
    },
    {
        id: 'high_score',
        title: 'High Roller',
        description: 'Beat your personal best',
        icon: '🎊',
        unlocked: false,
    },
    {
        id: 'survivor',
        title: 'Survivor',
        description: 'Play for 5 minutes straight',
        icon: '⏱️',
        unlocked: false,
    },
    {
        id: 'leaderboard',
        title: 'Social Star',
        description: 'Appear on the leaderboard',
        icon: '⭐',
        unlocked: false,
    },
    {
        id: 'legend',
        title: 'Orbit Legend',
        description: 'Score 5000 points',
        icon: '👑',
        unlocked: false,
    },
    {
        id: 'perfect_10',
        title: 'Perfect Ten',
        description: 'Clear 10 lines in a single game',
        icon: '🌟',
        unlocked: false,
    },
    {
        id: 'math_whiz',
        title: 'Math Whiz',
        description: 'Solve 10 math problems correctly',
        icon: '🧮',
        unlocked: false,
    },
    {
        id: 'perfect_score',
        title: 'Perfect Score',
        description: 'Get 100% accuracy on 5+ math problems',
        icon: '💯',
        unlocked: false,
    },
    {
        id: 'lightning_calculator',
        title: 'Lightning Calculator',
        description: 'Solve a math problem in under 3 seconds',
        icon: '⚡',
        unlocked: false,
    },
    {
        id: 'streak_master',
        title: 'Streak Master',
        description: 'Achieve a 10-streak in math challenges',
        icon: '🔥',
        unlocked: false,
    },
];

export interface GameStats {
    totalLinesCleared: number;
    bestCombo: number;
    gamesPlayed: number;
    totalPlaytime: number;
    startTime?: number;
}

/**
 * Check if achievement should be unlocked based on game state
 */
export const checkAchievements = (
    achievements: Achievement[],
    stats: {
        score: number;
        linesCleared: number;
        combo: number;
        totalLines: number;
        highScore: number;
        playTime: number;
        lastLinesClearedCount: number;
    }
): { achievement: Achievement; justUnlocked: boolean }[] => {
    const results: { achievement: Achievement; justUnlocked: boolean }[] = [];

    achievements.forEach((achievement) => {
        let shouldUnlock = false;

        switch (achievement.id) {
            case 'first_line':
                shouldUnlock = stats.totalLines >= 1;
                break;
            case 'tetris':
                shouldUnlock = stats.lastLinesClearedCount === 4;
                break;
            case 'combo_5':
                shouldUnlock = stats.combo >= 5;
                break;
            case 'speed_demon':
                shouldUnlock = stats.totalLines >= 10 && stats.playTime <= 60000;
                break;
            case 'century':
                shouldUnlock = stats.score >= 1000;
                break;
            case 'high_score':
                shouldUnlock = stats.score > stats.highScore && stats.highScore > 0;
                break;
            case 'survivor':
                shouldUnlock = stats.playTime >= 300000; // 5 minutes
                break;
            case 'leaderboard':
                shouldUnlock = stats.score >= 100; // Simplified check
                break;
            case 'legend':
                shouldUnlock = stats.score >= 5000;
                break;
            case 'perfect_10':
                shouldUnlock = stats.totalLines >= 10;
                break;
        }

        const wasUnlocked = achievement.unlocked;
        if (shouldUnlock && !wasUnlocked) {
            achievement.unlocked = true;
            achievement.unlockedAt = Date.now();
            results.push({ achievement, justUnlocked: true });
        } else if (achievement.unlocked) {
            results.push({ achievement, justUnlocked: false });
        }
    });

    return results;
};

/**
 * Get AI commentary based on game state
 */
export const getAICommentary = (
    username: string,
    stats: {
        score: number;
        combo: number;
        linesCleared: number;
        isNearGameOver: boolean;
        justGotHighScore: boolean;
    }
): string | null => {
    // Just got high score
    if (stats.justGotHighScore) {
        return `New personal best, ${username}! Amazing! 🎉`;
    }

    // High combo
    if (stats.combo >= 5) {
        return `Incredible ${stats.combo}× combo, ${username}! 🔥`;
    } else if (stats.combo >= 3) {
        return `Great combo! Keep it going! 💪`;
    }

    // Tetris (4 lines)
    if (stats.linesCleared === 4) {
        return `That's a Tetris! 4 lines at once! 🌟`;
    }

    // Near game over
    if (stats.isNearGameOver) {
        return `Stay focused, ${username}! You've got this! 💪`;
    }

    // Score milestones
    if (stats.score >= 5000) {
        return `You're unstoppable! 🚀`;
    } else if (stats.score >= 1000) {
        return `You're on fire, ${username}! 🔥`;
    } else if (stats.score >= 500) {
        return `Great job! Keep it up! ⭐`;
    }

    return null;
};

export type PowerUpType = 'slow_time' | 'clear_row' | 'ghost_mode' | 'swap_piece';

export interface PowerUp {
    type: PowerUpType;
    name: string;
    icon: string;
    description: string;
    duration?: number; // in ms, undefined for instant effects
}

export const POWER_UPS: Record<PowerUpType, PowerUp> = {
    slow_time: {
        type: 'slow_time',
        name: 'Slow Time',
        icon: '⏰',
        description: '50% speed for 10 seconds',
        duration: 10000,
    },
    clear_row: {
        type: 'clear_row',
        name: 'Clear Row',
        icon: '💣',
        description: 'Remove bottom row',
    },
    ghost_mode: {
        type: 'ghost_mode',
        name: 'Ghost Mode',
        icon: '👁️',
        description: 'Always show landing position',
        duration: 15000,
    },
    swap_piece: {
        type: 'swap_piece',
        name: 'Swap Piece',
        icon: '🔄',
        description: 'Exchange current with next piece',
    },
};
