import { fetchWithAuth } from '../utils/fetchWithAuth';
import React, { useState, useEffect } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import {
    ArrowLeft, ChevronRight, ChevronLeft, CheckCircle2, XCircle,
    Loader2, Trophy, BookOpen, List, X, SkipForward, BookmarkPlus,
    Eye, Timer, Sparkles, Target, Flame, MessageCircle, Lightbulb
} from 'lucide-react';

function buildCompletedResult(quiz) {
    const score = quiz.score >= 0 ? quiz.score : 0;
    const total = quiz.total || quiz.questions?.length || 1;

    return {
        score,
        total,
        percentage: total > 0 ? Math.round((score / total) * 100) : 0,
        feedback: quiz.feedback || ''
    };
}

export default function ActiveQuiz({ quiz, onBack }) {
    // Resume from saved position if quiz has partial progress
    const savedAnswers = (quiz.status !== 'completed' && quiz.answers && typeof quiz.answers === 'object' && Object.keys(quiz.answers).length > 0) ? quiz.answers : {};
    const [currentQ, setCurrentQ] = useState(quiz.currentQuestion || 0);
    const [selectedAnswers, setSelectedAnswers] = useState(savedAnswers);
    const [skippedQuestions, setSkippedQuestions] = useState(new Set());
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [timeLeft, setTimeLeft] = useState(60); // 60s visual timer per question

    // AI Comments state
    const [aiComments, setAiComments] = useState([]);
    const [aiCommentsLoading, setAiCommentsLoading] = useState(false);
    const [quizStatus, setQuizStatus] = useState(quiz.status || 'pending');
    const [actionError, setActionError] = useState('');

    const [result, setResult] = useState(quiz.status === 'completed' ? buildCompletedResult(quiz) : null);

    const questions = quiz.questions || [];
    const total = questions.length;

    useEffect(() => {
        const nextSavedAnswers = (quiz.status !== 'completed' && quiz.answers && typeof quiz.answers === 'object' && Object.keys(quiz.answers).length > 0)
            ? quiz.answers
            : {};

        setCurrentQ(quiz.currentQuestion || 0);
        setSelectedAnswers(nextSavedAnswers);
        setSkippedQuestions(new Set());
        setIsSubmitting(false);
        setIsMenuOpen(false);
        setTimeLeft(60);
        setAiComments([]);
        setAiCommentsLoading(false);
        setQuizStatus(quiz.status || 'pending');
        setActionError('');
        setResult(quiz.status === 'completed' ? buildCompletedResult(quiz) : null);
    }, [quiz]);

    // Fetch AI comments when quiz results are shown
    useEffect(() => {
        if (result && quiz.id && quizStatus === 'completed') {
            setAiCommentsLoading(true);
            fetchWithAuth(`/api/ai/quiz/${quiz.id}/ai-comments`)
                .then(async (res) => {
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || 'Failed to fetch AI comments');
                    return data;
                })
                .then(data => {
                    if (data.comments && Array.isArray(data.comments)) {
                        setAiComments(data.comments);
                    }
                })
                .catch(err => console.error('Failed to fetch AI comments:', err))
                .finally(() => setAiCommentsLoading(false));
        }
    }, [result, quiz.id, quizStatus]);


    // Reset visual timer on question change
    useEffect(() => {
        setTimeLeft(60);
    }, [currentQ]);

    useEffect(() => {
        if (result || isSubmitting) return;
        const timer = setInterval(() => {
            setTimeLeft(prev => Math.max(0, prev - 1));
        }, 1000);
        return () => clearInterval(timer);
    }, [currentQ, result, isSubmitting]);

    // Save progress to backend (non-blocking)
    const saveProgress = async (status = 'pending') => {
        if (result || quizStatus === 'completed') return true; // Don't save if already completed
        try {
            const res = await fetchWithAuth(`/api/ai/quiz/${quiz.id}/progress`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ answers: selectedAnswers, currentQuestion: currentQ, status })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || `Failed to save progress (${res.status})`);
            }
            setQuizStatus(status);
            setActionError('');
            return true;
        } catch (err) {
            console.error('Save progress failed:', err);
            setActionError(err.message || 'Failed to save quiz progress.');
            return false;
        }
    };

    const handleBack = async () => {
        await saveProgress(quizStatus === 'later' ? 'later' : 'pending');
        onBack();
    };

    const handleSelect = (qIndex, option) => {
        if (result) return;
        setSelectedAnswers(prev => ({ ...prev, [qIndex]: option }));
        // Remove from skipped if they now answer it
        setSkippedQuestions(prev => { const n = new Set(prev); n.delete(qIndex); return n; });
    };

    const handleSkip = () => {
        setIsMenuOpen(false);
        setSkippedQuestions(prev => new Set(prev).add(currentQ));
        // Move to next unanswered question
        let next = currentQ + 1;
        while (next < total && (selectedAnswers[next] !== undefined)) next++;
        if (next < total) setCurrentQ(next);
        else if (currentQ < total - 1) setCurrentQ(currentQ + 1);
    };

    const handleSaveForLater = async () => {
        setIsMenuOpen(false);
        const saved = await saveProgress('later');
        if (saved) {
            onBack();
        }
    };

    const handleShowAnswer = () => {
        setIsMenuOpen(false);
        // Mark the correct answer so user sees it but it won't count as their answer
        const q = questions[currentQ];
        if (q) {
            setSelectedAnswers(prev => ({ ...prev, [currentQ]: q.correct }));
            setSkippedQuestions(prev => new Set(prev).add(currentQ)); // Mark as skipped so it doesn't count
        }
    };

    const handleSubmit = async () => {
        setIsSubmitting(true);
        setActionError('');
        try {
            // For skipped questions, don't include them (they'll be wrong)
            const cleanAnswers = { ...selectedAnswers };
            skippedQuestions.forEach(qi => delete cleanAnswers[qi]);

            const res = await fetchWithAuth(`/api/ai/quiz/${quiz.id}/submit`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ answers: cleanAnswers })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || `Failed to submit quiz (${res.status})`);
            }
            setQuizStatus('completed');
            setResult(data);
        } catch (err) {
            console.error('Submit quiz failed:', err);
            setActionError(err.message || 'Failed to submit quiz.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const answeredCount = Object.keys(selectedAnswers).length;
    const canSubmit = answeredCount + skippedQuestions.size >= total;
    const progressPct = result ? 100 : Math.min(100, Math.round(((answeredCount + skippedQuestions.size) / total) * 100));

    // ===== RESULTS SCREEN =====
    if (result && !isSubmitting) {
        const scoreVal = result.score ?? 0;
        const totalVal = result.total || questions.length || 1;
        const pct = result.percentage !== undefined ? result.percentage : (totalVal > 0 ? Math.round((scoreVal / totalVal) * 100) : 0);
        const grade = pct >= 90 ? 'S' : pct >= 80 ? 'A' : pct >= 70 ? 'B' : pct >= 60 ? 'C' : pct >= 50 ? 'D' : 'F';
        const gradeColor = pct >= 70 ? 'text-emerald-500' : pct >= 50 ? 'text-amber-500' : 'text-red-500';

        return (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex-1 h-full overflow-y-auto px-4 md:px-8 pb-12 slim-scrollbar min-h-0 relative bg-[#FAFAFA] dark:bg-slate-950 transition-colors duration-500"
            >
                <div className="absolute top-[-10%] left-[20%] w-[50%] h-[50%] bg-indigo-300/20 dark:bg-indigo-900/20 rounded-full blur-3xl pointer-events-none"></div>

                <div className="max-w-4xl mx-auto pt-8 flex flex-col gap-8 relative z-10">
                    <button onClick={handleBack} className="self-start flex items-center gap-2 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white text-sm font-bold transition-colors group bg-white dark:bg-slate-800 px-4 py-2 rounded-full shadow-sm hover:shadow-md theme-border">
                        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Back to Dashboard
                    </button>

                    <div className="grid md:grid-cols-3 gap-6">
                        {/* Score Card */}
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            className="liquid-glass dark:liquid-glass liquid-glass rounded-[2rem] theme-border shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] p-8 text-center md:col-span-1 flex flex-col items-center justify-center relative overflow-hidden"
                        >
                            <div className="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-purple-500 to-indigo-500"></div>

                            <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-1 tracking-tight">Assessment Record</h2>
                            <p className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-6">{quiz.title}</p>

                            {/* Circular Progress */}
                            <div className="relative w-40 h-40 mx-auto my-2">
                                <svg className="w-full h-full transform -rotate-90 drop-shadow-md" viewBox="0 0 100 100">
                                    <circle cx="50" cy="50" r="42" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-slate-100 dark:text-slate-800" />
                                    <motion.circle
                                        cx="50" cy="50" r="42" stroke="currentColor" strokeWidth="8" fill="transparent"
                                        strokeDasharray="263.89"
                                        strokeDashoffset={263.89}
                                        animate={{ strokeDashoffset: 263.89 - (263.89 * pct) / 100 }}
                                        transition={{ duration: 1.5, ease: "easeOut", delay: 0.2 }}
                                        className={pct >= 70 ? 'text-emerald-500' : pct >= 50 ? 'text-amber-500' : 'text-red-500'}
                                        strokeLinecap="round"
                                    />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <span className={`text-5xl font-black ${gradeColor} drop-shadow-sm`}>{grade}</span>
                                    <span className="text-sm font-bold text-slate-500 dark:text-slate-400 mt-1">{pct}%</span>
                                </div>
                            </div>

                            <div className="mt-6 flex flex-col gap-1 w-full">
                                <p className="text-3xl font-black text-slate-800 dark:text-slate-100">{scoreVal} <span className="text-xl text-slate-400 dark:text-slate-500">/ {totalVal}</span></p>
                                <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Correct Answers</p>
                            </div>
                        </motion.div>

                        <div className="md:col-span-2 flex flex-col gap-6">
                            {/* AI Feedback */}
                            {result.feedback && (
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.3 }}
                                    className="bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/30 dark:to-purple-900/30 border border-purple-100/50 dark:border-purple-800/30 rounded-[2rem] p-5 sm:p-8 shadow-sm h-full flex flex-col relative overflow-hidden"
                                >
                                    <div className="absolute top-0 right-0 w-32 h-32 bg-purple-200/50 dark:liquid-glass rounded-full blur-3xl pointer-events-none -mr-16 -mt-16" />
                                    <h3 className="font-black text-indigo-900 dark:text-indigo-300 text-lg mb-4 flex items-center gap-3"><Sparkles className="w-6 h-6 text-purple-600 dark:text-purple-400" /> AI Mentor Analysis</h3>
                                    <p className="text-base text-indigo-800/80 dark:text-indigo-300/80 leading-relaxed whitespace-pre-wrap font-medium flex-1">{result.feedback}</p>
                                </motion.div>
                            )}
                        </div>
                    </div>

                    {/* Review Answers */}
                    <motion.div
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
                        className="mt-4"
                    >
                        <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 font-semibold">
                            <h3 className="text-xl font-black tracking-tight text-slate-800 dark:text-slate-100">Review Answers</h3>
                            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700"></div>
                        </div>

                        <div className="flex flex-col gap-5">
                            {questions.map((q, i) => {
                                const userAnswer = selectedAnswers[i] || quiz.answers?.[i];
                                const wasSkipped = skippedQuestions.has(i);
                                const userVal = String(userAnswer || '').trim().charAt(0).toUpperCase();
                                const correctVal = String(q.correct || '').trim().charAt(0).toUpperCase();
                                const isCorrect = !wasSkipped && userVal && userVal === correctVal;
                                return (
                                    <div key={i} className={`bg-white dark:bg-slate-900 rounded-[1.5rem] border-2 p-6 shadow-sm transition-all hover:shadow-md ${wasSkipped ? 'border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700' : isCorrect ? 'border-emerald-100 dark:border-emerald-900/50 hover:border-emerald-200 dark:hover:border-emerald-800' : 'border-red-100 dark:border-red-900/50 hover:border-red-200 dark:hover:border-red-800'
                                        }`}>
                                        <div className="flex items-start gap-4">
                                            <div className={`mt-1 p-2 rounded-xl shrink-0 ${wasSkipped ? 'bg-slate-100 dark:bg-slate-800' : isCorrect ? 'bg-emerald-100 dark:bg-emerald-900/40' : 'bg-red-100 dark:bg-red-900/40'}`}>
                                                {wasSkipped ? (
                                                    <SkipForward className="w-6 h-6 text-slate-400" />
                                                ) : isCorrect ? (
                                                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                                                ) : (
                                                    <XCircle className="w-6 h-6 text-red-600" />
                                                )}
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center gap-3 mb-3">
                                                    <span className="text-xs font-bold tracking-wider uppercase text-slate-400 dark:text-slate-500">Question {i + 1}</span>
                                                    {quiz.status === 'pending' && quiz.answers?.[i] !== undefined && (
                                                        <span className="text-xs font-bold px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">Saved</span>
                                                    )}
                                                    {wasSkipped && <span className="text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded-full uppercase">Skipped</span>}
                                                </div>
                                                <p className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-4 leading-relaxed">{q.question}</p>

                                                <div className="flex flex-col gap-2 mt-2 bg-slate-50/50 dark:liquid-glass p-4 rounded-2xl theme-border">
                                                    {!wasSkipped && !isCorrect && userAnswer && (
                                                        <div className="flex items-start gap-2">
                                                            <span className="text-red-500 font-bold shrink-0">Your Answer:</span>
                                                            <span className="text-red-700 font-medium">{userAnswer}. {q.options?.[userAnswer]}</span>
                                                        </div>
                                                    )}
                                                    <div className="flex items-start gap-2">
                                                        <span className="text-emerald-600 font-bold shrink-0">Correct Answer:</span>
                                                        <span className="text-emerald-700 font-medium">{q.correct}. {q.options?.[q.correct]}</span>
                                                    </div>
                                                </div>

                                                {/* Explanation + AI Comment (merged) */}
                                                {(q.explanation || aiComments.find(c => c.questionIndex === i)) && (
                                                    <div className="mt-4 bg-indigo-50/50 dark:bg-indigo-900/20 border border-indigo-100/50 dark:border-indigo-800/40 p-4 rounded-2xl">
                                                        {q.explanation && (
                                                            <div className="flex gap-3">
                                                                <BookOpen className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                                                                <p className="text-sm font-medium text-indigo-900/80 dark:text-indigo-300/80 leading-relaxed">{q.explanation}</p>
                                                            </div>
                                                        )}

                                                        {aiCommentsLoading ? (
                                                            <div className={`${q.explanation ? 'mt-3 pt-3 border-t border-indigo-100/50 dark:border-indigo-700/40' : ''} animate-pulse`}>
                                                                <div className="flex items-center gap-2 mb-2">
                                                                    <div className="w-4 h-4 bg-purple-200 dark:bg-purple-700 rounded" />
                                                                    <div className="h-3 w-20 bg-purple-200 dark:bg-purple-700 rounded" />
                                                                </div>
                                                                <div className="h-3 w-full bg-purple-100 dark:bg-purple-800 rounded" />
                                                            </div>
                                                        ) : (() => {
                                                            const cm = aiComments.find(c => c.questionIndex === i);
                                                            if (!cm) return null;
                                                            return (
                                                                <motion.div
                                                                    initial={{ opacity: 0 }}
                                                                    animate={{ opacity: 1 }}
                                                                    transition={{ delay: i * 0.05 + 0.2 }}
                                                                    className={`${q.explanation ? 'mt-3 pt-3 border-t border-indigo-100/50 dark:border-indigo-700/40' : ''}`}
                                                                >
                                                                    <div className="flex items-start gap-3">
                                                                        <MessageCircle className="w-4 h-4 text-purple-500 dark:text-purple-400 shrink-0 mt-0.5" />
                                                                        <div>
                                                                            <span className="text-[10px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400">AI Mentor</span>
                                                                            <p className="text-sm font-medium text-purple-900/80 dark:text-purple-200/80 leading-relaxed mt-0.5">{cm.comment}</p>
                                                                            {cm.tip && (
                                                                                <div className="mt-2 flex items-start gap-2 bg-white/60 dark:bg-slate-800/40 p-2 rounded-xl">
                                                                                    <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                                                                                    <p className="text-xs font-bold text-amber-800 dark:text-amber-300 leading-relaxed">{cm.tip}</p>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </motion.div>
                                                            );
                                                        })()}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </motion.div>

                    <div className="flex justify-center pt-8 pb-12">
                        <button onClick={handleBack} className="px-10 py-4 bg-slate-900 dark:bg-white text-white dark:text-black text-base font-bold rounded-full hover:bg-black dark:hover:bg-slate-200 transition-all shadow-lg hover:shadow-xl hover:-translate-y-1">
                            Return to Dashboard
                        </button>
                    </div>
                </div>
            </motion.div>
        );
    }

    // ===== ACTIVE QUIZ FLOW =====
    const q = questions[currentQ];
    if (!q) return null;

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 h-full overflow-y-auto px-4 md:px-8 pb-12 slim-scrollbar min-h-0 relative bg-[#FAFAFA] dark:bg-slate-950 transition-colors duration-500"
        >
            <div className="absolute top-[-10%] left-[20%] w-[40%] h-[40%] bg-purple-300/20 dark:liquid-glass rounded-full blur-3xl pointer-events-none"></div>

                <div className="max-w-4xl mx-auto pt-8 flex flex-col gap-6 h-full relative z-10">

                {/* Header */}
                <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col will-change-transform">
                    <div className="flex items-center justify-between mb-4">
                        <button onClick={handleBack} className="flex items-center gap-2 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white text-sm font-bold transition-colors group bg-white dark:bg-slate-800 px-4 py-2 rounded-full shadow-sm hover:shadow-md theme-border">
                            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Exit
                        </button>

                        <div className="flex items-center gap-3">
                            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-sm transition-colors ${timeLeft <= 10 ? 'bg-red-50 dark:bg-red-900/30 text-red-500' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>
                                <Timer className="w-4 h-4" />
                                <span className={timeLeft <= 10 ? 'animate-pulse' : ''}>00:{timeLeft.toString().padStart(2, '0')}</span>
                            </div>
                        </div>
                    </div>

                    <h2 className="text-2xl md:text-3xl font-black tracking-tight text-slate-800 dark:text-slate-100 text-center mb-6">{quiz.title}</h2>

                    {actionError && (
                        <div className="mb-4 rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-900/20 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300">
                            {actionError}
                        </div>
                    )}

                    <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm theme-border flex items-center gap-4">
                        <span className="text-sm font-black text-purple-600 dark:text-purple-400 bg-purple-50 dark:liquid-glass px-3 py-1 rounded-full shrink-0">Q {currentQ + 1} of {total}</span>
                        <div className="flex-1 h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden relative">
                            <motion.div
                                animate={{ width: `${progressPct}%` }}
                                className="absolute top-0 left-0 h-full bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full"
                                transition={{ duration: 0.4, ease: "easeOut" }}
                            />
                        </div>
                        <span className="text-xs font-bold text-slate-400 dark:text-slate-500 shrink-0">{answeredCount} answered</span>
                    </div>
                </motion.div>

                {/* Main Content Area */}
                <div className="flex-1 flex flex-col md:flex-row gap-6 mt-2">
                    {/* Question Card */}
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={currentQ}
                            initial={{ opacity: 0, x: 20, scale: 0.98 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{ opacity: 0, x: -20, scale: 0.98 }}
                            transition={{ duration: 0.3, type: "spring", bounce: 0.2 }}
                            className="flex-1 liquid-glass dark:liquid-glass liquid-glass theme-border rounded-[2rem] p-5 sm:p-8 shadow-[0_12px_40px_rgb(0,0,0,0.06)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.3)] flex flex-col"
                        >
                            <div className="mb-8">
                                <div className="flex items-center gap-2 mb-4">
                                    <Target className="w-5 h-5 text-purple-500" />
                                    {skippedQuestions.has(currentQ) && (
                                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                            Skipped
                                        </span>
                                    )}
                                </div>
                                <h3 className="text-xl md:text-2xl font-bold text-slate-800 dark:text-slate-100 leading-relaxed">{q.question}</h3>
                            </div>

                            {/* Options */}
                            <div className="flex flex-col gap-4 flex-1 mt-auto">
                                {q.options && Object.entries(q.options).map(([key, text]) => {
                                    const isSelected = selectedAnswers[currentQ] === key;
                                    return (
                                        <motion.button
                                            key={key}
                                            whileHover={{ scale: 1.01, x: 4 }}
                                            whileTap={{ scale: 0.99 }}
                                            onClick={() => handleSelect(currentQ, key)}
                                            className={`p-5 rounded-2xl text-left flex items-center gap-5 transition-all duration-200 border-2 relative overflow-hidden group ${isSelected
                                                ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/40 shadow-[0_8px_20px_rgb(168,85,247,0.15)] ring-4 ring-purple-500/10 dark:ring-purple-500/30'
                                                : 'border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-purple-200 dark:hover:border-purple-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 hover:shadow-md'
                                                }`}
                                        >
                                            {/* Selection Indicator Background */}
                                            <div className={`absolute left-0 top-0 bottom-0 w-1.5 transition-colors ${isSelected ? 'bg-purple-500' : 'bg-transparent group-hover:bg-purple-300 dark:group-hover:bg-purple-700'}`} />

                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-black shrink-0 transition-all ${isSelected ? 'bg-purple-600 dark:bg-purple-500 text-white shadow-inner scale-110' : 'bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400 group-hover:bg-purple-100 dark:group-hover:bg-purple-900/50 group-hover:text-purple-600 dark:group-hover:text-purple-400'
                                                }`}>
                                                {key}
                                            </div>
                                            <span className={`text-base font-semibold leading-relaxed transition-colors flex-1 ${isSelected ? 'text-purple-900 dark:text-purple-100' : 'text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white'}`}>
                                                {text}
                                            </span>

                                            {isSelected && (
                                                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="ml-auto will-change-transform">
                                                    <CheckCircle2 className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                                                </motion.div>
                                            )}
                                        </motion.button>
                                    );
                                })}
                            </div>
                        </motion.div>
                    </AnimatePresence>

                    {/* Right Side Menu Desktop */}
                    <div className="hidden md:flex w-56 shrink-0 flex-col gap-4">
                        <div className="liquid-glass dark:liquid-glass liquid-glass theme-border rounded-[2rem] p-4 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] flex flex-col gap-2">
                            <span className="text-xs font-black uppercase tracking-wider text-slate-400 px-2 py-2">Quick Actions</span>
                            <button
                                onClick={handleSkip}
                                className="w-full text-left px-4 py-3 text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors rounded-xl flex items-center gap-3 group"
                            >
                                <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 group-hover:bg-white dark:group-hover:bg-slate-700 flex items-center justify-center transition-colors">
                                    <SkipForward className="w-4 h-4 text-slate-500" />
                                </div>
                                Skip Question
                            </button>
                            <button
                                onClick={handleShowAnswer}
                                className="w-full text-left px-4 py-3 text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/30 transition-colors rounded-xl flex items-center gap-3 group"
                            >
                                <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 group-hover:bg-white dark:group-hover:bg-slate-700 flex items-center justify-center transition-colors">
                                    <Eye className="w-4 h-4 text-amber-500" />
                                </div>
                                Show Answer
                            </button>

                            <div className="h-px bg-slate-100 dark:bg-slate-700 my-2 mx-4"></div>

                            <button
                                onClick={handleSaveForLater}
                                className="w-full text-left px-4 py-3 text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-purple-700 dark:hover:text-purple-400 hover:bg-purple-50 dark:hover:liquid-glass transition-colors rounded-xl flex items-center gap-3 group"
                            >
                                <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 group-hover:bg-white dark:group-hover:bg-slate-700 flex items-center justify-center transition-colors">
                                    <BookmarkPlus className="w-4 h-4 text-purple-500" />
                                </div>
                                Save & Exit
                            </button>
                        </div>
                    </div>

                    {/* Mobile Menu Button */}
                    <div className="md:hidden flex justify-end">
                        <motion.button
                            onClick={() => setIsMenuOpen(!isMenuOpen)}
                            className="w-12 h-12 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-lg"
                        >
                            {isMenuOpen ? <X className="w-5 h-5" /> : <List className="w-5 h-5" />}
                        </motion.button>

                        <AnimatePresence>
                            {isMenuOpen && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                    className="absolute right-4 bottom-24 bg-white dark:bg-slate-900 theme-border rounded-3xl p-3 w-64 shadow-2xl flex flex-col gap-2 z-50 origin-bottom-right"
                                >
                                    <button onClick={handleSkip} className="w-full text-left px-4 py-3 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl flex items-center gap-3">
                                        <SkipForward className="w-5 h-5 text-slate-400" /> Skip Question
                                    </button>
                                    <button onClick={handleShowAnswer} className="w-full text-left px-4 py-3 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl flex items-center gap-3">
                                        <Eye className="w-5 h-5 text-amber-400" /> Show Answer
                                    </button>
                                    <button onClick={handleSaveForLater} className="w-full text-left px-4 py-3 text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-purple-50 dark:hover:liquid-glass rounded-xl flex items-center gap-3">
                                        <BookmarkPlus className="w-5 h-5 text-purple-400" /> Save for Later
                                    </button>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>

                {/* Navigation */}
                <div className="flex items-center justify-between py-6 mt-4 theme-border-t">
                    <button
                        onClick={() => setCurrentQ(Math.max(0, currentQ - 1))}
                        disabled={currentQ === 0}
                        className="flex items-center gap-2 px-6 py-3.5 text-sm font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 transition-colors rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <ChevronLeft className="w-5 h-5" /> Prev
                    </button>

                    <div className="hidden sm:flex gap-1.5 overflow-x-auto px-4 max-w-[200px] md:max-w-md no-scrollbar items-center">
                        {questions.map((_, i) => (
                            <button
                                key={i}
                                onClick={() => setCurrentQ(i)}
                                className={`shrink-0 rounded-full transition-all duration-300 ${i === currentQ ? 'w-4 h-4 bg-purple-600 ring-4 ring-purple-100 dark:ring-purple-900/50' :
                                    selectedAnswers[i] !== undefined ? 'w-2.5 h-2.5 bg-purple-300 dark:bg-purple-500 hover:bg-purple-400' :
                                        skippedQuestions.has(i) ? 'w-2.5 h-2.5 bg-slate-300 dark:bg-slate-600 hover:bg-slate-400' : 'w-2.5 h-2.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600'
                                    }`}
                            />
                        ))}
                    </div>

                    {currentQ < total - 1 ? (
                        <button
                            onClick={() => setCurrentQ(currentQ + 1)}
                            className="flex items-center gap-2 px-8 py-3.5 bg-slate-900 dark:bg-white text-white dark:text-black text-sm font-bold rounded-full shadow-lg hover:shadow-xl hover:bg-black dark:hover:bg-slate-200 transition-all hover:-translate-y-0.5"
                        >
                            Next <ChevronRight className="w-5 h-5" />
                        </button>
                    ) : (
                        <button
                            onClick={handleSubmit}
                            disabled={!canSubmit || isSubmitting}
                            className="flex items-center gap-2 px-8 py-3.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-sm font-bold rounded-full shadow-lg shadow-purple-500/30 hover:shadow-xl disabled:opacity-50 transition-all hover:scale-105"
                        >
                            {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                            {isSubmitting ? 'Grading...' : 'Submit Quiz'}
                        </button>
                    )}
                </div>
            </div>
        </motion.div>
    );
}
