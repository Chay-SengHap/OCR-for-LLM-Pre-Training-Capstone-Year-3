import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ExternalLink } from "lucide-react";

export function Footer() {
    const { t } = useTranslation();

    return (
        <footer
            id="footer"
            className="bg-[var(--card-subtle)] text-[var(--ink)] pt-20 pb-12 px-4 sm:px-8 md:px-12 lg:px-16 w-full border-t border-[var(--line)] relative overflow-hidden transition-colors duration-200"
        >
            <div className="max-w-7xl mx-auto relative z-10">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 pb-16">
                    {/* Left Column: Brand & Mission */}
                    <div className="lg:col-span-5 flex flex-col items-start gap-5">
                        <div className="flex items-center gap-3">
                            <span className="w-2.5 h-2.5 rounded-full bg-[var(--green)]" aria-hidden="true" />
                            <div>
                                <span className="text-base sm:text-lg font-medium tracking-tight text-[var(--ink)] block">
                                    {t("landing.footer.brandTitle", "Khmer OCR Platform")}
                                </span>
                                <span className="text-xs text-[var(--muted)] font-mono">
                                    {t("landing.footer.brandSub", "OCR for LLM Pre-Training · Capstone Year 3")}
                                </span>
                            </div>
                        </div>

                        <p className="text-[var(--muted)] text-sm leading-relaxed max-w-md font-normal">
                            {t(
                                "landing.footer.brandDesc",
                                "A dedicated annotation platform empowering researchers and students to transcribe, verify, and preserve printed Khmer archives for LLM and Vision-Language Model pre-training."
                            )}
                        </p>

                        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--chip)] px-3.5 py-1 text-xs text-[var(--chip-text)] font-mono">
                            <span className="h-1.5 w-1.5 rounded-full bg-[var(--green)]" />
                            <span>{t("landing.footer.cadtInstitute", "Institute of Digital Technology · CADT")}</span>
                        </div>
                    </div>

                    {/* Right Columns: Nav Links */}
                    <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
                        {/* Platform Links */}
                        <div className="flex flex-col gap-4">
                            <span className="text-xs font-mono uppercase tracking-wider text-[var(--ink)] font-semibold">
                                {t("landing.footer.colPlatform", "Platform")}
                            </span>
                            <div className="flex flex-col gap-2.5 text-xs text-[var(--muted)] font-normal">
                                <a href="#overview" className="hover:text-[var(--ink)] transition-colors">
                                    {t("landing.nav.overview", "Overview")}
                                </a>
                                <a href="#why-we-do-it" className="hover:text-[var(--ink)] transition-colors">
                                    {t("landing.nav.whyWeDoIt", "Why we do it")}
                                </a>
                                <a href="#team" className="hover:text-[var(--ink)] transition-colors">
                                    {t("landing.nav.team", "Team")}
                                </a>
                                <Link to="/login" className="hover:text-[var(--green)] transition-colors font-medium">
                                    {t("landing.hero.launchWorkspace", "Launch workspace")}
                                </Link>
                            </div>
                        </div>

                        {/* Research Links */}
                        <div className="flex flex-col gap-4">
                            <span className="text-xs font-mono uppercase tracking-wider text-[var(--ink)] font-semibold">
                                {t("landing.footer.colResearch", "Research")}
                            </span>
                            <div className="flex flex-col gap-2.5 text-xs text-[var(--muted)] font-normal">
                                <a href="#why-we-do-it" className="hover:text-[var(--ink)] transition-colors">
                                    {t("landing.footer.dataset", "Khmer OCR dataset")}
                                </a>
                                <a href="#why-we-do-it" className="hover:text-[var(--ink)] transition-colors">
                                    {t("landing.footer.qualityBenchmarks", "Quality benchmarks")}
                                </a>
                                <a href="#why-we-do-it" className="hover:text-[var(--ink)] transition-colors">
                                    Standardized UTF-8 JSONL
                                </a>
                            </div>
                        </div>

                        {/* Institute Links */}
                        <div className="flex flex-col gap-4">
                            <span className="text-xs font-mono uppercase tracking-wider text-[var(--ink)] font-semibold">
                                {t("landing.footer.colInstitute", "Institute")}
                            </span>
                            <div className="flex flex-col gap-2.5 text-xs text-[var(--muted)] font-normal">
                                <a
                                    href="https://www.cadt.edu.kh"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="hover:text-[var(--ink)] transition-colors inline-flex items-center gap-1"
                                >
                                    <span>CADT Institute</span>
                                    <ExternalLink className="w-3 h-3 text-[var(--muted)]" />
                                </a>
                                <a href="#team" className="hover:text-[var(--ink)] transition-colors">
                                    {t("landing.footer.studentTeam", "Student team")}
                                </a>
                                <Link to="/login" className="hover:text-[var(--ink)] transition-colors">
                                    {t("landing.footer.annotationWorkspace", "Annotation workspace")}
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Bottom Divider & Copyright */}
                <div className="w-full h-px bg-[var(--line)]" />
                <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-8 text-xs text-[var(--muted)] font-mono">
                    <p>
                        {t(
                            "landing.footer.copyright",
                            "© {{year}} Khmer OCR Platform · Capstone I, Group 12 · CADT. All Rights Reserved.",
                            { year: new Date().getFullYear() }
                        )}
                    </p>
                    <div className="flex items-center gap-6">
                        <a href="#overview" className="hover:text-[var(--ink)] transition-colors">
                            Overview
                        </a>
                        <a href="#why-we-do-it" className="hover:text-[var(--ink)] transition-colors">
                            Why we do it
                        </a>
                        <a href="#team" className="hover:text-[var(--ink)] transition-colors">
                            Team
                        </a>
                        <Link to="/login" className="hover:text-[var(--green)] transition-colors">
                            Workspace
                        </Link>
                    </div>
                </div>
            </div>
        </footer>
    );
}
