import React from "react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";

export function Footer() {
    const { t } = useTranslation();
    const springTransition = { delay: 0.1, type: "spring", stiffness: 320, damping: 70, mass: 1 };

    return (
        <footer className="bg-black text-white pt-16 pb-12 mt-24 px-4 sm:px-8 md:px-16 lg:px-24 xl:px-32 w-full overflow-hidden relative border-t border-zinc-900">
            <div className="max-w-7xl mx-auto relative z-10">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 pb-16">

                    {/* Left Brand Details */}
                    <div className="lg:col-span-6 flex flex-col items-start gap-5">
                        <div className="flex items-center gap-3">
                            {/* <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-500 font-bold text-zinc-950 text-xl shadow-md shadow-lime-500/20">
                                K
                            </div> */}
                            <div>
                                <span className="text-lg font-bold tracking-tight text-white block">
                                    {t("landing.footer.brandTitle", "Khmer OCR Platform")}
                                </span>
                                <span className="text-xs text-zinc-400">
                                    {t("landing.footer.brandSub", "OCR for LLM Pre-Training · Capstone Year 3")}
                                </span>
                            </div>
                        </div>

                        <p className="text-zinc-400 text-sm/relaxed max-w-md">
                            {t(
                                "landing.footer.brandDesc",
                                "A dedicated annotation platform empowering researchers and students to transcribe, verify, and preserve printed Khmer archives for LLM and Vision-Language Model pre-training."
                            )}
                        </p>

                        <div className="inline-flex items-center gap-2 rounded-full border border-lime-500/30 bg-lime-500/10 px-3 py-1 text-xs font-medium text-lime-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-lime-400 animate-pulse" />
                            {t("landing.footer.cadtInstitute", "Institute of Digital Technology · CADT")}
                        </div>
                    </div>

                    {/* Right Link Columns */}
                    <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-8">
                        {/* Platform */}
                        <div className="flex flex-col gap-4">
                            <span className="text-xs font-semibold tracking-wider text-zinc-200 uppercase">
                                {t("landing.footer.colPlatform", "Platform")}
                            </span>
                            <div className="flex flex-col gap-2.5 text-xs text-zinc-400">
                                {[
                                    { label: t("landing.nav.overview", "Overview"), href: "#overview" },
                                    { label: t("landing.nav.whyWeDoIt", "Why We Do It"), href: "#why-we-do-it" },
                                    { label: t("landing.footer.capstoneTeam", "Capstone Team"), href: "#team" },
                                    // { label: t("landing.footer.whyGroundTruth", "Why Ground-Truth"), href: "#features" },
                                    { label: t("landing.footer.workspaceLogin", "Workspace Login"), href: "/login" },
                                ].map((item, idx) => (
                                    <motion.a 
                                        key={idx}
                                        href={item.href} 
                                        className="hover:text-lime-400 transition-colors duration-200" 
                                        initial={{ y: 20, opacity: 0 }}
                                        whileInView={{ y: 0, opacity: 1 }}
                                        viewport={{ once: true }}
                                        transition={springTransition}
                                    >
                                        {item.label}
                                    </motion.a>
                                ))}
                            </div>
                        </div>

                        {/* Research & Data */}
                        <div className="flex flex-col gap-4">
                            <span className="text-xs font-semibold tracking-wider text-zinc-200 uppercase">
                                {t("landing.footer.colResearch", "Research")}
                            </span>
                            <div className="flex flex-col gap-2.5 text-xs text-zinc-400">
                                {[
                                    { label: t("landing.footer.dataset", "Khmer OCR Dataset"), href: "#why-we-do-it" },
                                    { label: "CADT Group 12", href: "#team" },
                                    { label: t("landing.footer.qualityBenchmarks", "Quality Benchmarks"), href: "#why-we-do-it" },
                                    { label: t("landing.footer.multiReview", "Multi-Review Pipeline"), href: "#features" },
                                ].map((item, idx) => (
                                    <motion.a 
                                        key={idx}
                                        href={item.href} 
                                        className="hover:text-lime-400 transition-colors duration-200" 
                                        initial={{ y: 20, opacity: 0 }}
                                        whileInView={{ y: 0, opacity: 1 }}
                                        viewport={{ once: true }}
                                        transition={springTransition}
                                    >
                                        {item.label}
                                    </motion.a>
                                ))}
                            </div>
                        </div>

                        {/* Community */}
                        <div className="flex flex-col gap-4">
                            <span className="text-xs font-semibold tracking-wider text-zinc-200 uppercase">
                                {t("landing.footer.colInstitute", "Institute")}
                            </span>
                            <div className="flex flex-col gap-2.5 text-xs text-zinc-400">
                                {[
                                    { label: t("landing.footer.cadtEdu", "CADT Institute"), href: "https://www.cadt.edu.kh", external: true },
                                    { label: t("landing.footer.studentTeam", "Student Team"), href: "#team" },
                                    { label: t("landing.footer.annotationWorkspace", "Annotation Workspace"), href: "/login" },
                                ].map((item, idx) => (
                                    <motion.a 
                                        key={idx}
                                        href={item.href} 
                                        target={item.external ? "_blank" : undefined}
                                        rel={item.external ? "noreferrer" : undefined}
                                        className="hover:text-lime-400 transition-colors duration-200" 
                                        initial={{ y: 20, opacity: 0 }}
                                        whileInView={{ y: 0, opacity: 1 }}
                                        viewport={{ once: true }}
                                        transition={springTransition}
                                    >
                                        {item.label}
                                    </motion.a>
                                ))}
                            </div>
                        </div>
                    </div>

                </div>

                <div className="w-full h-px bg-zinc-800"></div>
                <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-6 text-xs text-zinc-400">
                    <p>
                        {t("landing.footer.copyright", "© {{year}} Khmer OCR Platform · Capstone I, Group 12 · CADT. All Rights Reserved.", {
                            year: new Date().getFullYear()
                        })}
                    </p>
                    <div className="flex items-center gap-6">
                        <a href="#overview" className="hover:text-lime-400 transition-colors duration-200">
                            {t("landing.footer.aboutUs", "Overview")}
                        </a>
                        <a href="#why-we-do-it" className="hover:text-lime-400 transition-colors duration-200">
                            {t("landing.nav.whyWeDoIt", "Why We Do It")}
                        </a>
                        <a href="#team" className="hover:text-lime-400 transition-colors duration-200">
                            {t("landing.footer.ourTeam", "Our Team")}
                        </a>
                    </div>
                </div>
            </div>
        </footer>
    );
}
