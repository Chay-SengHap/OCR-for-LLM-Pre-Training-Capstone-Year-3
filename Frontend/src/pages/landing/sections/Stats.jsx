import React from "react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import CountNumber from "../components/CountNumber";
import { ArrowUpRight } from "lucide-react";

export function Stats() {
    const { t } = useTranslation();

    return (
        <section id="why-we-do-it" className="py-20 md:py-28 px-4 sm:px-8 md:px-16 lg:px-24 xl:px-32 w-full bg-white text-zinc-900 border-b border-zinc-100">
            <div className="flex flex-col items-start max-w-4xl">
                <motion.div 
                    className="flex items-center gap-2" 
                    initial={{ y: -15, opacity: 0 }}
                    whileInView={{ y: 0, opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.1, type: "spring", stiffness: 320, damping: 70, mass: 1 }}
                >
                    <span className="size-2 rounded-full bg-lime-600"></span>
                    <span className="text-xs font-bold uppercase tracking-wider text-lime-700">
                        {t("landing.whyWeDoIt.badge", "WHY WE DO IT")}
                    </span>
                </motion.div>

                <motion.h2 
                    className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-zinc-950 mt-4 leading-tight tracking-tight max-w-3xl"
                    initial={{ y: 30, opacity: 0 }}
                    whileInView={{ y: 0, opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ type: "spring", stiffness: 240, damping: 70, mass: 1 }}
                >
                    {t("landing.whyWeDoIt.title", "Making Khmer Documents")}{" "}
                    <span className="text-lime-600">
                        {t("landing.whyWeDoIt.titleHighlight", "Machine-Readable.")}
                    </span>
                </motion.h2>

                <motion.p 
                    className="text-zinc-600 text-sm sm:text-base mt-4 max-w-2xl leading-relaxed"
                    initial={{ y: 30, opacity: 0 }}
                    whileInView={{ y: 0, opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.15, type: "spring", stiffness: 320, damping: 70, mass: 1 }}
                >
                    {t(
                        "landing.whyWeDoIt.description",
                        "Khmer is a low-resource language, and clean Khmer text is hard to find. Much of our literature and cultural knowledge exists only in printed books and physical archives where machines cannot use it. By building a verified ground-truth dataset, we help make printed Khmer literature searchable, reduce errors in Khmer language AI, and give researchers clean data for future fine-tuning and LLM pre-training."
                    )}
                </motion.p>

                <motion.a 
                    href="#features"
                    className="mt-6 inline-flex items-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white font-medium px-6 py-3 rounded-full text-xs sm:text-sm transition cursor-pointer active:scale-95 shadow-md shadow-zinc-900/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500" 
                    initial={{ y: 30, opacity: 0 }}
                    whileInView={{ y: 0, opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ type: "spring", stiffness: 320, damping: 70, mass: 1 }}
                >
                    <span>{t("landing.whyWeDoIt.viewFeatures", "Explore Key Features")}</span>
                    <ArrowUpRight size={16} aria-hidden="true" />
                </motion.a>
            </div>

            {/* Metric Counters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-6 max-w-5xl mt-16 md:mt-20 pt-10 border-t border-zinc-200">
                <div className="flex flex-col justify-center">
                    <span className="text-4xl sm:text-5xl font-extrabold text-zinc-950 tracking-tight">
                        <CountNumber from={0} to={5000} separator="," />+
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-zinc-500 mt-2 uppercase tracking-wide">
                        {t("landing.whyWeDoIt.stat1Title", "Verified Text & Image Pairs")}
                    </span>
                    <p className="text-xs text-zinc-400 mt-1">
                        {t("landing.whyWeDoIt.stat1Desc", "High-resolution scans checked by trained human annotators.")}
                    </p>
                </div>

                <div className="flex flex-col justify-center sm:border-l sm:border-zinc-200 sm:pl-8">
                    <span className="text-4xl sm:text-5xl font-extrabold text-lime-600 tracking-tight">
                        <CountNumber from={0} to={98} />%
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-zinc-500 mt-2 uppercase tracking-wide">
                        {t("landing.whyWeDoIt.stat2Title", "Character Accuracy (CER)")}
                    </span>
                    <p className="text-xs text-zinc-400 mt-1">
                        {t("landing.whyWeDoIt.stat2Desc", "Rigorous double-pass review eliminating typographical errors.")}
                    </p>
                </div>

                <div className="flex flex-col justify-center sm:border-l sm:border-zinc-200 sm:pl-8">
                    <span className="text-4xl sm:text-5xl font-extrabold text-zinc-950 tracking-tight">
                        100%
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-zinc-500 mt-2 uppercase tracking-wide">
                        {t("landing.whyWeDoIt.stat3Title", "Standardized UTF-8 Export")}
                    </span>
                    <p className="text-xs text-zinc-400 mt-1">
                        {t("landing.whyWeDoIt.stat3Desc", "Ready-to-train JSONL format compatible with HuggingFace & PyTorch.")}
                    </p>
                </div>
            </div>
        </section>
    );
}
