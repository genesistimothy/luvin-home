import { useEffect } from "react";

/**
 * Reveals every `.fade-up` element once it scrolls into view (the homepage reveal: fade plus a small rise).
 * Runs after every render of the page, so cards that appear later (content arriving from the CMS, a new filter)
 * are observed too; elements already revealed are skipped.
 */
export function useScrollReveal() {
  useEffect(() => {
    const elements = document.querySelectorAll(".fade-up:not(.is-visible)");

    if (!("IntersectionObserver" in window)) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8%", threshold: 0.12 },
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  });
}

/** Position in a staggered reveal: item 0 appears first, each next one 90ms later. */
export const step = (index) => /** @type {import("react").CSSProperties} */ ({ "--i": index });
