import { useState, useEffect, useRef } from 'react';
import './MathModal.css';
import type { MathProblem } from '../shared/mathChallenges';

interface MathModalProps {
    problem: MathProblem;
    streak: number;
    onSubmit: (answer: number, timeTaken: number) => void;
    onSkip: () => void;
    onClose: () => void;
}

export const MathModal = ({ problem, streak, onSubmit, onSkip, onClose }: MathModalProps) => {
    const [answer, setAnswer] = useState('');
    const [timeLeft, setTimeLeft] = useState(problem.timeLimit);
    const [startTime] = useState(Date.now());
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        // Focus input on mount
        inputRef.current?.focus();

        // Countdown timer
        const interval = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    clearInterval(interval);
                    handleSkip(); // Auto-skip when time runs out
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, []);

    const handleSubmit = (e?: React.FormEvent) => {
        e?.preventDefault();
        const numAnswer = parseFloat(answer);
        if (!isNaN(numAnswer)) {
            const timeTaken = (Date.now() - startTime) / 1000;
            onSubmit(numAnswer, timeTaken);
        }
    };

    const handleSkip = () => {
        onSkip();
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSubmit();
        } else if (e.key === 'Escape') {
            handleSkip();
        }
    };

    const getDifficultyColor = () => {
        switch (problem.difficulty) {
            case 'easy': return '#4ade80'; // green
            case 'medium': return '#fbbf24'; // yellow
            case 'hard': return '#fb923c'; // orange
            case 'expert': return '#f87171'; // red
        }
    };

    const getDifficultyLabel = () => {
        return problem.difficulty.toUpperCase();
    };

    return (
        <div className="math-modal-overlay" onClick={onClose}>
            <div className="math-modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="math-modal-header">
                    <div className="math-difficulty" style={{ color: getDifficultyColor() }}>
                        🧮 MATH CHALLENGE - {getDifficultyLabel()}
                    </div>
                    <button className="math-close-btn" onClick={onClose}>×</button>
                </div>

                <div className="math-question">
                    {problem.question}
                </div>

                <form onSubmit={handleSubmit} className="math-form">
                    <input
                        ref={inputRef}
                        type="number"
                        className="math-input"
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                        onKeyDown={handleKeyPress}
                        placeholder="Your answer..."
                        autoComplete="off"
                    />

                    <div className="math-actions">
                        <button type="submit" className="btn-primary math-submit-btn">
                            ✓ Submit
                        </button>
                        <button type="button" className="btn-secondary math-skip-btn" onClick={handleSkip}>
                            ⏭️ Skip (-10pts)
                        </button>
                    </div>
                </form>

                <div className="math-footer">
                    <div className="math-timer" style={{
                        color: timeLeft <= 3 ? '#f87171' : timeLeft <= 5 ? '#fbbf24' : '#4ade80'
                    }}>
                        ⏱️ {timeLeft}s
                    </div>
                    {streak > 0 && (
                        <div className="math-streak">
                            🔥 Streak: {streak}
                        </div>
                    )}
                    <div className="math-points">
                        +{problem.points} pts
                    </div>
                </div>
            </div>
        </div>
    );
};
