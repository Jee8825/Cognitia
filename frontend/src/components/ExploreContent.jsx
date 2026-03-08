import { fetchWithAuth } from '../utils/fetchWithAuth';
import React, { useState, useEffect, useCallback } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import {
    Layers, Loader2, Plus, Trash2, Sparkles, ArrowRight, ArrowLeft,
    RotateCcw, CheckCircle, Brain, BookOpen, ChevronRight, X,
    Zap, Clock, Target, AlertTriangle, ChevronDown
} from 'lucide-react';

const REVIEW_INTERVALS = {
    again: { label: 'Again', time: '< 1 min', minutes: 1, color: 'from-red-500 to-rose-600', bg: 'bg-red-50 dark:bg-red-900/30', text: 'text-red-600', border: 'border-red-200 dark:border-red-800' },
    hard: { label: 'Hard', time: '10 min', minutes: 10, color: 'from-orange-500 to-amber-600', bg: 'bg-orange-50 dark:bg-orange-900/30', text: 'text-orange-600', border: 'border-orange-200 dark:border-orange-800' },
    good: { label: 'Good', time: '1 day', minutes: 1440, color: 'from-blue-500 to-indigo-600', bg: 'bg-blue-50 dark:liquid-glass', text: 'text-blue-600', border: 'border-blue-200 dark:border-blue-800' },
    easy: { label: 'Easy', time: '3 days', minutes: 4320, color: 'from-emerald-500 to-green-600', bg: 'bg-emerald-50 dark:bg-emerald-900/30', text: 'text-emerald-600', border: 'border-emerald-200 dark:border-emerald-800' },
};

async function readJsonSafely(res) {
    try {
        return await res.json();
    } catch {
        return {};
    }
}

