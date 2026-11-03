import React from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import heroImg from "../assets/cadt-building.jpg";

export function HeroSection() {
    const navigate = useNavigate();
    const { t } = useTranslation();

    return (
        <section
            id="overview"
            aria-labelledby="hero-title"
            className="relative w-full min-h-[90vh] flex items-center justify-center bg-[var(--page)] text-[var(--ink)] px-4 sm:px-8 md:px-12 lg:px-16 pt-32 pb-20 overflow-hidden transition-colors duration-250"
        >
            {/* Ambient background glow using theme brand accent */}
            <div
                className="absolute -top-40 right-10 w-[550px] h-[550px] rounded-full pointer-events-none opacity-20 blur-3xl select-none"
                style={{
                    background:
                        "radial-gradient(circle, color-mix(in srgb, var(--brand) 30%, transparent) 0%, color-mix(in srgb, var(--brand) 10%, transparent) 50%, transparent 70%)",
                }}
                aria-hidden="true"
            />

            {/* Layout grid watermark using theme line color */}
            <div
                className="absolute inset-0 pointer-events-none opacity-[0.4] select-none"
                style={{
                    backgroundImage:
                        "linear-gradient(var(--line-subtle) 1px, transparent 1px), linear-gradient(90deg, var(--line-subtle) 1px, transparent 1px)",
                    backgroundSize: "40px 40px",
                }}
                aria-hidden="true"
            />

            <div className="relative z-10 w-full max-w-7xl mx-auto">
                {/* Two-column Layout: Left = Content, Right = Photo */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
                    {/* Left Column: Left-aligned typography */}
                    <div className="lg:col-span-6 flex flex-col items-start text-left">
                        {/* Project identifier tag */}
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--line)] bg-[var(--card)] text-xs text-[var(--muted)] mb-6 font-mono shadow-xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--brand)]" aria-hidden="true" />
                            <span>{t("landing.hero.subBadge", "Capstone I, Group 12")}</span>
                            <span className="text-[var(--muted)] opacity-60">/</span>
                            <span>{t("landing.hero.badge", "OCR for Khmer LLM Pre-Training")}</span>
                        </div>

                        {/* Main Headline: weight 500, tight tracking */}
                        <h1
                            id="hero-title"
                            className="text-3xl sm:text-5xl lg:text-[3.5rem] font-medium tracking-[-0.03em] leading-[1.14] text-[var(--ink)]"
                        >
                            {t("landing.hero.titlePart1", "Bringing printed ")}
                            <span className="text-lime-600 dark:text-[var(--brand)] font-semibold">
                                {t("landing.hero.titleHighlight1", "Khmer")}
                            </span>
                            {t("landing.hero.titlePart2", " text into the digital ")}
                            <span className="text-lime-600 dark:text-[var(--brand)] font-semibold">
                                {t("landing.hero.titleHighlight2", "AI")}
                            </span>
                            {t("landing.hero.titlePart3", " future")}
                        </h1>

                        {/* Subcopy */}
                        <p className="mt-6 text-base sm:text-lg text-[var(--muted)] max-w-[54ch] leading-relaxed font-normal">
                            {t(
                                "landing.hero.subtitle",
                                "A collaborative web annotation platform for verifying and correcting historical and contemporary Khmer document images against pre-filled text, building verified ground truth for Khmer OCR and Large Language Models."
                            )}
                        </p>

                        {/* Active CTAs */}
                        <div className="mt-8 flex flex-wrap items-center gap-3.5 w-full sm:w-auto">
                            <button
                                type="button"
                                onClick={() => navigate("/login")}
                                className="inline-flex items-center justify-center px-7 py-3 rounded-full text-sm font-semibold bg-[var(--brand)] text-[var(--brand-active)] hover:opacity-90 transition-opacity shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                            >
                                {t("landing.hero.launchWorkspace", "Launch workspace")}
                            </button>

                            <a
                                href="#why-we-do-it"
                                className="inline-flex items-center justify-center px-6 py-3 rounded-full text-sm font-medium border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--chip)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                            >
                                {t("landing.hero.exploreWorkflow", "Explore workflow")}
                            </a>
                        </div>

                        {/* Contextual stats directly under CTAs */}
                        <div className="mt-10 pt-6 border-t border-[var(--line)] flex items-center gap-8 text-xs text-[var(--muted)] font-mono">
                            <div>
                                <span className="text-[var(--ink)] font-semibold block text-sm">300+ DPI</span>
                                <span>Archival Scan Resolution</span>
                            </div>
                            <div className="h-6 w-px bg-[var(--line)]" aria-hidden="true" />
                            <div>
                                <span className="text-[var(--green)] font-semibold block text-sm">0.00% CER</span>
                                <span>Target Character Error Rate</span>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Photo Container */}
                    <div className="lg:col-span-6 w-full">
                        <div className="relative w-full h-[380px] sm:h-[460px] lg:h-[520px] rounded-2xl sm:rounded-3xl overflow-hidden border border-[var(--line)] shadow-xl bg-[var(--card)] group">
                            {/* The Photo */}
                            <img
                                src={heroImg}
                                alt="CADT Innovation Center - Khmer OCR Research Lab"
                                className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                            />

                            {/* Vignette gradients that smoothly respect theme */}
                            <div
                                className="absolute inset-0 bg-gradient-to-t from-[var(--page)] via-transparent to-transparent opacity-85 pointer-events-none"
                                aria-hidden="true"
                            />
                            <div
                                className="absolute inset-0 ring-1 ring-inset ring-black/5 dark:ring-white/10 rounded-2xl sm:rounded-3xl pointer-events-none"
                                aria-hidden="true"
                            />

                            {/* Caption card at bottom of photo */}
                            <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6 p-4 rounded-xl sm:rounded-2xl bg-[color-mix(in_srgb,var(--card)_85%,transparent)] backdrop-blur-md border border-[var(--line)] text-xs flex items-center justify-between shadow-lg">
                                <div className="space-y-0.5">
                                    <span className="text-[var(--ink)] font-medium block text-sm">
                                        Innovation Center
                                    </span>
                                    <span className="text-[var(--muted)] text-[11px] block">
                                        Cambodia Academy of Digital Technology (CADT)
                                    </span>
                                </div>
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-mono bg-[var(--chip)] text-[var(--muted)] border border-[var(--line)] shrink-0">
                                    Research Lab
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
