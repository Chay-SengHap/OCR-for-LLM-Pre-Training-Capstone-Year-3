import React, { useState } from "react";
import { motion } from "framer-motion";
import { Send, CheckCircle2, MapPin, Mail, Clock } from "lucide-react";
import houseImage from "../assets/house.png";

export function Contact() {
    const [submitted, setSubmitted] = useState(false);
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        role: "Annotator",
        message: ""
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        setSubmitted(true);
        setTimeout(() => setSubmitted(false), 5000);
    };

    return (
        <section id="contact" className="py-20 md:py-28 px-4 sm:px-8 md:px-16 lg:px-24 xl:px-32 w-full bg-white text-zinc-900">
            <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">

                {/* Left Column: Contact Form */}
                <div className="lg:col-span-7 flex flex-col">
                    <motion.div 
                        className="flex items-center gap-2"
                        initial={{ y: -15, opacity: 0 }}
                        whileInView={{ y: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.1, type: "spring", stiffness: 320, damping: 70, mass: 1 }}
                    >
                        <span className="size-2 rounded-full bg-lime-600"></span>
                        <span className="text-xs font-bold uppercase tracking-wider text-lime-700">
                            GET IN TOUCH
                        </span>
                    </motion.div>

                    <motion.h2 
                        className="text-3xl sm:text-4xl font-extrabold text-zinc-950 mt-4 leading-tight tracking-tight"
                        initial={{ y: 30, opacity: 0 }}
                        whileInView={{ y: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ type: "spring", stiffness: 240, damping: 70, mass: 1 }}
                    >
                        Inquire About Dataset Access or Collaboration
                    </motion.h2>

                    <motion.p 
                        className="text-zinc-600 text-xs sm:text-sm mt-2 max-w-lg leading-relaxed"
                        initial={{ y: 20, opacity: 0 }}
                        whileInView={{ y: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.15 }}
                    >
                        Interested in using the ground-truth Khmer dataset or collaborating on OCR evaluation? Send our CADT capstone research team a message.
                    </motion.p>

                    {/* Form */}
                    <form className="mt-8 flex flex-col gap-5" onSubmit={handleSubmit}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            {/* Name */}
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="contact-name" className="text-xs font-semibold text-zinc-700">
                                    YOUR NAME <span className="text-red-500">*</span>
                                </label>
                                <input 
                                    id="contact-name"
                                    type="text" 
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="Chay Senghap" 
                                    className="w-full border border-zinc-200 rounded-lg px-4 py-3 text-sm text-zinc-800 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-lime-500 focus:border-transparent transition-all bg-zinc-50/50" 
                                />
                            </div>

                            {/* Email */}
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="contact-email" className="text-xs font-semibold text-zinc-700">
                                    EMAIL ADDRESS <span className="text-red-500">*</span>
                                </label>
                                <input 
                                    id="contact-email"
                                    type="email" 
                                    required
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    placeholder="senghap.chay@cadt.edu.kh" 
                                    className="w-full border border-zinc-200 rounded-lg px-4 py-3 text-sm text-zinc-800 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-lime-500 focus:border-transparent transition-all bg-zinc-50/50" 
                                />
                            </div>
                        </div>

                        {/* Role / Inquiry type */}
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="contact-role" className="text-xs font-semibold text-zinc-700">
                                INQUIRY TYPE
                            </label>
                            <select
                                id="contact-role"
                                value={formData.role}
                                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                className="w-full border border-zinc-200 rounded-lg px-4 py-3 text-sm text-zinc-800 focus:outline-none focus:ring-2 focus:ring-lime-500 focus:border-transparent transition-all bg-zinc-50/50"
                            >
                                <option value="Dataset Access">Academic Ground-Truth Dataset Access</option>
                                <option value="Annotator Participation">Join Annotation Team</option>
                                <option value="Technical Collaboration">OCR Model / LLM Fine-Tuning Collaboration</option>
                                <option value="General Question">General Capstone Feedback</option>
                            </select>
                        </div>

                        {/* Message */}
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="contact-message" className="text-xs font-semibold text-zinc-700">
                                MESSAGE <span className="text-red-500">*</span>
                            </label>
                            <textarea 
                                id="contact-message"
                                rows={4} 
                                required
                                value={formData.message}
                                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                                placeholder="Tell us how you would like to collaborate or utilize the OCR dataset..." 
                                className="w-full border border-zinc-200 rounded-lg px-4 py-3 text-sm text-zinc-800 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-lime-500 focus:border-transparent transition-all bg-zinc-50/50 resize-none" 
                            />
                        </div>

                        {/* Submit Button */}
                        <div className="mt-2 flex items-center gap-4">
                            <button 
                                type="submit" 
                                className="inline-flex items-center gap-2 bg-zinc-950 hover:bg-lime-500 hover:text-zinc-950 text-white font-bold text-xs uppercase tracking-wider px-7 py-4 rounded-full transition-all duration-200 cursor-pointer shadow-md active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500"
                            >
                                <span>Send Message</span>
                                <Send size={14} aria-hidden="true" />
                            </button>

                            {submitted && (
                                <div className="inline-flex items-center gap-1.5 text-xs text-lime-700 font-semibold bg-lime-50 px-3 py-2 rounded-lg border border-lime-200 animate-fade-in">
                                    <CheckCircle2 size={16} className="text-lime-600" />
                                    <span>Thank you! Your inquiry has been recorded.</span>
                                </div>
                            )}
                        </div>
                    </form>
                </div>

                {/* Right Column: Lab Information Card */}
                <div className="lg:col-span-5 flex justify-center">
                    <motion.div 
                        className="relative w-full max-w-sm sm:max-w-md h-[460px] overflow-hidden rounded-2xl shadow-xl border border-zinc-200 group"
                        initial={{ y: 30, opacity: 0 }}
                        whileInView={{ y: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{ type: "spring", stiffness: 320, damping: 70, mass: 1 }}
                    >
                        <img 
                            src={houseImage} 
                            alt="CADT Institute Innovation Center" 
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 select-none brightness-75" 
                        />

                        {/* Overlay Card Details */}
                        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 bg-gradient-to-t from-black/95 via-black/75 to-transparent text-white flex flex-col gap-4">
                            <div>
                                <span className="text-[11px] font-bold text-lime-400 uppercase tracking-widest block">
                                    LABORATORY & AFFILIATION
                                </span>
                                <h3 className="text-lg font-bold text-white mt-1">
                                    CADT Research Center
                                </h3>
                            </div>

                            <div className="flex flex-col gap-2.5 text-xs text-zinc-300">
                                <div className="flex items-start gap-2.5">
                                    <MapPin size={16} className="text-lime-400 shrink-0 mt-0.5" />
                                    <span>Institute of Digital Technology, CADT, Phnom Penh, Cambodia</span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                    <Mail size={16} className="text-lime-400 shrink-0" />
                                    <span>capstone-group12@cadt.edu.kh</span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                    <Clock size={16} className="text-lime-400 shrink-0" />
                                    <span>Lab Hours: Mon – Fri (8:00 AM – 5:00 PM)</span>
                                </div>
                            </div>

                            <div className="pt-2 border-t border-zinc-800 text-[11px] text-zinc-400">
                                Capstone Year 3 Project · Group 12
                            </div>
                        </div>
                    </motion.div>
                </div>

            </div>
        </section>
    );
}
