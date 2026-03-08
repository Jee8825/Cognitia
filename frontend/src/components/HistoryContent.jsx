import { fetchWithAuth } from '../utils/fetchWithAuth';
import React, { useState, useEffect } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, MessageSquare, StickyNote, ArrowRight, Clock, Loader2, Sparkles, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const containerVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
};

const itemVariants = {
    hidden: { opacity: 0, y: 30, scale: 0.98 },
    show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 300, damping: 24 } }
};

export default function HistoryContent() {
    const navigate = useNavigate();
    const [chats, setChats] = useState([]);
    const [notes, setNotes] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        Promise.all([
            fetchWithAuth('/api/ai/chats').then(r => r.json()),
            fetchWithAuth('/api/ai/notes').then(r => r.json())
        ]).then(([chatData, noteData]) => {
            setChats(chatData.chats || []);
            setNotes(noteData.notes || []);
        }).catch(err => console.error("Failed to fetch history:", err))
            .finally(() => setIsLoading(false));
    }, []);

    const recentDoings = chats.slice(0, 5).map((chat, i) => ({
        id: chat.id,
        title: chat.title || 'Untitled conversation',
        time: chat.timestamp ? formatTimestamp(chat.timestamp) : '',
        color: ['text-blue-500', 'text-emerald-500', 'text-purple-500', 'text-rose-500', 'text-amber-500'][i % 5],
        dotColor: ['bg-blue-400', 'bg-emerald-400', 'bg-purple-400', 'bg-rose-400', 'bg-amber-400'][i % 5]
    }));

    function formatTimestamp(ts) {
        return new Date(ts).toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
        });
    }

    if (isLoading) {
        return (
            <div className="flex-1 h-full flex items-center justify-center bg-[#FAFAFA] dark:bg-slate-950 relative transition-colors duration-500">
                <div className="absolute top-[20%] left-[30%] w-[40%] h-[40%] bg-purple-300/20 dark:liquid-glass rounded-full blur-3xl pointer-events-none"></div>
                <div className="flex flex-col items-center gap-6 relative z-10">
                    <div className="relative">
                        <div className="absolute inset-0 bg-blue-500 rounded-full blur-xl opacity-30 animate-pulse"></div>
                        <div className="w-20 h-20 liquid-glass dark:liquid-glass liquid-glass rounded-3xl shadow-2xl flex items-center justify-center theme-border relative z-10">
                            <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
                        </div>
                    </div>
                    <div className="text-center">
                        <p className="text-2xl font-black text-slate-800 dark:text-slate-100 bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400">Gathering History...</p>
                        <p className="text-slate-500 dark:text-slate-400 font-medium mt-2">Retrieving your past learning sessions</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 h-full overflow-y-auto px-4 md:px-8 pb-12 slim-scrollbar min-h-0 relative bg-[#FAFAFA] dark:bg-slate-950 z-50 transition-colors duration-500">
            {/* Ambient Backgrounds */}
            <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-300/20 dark:liquid-glass rounded-full blur-3xl pointer-events-none -z-10"></div>
            <div className="absolute bottom-[20%] right-[-10%] w-[40%] h-[40%] bg-purple-300/20 dark:liquid-glass rounded-full blur-3xl pointer-events-none -z-10"></div>

            <div className="max-w-7xl mx-auto pt-10 flex flex-col gap-10 h-full relative z-10">
                {/* Header */}
                <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col mb-2 items-start">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-100 dark:liquid-glass text-blue-700 dark:text-blue-300 text-xs font-bold uppercase tracking-wider mb-4 border border-blue-200 dark:border-blue-800/50 shadow-sm">
                        <Clock className="w-3.5 h-3.5" /> Timeline Archive
                    </div>
                    <h2 className="text-4xl md:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-slate-900 via-blue-900 to-slate-900 dark:from-slate-100 dark:via-blue-300 dark:to-slate-100 mb-4 pb-2">
                        Your Learning History
                    </h2>
                    <p className="text-slate-500 dark:text-slate-400 font-medium max-w-2xl text-lg">
                        Review your past conversations, revisit complex topics, and review your collected insights over time.
                    </p>
                </motion.div>

                <motion.div variants={containerVariants} initial="hidden" animate="show" className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 min-h-0 pb-8">

                    {/* Column 1: Recent Activity */}
                    <motion.div variants={itemVariants} className="liquid-glass dark:liquid-glass liquid-glass theme-border rounded-[2.5rem] p-8 flex flex-col shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] h-[600px] xl:h-[700px] overflow-hidden group hover:shadow-[0_20px_40px_rgb(59,130,246,0.15)] dark:hover:shadow-[0_20px_40px_rgba(59,130,246,0.1)] transition-all duration-300 relative will-change-transform contain-paint">
                        {/* Decorative Background Glow */}
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-400/10 rounded-full blur-2xl group-hover:bg-blue-400/20 transition-colors pointer-events-none -mr-10 -mt-10" />

                        <div className="flex items-center gap-4 mb-8 shrink-0 relative z-10 theme-border-b pb-4">
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 shadow-xl shadow-blue-500/20 flex items-center justify-center">
                                <Activity className="w-7 h-7 text-white" />
                            </div>
                            <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">Recent Activity</h3>
                        </div>

                        <div className="flex-1 overflow-y-auto slim-scrollbar pr-3 flex flex-col gap-5 relative z-10">
                            {recentDoings.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full opacity-50">
                                    <Activity className="w-12 h-12 text-slate-300 mb-4" />
                                    <p className="text-base font-bold text-slate-400 dark:text-slate-500 italic text-center">No recent activity.</p>
                                </div>
                            ) : recentDoings.map((item, index) => (
                                <motion.div
                                    whileHover={{ x: 4 }}
                                    key={item.id}
                                    className="relative pl-8 pb-6 last:pb-0 will-change-transform"
                                >
                                    {index !== recentDoings.length - 1 && (
                                        <div className="absolute left-[15px] top-8 bottom-[-8px] w-0.5 bg-gradient-to-b from-slate-200 dark:from-slate-700 to-transparent"></div>
                                    )}
                                    <div className="absolute left-0 top-2 w-[30px] h-[30px] rounded-full bg-white dark:bg-slate-800 border-4 border-slate-50 dark:border-slate-900 flex items-center justify-center z-10 shadow-sm">
                                        <div className={`w-3 h-3 rounded-full ${item.dotColor} shadow-inner`}></div>
                                    </div>
                                    <div
                                        onClick={() => navigate('/ai-mentor', { state: { loadChat: chats.find(c => c.id === item.id) } })}
                                        className="bg-white dark:bg-slate-800 theme-border rounded-[1.5rem] p-5 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-lg hover:shadow-blue-500/10 transition-all cursor-pointer group/card"
                                    >
                                        <h4 className="text-base font-bold text-slate-800 dark:text-slate-100 leading-snug group-hover/card:text-blue-700 dark:group-hover/card:text-blue-400 transition-colors mb-2 pr-4">{item.title}</h4>
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 rounded-md theme-border w-fit">
                                                <Clock className="w-3.5 h-3.5" />
                                                <span className="text-[11px] font-bold uppercase tracking-wider">{item.time}</span>
                                            </div>
                                            <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover/card:text-blue-500 dark:group-hover/card:text-blue-400 transition-colors" />
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>

                    {/* Column 2: Saved Chats */}
                    <motion.div variants={itemVariants} className="liquid-glass dark:liquid-glass liquid-glass theme-border rounded-[2.5rem] p-8 flex flex-col shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] h-[600px] xl:h-[700px] overflow-hidden group hover:shadow-[0_20px_40px_rgb(168,85,247,0.15)] dark:hover:shadow-[0_20px_40px_rgba(168,85,247,0.1)] transition-all duration-300 relative will-change-transform contain-paint">
                        {/* Decorative Background Glow */}
                        <div className="absolute top-0 right-0 w-32 h-32 bg-purple-400/10 rounded-full blur-2xl group-hover:bg-purple-400/20 transition-colors pointer-events-none -mr-10 -mt-10" />

                        <div className="flex items-center gap-4 mb-8 shrink-0 relative z-10 theme-border-b pb-4">
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 shadow-xl shadow-purple-500/20 flex items-center justify-center">
                                <MessageSquare className="w-7 h-7 text-white" />
                            </div>
                            <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight flex-1">Saved Chats</h3>
                            <span className="text-sm font-black text-purple-600 dark:text-purple-400 bg-purple-100 dark:liquid-glass px-3 py-1 rounded-full shadow-inner">{chats.length}</span>
                        </div>

                        <div className="flex-1 overflow-y-auto slim-scrollbar pr-3 flex flex-col gap-4 relative z-10">
                            {chats.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full opacity-50">
                                    <MessageSquare className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-4" />
                                    <p className="text-base font-bold text-slate-400 dark:text-slate-500 italic text-center">No saved chats yet.</p>
                                </div>
                            ) : chats.map((chat) => (
                                <motion.div
                                    whileHover={{ y: -2 }}
                                    key={chat.id}
                                    onClick={() => navigate('/ai-mentor', { state: { loadChat: chat } })}
                                    className="bg-white dark:bg-slate-800 theme-border rounded-[1.5rem] p-5 hover:border-purple-300 dark:hover:border-purple-600 shadow-sm hover:shadow-xl hover:shadow-purple-500/10 transition-all cursor-pointer group/item flex flex-col will-change-transform"
                                >
                                    <div className="flex items-start justify-between gap-4 mb-4">
                                        <h4 className="font-bold text-slate-800 dark:text-slate-100 text-base group-hover/item:text-purple-700 dark:group-hover/item:text-purple-400 transition-colors leading-relaxed line-clamp-2">{chat.title}</h4>
                                    </div>
                                    <div className="flex items-center justify-between mt-auto">
                                        <div className="flex items-center gap-2">
                                            <span className="bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 px-2.5 py-1 rounded-md text-[11px] font-bold theme-border uppercase tracking-wider">{chat.messages?.length || 0} MSGs</span>
                                            <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{chat.timestamp ? formatTimestamp(chat.timestamp) : ''}</span>
                                        </div>
                                        <div className="w-8 h-8 rounded-full bg-slate-50 dark:bg-slate-900 flex items-center justify-center shrink-0 group-hover/item:bg-purple-100 dark:group-hover/item:liquid-glass transition-colors theme-border group-hover/item:border-purple-200 dark:group-hover/item:border-purple-700">
                                            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover/item:text-purple-600 dark:group-hover/item:text-purple-400 transition-colors" />
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>

                    {/* Column 3: Saved Notes */}
                    <motion.div variants={itemVariants} className="liquid-glass dark:liquid-glass liquid-glass theme-border rounded-[2.5rem] p-8 flex flex-col shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] h-[600px] xl:h-[700px] overflow-hidden group hover:shadow-[0_20px_40px_rgb(245,158,11,0.15)] dark:hover:shadow-[0_20px_40px_rgba(245,158,11,0.1)] transition-all duration-300 relative will-change-transform contain-paint">
                        {/* Decorative Background Glow */}
                        <div className="absolute top-0 right-0 w-32 h-32 bg-amber-400/10 rounded-full blur-2xl group-hover:bg-amber-400/20 transition-colors pointer-events-none -mr-10 -mt-10" />

                        <div className="flex items-center gap-4 mb-8 shrink-0 relative z-10 theme-border-b pb-4">
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 shadow-xl shadow-amber-500/20 flex items-center justify-center">
                                <StickyNote className="w-7 h-7 text-white" />
                            </div>
                            <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight flex-1">Saved Notes</h3>
                            <span className="text-sm font-black text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/40 px-3 py-1 rounded-full shadow-inner">{notes.length}</span>
                        </div>

                        <div className="flex-1 overflow-y-auto slim-scrollbar pr-3 flex flex-col gap-4 relative z-10">
                            {notes.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full opacity-50">
                                    <StickyNote className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-4" />
                                    <p className="text-base font-bold text-slate-400 dark:text-slate-500 italic text-center">No saved notes yet.</p>
                                </div>
                            ) : notes.map((note) => (
                                <motion.div
                                    whileHover={{ y: -2 }}
                                    key={note.id}
                                    className="w-full shrink-0 p-6 rounded-[1.5rem] bg-white dark:bg-slate-800 theme-border hover:border-amber-300 dark:hover:border-amber-600 hover:shadow-xl hover:shadow-amber-500/10 transition-all cursor-pointer group/note flex flex-col will-change-transform"
                                >
                                    <h4 className="font-black text-slate-800 dark:text-slate-100 text-base mb-3 group-hover/note:text-amber-600 dark:group-hover/note:text-amber-400 transition-colors leading-snug">{note.title || 'Untitled Note'}</h4>

                                    <div className="bg-amber-50/50 dark:bg-amber-900/10 p-4 rounded-xl border border-amber-100/50 dark:border-amber-800/30 mb-4 relative overflow-hidden">
                                        <div className="absolute top-0 left-0 w-1 h-full bg-amber-200 dark:bg-amber-600"></div>
                                        <p className="text-sm font-medium text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3 pl-2">{note.content}</p>
                                    </div>

                                    <div className="mt-auto flex items-center justify-between">
                                        <span className="text-[11px] font-black text-slate-300 dark:text-slate-600 uppercase tracking-widest">{note.timestamp ? new Date(note.timestamp).toLocaleDateString() : ''}</span>
                                        <Sparkles className="w-4 h-4 text-slate-200 dark:text-slate-700 group-hover/note:text-amber-400 transition-colors" />
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>

                </motion.div>
            </div>
        </div>
    );
}
