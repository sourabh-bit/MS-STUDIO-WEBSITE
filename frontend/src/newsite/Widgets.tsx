import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLang } from "./lang";
import { IMG } from "./images";
import { useEscape, useLockScroll } from "./helpers";


/* ---------- Gallery: filters, "See more", lightbox ---------- */
type Cat = "bridal" | "party" | "editorial";
const PHOTOS: { cat: Cat; src: string; alt: string }[] = [
  { cat: "bridal", src: IMG.heroImage, alt: "Bridal makeup" },
  { cat: "party", src: IMG.day6, alt: "Glam makeup" },
  { cat: "editorial", src: IMG.day2, alt: "Editorial makeup" },
  { cat: "bridal", src: IMG.onlineHero, alt: "Bridal look" },
  { cat: "party", src: IMG.day7, alt: "Party makeup" },
  { cat: "editorial", src: IMG.day5, alt: "Fashion makeup" },
  { cat: "bridal", src: IMG.portfolio, alt: "Bridal portfolio look" },
  { cat: "party", src: IMG.day1, alt: "Eye makeup" },
  { cat: "editorial", src: IMG.day3, alt: "Outdoor shoot makeup" },
  { cat: "bridal", src: IMG.portfolio2, alt: "Bridal portfolio look" },
  { cat: "bridal", src: IMG.portfolio3, alt: "Bridal portfolio look" },
  { cat: "party", src: IMG.benefits, alt: "Masterclass moment" },
];
const GAL_LIMIT = 4; // only the first few looks show; "See more" opens the rest

export const Gallery = () => {
  const { t } = useLang();
  const [filter, setFilter] = useState<"all" | Cat>("all");
  const [expanded, setExpanded] = useState(false);
  const [lb, setLb] = useState<number | null>(null);

  const shown = PHOTOS.filter((p) => filter === "all" || p.cat === filter);
  const visible = expanded ? shown : shown.slice(0, GAL_LIMIT);

  const toggleMore = () => {
    const next = !expanded;
    setExpanded(next);
    if (!next) document.getElementById("gallery")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <div className="filters" role="tablist">
        {(["all", "bridal", "party", "editorial"] as const).map((f) => (
          <button key={f} className={filter === f ? "on" : undefined} role="tab" aria-selected={filter === f}
            onClick={() => { setFilter(f); setExpanded(false); }}>
            {t(`gal.${f}`)}
          </button>
        ))}
      </div>
      <div className="gal" id="gal">
        {visible.map((p, i) => (
          <figure key={p.src + filter} onClick={() => setLb(i)}>
            <img loading="lazy" src={p.src} alt={p.alt} />
          </figure>
        ))}
      </div>
      {shown.length > GAL_LIMIT && (
        <div className="gal-more">
          <button type="button" className="btn btn-ghost" id="galMore" aria-controls="gal" aria-expanded={expanded} onClick={toggleMore}>
            <span className="gm-more">{t("gal.more")}</span>
            <span className="gm-less">{t("gal.less")}</span>
          </button>
        </div>
      )}
      {lb !== null && <Lightbox photos={shown} start={Math.min(lb, shown.length - 1)} onClose={() => setLb(null)} />}
    </>
  );
};

const Lightbox = ({ photos, start, onClose }: { photos: typeof PHOTOS; start: number; onClose: () => void }) => {
  const [i, setI] = useState(start);
  const go = useCallback((d: number) => setI((x) => (x + d + photos.length) % photos.length), [photos.length]);
  const touchX = useRef(0);
  useLockScroll(true);
  useEscape(true, onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [go]);
  const p = photos[i];
  return (
    <div className="lightbox" id="lb"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - touchX.current; if (Math.abs(d) > 50) go(d < 0 ? 1 : -1); }}>
      <button className="mx" aria-label="Close" onClick={onClose}>×</button>
      <button className="lbn prev" aria-label="Previous" onClick={() => go(-1)}>‹</button>
      <img src={p.src} alt={p.alt} />
      <button className="lbn next" aria-label="Next" onClick={() => go(1)}>›</button>
    </div>
  );
};

/* ---------- Instagram strip: swipe, or arrows that move one card ---------- */
const REELS = [
  [IMG.day2, "Glam makeup look"],
  [IMG.day6, "Cocktail makeup look"],
  [IMG.day3, "Dewy base look"],
  [IMG.day1, "Brown eye makeup"],
  [IMG.day5, "Editorial makeup"],
  [IMG.day7, "Party makeup look"],
];
const IG = "https://www.instagram.com/meerasakhrani";

