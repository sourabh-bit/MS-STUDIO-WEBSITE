import { useEffect, useState } from "react";
import { useLang } from "./lang";
import brushes from "@/assets/newsite/ms-artbrush.webp";

const SHOP_URL = "https://www.msartbrush.com/";
/* Section that brings the ad up: "What you will learn". */
const FROM_SECTION = "online";
const CLOSED_KEY = "ms-artbrush-ad-closed";

// Storage can be blocked (private mode); the ad then just works per page view.
const wasClosed = () => {
  try {
    return sessionStorage.getItem(CLOSED_KEY) === "1";
  } catch {
    return false;
  }
};

/* Small ad for the brush shop. Slides up when the visitor scrolls down to the
   "What you will learn" section and back down above it. Once closed it stays away until the visitor's
   next visit (new tab or browser session). */
export const BrushAd = () => {
  const { t } = useLang();
  const [closed, setClosed] = useState(wasClosed);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const from = document.getElementById(FROM_SECTION);
    if (closed || !from) return;
    const sync = () => setShow(from.getBoundingClientRect().top < window.innerHeight * 0.6);
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [closed]);

  const close = () => {
    setShow(false);
    setClosed(true);
    try {
      sessionStorage.setItem(CLOSED_KEY, "1");
    } catch {
      /* storage blocked */
    }
  };

  return (
    <aside className={`brush-ad${show ? " show" : ""}`} aria-label="MS Artbrush">
      <button type="button" className="brush-x" aria-label={t("brush.close")} onClick={close}>
        <span aria-hidden="true">×</span>
      </button>
      <a href={SHOP_URL} target="_blank" rel="noopener noreferrer">
        <img src={brushes} alt="" width={720} height={480} />
        <span className="brush-t"><small>{t("brush.buy")}</small>MS Artbrush</span>
        <span className="brush-on">{t("brush.on")}</span>
        <span className="brush-btn">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11h10.2L20 7H6" /><circle cx="9" cy="19.5" r="1.2" /><circle cx="16.5" cy="19.5" r="1.2" /></svg>
          <span>{t("brush.btn")}</span> <span aria-hidden="true">→</span>
        </span>
      </a>
    </aside>
  );
};
