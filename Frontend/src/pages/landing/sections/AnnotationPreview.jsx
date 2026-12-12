import { useState } from "react";
import { Check, FileText, ScanLine } from "lucide-react";
import { useTranslation } from "react-i18next";

export function AnnotationPreview() {
    const { t } = useTranslation();
    const [corrected, setCorrected] = useState(true);

    return (
        <div className="ocr-preview app-frame" aria-label={t("landing.editorial.preview")} data-visual>
            <div className="ocr-preview__bar">
                <span><ScanLine size={19} aria-hidden="true" />{t("landing.editorial.preview")}</span>
                <span className="ocr-preview__language" lang="km">ខ្មែរ</span>
            </div>
            <div className="ocr-preview__body">
                <div className="ocr-preview__source">
                    <span className="ocr-kicker">{t("landing.editorial.source")}</span>
                    <p className="ocr-paper" lang="km">
                        <span>ដើមឈើផ្តល់ម្លប់</span>
                        <span>ដល់អ្នកដំណើរ។</span>
                    </p>
                </div>
                <div className="ocr-preview__review">
                    <div className="ocr-preview__controls" role="group" aria-label={t("landing.editorial.transcription")}>
                        <button type="button" aria-pressed={!corrected} onClick={() => setCorrected(false)}>{t("landing.editorial.draft")}</button>
                        <button type="button" aria-pressed={corrected} onClick={() => setCorrected(true)}>{t("landing.editorial.corrected")}</button>
                    </div>
                    <p lang="km" aria-live="polite">ដើមឈើផ្តល់ម្លប់ដល់<mark>{corrected ? "អ្នកដំណើរ" : "អ្នកដណើរ"}</mark>។</p>
                </div>
            </div>
            <div className="ocr-preview__bar ocr-preview__status">
                {corrected ? <Check size={16} aria-hidden="true" /> : <FileText size={16} aria-hidden="true" />}
                {t(corrected ? "landing.editorial.compared" : "landing.editorial.needsCheck")}
            </div>
        </div>
    );
}
