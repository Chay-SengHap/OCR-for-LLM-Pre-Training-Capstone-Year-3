import React from "react";
import { Users } from "lucide-react";
import { useTranslation } from "react-i18next";

export function TeamMarquee() {
    const { t } = useTranslation();

    const teamMembers = [
        {
            id: "110286",
            name: t("landing.team.members.senghap.name", "Chay Senghap"),
            // role: t("landing.team.members.senghap.role", "Team Lead & Full-Stack"),
            image: "/images/senghap.jpg"
        },
        {
            id: "110074",
            name: t("landing.team.members.srongchhay.name", "Ly Srongchhay"),
            // role: t("landing.team.members.srongchhay.role", "Frontend & Annotation UI"),
            image: "/images/srongchay.jpg"
        },
        {
            id: "110270",
            name: t("landing.team.members.sorayuth.name", "Roth Sorayuth"),
            // role: t("landing.team.members.sorayuth.role", "Backend & Data Pipeline"),
            image: "/images/yuth.jpg"
        },
        {
            id: "110007",
            name: t("landing.team.members.sreyka.name", "Heng Sreyka"),
            // role: t("landing.team.members.sreyka.role", "Quality Reviewer & Testing"),
            image: "/images/sreyka.jpg"
        },
        {
            id: "110249",
            name: t("landing.team.members.veasna.name", "Chan Veasna"),
            // role: t("landing.team.members.veasna.role", "OCR Inference & Processing"),
            image: "/images/veasna.jpg"
        },
        {
            id: "110085",
            name: t("landing.team.members.kimsorng.name", "Sarong Kimsorng"),
            // role: t("landing.team.members.kimsorng.role", "Dataset Curation & Validation"),
            image: "/images/kimsorng.jpg"
        }
    ];

    // Duplicate list once to achieve seamless continuous loop in CSS marquee
    const marqueeList = [...teamMembers, ...teamMembers];

    return (
        <section 
            id="team" 
            className="relative w-full overflow-hidden bg-zinc-950 py-16 md:py-24 text-white border-b border-zinc-800/80"
        >
            {/* Background Decorative Accent SVG from 21st.dev template */}
            <div className="pointer-events-none select-none">
                <svg 
                    className="absolute right-0 bottom-0 text-zinc-900/60" 
                    fill="none" 
                    height="154" 
                    viewBox="0 0 460 154" 
                    width="460" 
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                >
                    <g clipPath="url(#clip0_494_1104)">
                        <path 
                            d="M-87.463 458.432C-102.118 348.092 -77.3418 238.841 -15.0744 188.274C57.4129 129.408 180.708 150.071 351.748 341.128C278.246 -374.233 633.954 380.602 548.123 42.7707" 
                            stroke="currentColor" 
                            strokeLinecap="round" 
                            strokeLinejoin="round" 
                            strokeWidth="40" 
                        />
                    </g>
                    <defs>
                        <clipPath id="clip0_494_1104">
                            <rect fill="white" height="154" width="460" />
                        </clipPath>
                    </defs>
                </svg>

                {/* Subtle Lime Ambient Light */}
                <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-80 h-80 bg-lime-500/10 rounded-full blur-3xl pointer-events-none" />
            </div>

            <div className="relative z-10 mx-auto max-w-7xl">
                {/* Header */}
                <div className="mx-auto mb-14 flex max-w-4xl flex-col items-center px-4 text-center sm:px-6">
                    {/* Icon Badge */}
                    <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-500 text-zinc-950 shadow-lg shadow-lime-500/25">
                        <Users size={24} aria-hidden="true" />
                    </div>

                    {/* Headline with Hand-drawn Vector Accent SVG */}
                    <h2 className="relative mb-3 font-extrabold text-3xl sm:text-4xl md:text-5xl text-white tracking-tight">
                        {t("landing.team.title", "Capstone Research Team")}
                        <svg 
                            className="absolute -top-3 -right-6 sm:-right-8 -z-10 w-20 sm:w-24 text-lime-400/30" 
                            fill="currentColor" 
                            height="86" 
                            viewBox="0 0 108 86" 
                            width="108" 
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                        >
                            <path 
                                d="M38.8484 16.236L15 43.5793L78.2688 15L18.1218 71L93 34.1172L70.2047 65.2739" 
                                stroke="currentColor" 
                                strokeLinecap="round" 
                                strokeLinejoin="round" 
                                strokeWidth="28" 
                            />
                        </svg>
                    </h2>

                    <p className="max-w-2xl text-zinc-400 text-sm sm:text-base leading-relaxed">
                        {t(
                            "landing.team.subtitle",
                            "Group 12 · Institute of Digital Technology at CADT. Six dedicated student researchers engineering the verified ground-truth dataset and annotation platform for Khmer OCR and LLM pre-training."
                        )}
                    </p>
                </div>

                {/* Horizontal Infinite Marquee Carousel */}
                <div className="relative w-full overflow-hidden">
                    {/* Left & Right Gradient Fade-out Overlays */}
                    <div className="pointer-events-none absolute top-0 left-0 z-20 h-full w-20 sm:w-36 bg-gradient-to-r from-zinc-950 to-transparent" />
                    <div className="pointer-events-none absolute top-0 right-0 z-20 h-full w-20 sm:w-36 bg-gradient-to-l from-zinc-950 to-transparent" />

                    {/* Infinite Marquee Track with Pause on Hover */}
                    <div className="flex animate-marquee-left gap-6 py-4">
                        {marqueeList.map((member, idx) => (
                            <div 
                                className="group flex w-64 sm:w-72 shrink-0 flex-col select-none cursor-pointer" 
                                key={`${member.id}-${idx}`}
                            >
                                <div className="relative h-88 sm:h-96 w-full overflow-hidden rounded-2xl bg-zinc-900 border border-zinc-800 shadow-xl transition-all duration-300 group-hover:border-lime-500/50 group-hover:shadow-lime-500/10">
                                    {/* Member Image in full color */}
                                    <img 
                                        alt={member.name} 
                                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 pointer-events-none" 
                                        src={member.image}
                                        onError={(e) => {
                                            e.currentTarget.src = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?fit=crop&w=400&h=500&q=80";
                                        }}
                                    />

                                    {/* Top Student ID Pill Badge */}
                                    <div className="absolute top-3 left-3 bg-zinc-950/80 backdrop-blur-md px-2.5 py-1 rounded-md text-[11px] font-bold text-lime-400 border border-zinc-700/60 shadow-sm">
                                        IDTB{member.id}
                                    </div>

                                    {/* Floating Bottom Card with Details */}
                                    <div className="absolute bottom-3 inset-x-3 rounded-xl bg-zinc-950/85 backdrop-blur-md p-3.5 border border-zinc-800/80 transition-transform duration-300 group-hover:-translate-y-1">
                                        <div className="flex items-center justify-between">
                                            <h3 className="font-bold text-sm sm:text-base text-white group-hover:text-lime-400 transition-colors">
                                                {member.name}
                                            </h3>
                                            <span className="text-[10px] font-semibold text-lime-400/90 bg-lime-500/10 px-2 py-0.5 rounded">
                                                CADT
                                            </span>
                                        </div>
                                        <p className="text-zinc-400 text-xs mt-1">
                                            {member.role}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Bottom Quote & Affiliation Callout from 21st.dev template */}
                <div className="mx-auto mt-16 max-w-3xl px-6 text-center">
                    <p className="mb-6 font-medium text-base sm:text-lg text-zinc-300 leading-relaxed italic">
                        {t(
                            "landing.team.quote",
                            "\"Every verified character and image pair brings Cambodia's written literature closer to being computationally searchable, machine-readable, and ready for generative Khmer AI.\""
                        )}
                    </p>
                    <div className="flex flex-col items-center gap-2">
                        <div className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full bg-lime-400 animate-pulse" />
                            <p className="font-semibold text-sm text-white">
                                {t("landing.team.capstoneGroup", "Capstone Group 12 · CADT")}
                            </p>
                        </div>
                        <p className="text-xs text-zinc-400">
                            {t("landing.team.instituteLocation", "Institute of Digital Technology · Phnom Penh, Cambodia")}
                        </p>
                    </div>
                </div>

            </div>
        </section>
    );
}
