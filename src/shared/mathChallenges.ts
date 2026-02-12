// Math Challenge System for Orbit Wars
// Generates math problems based on difficulty and validates answers

export type MathDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export interface MathProblem {
    question: string;
    answer: number;
    difficulty: MathDifficulty;
    points: number;
    timeLimit: number; // seconds
    operations: string[]; // for tracking which operations were used
}

export interface MathStats {
    totalSolved: number;
    totalCorrect: number;
    currentStreak: number;
    bestStreak: number;
    totalPoints: number;
}

// Get difficulty based on current score
export function getDifficultyByScore(score: number): MathDifficulty {
    if (score < 500) return 'easy';
    if (score < 1500) return 'medium';
    if (score < 3000) return 'hard';
    return 'expert';
}

// Generate a random number within range
function randomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Generate math problem based on difficulty
export function generateMathProblem(difficulty: MathDifficulty): MathProblem {
    let question: string;
    let answer: number;
    let operations: string[] = [];
    let points: number;
    let timeLimit: number;

    switch (difficulty) {
        case 'easy': {
            const type = randomInt(0, 3);
            const a = randomInt(1, 10);
            const b = randomInt(1, 10);

            if (type === 0) {
                // Addition
                question = `${a} + ${b} = ?`;
                answer = a + b;
                operations = ['addition'];
            } else if (type === 1) {
                // Subtraction
                const larger = Math.max(a, b);
                const smaller = Math.min(a, b);
                question = `${larger} - ${smaller} = ?`;
                answer = larger - smaller;
                operations = ['subtraction'];
            } else if (type === 2) {
                // Simple multiplication
                const x = randomInt(2, 5);
                const y = randomInt(2, 5);
                question = `${x} × ${y} = ?`;
                answer = x * y;
                operations = ['multiplication'];
            } else {
                // Simple division
                const divisor = randomInt(2, 5);
                const result = randomInt(2, 5);
                const dividend = divisor * result;
                question = `${dividend} ÷ ${divisor} = ?`;
                answer = result;
                operations = ['division'];
            }
            points = 50;
            timeLimit = 15;
            break;
        }

        case 'medium': {
            const type = randomInt(0, 2);

            if (type === 0) {
                // Two-step with order of operations
                const a = randomInt(2, 10);
                const b = randomInt(2, 5);
                const c = randomInt(2, 5);
                question = `${a} + ${b} × ${c} = ?`;
                answer = a + (b * c);
                operations = ['addition', 'multiplication'];
            } else if (type === 1) {
                // Subtraction with multiplication
                const a = randomInt(15, 30);
                const b = randomInt(2, 5);
                const c = randomInt(2, 4);
                question = `${a} - ${b} × ${c} = ?`;
                answer = a - (b * c);
                operations = ['subtraction', 'multiplication'];
            } else {
                // Larger addition
                const a = randomInt(10, 30);
                const b = randomInt(10, 30);
                question = `${a} + ${b} = ?`;
                answer = a + b;
                operations = ['addition'];
            }
            points = 100;
            timeLimit = 12;
            break;
        }

        case 'hard': {
            const type = randomInt(0, 2);

            if (type === 0) {
                // Parentheses with multiplication
                const a = randomInt(5, 15);
                const b = randomInt(3, 8);
                const c = randomInt(2, 4);
                question = `(${a} + ${b}) × ${c} = ?`;
                answer = (a + b) * c;
                operations = ['addition', 'multiplication', 'parentheses'];
            } else if (type === 1) {
                // Multi-step with division
                const a = randomInt(20, 40);
                const b = randomInt(2, 5);
                const c = randomInt(2, 4);
                const divisor = b * c;
                question = `${a} - ${divisor} ÷ ${b} = ?`;
                answer = a - (divisor / b);
                operations = ['subtraction', 'division'];
            } else {
                // Percentage
                const percent = randomInt(2, 9) * 10; // 20, 30, 40, etc.
                const number = randomInt(20, 100);
                question = `${percent}% of ${number} = ?`;
                answer = (percent / 100) * number;
                operations = ['percentage'];
            }
            points = 150;
            timeLimit = 10;
            break;
        }

        case 'expert': {
            const type = randomInt(0, 3);

            if (type === 0) {
                // Complex parentheses
                const a = randomInt(10, 20);
                const b = randomInt(3, 8);
                const c = randomInt(2, 4);
                const d = randomInt(2, 5);
                question = `(${a} + ${b}) ÷ ${c} × ${d} = ?`;
                answer = Math.floor((a + b) / c) * d;
                operations = ['addition', 'division', 'multiplication', 'parentheses'];
            } else if (type === 1) {
                // Squares
                const base = randomInt(5, 12);
                question = `${base}² = ?`;
                answer = base * base;
                operations = ['square'];
            } else if (type === 2) {
                // Multi-step complex
                const a = randomInt(15, 30);
                const b = randomInt(5, 10);
                const c = randomInt(2, 4);
                const d = randomInt(3, 8);
                question = `(${a} - ${b}) ÷ ${c} + ${d} = ?`;
                answer = Math.floor((a - b) / c) + d;
                operations = ['subtraction', 'division', 'addition', 'parentheses'];
            } else {
                // Large numbers
                const a = randomInt(100, 300);
                const b = randomInt(100, 300);
                question = `${a} + ${b} = ?`;
                answer = a + b;
                operations = ['addition'];
            }
            points = 200;
            timeLimit = 8;
            break;
        }
    }

    return {
        question,
        answer,
        difficulty,
        points,
        timeLimit,
        operations,
    };
}