export default function ExploreContent() {
    const [flashcards, setFlashcards] = useState([]);
    const [loading, setLoading] = useState(true);
    const [view, setView] = useState('overview'); // overview | study | browse | create
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isFlipped, setIsFlipped] = useState(false);
    const [studyCards, setStudyCards] = useState([]);
    const [sessionComplete, setSessionComplete] = useState(false);
    const [sessionStats, setSessionStats] = useState({ reviewed: 0, again: 0, hard: 0, good: 0, easy: 0 });
    const [newCard, setNewCard] = useState({ question: '', answer: '', deck: '' });
    const [topicInput, setTopicInput] = useState('');
    const [generating, setGenerating] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState(null);
    const [toast, setToast] = useState(null);

    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    // Fetch flashcards
    const fetchCards = useCallback(async () => {
        try {
            const res = await fetchWithAuth('/api/ai/flashcards');
            const data = await readJsonSafely(res);
            if (!res.ok) {
                throw new Error(data.error || 'Failed to fetch flashcards');
            }
            setFlashcards(data.flashcards || []);
        } catch (err) {
            console.error("Failed to fetch flashcards:", err);
            setToast({ message: err.message || 'Failed to load flashcards.', type: 'error' });
            setTimeout(() => setToast(null), 3000);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchCards(); }, [fetchCards]);

    const dueCards = flashcards.filter(c => !c.nextReview || new Date(c.nextReview) <= new Date());
    const decks = [...new Set(flashcards.map(c => c.deck || 'General'))];

    // Study session
    const startStudy = (cards) => {
        if (cards.length === 0) return;
        setStudyCards(cards);
        setCurrentIndex(0);
        setIsFlipped(false);
        setSessionComplete(false);
        setSessionStats({ reviewed: 0, again: 0, hard: 0, good: 0, easy: 0 });
        setView('study');
    };

    const handleReview = async (level) => {
        const card = studyCards[currentIndex];
        const config = REVIEW_INTERVALS[level];
        const nextReview = new Date(Date.now() + config.minutes * 60000).toISOString();

        try {
            const res = await fetchWithAuth(`/api/ai/flashcards/${card.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ difficulty: level, nextReview, interval: config.minutes })
            });
            const data = await readJsonSafely(res);
            if (!res.ok || !data.success) {
                throw new Error(data.error || `Failed to update flashcard (${res.status})`);
            }
            setFlashcards(prev => prev.map(c => c.id === card.id ? { ...c, difficulty: level, nextReview } : c));
        } catch (err) {
            console.error('Review failed:', err);
            showToast(err.message || 'Failed to save flashcard review.', 'error');
            return;
        }

        const newStats = { ...sessionStats, reviewed: sessionStats.reviewed + 1, [level]: sessionStats[level] + 1 };
        setSessionStats(newStats);
        setIsFlipped(false);

        if (currentIndex + 1 >= studyCards.length) {
            setSessionComplete(true);
        } else {
            setTimeout(() => setCurrentIndex(currentIndex + 1), 200);
        }
    };

    // Create flashcard
    const handleCreate = async () => {
        if (!newCard.question.trim() || !newCard.answer.trim()) return;
        try {
            const res = await fetchWithAuth('/api/ai/flashcards', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newCard)
            });
            const data = await readJsonSafely(res);
            if (!res.ok || !data.success || !data.flashcard) {
                throw new Error(data.error || `Failed to create flashcard (${res.status})`);
            }
            setFlashcards(prev => [...prev, data.flashcard]);
            setNewCard({ question: '', answer: '', deck: '' });
            showToast('Flashcard created!');
        } catch (err) { console.error('Create failed:', err); showToast(err.message || 'Failed to create flashcard.', 'error'); }
    };

    // Delete flashcard
    const handleDelete = async (id) => {
        try {
            const res = await fetchWithAuth(`/api/ai/flashcards/${id}`, { method: 'DELETE' });
            const data = await readJsonSafely(res);
            if (!res.ok || !data.success) {
                throw new Error(data.error || `Failed to delete flashcard (${res.status})`);
            }
            setFlashcards(prev => prev.filter(c => c.id !== id));
            setDeleteConfirm(null);
            showToast('Flashcard deleted');
        } catch (err) { console.error('Delete failed:', err); showToast(err.message || 'Failed to delete flashcard.', 'error'); }
    };

    // Generate from topic
    const handleGenerateTopic = async () => {
        if (!topicInput.trim()) return;
        setGenerating(true);
        try {
            const res = await fetchWithAuth('/api/ai/flashcards/topic', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ topic: topicInput })
            });
            const data = await readJsonSafely(res);
            if (!res.ok || !data.success) {
                throw new Error(data.error || `Failed to generate flashcards (${res.status})`);
            }
            setFlashcards(prev => [...prev, ...(data.flashcards || [])]);
            setTopicInput('');
            showToast(`${data.flashcards?.length || 0} cards generated!`);
        } catch (err) { console.error('Generate failed:', err); showToast(err.message || 'Flashcard generation failed.', 'error'); }
        finally { setGenerating(false); }
    };

    // Difficulty stats
    const difficultyBreakdown = {
        new: flashcards.filter(c => c.difficulty === 'new').length,
        again: flashcards.filter(c => c.difficulty === 'again').length,
        hard: flashcards.filter(c => c.difficulty === 'hard').length,
        good: flashcards.filter(c => c.difficulty === 'good').length,
        easy: flashcards.filter(c => c.difficulty === 'easy').length,
    };

    if (loading) {
        return (
            <div className="flex-1 flex items-center justify-center">
                <div className="flex items-center justify-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-purple-400 animate-pulse"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-purple-400 animate-pulse" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-purple-400 animate-pulse" style={{ animationDelay: '300ms' }}></div>
                </div>
            </div>
        );
    }

    // ============ STUDY MODE ============
    if (view === 'study') {
        if (sessionComplete) {
            const total = sessionStats.reviewed;
            const accuracy = total > 0 ? Math.round(((sessionStats.good + sessionStats.easy) / total) * 100) : 0;
            return (
                <div className="flex-1 flex items-center justify-center px-6">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="bg-white dark:bg-slate-900 rounded-3xl theme-border shadow-xl p-6 sm:p-10 max-w-md w-full text-center transition-colors duration-500"
                    >
                        <div className="w-20 h-20 bg-gradient-to-br from-emerald-400 to-green-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-emerald-200 dark:shadow-none">
                            <CheckCircle className="w-10 h-10 text-white" />
                        </div>
                        <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-2">Session Complete! 🎉</h2>
                        <p className="text-slate-500 dark:text-slate-400 mb-6">You reviewed {total} card{total !== 1 ? 's' : ''}</p>

                        <div className="grid grid-cols-2 gap-3 mb-6">
                            <div className="bg-emerald-50 dark:bg-emerald-900/40 rounded-xl p-3 border border-emerald-100 dark:border-emerald-800/60 transition-colors duration-500">
                                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{accuracy}%</p>
                                <p className="text-xs text-emerald-500 dark:text-emerald-500 font-medium">Accuracy</p>
                            </div>
                            <div className="bg-purple-50 dark:liquid-glass rounded-xl p-3 border border-purple-100 dark:border-purple-800/60 transition-colors duration-500">
                                <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">{total}</p>
                                <p className="text-xs text-purple-500 dark:text-purple-500 font-medium">Cards Reviewed</p>
                            </div>
                        </div>

                        <div className="flex gap-2 mb-6">
                            {Object.entries(REVIEW_INTERVALS).map(([key, cfg]) => (
                                <div key={key} className={`flex-1 ${cfg.bg} rounded-lg p-2 border ${cfg.border}`}>
                                    <p className={`text-lg font-bold ${cfg.text}`}>{sessionStats[key]}</p>
                                    <p className={`text-[10px] font-semibold ${cfg.text} opacity-70`}>{cfg.label}</p>
                                </div>
                            ))}
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={() => setView('overview')}
                                className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                            >
                                Back to Deck
                            </button>
                            <button
                                onClick={() => startStudy(dueCards.length > 0 ? dueCards : flashcards)}
                                className="flex-1 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-semibold rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-purple-200 dark:shadow-none"
                            >
                                Study Again
                            </button>
                        </div>
                    </motion.div>
                </div>
            );
        }

        const card = studyCards[currentIndex];
        const progress = ((currentIndex + 1) / studyCards.length) * 100;

        return (
            <div className="flex-1 flex flex-col items-center justify-center px-6 relative">
                {/* Top bar */}
                <div className="absolute top-6 left-6 right-6 flex items-center justify-between">
                    <button onClick={() => setView('overview')} className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium transition-colors">
                        <ArrowLeft className="w-4 h-4" /> Exit Study
                    </button>
                    <span className="text-sm font-semibold text-slate-500">
                        {currentIndex + 1} / {studyCards.length}
                    </span>
                </div>

                {/* Progress bar */}
                <div className="absolute top-16 left-6 right-6">
                    <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <motion.div
                            className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full"
                            animate={{ width: `${progress}%` }}
                            transition={{ duration: 0.3, ease: 'easeOut' }}
                        />
                    </div>
                </div>

                {/* Card */}
                <AnimatePresence mode="wait">
                    <motion.div
                        key={currentIndex}
                        initial={{ opacity: 0, x: 60 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -60 }}
                        transition={{ duration: 0.3 }}
                        className="w-full max-w-lg will-change-transform contain-paint"
                        style={{ perspective: '1000px' }}
                    >
                        <motion.div
                            animate={{ rotateY: isFlipped ? 180 : 0 }}
                            transition={{ duration: 0.6, type: 'spring', damping: 20 }}
                            onClick={() => setIsFlipped(!isFlipped)}
                            style={{ transformStyle: 'preserve-3d' }}
                            className="relative cursor-pointer h-[320px]"
                        >
                            {/* Front */}
                            <div
                                style={{ backfaceVisibility: 'hidden' }}
                                className="absolute inset-0 bg-white dark:bg-slate-900 rounded-3xl theme-border shadow-[0_20px_60px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.3)] p-8 flex flex-col justify-between transition-colors duration-500"
                            >
                                <div>
                                    <div className="flex items-center gap-2 mb-4">
                                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${card.difficulty === 'new' ? 'bg-purple-100 text-purple-700' :
                                            card.difficulty === 'easy' ? 'bg-emerald-100 text-emerald-700' :
                                                card.difficulty === 'good' ? 'bg-blue-100 text-blue-700' :
                                                    card.difficulty === 'hard' ? 'bg-orange-100 text-orange-700' :
                                                        'bg-red-100 text-red-700'
                                            }`}>{card.difficulty || 'new'}</span>
                                        {card.deck && card.deck !== 'General' && (
                                            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">{card.deck}</span>
                                        )}
                                    </div>
                                    <p className="text-lg font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">{card.question}</p>
                                </div>
                                <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500">
                                    <RotateCcw className="w-4 h-4" />
                                    <span className="text-xs font-medium">Tap to reveal answer</span>
                                </div>
                            </div>

                            {/* Back */}
                            <div
                                style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                                className="absolute inset-0 bg-gradient-to-br from-slate-50 to-purple-50/30 dark:from-slate-900 dark:to-purple-900/30 rounded-3xl border border-purple-200/60 dark:border-purple-500/30 shadow-[0_20px_60px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.3)] p-8 flex flex-col justify-between transition-colors duration-500"
                            >
                                <div>
                                    <div className="flex items-center gap-2 mb-4">
                                        <BookOpen className="w-4 h-4 text-purple-500 dark:text-purple-400" />
                                        <span className="text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider">Answer</span>
                                    </div>
                                    <p className="text-base text-slate-700 dark:text-slate-200 leading-relaxed">{card.answer}</p>
                                </div>
                                <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Rate your recall below ↓</p>
                            </div>
                        </motion.div>
                    </motion.div>
                </AnimatePresence>

                {/* Review buttons */}
                <AnimatePresence>
                    {isFlipped && (
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 20 }}
                            className="flex gap-3 mt-6 w-full max-w-lg"
                        >
                            {Object.entries(REVIEW_INTERVALS).map(([key, cfg]) => (
                                <button
                                    key={key}
                                    onClick={(e) => { e.stopPropagation(); handleReview(key); }}
                                    className={`flex-1 py-3 rounded-2xl font-semibold text-sm transition-all hover:scale-[1.03] active:scale-95 bg-gradient-to-b ${cfg.color} text-white shadow-lg`}
                                    style={{ boxShadow: `0 8px 20px rgba(0,0,0,0.12)` }}
                                >
                                    <span className="block text-base">{cfg.label}</span>
                                    <span className="block text-[10px] opacity-80 mt-0.5">{cfg.time}</span>
                                </button>
                            ))}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        );
    }

    // ============ CREATE VIEW ============
    if (view === 'create') {
        return (
            <div className="flex-1 overflow-y-auto px-4 sm:px-8 pb-12 slim-scrollbar">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="max-w-2xl mx-auto pt-8"
                >
                    <button onClick={() => setView('overview')} className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium mb-6 transition-colors">
                        <ArrowLeft className="w-4 h-4" /> Back to Flashcards
                    </button>

                    <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">Create Flashcard</h2>

                    {/* Manual create */}
                    <div className="bg-white dark:bg-slate-900 rounded-2xl theme-border shadow-sm p-6 mb-6 transition-colors duration-500">
                        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
                            <Plus className="w-4 h-4 text-purple-500" /> Manual Card
                        </h3>
                        <div className="space-y-4">
                            <div>
                                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1.5">Question</label>
                                <textarea
                                    value={newCard.question}
                                    onChange={e => setNewCard(prev => ({ ...prev, question: e.target.value }))}
                                    placeholder="What concept do you want to remember?"
                                    className="w-full px-4 py-3 bg-transparent theme-border rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-purple-200 dark:focus:ring-purple-900 focus:border-purple-400 dark:focus:border-purple-600 transition-all dark:text-slate-200"
                                    rows={3}
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1.5">Answer</label>
                                <textarea
                                    value={newCard.answer}
                                    onChange={e => setNewCard(prev => ({ ...prev, answer: e.target.value }))}
                                    placeholder="Write the answer or explanation..."
                                    className="w-full px-4 py-3 bg-transparent theme-border rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-purple-200 dark:focus:ring-purple-900 focus:border-purple-400 dark:focus:border-purple-600 transition-all dark:text-slate-200"
                                    rows={3}
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1.5">Deck (optional)</label>
                                <input
                                    value={newCard.deck}
                                    onChange={e => setNewCard(prev => ({ ...prev, deck: e.target.value }))}
                                    placeholder="e.g., Python, Data Structures..."
                                    className="w-full px-4 py-3 bg-transparent theme-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 dark:focus:ring-purple-900 focus:border-purple-400 dark:focus:border-purple-600 transition-all dark:text-slate-200"
                                />
                            </div>
                            <button
                                onClick={handleCreate}
                                disabled={!newCard.question.trim() || !newCard.answer.trim()}
                                className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-semibold rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-purple-200 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                Create Card
                            </button>
                        </div>
                    </div>

                    {/* AI Generate */}
                    <div className="bg-white dark:bg-slate-900 rounded-2xl theme-border shadow-sm p-6 transition-colors duration-500">
                        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4 flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-amber-500" /> AI Generate from Topic
                        </h3>
                        <div className="flex flex-col sm:flex-row gap-3">
                            <input
                                value={topicInput}
                                onChange={e => setTopicInput(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleGenerateTopic()}
                                placeholder="e.g., Binary Search Trees, Recursion, React Hooks..."
                                className="flex-1 px-4 py-3 bg-transparent theme-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 dark:focus:ring-purple-900 focus:border-purple-400 dark:focus:border-purple-600 transition-all dark:text-slate-200"
                            />
                            <button
                                onClick={handleGenerateTopic}
                                disabled={!topicInput.trim() || generating}
                                className="px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-amber-200 disabled:opacity-40 flex items-center gap-2"
                            >
                                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                                {generating ? 'Generating...' : 'Generate 5 Cards'}
                            </button>
                        </div>
                    </div>
                </motion.div>
            </div>
        );
    }

    // ============ BROWSE VIEW ============
    if (view === 'browse') {
        return (
            <div className="flex-1 overflow-y-auto px-4 sm:px-8 pb-12 slim-scrollbar">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="max-w-4xl mx-auto pt-8"
                >
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <button onClick={() => setView('overview')} className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 font-medium transition-colors">
                                <ArrowLeft className="w-4 h-4" />
                            </button>
                            <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">All Cards ({flashcards.length})</h2>
                        </div>
                    </div>

                    {decks.map(deck => {
                        const deckCards = flashcards.filter(c => (c.deck || 'General') === deck);
                        return (
                            <div key={deck} className="mb-8">
                                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 px-1 flex items-center gap-2">
                                    <Layers className="w-3.5 h-3.5" /> {deck} · {deckCards.length} cards
                                </h3>
                                <div className="space-y-2">
                                    {deckCards.map(card => (
                                        <motion.div
                                            key={card.id}
                                            layout
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            exit={{ opacity: 0 }}
                                            className="group flex items-start gap-4 bg-white dark:bg-slate-900 rounded-xl theme-border p-4 hover:border-purple-200 dark:hover:border-purple-700 hover:shadow-sm transition-all duration-300"
                                        >
                                            <span className={`mt-0.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${card.difficulty === 'new' ? 'bg-purple-100 text-purple-700' :
                                                card.difficulty === 'easy' ? 'bg-emerald-100 text-emerald-700' :
                                                    card.difficulty === 'good' ? 'bg-blue-100 text-blue-700' :
                                                        card.difficulty === 'hard' ? 'bg-orange-100 text-orange-700' :
                                                            'bg-red-100 text-red-700'
                                                }`}>{card.difficulty || 'new'}</span>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">{card.question}</p>
                                                <p className="text-xs text-slate-400 dark:text-slate-500 line-clamp-2">{card.answer}</p>
                                            </div>
                                            <button
                                                onClick={() => setDeleteConfirm(card.id)}
                                                className="p-1.5 text-slate-300 dark:text-slate-600 hover:text-red-500 dark:hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </motion.div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}

                    {flashcards.length === 0 && (
                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-black/10 dark:border-white/10 p-12 text-center transition-colors duration-500">
                            <Layers className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                            <p className="text-sm text-slate-400 dark:text-slate-500 font-medium">No flashcards yet. Create some!</p>
                        </div>
                    )}
                </motion.div>

                {/* Delete confirm */}
                <AnimatePresence>
                    {deleteConfirm && (
                        <motion.div
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="fixed inset-0 z-[200] flex items-center justify-center" onClick={() => setDeleteConfirm(null)}
                        >
                            <div className="absolute inset-0 liquid-glass liquid-glass" />
                            <motion.div
                                initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
                                className="relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl theme-border p-6 max-w-sm w-full mx-4 transition-colors duration-500"
                                onClick={e => e.stopPropagation()}
                            >
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-900/30 flex items-center justify-center"><Trash2 className="w-5 h-5 text-red-500 dark:text-red-400" /></div>
                                    <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">Delete Card</h3>
                                </div>
                                <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">This flashcard will be permanently removed.</p>
                                <div className="flex gap-3 justify-end">
                                    <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors">Cancel</button>
                                    <button onClick={() => handleDelete(deleteConfirm)} className="px-4 py-2 text-sm font-semibold text-white bg-red-500 hover:bg-red-600 rounded-xl transition-colors shadow-sm">Delete</button>
                                </div>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        );
    }

    // ============ OVERVIEW (DEFAULT) ============
    return (
        <div className="flex-1 h-full overflow-y-auto px-4 sm:px-8 pb-12 slim-scrollbar min-h-0">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-4xl mx-auto pt-6 flex flex-col gap-6"
            >
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-800 dark:text-white flex items-center gap-3">
                            <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-200 dark:shadow-none">
                                <Brain className="w-5 h-5 text-white" />
                            </div>
                            Flashcards
                        </h1>
                        <p className="text-slate-500 dark:text-slate-400 mt-1 font-medium ml-[52px]">Master concepts with spaced repetition</p>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => setView('create')} className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 theme-border text-slate-700 dark:text-slate-300 font-semibold text-sm rounded-xl hover:border-purple-300 dark:hover:border-purple-700 hover:text-purple-700 dark:hover:text-purple-400 transition-colors shadow-sm">
                            <Plus className="w-4 h-4" /> Create
                        </button>
                        <button onClick={() => setView('browse')} className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 theme-border text-slate-700 dark:text-slate-300 font-semibold text-sm rounded-xl hover:border-purple-300 dark:hover:border-purple-700 hover:text-purple-700 dark:hover:text-purple-400 transition-colors shadow-sm">
                            <Layers className="w-4 h-4" /> Browse
                        </button>
                    </div>
                </div>

                {/* Study Now Banner */}
                <motion.div
                    whileHover={{ scale: 1.005 }}
                    className="relative bg-gradient-to-br from-purple-600 via-indigo-600 to-purple-700 dark:from-purple-900 dark:via-indigo-900/80 dark:to-purple-900 rounded-2xl sm:rounded-3xl p-5 sm:p-8 text-white overflow-hidden cursor-pointer shadow-xl shadow-purple-200/50 dark:shadow-none will-change-transform contain-paint"
                    onClick={() => startStudy(dueCards.length > 0 ? dueCards : flashcards)}
                >
                    <div className="absolute inset-0 opacity-10">
                        <div className="absolute w-64 h-64 -top-12 -right-12 bg-white dark:bg-slate-800 rounded-full blur-3xl" />
                        <div className="absolute w-48 h-48 -bottom-8 -left-8 bg-white dark:bg-slate-800 rounded-full blur-3xl" />
                    </div>
                    <div className="relative z-10 flex items-center justify-between">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <Zap className="w-5 h-5 text-yellow-300" />
                                <span className="text-xs font-bold uppercase tracking-wider text-purple-200">Study Session</span>
                            </div>
                            <h2 className="text-2xl font-bold mb-1">
                                {dueCards.length > 0 ? `${dueCards.length} cards due for review` : flashcards.length > 0 ? 'All caught up! Review all cards' : 'No cards yet — create some!'}
                            </h2>
                            <p className="text-purple-200 text-sm">{flashcards.length} total cards · Spaced repetition learning</p>
                        </div>
                        {flashcards.length > 0 && (
                            <div className="shrink-0 ml-4">
                                <div className="w-14 h-14 liquid-glass liquid-glass rounded-2xl flex items-center justify-center hover:liquid-glass transition-colors">
                                    <ArrowRight className="w-6 h-6" />
                                </div>
                            </div>
                        )}
                    </div>
                </motion.div>

                {/* Stats Cards */}
                {flashcards.length > 0 && (
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                        {[
                            { label: 'New', count: difficultyBreakdown.new, color: 'purple', icon: Sparkles },
                            { label: 'Again', count: difficultyBreakdown.again, color: 'red', icon: RotateCcw },
                            { label: 'Hard', count: difficultyBreakdown.hard, color: 'orange', icon: AlertTriangle },
                            { label: 'Good', count: difficultyBreakdown.good, color: 'blue', icon: Target },
                            { label: 'Easy', count: difficultyBreakdown.easy, color: 'emerald', icon: CheckCircle },
                        ].map(stat => {
                            const Icon = stat.icon;
                            return (
                                <motion.div key={stat.label} whileHover={{ y: -2 }} className={`bg-white dark:liquid-glass rounded-2xl theme-border p-4 text-center hover:border-${stat.color}-200 dark:hover:border-${stat.color}-800 transition-all shadow-sm liquid-glass`}>
                                    <Icon className={`w-4 h-4 text-${stat.color}-500 mx-auto mb-2`} />
                                    <p className="text-xl font-bold text-slate-800 dark:text-slate-100">{stat.count}</p>
                                    <p className={`text-[10px] font-semibold uppercase tracking-wider text-${stat.color}-500 dark:text-${stat.color}-400`}>{stat.label}</p>
                                </motion.div>
                            );
                        })}
                    </div>
                )}

                {/* Decks */}
                {decks.length > 0 && (
                    <div>
                        <h3 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-3 px-1">Your Decks</h3>
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {decks.map(deck => {
                                const deckCards = flashcards.filter(c => (c.deck || 'General') === deck);
                                const deckDue = deckCards.filter(c => !c.nextReview || new Date(c.nextReview) <= new Date());
                                return (
                                    <motion.div
                                        key={deck}
                                        whileHover={{ y: -2 }}
                                        onClick={() => startStudy(deckDue.length > 0 ? deckDue : deckCards)}
                                        className="bg-white dark:bg-slate-900 rounded-2xl theme-border p-5 cursor-pointer hover:border-purple-200 dark:hover:border-purple-700 hover:shadow-md transition-all group duration-500"
                                    >
                                        <div className="flex items-center justify-between mb-3">
                                            <div className="w-9 h-9 rounded-xl bg-purple-50 dark:liquid-glass flex items-center justify-center group-hover:bg-purple-100 dark:group-hover:liquid-glass transition-colors">
                                                <Layers className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                                            </div>
                                            <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-purple-500 dark:group-hover:text-purple-400 transition-colors" />
                                        </div>
                                        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">{deck}</h4>
                                        <p className="text-xs text-slate-400 dark:text-slate-500">
                                            {deckCards.length} cards · {deckDue.length} due
                                        </p>
                                    </motion.div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Quick AI Generate */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl theme-border p-5 shadow-sm transition-colors duration-500">
                    <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-500" /> Quick Generate
                    </h3>
                    <div className="flex flex-col sm:flex-row gap-3">
                        <input
                            value={topicInput}
                            onChange={e => setTopicInput(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleGenerateTopic()}
                            placeholder="Enter a topic to generate 5 flashcards..."
                            className="flex-1 px-4 py-2.5 bg-transparent theme-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-200 dark:focus:ring-purple-900 focus:border-purple-400 dark:focus:border-purple-600 transition-all dark:text-slate-200"
                        />
                        <button
                            onClick={handleGenerateTopic}
                            disabled={!topicInput.trim() || generating}
                            className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold text-sm rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-amber-100 disabled:opacity-40 flex items-center gap-2"
                        >
                            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                            {generating ? 'Generating...' : 'Generate'}
                        </button>
                    </div>
                </div>

                {/* Empty state */}
                {flashcards.length === 0 && (
                    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-dashed border-black/10 dark:border-white/10 p-12 text-center transition-colors duration-500">
                        <div className="w-16 h-16 bg-purple-50 dark:liquid-glass rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <Layers className="w-8 h-8 text-purple-400" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-700 dark:text-slate-200 mb-2">No flashcards yet</h3>
                        <p className="text-sm text-slate-400 dark:text-slate-500 max-w-md mx-auto mb-6">Create flashcards manually, generate from topics with AI, or use \"Generate Flashcards\" in AI Mentor chat.</p>
                        <div className="flex gap-3 justify-center">
                            <button onClick={() => setView('create')} className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-semibold text-sm rounded-xl shadow-lg shadow-purple-200">
                                <Plus className="w-4 h-4 inline mr-1" /> Create Card
                            </button>
                        </div>
                    </div>
                )}
            </motion.div>

            {/* Toast */}
            <AnimatePresence>
                {toast && (
                    <motion.div
                        initial={{ opacity: 0, y: 30, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 30, scale: 0.95 }}
                        className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-3 rounded-2xl shadow-2xl text-sm font-semibold flex items-center gap-2.5 border ${toast.type === 'error' ? 'bg-red-50 dark:bg-red-900 text-red-700 dark:text-red-100 border-red-200 dark:border-red-800' : 'bg-emerald-50 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-100 border-emerald-200 dark:border-emerald-800'
                            }`}
                    >
                        {toast.type === 'error' ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                        {toast.message}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
