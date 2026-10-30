import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ShieldCheck, Database, FileText, Cpu, Users } from "lucide-react";

export function WhyChooseUs() {
    const { t } = useTranslation();
    const [activeFeature, setActiveFeature] = useState(0);

    const features = [
        {
            icon: ShieldCheck,
            title: t("landing.features.items.0.title", "Verified ground-truth dataset"),
            description: t(
                "landing.features.items.0.description",
                "Every scanned document page is paired with verified ground-truth text, eliminating hallucinations and ensuring high data fidelity for Khmer LLM pre-training."
            ),
            badge: "Zero Hallucination",
        },
        {
            icon: Database,
            title: t("landing.features.items.1.title", "Standardized JSONL export"),
            description: t(
                "landing.features.items.1.description",
                "Seamlessly export paired text and images formatted directly for modern vision-language models, PyTorch dataloaders, and HuggingFace pipelines."
            ),
            badge: "HuggingFace Ready",
        },
        {
            icon: FileText,
            title: t("landing.features.items.2.title", "Dual review & quality control"),
            description: t(
                "landing.features.items.2.description",
                "Integrated review loops between annotators and advisors guarantee that complex ligatures, subscript consonants, and vintage typography are accurately transcribed."
            ),
            badge: "Double-Pass QA",
        },
        {
            icon: Cpu,
            title: t("landing.features.items.3.title", "Pre-filled OCR intelligence"),
            description: t(
                "landing.features.items.3.description",
                "Reviewers verify intelligent machine pre-filled text rather than typing from scratch, accelerating dataset curation throughput."
            ),
            badge: "High Throughput",
        },
        {
            icon: Users,
            title: t("landing.features.items.4.title", "Collaborative workspace"),
            description: t(
                "landing.features.items.4.description",
                "Engineered for teachers, student annotators, and researchers to review document batches collaboratively with assigned queues and progress metrics."
            ),
            badge: "Multi-Role Queues",
        },
    ];

    return (
        <section
            id="features"
            aria-labelledby="features-title"
            className="py-24 sm:py-32 px-4 sm:px-8 md:px-12 lg:px-16 w-full bg-[#090b0e] text-zinc-100 border-t border-b border-zinc-800/80 relative overflow-hidden"
        >
            {/* Subtle atmospheric glow */}
            <div
                className="absolute top-1/4 right-0 w-96 h-96 rounded-full pointer-events-none opacity-10 blur-3xl select-none"
                style={{
                    background:
                        "radial-gradient(circle, rgba(56, 189, 248, 0.2) 0%, transparent 70%)",
                }}
                aria-hidden="true"
            />

            <div className="max-w-7xl mx-auto relative z-10">
                {/* Section Header */}
                <div className="max-w-3xl mb-16 sm:mb-20">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-zinc-800 bg-zinc-900/70 text-xs text-zinc-400 mb-5 font-mono">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-400" aria-hidden="true" />
                        <span>{t("landing.features.badge", "Features")}</span>
                        <span className="text-zinc-600">/</span>
                        <span>{t("landing.features.badgeSub", "Platform Capabilities")}</span>
                    </div>

                    <h2
                        id="features-title"
                        className="text-3xl sm:text-4xl lg:text-5xl font-medium tracking-[-0.03em] text-white leading-tight mb-4"
                    >
                        {t(
                            "landing.features.title",
                            "Built specifically for the nuances of Khmer script"
                        )}
                    </h2>

                    <p className="text-zinc-400 text-sm sm:text-base leading-relaxed max-w-[58ch]">
                        {t(
                            "landing.features.subtitle",
                            "From stacked subscripts to aged historical newsprints, our verification tools turn fragile paper archives into clean machine-readable corpora."
                        )}
                    </p>
                </div>

                {/* Features Grid: Modern 3-column cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                    {features.map((feature, idx) => {
                        const Icon = feature.icon;
                        const isSelected = activeFeature === idx;

                        return (
                            <div
                                key={idx}
                                onClick={() => setActiveFeature(idx)}
                                className={`cursor-pointer rounded-2xl p-6 sm:p-8 border transition-all duration-300 flex flex-col justify-between ${
                                    isSelected
                                        ? "bg-zinc-900/80 border-sky-500/50 shadow-lg shadow-sky-500/5"
                                        : "bg-zinc-900/30 hover:bg-zinc-900/50 border-zinc-800/80 hover:border-zinc-700"
                                }`}
                            >
                                <div>
                                    <div className="flex items-center justify-between mb-6">
                                        <div
                                            className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-colors ${
                                                isSelected
                                                    ? "bg-sky-500/10 border-sky-500/30 text-sky-400"
                                                    : "bg-zinc-800/50 border-zinc-700/50 text-zinc-400"
                                            }`}
                                        >
                                            <Icon className="w-5 h-5" aria-hidden="true" />
                                        </div>
                                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-800/80 text-zinc-400 border border-zinc-700/60">
                                            {feature.badge}
                                        </span>
                                    </div>

                                    <h3 className="text-base sm:text-lg font-medium text-white mb-2.5">
                                        {feature.title}
                                    </h3>

                                    <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed font-normal">
                                        {feature.description}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
