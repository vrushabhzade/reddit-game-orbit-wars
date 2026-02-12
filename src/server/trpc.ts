import { initTRPC } from '@trpc/server';
import { transformer } from '../shared/transformer';
import { Context } from './context';
import { context, reddit } from '@devvit/web/server';
import { getScore, updateScore, getHighScores, getUserHighScore, resetScore } from './core/game';
import {
  createChallenge,
  getChallenge,
  getChallengeByCode,
  submitChallengeScore,
  getChallengeLeaderboard,
  getRecentChallenges,
  getPopularChallenges,
  getUserChallenges,
  postChallengeToReddit,
} from './core/challenges';
import { formatChallengeForReddit, formatHighScoreForReddit, formatAchievementForReddit } from '../shared/challengeSystem';
import { z } from 'zod';

/**
 * Initialization of tRPC backend
 * Should be done only once per backend!
 */
const t = initTRPC.context<Context>().create({
  transformer,
});

/**
 * Export reusable router and procedure helpers
 * that can be used throughout the router
 */
export const router = t.router;
export const publicProcedure = t.procedure;

export const appRouter = t.router({
  init: t.router({
    get: publicProcedure.query(async () => {
      const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
      const [score, highScore, topScores] = await Promise.all([
        getScore(username),
        getUserHighScore(username),
        getHighScores(5),
      ]);

      return {
        score,
        highScore,
        topScores,
        postId: context.postId,
        username,
      };
    }),
  }),
  game: t.router({
    updateScore: publicProcedure
      .input(z.object({ score: z.number() }))
      .mutation(async ({ input }) => {
        const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
        const newScore = await updateScore(username, input.score);
        const highScore = await getUserHighScore(username);

        return {
          score: newScore,
          highScore,
          username,
        };
      }),
    getHighScores: publicProcedure
      .input(z.object({ limit: z.number().optional() }))
      .query(async ({ input }) => {
        return await getHighScores(input.limit ?? 10);
      }),
    resetScore: publicProcedure.mutation(async () => {
      const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
      await resetScore(username);
      return { score: 0 };
    }),
  }),
  challenge: t.router({
    create: publicProcedure
      .input(
        z.object({
          boardState: z.array(z.array(z.number())),
          mode: z.enum(['survival', 'score_attack', 'time_trial']).optional(),
        })
      )
      .mutation(async ({ input }) => {
        const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
        const challenge = await createChallenge(input.boardState, username, input.mode);
        return challenge;
      }),
    get: publicProcedure
      .input(z.object({ id: z.string() }))
      .query(async ({ input }) => {
        return await getChallenge(input.id);
      }),
    getByCode: publicProcedure
      .input(z.object({ code: z.string() }))
      .query(async ({ input }) => {
        return await getChallengeByCode(input.code);
      }),
    submitScore: publicProcedure
      .input(
        z.object({
          challengeId: z.string(),
          score: z.number(),
          completed: z.boolean().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
        await submitChallengeScore(input.challengeId, username, input.score, input.completed);
        return { success: true };
      }),
    getLeaderboard: publicProcedure
      .input(z.object({ challengeId: z.string(), limit: z.number().optional() }))
      .query(async ({ input }) => {
        return await getChallengeLeaderboard(input.challengeId, input.limit);
      }),
    listRecent: publicProcedure
      .input(z.object({ limit: z.number().optional() }))
      .query(async ({ input }) => {
        return await getRecentChallenges(input.limit);
      }),
    listPopular: publicProcedure
      .input(z.object({ limit: z.number().optional() }))
      .query(async ({ input }) => {
        return await getPopularChallenges(input.limit);
      }),
    getUserChallenges: publicProcedure
      .input(z.object({ username: z.string() }))
      .query(async ({ input }) => {
        return await getUserChallenges(input.username);
      }),
    postToReddit: publicProcedure
      .input(z.object({ challengeId: z.string() }))
      .mutation(async ({ input }) => {
        const challenge = await getChallenge(input.challengeId);
        if (!challenge) {
          throw new Error('Challenge not found');
        }
        const message = formatChallengeForReddit(challenge);
        await postChallengeToReddit(challenge, message);
        return { success: true };
      }),
    shareHighScore: publicProcedure
      .input(z.object({ score: z.number(), challengeId: z.string().optional() }))
      .mutation(async ({ input }) => {
        const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
        const message = formatHighScoreForReddit(username, input.score, input.challengeId);
        const postId = context.postId;
        if (postId) {
          await reddit.submitComment({ id: postId, text: message });
        }
        return { success: true };
      }),
    shareAchievement: publicProcedure
      .input(z.object({ title: z.string(), icon: z.string() }))
      .mutation(async ({ input }) => {
        const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
        const message = formatAchievementForReddit(username, input.title, input.icon);
        const postId = context.postId;
        if (postId) {
          await reddit.submitComment({ id: postId, text: message });
        }
        return { success: true };
      }),
  }),
});

export type AppRouter = typeof appRouter;

