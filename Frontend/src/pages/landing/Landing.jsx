import React from 'react';
import LenisScroll from './components/LenisScroll';
import { Navbar } from './components/Navbar';
import { HeroSection } from './sections/HeroSection';
import { Stats } from './sections/Stats';
import { TeamMarquee } from './sections/TeamMarquee';
import { Footer } from './components/Footer';

export default function Landing() {
    return (
        <div className="min-h-screen bg-[var(--page)] text-[var(--ink)] transition-colors duration-250 font-sans antialiased">
            {/* Smooth Inertia Scrolling */}
            <LenisScroll />

            {/* Dynamic Sticky Blur Navbar */}
            <Navbar />

            {/* Main Content Flow */}
            <main id="main-content" tabIndex="-1" className="focus:outline-none">
                {/* 1. Hero Section with Call To Actions */}
                <HeroSection />

                {/* 2. Why We Do It & Benchmark Metrics */}
                <Stats />

                {/* 3. Capstone Research Team */}
                <TeamMarquee />
            </main>

            {/* Platform Footer */}
            <Footer />
        </div>
    );
}