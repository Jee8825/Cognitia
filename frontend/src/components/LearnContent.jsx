import { fetchWithAuth } from '../utils/fetchWithAuth';
import React, { useState, useEffect } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquarePlus, MessageSquare, Pin, Search, Loader2, Zap, Clock, Star, Flame, Code2, BrainCircuit, Rocket, ChevronRight, Hash } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function LearnContent() {
    const navigate = useNavigate();
    const [allChats, setAllChats] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeTab, setActiveTab] = useState('recent'); // 'recent' or 'pinned'

    const [learningStats, setLearningStats] = useState({
        streak: 0,
        totalTopics: 0,
        weeklyGoal: 0 // percentage
    });

    useEffect(() => {
        // Fetch Chats
        fetchWithAuth('/api/ai/chats')
            .then(res => res.json())
            .then(data => setAllChats(data.chats || []))
            .catch(err => console.error("Failed to fetch chats:", err))
            .finally(() => setIsLoading(false));

        // Fetch Analytics for the Mini Widget
        fetchWithAuth('/api/ai/analytics')
            .then(res => res.json())
            .then(data => {
                if (data) {
                    // Calculate a simple weekly goal progress (e.g. 1 chat = 20%, max 100% for 5 chats a week)
                    const recentActivity = data.recentActivityLast7Days || 0;
                    const goalProgress = Math.min(100, recentActivity * 20);

                    setLearningStats({
                        streak: data.streak || 0,
                        totalTopics: data.totalChats || 0,
                        weeklyGoal: goalProgress
                    });
                }
            })
            .catch(err => console.error("Failed to fetch learning stats:", err));
    }, []);

    const pinnedChats = allChats.filter(c => c.isPinned);
    const previousChats = allChats.filter(c => !c.isPinned);

    const filteredPrevious = previousChats.filter(c =>
        c.title?.toLowerCase().includes(searchQuery.toLowerCase())
    );
    const filteredPinned = pinnedChats.filter(c =>
        c.title?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleOpenChat = (chat) => {
        navigate('/ai-mentor', { state: { loadChat: chat } });
    };

    const handleQuickStart = (promptText) => {
        // Navigate to new chat with a pre-filled prompt intent (requires AIMentor handler update to fully work, but navigates for now)
        navigate('/ai-mentor', { state: { initialPrompt: promptText } });
    };

    const handleOpenCodeStudio = (seedPrompt = '') => {
        navigate('/ai-mentor/code-studio', {
            state: seedPrompt ? { seedPrompt } : {}
        });
    };

    const timeAgo = (ts) => {
        if (!ts) return '';
        return new Date(ts).toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
        });
    };

    // Helper to generate a simulated topic color based on title length (for aesthetics)
    const getTopicColor = (title) => {
        const colors = [
            'bg-blue-100 text-blue-700 border-blue-200',
            'bg-emerald-100 text-emerald-700 border-emerald-200',
            'bg-violet-100 text-violet-700 border-violet-200',
            'bg-amber-100 text-amber-700 border-amber-200',
            'bg-rose-100 text-rose-700 border-rose-200'
        ];
        if (!title) return colors[0];
        return colors[title.length % colors.length];
    };

    // Helper to extract a single fake "tag" word from the title for display
    const getTopicTag = (title) => {
        if (!title) return "General";
        const words = title.split(' ').filter(w => w.length > 3);
        return words.length > 0 ? words[0].replace(/[^a-zA-Z]/g, '') : "Concept";
    };

    const quickStarters = [
        { icon: Code2, title: "Review my code", desc: "Paste your code for optimization & feedback", color: "from-blue-500 to-indigo-600", light: "bg-blue-50 dark:liquid-glass text-blue-600 dark:text-blue-400", action: 'mentor' },
        { icon: BrainCircuit, title: "Explain a concept", desc: "Break down complex topics simply", color: "from-purple-500 to-fuchsia-600", light: "bg-purple-50 dark:liquid-glass text-purple-600 dark:text-purple-400", action: 'mentor' },
        { icon: Rocket, title: "Mock interview", desc: "Practice answering technical questions", color: "from-emerald-400 to-teal-500", light: "bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400", action: 'mentor' },
        { icon: Zap, title: "Debug an issue", desc: "Help me find and fix errors in my app", color: "from-amber-400 to-orange-500", light: "bg-amber-50 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400", action: 'mentor' },
        {
            icon: Code2,
            title: "Open Code Studio",
            desc: "Run code, catch errors, and get AI fixes side-by-side",
            color: "from-indigo-500 to-violet-600",
            light: "bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400",
            action: 'studio',
            seedPrompt: `Help me debug this Python error and explain the fix clearly:
\`\`\`python
def main():
    nums = [2, 7, 11, 15]
    target = 9
    seen = {}
    for i, value in enumerate(nums):
        need = target - value
        if need in seen
            return [seen[need], i]
        seen[value] = i
    return []
\`\`\`
Error: SyntaxError: expected ':'`
        }
    ];

    return (
        <div className="flex-1 h-full overflow-y-auto px-4 md:px-8 pb-12 slim-scrollbar min-h-0 relative bg-[#FAFAFA] dark:bg-[#0a0a0a] z-50 transition-colors duration-500">
            {/* Ambient Backgrounds */}
            <div className="absolute top-0 right-0 w-[60%] h-[60%] bg-purple-300/20 dark:liquid-glass rounded-full blur-[140px] pointer-events-none -z-10 -mr-[20%] -mt-[10%] transition-colors duration-500"></div>
            <div className="absolute top-[40%] left-[-10%] w-[50%] h-[50%] bg-blue-300/20 dark:liquid-glass rounded-full blur-3xl pointer-events-none -z-10 transition-colors duration-500"></div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                className="flex flex-col gap-10 pt-10 pb-12 w-full max-w-6xl mx-auto relative z-10"
            >
                {/* ──────────── HEADER & MINI WIDGET ──────────── */}
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                    <div className="flex flex-col">
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 text-xs font-bold uppercase tracking-wider mb-4 border border-indigo-200 dark:border-indigo-800/60 shadow-sm w-fit transition-colors duration-500">
                            <Star className="w-3.5 h-3.5" /> Learning Hub
                        </div>
                        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-slate-900 via-indigo-900 to-slate-900 dark:from-white dark:via-indigo-200 dark:to-white mb-3 pb-1 flex items-center gap-3 transition-colors duration-500">
                            Your AI Mentor
                            <span className="flex h-3 w-3 relative ml-1 mb-4">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-500"></span>
                            </span>
                        </h1>
                        <p className="text-slate-500 dark:text-slate-400 font-medium max-w-xl text-lg transition-colors duration-500">
                            Continue your mastery journey or launch a new cognitive session.
                        </p>
                    </div>

                    {/* Mini Activity Widget */}
                    <div className="flex items-center gap-4 liquid-glass dark:liquid-glass liquid-glass p-3 pr-4 rounded-2xl theme-border shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.3)] shrink-0 group transition-colors duration-500">
                        <div className="flex items-center gap-2 px-3 py-2 bg-orange-50 dark:bg-orange-900/30 rounded-xl border border-orange-100 dark:border-orange-800/50 transition-colors group-hover:bg-orange-100 dark:group-hover:bg-orange-900/50">
                            <Flame className="w-5 h-5 text-orange-500 dark:text-orange-400 animate-pulse" />
                            <div className="flex flex-col">
                                <span className="text-[10px] font-bold text-orange-600 dark:text-orange-400 uppercase leading-tight">Streak</span>
                                <span className="text-sm font-black text-slate-800 dark:text-slate-100 leading-tight">{learningStats.streak} Days</span>
                            </div>
                        </div>
                        <div className="h-10 w-px bg-slate-200 dark:bg-slate-700"></div>
                        <div className="flex flex-col">
                            <div className="flex justify-between items-center mb-1">
                                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Weekly Goal</span>
                                <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400">{learningStats.weeklyGoal}%</span>
                            </div>
                            <div className="w-24 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div className="h-full bg-gradient-to-r from-indigo-400 to-purple-500 dark:from-indigo-500 dark:to-purple-600 rounded-full" style={{ width: `${learningStats.weeklyGoal}%` }}></div>
                            </div>
                        </div>
                    </div>
                </header>

                {/* ──────────── QUICK START CAROUSEL ──────────── */}
                <section>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2 transition-colors duration-500">
                            <Zap className="w-5 h-5 text-amber-500" /> Jump Right In
                        </h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        {quickStarters.map((item, i) => (
                            <motion.button
                                key={i}
                                onClick={() => item.action === 'studio' ? handleOpenCodeStudio(item.seedPrompt) : handleQuickStart(item.desc)}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.1 }}
                                whileHover={{ y: -4, scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                className="text-left liquid-glass dark:liquid-glass liquid-glass rounded-2xl p-5 theme-border shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.3)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)] dark:hover:shadow-[0_8px_30px_rgba(255,255,255,0.02)] transition-all duration-300 group relative overflow-hidden will-change-transform contain-paint"
                            >
                                <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${item.color} opacity-5 dark:opacity-10 rounded-full blur-2xl group-hover:opacity-20 dark:group-hover:opacity-30 transition-opacity duration-500 -mr-8 -mt-8`}></div>
                                <div className={`w-10 h-10 ${item.light} rounded-xl flex items-center justify-center mb-4 transition-transform group-hover:scale-110 duration-300`}>
                                    <item.icon className="w-5 h-5" />
                                </div>
                                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-1">{item.title}</h3>
                                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 line-clamp-2">{item.desc}</p>
                            </motion.button>
                        ))}
                    </div>
                </section>

                {/* ──────────── SEARCH & ACTIONS ──────────── */}
                <section className="flex flex-col sm:flex-row gap-4 items-center">
                    <div className="relative w-full">
                        <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                            <Search className="h-5 w-5 text-indigo-400 dark:text-indigo-500" />
                        </div>
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search your conversations by topic or keyword..."
                            className="w-full pl-12 pr-4 py-4 liquid-glass dark:liquid-glass liquid-glass theme-border shadow-[0_4px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.3)] focus:shadow-[0_4px_25px_rgba(99,102,241,0.15)] rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:focus:ring-indigo-500/40 focus:border-indigo-300 dark:focus:border-indigo-600 transition-all font-semibold text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        />
                    </div>
                    <div className="w-full sm:w-auto flex gap-3 shrink-0">
                        <button
                            onClick={() => navigate('/ai-mentor')}
                            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-4 bg-slate-900 dark:bg-indigo-600 border border-slate-800 dark:border-indigo-500 text-white text-sm font-bold rounded-2xl shadow-xl shadow-slate-900/20 dark:shadow-indigo-500/20 hover:bg-black dark:hover:bg-indigo-700 hover:scale-[1.02] active:scale-95 transition-all duration-300 relative overflow-hidden group"
                        >
                            <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500 opacity-0 group-hover:opacity-20 transition-opacity duration-500"></div>
                            <MessageSquarePlus className="w-5 h-5 relative z-10" />
                            <span className="relative z-10">New Session</span>
                        </button>
                        <button
                            onClick={() => handleOpenCodeStudio()}
                            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-4 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-900/50 text-indigo-700 dark:text-indigo-400 text-sm font-bold rounded-2xl shadow-[0_8px_20px_rgba(99,102,241,0.10)] dark:shadow-none hover:bg-indigo-50 dark:hover:bg-slate-700 hover:scale-[1.02] active:scale-95 transition-all duration-300"
                        >
                            <Code2 className="w-5 h-5" />
                            <span>Code Studio</span>
                        </button>
                    </div>
                </section>

                {/* ──────────── MAIN CHAT LISTS ──────────── */}
                <section className="liquid-glass dark:liquid-glass liquid-glass rounded-[2.5rem] p-4 md:p-8 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.3)] min-h-[500px] flex flex-col transition-colors duration-500">

                    {/* Tabs / Filters */}
                    <div className="flex items-center gap-2 theme-border-b pb-4 mb-6 px-2 transition-colors duration-500">
                        <button
                            onClick={() => setActiveTab('recent')}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === 'recent' ? 'bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-300'}`}
                        >
                            <Clock className="w-4 h-4" /> Recent Activity
                            <span className={`ml-1 px-2 py-0.5 rounded-full text-[10px] ${activeTab === 'recent' ? 'bg-indigo-200/50 dark:bg-indigo-800/50 text-indigo-700 dark:text-indigo-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>{filteredPrevious.length}</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('pinned')}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === 'pinned' ? 'bg-purple-50 dark:liquid-glass text-purple-700 dark:text-purple-400' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-300'}`}
                        >
                            <Pin className="w-4 h-4" /> Pinned
                            <span className={`ml-1 px-2 py-0.5 rounded-full text-[10px] ${activeTab === 'pinned' ? 'bg-purple-200/50 dark:liquid-glass text-purple-700 dark:text-purple-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>{filteredPinned.length}</span>
                        </button>
                    </div>

                    {isLoading ? (
                        <div className="flex-1 flex flex-col items-center justify-center py-20">
                            <Loader2 className="w-10 h-10 text-indigo-500 dark:text-indigo-400 animate-spin mb-4" />
                            <p className="text-slate-500 dark:text-slate-400 font-bold tracking-wide">Loading your intelligence archive...</p>
                        </div>
                    ) : (
                        <div className="flex-1 overflow-visible relative">
                            <AnimatePresence mode="wait">
                                {/* RECENT TAB */}
                                {activeTab === 'recent' && (
                                    <motion.div
                                        key="recent"
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: 20 }}
                                        transition={{ duration: 0.2 }}
                                        className="flex flex-col gap-3"
                                    >
                                        {filteredPrevious.length === 0 ? (
                                            <div className="text-center py-20 bg-slate-50/50 dark:liquid-glass rounded-3xl border border-dashed border-black/10 dark:border-white/10 m-2 transition-colors duration-500">
                                                <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm theme-border transition-colors duration-500">
                                                    <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                                                </div>
                                                <p className="text-slate-500 dark:text-slate-400 font-bold text-lg mb-2">No recent sessions found.</p>
                                                <p className="text-sm text-slate-400 dark:text-slate-500 font-medium">Use the "New Session" button above to start exploring.</p>
                                            </div>
                                        ) : filteredPrevious.map((chat, i) => (
                                            <motion.div
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: i * 0.05 }}
                                                key={chat.id}
                                                onClick={() => handleOpenChat(chat)}
                                                className="group p-4 md:p-5 liquid-glass dark:liquid-glass liquid-glass rounded-2xl theme-border hover:border-indigo-300 dark:hover:border-indigo-700/60 hover:bg-white dark:hover:liquid-glass hover:shadow-[0_8px_30px_rgba(99,102,241,0.08)] dark:hover:shadow-[0_8px_30px_rgba(99,102,241,0.15)] cursor-pointer transition-all duration-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden will-change-transform contain-paint"
                                            >
                                                {/* Fancy hover line */}
                                                <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-indigo-400 to-purple-500 opacity-0 group-hover:opacity-100 transition-opacity"></div>

                                                <div className="flex items-start gap-4 flex-1 min-w-0">
                                                    <div className="w-10 h-10 rounded-xl bg-slate-100 dark:liquid-glass flex flex-col items-center justify-center shrink-0 theme-border group-hover:bg-indigo-50 dark:group-hover:bg-indigo-900/40 group-hover:border-indigo-200 dark:group-hover:border-indigo-800/60 transition-colors">
                                                        <MessageSquare className="w-5 h-5 text-slate-400 dark:text-slate-500 group-hover:text-indigo-500 dark:group-hover:text-indigo-400 transition-colors" />
                                                    </div>
                                                    <div className="flex flex-col flex-1 min-w-0 pt-0.5">
                                                        <span className="font-bold text-slate-800 dark:text-slate-100 text-base md:text-lg group-hover:text-indigo-900 dark:group-hover:text-indigo-300 transition-colors truncate">{chat.title}</span>
                                                        <div className="flex items-center gap-3 mt-1.5">
                                                            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                                                                <Clock className="w-3.5 h-3.5" /> {timeAgo(chat.timestamp)}
                                                            </span>
                                                            {/* Simulated Topic Tag */}
                                                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${getTopicColor(chat.title)} flex items-center gap-1`}>
                                                                <Hash className="w-3 h-3" /> {getTopicTag(chat.title)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-end sm:shrink-0 text-slate-300 dark:text-slate-600 group-hover:text-indigo-500 dark:group-hover:text-indigo-400 transition-colors pr-2">
                                                    <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                                                </div>
                                            </motion.div>
                                        ))}
                                    </motion.div>
                                )}

                                {/* PINNED TAB */}
                                {activeTab === 'pinned' && (
                                    <motion.div
                                        key="pinned"
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: 20 }}
                                        transition={{ duration: 0.2 }}
                                        className="flex flex-col gap-3"
                                    >
                                        {filteredPinned.length === 0 ? (
                                            <div className="text-center py-20 bg-purple-50/30 dark:liquid-glass rounded-3xl border-2 border-dashed border-purple-100 dark:border-purple-900/30 m-2 transition-colors duration-500">
                                                <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-purple-100 dark:border-purple-800/50 transition-colors duration-500">
                                                    <Pin className="w-8 h-8 text-purple-300 dark:text-purple-600/50" />
                                                </div>
                                                <p className="text-slate-500 dark:text-slate-400 font-bold text-lg mb-2">No pinned sessions yet.</p>
                                                <p className="text-sm text-slate-400 dark:text-slate-500 font-medium max-w-sm mx-auto">Keep your most important learning paths here by clicking the pin icon inside any chat.</p>
                                            </div>
                                        ) : filteredPinned.map((chat, i) => (
                                            <motion.div
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: i * 0.05 }}
                                                key={chat.id}
                                                onClick={() => handleOpenChat(chat)}
                                                className="group p-4 md:p-5 bg-gradient-to-r from-purple-50/50 to-white/50 dark:from-purple-900/20 dark:to-slate-900/40 liquid-glass rounded-2xl border border-purple-100/60 dark:border-purple-800/40 hover:border-purple-300 dark:hover:border-purple-600/60 hover:from-purple-50 dark:hover:from-purple-900/40 hover:to-white dark:hover:to-slate-800/80 hover:shadow-[0_8px_30px_rgba(168,85,247,0.12)] dark:hover:shadow-[0_8px_30px_rgba(168,85,247,0.2)] cursor-pointer transition-all duration-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden will-change-transform contain-paint"
                                            >
                                                <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-purple-400 to-fuchsia-500 shadow-[0_0_10px_rgba(168,85,247,0.5)]"></div>

                                                <div className="flex items-start gap-4 flex-1 min-w-0 pl-1">
                                                    <div className="w-10 h-10 rounded-xl bg-purple-100 dark:liquid-glass flex flex-col items-center justify-center shrink-0 border border-purple-200 dark:border-purple-800/60 group-hover:bg-purple-200 dark:group-hover:liquid-glass transition-colors shadow-inner dark:shadow-none">
                                                        <Pin className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                                                    </div>
                                                    <div className="flex flex-col flex-1 min-w-0 pt-0.5">
                                                        <span className="font-bold text-slate-800 dark:text-slate-100 text-base md:text-lg group-hover:text-purple-900 dark:group-hover:text-purple-300 transition-colors truncate">{chat.title}</span>
                                                        <div className="flex items-center gap-3 mt-1.5">
                                                            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                                                                <Clock className="w-3.5 h-3.5" /> Bookmarked {timeAgo(chat.timestamp)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-end sm:shrink-0">
                                                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-white dark:bg-slate-800 border border-purple-100 dark:border-purple-800/60 group-hover:border-purple-300 dark:group-hover:border-purple-500 transition-colors shadow-sm">
                                                        <ChevronRight className="w-4 h-4 text-purple-500 dark:text-purple-400 group-hover:translate-x-0.5 transition-transform" />
                                                    </div>
                                                </div>
                                            </motion.div>
                                        ))}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    )}
                </section>
            </motion.div>
        </div>
    );
}