export const Reels = () => {
  const { t } = useLang();
  const row = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const target = useRef<number | null>(null);
  const timer = useRef<number>();

  const step = () => {
    const r = row.current;
    const c = r?.querySelector<HTMLElement>(".reel");
    return c && r ? c.offsetWidth + (parseFloat(getComputedStyle(r).columnGap) || 14) : 300;
  };

  const sync = useCallback(() => {
    const r = row.current;
    if (!r) return;
    setAtStart(r.scrollLeft <= 8);
    setAtEnd(r.scrollLeft + r.clientWidth >= r.scrollWidth - 8);
  }, []);

  useEffect(() => {
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [sync]);

  const go = (dir: number) => {
    const r = row.current;
    if (!r) return;
    const s = step();
    const max = Math.ceil((r.scrollWidth - r.clientWidth) / s);
    const base = target.current ?? Math.round(r.scrollLeft / s);
    target.current = Math.max(0, Math.min(max, base + dir));
    r.scrollTo({ left: target.current * s, behavior: "smooth" });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { target.current = null; }, 700);
  };

  return (
    <div className="reels reveal" aria-label="Instagram">
      <div className="rhead">
        <h2 dangerouslySetInnerHTML={{ __html: t("reels.h") }} />
        <div className="rside">
          <a href={IG} target="_blank" rel="noopener noreferrer">{t("reels.follow")}</a>
          <div className="rnav">
            <button type="button" className="rprev" aria-label="Previous videos" disabled={atStart} onClick={() => go(-1)}>‹</button>
            <button type="button" className="rnext" aria-label="Next videos" disabled={atEnd} onClick={() => go(1)}>›</button>
          </div>
        </div>
      </div>
      <div className="rrow" ref={row} onScroll={sync}>
        {REELS.map(([img, alt], i) => (
          <a key={img} className="reel" href={IG} target="_blank" rel="noopener noreferrer">
            <img loading="lazy" src={img} alt={alt} />
            <span>{t(`reels.${i + 1}`)}</span>
          </a>
        ))}
      </div>
    </div>
  );
};

/* ---------- Online page reviews: scrolls on its own; drag or swipe it by
   hand; press and hold to pause; letting go resumes ----------
   SAMPLE text from the concept design: replace with real online-class
   student reviews before going live. */
/* Real reviews: students' own Instagram stories after Meera's online class
   (lightly tidied for reading; meaning and voice kept). `ig` is their handle. */
const REVIEWS: { name: string; ig: string; text: string; role?: "core" }[] = [
  { name: "Alyssa Mendonsa", ig: "alyssamendonsamakeupartistry", text: "Such a detailed and informative online bridal makeup class, and an amazing transformation. Thank you for giving it your all in spite of the technical issues, and for sharing so much so selflessly. It was worth it." },
  { name: "Dolly's Makeup & Hair", ig: "dollysmakeupandhair", text: "Love the look Meera created. She taught very intensely and so clearly. Loved the way she created two different looks." },
  { name: "Apurva Mohan", ig: "mua_apurvamohan", text: "That is some heavyweight artistry. Thank you, Meera, for all the knowledge." },
  { name: "Vidushi Rishi", ig: "vidushirishimakeup", text: "One should never stop learning! Learnt from the best. Thank you for teaching this super glowy glam." },
  { name: "Makeup by Vikas", ig: "makeupbyvikas", text: "Learn from the best. Good teachers aren't always the ones with fancy degrees. They are the ones with a big heart and a burning desire to make the world a better place, one student at a time. Thank you." },
  { name: "Vijal Suthar", ig: "vijalsuthar_artistry", text: "Learnt from the best. Thank you so much for the very informative tips and techniques." },
  { name: "Simran Gambhir", ig: "blissfulmagic_by_simrangambhir", text: "Finally got the opportunity to learn from the best, and everyone's inspiration, Meera Sakhrani." },
  { name: "Preshita Bafna", ig: "preshita_bafna_themakeupartist", role: "core", text: "So thankful to be part of Meera's core team, assisting while the legend does her magic. So proud to be upgraded with new skills and the future of bridal makeup." },
];
const SPEED = 38; // px per second
const RESUME_AFTER = 900; // ms of quiet after a hand scroll

