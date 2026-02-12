import { redis } from '@devvit/web/server';

// Redis keys
const SCORE_KEY = (username: string) => `game:score:${username}`;
const HIGH_SCORE_KEY = 'game:highscores';
const USER_HIGH_SCORE_KEY = (username: string) => `game:highscore:${username}`;

export interface GameState {
  score: number;
  level: number;
  linesCleared: number;
}

/**
 * Get current score for a user
 */
export const getScore = async (username: string): Promise<number> => {
  const score = await redis.get(SCORE_KEY(username));
  return Number(score ?? 0);
};

/**
 * Update score for a user
 */
export const updateScore = async (username: string, score: number): Promise<number> => {
  await redis.set(SCORE_KEY(username), score.toString());
  
  // Update high score if this is a new personal best
  const currentHighScore = await getUserHighScore(username);
  if (score > currentHighScore) {
    await redis.zadd(HIGH_SCORE_KEY, { member: username, score });
    await redis.set(USER_HIGH_SCORE_KEY(username), score.toString());
  }
  
  return score;
};

/**
 * Get top high scores (leaderboard)
 */
export const getHighScores = async (limit: number = 10): Promise<Array<{ username: string; score: number }>> => {
  const scores = await redis.zrange(HIGH_SCORE_KEY, 0, limit - 1, { reverse: true, by: 'rank' });
  
  return scores.map((item) => ({
    username: item.member,
    score: item.score,
  }));
};

/**
 * Get user's personal best high score
 */
export const getUserHighScore = async (username: string): Promise<number> => {
  const highScore = await redis.get(USER_HIGH_SCORE_KEY(username));
  return Number(highScore ?? 0);
};

/**
 * Reset current game score (for new game)
 */
export const resetScore = async (username: string): Promise<void> => {
  await redis.set(SCORE_KEY(username), '0');
};
