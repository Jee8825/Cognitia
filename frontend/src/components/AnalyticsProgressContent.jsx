import { fetchWithAuth } from '../utils/fetchWithAuth';
import React, { useState, useEffect } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList, AreaChart, Area, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend } from 'recharts';
import { MessageSquare, Flame, Pin, BookOpen, Loader2, Trophy, TrendingUp, Users, Zap, Target, Crown, Sparkles, Lightbulb } from 'lucide-react';

const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
        return (
            <div className="liquid-glass dark:bg-slate-800/95 liquid-glass theme-border p-4 rounded-2xl shadow-xl shadow-purple-500/10">
                <p className="font-bold text-slate-800 dark:text-slate-100 mb-2 theme-border-b pb-2">{label}</p>
                {payload.map((entry, index) => (
                    <p key={index} style={{ color: entry.color }} className="text-sm font-semibold flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }}></span>
                        {entry.name || 'Value'}: <span className="text-slate-700 dark:text-slate-300 ml-auto">{entry.value}</span>
                    </p>
                ))}
            </div>
        );
    }
    return null;
};

export default function AnalyticsProgressContent() {
    const [analytics, setAnalytics] = useState(null);
    const [peerData, setPeerData] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isPeerLoading, setIsPeerLoading] = useState(true);
    const [aiInsights, setAiInsights] = useState(null);
    const [aiInsightsLoading, setAiInsightsLoading] = useState(true);

    useEffect(() => {
        fetchWithAuth('/api/ai/analytics')
            .then(res => res.json())
            .then(data => setAnalytics(data))
            .catch(err => console.error("Failed to fetch analytics:", err))
            .finally(() => setIsLoading(false));

        fetchWithAuth('/api/ai/peer-analytics')
            .then(res => res.json())
            .then(data => setPeerData(data))
            .catch(err => console.error("Failed to fetch peer analytics:", err))
            .finally(() => setIsPeerLoading(false));

        fetchWithAuth('/api/ai/analytics/ai-insights')
            .then(res => res.json())
            .then(data => { if (data && !data.error) setAiInsights(data); })
            .catch(err => console.error("Failed to fetch AI insights:", err))
            .finally(() => setAiInsightsLoading(false));
    }, []);

    const statCards = analytics ? [
        { label: 'Total Conversations', value: analytics.totalChats, icon: MessageSquare, color: 'text-blue-600', bg: 'bg-gradient-to-br from-blue-100 to-indigo-100', border: 'border-blue-200' },
        { label: 'Total Messages', value: analytics.totalMessages, icon: BookOpen, color: 'text-purple-600', bg: 'bg-gradient-to-br from-purple-100 to-fuchsia-100', border: 'border-purple-200' },
        { label: 'Study Streak', value: `${analytics.streak} day${analytics.streak !== 1 ? 's' : ''}`, icon: Flame, color: 'text-orange-600', bg: 'bg-gradient-to-br from-orange-100 to-amber-100', border: 'border-orange-200' },
        { label: 'Pinned Chats', value: analytics.pinnedCount, icon: Pin, color: 'text-emerald-600', bg: 'bg-gradient-to-br from-emerald-100 to-teal-100', border: 'border-emerald-200' },
    ] : [];

    return (
        <div className="flex-1 h-full overflow-y-auto px-4 md:px-8 pb-12 slim-scrollbar min-h-0 relative bg-[#FAFAFA] dark:bg-slate-950 z-50 transition-colors duration-500">
            {/* Ambient Backgrounds */}
            <div className="absolute top-[-10%] right-[10%] w-[50%] h-[50%] bg-blue-300/20 dark:liquid-glass rounded-full blur-3xl pointer-events-none -z-10"></div>
            <div className="absolute bottom-[-10%] left-[10%] w-[50%] h-[50%] bg-purple-300/20 dark:liquid-glass rounded-full blur-3xl pointer-events-none -z-10"></div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                className="flex flex-col gap-10 pt-10 pb-12 w-full max-w-6xl mx-auto relative z-10"
            >
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-2 border-b border-transparent">
                    <div className="flex flex-col">
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-100 dark:liquid-glass text-blue-700 dark:text-blue-300 text-xs font-bold uppercase tracking-wider mb-4 border border-blue-200 dark:border-blue-800/50 shadow-sm w-fit">
                            <TrendingUp className="w-3.5 h-3.5" /> Growth Metrics
                        </div>
                        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-slate-900 via-blue-900 to-slate-900 dark:from-slate-100 dark:via-blue-300 dark:to-slate-100 mb-3 pb-1">
                            Learning Analytics
                        </h1>
                        <p className="text-slate-500 dark:text-slate-400 font-medium max-w-xl text-lg">
                            Track your study patterns, identify knowledge gaps, and compare your progress with the community.
                        </p>
                    </div>
                </header>

                {isLoading ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-20 relative">
                        <div className="relative">
                            <div className="absolute inset-0 bg-blue-500 rounded-full blur-xl opacity-30 animate-pulse"></div>
                            <div className="w-20 h-20 liquid-glass dark:liquid-glass liquid-glass rounded-3xl shadow-2xl flex items-center justify-center theme-border relative z-10">
                                <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
                            </div>
                        </div>
                        <div className="mt-8 text-center text-slate-500 dark:text-slate-400 font-medium tracking-wide">Crunching the numbers...</div>
                    </div>
                ) : analytics ? (
                    <>
                        {/* Stat Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                            {statCards.map((stat, i) => {
                                const Icon = stat.icon;
                                return (
                                    <motion.div
                                        key={stat.label}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: i * 0.1 }}
                                        whileHover={{ y: -4, scale: 1.02 }}
                                        className="liquid-glass dark:liquid-glass liquid-glass rounded-[2rem] p-6 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] hover:shadow-[0_12px_40px_rgba(0,0,0,0.08)] transition-all duration-300 relative overflow-hidden group"
                                    >
                                        <div className="absolute -right-6 -top-6 opacity-40 group-hover:opacity-100 transition-opacity duration-500 blur-2xl">
                                            <div className={`w-32 h-32 rounded-full ${stat.bg}`}></div>
                                        </div>
                                        <div className={`w-14 h-14 ${stat.bg} rounded-[1.25rem] flex items-center justify-center mb-6 border ${stat.border} shadow-inner relative z-10`}>
                                            <Icon className={`w-6 h-6 ${stat.color}`} />
                                        </div>
                                        <div className="relative z-10">
                                            <p className="text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight mb-1">{stat.value}</p>
                                            <p className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{stat.label}</p>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>

                        {/* AI Insights Section */}
                        {aiInsightsLoading ? (
                            <div className="grid lg:grid-cols-2 gap-6">
                                <div className="liquid-glass dark:liquid-glass rounded-[2rem] p-6 theme-border shadow-sm animate-pulse">
                                    <div className="h-5 w-32 bg-purple-200 dark:bg-purple-800 rounded mb-4" />
                                    <div className="h-4 w-full bg-purple-100 dark:bg-purple-900 rounded mb-2" />
                                    <div className="h-4 w-3/4 bg-purple-100 dark:bg-purple-900 rounded" />
                                </div>
                                <div className="liquid-glass dark:liquid-glass rounded-[2rem] p-6 theme-border shadow-sm animate-pulse">
                                    <div className="h-5 w-32 bg-amber-200 dark:bg-amber-800 rounded mb-4" />
                                    <div className="h-4 w-full bg-amber-100 dark:bg-amber-900 rounded mb-2" />
                                    <div className="h-4 w-2/3 bg-amber-100 dark:bg-amber-900 rounded" />
                                </div>
                            </div>
                        ) : aiInsights ? (
                            <motion.div
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.15 }}
                                className="grid lg:grid-cols-2 gap-6"
                            >
                                {/* AI Recommendation Card */}
                                <div className="liquid-glass dark:liquid-glass rounded-[2rem] p-6 border border-purple-100 dark:border-purple-800/50 shadow-[0_8px_30px_rgba(168,85,247,0.08)] dark:shadow-[0_8px_30px_rgba(168,85,247,0.15)] relative overflow-hidden group hover:shadow-[0_12px_40px_rgba(168,85,247,0.12)] transition-all duration-300">
                                    <div className="absolute -right-12 -top-12 w-48 h-48 bg-purple-200/30 dark:bg-purple-700/15 rounded-full blur-3xl pointer-events-none group-hover:scale-110 transition-transform" />
                                    <div className="relative z-10">
                                        <div className="flex items-center gap-2 mb-4">
                                            <div className="p-2 bg-gradient-to-br from-purple-100 to-fuchsia-100 dark:from-purple-900/40 dark:to-fuchsia-900/40 rounded-xl border border-purple-200 dark:border-purple-700">
                                                <Sparkles className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                                            </div>
                                            <span className="text-xs font-black uppercase tracking-wider text-purple-600 dark:text-purple-400">AI Recommendation</span>
                                        </div>
                                        <h3 className="text-xl font-black text-slate-800 dark:text-slate-100 mb-2">{aiInsights.recommendation?.title}</h3>
                                        <p className="text-sm font-medium text-slate-600 dark:text-slate-400 leading-relaxed mb-4">{aiInsights.recommendation?.description}</p>
                                        {aiInsights.strengths?.length > 0 && (
                                            <div className="flex flex-wrap gap-2">
                                                {aiInsights.strengths.map((s, i) => (
                                                    <span key={i} className="text-xs font-bold px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-800/50">
                                                        ✦ {s}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* AI Motivation Card */}
                                <div className="liquid-glass dark:liquid-glass rounded-[2rem] p-6 border border-amber-100 dark:border-amber-800/50 shadow-[0_8px_30px_rgba(245,158,11,0.08)] dark:shadow-[0_8px_30px_rgba(245,158,11,0.15)] relative overflow-hidden group hover:shadow-[0_12px_40px_rgba(245,158,11,0.12)] transition-all duration-300">
                                    <div className="absolute -right-12 -top-12 w-48 h-48 bg-amber-200/30 dark:bg-amber-700/15 rounded-full blur-3xl pointer-events-none group-hover:scale-110 transition-transform" />
                                    <div className="relative z-10">
                                        <div className="flex items-center gap-2 mb-4">
                                            <div className="p-2 bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-900/40 dark:to-orange-900/40 rounded-xl border border-amber-200 dark:border-amber-700">
                                                <Lightbulb className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                                            </div>
                                            <span className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">AI Motivation</span>
                                        </div>
                                        <p className="text-lg font-bold text-slate-800 dark:text-slate-100 leading-relaxed mb-4 italic">"{aiInsights.motivation}"</p>
                                        {aiInsights.improvements?.length > 0 && (
                                            <div className="flex flex-wrap gap-2">
                                                {aiInsights.improvements.map((imp, i) => (
                                                    <span key={i} className="text-xs font-bold px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-800/50">
                                                        ↗ {imp}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </motion.div>
                        ) : null}

                        {/* Charts Grid */}
                        <div className="grid lg:grid-cols-2 gap-8 items-start mt-4">
                            {/* Messages Per Day Chart */}
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.2 }}
                                className="w-full liquid-glass dark:liquid-glass liquid-glass rounded-[2.5rem] p-5 sm:p-8 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] relative overflow-hidden"
                            >
                                <div className="absolute top-0 right-0 w-64 h-64 bg-purple-200/20 dark:liquid-glass rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
                                <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-8 flex items-center gap-3 relative z-10">
                                    <div className="p-2 bg-purple-50 dark:liquid-glass rounded-xl border border-purple-100 dark:border-purple-800">
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-purple-600"><path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-3 3" /></svg>
                                    </div>
                                    Activity Stream
                                </h2>
                                <div className="h-[300px] w-full relative z-10">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={analytics.dailyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                            <defs>
                                                <linearGradient id="colorMsg" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3} />
                                                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 13, fontWeight: 600 }} dy={10} />
                                            <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 13, fontWeight: 600 }} dx={-10} />
                                            <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#cbd5e1', strokeWidth: 1, strokeDasharray: '4 4' }} />
                                            <Area type="monotone" dataKey="messages" stroke="#a855f7" strokeWidth={4} fill="url(#colorMsg)" activeDot={{ r: 8, strokeWidth: 0, fill: '#a855f7' }} />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            </motion.div>

                            {/* Top Topics Chart */}
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.3 }}
                                className="w-full liquid-glass dark:liquid-glass liquid-glass rounded-[2.5rem] p-5 sm:p-8 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] relative overflow-hidden"
                            >
                                <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-200/20 dark:bg-emerald-900/20 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
                                <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-8 flex items-center gap-3 relative z-10">
                                    <div className="p-2 bg-emerald-50 dark:bg-emerald-900/30 rounded-xl border border-emerald-100 dark:border-emerald-800">
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-500"><path d="M12 2v20" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
                                    </div>
                                    Focus Areas
                                </h2>
                                <div className="h-[300px] w-full relative z-10">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={analytics.topTopics} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
                                            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                                            <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12, fontWeight: 600 }} />
                                            <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 12, fontWeight: 700 }} width={120} />
                                            <Tooltip cursor={{ fill: '#f8fafc' }} content={<CustomTooltip />} />
                                            <Bar dataKey="value" fill="#10b981" radius={[0, 8, 8, 0]} maxBarSize={32}>
                                                {/* Optional: Add gradient fill via defs if you prefer over solid green, handled via CSS/SVG defs here for simplicity */}
                                                <LabelList dataKey="value" position="right" style={{ fill: '#475569', fontSize: 13, fontWeight: 700 }} />
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </motion.div>
                        </div>

                        {/* ──────────── PEER INSIGHTS SECTION ──────────── */}
                        <div className="flex flex-col gap-10 mt-12 liquid-glass dark:liquid-glass liquid-glass rounded-[3rem] p-6 md:p-10 theme-border">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-500/30 border border-indigo-400">
                                        <Users className="w-7 h-7 text-white" />
                                    </div>
                                    <div>
                                        <h2 className="text-3xl font-black tracking-tight text-slate-800 dark:text-slate-100 mb-1">Peer Benchmarking</h2>
                                        <p className="text-base text-slate-500 dark:text-slate-400 font-bold">See how your learning habits stack up against the community.</p>
                                    </div>
                                </div>
                            </div>

                            {isPeerLoading ? (
                                <div className="flex flex-col items-center justify-center py-16">
                                    <Loader2 className="w-10 h-10 text-indigo-500 animate-spin mb-4" />
                                    <p className="text-slate-500 font-bold">Gathering peer data...</p>
                                </div>
                            ) : peerData ? (
                                <>
                                    {/* Benchmarking Cards Row */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        {/* Percentile Card */}
                                        <motion.div
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 0.1 }}
                                            whileHover={{ y: -5, scale: 1.02 }}
                                            className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-[2rem] p-8 border border-white/20 shadow-xl shadow-indigo-500/20 relative overflow-hidden group"
                                        >
                                            <div className="absolute -bottom-10 -right-10 opacity-20 group-hover:opacity-40 transition-opacity duration-500 mix-blend-overlay">
                                                <Trophy className="w-48 h-48 text-white" />
                                            </div>
                                            <div className="w-12 h-12 liquid-glass liquid-glass rounded-2xl flex items-center justify-center mb-6 border border-white/30 shadow-inner relative z-10">
                                                <TrendingUp className="w-6 h-6 text-white" />
                                            </div>
                                            <div className="relative z-10">
                                                <p className="text-5xl font-black text-white tracking-tight mb-2">Top {Math.max(100 - peerData.percentile, 1)}%</p>
                                                <p className="text-sm font-bold text-indigo-100 opacity-90">Ranked by overall activity and consistency</p>
                                            </div>
                                        </motion.div>

                                        {/* My Streak Card */}
                                        <motion.div
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 0.2 }}
                                            whileHover={{ y: -5, scale: 1.02 }}
                                            className="bg-gradient-to-br from-amber-400 to-orange-500 rounded-[2rem] p-8 border border-white/20 shadow-xl shadow-orange-500/20 relative overflow-hidden group"
                                        >
                                            <div className="absolute -bottom-10 -right-10 opacity-20 group-hover:opacity-40 transition-opacity duration-500 mix-blend-overlay">
                                                <Flame className="w-48 h-48 text-white" />
                                            </div>
                                            <div className="w-12 h-12 liquid-glass liquid-glass rounded-2xl flex items-center justify-center mb-6 border border-white/30 shadow-inner relative z-10">
                                                <Zap className="w-6 h-6 text-white" />
                                            </div>
                                            <div className="relative z-10">
                                                <p className="text-5xl font-black text-white tracking-tight mb-2">{peerData.myStreak} <span className="text-3xl opacity-80">🔥</span></p>
                                                <p className="text-sm font-bold text-orange-100 opacity-90">Your currently active study streak</p>
                                            </div>
                                        </motion.div>

                                        {/* Community Size Card */}
                                        <motion.div
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 0.3 }}
                                            whileHover={{ y: -5, scale: 1.02 }}
                                            className="bg-gradient-to-br from-emerald-400 to-teal-500 rounded-[2rem] p-8 border border-white/20 shadow-xl shadow-teal-500/20 relative overflow-hidden group"
                                        >
                                            <div className="absolute -bottom-10 -right-10 opacity-20 group-hover:opacity-40 transition-opacity duration-500 mix-blend-overlay">
                                                <Users className="w-48 h-48 text-white" />
                                            </div>
                                            <div className="w-12 h-12 liquid-glass liquid-glass rounded-2xl flex items-center justify-center mb-6 border border-white/30 shadow-inner relative z-10">
                                                <Users className="w-6 h-6 text-white" />
                                            </div>
                                            <div className="relative z-10">
                                                <p className="text-5xl font-black text-white tracking-tight mb-2">{peerData.totalUsers}</p>
                                                <p className="text-sm font-bold text-teal-100 opacity-90">Total active learners in the network</p>
                                            </div>
                                        </motion.div>
                                    </div>

                                    {/* Radar Chart + Leaderboard Grid */}
                                    <div className="grid lg:grid-cols-2 gap-8 items-start mt-4">
                                        {/* Skill Radar Chart */}
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.95 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            transition={{ delay: 0.4 }}
                                            className="w-full liquid-glass dark:liquid-glass liquid-glass rounded-[2.5rem] p-5 sm:p-8 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] relative overflow-hidden h-[450px] flex flex-col"
                                        >
                                            <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-2 flex items-center gap-3">
                                                <div className="p-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl border border-indigo-100 dark:border-indigo-800">
                                                    <Target className="w-5 h-5 text-indigo-500" />
                                                </div>
                                                Knowledge Graph
                                            </h3>
                                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4 font-bold">Mapping your proficiencies against the network baseline</p>
                                            {peerData.radarData?.length > 0 ? (
                                                <div className="flex-1 w-full mx-auto relative -mt-4">
                                                    <ResponsiveContainer width="100%" height="100%">
                                                        <RadarChart data={peerData.radarData} cx="50%" cy="50%" outerRadius="70%">
                                                            <PolarGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                                                            <PolarAngleAxis dataKey="subject" tick={{ fill: '#475569', fontSize: 13, fontWeight: 700 }} />
                                                            <PolarRadiusAxis tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickCount={5} />
                                                            <Radar name="You" dataKey="user" stroke="#8b5cf6" fill="url(#colorYou)" fillOpacity={1} strokeWidth={3} />
                                                            <Radar name="Community Avg" dataKey="community" stroke="#10b981" fill="url(#colorCommunity)" fillOpacity={1} strokeWidth={2} strokeDasharray="5 5" />
                                                            <Legend wrapperStyle={{ fontSize: 13, fontWeight: 700, paddingTop: '10px' }} />
                                                            <Tooltip content={<CustomTooltip />} />
                                                            <defs>
                                                                <linearGradient id="colorYou" x1="0" y1="0" x2="0" y2="1">
                                                                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4} />
                                                                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.1} />
                                                                </linearGradient>
                                                                <linearGradient id="colorCommunity" x1="0" y1="0" x2="0" y2="1">
                                                                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                                                                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.05} />
                                                                </linearGradient>
                                                            </defs>
                                                        </RadarChart>
                                                    </ResponsiveContainer>
                                                </div>
                                            ) : (
                                                <div className="flex-1 flex items-center justify-center text-slate-400 font-bold border-2 border-dashed border-black/10 dark:border-white/10 rounded-2xl m-4">
                                                    <p>Gathering more intel... Keep chatting!</p>
                                                </div>
                                            )}
                                        </motion.div>

                                        {/* Study Streak Leaderboard */}
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.95 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            transition={{ delay: 0.5 }}
                                            className="w-full liquid-glass dark:liquid-glass liquid-glass rounded-[2.5rem] p-5 sm:p-8 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] relative overflow-hidden h-[450px] flex flex-col"
                                        >
                                            <div className="absolute top-0 right-0 w-64 h-64 bg-amber-200/20 dark:bg-amber-900/20 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
                                            <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-2 flex items-center gap-3 relative z-10">
                                                <div className="p-2 bg-amber-50 dark:bg-amber-900/30 rounded-xl border border-amber-100 dark:border-amber-800">
                                                    <Crown className="w-5 h-5 text-amber-500" />
                                                </div>
                                                Global Leaderboard
                                            </h3>
                                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 font-bold relative z-10">Top learners by uninterrupted study days</p>
                                            {peerData.leaderboard?.length > 0 ? (
                                                <div className="flex flex-col gap-3 overflow-y-auto slim-scrollbar pr-2 relative z-10">
                                                    {peerData.leaderboard.map((entry, i) => {
                                                        const isMe = entry.isCurrentUser;
                                                        const rankGradients = [
                                                            'bg-gradient-to-r from-amber-400 to-yellow-500 text-white shadow-md shadow-amber-500/20 border-transparent', // 1st
                                                            'bg-gradient-to-r from-slate-300 to-slate-400 text-slate-800 shadow-md shadow-slate-400/20 border-transparent', // 2nd
                                                            'bg-gradient-to-r from-orange-400 to-amber-600 text-white shadow-md shadow-orange-500/20 border-transparent',  // 3rd
                                                        ];
                                                        return (
                                                            <motion.div
                                                                key={i}
                                                                initial={{ opacity: 0, x: -20 }}
                                                                animate={{ opacity: 1, x: 0 }}
                                                                transition={{ delay: i * 0.05 + 0.5 }}
                                                                whileHover={{ scale: 1.02, x: 5 }}
                                                                className={`flex items-center gap-4 p-4 rounded-2xl border-2 transition-all cursor-default ${isMe
                                                                    ? 'bg-indigo-50/80 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800 shadow-sm'
                                                                    : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-slate-200 dark:hover:border-slate-600'
                                                                    }`}
                                                            >
                                                                <div className={`w-10 h-10 rounded-[14px] flex items-center justify-center text-sm font-black border-2 ${i < 3 ? rankGradients[i] : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700'}`}>
                                                                    {entry.rank}
                                                                </div>
                                                                <div className="flex-1 min-w-0">
                                                                    <p className={`text-base font-black truncate flex items-center gap-2 ${isMe ? 'text-indigo-700 dark:text-indigo-400' : 'text-slate-800 dark:text-slate-200'}`}>
                                                                        {entry.name}
                                                                        {isMe && <span className="text-[10px] bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded-full uppercase tracking-wider font-black">You</span>}
                                                                    </p>
                                                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-0.5">{entry.totalMessages} interactions</p>
                                                                </div>
                                                                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 rounded-xl theme-border">
                                                                    <Flame className={`w-4 h-4 ${entry.streak > 0 ? 'text-orange-500' : 'text-slate-300'}`} />
                                                                    <span className={`text-base font-black tabular-nums ${isMe ? 'text-indigo-700 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-300'}`}>{entry.streak}</span>
                                                                </div>
                                                            </motion.div>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <div className="flex-1 flex items-center justify-center text-slate-400 dark:text-slate-500 font-bold border-2 border-dashed border-black/10 dark:border-white/10 rounded-2xl m-4">
                                                    <p>Leaderboard is currently empty.</p>
                                                </div>
                                            )}
                                        </motion.div>
                                    </div>

                                    {/* Learning Path Comparison */}
                                    <motion.div
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.6 }}
                                        className="w-full liquid-glass dark:liquid-glass liquid-glass rounded-[2.5rem] p-5 sm:p-8 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] relative overflow-hidden mt-4"
                                    >
                                        <div className="absolute top-0 right-1/2 w-64 h-64 bg-fuchsia-200/20 dark:bg-fuchsia-900/20 rounded-full blur-3xl pointer-events-none -mt-20 translate-x-1/2" />
                                        <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-2 flex items-center gap-3 relative z-10">
                                            <div className="p-2 bg-fuchsia-50 rounded-xl border border-fuchsia-100">
                                                <BookOpen className="w-5 h-5 text-fuchsia-500" />
                                            </div>
                                            Curriculum Alignment
                                        </h3>
                                        <p className="text-sm text-slate-500 dark:text-slate-400 mb-8 font-bold relative z-10">Compare your intensive subjects against network trends</p>

                                        <div className="grid md:grid-cols-2 gap-12 relative z-10">
                                            {/* Your Learning Path */}
                                            <div className="bg-slate-50/50 dark:liquid-glass rounded-[2rem] p-6 theme-border relative">
                                                <h4 className="text-base font-black text-slate-800 dark:text-slate-200 mb-6 flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600">
                                                        <Target className="w-4 h-4" />
                                                    </div>
                                                    Your Core Competencies
                                                </h4>
                                                {peerData.myTopics?.length > 0 ? (
                                                    <div className="flex flex-col gap-5">
                                                        {peerData.myTopics.map((topic, i) => {
                                                            const maxVal = Math.max(...peerData.myTopics.map(t => t.value), 1);
                                                            const pct = Math.round((topic.value / maxVal) * 100);
                                                            return (
                                                                <div key={i} className="flex flex-col gap-2">
                                                                    <div className="flex items-center justify-between">
                                                                        <span className="text-sm font-black text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                                                            <span className="text-slate-300 font-bold">{i + 1}.</span> {topic.name}
                                                                        </span>
                                                                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 px-2 py-1 rounded-md theme-border shadow-sm">{topic.value} msgs</span>
                                                                    </div>
                                                                    <div className="w-full h-3.5 bg-slate-200/60 dark:bg-slate-700/60 rounded-full overflow-hidden shadow-inner">
                                                                        <motion.div
                                                                            initial={{ width: 0 }}
                                                                            animate={{ width: `${pct}%` }}
                                                                            transition={{ duration: 1, delay: i * 0.1 + 0.8, type: "spring", stiffness: 50 }}
                                                                            className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full relative"
                                                                        >
                                                                            <div className="absolute inset-0 liquid-glass w-1/2 -skew-x-12 translate-x-[-150%] animate-[shimmer_2s_infinite]"></div>
                                                                        </motion.div>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                ) : (
                                                    <div className="text-center py-10 bg-white dark:bg-slate-800 rounded-xl border border-dashed border-black/10 dark:border-white/10">
                                                        <p className="text-sm font-bold text-slate-400">Interact more to build your profile.</p>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Community Learning Path */}
                                            <div className="bg-slate-50/50 dark:liquid-glass rounded-[2rem] p-6 theme-border relative">
                                                <h4 className="text-base font-black text-slate-800 dark:text-slate-200 mb-6 flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-lg bg-teal-100 flex items-center justify-center text-teal-600">
                                                        <Users className="w-4 h-4" />
                                                    </div>
                                                    Network Focus Areas
                                                </h4>
                                                {peerData.communityPath?.length > 0 ? (
                                                    <div className="flex flex-col gap-5">
                                                        {peerData.communityPath.map((topic, i) => {
                                                            const maxVal = Math.max(...peerData.communityPath.map(t => t.value), 1);
                                                            const pct = Math.round((topic.value / maxVal) * 100);
                                                            return (
                                                                <div key={i} className="flex flex-col gap-2">
                                                                    <div className="flex items-center justify-between">
                                                                        <span className="text-sm font-black text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                                                            <span className="text-slate-300 font-bold">{i + 1}.</span> {topic.name}
                                                                        </span>
                                                                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 px-2 py-1 rounded-md theme-border shadow-sm">Avg {topic.value}</span>
                                                                    </div>
                                                                    <div className="w-full h-3.5 bg-slate-200/60 dark:bg-slate-700/60 rounded-full overflow-hidden shadow-inner">
                                                                        <motion.div
                                                                            initial={{ width: 0 }}
                                                                            animate={{ width: `${pct}%` }}
                                                                            transition={{ duration: 1, delay: i * 0.1 + 0.8, type: "spring", stiffness: 50 }}
                                                                            className="h-full bg-gradient-to-r from-teal-400 to-emerald-500 rounded-full relative"
                                                                        >
                                                                            <div className="absolute inset-0 liquid-glass w-1/2 -skew-x-12 translate-x-[-150%] animate-[shimmer_2s_infinite]"></div>
                                                                        </motion.div>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                ) : (
                                                    <div className="text-center py-10 bg-white dark:bg-slate-800 rounded-xl border border-dashed border-black/10 dark:border-white/10">
                                                        <p className="text-sm font-bold text-slate-400">Waiting for community aggregated data.</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </motion.div>
                                </>
                            ) : (
                                <div className="liquid-glass dark:liquid-glass liquid-glass rounded-[2.5rem] p-12 theme-border shadow-xl text-center flex flex-col items-center">
                                    <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mb-6 theme-border">
                                        <Users className="w-10 h-10 text-slate-400 dark:text-slate-500" />
                                    </div>
                                    <h3 className="text-xl font-black text-slate-800 dark:text-slate-200 mb-2">Awaiting Community Sync</h3>
                                    <p className="text-slate-500 dark:text-slate-400 font-medium max-w-sm">Peer analytics data needs a bit more network activity to generate meaningful insights. Check back soon!</p>
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center py-32 liquid-glass dark:liquid-glass liquid-glass rounded-[3rem] border-2 border-dashed border-black/10 dark:border-white/10 shadow-sm mt-8">
                        <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-3xl flex items-center justify-center mb-6">
                            <TrendingUp className="w-10 h-10 text-slate-300 dark:text-slate-600" />
                        </div>
                        <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-2">Your Dashboard is Empty</h3>
                        <p className="text-slate-500 dark:text-slate-400 font-bold mb-6">Start a conversation to begin generating intelligence reports.</p>
                    </motion.div>
                )}
            </motion.div>
        </div>
    );
}
