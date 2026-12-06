import { useEffect, useState } from "react";
import { showBackToTop } from "../logic/scrollChrome";
import { secondary } from "./ui";

/** Bottom-right button after one screen of scrolling: smooth scroll to the top (instant under reduced motion), focus on the top bar's first link. */
export function BackToTop() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const onScroll = () => setShown(showBackToTop(window.scrollY, window.innerHeight));
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  if (!shown) return null;
  const toTop = () => {
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
    document.querySelector<HTMLElement>("header a")?.focus({ preventScroll: true });
  };
  return (
    <button type="button" onClick={toTop} className={`${secondary} fixed right-4 bottom-4 z-20 shadow-sm min-[480px]:right-6 min-[480px]:bottom-6`}>
      Back to top
    </button>
  );
}
