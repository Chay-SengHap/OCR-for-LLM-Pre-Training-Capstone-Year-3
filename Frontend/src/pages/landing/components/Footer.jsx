import { useTranslation } from "react-i18next";
import { ArrowUpRight } from "lucide-react";

export function Footer() {
    const { t } = useTranslation();
    return (
        <footer id="footer" className="ocr-footer">
            <div className="wrap">
                <div className="ocr-footer__row">
                    <div>
                        <a href="#overview" className="ocr-wordmark">{t("landing.nav.brand")}</a>
                        <p>{t("landing.footer.cadtInstitute")}</p>
                    </div>
                    <nav aria-label={t("landing.editorial.footerNav")}>
                        <a href="#process">{t("landing.editorial.workflowLabel")}</a>
                        <a href="#team">{t("landing.nav.team")}</a>
                        <a href="#contact">{t("landing.nav.contact")}</a>
                        <a href="https://www.cadt.edu.kh" target="_blank" rel="noreferrer">
                            CADT <ArrowUpRight size={15} aria-hidden="true" />
                        </a>
                    </nav>
                </div>
                <p className="ocr-footer__legal">{t("landing.footer.copyright", { year: new Date().getFullYear() })}</p>
            </div>
        </footer>
    );
}
