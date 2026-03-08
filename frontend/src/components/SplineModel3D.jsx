import React, { Suspense, lazy } from 'react';
import Spline from '@splinetool/react-spline';
import splineUrl from '../spline/Nexbot Robot Concept.splinecode?url';

const BackgroundBeams = lazy(() => import('./ui/background-beams').then(m => ({ default: m.BackgroundBeams })));

import ErrorBoundary from './ErrorBoundary';

export default function SplineModel3D() {
    const [hasError, setHasError] = React.useState(false);

    if (hasError) {
        return <div className="absolute inset-0 bg-slate-50 dark:bg-slate-950 -z-10" />;
    }

    return (
        <ErrorBoundary fallback={<div className="absolute inset-0 bg-slate-50 dark:bg-slate-950 -z-10" />}>
            <div className="w-full h-full absolute inset-0 flex items-center justify-center bg-transparent contain-paint">
                {/* Ambient glow: light gradient only (no backdrop-filter + huge blur) for faster paint */}
                <div className="absolute inset-0 bg-gradient-to-br from-slate-100/80 to-transparent dark:from-slate-900/50 dark:to-transparent -z-20 pointer-events-none" aria-hidden="true" />

                <Suspense fallback={<div className="text-black dark:text-white text-sm font-medium opacity-60">Loading 3D…</div>}>
                    <Spline
                        scene={splineUrl}
                        className="w-full h-full object-cover z-0"
                        onLoad={(splineApp) => {
                            // Extra safety: check if the object exists before any frame logic
                            if (!splineApp) setHasError(true);
                        }}
                        onError={(e) => {
                            console.error("Spline Error:", e);
                            setHasError(true);
                        }}
                    />
                </Suspense>

                <Suspense fallback={null}>
                    <div className="absolute inset-0 z-10 pointer-events-none mix-blend-overlay">
                        <BackgroundBeams />
                    </div>
                </Suspense>
            </div>
        </ErrorBoundary>
    );
}
