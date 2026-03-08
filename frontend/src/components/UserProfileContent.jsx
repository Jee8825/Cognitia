import React, { useState, useEffect } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
// eslint-disable-next-line no-unused-vars
import { useSpring, animated } from '@react-spring/web';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useAuth } from '../context/AuthContext';
import { fetchWithAuth } from '../utils/fetchWithAuth';
import { Calendar, Settings, Zap, Shield, HelpCircle, Loader2, Check } from 'lucide-react';

function cn(...inputs) {
    return twMerge(clsx(inputs));
}

function SpringToggle({ checked, onChange }) {
    const { x, bg } = useSpring({
        x: checked ? 24 : 2,
        bg: checked ? 'rgb(147, 51, 234)' : 'rgb(226, 232, 240)',
        config: { tension: 400, friction: 22, mass: 1 },
    });

    return (
        <animated.button
            onClick={onChange}
            style={{ backgroundColor: bg }}
            className="relative w-12 h-6 rounded-full shadow-inner outline-none shrink-0 cursor-pointer overflow-visible"
            aria-checked={checked}
        >
            <animated.div
                style={{ x }}
                className="absolute top-1 left-0 w-4 h-4 bg-white rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.15)] flex items-center justify-center pointer-events-none"
            >
                <AnimatePresence>
                    {checked && (
                        <motion.div
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            transition={{ type: "spring", stiffness: 500, damping: 30 }}
                        >
                            <Check className="w-2.5 h-2.5 text-purple-600 stroke-[3px]" />
                        </motion.div>
                    )}
                </AnimatePresence>
            </animated.div>
        </animated.button>
    );
}

