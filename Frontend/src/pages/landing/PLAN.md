# Landing Page Component Extraction & TSX to JSX Migration Plan

**Project:** Khmer OCR for LLM Pre-Training (Capstone Year 3)  
**Target Directory:** [Frontend/src/pages/landing/](file:///d:/Year3/capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/landing/)  
**Source Directory:** [Frontend/src/pages/landing/estate-reactjs/reactjs/src/](file:///d:/Year3/capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/landing/estate-reactjs/reactjs/src/)  
**Output Format:** Pure React JSX (`.jsx` / `.js`) — No TypeScript  
**Status:** Planned (Ready for Implementation)  

---

## 1. Executive Summary & Objective

The goal is to extract the rich visual sections, interactive components, and animations from the `estate-reactjs` template into the project's landing page folder ([Frontend/src/pages/landing/](file:///d:/Year3/capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/landing/)). 

### Key Constraints & Requirements:
1. **Extension Requirement:** All components and data files must use standard React JSX (`.jsx` and `.js`), completely stripping all TypeScript interfaces, generic types, and type annotations.
2. **Modular Architecture:** Instead of a single monolithic file, extract components into organized `components/`, `sections/`, `data/`, and `assets/` subdirectories.
3. **Full Animation & Interaction Support:** Maintain the smooth scrolling (Lenis), scroll-triggered entrance animations (`framer-motion`), counting counters, horizontal scroll gallery, accordions, and infinite marquee testimonials.
4. **Project Integration:** Hook up authentication routes (`/login`), preserve Khmer OCR platform identity and student team showcase (CADT Group 12), and ensure compatibility with Tailwind CSS v4.

---

## 2. Component Inventory & Mapping Table

| Template File (Source TSX) | Target Path (Extracted JSX) | Type | Dependencies / Key Features |
|---|---|---|---|
| `components/count-number.tsx` | `components/CountNumber.jsx` | Component | `framer-motion` (`useInView`, `useMotionValue`, `useSpring`) |
| `components/lenis-scroll.tsx` | `components/LenisScroll.jsx` | Component | `lenis` smooth scrolling wrapper |
| `components/navbar.tsx` | `components/Navbar.jsx` | Component | Sticky backdrop blur, mobile drawer, route navigation to `/login` |
| `components/footer.tsx` | `components/Footer.jsx` | Component | Spring reveal links, platform branding, vector badge |
| `sections/hero-sections.tsx` | `sections/HeroSection.jsx` | Section | Fullscreen hero, backdrop-blur badge, CTA buttons |
| `sections/stats.tsx` | `sections/Stats.jsx` | Section | Responsive metric counters powered by `CountNumber` |
| `sections/gallery.tsx` | `sections/Gallery.jsx` | Section | Horizontal scroll interaction pinned on vertical scroll |
| `sections/why-choose-us.tsx` | `sections/WhyChooseUs.jsx` | Section | Interactive accordion with synchronized image switching |
| `sections/testimonials.tsx` | `sections/Testimonials.jsx` | Section | Dual-column infinite marquee (up & down) with hover pause |
| `sections/call-to-action.tsx` | `sections/CallToAction.jsx` | Section | Overlapping floating card stack hover effect |
| `sections/contact.tsx` | `sections/Contact.jsx` | Section | Responsive contact form and support schedule card |
| `data/data.tsx` | `data/landingData.js` | Data | JavaScript data arrays for accordion features and testimonials |
| `assets/*.png` | `assets/*.png` | Assets | Local images (`house.png`, `galleryImage1.png` - `4.png`) |
| `public/hero-image.png` | `public/hero-image.png` | Assets | Hero background texture |

---

## 3. Dependencies & Styling Prerequisites

### 3.1 Required Packages
The extracted components require two packages:
```bash
cd Frontend
npm install framer-motion lenis
```
*Note: `lucide-react` is already installed in [Frontend/package.json](file:///d:/Year3/capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/package.json).*

### 3.2 CSS Keyframe Animations (Marquee)
Add the marquee keyframes from the template into [Frontend/src/index.css](file:///d:/Year3/capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/index.css):
```css
@keyframes marquee-up {
  0% { transform: translateY(0); }
  100% { transform: translateY(-50%); }
}

@keyframes marquee-down {
  0% { transform: translateY(-50%); }
  100% { transform: translateY(0); }
}

.animate-marquee-up {
  animation: marquee-up 30s linear infinite;
}

.animate-marquee-down {
  animation: marquee-down 30s linear infinite;
}

.animate-marquee-up:hover,
.animate-marquee-down:hover {
  animation-play-state: paused;
}
```

---

## 4. Directory Structure (Before & After)

### Current Layout:
```
Frontend/src/pages/landing/
├── Landing.jsx
└── estate-reactjs/
    └── reactjs/
        └── src/
            ├── components/
            ├── sections/
            ├── data/
            └── assets/
```

### Target Clean Layout:
```
Frontend/src/pages/landing/
├── Landing.jsx                     # Composed root landing page
├── PLAN.md                         # This implementation plan
├── assets/                         # Extracted image assets
│   ├── hero-image.png
│   ├── house.png
│   ├── galleryImage1.png
│   ├── galleryImage2.png
│   ├── galleryImage3.png
│   └── galleryImage4.png
├── components/                     # Reusable UI widgets
│   ├── Navbar.jsx
│   ├── Footer.jsx
│   ├── CountNumber.jsx
│   └── LenisScroll.jsx
├── sections/                       # Feature sections
│   ├── HeroSection.jsx
│   ├── Stats.jsx
│   ├── Gallery.jsx
│   ├── WhyChooseUs.jsx
│   ├── Testimonials.jsx
│   ├── CallToAction.jsx
│   ├── Contact.jsx
│   └── TeamSection.jsx             # Retained CADT Group 12 student team showcase
└── data/
    └── landingData.js              # Plain JS data structures
```

---

## 5. Detailed Component Conversion Specifications

### 5.1 `CountNumber.jsx`
* **Source:** `estate-reactjs/reactjs/src/components/count-number.tsx`
* **Changes:**
  * Remove `interface CountUpProps`.
  * Replace `useRef<HTMLSpanElement>(null)` with `useRef(null)`.
  * Convert `getDecimalPlaces(num: number): number` to standard JavaScript `(num) => ...`.
  * Convert `formatValue = useCallback((latest: number) => ...)` to remove `: number`.
  * Maintain all `useMotionValue` and `useSpring` logic.

### 5.2 `LenisScroll.jsx`
* **Source:** `estate-reactjs/reactjs/src/components/lenis-scroll.tsx`
* **Changes:**
  * Strip TypeScript types on RAF callback `(time) => ...`.
  * Export default functional component.

### 5.3 `Navbar.jsx`
* **Source:** `estate-reactjs/reactjs/src/components/navbar.tsx`
* **Changes:**
  * Import `useNavigate` from `react-router-dom`.
  * Connect "Get Started" and mobile menu buttons to `navigate('/login')`.
  * Replace dead `#` links with meaningful anchors: `#about`, `#features`, `#stats`, `#team`, `#contact`.
  * Provide fallback logo badge for Khmer OCR Platform.

### 5.4 `Footer.jsx`
* **Source:** `estate-reactjs/reactjs/src/components/footer.tsx`
* **Changes:**
  * Retain `framer-motion` spring link reveal animations.
  * Update brand description and copy to reflect the Khmer OCR Capstone Project.
  * Update legal and copyright text to: `Copyright 2026 © Khmer OCR Platform · CADT Capstone Group 12`.

### 5.5 `HeroSection.jsx`
* **Source:** `estate-reactjs/reactjs/src/sections/hero-sections.tsx`
* **Changes:**
  * Update background image import to local `./assets/hero-image.png`.
  * Connect "Get Started" / "Log in" primary button to `navigate('/login')`.
  * Hook up secondary button "Learn More" to smooth-scroll down to `#about` or `#features`.

### 5.6 `Stats.jsx`
* **Source:** `estate-reactjs/reactjs/src/sections/stats.tsx`
* **Changes:**
  * Update import path: `import CountUp from "../components/CountNumber";`.
  * Keep responsive counters with numbers tailored for OCR datasets (e.g., 5,000+ verified images, 98% OCR accuracy, 100% human-verified).

### 5.7 `Gallery.jsx`
* **Source:** `estate-reactjs/reactjs/src/sections/gallery.tsx`
* **Changes:**
  * Replace `useRef<HTMLDivElement>(null)` with `useRef(null)`.
  * Update image imports to `../assets/galleryImage*.png`.
  * Preserve horizontal scroll transformation calculation on scroll event listener.

### 5.8 `WhyChooseUs.jsx`
* **Source:** `estate-reactjs/reactjs/src/sections/why-choose-us.tsx`
* **Changes:**
  * Replace `useState<number | null>(null)` with `useState(null)`.
  * Update imports to `../data/landingData` and `../assets/house.png`.
  * Preserve CSS grid accordion expansion animation (`grid-rows-[1fr]` / `grid-rows-[0fr]`).

### 5.9 `Testimonials.jsx`
* **Source:** `estate-reactjs/reactjs/src/sections/testimonials.tsx`
* **Changes:**
  * Remove TypeScript type parameter `(item: typeof testimonialsCol1[0], index: number)`.
  * Update imports from `../data/landingData`.
  * Keep dual-column marquee animation classes (`animate-marquee-up`, `animate-marquee-down`).

### 5.10 `CallToAction.jsx` & `Contact.jsx`
* **Sources:** `estate-reactjs/reactjs/src/sections/call-to-action.tsx` & `contact.tsx`
* **Changes:**
  * Update image imports.
  * Connect form submit handler to prevent default behavior and notify user.
  * Strip all inline type casts.

### 5.11 `landingData.js`
* **Source:** `estate-reactjs/reactjs/src/data/data.tsx`
* **Changes:**
  * Remove `export interface WhyChooseUsItem` and `export interface TestimonialItem`.
  * Export plain JavaScript arrays `whyChooseUsData`, `testimonialsCol1`, and `testimonialsCol2`.

---

## 6. Assembling `Landing.jsx`

The main [Frontend/src/pages/landing/Landing.jsx](file:///d:/Year3/capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/pages/landing/Landing.jsx) will orchestrate the full page:

```jsx
import React from 'react';
import LenisScroll from './components/LenisScroll';
import { Navbar } from './components/Navbar';
import { HeroSection } from './sections/HeroSection';
import { Stats } from './sections/Stats';
import { Gallery } from './sections/Gallery';
import { WhyChooseUs } from './sections/WhyChooseUs';
import { Testimonials } from './sections/Testimonials';
import { CallToAction } from './sections/CallToAction';
import { Contact } from './sections/Contact';
import { Footer } from './components/Footer';

export default function Landing() {
    return (
        <div className="min-h-screen bg-white text-zinc-900 selection:bg-lime-400 selection:text-black">
            <LenisScroll />
            <Navbar />
            <main>
                <HeroSection />
                <Stats />
                <Gallery />
                <WhyChooseUs />
                <Testimonials />
                <CallToAction />
                <Contact />
            </main>
            <Footer />
        </div>
    );
}
```

---

## 7. Execution & Verification Checklist

- [x] **Step 1:** Confirm `framer-motion` and `lenis` installation in `Frontend/package.json`.
- [x] **Step 2:** Copy image assets from `estate-reactjs/reactjs/src/assets/` and `public/` into `Frontend/src/pages/landing/assets/` and `Frontend/public/`.
- [x] **Step 3:** Add `@keyframes marquee-left`, `marquee-up` & `marquee-down` to [Frontend/src/index.css](file:///d:/Year3/capstone/OCR-for-LLM-Pre-Training-Capstone-Year-3/Frontend/src/index.css).
- [x] **Step 4:** Extract and convert `landingData.js`.
- [x] **Step 5:** Extract and convert `components/` (`CountNumber.jsx`, `LenisScroll.jsx`, `Navbar.jsx`, `Footer.jsx`).
- [x] **Step 6:** Extract and convert `sections/` (`HeroSection.jsx`, `Stats.jsx`, `TeamMarquee.jsx`, `WhyChooseUs.jsx`).
- [x] **Step 7:** Add CADT building background to Hero & full-color 21st.dev style Team marquee.
- [x] **Step 8:** Integrate Khmer & English language toggle + Dark/Light theme toggle in Navbar.
- [x] **Step 9:** Transformed stats section to "Why We Do It" (`#why-we-do-it`).
- [x] **Step 10:** Removed 3 requested sections (`Testimonials`, `CallToAction`, `Contact`) and cleaned up Navbar & Footer anchors.
- [x] **Step 11:** Run `npm run build` from `Frontend` to verify zero build issues (exited code 0).