// Validate user's answer
export function validateAnswer(problem: MathProblem, userAnswer: number): boolean {
    return Math.abs(userAnswer - problem.answer) < 0.01; // Allow for floating point errors
}

// Calculate bonus points based on time taken and streak
export function calculateBonus(
    basePoints: number,
    timeTaken: number,
    timeLimit: number,
    streak: number
): number {
    // Speed bonus: up to 50% extra for solving quickly
    const timeRatio = timeTaken / timeLimit;
    const speedBonus = timeRatio < 0.5 ? basePoints * 0.5 : 0;

    // Streak multiplier
    let streakMultiplier = 1;
    if (streak >= 10) streakMultiplier = 3;
    else if (streak >= 5) streakMultiplier = 2;
    else if (streak >= 3) streakMultiplier = 1.5;

    return Math.floor((basePoints + speedBonus) * streakMultiplier);
}

// Get reward message based on performance
export function getRewardMessage(
    correct: boolean,
    streak: number,
    timeTaken: number,
    timeLimit: number
): string {
    if (!correct) {
        return "Not quite! Keep trying! 💪";
    }

    const fast = timeTaken < timeLimit * 0.3;

    if (streak >= 10) {
        return "🔥 UNSTOPPABLE! 10 STREAK! 🔥";
    } else if (streak >= 5) {
        return "⚡ AMAZING! 5 STREAK! ⚡";
    } else if (streak >= 3) {
        return "🌟 GREAT! 3 STREAK! 🌟";
    } else if (fast) {
        return "⚡ LIGHTNING FAST! ⚡";
    } else {
        return "✅ Correct! Nice work! 🎯";
    }
}

// Initialize math stats
export function initMathStats(): MathStats {
    return {
        totalSolved: 0,
        totalCorrect: 0,
        currentStreak: 0,
        bestStreak: 0,
        totalPoints: 0,
    };
}

// Update math stats after solving a problem
export function updateMathStats(
    stats: MathStats,
    correct: boolean,
    points: number
): MathStats {
    const newStats = { ...stats };
    newStats.totalSolved++;

    if (correct) {
        newStats.totalCorrect++;
        newStats.currentStreak++;
        newStats.totalPoints += points;
        if (newStats.currentStreak > newStats.bestStreak) {
            newStats.bestStreak = newStats.currentStreak;
        }
    } else {
        newStats.currentStreak = 0;
    }

    return newStats;
}
