import React from "react";
import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import galleryImage1 from "../assets/galleryImage1.png";
import galleryImage2 from "../assets/galleryImage2.png";
import galleryImage3 from "../assets/galleryImage3.png";

export function CallToAction() {
    const navigate = useNavigate();

    return (
        <section className="py-24 sm:py-32 px-4 sm:px-8 md:px-16 lg:px-24 xl:px-32 w-full flex flex-col items-center justify-center text-center bg-white border-b border-zinc-200/80 overflow-hidden">
            <div className="max-w-4xl mx-auto flex flex-col items-center">
                
                {/* Floating Overlapping Cards on Hover */}
                <div className="relative w-full md:max-w-md h-44 sm:h-52 mb-10 flex justify-center items-center group/cta-images select-none">
                    <img 
                        src={galleryImage1} 
                        alt="Scanned Document Region 1" 
                        className="absolute w-44 sm:w-56 h-24 sm:h-32 object-cover rounded-xl shadow-lg border border-zinc-200 transition-all duration-500 ease-out z-0 origin-bottom-right -rotate-12 -translate-x-20 sm:-translate-x-28 translate-y-3 group-hover/cta-images:-translate-x-32 sm:group-hover/cta-images:-translate-x-40 group-hover/cta-images:-rotate-16 group-hover/cta-images:translate-y-1" 
                    />
                    <img 
                        src={galleryImage3} 
                        alt="Scanned Document Region 3" 
                        className="absolute w-44 sm:w-56 h-24 sm:h-32 object-cover rounded-xl shadow-lg border border-zinc-200 transition-all duration-500 ease-out z-0 origin-bottom-left rotate-12 translate-x-20 sm:translate-x-28 translate-y-3 group-hover/cta-images:translate-x-32 sm:group-hover/cta-images:translate-x-40 group-hover/cta-images:rotate-16 group-hover/cta-images:translate-y-1" 
                    />
                    <img 
                        src={galleryImage2} 
                        alt="Verified Ground Truth Annotation" 
                        className="absolute w-48 sm:w-60 h-28 sm:h-36 object-cover rounded-xl shadow-2xl border-2 border-lime-400 transition-all duration-500 ease-out z-10 -translate-y-2 group-hover/cta-images:-translate-y-5 group-hover/cta-images:scale-105" 
                    />
                </div>

                <motion.h2 
                    className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-zinc-950 tracking-tight max-w-2xl leading-tight"
                    initial={{ y: 30, opacity: 0 }}
                    whileInView={{ y: 0, opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ type: "spring", stiffness: 240, damping: 70, mass: 1 }}
                >
                    Ready to Contribute to the Future of Khmer OCR?
                </motion.h2>

                <motion.p 
                    className="text-zinc-600 text-sm sm:text-base max-w-xl mt-4 mb-8 leading-relaxed"
                    initial={{ y: 30, opacity: 0 }}
                    whileInView={{ y: 0, opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.15, type: "spring", stiffness: 320, damping: 70, mass: 1 }}
                >
                    Log in with your annotator or reviewer credentials to review Khmer document crops, correct discrepancies, and export verified ground-truth corpora.
                </motion.p>

                <motion.button 
                    type="button"
                    onClick={() => navigate('/login')}
                    className="bg-zinc-950 hover:bg-lime-500 hover:text-zinc-950 text-white font-bold text-sm px-8 py-4 rounded-full transition-all duration-200 flex items-center gap-2 group cursor-pointer shadow-lg shadow-zinc-900/10 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500"
                    initial={{ y: 30, opacity: 0 }}
                    whileInView={{ y: 0, opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ type: "spring", stiffness: 320, damping: 70, mass: 1 }}
                >
                    <span>Enter Annotation Workspace</span>
                    <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
                </motion.button>
            </div>
        </section>
    );
}
