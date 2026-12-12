import { useEffect } from "react";
import Lenis from "lenis";

export default function LenisScroll() {
    useEffect(() => {
        const preferences = window.matchMedia("(prefers-reduced-motion: reduce)");
        let lenis;

        function update() {
            if (preferences.matches) {
                lenis?.destroy();
                lenis = undefined;
            } else if (!lenis) {
                lenis = new Lenis({ autoRaf: true, anchors: true });
            }
        }

        update();
        preferences.addEventListener("change", update);
        return () => {
            preferences.removeEventListener("change", update);
            lenis?.destroy();
        };
    }, []);

    return null;
}
