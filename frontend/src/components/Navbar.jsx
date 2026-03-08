import React, { useState, useEffect } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
    const { isAuthenticated, logout } = useAuth();
    const [activeHash, setActiveHash] = useState('#home');
    const [scrolled, setScrolled] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        if (location.pathname !== '/') return undefined;

        const handleScroll = () => {
            setScrolled(window.scrollY > 20);

            const sections = document.querySelectorAll('section');
            let current = '';
            // A small offset buffer ensures active state catches exactly when the screen enters the view
            sections.forEach(section => {
                const sectionTop = section.offsetTop;
                const sectionHeight = section.clientHeight;
                if (window.scrollY >= sectionTop - sectionHeight / 3) {
                    current = '#' + section.getAttribute('id');
                }
            });
            if (current && current !== activeHash) {
                setActiveHash(current);
            }
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        handleScroll(); // init
        return () => window.removeEventListener('scroll', handleScroll);
    }, [location.pathname, activeHash]);

    const handleSectionNavigation = (hash) => {
        const targetHash = String(hash || '#home');
        setActiveHash(targetHash);
        setMobileMenuOpen(false);

        navigate(`/${targetHash}`);

        if (location.pathname === '/') {
            const targetId = targetHash.replace(/^#/, '');
            const section = document.getElementById(targetId);
            if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    const currentActiveHash = (location.pathname === '/' && location.hash) ? location.hash : activeHash;

    const links = [
        { name: 'Home', href: '#home' },
        { name: 'Features', href: '#features' },
        { name: 'About', href: '#about' },
    ];

    return (
        <motion.nav
            initial={{ y: -100 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className={`fixed top-0 left-0 w-full z-50 transition-all duration-300 pointer-events-auto will-change-transform contain-paint ${scrolled ? 'liquid-glass theme-border-b shadow-[0_4px_30px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.2)] py-3 md:py-4' : 'bg-transparent py-4 md:py-6'}`}
        >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 flex items-center justify-between">

                {/* Logo */}
                <button type="button" onClick={() => handleSectionNavigation('#home')} className="text-black dark:text-slate-900 text-xl sm:text-2xl font-black tracking-tighter flex items-center gap-2">
                    <div className="w-6 h-6 rounded-md bg-black dark:bg-slate-900 relative overflow-hidden">
                        <div className="absolute inset-0 bg-slate-600 dark:bg-slate-500 rotate-45 scale-150 translate-x-3" />
                    </div>
                    Cognitia AI<span className="text-black/30 dark:text-slate-600/50 text-xl">.</span>
                </button>

                {/* Nav Links Container — Desktop Only */}
                <div className="hidden md:flex items-center gap-2 liquid-glass theme-border shadow-sm px-2 py-1.5 rounded-full">
                    {links.map(link => {
                        const isActive = currentActiveHash === link.href;
                        return (
                            <button
                                type="button"
                                key={link.name}
                                onClick={() => handleSectionNavigation(link.href)}
                                className={`relative px-5 py-2 text-sm font-semibold tracking-wide transition-colors z-10 ${isActive ? 'text-white dark:text-black' : 'text-black/60 dark:text-slate-800 hover:text-black dark:hover:text-black'}`}
                            >
                                {isActive && (
                                    <motion.div
                                        layoutId="nav-pill"
                                        className="absolute inset-0 bg-black dark:bg-white rounded-full -z-10"
                                        transition={{ type: 'spring', bounce: 0.2, duration: 0.6 }}
                                    />
                                )}
                                {link.name}
                            </button>
                        );
                    })}
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-3 md:gap-4">
                    {isAuthenticated ? (
                        <>
                            <button onClick={logout} className="hidden md:flex text-black dark:text-slate-800 hover:text-black/60 dark:hover:text-black transition-colors text-sm font-bold tracking-wide">
                                Sign Out
                            </button>
                            <button
                                onClick={() => navigate('/dashboard')}
                                className="h-9 md:h-10 px-4 md:px-5 rounded-full bg-black dark:bg-white text-white dark:text-black shadow-[0_2px_10px_rgba(0,0,0,0.15)] flex items-center justify-center hover:bg-gray-900 dark:hover:bg-slate-200 transition-all duration-300 font-semibold text-xs md:text-sm group"
                            >
                                Dashboard
                            </button>
                        </>
                    ) : (
                        <>
                            <button onClick={() => navigate('/login')} className="hidden md:flex text-black dark:text-slate-800 hover:text-black/60 dark:hover:text-black transition-colors text-sm font-bold tracking-wide">
                                Sign In
                            </button>
                            <button
                                onClick={() => navigate('/signup')}
                                className="h-9 md:h-10 px-4 md:px-5 rounded-full btn-liquid text-black dark:text-white hover:text-white dark:hover:text-black transition-all duration-300 font-semibold text-xs md:text-sm group"
                            >
                                Get Started
                            </button>
                        </>
                    )}

                    {/* Hamburger menu — Mobile Only */}
                    <button
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        className="md:hidden w-9 h-9 flex items-center justify-center rounded-full theme-border text-black/70 dark:text-white/70 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                        aria-label="Toggle menu"
                    >
                        {mobileMenuOpen ? (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        ) : (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
                        )}
                    </button>
                </div>
            </div>

            {/* Mobile Menu Drawer */}
            <AnimatePresence>
                {mobileMenuOpen && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="md:hidden overflow-hidden theme-border-t mt-2 will-change-transform"
                    >
                        <div className="px-4 py-4 flex flex-col gap-2 liquid-glass">
                            {links.map(link => (
                                <button
                                    type="button"
                                    key={link.name}
                                    onClick={() => handleSectionNavigation(link.href)}
                                    className={`px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${currentActiveHash === link.href ? 'bg-black dark:bg-white text-white dark:text-black' : 'text-black/70 dark:text-white/70 hover:bg-black/5 dark:hover:bg-white/5'}`}
                                >
                                    {link.name}
                                </button>
                            ))}
                            <div className="h-px bg-black/10 dark:bg-white/10 my-2" />
                            {isAuthenticated ? (
                                <button onClick={() => { logout(); setMobileMenuOpen(false); }} className="px-4 py-3 rounded-xl text-sm font-semibold text-black/70 dark:text-white/70 hover:bg-black/5 dark:hover:bg-white/5 text-left transition-colors">
                                    Sign Out
                                </button>
                            ) : (
                                <button onClick={() => { navigate('/login'); setMobileMenuOpen(false); }} className="px-4 py-3 rounded-xl text-sm font-semibold text-black/70 dark:text-white/70 hover:bg-black/5 dark:hover:bg-white/5 text-left transition-colors">
                                    Sign In
                                </button>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.nav >
    );
}
