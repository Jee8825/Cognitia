import { fetchWithAuth } from '../utils/fetchWithAuth';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, LayoutDashboard, Rocket, BookOpen, Clock, BarChart2, LibrarySquare, Users, Menu, X, Activity, Layers, Target, CheckCircle, Sparkles, BrainCircuit, CheckSquare, Square, ChevronRight, Zap, FileText, Plus } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import DashboardSplineModel from '../components/DashboardSplineModel';
import ExploreContent from '../components/ExploreContent';
import LearnContent from '../components/LearnContent';
import QuizContent from '../components/QuizContent';
import ActiveQuiz from '../components/ActiveQuiz';
import HistoryContent from '../components/HistoryContent';
import AnalyticsProgressContent from '../components/AnalyticsProgressContent';
import UserProfileContent from '../components/UserProfileContent';
import PeerInsightsContent from '../components/PeerInsightsContent';
import { useAuth } from '../context/AuthContext';
import { useSmartBackNavigation } from '../hooks/useSmartBackNavigation';

const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'explore', label: 'Explore', icon: Rocket },
    { id: 'learn', label: 'Learn', icon: BookOpen },
    { id: 'quiz', label: 'Quiz/Tests', icon: LibrarySquare },
    { id: 'peer-insights', label: 'Peer Insights', icon: Users },
    { id: 'history', label: 'History', icon: Clock },
    { id: 'analytics', label: 'Analytics/Progress', icon: BarChart2 },
    { id: 'notes', label: 'Saved Notes', icon: FileText, mobileOnly: true },
];

const DASHBOARD_TAB_IDS = new Set([
    ...navItems.map(item => item.id),
    'profile',
    'active-quiz'
]);

const DASHBOARD_TAB_ALIASES = {
    'quiz/tests': 'quiz',
    'analytics/progress': 'analytics',
    'notes/studio': 'notes',
    'saved-notes': 'notes',
    note: 'notes',
    chat: 'explore',
    flashcard: 'explore'
};

function normalizeDashboardTab(value) {
    const raw = String(value || '')
        .trim()
        .replace(/^\/+/, '')
        .toLowerCase();
    if (!raw) return '';
    if (DASHBOARD_TAB_IDS.has(raw)) return raw;
    if (DASHBOARD_TAB_ALIASES[raw]) return DASHBOARD_TAB_ALIASES[raw];
    return '';
}

function resolveDashboardTab(location) {
    const params = new URLSearchParams(location.search || '');
    const fromQuery = normalizeDashboardTab(params.get('tab'));
    if (location.state?.activeQuiz) return 'active-quiz';
    if (fromQuery) return fromQuery;
    const fromState = normalizeDashboardTab(location.state?.activeNav);
    if (fromState) return fromState;
    return 'dashboard';
}

