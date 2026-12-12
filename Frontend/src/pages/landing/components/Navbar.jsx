import { useRef, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LanguageToggle from "../../../components/LanguageToggle";
import ThemeToggle from "../../../components/ThemeToggle";

const links = [
    ["#overview", "landing.nav.overview"],
    ["#why-we-do-it", "landing.nav.whyWeDoIt"],
    ["#process", "landing.editorial.workflowLabel"],
    ["#team", "landing.nav.team"],
    ["#contact", "landing.nav.contact"],
];

export function Navbar() {
    const { t } = useTranslation();
    const dialog = useRef(null);
    const [open, setOpen] = useState(false);

    function followSection(event, href) {
        event.preventDefault();
        event.stopPropagation();
        dialog.current.close();
        if (window.location.hash !== href) window.history.pushState(null, "", href);
        const section = document.getElementById(href.slice(1));
        section.setAttribute("tabindex", "-1");
        section.focus({ preventScroll: true });
        section.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
    }

    return (
        <header className="ocr-header">
            <div className="wrap ocr-header__bar">
                <a href="#overview" className="ocr-wordmark">{t("landing.nav.brand")}</a>
                <nav className="ocr-header__nav" aria-label={t("landing.editorial.primaryNav")}>
                    {links.slice(1, -1).map(([href, key]) => <a key={href} href={href}>{t(key)}</a>)}
                </nav>
                <div className="ocr-header__tools">
                    <LanguageToggle />
                    <ThemeToggle />
                    <button
                        type="button"
                        className="ocr-menu-button"
                        aria-label={t("landing.editorial.openMenu")}
                        aria-haspopup="dialog"
                        aria-controls="ocr-menu"
                        aria-expanded={open}
                        onClick={() => { dialog.current.showModal(); setOpen(true); }}
                    >
                        <Menu size={20} aria-hidden="true" />
                    </button>
                </div>
            </div>

            <dialog id="ocr-menu" className="ocr-menu" ref={dialog} onClose={() => setOpen(false)} aria-labelledby="ocr-menu-title" data-lenis-prevent>
                <div className="wrap ocr-menu__layout">
                    <form method="dialog" className="ocr-menu__bar">
                        <p id="ocr-menu-title" className="ocr-wordmark">{t("landing.nav.brand")}</p>
                        <button type="submit" className="ocr-menu-button" aria-label={t("landing.editorial.closeMenu")}>
                            <X size={21} aria-hidden="true" />
                        </button>
                    </form>
                    <nav className="ocr-menu__links" aria-label={t("landing.editorial.primaryNav")}>
                        {links.map(([href, key]) => (
                            <a key={href} href={href} onClick={(event) => followSection(event, href)}>
                                {t(key)}<ArrowUpRight size={21} aria-hidden="true" />
                            </a>
                        ))}
                    </nav>
                    <Link to="/login" className="ocr-button" onClick={() => dialog.current.close()}>
                        {t("landing.hero.launchWorkspace")}<ArrowUpRight size={17} aria-hidden="true" />
                    </Link>
                </div>
            </dialog>
        </header>
    );
}
