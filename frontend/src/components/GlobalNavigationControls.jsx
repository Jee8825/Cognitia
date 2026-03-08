import React, { useEffect, useMemo } from 'react';
import { ArrowLeft, ArrowRight, Home, RefreshCw } from 'lucide-react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';

function getHistoryIndex() {
    if (typeof window === 'undefined') return 0;
    const value = Number(window.history?.state?.idx);
    return Number.isFinite(value) ? value : 0;
}

function resolveRouteMeta(pathname, routes) {
    return routes.find((route) => {
        if (route.path === pathname) return true;
        return Boolean(matchPath({ path: route.path, end: true }, pathname));
    });
}

function isTypingTarget(target) {
    if (!target) return false;
    const tag = target.tagName?.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

export default function GlobalNavigationControls({ routes = [] }) {
    const location = useLocation();
    const navigate = useNavigate();
    const historyIndex = getHistoryIndex();

    const activeRoute = useMemo(() => resolveRouteMeta(location.pathname, routes), [location.pathname, routes]);
    const canGoBack = historyIndex > 0;
    const canGoForward = typeof window !== 'undefined' ? window.history.length > historyIndex + 1 : false;
    const isLandingRoute = activeRoute?.id?.startsWith('landing');

    useEffect(() => {
        if (!activeRoute || activeRoute.showGlobalNavigation === false) return undefined;

        const handleKeyDown = (event) => {
            if (isTypingTarget(event.target)) return;
            if (event.defaultPrevented) return;

            if (event.key === '[') {
                event.preventDefault();
                if (canGoBack) navigate(-1);
                return;
            }

            if (event.key === ']') {
                event.preventDefault();
                navigate(1);
                return;
            }

            if (event.key.toLowerCase() === 'h') {
                event.preventDefault();
                navigate('/');
                return;
            }

            if (event.key.toLowerCase() === 'r' && !event.metaKey && !event.ctrlKey) {
                event.preventDefault();
                window.location.reload();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [activeRoute, canGoBack, navigate]);

    if (!activeRoute || activeRoute.showGlobalNavigation === false) {
        return null;
    }

    const controlButtonClass = 'w-9 h-9 rounded-lg theme-border bg-white/90 dark:bg-slate-900/90 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

    const containerClass = isLandingRoute
        ? 'hidden md:flex fixed right-3 sm:right-4 z-[70] flex-col items-end gap-2 pointer-events-none'
        : 'hidden md:flex fixed right-3 sm:right-4 md:right-auto md:left-[60%] lg:left-[62%] md:-translate-x-1/2 z-[70] items-center gap-2 pointer-events-none';

    return (
        <div
            className={containerClass}
            style={{ top: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)' }}
        >
            {isLandingRoute ? (
                <>
                    <div className="pointer-events-auto px-3 py-1.5 rounded-full liquid-glass theme-border text-[11px] font-bold tracking-wide text-slate-600 dark:text-slate-300 shadow-sm max-w-[180px] truncate">
                        {activeRoute.label}
                    </div>

                    <div className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-xl liquid-glass theme-border shadow-lg">
                        <button
                            type="button"
                            aria-label="Go Back"
                            title="Go Back"
                            onClick={() => navigate(-1)}
                            disabled={!canGoBack}
                            className={controlButtonClass}
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </button>

                        <button
                            type="button"
                            aria-label="Go Forward"
                            title="Go Forward"
                            onClick={() => navigate(1)}
                            disabled={!canGoForward}
                            className={controlButtonClass}
                        >
                            <ArrowRight className="w-4 h-4" />
                        </button>

                        <button
                            type="button"
                            aria-label="Reload Page"
                            title="Reload Page"
                            onClick={() => window.location.reload()}
                            className={controlButtonClass}
                        >
                            <RefreshCw className="w-4 h-4" />
                        </button>

                        {location.pathname !== '/' && (
                            <button
                                type="button"
                                aria-label="Go to Home"
                                title="Go to Home"
                                onClick={() => navigate('/')}
                                className={controlButtonClass}
                            >
                                <Home className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                </>
            ) : (
                <>
                    <div className="pointer-events-auto px-3 py-1.5 rounded-full liquid-glass theme-border text-[11px] font-bold tracking-wide text-slate-600 dark:text-slate-300 shadow-sm max-w-[180px] truncate">
                        {activeRoute.label}
                    </div>

                    <div className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-xl liquid-glass theme-border shadow-lg">
                        <button
                            type="button"
                            aria-label="Go Back"
                            title="Go Back"
                            onClick={() => navigate(-1)}
                            disabled={!canGoBack}
                            className={controlButtonClass}
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </button>

                        <button
                            type="button"
                            aria-label="Go Forward"
                            title="Go Forward"
                            onClick={() => navigate(1)}
                            disabled={!canGoForward}
                            className={controlButtonClass}
                        >
                            <ArrowRight className="w-4 h-4" />
                        </button>

                        <button
                            type="button"
                            aria-label="Reload Page"
                            title="Reload Page"
                            onClick={() => window.location.reload()}
                            className={controlButtonClass}
                        >
                            <RefreshCw className="w-4 h-4" />
                        </button>

                        {location.pathname !== '/' && (
                            <button
                                type="button"
                                aria-label="Go to Home"
                                title="Go to Home"
                                onClick={() => navigate('/')}
                                className={controlButtonClass}
                            >
                                <Home className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                </>
            )}
        </div>
    );
}
