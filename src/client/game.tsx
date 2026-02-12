import './index.css';

import { StrictMode, useEffect, useState, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { trpc } from './trpc';
import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '../server/trpc';
import {
  createTetromino,
  rotateTetromino,
  checkCollision,
  mergeTetromino,
  clearLines,
  calculateScore,
  calculateComboBonus,
  createEmptyGrid,
  GRID_WIDTH,
  GRID_HEIGHT,
  type Tetromino,
} from './gameLogic';
import { calculateBestPlacement, getGhostPiece } from './aiHints';
import {
  ACHIEVEMENTS,
  checkAchievements,
  getAICommentary,
  POWER_UPS,
  type Achievement,
  type PowerUpType,
} from './achievements';
import { ChallengeModal } from './ChallengeModal';
import type { Challenge } from '../shared/challengeSystem';
import { MathModal } from './MathModal';
import {
  generateMathProblem,
  validateAnswer,
  calculateBonus,
  getRewardMessage,
  initMathStats,
  updateMathStats,
  getDifficultyByScore,
  type MathProblem,
  type MathStats,
} from '../shared/mathChallenges';

type RouterOutputs = inferRouterOutputs<AppRouter>;

type GameState = 'playing' | 'paused' | 'gameover';

export const App = () => {
  const [init, setInit] = useState<RouterOutputs['init']['get'] | null>(null);
  const [grid, setGrid] = useState<number[][]>(createEmptyGrid());
  const [currentPiece, setCurrentPiece] = useState<Tetromino | null>(null);
  const [nextPieces, setNextPieces] = useState<Tetromino[]>([]);
  const [score, setScore] = useState(0);
  const [gameState, setGameState] = useState<GameState>('playing');
  const [dropSpeed, setDropSpeed] = useState(1000);
  const [baseDropSpeed, setBaseDropSpeed] = useState(1000);

  // AI Features
  const [combo, setCombo] = useState(0);
  const [totalLinesCleared, setTotalLinesCleared] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [achievements, setAchievements] = useState<Achievement[]>(ACHIEVEMENTS);
  const [recentAchievement, setRecentAchievement] = useState<Achievement | null>(null);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [availablePowerUps, setAvailablePowerUps] = useState<PowerUpType[]>([]);
  const [activePowerUp, setActivePowerUp] = useState<PowerUpType | null>(null);
  const [showGhost, setShowGhost] = useState(true);
  const [lastLinesClearedCount, setLastLinesClearedCount] = useState(0);

  // Math Challenge Handlers
  const triggerMathChallenge = () => {
    const difficulty = getDifficultyByScore(score);
    const problem = generateMathProblem(difficulty);
    setCurrentMathProblem(problem);
    setShowMathModal(true);
    setGameState('paused'); // Pause game during math challenge
  };

  const handleMathAnswer = (userAnswer: number, timeTaken: number) => {
    if (!currentMathProblem) return;

    const correct = validateAnswer(currentMathProblem, userAnswer);
    const bonus = correct ? calculateBonus(
      currentMathProblem.points,
      timeTaken,
      currentMathProblem.timeLimit,
      mathStats.currentStreak
    ) : 0;

    // Update stats
    const newStats = updateMathStats(mathStats, correct, bonus);
    setMathStats(newStats);

    // Show reward message
    const message = getRewardMessage(correct, newStats.currentStreak, timeTaken, currentMathProblem.timeLimit);
    setMathRewardMessage(message);
    showAIMessage(message);

    // Award points and power-ups for correct answers
    if (correct) {
      void updateScore(score + bonus);

      // Check math achievements individually
      if (newStats.totalCorrect >= 10) {
        checkAndUnlockAchievements();
      }
      if (newStats.totalSolved >= 5 && newStats.totalCorrect === newStats.totalSolved) {
        checkAndUnlockAchievements();
      }
      if (timeTaken < 3) {
        checkAndUnlockAchievements();
      }
      if (newStats.currentStreak >= 10) {
        checkAndUnlockAchievements();
      }

      // Grant power-up for streak milestones
      if (newStats.currentStreak === 3 || newStats.currentStreak === 5 || newStats.currentStreak === 10) {
        const powerUpTypes: PowerUpType[] = ['slow_time', 'clear_row', 'ghost_mode', 'swap_piece'];
        const randomPowerUp = powerUpTypes[Math.floor(Math.random() * powerUpTypes.length)]!;
        setAvailablePowerUps(prev => [...prev, randomPowerUp]);
        showAIMessage(`🎁 Power-up unlocked: ${POWER_UPS[randomPowerUp].name}!`);
      }
    }

    // Close modal and resume game
    setShowMathModal(false);
    setCurrentMathProblem(null);
    setGameState('playing');

    // Clear reward message after 3 seconds
    setTimeout(() => setMathRewardMessage(null), 3000);
  };

  const handleMathSkip = () => {
    // Small penalty for skipping
    void updateScore(Math.max(0, score - 10));
    showAIMessage('Math challenge skipped (-10 pts)');

    // Reset streak
    setMathStats(prev => ({ ...prev, currentStreak: 0 }));

    // Close modal and resume game
    setShowMathModal(false);
    setCurrentMathProblem(null);
    setGameState('playing');
  };

  // Challenge System
  const [showChallengeModal, setShowChallengeModal] = useState(false);
  const [currentChallenge, setCurrentChallenge] = useState<Challenge | null>(null);

  // Math Challenge System
  const [showMathModal, setShowMathModal] = useState(false);
  const [currentMathProblem, setCurrentMathProblem] = useState<MathProblem | null>(null);
  const [mathStats, setMathStats] = useState<MathStats>(initMathStats());
  const [linesSinceLastMath, setLinesSinceLastMath] = useState(0);
  const [mathRewardMessage, setMathRewardMessage] = useState<string | null>(null);

  const gameLoopRef = useRef<number | null>(null);
  const lastDropRef = useRef<number>(0);
  const gameStartTime = useRef<number>(Date.now());
  const powerUpTimeoutRef = useRef<number | null>(null);
  const messageTimeoutRef = useRef<number | null>(null);

  const fetchInit = async () => {
    const data = await trpc.init.get.query();
    setInit(data);
    setScore(data.score);
  };

  useEffect(() => {
    void fetchInit();
    setCurrentPiece(createTetromino());
    setNextPieces([createTetromino(), createTetromino(), createTetromino()]);
    gameStartTime.current = Date.now();
  }, []);

  const updateScore = async (newScore: number) => {
    setScore(newScore);
    await trpc.game.updateScore.mutate({ score: newScore });
  };

  const showAIMessage = (message: string) => {
    setAiMessage(message);
    if (messageTimeoutRef.current) clearTimeout(messageTimeoutRef.current);
    messageTimeoutRef.current = setTimeout(() => setAiMessage(null), 4000);
  };

  const checkAndUnlockAchievements = useCallback(() => {
    const playTime = Date.now() - gameStartTime.current;
    const results = checkAchievements(achievements, {
      score,
      linesCleared: lastLinesClearedCount,
      combo,
      totalLines: totalLinesCleared,
      highScore: init?.highScore ?? 0,
      playTime,
      lastLinesClearedCount,
    });

    results.forEach(({ achievement, justUnlocked }) => {
      if (justUnlocked) {
        setRecentAchievement(achievement);
        showAIMessage(`🏆 Achievement Unlocked: ${achievement.title}!`);
        setTimeout(() => setRecentAchievement(null), 5000);
      }
    });

    setAchievements([...achievements]);
  }, [achievements, score, combo, totalLinesCleared, init, lastLinesClearedCount]);

  const movePiece = useCallback((dx: number, dy: number) => {
    if (!currentPiece || gameState !== 'playing') return false;

    const newPiece = {
      ...currentPiece,
      position: { x: currentPiece.position.x + dx, y: currentPiece.position.y + dy },
    };

    if (!checkCollision(newPiece, grid)) {
      setCurrentPiece(newPiece);
      return true;
    }
    return false;
  }, [currentPiece, grid, gameState]);

  const rotate = useCallback(() => {
    if (!currentPiece || gameState !== 'playing') return;

    const rotated = rotateTetromino(currentPiece);
    if (!checkCollision(rotated, grid)) {
      setCurrentPiece(rotated);
    }
  }, [currentPiece, grid, gameState]);

  const hardDrop = useCallback(() => {
    if (!currentPiece || gameState !== 'playing') return;

    let testPiece = { ...currentPiece };
    while (!checkCollision({ ...testPiece, position: { ...testPiece.position, y: testPiece.position.y + 1 } }, grid)) {
      testPiece.position.y += 1;
    }
    setCurrentPiece(testPiece);

    setTimeout(() => lockPiece(), 50);
  }, [currentPiece, grid, gameState]);

  const lockPiece = useCallback(() => {
    if (!currentPiece) return;

    const newGrid = mergeTetromino(currentPiece, grid);
    const { grid: clearedGrid, linesCleared } = clearLines(newGrid);

    setGrid(clearedGrid);
    setLastLinesClearedCount(linesCleared);

    if (linesCleared > 0) {
      // Update combo
      const newCombo = combo + 1;
      setCombo(newCombo);
      setTotalLinesCleared(prev => prev + linesCleared);

      // Calculate score with combo bonus
      const basePoints = calculateScore(linesCleared);
      const comboMultiplier = calculateComboBonus(newCombo);
      const points = Math.floor(basePoints * comboMultiplier);
      const newScore = score + points;
      void updateScore(newScore);

      // Show combo message
      if (newCombo >= 3) {
        showAIMessage(`${newCombo}× COMBO! 🔥`);
      }

      // Award power-up every 500 points
      if (Math.floor(newScore / 500) > Math.floor(score / 500)) {
        const powerUpTypes: PowerUpType[] = ['slow_time', 'clear_row', 'ghost_mode', 'swap_piece'];
        const randomPowerUp = powerUpTypes[Math.floor(Math.random() * powerUpTypes.length)]!;
        setAvailablePowerUps(prev => [...prev, randomPowerUp]);
        showAIMessage(`Power-up earned: ${POWER_UPS[randomPowerUp].name}!`);
      }

      // Adaptive difficulty - increase speed
      const newSpeed = Math.max(100, baseDropSpeed - Math.floor(totalLinesCleared / 10) * 50);
      setBaseDropSpeed(newSpeed);
      if (activePowerUp !== 'slow_time') {
        setDropSpeed(newSpeed);
      }
    } else {
      // Reset combo if no lines cleared
      if (combo > 0) {
        setCombo(0);
      }
    }

    // Check achievements
    checkAndUnlockAchievements();

    // AI Commentary
    const isNearGameOver = clearedGrid.slice(0, 4).some(row => row.some(cell => cell !== 0));
    const justGotHighScore = score > (init?.highScore ?? 0);
    const commentary = getAICommentary(init?.username ?? 'Player', {
      score,
      combo,
      linesCleared,
      isNearGameOver,
      justGotHighScore,
    });
    if (commentary) {
      showAIMessage(commentary);
    }

    // Trigger math challenge every 5 lines
    const newLinesSinceLastMath = linesSinceLastMath + linesCleared;
    if (newLinesSinceLastMath >= 5) {
      triggerMathChallenge();
      setLinesSinceLastMath(0);
    } else {
      setLinesSinceLastMath(newLinesSinceLastMath);
    }

    // Check game over
    const nextPiece = nextPieces[0];
    if (nextPiece && checkCollision(nextPiece, clearedGrid)) {
      setGameState('gameover');
      return;
    }

    // Move to next piece
    if (nextPiece) {
      setCurrentPiece(nextPiece);
      setNextPieces(prev => [...prev.slice(1), createTetromino()]);
    }
  }, [currentPiece, grid, nextPieces, score, combo, totalLinesCleared, init, activePowerUp, baseDropSpeed, checkAndUnlockAchievements, linesSinceLastMath]);

  const drop = useCallback(() => {
    if (!movePiece(0, 1)) {
      lockPiece();
    }
  }, [movePiece, lockPiece]);

  // Game loop
  useEffect(() => {
    if (gameState !== 'playing') return;

    const gameLoop = (timestamp: number) => {
      if (lastDropRef.current === 0) {
        lastDropRef.current = timestamp;
      }

      const elapsed = timestamp - lastDropRef.current;

      if (elapsed > dropSpeed) {
        drop();
        lastDropRef.current = timestamp;
      }

      gameLoopRef.current = requestAnimationFrame(gameLoop);
    };

    gameLoopRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current);
      }
    };
  }, [gameState, drop, dropSpeed]);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'playing') return;

      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          movePiece(-1, 0);
          break;
        case 'ArrowRight':
          e.preventDefault();
          movePiece(1, 0);
          break;
        case 'ArrowDown':
          e.preventDefault();
          movePiece(0, 1);
          break;
        case 'ArrowUp':
        case ' ':
          e.preventDefault();
          rotate();
          break;
        case 'h':
        case 'H':
          e.preventDefault();
          setShowHint(prev => !prev);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [movePiece, rotate, gameState]);

  const togglePause = () => {
    if (gameState === 'gameover') return;
    setGameState(gameState === 'playing' ? 'paused' : 'playing');
  };

  const restartGame = async () => {
    setGrid(createEmptyGrid());
    setCurrentPiece(createTetromino());
    setNextPieces([createTetromino(), createTetromino(), createTetromino()]);
    setGameState('playing');
    setDropSpeed(1000);
    setBaseDropSpeed(1000);
    setCombo(0);
    setTotalLinesCleared(0);
    setAvailablePowerUps([]);
    setActivePowerUp(null);
    setAiMessage(null);
    await trpc.game.resetScore.mutate();
    setScore(0);
    lastDropRef.current = 0;
    gameStartTime.current = Date.now();
    setCurrentChallenge(null);
  };

  const handleCreateChallenge = async (mode: Challenge['mode']) => {
    try {
      const challenge = await trpc.challenge.create.mutate({
        boardState: grid,
        mode,
      });
      setCurrentChallenge(challenge);
      showAIMessage(`Challenge created! Share code: ${challenge.code.substring(0, 10)}...`);
    } catch (error) {
      console.error('Failed to create challenge:', error);
      showAIMessage('Failed to create challenge');
    }
  };

  const handleLoadChallenge = async (code: string) => {
    try {
      const challenge = await trpc.challenge.getByCode.query({ code });
      if (!challenge) {
        showAIMessage('Challenge not found!');
        return;
      }

      // Load the challenge board state
      setGrid(challenge.boardState);
      setCurrentChallenge(challenge);
      setShowChallengeModal(false);

      // Reset game state
      setScore(0);
      setCombo(0);
      setTotalLinesCleared(0);
      setGameState('playing');

      showAIMessage(`Challenge loaded: ${challenge.difficulty} difficulty!`);
    } catch (error) {
      console.error('Failed to load challenge:', error);
      showAIMessage('Failed to load challenge');
    }
  };

  const handleShareToReddit = async () => {
    if (!currentChallenge) return;

    try {
      await trpc.challenge.postToReddit.mutate({ challengeId: currentChallenge.id });
      showAIMessage('Challenge shared to Reddit!');
    } catch (error) {
      console.error('Failed to share to Reddit:', error);
      showAIMessage('Failed to share to Reddit');
    }
  };

  const usePowerUp = (powerUpType: PowerUpType) => {
    if (gameState !== 'playing') return;

    setAvailablePowerUps(prev => {
      const index = prev.indexOf(powerUpType);
      if (index > -1) {
        return [...prev.slice(0, index), ...prev.slice(index + 1)];
      }
      return prev;
    });

    switch (powerUpType) {
      case 'slow_time':
        setActivePowerUp('slow_time');
        setDropSpeed(baseDropSpeed * 2);
        if (powerUpTimeoutRef.current) clearTimeout(powerUpTimeoutRef.current);
        powerUpTimeoutRef.current = setTimeout(() => {
          setActivePowerUp(null);
          setDropSpeed(baseDropSpeed);
        }, 10000);
        showAIMessage('⏰ Slow Time activated!');
        break;

      case 'clear_row':
        setGrid(prev => {
          const newGrid = prev.slice(0, -1);
          newGrid.unshift(Array(GRID_WIDTH).fill(0));
          return newGrid;
        });
        showAIMessage('💣 Bottom row cleared!');
        break;

      case 'ghost_mode':
        setActivePowerUp('ghost_mode');
        setShowGhost(true);
        if (powerUpTimeoutRef.current) clearTimeout(powerUpTimeoutRef.current);
        powerUpTimeoutRef.current = setTimeout(() => {
          setActivePowerUp(null);
        }, 15000);
        showAIMessage('👁️ Ghost Mode activated!');
        break;

      case 'swap_piece':
        if (currentPiece && nextPieces[0]) {
          setCurrentPiece(nextPieces[0]);
          setNextPieces(prev => [currentPiece, ...prev.slice(1)]);
          showAIMessage('🔄 Pieces swapped!');
        }
        break;
    }
  };

  // Render grid with current piece and ghost
  const renderGrid = () => {
    const displayGrid = grid.map(row => [...row]);

    // Add ghost piece
    if (currentPiece && (showGhost || activePowerUp === 'ghost_mode')) {
      const ghost = getGhostPiece(currentPiece, grid);
      for (let y = 0; y < ghost.shape.length; y++) {
        const row = ghost.shape[y];
        if (!row) continue;
        for (let x = 0; x < row.length; x++) {
          if (row[x]) {
            const gridY = ghost.position.y + y;
            const gridX = ghost.position.x + x;
            if (gridY >= 0 && gridY < GRID_HEIGHT && gridX >= 0 && gridX < GRID_WIDTH) {
              const displayRow = displayGrid[gridY];
              if (displayRow && displayRow[gridX] === 0) {
                displayRow[gridX] = 3; // 3 represents ghost
              }
            }
          }
        }
      }
    }

    // Add hint if enabled
    if (currentPiece && showHint) {
      const hint = calculateBestPlacement(currentPiece, grid);
      if (hint) {
        for (let y = 0; y < hint.tetromino.shape.length; y++) {
          const row = hint.tetromino.shape[y];
          if (!row) continue;
          for (let x = 0; x < row.length; x++) {
            if (row[x]) {
              const gridY = hint.tetromino.position.y + y;
              const gridX = hint.tetromino.position.x + x;
              if (gridY >= 0 && gridY < GRID_HEIGHT && gridX >= 0 && gridX < GRID_WIDTH) {
                const displayRow = displayGrid[gridY];
                if (displayRow && displayRow[gridX] === 0) {
                  displayRow[gridX] = 4; // 4 represents hint
                }
              }
            }
          }
        }
      }
    }

    // Add current piece
    if (currentPiece) {
      for (let y = 0; y < currentPiece.shape.length; y++) {
        const row = currentPiece.shape[y];
        if (!row) continue;
        for (let x = 0; x < row.length; x++) {
          if (row[x]) {
            const gridY = currentPiece.position.y + y;
            const gridX = currentPiece.position.x + x;
            if (gridY >= 0 && gridY < GRID_HEIGHT && gridX >= 0 && gridX < GRID_WIDTH) {
              const displayRow = displayGrid[gridY];
              if (displayRow) displayRow[gridX] = 2; // 2 represents active piece
            }
          }
        }
      }
    }

    return displayGrid;
  };

  const displayGrid = renderGrid();
  const { username, highScore } = init ?? { highScore: 0 };

  return (
    <div className="game-container">
      <div className="game-header">
        <h1 className="game-title">🌌 Orbit Wars</h1>
        <p className="username">Player: {username ?? 'Loading...'}</p>
      </div>

      {/* AI Message */}
      {aiMessage && (
        <div className="ai-message-overlay">
          <div className="ai-message">{aiMessage}</div>
        </div>
      )}

      {/* Achievement Notification */}
      {recentAchievement && (
        <div className="achievement-notification">
          <div className="achievement-content">
            <span className="achievement-icon">{recentAchievement.icon}</span>
            <div>
              <div className="achievement-title">{recentAchievement.title}</div>
              <div className="achievement-desc">{recentAchievement.description}</div>
            </div>
          </div>
        </div>
      )}

      <div className="game-content">
        <div className="game-main">
          <div className="grid-container">
            {displayGrid.map((row, y) => (
              <div key={y} className="grid-row">
                {row.map((cell, x) => (
                  <div
                    key={`${y}-${x}`}
                    className={`grid-cell ${cell === 1 ? 'filled' :
                      cell === 2 ? 'active' :
                        cell === 3 ? 'ghost' :
                          cell === 4 ? 'hint' : ''
                      }`}
                    style={{
                      backgroundColor: cell === 2 && currentPiece ? currentPiece.color : undefined,
                    }}
                  />
                ))}
              </div>
            ))}
          </div>

          {gameState === 'gameover' && (
            <div className="game-overlay">
              <div className="overlay-content">
                <h2>Game Over!</h2>
                <p className="final-score">Final Score: {score}</p>
                <p className="final-lines">Lines Cleared: {totalLinesCleared}</p>
                <button className="btn-primary" onClick={restartGame}>
                  Play Again
                </button>
              </div>
            </div>
          )}

          {gameState === 'paused' && (
            <div className="game-overlay">
              <div className="overlay-content">
                <h2>Paused</h2>
                <button className="btn-primary" onClick={togglePause}>
                  Resume
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="game-sidebar">
          <div className="info-panel">
            <h3>Score</h3>
            <p className="score-value">{score}</p>
          </div>

          <div className="info-panel">
            <h3>High Score</h3>
            <p className="score-value">{highScore}</p>
          </div>

          {combo > 0 && (
            <div className="info-panel combo-panel">
              <h3>🔥 Combo</h3>
              <p className="combo-value">{combo}×</p>
            </div>
          )}

          <div className="info-panel">
            <h3>Next Pieces</h3>
            <div className="next-pieces-container">
              {nextPieces.slice(0, 3).map((piece, index) => (
                <div key={index} className="next-piece">
                  <div className="mini-grid">
                    {piece.shape.map((row, y) => (
                      <div key={y} className="mini-row">
                        {row.map((cell, x) => (
                          <div
                            key={`${y}-${x}`}
                            className={`mini-cell ${cell ? 'filled' : ''}`}
                            style={{
                              backgroundColor: cell ? piece.color : undefined,
                            }}
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Math Stats Panel */}
          {mathStats.totalSolved > 0 && (
            <div className="info-panel">
              <h3>🧮 Math Stats</h3>
              <div style={{ fontSize: '0.9rem', marginTop: '8px' }}>
                <div>✅ Solved: {mathStats.totalCorrect}/{mathStats.totalSolved}</div>
                <div>🔥 Streak: {mathStats.currentStreak}</div>
                <div>⭐ Best: {mathStats.bestStreak}</div>
                <div>💰 Bonus: +{mathStats.totalPoints}</div>
              </div>
            </div>
          )}

          {availablePowerUps.length > 0 && (
            <div className="info-panel">
              <h3>💪 Power-Ups</h3>
              <div className="powerups-container">
                {availablePowerUps.map((powerUpType, index) => {
                  const powerUp = POWER_UPS[powerUpType];
                  return (
                    <button
                      key={index}
                      className="powerup-btn"
                      onClick={() => usePowerUp(powerUpType)}
                      title={powerUp.description}
                    >
                      {powerUp.icon} {powerUp.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="controls-panel">
            <button className="btn-secondary" onClick={togglePause}>
              {gameState === 'paused' ? '▶️ Resume' : '⏸️ Pause'}
            </button>
            <button className="btn-secondary" onClick={() => setShowHint(!showHint)}>
              {showHint ? '🎯 Hide Hint' : '💡 Hint'}
            </button>
            <button className="btn-primary" onClick={() => setShowChallengeModal(true)}>
              🏆 Challenges
            </button>
            <button className="btn-secondary" onClick={restartGame}>
              🔄 Restart
            </button>
          </div>
        </div>
      </div>

      {/* Mobile touch controls */}
      <div className="mobile-controls">
        <div className="control-row">
          <button className="control-btn" onClick={() => movePiece(-1, 0)}>
            ←
          </button>
          <button className="control-btn" onClick={() => movePiece(0, 1)}>
            ↓
          </button>
          <button className="control-btn" onClick={() => movePiece(1, 0)}>
            →
          </button>
        </div>
        <div className="control-row">
          <button className="control-btn rotate-btn" onClick={rotate}>
            ↻ Rotate
          </button>
          <button className="control-btn drop-btn" onClick={hardDrop}>
            ⇊ Drop
          </button>
        </div>
      </div>

      <div className="game-instructions">
        <p>
          <strong>Desktop:</strong> Arrow keys to move, Space/Up to rotate, H for hints
        </p>
        <p>
          <strong>Mobile:</strong> Use buttons below
        </p>
      </div>

      {/* Challenge Modal */}
      <ChallengeModal
        isOpen={showChallengeModal}
        onClose={() => setShowChallengeModal(false)}
        onCreateChallenge={handleCreateChallenge}
        onLoadChallenge={handleLoadChallenge}
        currentChallenge={currentChallenge}
      />

      {/* Math Challenge Modal */}
      {showMathModal && currentMathProblem && (
        <MathModal
          problem={currentMathProblem}
          streak={mathStats.currentStreak}
          onSubmit={handleMathAnswer}
          onSkip={handleMathSkip}
          onClose={handleMathSkip}
        />
      )}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
