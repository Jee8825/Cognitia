import React from "react";
// eslint-disable-next-line no-unused-vars
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export const BackgroundBeams = ({ className }) => {
    return (
        <div
            className={cn(
                "absolute inset-0 z-0 flex h-full w-full overflow-hidden pointer-events-none",
                className
            )}
        >
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#e5e7eb_1px,transparent_1px),linear-gradient(to_bottom,#e5e7eb_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-30" />

            {/* Fewer beams + will-change for GPU layer; lighter blur for performance */}
            <motion.div
                initial={{ y: "-100vh" }}
                animate={{ y: "150vh" }}
                transition={{ duration: 6, repeat: Infinity, ease: "linear", delay: 0 }}
                className="absolute top-0 left-[20%] w-[20px] h-[400px] bg-gradient-to-b from-transparent via-slate-800 to-transparent blur-[2px] opacity-50 rounded-full will-change-transform"
            />
            <motion.div
                initial={{ y: "-100vh" }}
                animate={{ y: "150vh" }}
                transition={{ duration: 8, repeat: Infinity, ease: "linear", delay: 2 }}
                className="absolute top-0 left-[50%] w-[28px] h-[500px] bg-gradient-to-b from-transparent via-white to-transparent blur-[3px] opacity-70 rounded-full will-change-transform"
            />
            <motion.div
                initial={{ y: "-100vh" }}
                animate={{ y: "150vh" }}
                transition={{ duration: 7, repeat: Infinity, ease: "linear", delay: 1 }}
                className="absolute top-0 left-[80%] w-[16px] h-[350px] bg-gradient-to-b from-transparent via-slate-700 to-transparent blur-[2px] opacity-50 rounded-full will-change-transform"
            />
        </div>
    );
};
