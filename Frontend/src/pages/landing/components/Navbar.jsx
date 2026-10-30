import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LanguageToggle from "../../../components/LanguageToggle";

export function Navbar() {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const navigate = useNavigate();
    const { t } = useTranslation();

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 40);
        };
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    const navLinks = [
        { name: t("landing.nav.overview", "Overview"), href: "#overview" },
        { name: t("landing.nav.whyWeDoIt", "Why We Do It"), href: "#why-we-do-it" },
        { name: t("landing.nav.team", "Team"), href: "#team" },
        { name: t("landing.nav.features", "Features"), href: "#features" },
    ];

    return (
        <>
            <header className="fixed top-0 left-0 right-0 z-50 flex justify-center pointer-events-none p-3 sm:p-4">
                <nav 
                    aria-label="Main Navigation"
                    className={`pointer-events-auto transition-all duration-500 flex items-center justify-between ${
                        scrolled 
                            ? "w-full max-w-5xl bg-zinc-950/80 backdrop-blur-xl border border-zinc-800/80 rounded-full px-5 py-3 shadow-xl shadow-black/30" 
                            : "w-full max-w-7xl px-4 sm:px-8 py-3 bg-transparent"
                    }`}
                >
                    {/* Brand */}
                    <a 
                        href="#overview" 
                        className="flex items-center gap-3 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400 rounded-lg p-1"
                        aria-label="Khmer OCR Platform Homepage"
                    >
                        {/* <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime-500 font-bold text-zinc-950 transition-transform group-hover:scale-105 shadow-sm shadow-lime-500/30">
                            K
                        </div> */}
                        <div className="flex flex-col">
                            <span className="text-sm font-semibold tracking-tight text-white transition-colors group-hover:text-lime-400">
                                {t("landing.nav.brand", "Khmer OCR")}
                            </span>
                            <span className="text-[10px] text-zinc-400 font-normal">
                                {t("landing.nav.brandSub", "Capstone Platform")}
                            </span>
                        </div>
                    </a>

                    {/* Desktop links */}
                    <div className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium">
                        {navLinks.map((link) => (
                            <a 
                                key={link.href}
                                href={link.href} 
                                className="text-zinc-300 hover:text-white transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400 rounded py-1 px-1.5"
                            >
                                {link.name}
                            </a>
                        ))}
                    </div>

                    {/* Desktop Actions: Language Toggle, Workspace CTA */}
                    <div className="hidden md:flex items-center gap-3">
                        <LanguageToggle />

                        <button 
                            type="button"
                            onClick={() => navigate('/login')}
                            className="px-5 py-2.5 rounded-full text-xs font-semibold cursor-pointer transition-all duration-300 bg-lime-500 text-zinc-950 hover:bg-lime-400 active:scale-95 shadow-md shadow-lime-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                        >
                            {t("landing.nav.loginWorkspace", "Log in / Workspace →")}
                        </button>
                    </div>

                    {/* Mobile Controls */}
                    <div className="md:hidden flex items-center gap-2">
                        <LanguageToggle />
                        <button 
                            type="button"
                            onClick={() => setMobileOpen(true)} 
                            aria-label="Open mobile navigation menu"
                            aria-expanded={mobileOpen}
                            className="flex items-center justify-center min-w-[36px] min-h-[36px] rounded-lg text-white hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400 cursor-pointer ml-1"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <line x1="4" x2="20" y1="12" y2="12" />
                                <line x1="4" x2="20" y1="6" y2="6" />
                                <line x1="4" x2="20" y1="18" y2="18" />
                            </svg>
                        </button>
                    </div>
                </nav>
            </header>

            {/* Mobile Menu Drawer Overlay */}
            <div 
                className={`fixed inset-0 z-50 md:hidden transition-opacity duration-300 ${
                    mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}
                aria-hidden={!mobileOpen}
            >
                <div 
                    className="absolute inset-0 bg-black/70 backdrop-blur-md" 
                    onClick={() => setMobileOpen(false)}
                />
                <div 
                    className={`absolute top-0 right-0 h-full w-full max-w-xs bg-zinc-950 border-l border-zinc-800 p-6 flex flex-col justify-between transition-transform duration-300 ease-out ${
                        mobileOpen ? 'translate-x-0' : 'translate-x-full'
                    }`}
                >
                    <div className="flex flex-col gap-6">
                        <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
                            <div className="flex items-center gap-2">
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-lime-500 font-bold text-zinc-950 text-sm">
                                    K
                                </div>
                                <span className="text-sm font-semibold text-white">Khmer OCR</span>
                            </div>
                            <button 
                                type="button"
                                onClick={() => setMobileOpen(false)} 
                                aria-label="Close navigation menu"
                                className="flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <line x1="18" y1="6" x2="6" y2="18" />
                                    <line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                            </button>
                        </div>

                        <nav className="flex flex-col gap-2" aria-label="Mobile Navigation Links">
                            {navLinks.map((link) => (
                                <a 
                                    key={link.href}
                                    href={link.href} 
                                    onClick={() => setMobileOpen(false)} 
                                    className="px-3 py-3 rounded-lg text-base font-medium text-zinc-300 hover:text-white hover:bg-zinc-900 transition-colors"
                                >
                                    {link.name}
                                </a>
                            ))}
                        </nav>
                    </div>

                    <div className="pt-6 border-t border-zinc-800 flex flex-col gap-3">
                        <button 
                            type="button"
                            onClick={() => {
                                setMobileOpen(false);
                                navigate('/login');
                            }}
                            className="w-full py-3.5 px-4 rounded-xl text-sm font-semibold bg-lime-500 text-zinc-950 hover:bg-lime-400 active:scale-98 transition shadow-lg shadow-lime-500/20 cursor-pointer"
                        >
                            {t("landing.nav.loginWorkspace", "Log in to Workspace →")}
                        </button>
                    </div>
                </div>
            </div>
        </>
    );
}
