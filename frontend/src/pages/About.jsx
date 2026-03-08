import React from 'react';
// eslint-disable-next-line no-unused-vars
import { motion } from 'framer-motion';
// eslint-disable-next-line no-unused-vars
import { useSpring, animated } from '@react-spring/web';
import { ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function About({ snapshot, isLoadingSnapshot, snapshotError, primaryCta }) {
    const navigate = useNavigate();
    const topTopics = snapshot?.topTopics || [];
    const topContributors = snapshot?.topContributors || [];
    const liveStats = [
        {
            label: 'Most active topic',
            value: snapshot?.narrative?.mostActiveTopic || 'General learning'
        },
        {
            label: '7 day activity',
            value: `${snapshot?.recentActivity?.total || 0} actions`
        },
        {
            label: 'Positive feedback',
            value: `${snapshot?.sentiment?.positiveFeedbackRate || 0}%`
        }
    ];

    // React Spring 3D Tilt Logic for CTA Card
    const [springProps, api] = useSpring(() => ({
        xys: [0, 0, 1],
        config: { mass: 5, tension: 400, friction: 30 },
    }));

    const calc = (x, y, rect) => [
        -(y - rect.top - rect.height / 2) / 20, // rotateX
        (x - rect.left - rect.width / 2) / 20,  // rotateY
        1.05                                    // scale
    ];

    const handleMouseMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        api.start({ xys: calc(e.clientX, e.clientY, rect) });
    };

    const handleMouseLeave = () => {
        api.start({ xys: [0, 0, 1] });
    };
    return (
        <section id="about" className="w-full min-h-screen flex flex-col pt-24 px-4 sm:px-6 md:px-12 relative shrink-0 bg-transparent pointer-events-none contain-paint" style={{ contentVisibility: 'auto' }}>
            <div className="flex-1 flex flex-col justify-end items-center w-full max-w-7xl mx-auto z-10 pb-16">

                <motion.div
                    initial={{ opacity: 0, y: 50, scale: 0.95 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, margin: "-100px" }}
                    transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                    className="w-full flex flex-col lg:flex-row justify-between items-end gap-8 sm:gap-12 pointer-events-auto liquid-glass p-5 sm:p-8 md:p-12 rounded-2xl sm:rounded-[2rem] theme-border shadow-[0_20px_60px_rgba(0,0,0,0.06)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.3)] overflow-hidden relative transition-colors duration-300 will-change-transform contain-paint"
                >
                    {/* Subtle bg glow inside the card */}
                    <div className="absolute -top-40 -right-40 w-96 h-96 bg-white/30 dark:bg-slate-700/20 rounded-full blur-3xl -z-10" aria-hidden="true" />

                    <div className="max-w-2xl relative z-10">
                        <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold tracking-tighter mb-4 sm:mb-6 text-black dark:text-white">
                            About <br />
                            <span className="text-black/30 dark:text-white/30">Cognitia AI.</span>
                        </h2>
                        <div className="space-y-3 sm:space-y-4 text-black/70 dark:text-white/70 text-sm sm:text-base md:text-lg leading-relaxed font-medium">
                            <p>
                                Cognitia AI is not positioned here as a static brochure. The landing flow now reads from the same DynamoDB-backed product footprint that powers chats, notes, quizzes, and community activity.
                            </p>
                            <p>
                                {snapshotError
                                    ? snapshotError
                                    : isLoadingSnapshot
                                        ? 'Live product signals are loading.'
                                        : `${snapshot?.narrative?.summary} ${snapshot?.narrative?.subsummary}`}
                            </p>
                        </div>

                        <div className="mt-10 space-y-5">
                            <div className="grid sm:grid-cols-3 gap-3">
                                {liveStats.map((stat) => (
                                    <div key={stat.label} className="rounded-2xl bg-white/70 dark:bg-slate-900/60 theme-border px-4 py-3 shadow-sm">
                                        <p className="text-sm font-bold uppercase tracking-[0.16em] text-black/40 dark:text-white/40">{stat.label}</p>
                                        <p className="text-lg font-black text-black dark:text-white mt-2">{stat.value}</p>
                                    </div>
                                ))}
                            </div>

                            <div>
                                <p className="text-sm font-bold text-black/40 dark:text-white/40 uppercase tracking-widest mb-3">Database driven signals</p>
                                <div className="flex flex-wrap gap-2">
                                    {topTopics.slice(0, 4).map((topic) => (
                                        <span key={topic.name} className="px-3 py-2 rounded-full bg-white dark:bg-slate-800 theme-border text-sm font-semibold text-black/65 dark:text-white/70">
                                            {topic.name} · {topic.value}
                                        </span>
                                    ))}
                                    {topTopics.length === 0 && (
                                        <span className="px-3 py-2 rounded-full bg-white dark:bg-slate-800 theme-border text-sm font-semibold text-black/50 dark:text-white/50">
                                            Waiting for the first stored topic signal
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div>
                                <p className="text-sm font-bold text-black/40 dark:text-white/40 uppercase tracking-widest mb-3">Community contributors</p>
                                <div className="flex flex-wrap gap-2">
                                    {topContributors.map((contributor) => (
                                        <span key={contributor.name} className="px-3 py-2 rounded-full bg-black text-white dark:bg-white dark:text-black text-sm font-semibold">
                                            {contributor.name} · {contributor.postCount} posts
                                        </span>
                                    ))}
                                    {topContributors.length === 0 && (
                                        <span className="px-3 py-2 rounded-full bg-white dark:bg-slate-800 theme-border text-sm font-semibold text-black/50 dark:text-white/50">
                                            Contributor rankings appear once peer posts are created
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="lg:max-w-xs w-full" style={{ perspective: '1000px' }}>
                        <animated.div
                            onClick={() => navigate(primaryCta.path)}
                            onMouseMove={handleMouseMove}
                            onMouseLeave={handleMouseLeave}
                            style={{
                                transform: springProps.xys.to((x, y, s) => `rotateX(${x}deg) rotateY(${y}deg) scale(${s})`)
                            }}
                            className="bg-black dark:bg-white text-white dark:text-black p-5 sm:p-8 rounded-2xl shadow-2xl relative overflow-hidden group cursor-pointer will-change-transform"
                        >
                            <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
                            <h3 className="text-3xl font-bold mb-2 tracking-tight relative z-10">Take Action</h3>
                            <p className="text-white/60 dark:text-black/60 text-sm mb-8 leading-relaxed relative z-10">
                                {isLoadingSnapshot
                                    ? 'Preparing your live product snapshot.'
                                    : `${snapshot?.totals?.studyAssets || 0} saved study artifacts and ${snapshot?.totals?.communitySignals || 0} community signals already exist in the platform.`}
                            </p>
                            <div className="flex items-center justify-between text-sm font-semibold tracking-wide relative z-10">
                                <span>{primaryCta.label}</span>
                                <div className="w-8 h-8 rounded-full bg-white dark:bg-black text-black dark:text-white flex items-center justify-center group-hover:translate-x-2 transition-transform duration-300">
                                    <ArrowRight className="w-4 h-4" />
                                </div>
                            </div>
                        </animated.div>
                    </div>

                </motion.div>
            </div>
        </section>
    );
}
