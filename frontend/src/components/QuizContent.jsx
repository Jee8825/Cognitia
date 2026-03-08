import { fetchWithAuth } from '../utils/fetchWithAuth';
import React, { useState, useEffect } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import {
    PlayCircle, CheckCircle2, Clock, Trash2,
    Sparkles, ArrowRight, Loader2,
    MessageSquare, StickyNote, Pencil, Trophy, BookmarkPlus, X, Zap, Target, AlertTriangle
} from 'lucide-react';
import Folder from './react-bits-folder/Folder';

export default function QuizContent({ onStartQuiz }) {
    const [quizzes, setQuizzes] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isGenerating, setIsGenerating] = useState(false);
    const [customTopic, setCustomTopic] = useState('');
    const [showCustomInput, setShowCustomInput] = useState(false);
    const [expandedFolder, setExpandedFolder] = useState(null); // 'pending', 'completed', 'later'
    const [errorMessage, setErrorMessage] = useState('');

    useEffect(() => {
        fetchQuizzes();
    }, []);

    const fetchQuizzes = async () => {
        setIsLoading(true);
        try {
            const res = await fetchWithAuth('/api/ai/quiz');
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to fetch quizzes');
            setQuizzes(data.quizzes || []);
        } catch (err) {
            console.error("Failed to fetch quizzes:", err);
            setErrorMessage(err.message || 'Unable to load quiz history right now.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleGenerate = async (source, topic) => {
        setIsGenerating(true);
        setErrorMessage('');
        try {
            const res = await fetchWithAuth('/api/ai/quiz/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ source, topic }),
                timeoutMs: 45000
            });
            let data = {};
            try {
                data = await res.json();
            } catch {
                data = {};
            }

            if (!res.ok || !data.success || !data.quiz) {
                throw new Error(data.error || `Failed to generate quiz (${res.status})`);
            }

            if (source === 'custom') {
                setCustomTopic('');
                setShowCustomInput(false);
            }
            onStartQuiz(data.quiz);
        } catch (err) {
            console.error('Generate quiz failed:', err);
            setErrorMessage(err.message || 'Failed to generate quiz. Please try again.');
        } finally {
            setIsGenerating(false);
        }
    };

    const handleDeleteQuiz = async (quizId, e) => {
        e.stopPropagation();
        if (!window.confirm('Are you sure you want to delete this quiz?')) return;
        try {
            const res = await fetchWithAuth(`/api/ai/quiz/${quizId}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || `Failed to delete quiz (${res.status})`);
            }
            setQuizzes(prev => prev.filter(q => q.id !== quizId));
            setErrorMessage('');
        } catch (err) {
            console.error('Failed to delete quiz:', err);
            setErrorMessage(err.message || 'Failed to delete quiz.');
        }
    };

    const handleSaveForLater = async (quizId, e) => {
        e.stopPropagation();
        try {
            const res = await fetchWithAuth(`/api/ai/quiz/${quizId}/status`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'later' })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || `Failed to save quiz for later (${res.status})`);
            }
            setQuizzes(prev => prev.map(q => q.id === quizId ? { ...q, status: 'later' } : q));
            setErrorMessage('');
        } catch (err) {
            console.error('Failed to save quiz for later:', err);
            setErrorMessage(err.message || 'Failed to save quiz for later.');
        }
    };

    const completed = quizzes.filter(q => q.status === 'completed');
    const pending = quizzes.filter(q => q.status === 'pending');
    const later = quizzes.filter(q => q.status === 'later');

    const folderGroups = [
        { key: 'pending', label: 'In Progress', color: '#3b82f6', items: pending, emptyText: 'No quizzes in progress' },
        { key: 'completed', label: 'Completed', color: '#10b981', items: completed, emptyText: 'No completed quizzes yet' },
        { key: 'later', label: 'Saved for Later', color: '#64748b', items: later, emptyText: 'No quizzes saved for later' },
    ];

    if (isLoading) {
        return (
            <div className="flex-1 flex items-center justify-center">
                <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 font-semibold">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Loading quizzes...
                </div>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 h-full overflow-y-auto px-4 md:px-8 pb-12 slim-scrollbar min-h-0 relative bg-[#FAFAFA] dark:bg-slate-950 transition-colors duration-500"
        >
            {/* Ambient Backgrounds */}
            <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-purple-300/20 dark:liquid-glass rounded-full blur-3xl pointer-events-none"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-300/20 dark:liquid-glass rounded-full blur-3xl pointer-events-none"></div>

            <div className="max-w-5xl mx-auto pt-10 flex flex-col gap-10 relative z-10">
                {/* Header */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center text-center">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-purple-100 dark:liquid-glass text-purple-700 dark:text-purple-300 text-xs font-bold uppercase tracking-wider mb-4 border border-purple-200 dark:border-purple-800/50 shadow-sm">
                        <Sparkles className="w-3.5 h-3.5" /> AI Knowledge Assessments
                    </div>
                    <h2 className="text-4xl md:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-slate-900 via-purple-900 to-slate-900 dark:from-slate-100 dark:via-purple-300 dark:to-slate-100 mb-4 pb-2">
                        Test Your Mastery
                    </h2>
                    <p className="text-slate-500 dark:text-slate-400 font-medium max-w-2xl text-lg">
                        Transform your learning journey into interactive challenges. Generate intelligent quizzes tailored to your unique context.
                    </p>
                </motion.div>

                <AnimatePresence>
                    {errorMessage && (
                        <motion.div
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            className="max-w-3xl mx-auto w-full bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800/50 rounded-2xl p-4 flex items-start gap-3"
                        >
                            <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                            <p className="text-sm font-semibold text-rose-700 dark:text-rose-300 flex-1">{errorMessage}</p>
                            <button
                                type="button"
                                onClick={() => setErrorMessage('')}
                                className="text-rose-500 hover:text-rose-700 dark:hover:text-rose-300 transition-colors"
                                aria-label="Dismiss error"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Loading overlay */}
                <AnimatePresence>
                    {isGenerating && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 z-[100] liquid-glass dark:bg-slate-950/80 liquid-glass flex flex-col items-center justify-center gap-6"
                        >
                            <div className="relative">
                                <div className="absolute inset-0 bg-purple-500 rounded-full blur-xl opacity-30 animate-pulse"></div>
                                <div className="w-20 h-20 bg-white dark:bg-slate-800 rounded-3xl shadow-2xl flex items-center justify-center border border-purple-100 dark:border-purple-800 relative z-10">
                                    <Loader2 className="w-10 h-10 text-purple-600 animate-spin" />
                                </div>
                            </div>
                            <div className="text-center">
                                <p className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-indigo-600">Forging Your Quiz...</p>
                                <p className="text-slate-500 dark:text-slate-400 font-medium mt-2">Synthesizing context and deeply analyzing topics</p>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Generate Quiz Section */}
                <div className="grid md:grid-cols-3 gap-6">
                    <motion.button
                        whileHover={{ y: -5, scale: 1.01 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleGenerate('history')}
                        disabled={isGenerating}
                        className="relative overflow-hidden liquid-glass dark:liquid-glass liquid-glass theme-border rounded-[2rem] p-5 sm:p-8 flex flex-col gap-4 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] hover:shadow-[0_20px_40px_rgb(168,85,247,0.15)] transition-all duration-300 group text-left"
                    >
                        <div className="absolute top-0 right-0 w-32 h-32 bg-purple-400/10 rounded-full blur-2xl group-hover:bg-purple-400/20 transition-colors pointer-events-none -mr-10 -mt-10" />
                        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 shadow-xl shadow-purple-500/30 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                            <MessageSquare className="w-8 h-8 text-white" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-xl mb-2 group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors">From Chat History</h3>
                            <p className="text-slate-500 dark:text-slate-400 leading-relaxed font-medium">Turn your recent AI Mentor conversations into an interactive learning experience.</p>
                        </div>
                    </motion.button>

                    <motion.button
                        whileHover={{ y: -5, scale: 1.01 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleGenerate('notes')}
                        disabled={isGenerating}
                        className="relative overflow-hidden liquid-glass dark:liquid-glass liquid-glass theme-border rounded-[2rem] p-5 sm:p-8 flex flex-col gap-4 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] hover:shadow-[0_20px_40px_rgb(245,158,11,0.15)] transition-all duration-300 group text-left"
                    >
                        <div className="absolute top-0 right-0 w-32 h-32 bg-amber-400/10 rounded-full blur-2xl group-hover:bg-amber-400/20 transition-colors pointer-events-none -mr-10 -mt-10" />
                        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 shadow-xl shadow-amber-500/30 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                            <StickyNote className="w-8 h-8 text-white" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-xl mb-2 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">From Saved Notes</h3>
                            <p className="text-slate-500 dark:text-slate-400 leading-relaxed font-medium">Test your retention of key concepts and insights you've saved.</p>
                        </div>
                    </motion.button>

                    <motion.button
                        whileHover={{ y: -5, scale: 1.01 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setShowCustomInput(!showCustomInput)}
                        disabled={isGenerating}
                        className="relative overflow-hidden liquid-glass dark:liquid-glass liquid-glass theme-border rounded-[2rem] p-5 sm:p-8 flex flex-col gap-4 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] hover:shadow-[0_20px_40px_rgb(59,130,246,0.15)] transition-all duration-300 group text-left"
                    >
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-400/10 rounded-full blur-2xl group-hover:bg-blue-400/20 transition-colors pointer-events-none -mr-10 -mt-10" />
                        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 shadow-xl shadow-blue-500/30 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                            <Target className="w-8 h-8 text-white" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-xl mb-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">Custom Topic</h3>
                            <p className="text-slate-500 dark:text-slate-400 leading-relaxed font-medium">Enter any subject and AI will instantly generate a tailored assessment.</p>
                        </div>
                    </motion.button>
                </div>

                {/* Custom Topic Input */}
                <AnimatePresence>
                    {showCustomInput && (
                        <motion.div
                            initial={{ opacity: 0, height: 0, scale: 0.95 }}
                            animate={{ opacity: 1, height: 'auto', scale: 1 }}
                            exit={{ opacity: 0, height: 0, scale: 0.95 }}
                            className="max-w-3xl mx-auto w-full origin-top"
                        >
                            <div className="liquid-glass dark:liquid-glass liquid-glass theme-border rounded-full p-2.5 flex items-center shadow-[0_8px_30px_rgb(0,0,0,0.06)] focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-100 dark:focus-within:ring-blue-900/40 transition-all">
                                <div className="pl-4 pr-3 text-blue-500">
                                    <Zap className="w-6 h-6" />
                                </div>
                                <input
                                    type="text"
                                    value={customTopic}
                                    onChange={e => setCustomTopic(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && customTopic.trim() && handleGenerate('custom', customTopic)}
                                    placeholder="Master React Hooks, Advanced TypeScript, or Systems Design..."
                                    className="flex-1 bg-transparent border-none focus:outline-none text-slate-700 dark:text-slate-200 text-lg font-medium placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal h-12"
                                    autoFocus
                                />
                                <button
                                    onClick={() => customTopic.trim() && handleGenerate('custom', customTopic)}
                                    disabled={!customTopic.trim() || isGenerating}
                                    className="ml-2 px-8 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-full hover:shadow-[0_0_20px_rgb(79,70,229,0.4)] disabled:opacity-50 transition-all flex items-center gap-2 group shrink-0"
                                >
                                    <Sparkles className="w-5 h-5 group-hover:rotate-12 transition-transform" /> Generate
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Interactive Folders */}
                <div className="flex flex-col md:flex-row gap-20 lg:gap-32 items-center justify-center w-full max-w-5xl mx-auto pt-16 pb-8">
                    {folderGroups.map(grp => (
                        <div key={grp.key} className="flex flex-col items-center relative z-10 hover:z-20 transition-all">
                            <div
                                onClick={() => setExpandedFolder(expandedFolder === grp.key ? null : grp.key)}
                                className="cursor-pointer"
                            >
                                <Folder
                                    color={grp.color}
                                    size={2.4}
                                    items={grp.items.slice(0, 3).map((q, idx) => (
                                        <div key={idx} className="flex flex-col items-center justify-center h-full w-full p-2 text-center liquid-glass liquid-glass rounded-xl theme-border shadow-sm">
                                            <span className="font-bold text-slate-800 dark:text-slate-200 text-[11px] leading-tight line-clamp-2">{q.title}</span>
                                            <span className="text-[10px] font-extrabold mt-1.5 px-2 py-0.5 rounded-full liquid-glass" style={{ color: grp.color }}>
                                                {grp.key === 'completed' ? `${q.score}/${q.total}` : `${q.total}Q`}
                                            </span>
                                        </div>
                                    ))}
                                />
                            </div>
                            <motion.span layoutId={`title-${grp.key}`} className="mt-16 font-black tracking-tight text-slate-800 dark:text-slate-100 text-xl">{grp.label}</motion.span>
                            <span className="text-sm text-slate-400 dark:text-slate-500 font-bold bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full mt-2">{grp.items.length} assessments</span>
                        </div>
                    ))}
                </div>

                {/* Expanded Folder Contents */}
                <AnimatePresence>
                    {expandedFolder && (
                        <motion.div
                            initial={{ opacity: 0, y: -20, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -20, scale: 0.98 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                            className="liquid-glass dark:liquid-glass liquid-glass rounded-[2.5rem] theme-border shadow-[0_20px_60px_rgb(0,0,0,0.08)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.3)] p-8 md:p-10 -mt-10 mb-10 relative overflow-hidden"
                        >
                            {/* Decorative background for the expanded panel */}
                            <div className="absolute top-0 right-0 w-64 h-64 opacity-10 pointer-events-none" style={{ backgroundColor: folderGroups.find(g => g.key === expandedFolder)?.color, filter: 'blur(80px)' }}></div>

                            <div className="flex items-center justify-between mb-8 relative z-10">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner" style={{ backgroundColor: `${folderGroups.find(g => g.key === expandedFolder)?.color}20`, color: folderGroups.find(g => g.key === expandedFolder)?.color }}>
                                        {expandedFolder === 'pending' && <Clock className="w-6 h-6" />}
                                        {expandedFolder === 'completed' && <Trophy className="w-6 h-6" />}
                                        {expandedFolder === 'later' && <BookmarkPlus className="w-6 h-6" />}
                                    </div>
                                    <h3 className="text-3xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
                                        {folderGroups.find(g => g.key === expandedFolder)?.label}
                                    </h3>
                                </div>
                                <button onClick={() => setExpandedFolder(null)} className="w-12 h-12 flex items-center justify-center bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 rounded-full transition-colors">
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            {(() => {
                                const grp = folderGroups.find(g => g.key === expandedFolder);
                                if (!grp || grp.items.length === 0) {
                                    return (
                                        <div className="flex flex-col items-center justify-center py-16 text-center">
                                            <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4">
                                                <Sparkles className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                                            </div>
                                            <p className="text-lg font-bold text-slate-500 dark:text-slate-400">{grp?.emptyText}</p>
                                        </div>
                                    );
                                }
                                return (
                                    <motion.div
                                        variants={{
                                            hidden: { opacity: 0 },
                                            show: { opacity: 1, transition: { staggerChildren: 0.1 } }
                                        }}
                                        initial="hidden" animate="show"
                                        className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 relative z-10"
                                    >
                                        {grp.items.map((q, idx) => (
                                            <motion.div
                                                variants={{
                                                    hidden: { opacity: 0, y: 10 },
                                                    show: { opacity: 1, y: 0 }
                                                }}
                                                key={q.id || idx}
                                                onClick={() => onStartQuiz(q)}
                                                className="bg-white dark:bg-slate-800 theme-border rounded-2xl p-6 hover:border-purple-300 dark:hover:border-purple-600 hover:shadow-xl hover:shadow-purple-500/10 transition-all cursor-pointer group flex flex-col justify-between"
                                            >
                                                <div className="mb-6">
                                                    <p className="font-bold text-lg text-slate-800 dark:text-slate-100 leading-tight group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors line-clamp-2">{q.title}</p>
                                                </div>
                                                <div className="flex items-center justify-between mt-auto pt-4 theme-border-t">
                                                    <div className="flex gap-2">
                                                        <span className="text-xs font-bold text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-900 px-2 py-1 rounded-md theme-border">{q.total} Qs</span>
                                                        {q.status === 'completed' && (
                                                            <span className={`text-xs font-black px-2 py-1 rounded-md border ${(q.score / q.total) >= 0.7 ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 border-emerald-100 dark:border-emerald-800' :
                                                                (q.score / q.total) >= 0.5 ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 border-amber-100 dark:border-amber-800' :
                                                                    'bg-red-50 dark:bg-red-900/30 text-red-600 border-red-100 dark:border-red-800'
                                                                }`}>{Math.round((q.score / q.total) * 100)}%</span>
                                                        )}
                                                        {q.status === 'later' && (
                                                            <span className="text-xs font-bold px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">Saved</span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                                                        {q.status === 'pending' && (
                                                            <button
                                                                onClick={(e) => handleSaveForLater(q.id, e)}
                                                                className="w-8 h-8 rounded-full bg-slate-50 dark:bg-slate-900 flex items-center justify-center hover:bg-blue-50 hover:text-blue-500 dark:hover:liquid-glass transition-colors text-slate-400"
                                                                title="Save for Later"
                                                            >
                                                                <BookmarkPlus className="w-4 h-4" />
                                                            </button>
                                                        )}
                                                        {(q.status === 'pending' || q.status === 'later') && (
                                                            <button
                                                                onClick={(e) => handleDeleteQuiz(q.id, e)}
                                                                className="w-8 h-8 rounded-full bg-slate-50 dark:bg-slate-900 flex items-center justify-center hover:bg-red-50 hover:text-red-500 dark:hover:liquid-glass transition-colors text-slate-400"
                                                                title="Delete Quiz"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        )}
                                                        <div className="w-8 h-8 rounded-full bg-slate-50 dark:bg-slate-900 flex items-center justify-center group-hover:bg-purple-50 dark:group-hover:liquid-glass transition-colors">
                                                            {q.status === 'completed' ? (
                                                                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                                            ) : q.status === 'later' ? (
                                                                <PlayCircle className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-purple-500 dark:group-hover:text-purple-400 cursor-pointer" />
                                                            ) : (
                                                                <ArrowRight className="w-4 h-4 text-blue-500 group-hover:text-purple-600 group-hover:translate-x-0.5 transition-all" />
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </motion.div>
                                        ))}
                                    </motion.div>
                                );
                            })()}
                        </motion.div>
                    )}
                </AnimatePresence>

            </div>
        </motion.div>
    );
}
