import React from "react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { Mail } from "lucide-react";

const LinkedinIcon = ({ size = 15 }) => (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M13.633 13.633h-2.37V9.92c0-.885-.017-2.025-1.234-2.025-1.235 0-1.424.965-1.424 1.96v3.778h-2.37V5.998H8.51v1.043h.031a2.5 2.5 0 0 1 2.246-1.233c2.403 0 2.846 1.58 2.846 3.637zM3.56 4.954a1.376 1.376 0 1 1 0-2.751 1.376 1.376 0 0 1 0 2.751m1.185 8.679H2.372V5.998h2.373zM14.815.001H1.18A1.17 1.17 0 0 0 0 1.154v13.691A1.17 1.17 0 0 0 1.18 16h13.635A1.17 1.17 0 0 0 16 14.845V1.153A1.17 1.17 0 0 0 14.815 0" />
    </svg>
);

const GithubIcon = ({ size = 15 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
        <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
);

export function TeamMarquee() {
    const { t } = useTranslation();

    const teamMembers = [
        {
            id: "110286",
            name: t("landing.team.members.senghap.name", "Chay Senghap"),
            role: t("landing.team.members.senghap.role", "Team Lead & Full-Stack"),
            image: "/images/senghap.jpg",
            socials: [
                { icon: <GithubIcon size={15} />, link: "https://github.com/Chay-SengHap", label: "GitHub" },
                { icon: <LinkedinIcon size={15} />, link: "https://linkedin.com", label: "LinkedIn" },
                { icon: <Mail size={15} />, link: "mailto:senghap.chay@cadt.edu.kh", label: "Email" },
            ],
        },
        {
            id: "110074",
            name: t("landing.team.members.srongchhay.name", "Ly Srongchhay"),
            role: t("landing.team.members.srongchhay.role", "Frontend & Annotation UI"),
            image: "/images/srongchay.jpg",
            socials: [
                { icon: <GithubIcon size={15} />, link: "https://github.com", label: "GitHub" },
                { icon: <LinkedinIcon size={15} />, link: "https://linkedin.com", label: "LinkedIn" },
                { icon: <Mail size={15} />, link: "mailto:srongchhay.ly@cadt.edu.kh", label: "Email" },
            ],
        },
        {
            id: "110270",
            name: t("landing.team.members.sorayuth.name", "Roth Sorayuth"),
            role: t("landing.team.members.sorayuth.role", "Backend & Data Pipeline"),
            image: "/images/yuth.jpg",
            socials: [
                { icon: <GithubIcon size={15} />, link: "https://github.com", label: "GitHub" },
                { icon: <LinkedinIcon size={15} />, link: "https://linkedin.com", label: "LinkedIn" },
                { icon: <Mail size={15} />, link: "mailto:sorayuth.roth@cadt.edu.kh", label: "Email" },
            ],
        },
        {
            id: "110007",
            name: t("landing.team.members.sreyka.name", "Heng Sreyka"),
            role: t("landing.team.members.sreyka.role", "Quality Reviewer & Testing"),
            image: "/images/sreyka.jpg",
            socials: [
                { icon: <GithubIcon size={15} />, link: "https://github.com", label: "GitHub" },
                { icon: <LinkedinIcon size={15} />, link: "https://linkedin.com", label: "LinkedIn" },
                { icon: <Mail size={15} />, link: "mailto:sreyka.heng@cadt.edu.kh", label: "Email" },
            ],
        },
        {
            id: "110249",
            name: t("landing.team.members.veasna.name", "Chan Veasna"),
            role: t("landing.team.members.veasna.role", "OCR Inference & Processing"),
            image: "/images/veasna.jpg",
            socials: [
                { icon: <GithubIcon size={15} />, link: "https://github.com", label: "GitHub" },
                { icon: <LinkedinIcon size={15} />, link: "https://linkedin.com", label: "LinkedIn" },
                { icon: <Mail size={15} />, link: "mailto:veasna.chan@cadt.edu.kh", label: "Email" },
            ],
        },
        {
            id: "110085",
            name: t("landing.team.members.kimsorng.name", "Sarong Kimsorng"),
            role: t("landing.team.members.kimsorng.role", "Dataset Curation & Validation"),
            image: "/images/kimsorng.jpg",
            socials: [
                { icon: <GithubIcon size={15} />, link: "https://github.com", label: "GitHub" },
                { icon: <LinkedinIcon size={15} />, link: "https://linkedin.com", label: "LinkedIn" },
                { icon: <Mail size={15} />, link: "mailto:kimsorng.sarong@cadt.edu.kh", label: "Email" },
            ],
        },
    ];

    return (
        <section
            id="team"
            aria-labelledby="team-heading"
            className="w-full bg-[var(--page)] text-[var(--ink)] py-24 sm:py-32 px-4 sm:px-8 md:px-12 lg:px-16 border-t border-b border-[var(--line)] relative overflow-hidden transition-colors duration-200"
        >
            {/* Subtle atmospheric ambient light */}
            <div
                className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full pointer-events-none opacity-5 blur-3xl select-none"
                style={{
                    background:
                        "radial-gradient(circle, var(--brand) 0%, transparent 70%)",
                }}
                aria-hidden="true"
            />

            <div className="mx-auto max-w-7xl relative z-10">
                <div className="flex flex-col items-center justify-center gap-16">
                    {/* Header: team-02 structure */}
                    <motion.div
                        initial={{ y: -30, opacity: 0 }}
                        whileInView={{ y: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{
                            duration: 0.7,
                            ease: [0.21, 0.47, 0.32, 0.98],
                        }}
                        className="max-w-xl mx-auto flex flex-col items-center justify-center text-center gap-4"
                    >
                        {/* Team Badge */}
                        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-[var(--line)] bg-[var(--chip)] text-xs font-mono text-[var(--chip-text)]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--green)]" aria-hidden="true" />
                            <span>{t("landing.team.badge", "Capstone I, Group 12")}</span>
                        </div>

                        <div className="flex flex-col items-center justify-center gap-3">
                            <h2
                                id="team-heading"
                                className="text-3xl md:text-5xl font-semibold text-[var(--ink)] tracking-tight"
                            >
                                {t("landing.team.title", "Meet our team")}
                            </h2>
                            <p className="text-sm sm:text-base font-normal text-[var(--muted)] leading-relaxed max-w-[54ch]">
                                {t(
                                    "landing.team.subtitle",
                                    "Six dedicated student researchers from the Institute of Digital Technology at CADT engineering the verified ground-truth dataset and annotation platform for Khmer OCR and LLM pre-training."
                                )}
                            </p>
                        </div>
                    </motion.div>

                    {/* Team Grid: Responsive 3x2 matching 21st.dev team-02 pattern with hover-revealed socials */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 w-full">
                        {teamMembers.map((member, index) => (
                            <motion.div
                                key={member.id}
                                initial={{ y: 30, opacity: 0 }}
                                whileInView={{ y: 0, opacity: 1 }}
                                viewport={{ once: true }}
                                transition={{
                                    duration: 0.7,
                                    delay: index * 0.08,
                                    ease: [0.21, 0.47, 0.32, 0.98],
                                }}
                                className="group flex flex-col items-start gap-4"
                            >
                                {/* Photo Container with Hover Overlay */}
                                <div className="relative w-full h-88 sm:h-96 rounded-2xl overflow-hidden bg-[var(--card)] border border-[var(--line)] shadow-sm">
                                    <img
                                        src={member.image}
                                        alt={member.name}
                                        className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                                        onError={(e) => {
                                            e.currentTarget.src =
                                                "https://images.unsplash.com/photo-1534528741775-53994a69daeb?fit=crop&w=400&h=500&q=80";
                                        }}
                                    />

                                    {/* Student ID Badge */}
                                    <div className="absolute top-3 left-3 bg-[var(--card)]/90 backdrop-blur-md px-2.5 py-1 rounded-md text-[11px] font-mono font-medium text-[var(--ink)] border border-[var(--line)] shadow-sm">
                                        IDTB{member.id}
                                    </div>

                                    {/* Hover-revealed Social Links Overlay (team-02 pattern) */}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-end p-4">
                                        <div className="flex gap-2">
                                            {member.socials.map((social, idx) => (
                                                <a
                                                    key={idx}
                                                    href={social.link}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    aria-label={`${member.name} ${social.label}`}
                                                    className="flex items-center justify-center w-9 h-9 bg-zinc-900/90 text-zinc-200 hover:text-[var(--brand-active)] hover:bg-[var(--brand)] border border-white/10 rounded-full transition-all duration-200 shadow-md"
                                                >
                                                    {social.icon}
                                                </a>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Details */}
                                <div className="flex flex-col gap-1 w-full">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-lg font-medium text-[var(--ink)] group-hover:text-[var(--green)] transition-colors">
                                            {member.name}
                                        </h3>
                                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--chip)] text-[var(--chip-text)] border border-[var(--line)]">
                                            CADT
                                        </span>
                                    </div>
                                    <p className="text-sm font-normal text-[var(--muted)]">
                                        {member.role}
                                    </p>
                                </div>
                            </motion.div>
                        ))}
                    </div>

                    {/* Institutional Quote & Affiliation Callout */}
                    <div className="mx-auto mt-6 max-w-3xl pt-10 border-t border-[var(--line)] text-center w-full">
                        <blockquote className="mb-6 font-normal text-sm sm:text-base text-[var(--ink)] leading-relaxed italic max-w-[60ch] mx-auto opacity-90">
                            {t(
                                "landing.team.quote",
                                "\"Every verified character and image pair brings Cambodia's written literature closer to being computationally searchable, machine-readable, and ready for generative Khmer AI.\""
                            )}
                        </blockquote>
                        <div className="flex flex-col items-center gap-1.5">
                            <p className="font-medium text-sm text-[var(--ink)]">
                                {t("landing.team.capstoneGroup", "Capstone Group 12 · CADT")}
                            </p>
                            <p className="text-xs text-[var(--muted)] font-mono">
                                {t(
                                    "landing.team.instituteLocation",
                                    "Institute of Digital Technology · Phnom Penh, Cambodia"
                                )}
                            </p>
                            
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
