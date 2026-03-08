import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion } from 'framer-motion';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Home from './Home';
import Features from './Features';
import About from './About';
import { resolveApiUrl } from '../utils/apiBaseUrl';
import { useAuth } from '../context/AuthContext';

const SplineModel3D = lazy(() => import('../components/SplineModel3D'));

const EMPTY_SNAPSHOT = {
    heroMetrics: [],
    featureCards: [],
    recentActivity: {
        chats: 0,
        notes: 0,
        flashcards: 0,
        quizzes: 0,
        peerPosts: 0,
        feedback: 0,
        total: 0
    },
    topTopics: [],
    topContributors: [],
    sentiment: {
        positiveFeedbackRate: 0,
        totalFeedback: 0
    },
    narrative: {
        mostActiveTopic: 'General learning',
        summary: 'Platform metrics will appear here as real learner activity lands in the database.',
        subsummary: 'This view is wired for live backend data instead of placeholder copy.'
    },
    totals: {
        learners: 0,
        chats: 0,
        notes: 0,
        flashcards: 0,
        quizzes: 0,
        peerPosts: 0,
        totalMessages: 0,
        totalComments: 0,
        totalRatings: 0,
        feedbackCount: 0,
        studyAssets: 0,
        communitySignals: 0,
        averageQuizScore: 0
    }
};

export default function Landing() {
    const { isAuthenticated } = useAuth();
    const [snapshot, setSnapshot] = useState(EMPTY_SNAPSHOT);
    const [isLoadingSnapshot, setIsLoadingSnapshot] = useState(true);
    const [snapshotError, setSnapshotError] = useState('');

    useEffect(() => {
        const controller = new AbortController();

        async function loadSnapshot() {
            try {
                setIsLoadingSnapshot(true);
                const response = await fetch(resolveApiUrl('/api/ai/landing'), { signal: controller.signal });
                if (!response.ok) {
                    throw new Error(`Landing snapshot request failed with ${response.status}`);
                }
                const data = await response.json();
                setSnapshot({ ...EMPTY_SNAPSHOT, ...data });
                setSnapshotError('');
            } catch (error) {
                if (error.name === 'AbortError') return;
                console.error('Failed to load landing snapshot:', error);
                setSnapshotError('Live platform data is currently unavailable.');
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoadingSnapshot(false);
                }
            }
        }

        loadSnapshot();
        return () => controller.abort();
    }, []);

    const primaryCta = useMemo(() => (
        isAuthenticated
            ? { label: 'Open Dashboard', path: '/dashboard' }
            : { label: 'Create Workspace', path: '/signup' }
    ), [isAuthenticated]);

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="w-full h-full font-sans overflow-x-hidden relative bg-transparent text-black dark:text-white transition-colors duration-500"
        >
            <div className="fixed inset-0 z-0 pointer-events-none bg-[#fafafa] dark:bg-slate-950 transition-colors duration-500">
                <div className="absolute inset-0 z-0 pointer-events-auto">
                    <Suspense fallback={null}>
                        <SplineModel3D />
                    </Suspense>
                </div>
            </div>
            <div className="relative z-10 w-full flex-col flex pointer-events-none">
                <Navbar />
                <main className="w-full flex-col flex">
                    <Home
                        snapshot={snapshot}
                        isLoadingSnapshot={isLoadingSnapshot}
                        snapshotError={snapshotError}
                        primaryCta={primaryCta}
                    />
                    <Features
                        snapshot={snapshot}
                        isLoadingSnapshot={isLoadingSnapshot}
                    />
                    <About
                        snapshot={snapshot}
                        isLoadingSnapshot={isLoadingSnapshot}
                        snapshotError={snapshotError}
                        primaryCta={primaryCta}
                    />
                    <Footer />
                </main>
            </div>
        </motion.div>
    );
}
