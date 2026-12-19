import { useEffect, useRef, useState, type RefObject } from "react";
import { WHATSAPP_NUMBERS, ONLINE_CLASS_WHATSAPP_GREETING, whatsappUrl } from "@/lib/contact";

/* WhatsApp links with a friendly first message */
export const wa = {
  school: whatsappUrl(WHATSAPP_NUMBERS.school, "Hi! I'd like to know more about Meera Sakhrani's makeup classes."),
  bridal: whatsappUrl(WHATSAPP_NUMBERS.booking, "Hi! I'd like to book Meera for wedding / party makeup."),
  online: whatsappUrl(WHATSAPP_NUMBERS.onlineClass, ONLINE_CLASS_WHATSAPP_GREETING),
};

export const STORY_VIDEO = "https://www.instagram.com/reel/DJvpoZESGk5/embed";

/* Fade sections in as they scroll into view (adds .in to every .reveal) */
export const useReveal = (root: RefObject<HTMLElement>) => {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            obs.unobserve(e.target);
          }
        }),
      { threshold: 0.12 },
    );
    el.querySelectorAll(".reveal").forEach((r) => obs.observe(r));
    return () => obs.disconnect();
  }, [root]);
};

/* Scroll to #section after arriving from another page (e.g. "/#offline") */
export const useHashScroll = (hash: string) => {
  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [hash]);
};

/* The bold badge number; counts up to `end` once it is on screen */
export const CountUp = ({ end, suffix = "" }: { end: number; suffix?: string }) => {
  const fmt = (n: number) => n.toLocaleString("en-IN") + suffix;
  const [text, setText] = useState(fmt(end));
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        obs.disconnect();
        const t0 = performance.now();
        const step = (t: number) => {
          const p = Math.min((t - t0) / 1400, 1);
          setText(fmt(Math.round(end * (1 - Math.pow(1 - p, 3)))));
          if (p < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.5 },
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [end, suffix]);

  return <b ref={ref}>{text}</b>;
};

/* Stop the page behind an open modal/lightbox from scrolling */
export const useLockScroll = (locked: boolean) => {
  useEffect(() => {
    if (!locked) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, [locked]);
};

/* Close on Escape */
export const useEscape = (active: boolean, onEscape: () => void) => {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onEscape();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active, onEscape]);
};
