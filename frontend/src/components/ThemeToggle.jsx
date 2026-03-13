import React from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '../context/ThemeContext';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle() {
    const { theme, toggleTheme } = useTheme();
    const isDark = theme === 'dark';

    return (
        <div
            className="fixed z-[9999] pointer-events-auto"
            style={{ bottom: '1.5rem', right: '1.5rem', left: 'auto', top: 'auto' }}
        >
            <motion.button
                onClick={toggleTheme}
                // The Track - Convex Lip Bezel Simulation
                className={`relative w-[76px] h-[44px] rounded-full p-1 transition-all duration-500 ease-in-out border flex items-center shrink-0 cursor-pointer overflow-hidden ${isDark
                    ? 'liquid-glass border-slate-700/80 shadow-[inset_0_4px_8px_rgba(0,0,0,0.6),_0_2px_12px_rgba(0,0,0,0.4),_0_0_0_1px_rgba(255,255,255,0.05)]'
                    : 'bg-gradient-to-r from-amber-400 to-orange-500 border-orange-600/50 shadow-[inset_0_2px_8px_rgba(0,0,0,0.2),_0_8px_24px_rgba(251,146,60,0.3)]'
                    } group`}
                aria-label="Toggle Dark Mode"
                whileTap={{ scale: 0.92 }}
                whileHover={{ scale: 1.05 }}
            >
                {/* Track Colored Radiance Layer */}
                <div className={`absolute inset-0 opacity-100 transition-opacity duration-700 ${isDark ? 'bg-gradient-to-r from-blue-500/20 via-indigo-500/20 to-purple-500/20 blur-[2px]' : 'bg-gradient-to-r from-amber-300/40 to-yellow-200/40 mix-blend-overlay'}`}></div>

                {/* Inner Bezel Specular Highlight (Rim Light) */}
                <div className={`absolute inset-0 rounded-full border-[1.5px] ${isDark ? 'border-white/20 dark:border-white/5 opacity-50' : 'border-white/40 opacity-100'} mix-blend-overlay pointer-events-none`}></div>

                {/* The "Liquid Glass" Droplet (Thumb) */}
                <motion.div
                    className={`w-9 h-9 rounded-full flex items-center justify-center relative z-10 shrink-0 
                        ${isDark ? 'liquid-glass border border-white/30 bg-gradient-to-br from-white/40 via-white/10 to-white/5' : 'bg-white border border-slate-200'} 
                        ${isDark
                            ? 'shadow-[inset_0_2px_4px_rgba(255,255,255,0.4),_inset_0_-2px_4px_rgba(0,0,0,0.4),_0_6px_16px_rgba(0,0,0,0.6)]'
                            : 'shadow-[inset_0_2px_4px_rgba(255,255,255,1),_0_4px_12px_rgba(0,0,0,0.25)]'}`}
                    layout
                    transition={{
                        type: "spring",
                        stiffness: 400,
                        damping: 25,
                        mass: 0.8
                    }}
                    animate={{
                        x: isDark ? 31 : 0,
                    }}
                >
                    {/* Droplet Specular Reflection (Top highlight) */}
                    <div className={`absolute top-[2px] left-[15%] right-[15%] h-[30%] bg-gradient-to-b ${isDark ? 'from-white/70 to-white/0' : 'from-white/90 to-white/0'} rounded-full blur-[0.5px] pointer-events-none`}></div>

                    <AnimatePresence mode="wait" initial={false}>
                        {isDark ? (
                            <motion.div
                                key="moon"
                                initial={{ opacity: 0, rotate: -90, scale: 0.5 }}
                                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                                exit={{ opacity: 0, rotate: 90, scale: 0.5 }}
                                transition={{ duration: 0.3, ease: "backOut" }}
                            >
                                <Moon className="w-[18px] h-[18px] text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.6)]" />
                            </motion.div>
                        ) : (
                            <motion.div
                                key="sun"
                                initial={{ opacity: 0, rotate: 90, scale: 0.5 }}
                                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                                exit={{ opacity: 0, rotate: -90, scale: 0.5 }}
                                transition={{ duration: 0.3, ease: "backOut" }}
                            >
                                <Sun className="w-[18px] h-[18px] text-amber-600 drop-shadow-[0_2px_4px_rgba(255,255,255,0.8)]" />
                            </motion.div>
                        )}
                    </AnimatePresence>
                </motion.div>
            </motion.button>
        </div>
    );
}
