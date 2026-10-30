import React from "react";
import { Star } from "lucide-react";
import { motion } from "framer-motion";
import { testimonialsCol1, testimonialsCol2 } from "../data/landingData";

export function Testimonials() {
    const renderCard = (item, index) => (
        <div 
            key={index} 
            className="bg-white p-5 sm:p-6 rounded-2xl border border-zinc-200/80 shadow-sm flex flex-col gap-3.5 w-72 sm:w-[320px] select-none hover:shadow-md transition-shadow"
        >
            <div className="flex items-center gap-3">
                <img 
                    src={item.avatar} 
                    alt={item.name} 
                    className="size-10 rounded-full object-cover shrink-0 ring-2 ring-lime-400/30" 
                />
                <div className="flex flex-col">
                    <span className="text-sm font-semibold text-zinc-900">
                        {item.name}
                    </span>
                    <span className="text-xs text-zinc-500">
                        {item.location}
                    </span>
                </div>
            </div>

            <div className="flex items-center gap-1" aria-label="5 out of 5 stars">
                {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                ))}
            </div>

            <p className="text-xs sm:text-sm leading-relaxed text-zinc-600">
                "{item.text}"
            </p>
        </div>
    );

    return (
        <section id="reviews" className="py-20 md:py-32 px-4 sm:px-8 md:px-16 lg:px-24 xl:px-32 w-full bg-zinc-100/60 overflow-hidden border-b border-zinc-200/80">
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">

                {/* Left Column - Header Details */}
                <div className="lg:col-span-5 flex flex-col items-start">
                    <motion.div 
                        className="flex items-center gap-2"
                        initial={{ y: -15, opacity: 0 }}
                        whileInView={{ y: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.1, type: "spring", stiffness: 320, damping: 70, mass: 1 }}
                    >
                        <span className="size-2 rounded-full bg-lime-600"></span>
                        <span className="text-xs font-bold uppercase tracking-wider text-lime-700">
                            COMMUNITY FEEDBACK
                        </span>
                    </motion.div>

                    <div className="w-24 h-1 bg-gradient-to-r from-lime-500 to-transparent mt-3 rounded-full"></div>

                    <motion.h2 
                        className="text-3xl sm:text-4xl font-extrabold text-zinc-950 mt-4 leading-tight tracking-tight max-w-md"
                        initial={{ y: 30, opacity: 0 }}
                        whileInView={{ y: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ type: "spring", stiffness: 240, damping: 70, mass: 1 }}
                    >
                        Trusted by Researchers, Advisors, and Students
                    </motion.h2>

                    <motion.p 
                        className="text-zinc-600 text-sm sm:text-base mt-3 max-w-sm leading-relaxed"
                        initial={{ y: 30, opacity: 0 }}
                        whileInView={{ y: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.15, type: "spring", stiffness: 320, damping: 70, mass: 1 }}
                    >
                        Insights from annotators and advisors using the platform daily to verify Khmer OCR ground-truth datasets.
                    </motion.p>
                </div>

                {/* Right Column - Marquee Scroll Area */}
                <div className="lg:col-span-7 relative h-[480px] sm:h-[520px] overflow-hidden flex justify-center lg:justify-start gap-5">
                    {/* Fade-out masks */}
                    <div className="absolute top-0 left-0 right-0 h-20 bg-gradient-to-b from-zinc-100/90 to-transparent pointer-events-none z-10" />
                    <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-zinc-100/90 to-transparent pointer-events-none z-10" />

                    {/* Column 1 (Scrolls Upwards) */}
                    <div className="overflow-hidden h-full flex flex-col">
                        <div className="flex flex-col gap-4 animate-marquee-up py-2">
                            {testimonialsCol1.map((item, index) => renderCard(item, index))}
                            {testimonialsCol1.map((item, index) => renderCard(item, `dup1-${index}`))}
                        </div>
                    </div>

                    {/* Column 2 (Scrolls Downwards) */}
                    <div className="overflow-hidden h-full hidden sm:flex flex-col">
                        <div className="flex flex-col gap-4 animate-marquee-down py-2">
                            {testimonialsCol2.map((item, index) => renderCard(item, index))}
                            {testimonialsCol2.map((item, index) => renderCard(item, `dup2-${index}`))}
                        </div>
                    </div>
                </div>

            </div>
        </section>
    );
}
