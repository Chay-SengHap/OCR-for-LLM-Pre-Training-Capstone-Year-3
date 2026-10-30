// import React, { useState } from "react";
// import { motion } from "framer-motion"; 
// import { Plus, Minus } from "lucide-react";
// import { useTranslation } from "react-i18next";
// import { whyChooseUsData } from "../data/landingData";
// import cadtBuilding from "../assets/cadt-building.jpg";

// export function WhyChooseUs() {
//     const [openIndex, setOpenIndex] = useState(0);
//     const { t } = useTranslation();

//     return (
//         <section id="features" className="py-20 md:py-28 px-4 sm:px-8 md:px-16 lg:px-24 xl:px-32 w-full bg-zinc-50 border-b border-zinc-200/80">
//             <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-16 lg:gap-24 items-center">
                
//                 {/* Left Column: Accordion */}
//                 <div className="flex flex-col">
//                     <motion.div 
//                         className="flex items-center gap-2" 
//                         initial={{ y: -15, opacity: 0 }}
//                         whileInView={{ y: 0, opacity: 1 }}
//                         viewport={{ once: true }}
//                         transition={{ delay: 0.1, type: "spring", stiffness: 320, damping: 70, mass: 1 }}
//                     >
//                         <span className="size-2 rounded-full bg-lime-600"></span>
//                         <span className="text-xs font-bold uppercase tracking-wider text-lime-700">
//                             {t("landing.features.badge", "WHY GROUND TRUTH MATTERS")}
//                         </span>
//                     </motion.div>

//                     <motion.h2 
//                         className="text-3xl sm:text-4xl font-extrabold text-zinc-950 mt-4 leading-tight tracking-tight max-w-lg"
//                         initial={{ y: 30, opacity: 0 }}
//                         whileInView={{ y: 0, opacity: 1 }}
//                         viewport={{ once: true }}
//                         transition={{ type: "spring", stiffness: 240, damping: 70, mass: 1 }}
//                     >
//                         {t("landing.features.title", "Built Specifically for the Nuances of Khmer Script")}
//                     </motion.h2>

//                     {/* Accordion List */}
//                     <div className="flex flex-col gap-3.5 mt-8 md:mt-10 w-full" role="region" aria-label="Feature list">
//                         {whyChooseUsData.map((item, index) => {
//                             const isOpen = openIndex === index;
//                             const title = t(`landing.features.items.${index}.title`, item.title);
//                             const description = t(`landing.features.items.${index}.description`, item.description);

//                             return (
//                                 <motion.div 
//                                     key={index} 
//                                     className={`rounded-xl border transition-all duration-200 overflow-hidden ${
//                                         isOpen 
//                                             ? "bg-white border-lime-500/50 shadow-md shadow-lime-500/5" 
//                                             : "bg-white/70 hover:bg-white border-zinc-200/70"
//                                     }`}
//                                     initial={{ y: 20, opacity: 0 }}
//                                     whileInView={{ y: 0, opacity: 1 }}
//                                     viewport={{ once: true }}
//                                     transition={{ delay: index * 0.08, type: "spring", stiffness: 320, damping: 70, mass: 1 }}
//                                 >
//                                     <button 
//                                         type="button"
//                                         onClick={() => setOpenIndex(isOpen ? null : index)} 
//                                         aria-expanded={isOpen}
//                                         aria-controls={`accordion-panel-${index}`}
//                                         className="w-full flex items-center justify-between p-4 sm:p-5 text-left transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500"
//                                     >
//                                         <div className="flex items-center gap-3.5 pr-3">
//                                             <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-lime-50 text-lime-700">
//                                                 {item.icon}
//                                             </div>
//                                             <span className="text-sm sm:text-base font-semibold text-zinc-800">
//                                                 {title}
//                                             </span>
//                                         </div>
//                                         <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-600">
//                                             {isOpen ? (
//                                                 <Minus className="size-3.5" aria-hidden="true" />
//                                             ) : (
//                                                 <Plus className="size-3.5" aria-hidden="true" />
//                                             )}
//                                         </div>
//                                     </button>

//                                     {/* Expandable Description */}
//                                     <div 
//                                         id={`accordion-panel-${index}`}
//                                         className={`grid transition-all duration-300 ease-in-out ${
//                                             isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
//                                         }`}
//                                     >
//                                         <div className="overflow-hidden">
//                                             <p className="px-5 pb-5 pt-0 text-xs sm:text-sm text-zinc-600 leading-relaxed">
//                                                 {description}
//                                             </p>
//                                         </div>
//                                     </div>
//                                 </motion.div>
//                             );
//                         })}
//                     </div>
//                 </div>

//                 {/* Right Column: Synchronized Feature Image */}
//                 <div className="flex flex-col justify-center items-center">
//                     <motion.div 
//                         className="relative w-full aspect-[4/3] max-w-lg rounded-2xl overflow-hidden shadow-xl bg-zinc-900 border border-zinc-200" 
//                         initial={{ y: 30, opacity: 0 }}
//                         whileInView={{ y: 0, opacity: 1 }}
//                         viewport={{ once: true }}
//                         transition={{ type: "spring", stiffness: 320, damping: 70, mass: 1 }}
//                     >
//                         {/* Default Image fallback */}
//                         <img 
//                             src={cadtBuilding} 
//                             alt="CADT Research Overview" 
//                             className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 ease-in-out ${
//                                 openIndex === null ? "opacity-100 scale-100" : "opacity-0 scale-95 pointer-events-none"
//                             }`}
//                         />
//                         {/* Accordion-specific images */}
//                         {whyChooseUsData.map((item, index) => (
//                             <img 
//                                 key={index} 
//                                 src={item.image} 
//                                 alt={t(`landing.features.items.${index}.title`, item.title)}
//                                 className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 ease-in-out ${
//                                     openIndex === index ? "opacity-100 scale-100" : "opacity-0 scale-95 pointer-events-none"
//                                 }`}
//                             />
//                         ))}

//                         <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-6 text-white">
//                             <span className="text-[11px] font-semibold text-lime-400 uppercase tracking-wider block">
//                                 {t("landing.features.previewBadge", "Interactive Preview")}
//                             </span>
//                             <span className="text-sm font-bold mt-1 block">
//                                 {openIndex !== null 
//                                     ? t(`landing.features.items.${openIndex}.title`, whyChooseUsData[openIndex]?.title) 
//                                     : t("landing.features.previewDefault", "Annotation Preview")}
//                             </span>
//                         </div>
//                     </motion.div>
//                 </div>

//             </div>
//         </section>
//     );
// }