export const ReviewsMarquee = () => {
  const { t } = useLang();
  const box = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [sets, setSets] = useState(4); // copies of the cards, so the strip loops without a gap

  // Enough copies to fill the screen with room to loop both ways
  useLayoutEffect(() => {
    const measure = () => {
      const b = box.current, tr = track.current;
      if (!b || !tr || tr.children.length <= REVIEWS.length) return;
      const loopW = (tr.children[REVIEWS.length] as HTMLElement).offsetLeft - (tr.children[0] as HTMLElement).offsetLeft;
      if (loopW > 0) setSets(Math.max(4, Math.ceil(3 + b.clientWidth / loopW) + 1));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    const b = box.current, tr = track.current;
    if (!b || !tr) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const loopW = (tr.children[REVIEWS.length] as HTMLElement).offsetLeft - (tr.children[0] as HTMLElement).offsetLeft;
    let pos = loopW, last = 0, held = false, focused = false, visible = true, userAt = 0, setLeft = -1, raf = 0;
    const drag = { on: false, x: 0, start: 0 };

    const setPos = (v: number) => { b.scrollLeft = v; setLeft = b.scrollLeft; };
    // keep the position inside the middle copy so both directions have room
    const wrap = (v: number) => { while (v < loopW * 0.5) v += loopW; while (v >= loopW * 1.5) v -= loopW; return v; };
    setPos(pos);

    const tick = (t: number) => {
      const dt = last ? Math.min(t - last, 64) / 1000 : 0;
      last = t;
      const quiet = performance.now() - userAt > RESUME_AFTER;
      if (!still && !held && !focused && visible && quiet && loopW) {
        pos = wrap(pos + SPEED * dt);
        setPos(pos);
      }
      raf = requestAnimationFrame(tick);
    };

    // Any scroll we did not make ourselves is the visitor's (swipe, wheel, keys, drag)
    const onScroll = () => {
      if (Math.abs(b.scrollLeft - setLeft) < 1) return;
      userAt = performance.now();
      const w = wrap(b.scrollLeft);
      if (Math.abs(w - b.scrollLeft) >= 1) { drag.start += w - b.scrollLeft; setPos(w); }
      pos = b.scrollLeft;
      setLeft = pos;
    };
    const onDown = (e: PointerEvent) => {
      held = true;
      if (e.pointerType === "mouse" && e.button === 0) {
        drag.on = true; drag.x = e.clientX; drag.start = b.scrollLeft;
        b.classList.add("drag");
        b.setPointerCapture(e.pointerId);
        e.preventDefault();
      }
    };
    const onMove = (e: PointerEvent) => { if (drag.on) b.scrollLeft = drag.start - (e.clientX - drag.x); };
    const release = () => {
      held = false; drag.on = false; b.classList.remove("drag");
      userAt = performance.now() - RESUME_AFTER + 250; // start again shortly after letting go
      pos = b.scrollLeft;
    };
    const noDrag = (e: Event) => e.preventDefault();
    const onFocusIn = () => { focused = b.matches(":focus-visible"); };
    const onFocusOut = () => { focused = false; };

    b.addEventListener("scroll", onScroll, { passive: true });
    b.addEventListener("pointerdown", onDown);
    b.addEventListener("pointermove", onMove);
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) => b.addEventListener(ev, release));
    b.addEventListener("touchend", release, { passive: true });
    b.addEventListener("dragstart", noDrag);
    b.addEventListener("focusin", onFocusIn);
    b.addEventListener("focusout", onFocusOut);
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
    io.observe(b);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      b.removeEventListener("scroll", onScroll);
      b.removeEventListener("pointerdown", onDown);
      b.removeEventListener("pointermove", onMove);
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) => b.removeEventListener(ev, release));
      b.removeEventListener("touchend", release);
      b.removeEventListener("dragstart", noDrag);
      b.removeEventListener("focusin", onFocusIn);
      b.removeEventListener("focusout", onFocusOut);
    };
  }, [sets]);

  return (
    <div className="rv-marquee reveal" tabIndex={0} role="region" aria-label="Student reviews" ref={box}>
      <div className="rv-track" ref={track}>
        {Array.from({ length: sets }).flatMap((_, s) =>
          REVIEWS.map((r) => (
            <figure className="t rv" key={`${s}-${r.name}`} aria-hidden={s > 0 ? true : undefined}>
              <div className="stars" aria-label="5 out of 5 stars">★★★★★</div>
              <blockquote>{r.text}</blockquote>
              <figcaption className="who">
                <span className="av" aria-hidden="true">{r.name[0]}</span>
                <span className="rv-who"><b>{r.name}</b><small>{t(r.role === "core" ? "orev.core" : "orev.role")}</small><small className="rv-ig">@{r.ig}</small></span>
              </figcaption>
            </figure>
          )),
        )}
      </div>
    </div>
  );
};
