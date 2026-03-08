import { fetchWithAuth } from '../utils/fetchWithAuth';
import React, { useState, useEffect, useMemo } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { Users, ArrowBigUp, ArrowBigDown, MessageCircle, Plus, X, Send, Crown, Medal, Award, Tag, ChevronDown, ChevronUp, Loader2, Sparkles, Pencil, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const POSTS_PER_PAGE = 10;

export default function PeerInsightsContent() {
    const [posts, setPosts] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [expandedPost, setExpandedPost] = useState(null);
    const [newPost, setNewPost] = useState({ title: '', content: '', tags: '' });
    const [commentTexts, setCommentTexts] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [fetchError, setFetchError] = useState(null);
    const [visibleCount, setVisibleCount] = useState(POSTS_PER_PAGE);
    const [editingComment, setEditingComment] = useState(null); // { postId, commentId }
    const [editText, setEditText] = useState('');
    const { user } = useAuth();

    // Auto-scroll state
    const [showScrollTop, setShowScrollTop] = useState(false);
    const feedScrollRef = React.useRef(null);

    const fetchPosts = () => {
        setIsLoading(true);
        setFetchError(null);
        fetchWithAuth('/api/ai/peer-posts')
            .then(res => {
                if (!res.ok) throw new Error(`Server returned ${res.status}`);
                return res.json();
            })
            .then(data => { setPosts(data.posts || []); setIsLoading(false); })
            .catch(err => { console.error("Failed to fetch posts:", err); setFetchError(err.message); setIsLoading(false); });
    };

    useEffect(() => {
        let isMounted = true;

        async function loadInitialPosts() {
            try {
                const res = await fetchWithAuth('/api/ai/peer-posts');
                if (!res.ok) throw new Error(`Server returned ${res.status}`);
                const data = await res.json();
                if (!isMounted) return;
                setPosts(data.posts || []);
                setFetchError(null);
            } catch (err) {
                if (!isMounted) return;
                console.error("Failed to fetch posts:", err);
                setFetchError(err.message);
            } finally {
                if (isMounted) setIsLoading(false);
            }
        }

        loadInitialPosts();
        return () => { isMounted = false; };
    }, []);

    const handleCreatePost = async () => {
        if (!newPost.title.trim() || !newPost.content.trim()) return;
        setIsSubmitting(true);
        const tags = newPost.tags.split(',').map(t => t.trim()).filter(Boolean);
        // Optimistic: add post instantly to UI
        const optimisticPost = {
            id: Date.now().toString(),
            title: newPost.title,
            content: newPost.content,
            tags,
            userId: user?.email,
            userName: user?.name || 'You',
            createdAt: new Date().toISOString(),
            ratings: [],
            comments: [],
            avgRating: 0,
            totalRatings: 0
        };
        setPosts(prev => [optimisticPost, ...prev]);
        setNewPost({ title: '', content: '', tags: '' });
        setShowCreateModal(false);
        setIsSubmitting(false);
        try {
            await fetchWithAuth('/api/ai/peer-posts', {
                method: 'POST',
                body: JSON.stringify({ title: newPost.title, content: newPost.content, tags })
            });
            // Silently sync actual data in background
            fetchWithAuth('/api/ai/peer-posts')
                .then(res => res.json())
                .then(data => setPosts(data.posts || []))
                .catch(() => { });
        } catch (err) { console.error("Failed to create post:", err); }
    };

    const handleVote = async (postId, vote) => {
        // Optimistic update
        setPosts(prev => prev.map(p => {
            if (p.id !== postId) return p;
            const existing = p.ratings?.findIndex(r => r.userId === user?.email);
            let newRatings = [...(p.ratings || [])];
            if (existing >= 0) {
                if (newRatings[existing].rating === vote) {
                    newRatings.splice(existing, 1);
                } else {
                    newRatings[existing] = { ...newRatings[existing], rating: vote };
                }
            } else {
                newRatings.push({ userId: user?.email, rating: vote });
            }
            const voteScore = newRatings.reduce((s, r) => s + r.rating, 0);
            return { ...p, ratings: newRatings, avgRating: voteScore, totalRatings: newRatings.length };
        }));
        try {
            await fetchWithAuth(`/api/ai/peer-posts/${postId}/rate`, {
                method: 'POST',
                body: JSON.stringify({ vote })
            });
        } catch (err) { console.error("Failed to vote:", err); fetchPosts(); }
    };

    const handleCommentVote = async (postId, commentId, vote) => {
        // Optimistic update
        setPosts(prev => prev.map(p => {
            if (p.id !== postId) return p;
            const newComments = p.comments.map(c => {
                if (c.id !== commentId) return c;
                let newVotes = [...(c.votes || [])];
                const existing = newVotes.findIndex(v => v.userId === user?.email);
                if (existing >= 0) {
                    if (newVotes[existing].vote === vote) {
                        newVotes.splice(existing, 1);
                    } else {
                        newVotes[existing] = { ...newVotes[existing], vote };
                    }
                } else {
                    newVotes.push({ userId: user?.email, vote });
                }
                return { ...c, votes: newVotes, voteScore: newVotes.reduce((s, v) => s + v.vote, 0) };
            });
            return { ...p, comments: newComments };
        }));
        try {
            await fetchWithAuth(`/api/ai/peer-posts/${postId}/comment/${commentId}/vote`, {
                method: 'POST',
                body: JSON.stringify({ vote })
            });
        } catch (err) { console.error("Failed to vote on comment:", err); fetchPosts(); }
    };

    const handleComment = async (postId) => {
        const text = commentTexts[postId];
        if (!text?.trim()) return;
        // Optimistic: add comment instantly to UI
        const optimisticComment = {
            id: Date.now().toString(),
            userId: user?.email,
            userName: user?.name || 'You',
            text: text.trim(),
            timestamp: new Date().toISOString(),
            votes: [],
            voteScore: 0
        };
        setPosts(prev => prev.map(p => {
            if (p.id !== postId) return p;
            return { ...p, comments: [...(p.comments || []), optimisticComment] };
        }));
        setCommentTexts(prev => ({ ...prev, [postId]: '' }));
        try {
            await fetchWithAuth(`/api/ai/peer-posts/${postId}/comment`, {
                method: 'POST',
                body: JSON.stringify({ comment: text })
            });
            // Silently sync actual data in background
            fetchWithAuth('/api/ai/peer-posts')
                .then(res => res.json())
                .then(data => setPosts(data.posts || []))
                .catch(() => { });
        } catch (err) { console.error("Failed to comment:", err); }
    };

    const handleEditComment = async (postId, commentId) => {
        if (!editText.trim()) return;
        // Optimistic: update comment text instantly
        setPosts(prev => prev.map(p => {
            if (p.id !== postId) return p;
            return {
                ...p,
                comments: p.comments.map(c =>
                    c.id === commentId ? { ...c, text: editText.trim(), edited: true } : c
                )
            };
        }));
        setEditingComment(null);
        const savedText = editText;
        setEditText('');
        try {
            await fetchWithAuth(`/api/ai/peer-posts/${postId}/comment/${commentId}`, {
                method: 'PUT',
                body: JSON.stringify({ text: savedText })
            });
        } catch (err) { console.error("Failed to edit comment:", err); }
    };

    const visiblePosts = useMemo(() => posts.slice(0, visibleCount), [posts, visibleCount]);
    const hasMore = visibleCount < posts.length;

    // Compute top contributors from posts
    const topContributors = useMemo(() => {
        const contributorMap = {};
        posts.forEach(post => {
            if (!contributorMap[post.userId]) {
                contributorMap[post.userId] = { userName: post.userName, postCount: 0, totalVoteScore: 0 };
            }
            contributorMap[post.userId].postCount++;
            contributorMap[post.userId].totalVoteScore += (post.avgRating || 0);
        });
        return Object.entries(contributorMap)
            .map(([uid, data]) => ({
                userId: uid,
                userName: data.userName,
                postCount: data.postCount,
                voteScore: Math.round(data.totalVoteScore)
            }))
            .sort((a, b) => b.voteScore - a.voteScore || b.postCount - a.postCount)
            .slice(0, 3);
    }, [posts]);

    const medalIcons = [Crown, Medal, Award];
    const medalColors = ['text-amber-500', 'text-slate-400', 'text-orange-400'];
    const medalBgs = ['bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/20 border-amber-200 dark:border-amber-800', 'bg-gradient-to-br from-slate-50 to-gray-50 dark:from-slate-800 dark:to-gray-800 border-slate-200 dark:border-slate-700', 'bg-gradient-to-br from-orange-50 to-amber-50 dark:from-orange-900/20 dark:to-amber-900/20 border-orange-200 dark:border-orange-800'];

    // Vote button sub-component for posts
    const PostVoteColumn = ({ post }) => {
        const userVote = post.ratings?.find(r => r.userId === user?.email)?.rating || 0;
        const voteScore = post.ratings?.reduce((s, r) => s + r.rating, 0) || 0;
        return (
            <div className="flex flex-col items-center gap-1.5 shrink-0 mr-5">
                <motion.button
                    whileHover={{ scale: 1.15 }}
                    whileTap={{ scale: 0.9, y: -2 }}
                    onClick={(e) => { e.stopPropagation(); handleVote(post.id, 1); }}
                    className={`w-10 h-10 rounded-[14px] flex items-center justify-center transition-all duration-200 ease-out border-2 ${userVote === 1
                        ? 'bg-purple-50 dark:liquid-glass border-purple-200 dark:border-purple-800 text-purple-600 shadow-[0_4px_12px_rgb(168,85,247,0.2)]'
                        : 'bg-white dark:bg-slate-800 border-transparent text-slate-300 hover:border-purple-100 dark:hover:border-purple-800 hover:bg-purple-50/50 dark:hover:liquid-glass hover:text-purple-500'
                        }`}
                >
                    <ArrowBigUp className={`w-6 h-6 transition-all ${userVote === 1 ? 'fill-purple-500' : ''}`} />
                </motion.button>
                <motion.span
                    key={voteScore}
                    initial={{ scale: 1.3, opacity: 0.5 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className={`text-base font-black tabular-nums min-w-[32px] text-center ${voteScore > 0 ? 'text-purple-600' : voteScore < 0 ? 'text-orange-500' : 'text-slate-400'
                        }`}
                >
                    {voteScore}
                </motion.span>
                <motion.button
                    whileHover={{ scale: 1.15 }}
                    whileTap={{ scale: 0.9, y: 2 }}
                    onClick={(e) => { e.stopPropagation(); handleVote(post.id, -1); }}
                    className={`w-10 h-10 rounded-[14px] flex items-center justify-center transition-all duration-200 ease-out border-2 ${userVote === -1
                        ? 'bg-orange-50 dark:bg-orange-900/30 border-orange-200 dark:border-orange-800 text-orange-600 shadow-[0_4px_12px_rgb(249,115,22,0.15)]'
                        : 'bg-white dark:bg-slate-800 border-transparent text-slate-300 hover:border-orange-100 dark:hover:border-orange-800 hover:bg-orange-50/50 dark:hover:bg-orange-900/30 hover:text-orange-500'
                        }`}
                >
                    <ArrowBigDown className={`w-6 h-6 transition-all ${userVote === -1 ? 'fill-orange-500' : ''}`} />
                </motion.button>
            </div>
        );
    };

    // Vote button sub-component for comments
    const CommentVoteRow = ({ postId, comment }) => {
        const userVote = comment.votes?.find(v => v.userId === user?.email)?.vote || 0;
        const score = comment.voteScore || 0;
        return (
            <div className="flex items-center gap-1 bg-slate-50/80 dark:liquid-glass px-1 py-1 rounded-xl theme-border">
                <motion.button
                    whileHover={{ scale: 1.2 }}
                    whileTap={{ scale: 0.85 }}
                    onClick={() => handleCommentVote(postId, comment.id, 1)}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${userVote === 1 ? 'text-purple-600 bg-purple-100/50' : 'text-slate-400 hover:text-purple-500 hover:bg-white dark:hover:bg-slate-700 border border-transparent hover:border-purple-100 dark:hover:border-purple-800 hover:shadow-sm'
                        }`}
                >
                    <ArrowBigUp className={`w-4 h-4 ${userVote === 1 ? 'fill-purple-500' : ''}`} />
                </motion.button>
                <span className={`text-xs font-black tabular-nums min-w-[20px] text-center ${score > 0 ? 'text-purple-600' : score < 0 ? 'text-orange-500' : 'text-slate-500'
                    }`}>
                    {score}
                </span>
                <motion.button
                    whileHover={{ scale: 1.2 }}
                    whileTap={{ scale: 0.85 }}
                    onClick={() => handleCommentVote(postId, comment.id, -1)}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${userVote === -1 ? 'text-orange-500 bg-orange-100/50' : 'text-slate-400 hover:text-orange-500 hover:bg-white dark:hover:bg-slate-700 border border-transparent hover:border-orange-100 dark:hover:border-orange-800 hover:shadow-sm'
                        }`}
                >
                    <ArrowBigDown className={`w-4 h-4 ${userVote === -1 ? 'fill-orange-500' : ''}`} />
                </motion.button>
            </div>
        );
    };

    const handleFeedScroll = (e) => {
        const { scrollTop } = e.target;
        // Show button if scrolled down more than 300px
        setShowScrollTop(scrollTop > 300);
    };

    // Smooth scroll to top with custom easing
    const scrollToTop = () => {
        if (!feedScrollRef.current) return;

        const container = feedScrollRef.current;
        const startScrollTop = container.scrollTop;
        const targetScrollTop = 0;
        const distance = targetScrollTop - startScrollTop;
        const duration = 800; // ms
        let startTime = null;

        const easeInOutQuint = (t) => {
            return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
        };

        const animation = (currentTime) => {
            if (startTime === null) startTime = currentTime;
            const timeElapsed = currentTime - startTime;
            const progress = Math.min(timeElapsed / duration, 1);

            container.scrollTop = startScrollTop + (distance * easeInOutQuint(progress));

            if (timeElapsed < duration) {
                requestAnimationFrame(animation);
            }
        };

        requestAnimationFrame(animation);
    };

    return (
        <div
            ref={feedScrollRef}
            onScroll={handleFeedScroll}
            className="flex-1 h-full overflow-y-auto px-4 md:px-8 pb-12 slim-scrollbar min-h-0 relative bg-[#FAFAFA] dark:bg-slate-950 z-50 scroll-smooth transition-colors duration-500"
        >
            {/* Ambient Backgrounds */}
            <div className="absolute top-[-5%] left-[20%] w-[40%] h-[40%] bg-purple-300/20 dark:liquid-glass rounded-full blur-3xl pointer-events-none -z-10"></div>
            <div className="absolute top-[40%] right-[-10%] w-[35%] h-[40%] bg-blue-300/20 dark:liquid-glass rounded-full blur-3xl pointer-events-none -z-10"></div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                className="flex flex-col gap-10 pt-10 pb-12 w-full max-w-5xl mx-auto h-full relative z-10"
            >
                {/* Header */}
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-2 border-b border-transparent">
                    <div className="flex flex-col">
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-purple-100 dark:liquid-glass text-purple-700 dark:text-purple-300 text-xs font-bold uppercase tracking-wider mb-4 border border-purple-200 dark:border-purple-800/50 shadow-sm w-fit">
                            <Users className="w-3.5 h-3.5" /> Peer Community
                        </div>
                        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-slate-900 via-purple-900 to-slate-900 dark:from-slate-100 dark:via-purple-300 dark:to-slate-100 mb-3 pb-1">
                            Peer Insights
                        </h1>
                        <p className="text-slate-500 dark:text-slate-400 font-medium max-w-xl text-lg">
                            Share your specialized knowledge, discover solutions from peers, and elevate the community.
                        </p>
                    </div>
                    <motion.button
                        whileHover={{ scale: 1.05, y: -1 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setShowCreateModal(true)}
                        className="flex items-center gap-2 px-6 py-3.5 bg-slate-900 dark:bg-white text-white dark:text-black text-sm font-bold rounded-full shadow-lg hover:shadow-xl hover:bg-black dark:hover:bg-slate-200 transition-all group shrink-0"
                    >
                        <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-300" />
                        Share Knowledge
                    </motion.button>
                </header>

                {isLoading ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-20 relative">
                        <div className="relative">
                            <div className="absolute inset-0 bg-purple-500 rounded-full blur-xl opacity-30 animate-pulse"></div>
                            <div className="w-20 h-20 liquid-glass dark:liquid-glass liquid-glass rounded-3xl shadow-2xl flex items-center justify-center theme-border relative z-10">
                                <Loader2 className="w-10 h-10 text-purple-600 animate-spin" />
                            </div>
                        </div>
                        <div className="mt-8 text-center text-slate-500 dark:text-slate-400 font-medium tracking-wide">Connecting to Community...</div>
                    </div>
                ) : fetchError ? (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="flex flex-col items-center justify-center py-20 liquid-glass dark:liquid-glass liquid-glass rounded-[2.5rem] border border-red-100 dark:border-red-900/50 shadow-sm"
                    >
                        <div className="w-16 h-16 rounded-[1.5rem] bg-red-50 dark:bg-red-900/30 flex items-center justify-center mb-6 border border-red-100 dark:border-red-800/50 shadow-inner">
                            <X className="w-8 h-8 text-red-500" />
                        </div>
                        <p className="text-slate-800 dark:text-slate-200 font-bold text-xl mb-2">Network Issue</p>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mb-8 max-w-xs text-center">{fetchError}</p>
                        <button
                            onClick={fetchPosts}
                            className="px-8 py-3.5 bg-slate-900 text-white text-sm font-bold rounded-full hover:bg-black transition-all shadow-md hover:shadow-xl hover:-translate-y-0.5"
                        >
                            Retry Connection
                        </button>
                    </motion.div>
                ) : (
                    <>
                        {/* Top Contributors Banner */}
                        {topContributors.length > 0 && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.1 }}
                                className="w-full liquid-glass dark:liquid-glass liquid-glass rounded-[2.5rem] p-8 md:p-10 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] relative overflow-hidden"
                            >
                                <div className="absolute top-0 right-0 w-64 h-64 bg-amber-400/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />

                                <h2 className="text-xl md:text-2xl font-black tracking-tight text-slate-800 dark:text-slate-100 mb-8 flex items-center gap-3 relative z-10">
                                    <div className="p-2.5 bg-amber-50 dark:bg-amber-900/30 rounded-xl border border-amber-100 dark:border-amber-800 shadow-sm shadow-amber-200/20 dark:shadow-amber-900/20">
                                        <Sparkles className="w-6 h-6 text-amber-500" />
                                    </div>
                                    Hall of Fame
                                </h2>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
                                    {topContributors.map((contrib, i) => {
                                        const Icon = medalIcons[i] || Award;
                                        return (
                                            <motion.div
                                                key={contrib.userId}
                                                whileHover={{ y: -4, scale: 1.01 }}
                                                className={`relative ${medalBgs[i] || medalBgs[2]} rounded-[1.5rem] p-6 border overflow-hidden group hover:shadow-lg transition-all duration-300`}
                                            >
                                                <div className="absolute -bottom-4 -right-4 opacity-5 group-hover:opacity-10 transition-opacity duration-500">
                                                    <Icon className={`w-32 h-32 ${medalColors[i]}`} />
                                                </div>
                                                <div className="flex items-center gap-4 mb-5 relative z-10">
                                                    <div className={`w-12 h-12 rounded-full liquid-glass dark:liquid-glass liquid-glass theme-border shadow-[0_4px_10px_rgb(0,0,0,0.05)] flex items-center justify-center shrink-0`}>
                                                        <Icon className={`w-6 h-6 ${medalColors[i]}`} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-slate-800 dark:text-slate-200 text-base leading-tight truncate">{contrib.userName}</p>
                                                        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 mt-1">{contrib.userId === user?.email ? 'You' : 'Member'}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-4 mt-auto relative z-10 liquid-glass dark:liquid-glass liquid-glass p-3 rounded-xl theme-border">
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Posts</span>
                                                        <span className="flex items-center gap-1.5 text-sm font-black text-slate-700 dark:text-slate-300">
                                                            <MessageCircle className="w-3.5 h-3.5 text-slate-400" />
                                                            {contrib.postCount}
                                                        </span>
                                                    </div>
                                                    <div className="w-px h-8 liquid-glass rounded-full"></div>
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Reputation</span>
                                                        <span className={`flex items-center gap-1.5 text-sm font-black ${contrib.voteScore > 0 ? 'text-purple-600' : 'text-slate-700 dark:text-slate-300'}`}>
                                                            <ArrowBigUp className={`w-4 h-4 ${contrib.voteScore > 0 ? 'text-purple-500 fill-purple-500' : 'text-slate-400'}`} />
                                                            {contrib.voteScore > 0 ? `+${contrib.voteScore}` : contrib.voteScore}
                                                        </span>
                                                    </div>
                                                </div>
                                            </motion.div>
                                        );
                                    })}
                                </div>
                            </motion.div>
                        )}

                        {/* Community Feed */}
                        <div className="flex flex-col gap-6">
                            <h2 className="text-2xl font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-3">
                                <span className="w-2.5 h-8 bg-gradient-to-b from-purple-500 to-indigo-600 rounded-full inline-block shadow-sm"></span>
                                Knowledge Feed
                                <span className="text-sm font-bold text-slate-400 dark:text-slate-500 ml-2 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full uppercase tracking-widest">{posts.length} {posts.length !== 1 ? 'posts' : 'post'}</span>
                            </h2>

                            {posts.length === 0 ? (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="flex flex-col items-center justify-center py-20 liquid-glass dark:liquid-glass liquid-glass rounded-[2.5rem] border-2 border-dashed border-black/10 dark:border-white/10"
                                >
                                    <div className="w-16 h-16 rounded-3xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center mb-6">
                                        <Users className="w-8 h-8 text-slate-300" />
                                    </div>
                                    <p className="text-slate-600 dark:text-slate-400 font-bold text-lg mb-2">It's quiet here...</p>
                                    <p className="text-slate-500 text-sm mb-6 max-w-sm text-center">Be the first to share an insight, tutorial, or resource with the community.</p>
                                    <button
                                        onClick={() => setShowCreateModal(true)}
                                        className="px-8 py-3.5 bg-purple-600 text-white text-sm font-bold rounded-full hover:bg-purple-700 shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center gap-2"
                                    >
                                        <Plus className="w-4 h-4" /> Start the Conversation
                                    </button>
                                </motion.div>
                            ) : (
                                <div className="flex flex-col gap-5">
                                    {visiblePosts.map((post, idx) => {
                                        const isExpanded = expandedPost === post.id;

                                        return (
                                            <motion.div
                                                key={post.id}
                                                initial={{ opacity: 0, y: 15 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: Math.min(idx * 0.04, 0.4) }}
                                                className={`liquid-glass dark:liquid-glass liquid-glass rounded-[2rem] border-2 shadow-[0_8px_30px_rgba(0,0,0,0.03)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.15)] hover:shadow-[0_12px_40px_rgba(0,0,0,0.06)] transition-all duration-300 overflow-hidden relative group/post ${isExpanded ? 'border-purple-200 dark:border-purple-700' : 'theme-border hover:border-purple-300 dark:hover:border-purple-700/60'}`}
                                            >
                                                <div className="p-6 md:p-8 flex">
                                                    {/* Vote Column */}
                                                    <PostVoteColumn post={post} />

                                                    {/* Post Content */}
                                                    <div className="flex-1 min-w-0 flex flex-col pt-1">
                                                        {/* Post Header */}
                                                        <div className="flex items-start justify-between mb-4">
                                                            <div className="flex items-center gap-3">
                                                                <div className="w-10 h-10 rounded-[14px] bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/30 dark:to-purple-900/30 border border-purple-100 dark:border-purple-800 flex items-center justify-center shadow-sm">
                                                                    <span className="text-sm font-black text-purple-600 uppercase tracking-widest">{post.userName?.[0] || 'A'}</span>
                                                                </div>
                                                                <div>
                                                                    <p className="text-sm font-black text-slate-800 dark:text-slate-200 leading-tight">
                                                                        {post.userName}
                                                                        {post.userId === user?.email && <span className="text-[10px] bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded-md ml-2 uppercase tracking-wide">You</span>}
                                                                    </p>
                                                                    <p className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-wider">{new Date(post.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Post Title & Content */}
                                                        <h3 className="text-xl font-black tracking-tight text-slate-900 dark:text-slate-100 mb-3 leading-snug group-hover/post:text-purple-900 dark:group-hover/post:text-purple-400 transition-colors">{post.title}</h3>
                                                        <div className="relative">
                                                            <p className={`text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium whitespace-pre-wrap ${!isExpanded ? 'line-clamp-4' : ''}`}>
                                                                {post.content}
                                                            </p>
                                                            {!isExpanded && post.content.length > 250 && (
                                                                <div className="absolute bottom-0 left-0 w-full h-8 bg-gradient-to-t from-white dark:from-slate-900 to-transparent pointer-events-none"></div>
                                                            )}
                                                        </div>

                                                        {/* Tags */}
                                                        {post.tags?.length > 0 && (
                                                            <div className="flex flex-wrap gap-2 mt-5">
                                                                {post.tags.map((tag, i) => (
                                                                    <span key={i} className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-purple-50 dark:hover:liquid-glass hover:text-purple-600 dark:hover:text-purple-400 hover:border-purple-200 dark:hover:border-purple-800 text-xs font-bold rounded-xl theme-border flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm">
                                                                        <Tag className="w-3 h-3 text-slate-400 hover:text-purple-400" />
                                                                        {tag}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}

                                                        {/* Actions Row */}
                                                        <div className="flex items-center gap-4 mt-6 pt-5 theme-border-t">
                                                            <button
                                                                onClick={() => setExpandedPost(isExpanded ? null : post.id)}
                                                                className={`flex items-center gap-2 text-sm font-bold transition-colors px-4 py-2 rounded-xl border ${isExpanded ? 'bg-purple-50 dark:liquid-glass text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800 shadow-sm' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 theme-border hover:border-slate-200 dark:hover:border-slate-600'}`}
                                                            >
                                                                <MessageCircle className={`w-4 h-4 ${isExpanded ? 'text-purple-500' : 'text-slate-400'}`} />
                                                                {post.comments?.length || 0} Comments
                                                                {isExpanded ? <ChevronUp className="w-4 h-4 text-purple-400 ml-1" /> : <ChevronDown className="w-4 h-4 text-slate-400 ml-1" />}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Expanded Comments Section */}
                                                <AnimatePresence>
                                                    {isExpanded && (
                                                        <motion.div
                                                            initial={{ height: 0, opacity: 0 }}
                                                            animate={{ height: 'auto', opacity: 1 }}
                                                            exit={{ height: 0, opacity: 0 }}
                                                            transition={{ duration: 0.4, ease: [0.04, 0.62, 0.23, 0.98] }}
                                                            className="overflow-hidden bg-slate-50/80 dark:liquid-glass theme-border-t shadow-inner"
                                                        >
                                                            <div className="px-6 md:px-8 py-6 flex flex-col">
                                                                {/* Comments List */}
                                                                {post.comments?.length > 0 ? (
                                                                    <div className="flex flex-col gap-4 mb-6 max-h-96 overflow-y-auto slim-scrollbar pr-2">
                                                                        {post.comments.map((comment, ci) => {
                                                                            const isEditing = editingComment?.postId === post.id && editingComment?.commentId === comment.id;
                                                                            const isOwn = comment.userId === user?.email;

                                                                            return (
                                                                                <motion.div
                                                                                    key={comment.id || ci}
                                                                                    initial={{ opacity: 0, y: 10 }}
                                                                                    animate={{ opacity: 1, y: 0 }}
                                                                                    transition={{ delay: ci * 0.05 }}
                                                                                    className="flex items-start gap-4 p-5 bg-white dark:bg-slate-900 rounded-2xl theme-border hover:border-slate-200 dark:hover:border-slate-600 hover:shadow-md transition-all group/comment"
                                                                                >
                                                                                    {/* Avatar */}
                                                                                    <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 theme-border shadow-sm">
                                                                                        <span className="text-sm font-black text-slate-500 uppercase">{comment.userName?.[0] || 'A'}</span>
                                                                                    </div>

                                                                                    {/* Comment Body */}
                                                                                    <div className="flex-1 min-w-0 flex flex-col">
                                                                                        <div className="flex items-center justify-between gap-2 mb-2">
                                                                                            <p className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                                                                                {comment.userName}
                                                                                                {isOwn && <span className="text-[9px] bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded text-slate-500 dark:text-slate-400 uppercase tracking-wider">You</span>}
                                                                                                {comment.edited && (
                                                                                                    <span className="text-[10px] text-slate-400 font-medium italic normal-case ml-2">(edited)</span>
                                                                                                )}
                                                                                            </p>
                                                                                            <p className="text-[10px] font-bold tracking-wider uppercase text-slate-400">{new Date(comment.timestamp).toLocaleString(undefined, { hour: 'numeric', minute: 'numeric', month: 'short', day: 'numeric' })}</p>
                                                                                        </div>

                                                                                        {isEditing ? (
                                                                                            <div className="flex items-center gap-2 mt-2 bg-slate-50 dark:bg-slate-800 p-2 rounded-xl theme-border">
                                                                                                <input
                                                                                                    type="text"
                                                                                                    value={editText}
                                                                                                    onChange={e => setEditText(e.target.value)}
                                                                                                    onKeyDown={e => e.key === 'Enter' && handleEditComment(post.id, comment.id)}
                                                                                                    className="flex-1 px-3 py-2 bg-white dark:bg-slate-800 theme-border rounded-lg text-sm text-slate-700 dark:text-slate-300 font-medium outline-none focus:border-purple-300 dark:focus:border-purple-700 focus:ring-2 focus:ring-purple-100 dark:focus:ring-purple-900 transition-all shadow-sm"
                                                                                                    autoFocus
                                                                                                />
                                                                                                <motion.button
                                                                                                    whileHover={{ scale: 1.1 }}
                                                                                                    whileTap={{ scale: 0.9 }}
                                                                                                    onClick={() => handleEditComment(post.id, comment.id)}
                                                                                                    className="w-9 h-9 rounded-lg bg-emerald-500 text-white flex items-center justify-center shadow-md shadow-emerald-200"
                                                                                                >
                                                                                                    <Check className="w-4 h-4" />
                                                                                                </motion.button>
                                                                                                <motion.button
                                                                                                    whileHover={{ scale: 1.1 }}
                                                                                                    whileTap={{ scale: 0.9 }}
                                                                                                    onClick={() => { setEditingComment(null); setEditText(''); }}
                                                                                                    className="w-9 h-9 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
                                                                                                >
                                                                                                    <X className="w-4 h-4" />
                                                                                                </motion.button>
                                                                                            </div>
                                                                                        ) : (
                                                                                            <>
                                                                                                <p className="text-sm font-medium text-slate-700 dark:text-slate-300 leading-relaxed mb-4">{comment.text}</p>
                                                                                                <div className="flex items-center justify-between mt-auto pt-4 theme-border-t">
                                                                                                    <CommentVoteRow postId={post.id} comment={comment} />
                                                                                                    {isOwn && (
                                                                                                        <motion.button
                                                                                                            whileHover={{ scale: 1.05 }}
                                                                                                            whileTap={{ scale: 0.95 }}
                                                                                                            onClick={() => { setEditingComment({ postId: post.id, commentId: comment.id }); setEditText(comment.text); }}
                                                                                                            className="opacity-0 group-hover/comment:opacity-100 transition-opacity text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center gap-1.5 text-xs font-bold bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-lg theme-border hover:border-slate-200 dark:hover:border-slate-600"
                                                                                                        >
                                                                                                            <Pencil className="w-3.5 h-3.5" />
                                                                                                            Edit
                                                                                                        </motion.button>
                                                                                                    )}
                                                                                                </div>
                                                                                            </>
                                                                                        )}
                                                                                    </div>
                                                                                </motion.div>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                ) : (
                                                                    <div className="py-8 text-center border-2 border-dashed border-black/10 dark:border-white/10 rounded-2xl mb-6 liquid-glass dark:liquid-glass">
                                                                        <MessageCircle className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                                                                        <p className="text-sm font-bold text-slate-500">No comments yet.</p>
                                                                    </div>
                                                                )}

                                                                {/* Add Comment Input */}
                                                                <div className="flex items-start gap-3 mt-auto relative">
                                                                    <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center shrink-0 border border-purple-200 shadow-sm mt-1">
                                                                        <span className="text-sm font-black text-purple-600 uppercase">{user?.name?.[0] || 'Y'}</span>
                                                                    </div>
                                                                    <div className="flex-1 relative group/input">
                                                                        <textarea
                                                                            rows="2"
                                                                            placeholder="Share your thoughts..."
                                                                            value={commentTexts[post.id] || ''}
                                                                            onChange={e => setCommentTexts(prev => ({ ...prev, [post.id]: e.target.value }))}
                                                                            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleComment(post.id))}
                                                                            className="w-full px-5 py-4 bg-white dark:bg-slate-800 theme-border rounded-[1.25rem] text-sm text-slate-700 dark:text-slate-300 font-medium placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-purple-300 dark:focus:border-purple-700 focus:ring-4 focus:ring-purple-100 dark:focus:ring-purple-900/50 transition-all resize-none shadow-sm peer"
                                                                        />
                                                                        <motion.button
                                                                            whileHover={{ scale: 1.05 }}
                                                                            whileTap={{ scale: 0.95 }}
                                                                            onClick={() => handleComment(post.id)}
                                                                            disabled={!commentTexts[post.id]?.trim()}
                                                                            className="absolute bottom-3 right-3 w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-md shadow-purple-200 dark:shadow-purple-900 hover:bg-purple-700 transition-colors shrink-0 disabled:opacity-50 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:shadow-none"
                                                                        >
                                                                            <Send className="w-4 h-4 ml-0.5" />
                                                                        </motion.button>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>
                                            </motion.div>
                                        );
                                    })}

                                    {/* Load More Button */}
                                    {hasMore && (
                                        <motion.div
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            className="flex justify-center pt-6 pb-4"
                                        >
                                            <motion.button
                                                whileHover={{ scale: 1.03, y: -2 }}
                                                whileTap={{ scale: 0.97 }}
                                                onClick={() => setVisibleCount(prev => prev + POSTS_PER_PAGE)}
                                                className="group flex flex-col items-center gap-1"
                                            >
                                                <div className="flex items-center gap-3 px-8 py-3.5 bg-white dark:bg-slate-800 border-2 border-black/10 dark:border-white/10 rounded-full text-sm font-black text-slate-500 dark:text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 hover:border-purple-200 dark:hover:border-purple-700 shadow-sm hover:shadow-xl hover:shadow-purple-500/10 transition-all duration-300">
                                                    <span>Load More Intelligence</span>
                                                    <ChevronDown className="w-5 h-5 text-slate-400 group-hover:text-purple-500 group-hover:translate-y-0.5 transition-all" />
                                                </div>
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-2 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">
                                                    {Math.min(POSTS_PER_PAGE, posts.length - visibleCount)} remaining
                                                </span>
                                            </motion.button>
                                        </motion.div>
                                    )}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </motion.div>

            {/* Create Post Modal */}
            <AnimatePresence>
                {showCreateModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 liquid-glass liquid-glass flex items-center justify-center z-[100] p-4"
                        onClick={() => setShowCreateModal(false)}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 30 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 30 }}
                            transition={{ type: "spring", damping: 25, stiffness: 300 }}
                            onClick={e => e.stopPropagation()}
                            className="liquid-glass dark:bg-slate-900/95 liquid-glass rounded-[2.5rem] p-8 md:p-10 w-full max-w-xl shadow-2xl theme-border relative overflow-hidden"
                        >
                            <div className="absolute top-[-20%] right-[-10%] w-[50%] h-[50%] bg-purple-300/20 rounded-full blur-[80px] pointer-events-none"></div>

                            <div className="flex items-center justify-between mb-8 relative z-10">
                                <h2 className="text-2xl font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-3">
                                    <div className="w-12 h-12 bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg shadow-purple-200 dark:shadow-purple-900/30">
                                        <Sparkles className="w-6 h-6 text-white" />
                                    </div>
                                    <span className="bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-purple-900 dark:from-slate-100 dark:to-purple-300">Share Knowledge</span>
                                </h2>
                                <button
                                    onClick={() => setShowCreateModal(false)}
                                    className="w-10 h-10 rounded-full bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 theme-border flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shadow-sm"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="flex flex-col gap-6 relative z-10">
                                <div>
                                    <label className="text-sm font-black text-slate-700 dark:text-slate-300 mb-2 block uppercase tracking-wider">Title</label>
                                    <input
                                        type="text"
                                        placeholder="e.g., A deep dive into React useMemo"
                                        value={newPost.title}
                                        onChange={e => setNewPost(p => ({ ...p, title: e.target.value }))}
                                        className="w-full px-5 py-4 liquid-glass dark:liquid-glass border-2 border-black/10 dark:border-white/10 rounded-2xl text-base text-slate-800 dark:text-slate-200 font-semibold placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-purple-300 dark:focus:border-purple-600 focus:ring-4 focus:ring-purple-100 dark:focus:ring-purple-900/40 transition-all shadow-sm"
                                    />
                                </div>
                                <div>
                                    <label className="text-sm font-black text-slate-700 dark:text-slate-300 mb-2 block uppercase tracking-wider">Content</label>
                                    <textarea
                                        placeholder="Share your detailed insights, code snippets, or tutorials here..."
                                        rows={8}
                                        value={newPost.content}
                                        onChange={e => setNewPost(p => ({ ...p, content: e.target.value }))}
                                        className="w-full px-5 py-4 liquid-glass dark:liquid-glass border-2 border-black/10 dark:border-white/10 rounded-2xl text-sm text-slate-700 dark:text-slate-200 font-medium placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-purple-300 dark:focus:border-purple-600 focus:ring-4 focus:ring-purple-100 dark:focus:ring-purple-900/40 transition-all resize-none shadow-sm"
                                    />
                                </div>
                                <div>
                                    <label className="text-sm font-black text-slate-700 dark:text-slate-300 mb-2 block flex items-center gap-2 uppercase tracking-wider">
                                        Topics
                                        <span className="text-[10px] bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded-md font-bold italic tracking-normal normal-case">Comma separated</span>
                                    </label>
                                    <div className="relative">
                                        <Tag className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                        <input
                                            type="text"
                                            placeholder="e.g., React, Performance, Tutorial"
                                            value={newPost.tags}
                                            onChange={e => setNewPost(p => ({ ...p, tags: e.target.value }))}
                                            className="w-full pl-12 pr-5 py-4 liquid-glass dark:liquid-glass border-2 border-black/10 dark:border-white/10 rounded-2xl text-sm text-slate-700 dark:text-slate-300 font-semibold placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-purple-300 dark:focus:border-purple-700 focus:ring-4 focus:ring-purple-100 dark:focus:ring-purple-900/50 transition-all shadow-sm"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 mt-10 pt-6 theme-border-t relative z-10">
                                <button
                                    onClick={() => setShowCreateModal(false)}
                                    className="px-6 py-3.5 text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-all"
                                >
                                    Cancel
                                </button>
                                <motion.button
                                    whileHover={{ scale: 1.02, y: -1 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={handleCreatePost}
                                    disabled={isSubmitting || !newPost.title.trim() || !newPost.content.trim()}
                                    className="px-8 py-3.5 bg-slate-900 dark:bg-white text-white dark:text-black text-sm font-bold rounded-full shadow-xl hover:shadow-2xl hover:bg-black dark:hover:bg-slate-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                                >
                                    {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                                    Publish Insight
                                </motion.button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Premium Auto-Scroll to Top Button */}
            <AnimatePresence>
                {showScrollTop && (
                    <motion.button
                        initial={{ opacity: 0, y: 20, scale: 0.8 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.8 }}
                        transition={{ type: "spring", stiffness: 400, damping: 25 }}
                        onClick={scrollToTop}
                        className="fixed bottom-10 right-10 p-3.5 rounded-full liquid-glass liquid-glass shadow-[0_8px_32px_rgba(15,23,42,0.2)] theme-border text-white hover:bg-black hover:shadow-[0_12px_40px_rgba(15,23,42,0.3)] hover:-translate-y-1 transition-all z-[100] group flex items-center justify-center cursor-pointer"
                        title="Back to top"
                    >
                        <ChevronUp className="w-5 h-5 group-hover:-translate-y-1 transition-transform" />
                    </motion.button>
                )}
            </AnimatePresence>
        </div>
    );
}
