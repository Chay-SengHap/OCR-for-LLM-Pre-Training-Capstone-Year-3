import { useTranslation } from "react-i18next";
import cadtBuilding from "../assets/cadt-building.jpg";
import { AnnotationPreview } from "./AnnotationPreview";

const steps = ["assign", "annotate", "review", "export"];

export function Stats() {
    const { t } = useTranslation();
    const copy = (key) => t("landing.editorial." + key);

    return (
        <>
            <section id="why-we-do-it" className="ocr-section ocr-surface" aria-labelledby="mission-heading">
                <div className="wrap ocr-story">
                    <div>
                        <p className="ocr-kicker">{t("landing.nav.whyWeDoIt")}</p>
                        <h2 id="mission-heading">{copy("missionTitle")}</h2>
                        <p className="ocr-lead">{copy("missionBody")}</p>
                        <p className="ocr-target"><strong>6,000+</strong><span>{copy("target")}</span></p>
                    </div>
                    <div className="ocr-photo">
                        <img src={cadtBuilding} alt={t("landing.hero.imageAlt")} width="659" height="465" loading="lazy" />
                    </div>
                </div>
            </section>
            <section id="process" className="ocr-section" aria-labelledby="process-heading">
                <div className="wrap ocr-ledger">
                    <div className="ocr-ledger__heading">
                        <h2 id="process-heading">{copy("processTitle")}</h2>
                        <p className="ocr-lead">{copy("processBody")}</p>
                    </div>
                    <div>
                        <ol className="ocr-steps">
                            {steps.map((step, index) => (
                                <li key={step}>
                                    <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                                    <div>
                                        <h3>{copy("steps." + step + ".title")}</h3>
                                        <p>{copy("steps." + step + ".body")}</p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                        <details className="ocr-process-preview">
                            <summary>{copy("tryPreview")}</summary>
                            <AnnotationPreview />
                        </details>
                    </div>
                </div>
            </section>
        </>
    );
}
