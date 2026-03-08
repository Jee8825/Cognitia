import React, { Suspense, useState } from 'react';
import Spline from '@splinetool/react-spline';
import splineUrl from '../spline/Dashboard-R4X Bot Spline Code.splinecode?url';

export default function DashboardSplineModel() {
    const [hasSplineError, setHasSplineError] = useState(false);

    return (
        <div className="w-full h-full relative group">
            <Suspense fallback={
                <div className="w-full h-full bg-slate-100/50 dark:liquid-glass flex flex-col items-center justify-center animate-pulse gap-3">
                    <div className="w-8 h-8 border-4 border-purple-200 border-t-purple-600 rounded-full animate-spin"></div>
                    <span className="text-sm font-semibold text-slate-400 font-sans tracking-wide">Loading R4X Bot...</span>
                </div>
            }>
                {hasSplineError ? (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-50 via-violet-50 to-cyan-50 dark:from-indigo-950 dark:via-violet-950 dark:to-cyan-950">
                        <div className="rounded-2xl theme-border liquid-glass dark:bg-slate-900/85 px-5 py-3 text-sm font-semibold text-slate-500 shadow-sm">
                            3D preview unavailable right now.
                        </div>
                    </div>
                ) : (
                    <Spline
                        scene={splineUrl}
                        onError={() => setHasSplineError(true)}
                    />
                )}
            </Suspense>

            {/* Subtle overlay gradient to blend with layout */}
            <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#fcfcfc] pointer-events-none opacity-40"></div>
        </div>
    );
}
