import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BrainCircuit, Code2, StickyNote, Globe } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const featureIconMap = {
    mentor: BrainCircuit,
    notes: StickyNote,
    practice: Code2,
    community: Globe
};

function formatMetricValue(value) {
    return new Intl.NumberFormat('en-US', {
        notation: Number(value) >= 1000 ? 'compact' : 'standard',
        maximumFractionDigits: 1
    }).format(Number(value || 0));
}

export default function Features({ snapshot, isLoadingSnapshot }) {
    const containerRef = useRef(null);
    const rightCardsRef = useRef([]);
    const featureCards = (snapshot?.featureCards?.length
        ? snapshot.featureCards
        : [{
            id: 'mentor',
            title: 'Live product usage',
            metricValue: snapshot?.recentActivity?.total || 0,
            metricLabel: 'actions in 7 days',
            description: 'This section is bound to backend activity. As learners use the platform, these cards update from DynamoDB-backed signals.'
        }]);

    useEffect(() => {
        let ctx = gsap.context(() => {
            // Animate each card scrubbed to the scroll position
            rightCardsRef.current.forEach((card) => {
                gsap.fromTo(card,
                    { opacity: 0, y: 150, scale: 0.95 },
                    {
                        opacity: 1,
                        y: 0,
                        scale: 1,
                        ease: "power2.out",
                        scrollTrigger: {
                            trigger: card,
                            start: "top 90%",
                            end: "top 45%",
                            scrub: 1,
                        }
                    }
                );
            });
        }, containerRef);

        return () => ctx.revert();
    }, []);

    return (
        <section ref={containerRef} id="features" className="w-full relative shrink-0 bg-transparent pointer-events-none pb-32 contain-paint" style={{ contentVisibility: 'auto' }}>
            <div className="flex flex-col items-start w-full max-w-7xl mx-auto z-10 pt-24 pb-12 px-4 sm:px-6 md:px-12">

                <div className="w-full flex flex-col lg:flex-row justify-between items-start gap-12 lg:gap-24 relative">

                    {/* Left Text (Pinned via Sticky) */}
                    <div className="w-full lg:w-5/12 lg:sticky top-32 pointer-events-auto h-fit liquid-glass p-5 sm:p-8 rounded-2xl sm:rounded-3xl theme-border shadow-[0_8px_32px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.3)] transition-colors duration-300">
                        <h2 className="text-3xl sm:text-4xl md:text-6xl font-bold tracking-tighter mb-4 sm:mb-6 text-black dark:text-white leading-[1.1]">
                            What You <br />
                            <span className="text-black/40 dark:text-white/40">Can Do.</span>
                        </h2>
                        <p className="text-black/60 dark:text-white/60 text-base sm:text-lg md:text-xl font-medium leading-relaxed">
                            {isLoadingSnapshot
                                ? 'Reading the live platform footprint from the database.'
                                : `These sections now reflect what users actually do in the product, not placeholder marketing blocks. Current momentum is strongest around ${snapshot?.narrative?.mostActiveTopic?.toLowerCase() || 'general learning'}.`}
                        </p>
                    </div>

                    {/* Right Grid (Scrolls) */}
                    <div className="w-full lg:w-7/12 flex flex-col gap-6 pointer-events-auto lg:mt-[20vh] lg:mb-[20vh]">
                        {featureCards.map((feature, i) => {
                            const Icon = featureIconMap[feature.id] || BrainCircuit;
                            return (
                                <div
                                    key={feature.id}
                                    ref={el => rightCardsRef.current[i] = el}
                                    className="liquid-glass p-5 sm:p-8 rounded-2xl sm:rounded-3xl theme-border shadow-[0_8px_32px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.3)] hover:shadow-[0_12px_40px_rgba(0,0,0,0.08)] dark:hover:shadow-[0_12px_40px_rgba(0,0,0,0.4)] transition-shadow duration-300 group will-change-transform contain-paint"
                                >
                                    <div className="w-10 h-10 sm:w-14 sm:h-14 bg-white dark:bg-slate-800 rounded-xl sm:rounded-2xl shadow-sm theme-border flex items-center justify-center mb-4 sm:mb-6 group-hover:scale-110 transition-transform duration-300">
                                        <Icon className="w-6 h-6 text-black dark:text-white" />
                                    </div>
                                    <div className="flex items-center justify-between gap-4 mb-2 sm:mb-3">
                                        <h3 className="text-xl sm:text-2xl font-bold text-black dark:text-white">{feature.title}</h3>
                                        <div className="text-right shrink-0">
                                            <p className="text-lg sm:text-xl font-black text-black dark:text-white">{formatMetricValue(feature.metricValue)}</p>
                                            <p className="text-[11px] uppercase tracking-[0.18em] text-black/40 dark:text-white/40">{feature.metricLabel}</p>
                                        </div>
                                    </div>
                                    <p className="text-black/60 dark:text-white/60 text-sm sm:text-base leading-relaxed">{feature.description}</p>
                                </div>
                            );
                        })}
                    </div>

                </div>
            </div>
        </section>
    );
}
