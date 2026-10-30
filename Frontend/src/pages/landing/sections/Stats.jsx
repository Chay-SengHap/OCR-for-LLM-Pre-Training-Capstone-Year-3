import React from "react";
import { useTranslation } from "react-i18next";
import CountNumber from "../components/CountNumber";

export function Stats() {
    const { t } = useTranslation();

    const metrics = [
        {
            value: 5000,
            suffix: "+",
            title: t("landing.whyWeDoIt.stat1Title", "Verified document pages"),
            description: t(
                "landing.whyWeDoIt.stat1Desc",
                "Real historical book and newspaper pages carefully checked line by line."
            ),
        },
        {
            value: 98,
            suffix: "%",
            title: t("landing.whyWeDoIt.stat2Title", "High accuracy rate"),
            description: t(
                "landing.whyWeDoIt.stat2Desc",
                "Reviewers correct spelling mistakes and missing Khmer letters to match the original scan."
            ),
        },
        {
            value: 2,
            suffix: "x",
            title: t("landing.whyWeDoIt.stat3Title", "Double-checked review"),
            description: t(
                "landing.whyWeDoIt.stat3Desc",
                "Every page is reviewed twice by different team members so AI models learn from clean data."
            ),
        },
    ];

    return (
        <section
            id="why-we-do-it"
            aria-labelledby="why-title"
            className="py-24 sm:py-32 px-4 sm:px-8 md:px-12 lg:px-16 w-full bg-[var(--page)] text-[var(--ink)] border-t border-b border-[var(--line)] relative overflow-hidden transition-colors duration-200"
        >
            {/* Subtle background glow */}
            <div
                className="absolute top-1/2 left-0 w-96 h-96 rounded-full pointer-events-none opacity-5 blur-3xl select-none"
                style={{
                    background:
                        "radial-gradient(circle, var(--brand) 0%, transparent 70%)",
                }}
                aria-hidden="true"
            />

            <div className="max-w-7xl mx-auto relative z-10">
                {/* Editorial Top Split: Heading on Left, Narrative on Right */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-start pb-16 sm:pb-20">
                    <div className="lg:col-span-6 flex flex-col items-start">
                        {/* Section Tag */}
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--line)] bg-[var(--chip)] text-xs text-[var(--chip-text)] mb-5 font-mono">
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--green)]" aria-hidden="true" />
                            <span>{t("landing.whyWeDoIt.badge", "Why we do it")}</span>
                        </div>

                        {/* Heading: weight 500, tight tracking */}
                        <h2
                            id="why-title"
                            className="text-2xl sm:text-4xl lg:text-5xl font-medium tracking-[-0.03em] leading-tight text-[var(--ink)] max-w-xl"
                        >
                            {t("landing.whyWeDoIt.fullTitle", "Making historical Khmer documents machine-readable")}
                        </h2>
                    </div>

                    <div className="lg:col-span-6 flex flex-col items-start space-y-6">
                        {/* Body narrative in clear, simple English */}
                        <p className="text-[var(--muted)] text-sm sm:text-base leading-relaxed max-w-[56ch]">
                            {t(
                                "landing.whyWeDoIt.description",
                                "Much of Cambodia's literature and history exists only in printed books that computers cannot read. Our platform allows volunteers and reviewers to verify scanned pages, fixing errors so that Khmer text can be searched online and used to train future Khmer AI."
                            )}
                        </p>

                        {/* Active CTA button pointing to research team */}
                        <a
                            href="#team"
                            className="inline-flex items-center justify-center px-6 py-2.5 rounded-full text-xs sm:text-sm font-medium border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--chip)] text-[var(--ink)] transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                        >
                            {t("landing.whyWeDoIt.viewTeam", "Meet our research team")}
                        </a>
                    </div>
                </div>

                {/* Benchmark Metric Cards in simple English */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-12 border-t border-[var(--line)]">
                    {metrics.map((metric, idx) => (
                        <div
                            key={idx}
                            className="p-6 sm:p-8 rounded-2xl bg-[var(--card)] border border-[var(--line)] shadow-sm hover:border-[var(--brand)] transition-colors flex flex-col justify-between"
                        >
                            <div>
                                {/* Number with animated count */}
                                <div className="text-3xl sm:text-4xl lg:text-5xl font-medium tracking-tight text-[var(--ink)] font-sans mb-3">
                                    <CountNumber from={0} to={metric.value} separator="," />
                                    <span>{metric.suffix}</span>
                                </div>

                                {/* Metric title in simple English */}
                                <h3 className="text-sm sm:text-base font-medium text-[var(--ink)] mb-2">
                                    {metric.title}
                                </h3>

                                {/* Clear, simple description */}
                                <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed font-normal">
                                    {metric.description}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
