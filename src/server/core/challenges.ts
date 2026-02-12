import { redis, reddit, context } from '@devvit/web/server';
import type { Challenge, ChallengeScore } from '../../shared/challengeSystem';
import { decodeBoardState, generateChallengeId, calculateDifficulty } from '../../shared/challengeSystem';

// Redis keys for challenges
const CHALLENGE_KEY = (id: string) => `challenge:${id}`;
const CHALLENGE_LEADERBOARD_KEY = (id: string) => `challenge:leaderboard:${id}`;
const CHALLENGE_ATTEMPTS_KEY = (id: string) => `challenge:attempts:${id}`;
const CHALLENGE_COMPLETIONS_KEY = (id: string) => `challenge:completions:${id}`;
const USER_CHALLENGES_KEY = (username: string) => `user:challenges:${username}`;
const RECENT_CHALLENGES_KEY = 'challenges:recent';
const POPULAR_CHALLENGES_KEY = 'challenges:popular';

/**
 * Create and store a new challenge
 */
export const createChallenge = async (
    boardState: number[][],
    creator: string,
    mode: Challenge['mode'] = 'survival'
): Promise<Challenge> => {
    const id = generateChallengeId();
    const code = encodeBoardState(boardState);
    const difficulty = calculateDifficulty(boardState);

    const challenge: Challenge = {
        id,
        code,
        creator,
        createdAt: Date.now(),
        difficulty,
        mode,
        boardState,
        metadata: {
            bestScore: 0,
            attempts: 0,
            completions: 0,
            successRate: 0,
        },
    };

    // Store challenge
    await redis.set(CHALLENGE_KEY(id), JSON.stringify(challenge));

    // Add to user's challenges (using JSON array stored as string)
    const existingChallenges = await redis.get(USER_CHALLENGES_KEY(creator));
    const challengeIds = existingChallenges ? JSON.parse(existingChallenges) : [];
    challengeIds.push(id);
    await redis.set(USER_CHALLENGES_KEY(creator), JSON.stringify(challengeIds));

    // Add to recent challenges (sorted by timestamp)
    await redis.zadd(RECENT_CHALLENGES_KEY, { member: id, score: Date.now() });

    return challenge;
};

/**
 * Get challenge by ID
 */
export const getChallenge = async (id: string): Promise<Challenge | null> => {
    const data = await redis.get(CHALLENGE_KEY(id));
    if (!data) return null;

    const challenge = JSON.parse(data) as Challenge;

    // Reconstruct board state from code if missing
    if (!challenge.boardState) {
        challenge.boardState = decodeBoardState(challenge.code);
    }

    return challenge;
};

/**
 * Get challenge by code (decode and search)
 */
export const getChallengeByCode = async (code: string): Promise<Challenge | null> => {
    // For now, we'll need to search through recent challenges
    // In production, you might want to index by code hash
    const recentIds = await redis.zrange(RECENT_CHALLENGES_KEY, 0, 99, { reverse: true, by: 'rank' });

    for (const item of recentIds) {
        const challenge = await getChallenge(item.member);
        if (challenge?.code === code) {
            return challenge;
        }
    }

    return null;
};

/**
 * Submit score for a challenge
 */
export const submitChallengeScore = async (
    challengeId: string,
    username: string,
    score: number,
    completed: boolean = false
): Promise<void> => {
    // Increment attempts
    await redis.incrBy(CHALLENGE_ATTEMPTS_KEY(challengeId), 1);

    // Add score to leaderboard
    await redis.zadd(CHALLENGE_LEADERBOARD_KEY(challengeId), { member: username, score });

    // Increment completions if completed
    if (completed) {
        await redis.incrBy(CHALLENGE_COMPLETIONS_KEY(challengeId), 1);
    }

    // Update challenge metadata
    const challenge = await getChallenge(challengeId);
    if (challenge) {
        const attempts = Number(await redis.get(CHALLENGE_ATTEMPTS_KEY(challengeId)) ?? 0);
        const completions = Number(await redis.get(CHALLENGE_COMPLETIONS_KEY(challengeId)) ?? 0);
        const bestScore = Math.max(challenge.metadata.bestScore, score);

        challenge.metadata = {
            bestScore,
            attempts,
            completions,
            successRate: attempts > 0 ? (completions / attempts) * 100 : 0,
        };

        await redis.set(CHALLENGE_KEY(challengeId), JSON.stringify(challenge));

        // Update popularity score (attempts + completions * 2)
        const popularityScore = attempts + completions * 2;
        await redis.zadd(POPULAR_CHALLENGES_KEY, { member: challengeId, score: popularityScore });
    }
};

/**
 * Get challenge leaderboard
 */
export const getChallengeLeaderboard = async (challengeId: string, limit: number = 10): Promise<ChallengeScore[]> => {
    const scores = await redis.zrange(CHALLENGE_LEADERBOARD_KEY(challengeId), 0, limit - 1, { reverse: true, by: 'rank' });

    return scores.map((item) => ({
        username: item.member,
        score: item.score,
        timestamp: Date.now(), // We don't store individual timestamps yet
        moves: 0, // We don't track moves yet
    }));
};

/**
 * List recent challenges
 */
export const getRecentChallenges = async (limit: number = 20): Promise<Challenge[]> => {
    const ids = await redis.zrange(RECENT_CHALLENGES_KEY, 0, limit - 1, { reverse: true, by: 'rank' });

    const challenges: Challenge[] = [];
    for (const item of ids) {
        const challenge = await getChallenge(item.member);
        if (challenge) challenges.push(challenge);
    }

    return challenges;
};

/**
 * List popular challenges
 */
export const getPopularChallenges = async (limit: number = 20): Promise<Challenge[]> => {
    const ids = await redis.zrange(POPULAR_CHALLENGES_KEY, 0, limit - 1, { reverse: true, by: 'rank' });

    const challenges: Challenge[] = [];
    for (const item of ids) {
        const challenge = await getChallenge(item.member);
        if (challenge) challenges.push(challenge);
    }

    return challenges;
};

/**
 * Get challenges created by a user
 */
export const getUserChallenges = async (username: string): Promise<Challenge[]> => {
    const data = await redis.get(USER_CHALLENGES_KEY(username));
    const ids: string[] = data ? JSON.parse(data) : [];

    const challenges: Challenge[] = [];
    for (const id of ids) {
        const challenge = await getChallenge(id);
        if (challenge) challenges.push(challenge);
    }

    return challenges;
};

/**
 * Post challenge to Reddit comment
 */
export const postChallengeToReddit = async (_challenge: Challenge, message: string): Promise<void> => {
    try {
        const postId = context.postId;
        if (!postId) {
            throw new Error('No post ID available');
        }

        await reddit.submitComment({
            id: postId,
            text: message,
        });
    } catch (error) {
        console.error('Failed to post challenge to Reddit:', error);
        throw error;
    }
};

// Helper function for encoding (imported from shared)
function encodeBoardState(grid: number[][]): string {
    const flat = grid.flat();
    const binary = flat.map(cell => (cell ? '1' : '0')).join('');

    let hex = '';
    for (let i = 0; i < binary.length; i += 4) {
        const chunk = binary.slice(i, i + 4);
        hex += parseInt(chunk, 2).toString(16);
    }

    return btoa(hex);
}
