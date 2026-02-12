import './index.css';

import { navigateTo } from '@devvit/web/client';
import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { trpc } from './trpc';
import { ParticleField } from './ParticleField';

export const Splash = () => {
  const [highScore, setHighScore] = useState<number>(0);
  const [topScores, setTopScores] = useState<Array<{ username: string; score: number }>>([]);

  useEffect(() => {
    const fetchData = async () => {
      const data = await trpc.init.get.query();
      setHighScore(data.highScore);
      setTopScores(data.topScores);
    };
    void fetchData();
  }, []);

  return (
    <div className="splash-container">
      <ParticleField count={60} />
      <div className="splash-content">
        <h1 className="splash-title">🌌 Orbit Wars</h1>
        <p className="splash-subtitle">
          Welcome, <strong>{context.username ?? 'Player'}</strong>!
        </p>

        {highScore > 0 && (
          <div className="splash-stats">
            <p className="personal-best">Your Best: {highScore}</p>
          </div>
        )}

        {topScores.length > 0 && (
          <div className="leaderboard">
            <h3>🏆 Top Players</h3>
            <div className="leaderboard-list">
              {topScores.map((entry, index) => (
                <div key={index} className="leaderboard-entry">
                  <span className="rank">#{index + 1}</span>
                  <span className="player-name">{entry.username}</span>
                  <span className="player-score">{entry.score}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <button
          className="start-button"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
        >
          🚀 Start Game
        </button>

        <div className="game-info">
          <p>Clear lines to score points!</p>
          <p>Use arrow keys or touch controls</p>
        </div>
      </div>

      <footer className="splash-footer">
        <button onClick={() => navigateTo('https://developers.reddit.com/docs')}>
          Docs
        </button>
        <span>|</span>
        <button onClick={() => navigateTo('https://www.reddit.com/r/Devvit')}>
          r/Devvit
        </button>
        <span>|</span>
        <button onClick={() => navigateTo('https://discord.com/invite/R7yu2wh9Qz')}>
          Discord
        </button>
      </footer>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
