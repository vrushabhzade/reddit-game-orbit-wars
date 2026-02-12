import { useState } from 'react';
import type { Challenge } from '../shared/challengeSystem';
import { formatChallengeForReddit } from '../shared/challengeSystem';

interface ChallengeModalProps {
    isOpen: boolean;
    onClose: () => void;
    onCreateChallenge: (mode: Challenge['mode']) => void;
    onLoadChallenge: (code: string) => void;
    currentChallenge?: Challenge | null;
}

export const ChallengeModal = ({
    isOpen,
    onClose,
    onCreateChallenge,
    onLoadChallenge,
    currentChallenge,
}: ChallengeModalProps) => {
    const [activeTab, setActiveTab] = useState<'create' | 'load' | 'info'>('create');
    const [challengeCode, setChallengeCode] = useState('');
    const [selectedMode, setSelectedMode] = useState<Challenge['mode']>('survival');
    const [error, setError] = useState('');

    if (!isOpen) return null;

    const handleLoadChallenge = () => {
        if (!challengeCode.trim()) {
            setError('Please enter a challenge code');
            return;
        }
        setError('');
        onLoadChallenge(challengeCode.trim());
        setChallengeCode('');
    };

    const handleCreateChallenge = () => {
        onCreateChallenge(selectedMode);
        setActiveTab('info');
    };

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
    };

    const difficultyColors = {
        easy: '#4ade80',
        medium: '#facc15',
        hard: '#fb923c',
        expert: '#ef4444',
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content challenge-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>🎯 Challenge Mode</h2>
                    <button className="modal-close" onClick={onClose}>
                        ×
                    </button>
                </div>

                <div className="modal-tabs">
                    <button
                        className={`tab ${activeTab === 'create' ? 'active' : ''}`}
                        onClick={() => setActiveTab('create')}
                    >
                        Create
                    </button>
                    <button
                        className={`tab ${activeTab === 'load' ? 'active' : ''}`}
                        onClick={() => setActiveTab('load')}
                    >
                        Load
                    </button>
                    {currentChallenge && (
                        <button
                            className={`tab ${activeTab === 'info' ? 'active' : ''}`}
                            onClick={() => setActiveTab('info')}
                        >
                            Info
                        </button>
                    )}
                </div>

                <div className="modal-body">
                    {activeTab === 'create' && (
                        <div className="challenge-create">
                            <p className="challenge-description">
                                Create a challenge from your current board state! Other players can try to beat your setup.
                            </p>

                            <div className="challenge-mode-select">
                                <label>Challenge Mode:</label>
                                <select value={selectedMode} onChange={(e) => setSelectedMode(e.target.value as Challenge['mode'])}>
                                    <option value="survival">⏱️ Survival - Last as long as possible</option>
                                    <option value="score_attack">🎯 Score Attack - Get the highest score</option>
                                    <option value="time_trial">⚡ Time Trial - Clear 10 lines fastest</option>
                                </select>
                            </div>

                            <button className="btn-primary" onClick={handleCreateChallenge}>
                                Create Challenge
                            </button>
                        </div>
                    )}

                    {activeTab === 'load' && (
                        <div className="challenge-load">
                            <p className="challenge-description">
                                Enter a challenge code to load a custom board state and compete!
                            </p>

                            <div className="challenge-input-group">
                                <input
                                    type="text"
                                    placeholder="Enter challenge code..."
                                    value={challengeCode}
                                    onChange={(e) => setChallengeCode(e.target.value)}
                                    className="challenge-input"
                                />
                                <button className="btn-primary" onClick={handleLoadChallenge}>
                                    Load Challenge
                                </button>
                            </div>

                            {error && <p className="error-message">{error}</p>}
                        </div>
                    )}

                    {activeTab === 'info' && currentChallenge && (
                        <div className="challenge-info">
                            <div className="challenge-header">
                                <h3>{currentChallenge.mode.replace('_', ' ').toUpperCase()}</h3>
                                <span
                                    className="difficulty-badge"
                                    style={{ backgroundColor: difficultyColors[currentChallenge.difficulty] }}
                                >
                                    {currentChallenge.difficulty.toUpperCase()}
                                </span>
                            </div>

                            <div className="challenge-details">
                                <div className="detail-row">
                                    <span className="label">Creator:</span>
                                    <span className="value">u/{currentChallenge.creator}</span>
                                </div>
                                <div className="detail-row">
                                    <span className="label">Created:</span>
                                    <span className="value">{new Date(currentChallenge.createdAt).toLocaleDateString()}</span>
                                </div>
                            </div>

                            <div className="challenge-stats">
                                <div className="stat">
                                    <div className="stat-value">{currentChallenge.metadata.bestScore}</div>
                                    <div className="stat-label">Best Score</div>
                                </div>
                                <div className="stat">
                                    <div className="stat-value">{currentChallenge.metadata.attempts}</div>
                                    <div className="stat-label">Attempts</div>
                                </div>
                                <div className="stat">
                                    <div className="stat-value">{currentChallenge.metadata.successRate.toFixed(1)}%</div>
                                    <div className="stat-label">Success Rate</div>
                                </div>
                            </div>

                            <div className="challenge-code-section">
                                <label>Challenge Code:</label>
                                <div className="code-display">
                                    <code>{currentChallenge.code}</code>
                                    <button
                                        className="btn-secondary btn-small"
                                        onClick={() => copyToClipboard(currentChallenge.code)}
                                        title="Copy to clipboard"
                                    >
                                        📋 Copy
                                    </button>
                                </div>
                            </div>

                            <div className="challenge-share-section">
                                <button
                                    className="btn-primary"
                                    onClick={() => copyToClipboard(formatChallengeForReddit(currentChallenge))}
                                >
                                    📤 Copy Reddit Post
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
