import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Mail } from "lucide-react";

const GithubIcon = ({ size = 15 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
        <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
);

export function TeamShowcase() {
    const { t } = useTranslation();
    const [activeMember, setActiveMember] = useState(0);

    const teamMembers = [
        {
            id: "110286",
            name: t("landing.team.members.senghap.name", "Chay Senghap"),
            role: t("landing.team.members.senghap.role", "Team Lead & Full-Stack"),
            image: { src: "/images/senghap.jpg", width: 750, height: 1024 },
            socials: [
                { icon: <GithubIcon size={15} />, link: "https://github.com/Chay-SengHap", label: "GitHub" },
                { icon: <Mail size={15} />, link: "mailto:senghap.chay@cadt.edu.kh", label: "Email" },
            ],
        },
        {
            id: "110074",
            name: t("landing.team.members.srongchhay.name", "Ly Srongchhay"),
            role: t("landing.team.members.srongchhay.role", "Frontend & Annotation UI"),
            image: { src: "/images/srongchay.jpg", width: 937, height: 1280 },
            socials: [
                { icon: <GithubIcon size={15} />, link: "https://github.com/LySrongchhay", label: "GitHub" },
                { icon: <Mail size={15} />, link: "mailto:srongchhay.ly@cadt.edu.kh", label: "Email" },
            ],
        },
        {
            id: "110270",
            name: t("landing.team.members.sorayuth.name", "Roth Sorayuth"),
            role: t("landing.team.members.sorayuth.role", "Backend & Data Pipeline"),
            image: { src: "/images/yuth.jpg", width: 937, height: 1280 },
            socials: [
                { icon: <GithubIcon size={15} />, link: "https://github.com/roth-sorayuth", label: "GitHub" },
                { icon: <Mail size={15} />, link: "mailto:sorayuth.roth@cadt.edu.kh", label: "Email" },
            ],
        },
        {
            id: "110007",
            name: t("landing.team.members.sreyka.name", "Heng Sreyka"),
            role: t("landing.team.members.sreyka.role", "Quality Reviewer & Testing"),
            image: { src: "/images/sreyka.jpg", width: 750, height: 1024 },
            socials: [
                { icon: <GithubIcon size={15} />, link: "https://github.com/John88897", label: "GitHub" },
                { icon: <Mail size={15} />, link: "mailto:sreyka.heng@cadt.edu.kh", label: "Email" },
            ],
        },
        {
            id: "110249",
            name: t("landing.team.members.veasna.name", "Chan Veasna"),
            role: t("landing.team.members.veasna.role", "OCR Inference & Processing"),
            image: { src: "/images/veasna.jpg", width: 937, height: 1280 },
            socials: [
                { icon: <GithubIcon size={15} />, link: "https://github.com/VeasnaChan1", label: "GitHub" },
                { icon: <Mail size={15} />, link: "mailto:veasna.chan@cadt.edu.kh", label: "Email" },
            ],
        },
        {
            id: "110085",
            name: t("landing.team.members.kimsorng.name", "Sarong Kimsorng"),
            role: t("landing.team.members.kimsorng.role", "Dataset Curation & Validation"),
            image: { src: "/images/kimsorng.jpg", width: 750, height: 1024 },
            socials: [
                { icon: <GithubIcon size={15} />, link: "https://github.com/kimsorngDev", label: "GitHub" },
                { icon: <Mail size={15} />, link: "mailto:kimsorng.sarong@cadt.edu.kh", label: "Email" },
            ],
        },
    ];


    return (
        <section id="team" className="ocr-section ocr-surface" aria-labelledby="team-heading">
            <div className="wrap">
                <div className="ocr-team__heading">
                    <div>
                        <p className="ocr-kicker">{t("landing.team.badge")}</p>
                        <h2 id="team-heading">{t("landing.team.title")}</h2>
                    </div>
                    <p className="ocr-lead">{t("landing.editorial.teamBody")}</p>
                </div>
                <div className="ocr-team">
                    <div className="ocr-team__portraits">
                        {teamMembers.map((member, index) => (
                            <button
                                key={member.id}
                                type="button"
                                className="ocr-team__portrait"
                                aria-label={member.name}
                                aria-pressed={activeMember === index}
                                onMouseEnter={() => setActiveMember(index)}
                                onFocus={() => setActiveMember(index)}
                                onClick={() => setActiveMember(index)}
                            >
                                <img {...member.image} alt="" loading="lazy" />
                            </button>
                        ))}
                    </div>
                    <ul className="ocr-team__roster">
                        {teamMembers.map((member, index) => (
                            <li
                                key={member.id}
                                className="ocr-team__row"
                                data-active={activeMember === index}
                                onMouseEnter={() => setActiveMember(index)}
                            >
                                <div className="ocr-team__identity">
                                    <h3>
                                        <button
                                            type="button"
                                            aria-pressed={activeMember === index}
                                            onFocus={() => setActiveMember(index)}
                                            onClick={() => setActiveMember(index)}
                                        >
                                            {member.name}
                                        </button>
                                    </h3>
                                    <p>{member.role}</p>
                                </div>
                                <div className="ocr-team__links" onFocus={() => setActiveMember(index)}>
                                    {member.socials.map((social) => (
                                        <a key={social.link} href={social.link} target={social.link.startsWith("https:") ? "_blank" : undefined} rel="noreferrer" aria-label={member.name + " · " + social.label}>
                                            {social.icon}
                                        </a>
                                    ))}
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    );
}
