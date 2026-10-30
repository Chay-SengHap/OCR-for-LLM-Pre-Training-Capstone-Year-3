import React from "react";
import { ShieldCheck, Database, FileText, Cpu, Users } from "lucide-react";
import cadtBuilding from "../assets/cadt-building.jpg";
import galleryImage1 from "../assets/galleryImage1.png";
import galleryImage2 from "../assets/galleryImage2.png";
import galleryImage3 from "../assets/galleryImage3.png";
import galleryImage4 from "../assets/galleryImage4.png";

export const whyChooseUsData = [
    {
        icon: <ShieldCheck className="size-5 text-lime-600" aria-hidden="true" />,
        title: "Verified Ground-Truth Dataset",
        description: "Every scanned page is paired with verified ground-truth text, ensuring zero halluncinations and high data fidelity for Khmer LLM pre-training.",
        image: cadtBuilding
    },
    {
        icon: <Database className="size-5 text-lime-600" aria-hidden="true" />,
        title: "Standardized JSONL Export",
        description: "Seamlessly export paired text and images formatted directly for modern vision-language models and OCR training pipelines.",
        image: galleryImage1
    },
    {
        icon: <FileText className="size-5 text-lime-600" aria-hidden="true" />,
        title: "Dual Review & Quality Control",
        description: "Integrated review loops between annotators and advisors guarantee that complex ligatures, subscripts, and vintage fonts are accurately transcribed.",
        image: galleryImage2
    },
    {
        icon: <Cpu className="size-5 text-lime-600" aria-hidden="true" />,
        title: "Pre-Filled OCR Intelligence",
        description: "Annotators review intelligent pre-filled text rather than typing from scratch, multiplying dataset creation speed tenfold.",
        image: galleryImage3
    },
    {
        icon: <Users className="size-5 text-lime-600" aria-hidden="true" />,
        title: "Collaborative Academic Team",
        description: "Built at the Institute of Digital Technology (CADT) by Capstone Group 12 to preserve printed Khmer cultural heritage.",
        image: galleryImage4
    }
];

export const testimonialsCol1 = [
    {
        name: "CADT Research Lab",
        location: "Phnom Penh, Cambodia",
        avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?fit=crop&w=120&h=120&q=80",
        text: "This annotation pipeline provides the exact ground-truth precision required to fine-tune generative Khmer models without hallucinations."
    },
    {
        name: "Linguistics Researcher",
        location: "Siem Reap, Cambodia",
        avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?fit=crop&w=120&h=120&q=80",
        text: "Preserving historical palm leaf manuscripts and 20th-century print archives into clean machine-readable corpora is now a reality."
    },
    {
        name: "NLP Engineer",
        location: "CADT Institute",
        avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?fit=crop&w=120&h=120&q=80",
        text: "The web interface is responsive, fast, and makes verifying 500+ images per session effortless for our student annotation team."
    }
];

export const testimonialsCol2 = [
    {
        name: "Dataset Advisor",
        location: "Phnom Penh, Cambodia",
        avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?fit=crop&w=120&h=120&q=80",
        text: "The tracking metrics, reviewer re-assignment queues, and instant batch status analytics give us 100% confidence in our deliverables."
    },
    {
        name: "Digital Humanities Project",
        location: "National Archives",
        avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?fit=crop&w=120&h=120&q=80",
        text: "Clean Khmer text is scarce on the internet. This tool is a cornerstone for the digital future of our national language."
    },
    {
        name: "Student Annotator",
        location: "IDT - CADT",
        avatar: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?fit=crop&w=120&h=120&q=80",
        text: "The keyboard shortcuts, synchronized zoom viewer, and clean UI make reviewing text against document crops straightforward and enjoyable."
    }
];
