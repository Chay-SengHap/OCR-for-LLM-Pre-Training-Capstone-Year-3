import { useTranslation } from "react-i18next";
import LenisScroll from "./components/LenisScroll";
import { Navbar } from "./components/Navbar";
import { HeroSection } from "./sections/HeroSection";
import { Stats } from "./sections/Stats";
import { TeamShowcase } from "./sections/TeamShowcase";
import { ContactSection } from "./sections/ContactSection";
import { Footer } from "./components/Footer";
import "./landing.css";

export default function Landing() {
    const { t } = useTranslation();

    return (
        <div className="ocr-landing" data-type="software" data-motion="on">
            <LenisScroll />
            <a className="ocr-skip" href="#main-content">{t("landing.editorial.skip")}</a>
            <Navbar />
            <main id="main-content" tabIndex={-1}>
                <HeroSection />
                <Stats />
                <TeamShowcase />
                <ContactSection />
            </main>
            <Footer />
        </div>
    );
}
