import React, { useState, useEffect } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

const CustomScrollbar = () => {
    const [isScrolling, setIsScrolling] = useState(false);

    // Create a raw motion value to track scroll between 0 and 1
    const rawProgress = useMotionValue(0);

    // Apply spring physics for that premium, fluid native feeling
    const smoothProgress = useSpring(rawProgress, {
        stiffness: 350,
        damping: 40,
        mass: 0.5
    });

    // Map 0-1 progress to 0%-75% top positioning (since thumb height is 25%)
    const topPosition = useTransform(smoothProgress, [0, 1], ["0%", "75%"]);

    useEffect(() => {
        let scrollTimeout;

        const handleScroll = (e) => {
            let target = e.target;
            let scrollTop = 0;
            let scrollHeight = 0;
            let clientHeight = 0;

            // Handle both window scrolling and inner container scrolling
            if (target === document || target === window) {
                scrollTop = window.scrollY || document.documentElement.scrollTop;
                scrollHeight = document.documentElement.scrollHeight;
                clientHeight = window.innerHeight;
            } else if (target.scrollTop !== undefined) {
                scrollTop = target.scrollTop;
                scrollHeight = target.scrollHeight;
                clientHeight = target.clientHeight;
            }

            const totalScroll = scrollHeight - clientHeight;
            if (totalScroll <= 0) return;

            const progress = Math.min(Math.max(scrollTop / totalScroll, 0), 1);

            // Instantly update raw motion value (no re-renders), spring handles the animation
            rawProgress.set(progress);

            setIsScrolling(true);

            clearTimeout(scrollTimeout);
            scrollTimeout = setTimeout(() => {
                setIsScrolling(false);
            }, 1200); // Wait slightly longer before hiding
        };

        window.addEventListener('scroll', handleScroll, true); // true for capture phase

        // Initialize for window scroll
        handleScroll({ target: document });

        return () => {
            window.removeEventListener('scroll', handleScroll, true);
            clearTimeout(scrollTimeout);
        };
    }, [rawProgress]);

    return (
        <div
            className={`fixed right-4 top-1/2 -translate-y-1/2 w-2 h-40 bg-zinc-300/80 dark:bg-slate-700/80 shadow-[inset_0_2px_4px_rgba(0,0,0,0.1)] dark:shadow-[inset_0_2px_6px_rgba(0,0,0,0.4)] border border-black/5 dark:border-white/5 rounded-full z-[9999] pointer-events-none transition-all duration-300 ease-out ${isScrolling ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
                }`}
        >
            <motion.div
                className={`absolute right-0 w-full rounded-full transition-colors duration-500 
                    bg-slate-900 border border-black/10 shadow-[0_2px_4px_rgba(0,0,0,0.2)]
                    dark:bg-white dark:border-white/10 dark:shadow-[0_0_10px_rgba(255,255,255,0.4)]`}
                style={{
                    height: '25%',
                    top: topPosition
                }}
            />
        </div>
    );
};

export default CustomScrollbar;
