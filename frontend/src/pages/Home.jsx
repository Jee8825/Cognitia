import React from 'react';
// eslint-disable-next-line no-unused-vars
import { motion } from 'framer-motion';
// eslint-disable-next-line no-unused-vars
import { useSpring, animated } from '@react-spring/web';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ShimmerButton } from '../components/ui/shimmer-button';
import { StaggeredText } from '../components/ui/staggered-text';

function formatMetricValue(metric) {
    const value = Number(metric?.value || 0);
    const formatter = new Intl.NumberFormat('en-US', {
        notation: value >= 1000 ? 'compact' : 'standard',
        maximumFractionDigits: 1
    });
    const formatted = formatter.format(value);
    return metric?.unit ? `${formatted}${metric.unit}` : formatted;
}

export default function Home({ snapshot, isLoadingSnapshot, snapshotError, primaryCta }) {
    const navigate = useNavigate();
    const heroMetrics = snapshot?.heroMetrics || [];
    const livePulse = isLoadingSnapshot
        ? 'Syncing live platform data from the backend.'
        : snapshotError
            ? snapshotError
            : snapshot?.recentActivity?.total > 0
                ? `${snapshot.recentActivity.total} tracked learning actions landed in the last 7 days.`
                : 'No learner activity has been stored yet. The landing page is ready for live data.';

    // React Spring 3D Tilt Logic
    const [springProps, api] = useSpring(() => ({
        xys: [0, 0, 1],
        config: { mass: 5, tension: 400, friction: 30 },
    }));

    const calc = (x, y, rect) => [
        -(y - rect.top - rect.height / 2) / 25, // rotateX (slight pitch)
        (x - rect.left - rect.width / 2) / 25,  // rotateY (slight yaw)
        1.02                                    // scale up slightly on hover
    ];

    const handleMouseMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        api.start({ xys: calc(e.clientX, e.clientY, rect) });
    };

    const handleMouseLeave = () => {
        api.start({ xys: [0, 0, 1] });
    };

    return (
        <section id="home" className="w-full min-h-screen flex flex-col pt-20 sm:pt-24 px-4 sm:px-6 md:px-12 relative shrink-0 bg-transparent pointer-events-none">
            <div className="flex-1 flex flex-col justify-end items-center w-full max-w-7xl mx-auto z-10 pb-12">

                <div className="w-full flex flex-col md:flex-row md:justify-between md:items-end relative gap-6">

                    {/* Main Content Card Wrapper for framer-motion entrance */}
                    <motion.div
                        initial={{ opacity: 0, y: 50 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-100px" }}
                        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                        className="max-w-xl pointer-events-auto"
                        style={{ perspective: '1000px' }}
                    >
                        {/* Inner Animated Card for react-spring 3D tilt */}
                        <animated.div
                            onMouseMove={handleMouseMove}
                            onMouseLeave={handleMouseLeave}
                            style={{
                                transform: springProps.xys.to((x, y, s) => `rotateX(${x}deg) rotateY(${y}deg) scale(${s})`)
                            }}
                            className="liquid-glass p-5 sm:p-8 md:p-10 rounded-2xl sm:rounded-[2rem] theme-border shadow-[0_8px_32px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.3)] transition-colors duration-300 will-change-transform contain-paint"
                        >
                            <motion.div
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.1, duration: 0.2, ease: "easeInOut" }}
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full liquid-glass theme-border mb-6 text-sm font-medium text-black/70 dark:text-white/70"
                            >
                                <Sparkles className="w-4 h-4 text-black dark:text-white" />
                                <span>{livePulse}</span>
                            </motion.div>

                            <h1 className="text-3xl sm:text-5xl md:text-7xl font-bold tracking-tighter mb-4 sm:mb-6 text-black dark:text-white leading-[1.1] flex flex-col items-start">
                                <StaggeredText text="Your AI" />
                                <span className="text-black/40 dark:text-white/40 -mt-2 inline-block"><StaggeredText text="Learning Companion." /></span>
                            </h1>
                            <p className="text-black/70 dark:text-white/70 text-base sm:text-lg md:text-xl font-medium leading-relaxed mb-2">
                                Learn smarter with an AI mentor backed by persistent study history and real learner activity.
                            </p>
                            <p className="text-black/60 dark:text-white/60 text-sm sm:text-base md:text-lg leading-relaxed">
                                {snapshot?.narrative?.summary} {snapshot?.narrative?.subsummary}
                            </p>

                            <div className="grid grid-cols-2 gap-3 mt-8">
                                {heroMetrics.slice(0, 4).map((metric) => (
                                    <div key={metric.id} className="rounded-2xl bg-white/70 dark:bg-slate-900/60 theme-border px-4 py-3 shadow-sm">
                                        <p className="text-xl sm:text-2xl font-black tracking-tight text-black dark:text-white">
                                            {formatMetricValue(metric)}
                                        </p>
                                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-black/45 dark:text-white/45 mt-1">
                                            {metric.label}
                                        </p>
                                        <p className="text-xs text-black/55 dark:text-white/55 mt-2 leading-relaxed">
                                            {metric.helper}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </animated.div>
                    </motion.div>

                    {/* Desktop CTA */}
                    <div className="hidden md:flex ml-4 items-center justify-center">
                        <ShimmerButton onClick={() => navigate(primaryCta.path)} shimmerColor="#ffffff" background="#000000" className="group">
                            <span className="font-semibold text-white">{primaryCta.label}</span>
                            <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1.5 transition-transform text-white/90" />
                        </ShimmerButton>
                    </div>
                </div>

                {/* Mobile CTA */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    className="w-full flex justify-end md:hidden mt-6"
                >
                    <ShimmerButton onClick={() => navigate(primaryCta.path)} shimmerColor="#ffffff" background="#000000" className="w-full group">
                        <span className="font-semibold text-white">{primaryCta.label}</span>
                        <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform text-white/90" />
                    </ShimmerButton>
                </motion.div>
            </div>
        </section>
    );
}
