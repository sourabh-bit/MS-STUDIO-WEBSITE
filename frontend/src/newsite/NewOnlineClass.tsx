import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "./newsite.css";
import { LangProvider, useLang } from "./lang";
import { IMG } from "./images";
import { CountUp, useHashScroll, useReveal, wa } from "./helpers";
import { BridalModal, Footer, Header, RegBar, VideoModal, type Actions } from "./Chrome";
import { ReviewsMarquee } from "./Widgets";
import { BrushAd } from "./BrushAd";
import { useClassRegistration } from "./useClassRegistration";
import portrait from "@/assets/newsite/meera-portrait.webp";

/* Hero clip: a 1080×1920 web cut of "online class hero vid.MP4" (4K
   original), portrait so it stays sharp in the tall hero frame on phones. */
const HERO_VIDEO = { src: "/assets/classes/online-hero.mp4", poster: "/assets/classes/online-hero.jpg" };

/* Keeps the tab title and description in the visitor's language, and puts
   the site's own back when leaving this page. */
const usePageMeta = (title: string, description: string) => {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const before = { title: document.title, description: meta?.content };
    document.title = title;
    if (meta) meta.content = description;
    return () => {
      document.title = before.title;
      if (meta && before.description != null) meta.content = before.description;
    };
  }, [title, description]);
};

