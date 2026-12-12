import { ArrowUpRight, MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";

const campusQuery = "Cambodia+Academy+of+Digital+Technology+Prek+Leap+Phnom+Penh";
const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${campusQuery}`;
const campusUrl = `https://www.google.com/maps/search/?api=1&query=${campusQuery}`;
const campusMapEmbed = "https://www.openstreetmap.org/export/embed.html?bbox=104.90216%2C11.64798%2C104.92116%2C11.65948&layer=mapnik";

export function ContactSection() {
    const { t } = useTranslation();
    const copy = (key) => t("landing.editorial.contact." + key);

    return (
        <section id="contact" className="ocr-section ocr-contact" aria-labelledby="contact-heading">
            <div className="wrap">
                <div className="ocr-contact__header">
                    <div>
                        <h2 id="contact-heading">{copy("title")}</h2>
                        <p className="ocr-lead">{copy("address")}</p>
                    </div>
                    <a className="ocr-button" href={directionsUrl} target="_blank" rel="noreferrer">
                        {copy("map")}<ArrowUpRight size={17} aria-hidden="true" />
                    </a>
                </div>
                <div className="ocr-contact__map-frame">
                    <iframe
                        className="ocr-contact__map"
                        src={campusMapEmbed}
                        title={copy("mapTitle")}
                        loading="lazy"
                        tabIndex={-1}
                    />
                    <a className="ocr-contact__pin" href={campusUrl} target="_blank" rel="noreferrer" aria-label={copy("openCampusMap")}>
                        <MapPin size={34} fill="var(--brand)" aria-hidden="true" />
                    </a>
                </div>
            </div>
        </section>
    );
}
