import React, { useState, useEffect } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion } from 'framer-motion';
import { ArrowLeft, Share2, Loader2 } from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import { resolveApiUrl } from '../utils/apiBaseUrl';
import { useSmartBackNavigation } from '../hooks/useSmartBackNavigation';

export default function SharedChat() {
    const { token } = useParams();
    const navigate = useNavigate();
    const { goBackOrFallback } = useSmartBackNavigation('/');
    const [chat, setChat] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const controller = new AbortController();

        fetch(resolveApiUrl(`/api/ai/shared/${encodeURIComponent(token)}`), { signal: controller.signal })
            .then(res => {
                if (!res.ok) throw new Error('Chat not found');
                return res.json();
            })
            .then(data => setChat(data.chat))
            .catch(err => {
                if (err.name !== 'AbortError') setError(err.message);
            })
            .finally(() => setLoading(false));

        return () => controller.abort();
    }, [token]);

    if (loading) {
        return (
            <div className="h-screen w-screen bg-white dark:bg-slate-950 flex items-center justify-center transition-colors duration-500">
                <Loader2 className="w-8 h-8 text-purple-500 animate-spin" />
            </div>
        );
    }

    if (error || !chat) {
        return (
            <div className="h-screen w-screen bg-white dark:bg-slate-950 flex flex-col items-center justify-center gap-4 transition-colors duration-500">
                <Share2 className="w-10 h-10 text-slate-300 dark:text-slate-600" />
                <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">Shared Chat Not Found</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">This link may have expired or doesn't exist.</p>
                <button onClick={() => goBackOrFallback('/')} className="mt-4 px-5 py-2 bg-purple-600 text-white rounded-full text-sm font-semibold hover:bg-purple-700 transition-colors">
                    Go Back
                </button>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="h-screen w-screen bg-[#fafafa] dark:bg-slate-950 flex flex-col transition-colors duration-500 will-change-transform"
        >
            {/* Header */}
            <header className="h-16 px-6 flex items-center justify-between theme-border-b bg-white dark:bg-slate-900 shrink-0">
                <div className="flex items-center gap-3">
                    <button onClick={() => goBackOrFallback('/')} className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <h1 className="text-base font-bold text-slate-800 dark:text-slate-100">{chat.title}</h1>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">Shared session · Read-only</p>
                    </div>
                </div>
                <span className="px-3 py-1 rounded-full text-[10px] uppercase font-bold bg-blue-100 dark:liquid-glass text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50">Shared</span>
            </header>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 flex flex-col gap-5 max-w-3xl mx-auto w-full">
                {chat.messages?.map((msg) => (
                    <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'} will-change-transform`}
                    >
                        {msg.role === 'mentor' && (
                            <div className="w-8 h-8 rounded-full bg-purple-100 border border-purple-200 flex items-center justify-center shrink-0 mt-1 text-xs font-bold text-purple-600">AI</div>
                        )}
                        <div className={`px-5 py-3.5 rounded-2xl text-[15px] leading-relaxed max-w-[80%] ${msg.role === 'user'
                            ? 'bg-purple-600 text-white rounded-tr-sm shadow-md'
                            : 'bg-white dark:bg-slate-800 theme-border text-slate-700 dark:text-slate-200 rounded-tl-sm shadow-sm'
                            }`}>
                            <p className="whitespace-pre-wrap">{msg.content}</p>
                        </div>
                    </motion.div>
                ))}
            </div>

            <div className="p-4 bg-white dark:bg-slate-900 theme-border-t text-center">
                <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">This is a shared read-only view. <button onClick={() => navigate('/ai-mentor')} className="text-purple-600 dark:text-purple-400 hover:underline font-semibold">Start your own chat →</button></p>
            </div>
        </motion.div>
    );
}
