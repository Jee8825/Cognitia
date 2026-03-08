// eslint-disable-next-line no-unused-vars
import { motion } from "framer-motion";
// eslint-disable-next-line no-unused-vars
import { cn } from "@/lib/utils";

export function StaggeredText({ text, className }) {
    const words = text.split(" ");

    const container = {
        hidden: { opacity: 0 },
        visible: (i = 1) => ({
            opacity: 1,
            transition: { staggerChildren: 0.05, delayChildren: 0.04 * i },
        }),
    };

    const child = {
        visible: {
            opacity: 1,
            y: 0,
            transition: {
                type: "spring",
                damping: 12,
                stiffness: 100,
            },
        },
        hidden: {
            opacity: 0,
            y: 20,
            transition: {
                type: "spring",
                damping: 12,
                stiffness: 100,
            },
        },
    };

    let charIndex = 0;

    return (
        <motion.div
            style={{ overflow: "hidden", display: "flex", flexWrap: "wrap", justifyContent: "center" }}
            variants={container}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className={className}
        >
            {words.map((word, wordIdx) => (
                <span key={wordIdx} style={{ whiteSpace: "nowrap", display: "inline-flex" }}>
                    {Array.from(word).map((letter) => {
                        const key = charIndex++;
                        return (
                            <motion.span variants={child} key={key}>
                                {letter}
                            </motion.span>
                        );
                    })}
                    {wordIdx < words.length - 1 && (
                        <motion.span variants={child} key={charIndex++}>
                            {"\u00A0"}
                        </motion.span>
                    )}
                </span>
            ))}
        </motion.div>
    );
}
