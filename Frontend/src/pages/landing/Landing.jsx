import React from 'react';
import LenisScroll from './components/LenisScroll';
import { Navbar } from './components/Navbar';
import { HeroSection } from './sections/HeroSection';
import { Stats } from './sections/Stats';
import { TeamMarquee } from './sections/TeamMarquee';
// import { WhyChooseUs } from './sections/WhyChooseUs';
import { Footer } from './components/Footer';

export default function Landing() {
    return (
        <div className="min-h-screen bg-zinc-950 text-zinc-900 selection:bg-lime-400 selection:text-zinc-950 font-sans antialiased">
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

                {/* 3. Infinite Marquee Team Section */}
                <TeamMarquee />

                {/* 4. Why Khmer Ground-Truth Matters (Interactive Synced Accordion) */}
                {/* <WhyChooseUs /> */}
            </main>

            {/* Platform Footer */}
            <Footer />
        </div>
    );
}