export default function UserProfileContent() {
    const { logout } = useAuth();
    const [profile, setProfile] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);

    // Default settings
    const [preferences, setPreferences] = useState({
        dailySummary: true,
        inactivityAlert: true,
        feedbackDigest: true,
        quizSuggestion: true
    });

    useEffect(() => {
        fetchWithAuth('/api/auth/profile')
            .then(res => res.json())
            .then(data => {
                if (data.user) {
                    setProfile(data.user);
                    if (data.user.preferences) {
                        setPreferences(data.user.preferences);
                    }
                }
                setIsLoading(false);
            })
            .catch(err => {
                console.error("Failed to load profile:", err);
                setIsLoading(false);
            });
    }, []);

    const handleToggle = (key) => {
        setPreferences(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const handleSavePreferences = async () => {
        setIsSaving(true);
        setSaveSuccess(false);
        try {
            const res = await fetchWithAuth('/api/auth/preferences', {
                method: 'PUT',
                body: JSON.stringify({ preferences })
            });
            if (res.ok) {
                setSaveSuccess(true);
                setTimeout(() => setSaveSuccess(false), 3000);
            }
        } catch (error) {
            console.error("Failed to save preferences:", error);
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center h-[70vh] w-full">
                <Loader2 className="w-10 h-10 text-purple-500 animate-spin mb-4" />
                <p className="text-slate-500 dark:text-slate-400 font-medium">Loading profile...</p>
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="flex flex-col items-center justify-center h-[70vh] w-full">
                <p className="text-slate-500 dark:text-slate-400 font-medium">Could not load profile. Please try refreshing.</p>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20, transition: { duration: 0.2 } }}
            transition={{ duration: 0.6 }}
            className="flex flex-col gap-8 pt-6 pb-12 w-full max-w-4xl mx-auto"
        >
            <header>
                <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100">Your Profile</h1>
                <p className="text-slate-500 dark:text-slate-400 mt-2 font-medium">Manage your personal information and application settings.</p>
            </header>

            <div className="grid lg:grid-cols-3 gap-8">
                {/* Left Column - Profile Details */}
                <div className="lg:col-span-1 flex flex-col gap-6">
                    <motion.div
                        whileHover={{ y: -2 }}
                        className="w-full bg-white dark:bg-slate-900 rounded-3xl p-8 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.03)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] flex flex-col items-center text-center transition-all duration-300"
                    >
                        <div className="w-24 h-24 rounded-full bg-slate-100 dark:bg-slate-800 border-4 border-white dark:border-slate-700 shadow-lg flex items-center justify-center mb-4 relative overflow-hidden">
                            <span className="text-3xl font-bold text-slate-600 dark:text-slate-300">
                                {profile.name ? profile.name[0].toUpperCase() : 'U'}
                            </span>
                            <div className="absolute inset-0 bg-gradient-to-tr from-purple-500/20 to-transparent pointer-events-none"></div>
                        </div>
                        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">{profile.name}</h2>
                        <p className="text-slate-500 dark:text-slate-400 text-sm mb-4">{profile.email}</p>

                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-50 dark:liquid-glass border border-purple-100 dark:border-purple-800/50 mb-6">
                            <Zap className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                            <span className="text-sm font-bold text-purple-700 dark:text-purple-300">Pro Plan</span>
                        </div>

                        <div className="w-full h-px bg-slate-100 dark:bg-slate-800 my-2"></div>

                        <div className="w-full flex justify-between items-center py-3">
                            <span className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400"><Calendar className="w-4 h-4" /> Joined</span>
                            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                                {profile.createdAt ? new Date(profile.createdAt).toLocaleDateString() : 'Unknown'}
                            </span>
                        </div>
                        <div className="w-full flex justify-between items-center py-3">
                            <span className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400"><Shield className="w-4 h-4" /> Status</span>
                            <span className="text-sm font-semibold text-emerald-600">Active</span>
                        </div>

                        <button
                            onClick={logout}
                            className="mt-6 w-full py-3 px-4 rounded-xl border border-red-200 dark:border-red-800/50 text-red-600 dark:text-red-400 font-semibold text-sm hover:bg-red-50 dark:hover:bg-red-900/20 hover:border-red-300 transition-colors"
                        >
                            Sign Out
                        </button>
                    </motion.div>

                    {/* Support Card */}
                    <motion.div
                        whileHover={{ y: -2 }}
                        className="w-full bg-slate-800 rounded-3xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.06)] text-white transition-all duration-300 relative overflow-hidden"
                    >
                        <div className="absolute -right-6 -top-6 w-24 h-24 liquid-glass rounded-full blur-2xl"></div>
                        <HelpCircle className="w-6 h-6 text-purple-300 mb-3" />
                        <h3 className="font-bold text-lg mb-2">Need Support?</h3>
                        <p className="text-slate-300 text-sm mb-4 leading-relaxed">Having trouble with your AI Mentor or your subscription?</p>
                        <button className="w-full py-2.5 liquid-glass hover:liquid-glass rounded-xl font-semibold text-sm transition-colors liquid-glass">
                            Contact Support
                        </button>
                    </motion.div>
                </div>

                {/* Right Column - Settings & Preferences */}
                <div className="lg:col-span-2 flex flex-col gap-6">
                    <motion.div
                        className="w-full bg-white dark:bg-slate-900 rounded-3xl p-8 theme-border shadow-[0_8px_30px_rgba(0,0,0,0.03)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)]"
                    >
                        <div className="flex items-center gap-3 mb-6 pb-6 theme-border-b">
                            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:liquid-glass flex items-center justify-center text-purple-600 dark:text-purple-400">
                                <Settings className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Automation Settings</h2>
                                <p className="text-sm text-slate-500 dark:text-slate-400">Configure how the AI Mentor interacts with you via email.</p>
                            </div>
                        </div>

                        <div className="flex flex-col gap-6">

                            {/* Toggle Item */}
                            <div className="flex items-center justify-between group">
                                <div className="pr-12">
                                    <h4 className="font-semibold text-slate-800 dark:text-slate-100 text-sm mb-1">Daily Learning Summary</h4>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors">Receive a daily snapshot of your completed messages, quizzes, and learning streak.</p>
                                </div>
                                <SpringToggle
                                    checked={preferences.dailySummary}
                                    onChange={() => handleToggle('dailySummary')}
                                />
                            </div>

                            <div className="w-full h-px bg-slate-50 dark:bg-slate-800"></div>

                            {/* Toggle Item */}
                            <div className="flex items-center justify-between group">
                                <div className="pr-12">
                                    <h4 className="font-semibold text-slate-800 dark:text-slate-200 text-sm mb-1">Inactivity Alerts</h4>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors">Get a friendly reminder to maintain your streak if you haven't interacted in 2+ days.</p>
                                </div>
                                <SpringToggle
                                    checked={preferences.inactivityAlert}
                                    onChange={() => handleToggle('inactivityAlert')}
                                />
                            </div>

                            <div className="w-full h-px bg-slate-50 dark:bg-slate-800"></div>

                            {/* Toggle Item */}
                            <div className="flex items-center justify-between group">
                                <div className="pr-12">
                                    <h4 className="font-semibold text-slate-800 dark:text-slate-200 text-sm mb-1">Weekly Feedback Digest</h4>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors">Receive a detailed summary of how the LLM adapted to your feedback loop this week.</p>
                                </div>
                                <SpringToggle
                                    checked={preferences.feedbackDigest}
                                    onChange={() => handleToggle('feedbackDigest')}
                                />
                            </div>

                            <div className="w-full h-px bg-slate-50 dark:bg-slate-800"></div>

                            {/* Toggle Item */}
                            <div className="flex items-center justify-between group">
                                <div className="pr-12">
                                    <h4 className="font-semibold text-slate-800 dark:text-slate-200 text-sm mb-1">Smart Quiz Suggestions</h4>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors">Allow the Orchestrator to monitor your topics and automatically deploy a relevant summary quiz to test your retention.</p>
                                </div>
                                <SpringToggle
                                    checked={preferences.quizSuggestion}
                                    onChange={() => handleToggle('quizSuggestion')}
                                />
                            </div>

                        </div>

                        <div className="mt-8 pt-6 theme-border-t flex items-center justify-between">
                            <span className="text-sm text-slate-500 dark:text-slate-400">
                                {saveSuccess ? (
                                    <span className="text-emerald-500 font-semibold flex items-center gap-1">
                                        <Shield className="w-4 h-4" /> Preferences saved securely
                                    </span>
                                ) : "Your changes require saving."}
                            </span>
                            <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={handleSavePreferences}
                                disabled={isSaving}
                                className={cn(
                                    "px-6 py-2.5 font-semibold rounded-xl shadow-md transition-colors flex items-center gap-2 outline-none",
                                    saveSuccess ? "bg-emerald-500 text-white hover:bg-emerald-600" : "bg-black hover:bg-slate-800 dark:hover:bg-slate-700 text-white",
                                    isSaving && "opacity-70 cursor-not-allowed"
                                )}
                            >
                                <AnimatePresence mode="wait">
                                    {isSaving ? (
                                        <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        </motion.div>
                                    ) : saveSuccess ? (
                                        <motion.div key="success" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                                            <Check className="w-4 h-4" />
                                        </motion.div>
                                    ) : null}
                                </AnimatePresence>
                                {saveSuccess ? "Saved Successfully" : isSaving ? "Saving..." : "Save Preferences"}
                            </motion.button>
                        </div>

                    </motion.div>
                </div>
            </div>
        </motion.div>
    );
}
