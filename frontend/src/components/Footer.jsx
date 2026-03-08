import React from 'react';
// eslint-disable-next-line no-unused-vars
import { motion } from 'framer-motion';

export default function Footer() {
    const teamMembers = ['Jeyandan .A', 'Jeevanandh B', 'Jai Adithya K'];

    return (
        <motion.footer
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="w-full pointer-events-auto relative bg-transparent will-change-transform contain-paint"
        >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 pb-10 pt-16">
                <div className="w-full h-px bg-gradient-to-r from-transparent via-black/15 dark:via-white/15 to-transparent mb-8" />
                <div className="liquid-glass rounded-2xl sm:rounded-[2rem] theme-border shadow-[0_8px_32px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.3)] p-6 sm:p-8 md:p-10 transition-colors duration-300">
                    <div className="flex flex-col gap-6">
                        <div className="text-center">
                            <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.24em] text-black/50 dark:text-white/50">
                                Team
                            </p>
                            <h3 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-black/85 dark:text-white">
                                EliteNova
                            </h3>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {teamMembers.map((member) => (
                                <div
                                    key={member}
                                    className="rounded-2xl bg-white/75 dark:bg-slate-900/70 theme-border px-5 py-4 shadow-[0_4px_20px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.2)] text-center"
                                >
                                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-black/45 dark:text-white/45">
                                        Member
                                    </p>
                                    <p className="mt-2 text-base sm:text-lg font-semibold text-black/80 dark:text-white">
                                        {member}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </motion.footer>
    );
}