export default function Dashboard() {
    const navigate = useNavigate();
    const location = useLocation();
    const { goBackOrFallback } = useSmartBackNavigation('/');

    const activeNav = useMemo(() => resolveDashboardTab(location), [location]);
    const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= 1024);
    const [activeQuizData, setActiveQuizData] = useState(location.state?.quizData || null);
    const { user } = useAuth();

    const [savedNotes, setSavedNotes] = useState([]);
    const [isLoadingNotes, setIsLoadingNotes] = useState(true);
    const [dashboardStats, setDashboardStats] = useState(null);
    const [isLoadingStats, setIsLoadingStats] = useState(true);
    const [actionCenterData, setActionCenterData] = useState(null);
    const [isLoadingAction, setIsLoadingAction] = useState(true);
    const currentQuizData = location.state?.quizData || activeQuizData;

    const setDashboardNav = useCallback((nextNav, options = {}) => {
        const normalizedTab = normalizeDashboardTab(nextNav);
        if (!normalizedTab) return;

        if (normalizedTab === 'dashboard') {
            setIsLoadingStats(true);
            setIsLoadingAction(true);
        }

        if (options.closeSidebarOnMobile && window.innerWidth < 1024) {
            setIsSidebarOpen(false);
        }

        const params = new URLSearchParams(location.search || '');
        if (normalizedTab === 'dashboard') params.delete('tab');
        else params.set('tab', normalizedTab);

        const nextSearch = params.toString();
        const currentSearch = location.search.startsWith('?') ? location.search.slice(1) : location.search;
        if (nextSearch === currentSearch) return;

        navigate(`/dashboard${nextSearch ? `?${nextSearch}` : ''}`, {
            replace: Boolean(options.replace),
            state: {
                ...(location.state || {}),
                activeNav: normalizedTab,
                activeQuiz: normalizedTab === 'active-quiz',
                quizData: normalizedTab === 'active-quiz' ? (options.quizData || currentQuizData) : null
            }
        });
    }, [currentQuizData, location.search, location.state, navigate]);

    useEffect(() => {
        const params = new URLSearchParams(location.search || '');
        const tab = params.get('tab');
        if (!tab) return;

        if (!normalizeDashboardTab(tab)) {
            params.delete('tab');
            navigate(`/dashboard${params.toString() ? `?${params.toString()}` : ''}`, {
                replace: true,
                state: location.state
            });
        }
    }, [location.search, location.state, navigate]);

    useEffect(() => {
        fetchWithAuth('/api/ai/notes')
            .then(res => res.json())
            .then(data => {
                setSavedNotes(data.notes || []);
                setIsLoadingNotes(false);
            })
            .catch(err => {
                console.error("Failed to fetch notes:", err);
                setIsLoadingNotes(false);
            });
    }, []);

    useEffect(() => {
        if (activeNav === 'dashboard') {
            Promise.all([
                fetchWithAuth('/api/ai/analytics').then(res => res.json()),
                fetchWithAuth('/api/ai/dashboard/action-center').then(res => res.json())
            ])
                .then(([statsData, actionData]) => {
                    setDashboardStats(statsData);
                    setActionCenterData(actionData);
                    setIsLoadingStats(false);
                    setIsLoadingAction(false);
                })
                .catch(err => {
                    console.error("Failed to fetch dashboard data:", err);
                    setIsLoadingStats(false);
                    setIsLoadingAction(false);
                });
        }
    }, [activeNav]);

    const handleCreateNewNote = () => {
        navigate('/notes/studio');
    };

    const handleOpenSavedNote = (note) => {
        navigate(`/notes/studio?id=${encodeURIComponent(note.id)}`, {
            state: { noteId: note.id, note }
        });
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="h-screen w-full bg-[#fcfcfc] dark:bg-[#0a0a0a] text-slate-800 dark:text-slate-200 font-sans flex overflow-hidden lg:selection:bg-purple-200 fixed inset-0 relative transition-colors duration-500 ease-in-out"
        >
            {/* Extremely subtle SVG Noise Overlay for premium matte finish (Kokonut style) */}
            <div
                className="absolute inset-0 pointer-events-none opacity-[0.015] mix-blend-multiply z-50"
                style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")` }}
            ></div>

            {/* Soft decorative background glows */}
            <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-purple-100 dark:liquid-glass rounded-full blur-3xl pointer-events-none opacity-60 dark:opacity-40 transition-colors duration-500"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[30%] h-[30%] bg-blue-100/50 dark:liquid-glass rounded-full blur-[100px] pointer-events-none opacity-60 dark:opacity-40 transition-colors duration-500"></div>

            {/* Floating Menu Toggle (Visible when sidebar is closed) */}
            <AnimatePresence>
                {!isSidebarOpen && (
                    <motion.button
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setIsSidebarOpen(true)}
                        className="fixed top-4 left-4 sm:top-6 sm:left-6 z-50 w-10 h-10 sm:w-12 sm:h-12 rounded-full liquid-glass dark:liquid-glass liquid-glass theme-border shadow-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-white dark:hover:liquid-glass transition-all duration-300"
                    >
                        <Menu className="w-5 h-5" />
                    </motion.button>
                )}
            </AnimatePresence>

            {/* Left Sidebar Layout - Full Height */}
            <motion.div
                initial={false}
                animate={{
                    width: isSidebarOpen ? 256 : 0, // 256px = w-64
                    opacity: isSidebarOpen ? 1 : 0
                }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} // smooth apple-like spring
                className="h-full shrink-0 border-r border-black/10 dark:border-white/10 bg-[#fafafa]/80 dark:liquid-glass liquid-glass flex flex-col justify-between py-8 z-40 overflow-hidden transition-colors duration-500 fixed lg:relative inset-y-0 left-0"
            >
                <div className="flex flex-col gap-6 w-64">
                    {/* Back button, Brand & Close Toggle */}
                    <div className="px-6 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => goBackOrFallback('/')}
                                className="w-8 h-8 rounded-full theme-border flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shadow-sm"
                            >
                                <ArrowLeft className="w-4 h-4" />
                            </button>
                            <span className="font-bold text-lg tracking-tight text-slate-900 dark:text-white">Cognitia AI<span className="text-purple-500">.</span></span>
                        </div>
                        <button
                            onClick={() => setIsSidebarOpen(false)}
                            className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Nav Pills */}
                    <div className="flex flex-col gap-3 relative mt-6 pl-0 w-full lg:w-[110%]">
                        {navItems.map((item) => {
                            const isActive = activeNav === item.id;
                            const Icon = item.icon;
                            return (
                                <motion.button
                                    key={item.id}
                                    whileHover={{ scale: 1.02, x: 4 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => setDashboardNav(item.id, { closeSidebarOnMobile: true })}
                                    style={{ clipPath: 'polygon(0% 0%, calc(100% - 18px) 0%, 100% 50%, calc(100% - 18px) 100%, 0% 100%)' }}
                                    className={`relative flex items-center gap-3 sm:gap-4 pl-6 sm:pl-10 pr-6 sm:pr-10 py-3 sm:py-4 text-sm font-semibold tracking-wide transition-all duration-300 w-full text-left my-0.5 group outline-none ${item.mobileOnly ? 'xl:hidden' : ''} ${isActive ? 'text-purple-800 dark:text-purple-300' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'}`}
                                >
                                    {isActive ? (
                                        <motion.div
                                            layoutId="active-nav-bg"
                                            className="absolute inset-0 bg-gradient-to-r from-purple-200/80 to-purple-100/40 dark:from-purple-900/40 dark:to-purple-800/20 border-l-4 border-purple-600 dark:border-purple-400 -z-10"
                                            transition={{ type: "spring", stiffness: 400, damping: 30 }}
                                        />
                                    ) : (
                                        <div className="absolute inset-0 bg-slate-100/60 dark:liquid-glass opacity-0 group-hover:opacity-100 transition-opacity duration-300 border-l-4 border-transparent -z-10" />
                                    )}
                                    <Icon className={`w-5 h-5 z-10 transition-transform duration-300 ${isActive ? 'text-purple-700 dark:text-purple-400 scale-110' : 'text-slate-400 dark:text-slate-500 group-hover:text-purple-500 dark:group-hover:text-purple-400'}`} />
                                    <span className="z-10">{item.label}</span>
                                </motion.button>
                            );
                        })}
                    </div>
                </div>

                <div className="px-6">
                    <div
                        onClick={() => setDashboardNav('profile')}
                        className={`w-full bg-white dark:bg-slate-900 p-4 rounded-2xl theme-border ${activeNav === 'profile' ? 'border-purple-400 dark:border-purple-600 shadow-[0_4px_20px_rgba(168,85,247,0.15)] glow-purple' : 'shadow-[0_4px_20px_rgba(0,0,0,0.02)]'} flex items-center gap-3 cursor-pointer hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:hover:shadow-[0_8px_30px_rgba(255,255,255,0.02)] transition-all`}
                    >
                        <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 theme-border flex items-center justify-center shrink-0 overflow-hidden relative">
                            <span className="text-sm font-bold text-slate-600 dark:text-slate-300 uppercase z-10">{user?.name ? user.name[0] : 'U'}</span>
                            <div className="absolute inset-0 bg-gradient-to-tr from-purple-500/10 to-transparent"></div>
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{user?.name || 'User'}</p>
                            <p className="text-xs text-slate-400 dark:text-slate-500 font-medium truncate">Pro Plan</p>
                        </div>
                        {activeNav === 'profile' && (
                            <motion.div layoutId="profile-dot" className="w-2 h-2 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.6)]" />
                        )}
                    </div>
                </div>
            </motion.div>

            {/* Mobile sidebar backdrop */}
            <AnimatePresence>
                {isSidebarOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsSidebarOpen(false)}
                        className="fixed inset-0 bg-black/20 dark:bg-black/40 z-30 lg:hidden"
                    />
                )}
            </AnimatePresence>

            {/* Right Main Content Area */}
            <div className="flex-1 h-full flex flex-col xl:flex-row relative z-10 w-full overflow-hidden bg-[#f4f4f5]/30 dark:bg-[#0a0a0a]/50">

                {/* Left side of the Right Main Area (Scrollable Dashboard + Static 3D) */}
                <div className="flex-1 flex flex-col h-full overflow-hidden">

                    {/* 3D Model Section - Static Header */}
                    {activeNav !== 'active-quiz' && activeNav !== 'history' && activeNav !== 'profile' && (
                        <div className="w-full h-40 sm:h-64 md:h-72 lg:h-[300px] shrink-0 relative bg-transparent overflow-hidden px-4 sm:px-8 pt-4 sm:pt-8">
                            {/* Inner rounded container to prevent 'rolling' out of bounds visually */}
                            <div className="w-full h-full bg-gradient-to-br from-white/60 to-white/20 dark:from-white/5 dark:to-transparent rounded-t-[2rem] border-x border-t border-black/10 dark:border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.03)] dark:shadow-none overflow-hidden pointer-events-auto relative">
                                <DashboardSplineModel />

                                {/* Add a fade to the bottom to seamlessly blend into scrollable area */}
                                <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-[#f4f4f5]/80 dark:from-[#0a0a0a]/80 to-transparent pointer-events-none"></div>
                            </div>
                        </div>
                    )}

                    {/* Dashboard Scrollable Section */}
                    <div className="flex-1 overflow-y-auto overflow-x-hidden slim-scrollbar min-h-0">
                        <div className="relative flex flex-col min-h-full px-4 sm:px-6 md:px-8 pb-12">
                            {/* Decorative matching background box joining the 3D header */}
                            <div className="absolute top-0 left-4 sm:left-6 md:left-8 right-4 sm:right-6 md:right-8 bottom-0 liquid-glass dark:liquid-glass rounded-b-[2rem] border-x border-b border-black/10 dark:border-white/10 -z-10 shadow-[0_8px_32px_rgba(0,0,0,0.01)] dark:shadow-none"></div>

                            <AnimatePresence mode="wait">
                                {activeNav === 'dashboard' ? (
                                    <motion.div
                                        key="dashboard"
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -20, transition: { duration: 0.2 } }}
                                        transition={{ duration: 0.6 }}
                                        className="flex flex-col gap-8 pt-6 w-full max-w-4xl mx-auto"
                                    >
                                        <header>
                                            <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-white">Dashboard</h1>
                                            <p className="text-slate-500 dark:text-slate-400 mt-2 font-medium">Track your learning progress and upcoming cognitive tests.</p>
                                        </header>

                                        {/* Top Widgets Grid (4 Columns on large screens) */}
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                            {[
                                                { title: "Total Activity", value: dashboardStats?.totalMessages || 0, icon: Activity, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-500/10", border: "border-blue-200 dark:border-blue-800" },
                                                { title: "Saved Notes", value: dashboardStats?.totalNotes || 0, icon: Layers, color: "text-purple-500", bg: "bg-purple-50 dark:bg-purple-500/10", border: "border-purple-200 dark:border-purple-800" },
                                                { title: "Avg. Score", value: `${dashboardStats?.averageQuizScore || 0}%`, icon: Target, color: "text-green-500", bg: "bg-green-50 dark:bg-green-500/10", border: "border-green-200 dark:border-green-800" },
                                                { title: "Day Streak", value: dashboardStats?.streak || 0, icon: CheckCircle, color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-500/10", border: "border-amber-200 dark:border-amber-800" }
                                            ].map((stat, idx) => {
                                                const Icon = stat.icon;
                                                return (
                                                    <motion.div
                                                        key={idx}
                                                        whileHover={{ y: -2 }}
                                                        className="w-full bg-white dark:liquid-glass rounded-2xl p-5 theme-border shadow-[0_4px_20px_rgba(0,0,0,0.02)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.05)] dark:shadow-none dark:hover:shadow-[0_8px_30px_rgba(255,255,255,0.02)] transition-all duration-300 liquid-glass flex flex-col justify-between will-change-transform contain-paint"
                                                    >
                                                        <div className="flex items-center justify-between mb-3">
                                                            <div className={`p-2 rounded-xl ${stat.bg} ${stat.border} border`}>
                                                                <Icon className={`w-4 h-4 ${stat.color}`} />
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <h3 className="text-3xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
                                                                {isLoadingStats ? <span className="text-transparent bg-slate-200 dark:bg-slate-700 animate-pulse rounded w-12 inline-block h-8">...</span> : stat.value}
                                                            </h3>
                                                            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 uppercase tracking-wider">{stat.title}</p>
                                                        </div>
                                                    </motion.div>
                                                );
                                            })}
                                        </div>

                                        {/* Main Content Area: Progress and Charts */}
                                        <div className="flex flex-col gap-6">

                                            {/* Current Progress Widget */}
                                            <motion.div
                                                whileHover={{ y: -2 }}
                                                className="w-full bg-white dark:liquid-glass rounded-3xl p-6 md:p-8 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.03)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] hover:shadow-[0_12px_40px_rgba(0,0,0,0.06)] transition-all duration-300 liquid-glass flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden group will-change-transform contain-paint"
                                            >
                                                {/* Decorative bg element */}
                                                <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-purple-50 dark:from-purple-900/10 to-transparent pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

                                                <div className="flex-1 relative z-10 w-full">
                                                    <div className="flex items-center justify-between mb-4">
                                                        <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Learning Intensity</h2>
                                                        <span className="text-purple-600 dark:text-purple-400 text-sm font-bold bg-purple-50 dark:liquid-glass px-3 py-1 rounded-full border border-purple-100 dark:border-purple-800/60">
                                                            {dashboardStats?.recentActivityLast7Days || 0} Actions / week
                                                        </span>
                                                    </div>
                                                    <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                                        <motion.div
                                                            initial={{ width: 0 }}
                                                            animate={{ width: `${Math.min(((dashboardStats?.recentActivityLast7Days || 0) / 20) * 100, 100)}%` }}
                                                            transition={{ duration: 1.2, delay: 0.3, ease: 'easeOut' }}
                                                            className="h-full bg-gradient-to-r from-purple-400 to-purple-600 rounded-full"
                                                        ></motion.div>
                                                    </div>
                                                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-4">Keep it up! Your recent activity determines your mastery pace.</p>
                                                </div>

                                                <button onClick={() => setDashboardNav('quiz')} className="px-6 py-3 ml-0 md:ml-4 bg-slate-800 dark:bg-purple-600 text-white text-sm font-semibold rounded-2xl shadow-md hover:bg-black dark:hover:bg-purple-500 hover:shadow-lg hover:-translate-y-0.5 transition-all w-full md:w-auto shrink-0 relative z-10">
                                                    Take a Quiz
                                                </button>
                                            </motion.div>
                                        </div>

                                        {/* Action Center - Replaces the bottom charts */}
                                        <div className="grid md:grid-cols-2 gap-6 pb-4">

                                            {/* Left Column: AI Recommendation & Bites */}
                                            <div className="flex flex-col gap-6 w-full h-full">
                                                {/* AI Recommended Action */}
                                                <motion.div
                                                    whileHover={{ y: -2 }}
                                                    className="w-full flex-1 liquid-glass rounded-3xl p-6 md:p-8 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.03)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] flex flex-col relative overflow-hidden group will-change-transform contain-paint"
                                                >
                                                    <div className="absolute top-[-50%] right-[-10%] w-[80%] h-[150%] bg-indigo-500/10 dark:bg-purple-500/10 rounded-full blur-[40px] pointer-events-none rotate-12 group-hover:rotate-45 transition-transform duration-1000 -z-10"></div>

                                                    <h3 className="text-sm font-bold text-indigo-600 dark:text-purple-400 mb-6 flex items-center gap-2 relative z-10 tracking-widest uppercase">
                                                        <Sparkles className="w-4 h-4 text-amber-500" />
                                                        AI Recommended
                                                    </h3>

                                                    {isLoadingAction ? (
                                                        <div className="flex-1 flex flex-col justify-center animate-pulse gap-3">
                                                            <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded-lg w-3/4"></div>
                                                            <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded-lg w-full mt-2"></div>
                                                            <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded-lg w-5/6"></div>
                                                        </div>
                                                    ) : actionCenterData?.nextAction ? (
                                                        <div className="flex-1 flex flex-col justify-center relative z-10">
                                                            <h4 className="text-3xl font-black text-slate-900 dark:text-white leading-tight mb-3">
                                                                {actionCenterData.nextAction.title}
                                                            </h4>
                                                            <p className="text-slate-600 dark:text-slate-300 font-medium mb-8 leading-relaxed">
                                                                {actionCenterData.nextAction.description}
                                                            </p>
                                                            <button
                                                                onClick={() => {
                                                                    const nextAction = actionCenterData.nextAction;
                                                                    if (nextAction.type === 'chat') {
                                                                        navigate('/ai-mentor');
                                                                        return;
                                                                    }
                                                                    const nextTab = normalizeDashboardTab(nextAction.link);
                                                                    if (nextTab) {
                                                                        setDashboardNav(nextTab);
                                                                        return;
                                                                    }
                                                                    if (nextAction.link?.startsWith('/')) {
                                                                        navigate(nextAction.link);
                                                                        return;
                                                                    }
                                                                    setDashboardNav('explore');
                                                                }}
                                                                className="mt-auto self-start px-6 py-3 bg-indigo-600 dark:bg-purple-600 text-white text-sm font-black rounded-xl shadow-md hover:shadow-lg hover:bg-indigo-700 dark:hover:bg-purple-500 hover:scale-105 transition-all flex items-center gap-2"
                                                            >
                                                                Let's Go <ChevronRight className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="flex-1 flex items-center text-slate-500 font-medium">No recommendations available.</div>
                                                    )}
                                                </motion.div>

                                                {/* Recent Knowledge Bites */}
                                                <motion.div
                                                    whileHover={{ y: -2 }}
                                                    className="w-full shrink-0 liquid-glass rounded-3xl p-6 theme-border shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col"
                                                >
                                                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
                                                        <BrainCircuit className="w-4 h-4 text-emerald-500" />
                                                        Recent Catch-Up
                                                    </h3>

                                                    {isLoadingAction ? (
                                                        <div className="flex-1 flex flex-col gap-3 justify-center animate-pulse">
                                                            <div className="h-[68px] bg-slate-100 dark:bg-slate-800/50 rounded-2xl w-full"></div>
                                                            <div className="h-[68px] bg-slate-100 dark:bg-slate-800/50 rounded-2xl w-full"></div>
                                                        </div>
                                                    ) : actionCenterData?.recentBites?.length > 0 ? (
                                                        <div className="flex flex-col gap-3 relative z-10 w-full">
                                                            {actionCenterData.recentBites.map((bite) => (
                                                                <div key={bite.id || `${bite.type}-${bite.timestamp}-${bite.title}`} className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/20 dark:hover:bg-slate-800/50 theme-border hover:border-emerald-200 dark:hover:border-emerald-500/30 transition-colors group cursor-pointer" onClick={() => {
                                                                    if (bite.type === 'note') navigate('/notes/studio');
                                                                    else if (bite.type === 'quiz') setDashboardNav('quiz');
                                                                    else if (bite.type === 'flashcard') setDashboardNav('explore');
                                                                }}>
                                                                    <div className="flex items-center gap-3 min-w-0">
                                                                        <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 border border-emerald-200 dark:border-emerald-500/20">
                                                                            {bite.type === 'note' ? <Layers className="w-4 h-4" /> : bite.type === 'quiz' ? <LibrarySquare className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
                                                                        </div>
                                                                        <div className="min-w-0">
                                                                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{bite.title}</p>
                                                                            <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">{bite.type} • {new Date(bite.timestamp).toLocaleDateString()}</p>
                                                                        </div>
                                                                    </div>
                                                                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-500 transition-colors shrink-0" />
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <div className="flex-1 flex items-center justify-center p-4 border border-dashed border-black/10 dark:border-white/10 rounded-2xl text-slate-500 text-sm font-medium">
                                                            No recent activity. Start learning!
                                                        </div>
                                                    )}
                                                </motion.div>
                                            </div>

                                            {/* Right Column: Daily Quests */}
                                            <motion.div
                                                whileHover={{ y: -2 }}
                                                className="w-full h-full min-h-[420px] liquid-glass rounded-3xl p-6 md:p-8 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.03)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] flex flex-col relative overflow-hidden will-change-transform contain-paint"
                                            >
                                                <div className="absolute top-0 right-0 w-48 h-48 bg-amber-200/20 dark:bg-amber-500/10 rounded-full blur-[40px] pointer-events-none -mr-10 -mt-10 -z-10"></div>

                                                <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-2 flex items-center gap-3 relative z-10">
                                                    <Target className="w-6 h-6 text-amber-500" />
                                                    Daily Quests
                                                </h3>
                                                <p className="text-sm text-slate-500 dark:text-slate-400 mb-8 font-bold relative z-10">Complete these micro-goals to build consistency.</p>

                                                {isLoadingAction ? (
                                                    <div className="flex-1 flex flex-col gap-4 animate-pulse">
                                                        {[1, 2, 3].map(i => (
                                                            <div key={i} className="h-20 bg-slate-100 dark:bg-slate-800/50 rounded-2xl w-full"></div>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-col gap-4 relative z-10 flex-1 justify-start">
                                                        {(actionCenterData?.quests || []).length > 0 ? actionCenterData.quests.map((quest) => {
                                                            const isDone = quest.isComplete;
                                                            return (
                                                                <div
                                                                    key={quest.id}
                                                                    className={`p-4 rounded-2xl border transition-all duration-300 flex items-center gap-4 ${isDone ? 'bg-amber-500/10 dark:bg-amber-900/40 border-amber-200 dark:border-amber-500/50 shadow-sm' : 'bg-slate-50/50 dark:bg-slate-800/30 dark:hover:bg-slate-800/50 border-slate-200/60 dark:border-slate-700/50 hover:border-slate-300 dark:hover:border-slate-600 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:shadow-none'}`}
                                                                >
                                                                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${isDone ? 'bg-amber-500 border-amber-500 text-white' : 'bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-400 dark:text-slate-600'}`}>
                                                                        {isDone ? <CheckSquare className="w-5 h-5 ml-0.5 mt-0.5" /> : <div className="w-4 h-4 border-2 border-current rounded-sm"></div>}
                                                                    </div>

                                                                    <div className="flex-1 min-w-0">
                                                                        <p className={`text-base font-black truncate ${isDone ? 'text-slate-500 dark:text-slate-400 line-through' : 'text-slate-800 dark:text-slate-200'}`}>
                                                                            {quest.title}
                                                                        </p>
                                                                        <div className="flex items-center gap-2 mt-1">
                                                                            <div className="w-24 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                                                                <div className="h-full bg-amber-500 dark:bg-amber-500 rounded-full" style={{ width: `${Math.min((quest.current / quest.target) * 100, 100)}%` }}></div>
                                                                            </div>
                                                                            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{quest.current} / {quest.target}</span>
                                                                        </div>
                                                                    </div>

                                                                    {!isDone && (
                                                                        <button
                                                                            onClick={() => {
                                                                                if (quest.actionType === 'chat') navigate('/ai-mentor');
                                                                                else if (quest.actionType === 'quiz') setDashboardNav('quiz');
                                                                                else if (quest.actionType === 'flashcard') setDashboardNav('explore');
                                                                                else if (quest.actionType === 'note') navigate('/notes/studio');
                                                                                else setDashboardNav('explore');
                                                                            }}
                                                                            className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700/50 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors shrink-0 outline-none"
                                                                        >
                                                                            <ArrowLeft className="w-4 h-4 rotate-180" />
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            );
                                                        }) : (
                                                            <div className="flex-1 flex items-center justify-center p-6 border border-dashed border-black/10 dark:border-white/10 rounded-2xl text-slate-500 dark:text-slate-400 text-sm font-medium w-full">
                                                                No quests generated. Check back later!
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </motion.div>
                                        </div>
                                    </motion.div>
                                ) : activeNav === 'explore' ? (
                                    <ExploreContent key="explore" />
                                ) : activeNav === 'learn' ? (
                                    <LearnContent key="learn" />
                                ) : activeNav === 'quiz' ? (
                                    <QuizContent key="quiz" onStartQuiz={(quiz) => { setActiveQuizData(quiz); setDashboardNav('active-quiz', { quizData: quiz }); }} />
                                ) : activeNav === 'active-quiz' && currentQuizData ? (
                                    <ActiveQuiz key="active-quiz" quiz={currentQuizData} onBack={() => { setActiveQuizData(null); setDashboardNav('quiz'); }} />
                                ) : activeNav === 'history' ? (
                                    <HistoryContent key="history" />
                                ) : activeNav === 'peer-insights' ? (
                                    <PeerInsightsContent key="peer-insights" />
                                ) : activeNav === 'analytics' ? (
                                    <AnalyticsProgressContent key="analytics" />
                                ) : activeNav === 'notes' ? (
                                    <motion.div
                                        key="notes"
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -20, transition: { duration: 0.2 } }}
                                        transition={{ duration: 0.6 }}
                                        className="flex flex-col gap-6 pt-6 w-full max-w-4xl mx-auto"
                                    >
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-800 dark:text-white flex items-center gap-3">
                                                    <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-200 dark:shadow-none">
                                                        <FileText className="w-5 h-5 text-white" />
                                                    </div>
                                                    Saved Notes
                                                </h1>
                                                <p className="text-slate-500 dark:text-slate-400 mt-1 font-medium ml-[52px]">Your saved notes from AI Mentor sessions</p>
                                            </div>
                                            <button
                                                onClick={handleCreateNewNote}
                                                className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-semibold text-sm rounded-xl shadow-lg shadow-purple-200 dark:shadow-none hover:opacity-90 transition-opacity"
                                            >
                                                <Plus className="w-4 h-4" /> New Note
                                            </button>
                                        </div>

                                        {isLoadingNotes ? (
                                            <div className="flex items-center justify-center p-12">
                                                <div className="w-8 h-8 border-4 border-slate-100 dark:border-slate-800 border-t-purple-500 rounded-full animate-spin"></div>
                                            </div>
                                        ) : savedNotes.length > 0 ? (
                                            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                                {savedNotes.map((note, idx) => (
                                                    <motion.div
                                                        key={note.id}
                                                        initial={{ opacity: 0, y: 15 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        transition={{ delay: idx * 0.05 }}
                                                        whileHover={{ scale: 1.02, y: -4 }}
                                                        onClick={() => handleOpenSavedNote(note)}
                                                        className="p-5 rounded-2xl bg-white dark:bg-slate-900 theme-border hover:border-purple-200 dark:hover:border-purple-700 shadow-sm hover:shadow-lg transition-all cursor-pointer group relative overflow-hidden"
                                                    >
                                                        <div className="absolute inset-0 bg-gradient-to-r from-purple-50 dark:from-purple-900/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                                                        <h4 className="font-semibold text-slate-700 dark:text-slate-200 text-sm mb-2 group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors relative z-10 truncate">{note.title}</h4>
                                                        <p className="text-xs text-slate-400 dark:text-slate-500 leading-relaxed line-clamp-3 relative z-10">{note.content}</p>
                                                        <span className="text-[10px] uppercase font-bold text-slate-300 dark:text-slate-600 mt-3 inline-block relative z-10">
                                                            {new Date(note.timestamp).toLocaleDateString()}
                                                        </span>
                                                    </motion.div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center">
                                                <div className="w-16 h-16 bg-purple-50 dark:bg-purple-900/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                                    <FileText className="w-8 h-8 text-purple-400" />
                                                </div>
                                                <h3 className="text-lg font-bold text-slate-700 dark:text-slate-200 mb-2">No notes yet</h3>
                                                <p className="text-sm text-slate-400 dark:text-slate-500 max-w-md mx-auto mb-6">Notes saved from AI Mentor conversations and Code Studio will appear here.</p>
                                                <button onClick={handleCreateNewNote} className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-semibold text-sm rounded-xl shadow-lg shadow-purple-200 dark:shadow-none">
                                                    <Plus className="w-4 h-4 inline mr-1" /> Create Note
                                                </button>
                                            </div>
                                        )}
                                    </motion.div>
                                ) : activeNav === 'profile' ? (
                                    <UserProfileContent key="profile" />
                                ) : (
                                    <motion.div
                                        key="placeholder"
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -20, transition: { duration: 0.2 } }}
                                        className="flex flex-col items-center justify-center h-96 w-full opacity-60"
                                    >
                                        <h2 className="text-2xl font-bold tracking-tight text-slate-300 dark:text-slate-600">Section Development</h2>
                                        <p className="text-slate-400 dark:text-slate-500">Content for {activeNav} is coming soon.</p>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>

                {/* Right Column (Saved Notes Area) - Independent scrolling */}
                {activeNav !== 'active-quiz' && activeNav !== 'history' && activeNav !== 'profile' && activeNav !== 'notes' && (
                    <div className="hidden xl:block w-[420px] shrink-0 xl:theme-border-l bg-transparent h-full p-4 sm:p-8 flex flex-col justify-start">
                        <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.6, delay: 0.2 }}
                            className="w-full h-full xl:flex-1 bg-white dark:bg-slate-900 rounded-[2rem] p-6 lg:p-8 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.3)] flex flex-col relative overflow-hidden transition-colors duration-500"
                        >
                            {/* Inner nested border style matching wireframe sketch logic */}
                            <div className="absolute inset-3 theme-border rounded-[1.5rem] pointer-events-none"></div>

                            <div className="flex items-center justify-between mb-8 relative z-10 shrink-0">
                                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg tracking-tight">Saved Notes</h3>
                                <button
                                    onClick={handleCreateNewNote}
                                    className="w-8 h-8 rounded-full bg-slate-50 dark:bg-slate-800 theme-border flex items-center justify-center text-slate-400 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-sm"
                                >
                                    +
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto flex flex-col gap-4 relative z-10 pr-3 pb-6 slim-scrollbar">
                                {isLoadingNotes ? (
                                    <div className="flex items-center justify-center p-8">
                                        <div className="w-8 h-8 border-4 border-slate-100 dark:border-slate-800 border-t-purple-500 rounded-full animate-spin"></div>
                                    </div>
                                ) : savedNotes.length > 0 ? (
                                    savedNotes.map((note, idx) => (
                                        <motion.div
                                            key={note.id}
                                            initial={{ opacity: 0, y: 15 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 0.3 + (idx * 0.08), type: "spring", stiffness: 300, damping: 24 }}
                                            whileHover={{ scale: 1.02, x: -4 }}
                                            onClick={() => handleOpenSavedNote(note)}
                                            className="w-full shrink-0 p-5 rounded-2xl bg-white dark:liquid-glass theme-border hover:border-purple-200 dark:hover:border-purple-500/50 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:shadow-none hover:shadow-md dark:hover:shadow-[0_4px_20px_rgba(0,0,0,0.2)] transition-all cursor-pointer group relative overflow-hidden"
                                        >
                                            <div className="absolute inset-0 bg-gradient-to-r from-purple-50 dark:from-purple-900/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                                            <h4 className="font-semibold text-slate-700 dark:text-slate-200 text-sm mb-1 group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors relative z-10">{note.title}</h4>
                                            <p className="text-xs text-slate-400 dark:text-slate-500 leading-relaxed line-clamp-2 relative z-10">{note.content}</p>
                                            <span className="text-[10px] uppercase font-bold text-slate-300 dark:text-slate-600 mt-3 inline-block relative z-10">
                                                {new Date(note.timestamp).toLocaleDateString()}
                                            </span>
                                        </motion.div>
                                    ))
                                ) : (
                                    <div className="shrink-0 min-h-[120px] flex items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                                        <span className="text-sm font-medium text-slate-400 dark:text-slate-600 text-center px-4">No notes saved from AI Mentor yet.</span>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </div>


        </motion.div>
    );
}
