import React from "react";
import { Sparkles, ArrowRight, BookOpen } from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import heroImg from "../assets/cadt-building.jpg";

export function HeroSection() {
    const navigate = useNavigate();
    const { t } = useTranslation();

    return (
        <section 
            id="overview"
            className="relative flex flex-col items-center min-h-[90vh] justify-center bg-zinc-950 bg-cover bg-center bg-no-repeat px-4 sm:px-6 w-full pt-28 pb-20 overflow-hidden" 
            style={{ backgroundImage: `linear-gradient(rgba(9, 9, 11, 0.72), rgba(9, 9, 11, 0.85)), url(${heroImg})` }}
        >
            {/* Ambient Background Glow */}
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-lime-500/15 rounded-full blur-3xl pointer-events-none" />

            {/* Pill Badge */}
            <motion.div 
                className="bg-zinc-900/80 backdrop-blur-md text-xs sm:text-sm text-zinc-200 pl-3 pr-4 py-1.5 rounded-full flex items-center gap-2 border border-zinc-700/60 shadow-lg mb-4" 
                initial={{ y: -20, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.15, type: "spring", stiffness: 320, damping: 70, mass: 1 }}
            >
                <Sparkles size={15} className="text-lime-400" aria-hidden="true" />
                <span className="font-medium">
                    {t("landing.hero.badge", "OCR for Khmer LLM Pre-Training")}
                </span>
                <span className="bg-lime-500/20 text-lime-400 text-[10px] font-semibold px-2 py-0.5 rounded-full ml-1">
                    {t("landing.hero.subBadge", "Capstone I · Group 12")}
                </span>
            </motion.div>

            {/* Main Headline */}
            <motion.h1 
                className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl text-white font-extrabold max-w-4xl text-center mt-2 leading-[1.2] tracking-tight" 
                initial={{ y: 40, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ type: "spring", stiffness: 240, damping: 70, mass: 1 }}
            >
                {t("landing.hero.titlePrefix", "Bringing Printed")}{" "}
                <span className="text-lime-400 underline decoration-lime-500/40 underline-offset-8">
                    {t("landing.hero.titleHighlight", "Khmer Text")}
                </span>{" "}
                {t("landing.hero.titleSuffix", "into the Digital AI Future")}
            </motion.h1>

            {/* Subheading */}
            <motion.p 
                className="text-zinc-300 text-sm sm:text-base md:text-lg max-w-2xl text-center mt-5 leading-relaxed font-normal" 
                initial={{ y: 30, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.2, type: "spring", stiffness: 320, damping: 70, mass: 1 }}
            >
                {t(
                    "landing.hero.subtitle",
                    "A collaborative web annotation platform for verifying and correcting historical and contemporary Khmer document images against pre-filled text — building verified ground truth for Khmer OCR and Large Language Models."
                )}
            </motion.p>

            {/* Action Buttons */}
            <motion.div 
                className="flex flex-wrap items-center justify-center gap-4 mt-8 z-10"
                initial={{ y: 30, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3, type: "spring", stiffness: 320, damping: 70, mass: 1 }}
            >
                <button 
                    type="button"
                    onClick={() => navigate('/login')}
                    className="flex items-center gap-2 bg-lime-500 hover:bg-lime-400 text-zinc-950 font-bold px-7 py-3.5 rounded-full text-sm cursor-pointer transition-all duration-200 active:scale-95 shadow-lg shadow-lime-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400"
                >
                    <span>{t("landing.hero.launchWorkspace", "Launch Workspace")}</span>
                    <ArrowRight size={16} aria-hidden="true" />
                </button>

                <a 
                    href="#team"
                    className="flex items-center gap-2 border border-zinc-700 bg-zinc-900/80 hover:bg-zinc-800 text-zinc-100 px-6 py-3.5 rounded-full text-sm font-semibold cursor-pointer transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400"
                >
                    <BookOpen size={16} className="text-lime-400" aria-hidden="true" />
                    <span>{t("landing.hero.exploreWorkflow", "Explore Workflow")}</span>
                </a>
            </motion.div>
        </section>
    );
}