const NewOnlineClassInner = () => {
  const { t, ui, lang } = useLang();
  const root = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const reg = useClassRegistration();
  const [video, setVideo] = useState(false);
  const [bridal, setBridal] = useState(false);
  // Hero clip loops with sound at 65%; falls back to the photo if it can't load.
  // Browsers block sound until the visitor interacts with the page, so if the
  // unmuted start is refused it plays muted and turns the sound on at the
  // first tap, click or key press, unless the visitor has used the button.
  const [heroVideo, setHeroVideo] = useState(true);
  const heroRef = useRef<HTMLVideoElement>(null);
  const heroChose = useRef(false);
  const [heroMuted, setHeroMuted] = useState(true);
  useEffect(() => {
    const v = heroRef.current;
    if (!v) return;
    v.volume = 0.65;
    const events = ["pointerdown", "touchend", "keydown"] as const;
    const unlock = (e: Event) => {
      if ((e.target as Element | null)?.closest?.(".hero-sound")) return;
      remove();
      if (heroChose.current) return;
      v.muted = false;
      v.play().then(() => setHeroMuted(false)).catch(() => { v.muted = true; });
    };
    const remove = () => events.forEach((ev) => document.removeEventListener(ev, unlock, true));
    v.muted = false;
    v.play()
      .then(() => setHeroMuted(false))
      .catch(() => {
        v.muted = true;
        setHeroMuted(true);
        void v.play().catch(() => undefined);
        events.forEach((ev) => document.addEventListener(ev, unlock, true));
      });
    return remove;
  }, [heroVideo]);
  const toggleHeroSound = () => {
    const v = heroRef.current;
    if (!v) return;
    heroChose.current = true;
    v.volume = 0.65;
    v.muted = !v.muted;
    if (!v.muted) void v.play().catch(() => undefined);
    setHeroMuted(v.muted);
  };
  const act: Actions = {
    online: reg.openOnline,
    offline: reg.openOffline,
    video: () => setVideo(true),
    bridal: () => setBridal(true),
  };

  useReveal(root);
  useHashScroll(location.hash);
  usePageMeta(ui("title.online"), "Meera Sakhrani's live Online Masterclass in four parts: her signature bridal glam look, dedicated skin work for problematic skin, the right technique to use brushes, and step-by-step photo editing. Join from anywhere.");

  return (
    <div className="ns page-online" data-lang={lang} ref={root}>
      <Header page="online" act={act} />
      <main id="top">
        <section className="hero">
          <div className="hero-photo">
            {heroVideo ? (
              <video
                ref={heroRef}
                src={HERO_VIDEO.src}
                poster={HERO_VIDEO.poster}
                muted
                loop
                playsInline
                preload="auto"
                aria-label="Meera Sakhrani teaching the online makeup masterclass"
                onError={() => setHeroVideo(false)}
              />
            ) : (
              <img src={IMG.onlineHero} alt="Meera Sakhrani teaching the online makeup masterclass" />
            )}
            {heroVideo && (
              <button
                type="button"
                className="hero-sound"
                onClick={toggleHeroSound}
                aria-pressed={!heroMuted}
                aria-label={heroMuted ? t("ol.sndOn") : t("ol.sndOff")}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
                  {heroMuted ? (
                    <path d="M16 9.5l5 5M21 9.5l-5 5" />
                  ) : (
                    <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />
                  )}
                </svg>
              </button>
            )}
          </div>
          <div className="hero-copy">
            <Link to="/#classes" className="back">{t("ol.back")}</Link>
            <span className="pill">
              <span className="live"></span>
              <span>{t("on.pill")}</span>
            </span>
            <h1>
              <span className="script">{t("on.title")}</span>
              <span>{t("ond.h")}</span>
            </h1>
            <p className="quote">{t("ond.p")}</p>
            <div className="ofacts">
              <ul className="of-list">
                <li>
                  <span className="of-i">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
                      <path d="M3.5 10h17M8 3v4M16 3v4" />
                    </svg>
                  </span>
                  <span>{t("of.1h")}</span>
                </li>
                <li>
                  <span className="of-i">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
                      <path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
                    </svg>
                  </span>
                  <span>{t("of.2h")}</span>
                </li>
                <li>
                  <span className="of-i">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="3.5" y="8.5" width="17" height="4" rx="1" />
                      <path d="M5 12.5v8h14v-8M12 8.5v12M12 8.5c-1.5-3.5-5.5-4-5.5-1.5S10 8.5 12 8.5zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 8.5 12 8.5z" />
                    </svg>
                  </span>
                  <span>{t("of.3h")}</span>
                </li>
              </ul>
              <div className="of-fee">
                <span className="of-fk">{t("of.fk")}</span>
                <s aria-label="Was ₹23,600">
                  {"₹23,600"}
                </s>
                <b>
                  {"₹17,700"}
                </b>
                <span className="of-save">{t("of.save")}</span>
              </div>
            </div>
            <div className="cta">
              <button className="btn btn-gold btn-lg" onClick={(e) => { e.preventDefault(); act.online(); }}>{t("cta.regOnline")}</button>
              <a href="#online" className="btn btn-ghost btn-lg">{t("ol.see")}</a>
            </div>
          </div>
        </section>
        <section className="block alt" id="online">
          <div className="wrap">
            <div className="head reveal">
              <div className="script">{t("ol.l.s")}</div>
              <h2>{t("ol.l.h")}</h2>
            </div>
            <div className="two parts4 reveal">
              <div className="card">
                <span className="num">
                  {"01"}
                </span>
                <span className="part-k">{t("ond.k1")}</span>
                <h3>{t("ond.p1h")}</h3>
                <p>{t("ond.p1")}</p>
              </div>
              <div className="card">
                <span className="num">
                  {"02"}
                </span>
                <span className="part-k">{t("ond.k2")}</span>
                <h3>{t("ond.p0h")}</h3>
                <p>{t("ond.p0")}</p>
              </div>
              <div className="card">
                <span className="num">
                  {"03"}
                </span>
                <span className="part-k">{t("ond.k3")}</span>
                <h3>{t("ond.p2h")}</h3>
                <p>{t("ond.p2")}</p>
              </div>
              <div className="card">
                <span className="num">
                  {"04"}
                </span>
                <span className="part-k">{t("ond.k4")}</span>
                <h3>{t("ond.p3h")}</h3>
                <p>{t("ond.p3")}</p>
              </div>
            </div>
            <div className="take-box reveal">
            <div className="take-head">
              <span className="script">{t("ond.takeS")}</span>
              <h3 className="sub-h">{t("ond.takeH")}</h3>
            </div>
            <p className="take-worth">
              <b>{t("ond.worth")}</b>
              <span>{t("ond.worthFor")}</span>
            </p>
            <ul className="who-list bonus-list take-list">
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>
                  <b>{t("ond.t1h")}</b>
                  <span>{t("ond.t1")}</span>
                </span>
              </li>
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>
                  <b>{t("ond.t2h")}</b>
                  <span>{t("ond.t2")}</span>
                </span>
              </li>
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>
                  <b>{t("ond.t3h")}</b>
                  <span>{t("ond.t3")}</span>
                </span>
              </li>
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>
                  <b>{t("ond.t4h")}</b>
                  <span>{t("ond.t4")}</span>
                </span>
              </li>
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>
                  <b>{t("ond.t5h")}</b>
                  <span>{t("ond.t5")}</span>
                </span>
              </li>
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>
                  <b>{t("ond.t6h")}</b>
                  <span>{t("ond.t6")}</span>
                </span>
              </li>
            </ul>
            <div className="take-cert">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="9" r="5.5" />
                <path d="M8.5 13.5L7 21l5-2.5L17 21l-1.5-7.5M10 9l1.5 1.5L14.2 7.8" />
              </svg>
              <div>
                <b>{t("ond.certH")}</b>
                <span>{t("ond.cert")}</span>
              </div>
            </div>
            </div>
            <div className="two reveal" style={{ marginTop: "40px" }}>
              <div className="card">
                <h3>{t("ond.flowH")}</h3>
                <ul className="sched">
                  <li>
                    <time>
                      {"12:00 – 12:30"}
                    </time>
                    <span>{t("ond.f1")}</span>
                  </li>
                  <li>
                    <time>
                      {"12:30 – 2:45"}
                    </time>
                    <span>{t("ond.f2")}</span>
                  </li>
                  <li>
                    <time>
                      {"2:45 – 3:15"}
                    </time>
                    <span>{t("ond.f1b")}</span>
                  </li>
                  <li>
                    <time>
                      {"3:15 – 4:15"}
                    </time>
                    <span>{t("ond.f3")}</span>
                  </li>
                  <li>
                    <time>
                      {"4:15 – 5:00"}
                    </time>
                    <span>{t("ond.f4")}</span>
                  </li>
                  <li>
                    <time>
                      {"5:00 – 6:00"}
                    </time>
                    <span>{t("ond.f5")}</span>
                  </li>
                </ul>
              </div>
              <div className="card price-card">
                <h3>{t("ond.whoH")}</h3>
                <ul className="ticks">
                  <li>{t("ond.w1")}</li>
                  <li>{t("ond.w2")}</li>
                  <li>{t("ond.w3")}</li>
                </ul>
                <div className="fee">
                  <span className="fee-k">{t("fee.k")}</span>
                  <s className="fee-was">
                    {"₹23,600"}
                  </s>
                  <b className="fee-now">
                    {"₹17,700"}
                  </b>
                  <span className="fee-tax">{t("fee.tax")}</span>
                  <div className="fee-save">
                    <span className="fee-pct">{t("fee.pct")}</span>
                    <span className="fee-you">{t("fee.you")}</span>
                  </div>
                  <button className="btn btn-gold btn-lg fee-cta" onClick={(e) => { e.preventDefault(); act.online(); }}>{t("fee.cta")}</button>
                  <ol className="fee-steps">
                    <li>
                      <i>
                        {"1"}
                      </i>
                      <span>{t("fee.s1")}</span>
                    </li>
                    <li>
                      <i>
                        {"2"}
                      </i>
                      <span>{t("fee.s2")}</span>
                    </li>
                  </ol>
                  <p className="fee-trust">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="5" y="11" width="14" height="10" rx="2" />
                      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                    </svg>
                    <span>{t("fee.trust")}</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="block" id="reviews" aria-labelledby="orevH">
          <div className="wrap">
            <div className="head reveal">
              <div className="script">{t("orev.s")}</div>
              <h2 id="orevH">{t("orev.h")}</h2>
              <p className="lead rv-hint">{t("orev.hint")}</p>
            </div>
          </div>
          <ReviewsMarquee />
        </section>
      </main>
      <Footer page="online" />
      <a className="wa-float" href={wa.online} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.3c.2-.3.5-.4.7-.4h.5c.2 0 .4 0 .6.5l.8 2c.1.1.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.5 1.9 1 .9 1.9 1.2 2.2 1.3.3.1.4.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.4z" /></svg>
        <span>{t("wa.float")}</span>
      </a>
      <BrushAd />
      <div className="mbar one">
        <span className="mb-t">{t("ol.mb")}</span>
        <button className="btn btn-gold" onClick={act.online}>{t("ol.mbBtn")}</button>
      </div>
      <VideoModal open={video} onClose={() => setVideo(false)} />
      <BridalModal open={bridal} onClose={() => setBridal(false)} />
      {reg.dialogs}
    </div>
  );
};

/* Online class page (new design). Text lives in strings.ts, styles in newsite.css. */
const NewOnlineClass = () => (
  <LangProvider>
    <NewOnlineClassInner />
  </LangProvider>
);

export default NewOnlineClass;
