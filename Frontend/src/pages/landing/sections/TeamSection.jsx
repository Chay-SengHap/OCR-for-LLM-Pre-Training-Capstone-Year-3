import React from "react";
import { motion } from "framer-motion";

export function TeamSection() {
    const teamMembers = [
        { id: "110286", name: "Chay Senghap", role: "Team Lead & Full-Stack", img: "/images/senghap.jpg" },
        { id: "110074", name: "Ly Srongchhay", role: "Frontend & Annotation UI", img: "/images/srongchay.jpg" },
        { id: "110270", name: "Roth Sorayuth", role: "Backend & Data Pipeline", img: "/images/yuth.jpg" },
        { id: "110007", name: "Heng Sreyka", role: "Quality Reviewer & Testing", img: "/images/sreyka.jpg" },
        { id: "110249", name: "Chan Veasna", role: "OCR Inference & Processing", img: "/images/veasna.jpg" },
        { id: "110085", name: "Sarong Kimsorng", role: "Dataset Curation & Validation", img: "/images/kimsorng.jpg" },
    ];

    return (
        <section id="team" className="py-20 md:py-32 px-4 sm:px-8 md:px-16 lg:px-24 xl:px-32 w-full bg-zinc-50 border-b border-zinc-200/80">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="flex flex-col items-center text-center max-w-2xl mx-auto">
                    <motion.div 
                        className="flex items-center gap-2"
                        initial={{ y: -15, opacity: 0 }}
                        whileInView={{ y: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.1, type: "spring", stiffness: 320, damping: 70, mass: 1 }}
                    >
                        <span className="size-2 rounded-full bg-lime-600"></span>
                        <span className="text-xs font-bold uppercase tracking-wider text-lime-700">
                            CAPSTONE RESEARCH TEAM
                        </span>
                    </motion.div>

                    <motion.h2 
                        className="text-3xl sm:text-4xl font-extrabold text-zinc-950 mt-3 leading-tight tracking-tight"
                        initial={{ y: 30, opacity: 0 }}
                        whileInView={{ y: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ type: "spring", stiffness: 240, damping: 70, mass: 1 }}
                    >
                        Group 12 · CADT Institute of Digital Technology
                    </motion.h2>

                    <motion.p 
                        className="text-zinc-600 text-xs sm:text-sm mt-3 leading-relaxed"
                        initial={{ y: 20, opacity: 0 }}
                        whileInView={{ y: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.15 }}
                    >
                        Six passionate third-year digital engineering students dedicated to engineering reproducible data pipelines for the preservation and computational literacy of the Khmer language.
                    </motion.p>
                </div>

                {/* Team Grid */}
                <div className="mt-14 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5 sm:gap-6">
                    {teamMembers.map((member, index) => (
                        <motion.div 
                            key={member.id} 
                            className="bg-white rounded-2xl p-3 border border-zinc-200/80 shadow-sm hover:shadow-lg transition-all duration-300 group flex flex-col items-center text-center"
                            initial={{ y: 30, opacity: 0 }}
                            whileInView={{ y: 0, opacity: 1 }}
                            viewport={{ once: true }}
                            transition={{ delay: index * 0.08, type: "spring", stiffness: 320, damping: 70, mass: 1 }}
                        >
                            <div className="relative w-full aspect-[3/4] overflow-hidden rounded-xl bg-zinc-100 mb-3">
                                <img
                                    src={member.img}
                                    alt={member.name}
                                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                    onError={(e) => {
                                        e.currentTarget.src = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?fit=crop&w=400&h=500&q=80";
                                    }}
                                />
                                <div className="absolute top-2 right-2 bg-zinc-950/80 backdrop-blur-md px-2 py-0.5 rounded text-[10px] font-bold text-lime-400">
                                    IDTB{member.id}
                                </div>
                            </div>
                            <h3 className="font-bold text-sm text-zinc-900 group-hover:text-lime-600 transition-colors">
                                {member.name}
                            </h3>
                            <p className="text-[11px] text-zinc-500 mt-1 line-clamp-1">
                                {member.role}
                            </p>
                        </motion.div>
                    ))}
                </div>
            </div>
        </section>
    );
}
