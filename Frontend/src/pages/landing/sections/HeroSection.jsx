import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import heroIllustration from "../assets/ocr-document-illustration.webp";

export function HeroSection() {
    const { t } = useTranslation();

    return (
        <section id="overview" className="ocr-hero hero" aria-labelledby="hero-title" data-enter>
            <div className="wrap ocr-hero__layout">
                <div className="ocr-hero__copy">
                    <p className="ocr-kicker">{t("landing.hero.subBadge")}</p>
                    <h1 id="hero-title">{t("landing.hero.fullTitle")}</h1>
                    <p className="ocr-lead">{t("landing.hero.subtitle")}</p>
                    <div className="ocr-actions">
                        <Link to="/login" className="ocr-button">{t("landing.hero.launchWorkspace")}<ArrowUpRight size={17} aria-hidden="true" /></Link>
                        <a href="#process" className="ocr-text-link">{t("landing.editorial.workflowLink")}</a>
                    </div>
                </div>

                <img
                    className="ocr-hero__illustration"
                    src={heroIllustration}
                    alt={t("landing.hero.illustrationAlt")}
                    width="1254"
                    height="1254"
                    fetchPriority="high"
                />
            </div>
        </section>
    );
}
