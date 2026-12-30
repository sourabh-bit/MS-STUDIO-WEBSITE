import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "./newsite.css";
import { LangProvider, useLang } from "./lang";
import { IMG } from "./images";
import { CountUp, useHashScroll, useReveal, wa } from "./helpers";
import { BridalModal, Footer, Header, OFFLINE_CLASS_PATH, RegBar, VideoModal, type Actions } from "./Chrome";
import { Gallery, Reels } from "./Widgets";
import { useClassRegistration } from "./useClassRegistration";
import portrait from "@/assets/newsite/meera-portrait.webp";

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

const NewHomeInner = () => {
  const { t, ui, lang } = useLang();
  const root = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const reg = useClassRegistration();
  const [video, setVideo] = useState(false);
  const [bridal, setBridal] = useState(false);
  const act: Actions = {
    online: reg.openOnline,
    offline: reg.openOffline,
    video: () => setVideo(true),
    bridal: () => setBridal(true),
  };

  useReveal(root);
  useHashScroll(location.hash);
  usePageMeta(ui("title.home"), 'Learn bridal makeup from Meera Sakhrani (553K on Instagram, 15+ years, 12,000+ brides, 15,000+ students trained). Join the live Online Masterclass from anywhere or the 7-day Offline Masterclass at The Maidens Oberoi, Delhi. Wedding makeup bookings open.');

  return (
    <div className="ns" data-lang={lang} ref={root}>
      <Header page="home" act={act} />
      <main id="top">
        <section className="hero">
          <div className="hero-photo">
            <img src={portrait} alt="Meera Sakhrani, bridal makeup artist" />
            <p className="photo-quote">{t("hero.quote")}</p>
            <button className="play" onClick={(e) => { e.preventDefault(); act.video(); }}>
              <i aria-hidden="true">
                {"▶"}
              </i>
              <span>
                <span>{t("hero.watch")}</span>
                <small>{t("hero.watchSub")}</small>
              </span>
            </button>
          </div>
          <div className="hero-copy">
            <span className="kicker">{t("hero.kicker")}</span>
            <h1 dangerouslySetInnerHTML={{ __html: t("hero.h1") }} />
            <div className="badges">
              <div className="badge">
                <CountUp end={553} suffix="K" />
                <span>{t("stat.ig")}</span>
              </div>
              <div className="badge">
                <CountUp end={15} suffix="+" />
                <span>{t("stat.years")}</span>
              </div>
              <div className="badge">
                <CountUp end={12000} suffix="+" />
                <span>{t("stat.brides")}</span>
              </div>
              <div className="badge">
                <CountUp end={15000} suffix="+" />
                <span>{t("stat.students")}</span>
              </div>
            </div>
            <div className="cta">
              <a href="#classes" className="btn btn-gold btn-lg">{t("hero.cta1")}</a>
              <a href="#bridal" className="btn btn-ghost btn-lg">{t("hero.cta2")}</a>
            </div>
          </div>
        </section>
        <section className="block" id="classes">
          <div className="wrap">
            <div className="head reveal">
              <div className="script">{t("classes.s")}</div>
              <h2>{t("classes.h")}</h2>
              <p className="lead">{t("classes.p")}</p>
            </div>
            <div className="classes">
              <article className="cls reveal">
                <img loading="lazy" src={IMG.onlineHero} alt="Online makeup masterclass" />
                <div className="in">
                  <span className="pill">
                    <span className="live"></span>
                    <span>{t("on.pill")}</span>
                  </span>
                  <h3>{t("on.title")}</h3>
                  <p className="sub">{t("on.sub")}</p>
                  <ul>
                    <li>{t("on.b1")}</li>
                    <li>{t("on.b2")}</li>
                    <li>{t("on.b3")}</li>
                    <li>{t("on.b4")}</li>
                  </ul>
                  <div className="row">
                    <div className="price">
                      <s>
                        {"₹23,600"}
                      </s>
                      <b>
                        {"₹17,700"}
                      </b>
                    </div>
                    <div className="btns">
                      <Link to="/online-class" className="btn btn-ghost">{t("cta.details")}</Link>
                      <button className="btn btn-gold" onClick={(e) => { e.preventDefault(); act.online(); }}>{t("cta.regOnline")}</button>
                    </div>
                  </div>
                </div>
              </article>
              <article className="cls reveal">
                <img loading="lazy" src={IMG.venue} alt="The Maidens Oberoi, venue of the offline class" />
                <div className="in">
                  <span className="pill">{t("off.pill")}</span>
                  <h3>{t("off.title")}</h3>
                  <p className="sub">{t("off.sub")}</p>
                  <ul>
                    <li>{t("off.b1")}</li>
                    <li>{t("off.b2")}</li>
                    <li>{t("off.b3")}</li>
                    <li>{t("off.b4")}</li>
                  </ul>
                  <div className="row">
                    <div className="price">
                      <s>{t("off.seats")}</s>
                      <b className="small">{t("off.fee")}</b>
                    </div>
                    <div className="btns">
                      <Link to={OFFLINE_CLASS_PATH} className="btn btn-ghost">{t("cta.details")}</Link>
                      <button className="btn btn-gold" onClick={(e) => { e.preventDefault(); act.offline(); }}>{t("cta.regOffline")}</button>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>
        <section className="block alt" id="online">
          <div className="wrap">
            <div className="head reveal">
              <div className="script">{t("ond.s")}</div>
              <h2>{t("ond.h")}</h2>
              <p className="lead">{t("ond.p")}</p>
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
            <div className="joinwho reveal">
              <h3 className="who-h" dangerouslySetInnerHTML={{ __html: t("ond.whoH2") }} />
              <ul className="who-list">
                <li>
                  <i aria-hidden="true">
                    {"✓"}
                  </i>
                  <span>{t("ond.w1")}</span>
                </li>
                <li>
                  <i aria-hidden="true">
                    {"✓"}
                  </i>
                  <span>{t("ond.w2")}</span>
                </li>
                <li>
                  <i aria-hidden="true">
                    {"✓"}
                  </i>
                  <span>{t("ond.w3")}</span>
                </li>
              </ul>
              <button className="btn btn-gold btn-lg join-cta" onClick={(e) => { e.preventDefault(); act.online(); }}>{t("ond.joinCta")}</button>
            </div>
          </div>
        </section>
        <section className="block" id="offline">
          <div className="wrap">
            <div className="head reveal">
              <div className="script">{t("offd.s")}</div>
              <h2>{t("offd.h")}</h2>
              <p className="lead">{t("offd.p")}</p>
            </div>
            <ol className="days reveal">
              <li>
                <img loading="lazy" src={IMG.day1} alt="" />
                <div>
                  <span>{t("day")}</span>
                  {" 01"}
                  <b>{t("d1")}</b>
                </div>
              </li>
              <li>
                <img loading="lazy" src={IMG.day2} alt="" />
                <div>
                  <span>{t("day")}</span>
                  {" 02"}
                  <b>{t("d2")}</b>
                </div>
              </li>
              <li>
                <img loading="lazy" src={IMG.day3} alt="" />
                <div>
                  <span>{t("day")}</span>
                  {" 03"}
                  <b>{t("d3")}</b>
                </div>
              </li>
              <li>
                <img loading="lazy" src={IMG.onlineHero} alt="" />
                <div>
                  <span>{t("day")}</span>
                  {" 04"}
                  <b>{t("d4")}</b>
                </div>
              </li>
              <li>
                <img loading="lazy" src={IMG.day5} alt="" />
                <div>
                  <span>{t("day")}</span>
                  {" 05"}
                  <b>{t("d5")}</b>
                </div>
              </li>
              <li>
                <img loading="lazy" src={IMG.day6} alt="" />
                <div>
                  <span>{t("day")}</span>
                  {" 06"}
                  <b>{t("d6")}</b>
                </div>
              </li>
              <li>
                <img loading="lazy" src={IMG.day7} alt="" />
                <div>
                  <span>{t("day")}</span>
                  {" 07"}
                  <b>{t("d7")}</b>
                </div>
              </li>
            </ol>
            <h3 className="sub-h reveal">{t("offd.bonusH")}</h3>
            <ul className="who-list bonus-list reveal">
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>{t("bn1")}</span>
              </li>
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>{t("bn2")}</span>
              </li>
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>{t("bn3")}</span>
              </li>
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>{t("bn4")}</span>
              </li>
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>{t("bn5")}</span>
              </li>
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>{t("bn6")}</span>
              </li>
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>{t("bn7")}</span>
              </li>
              <li>
                <i aria-hidden="true">
                  {"✓"}
                </i>
                <span>{t("bn8")}</span>
              </li>
            </ul>
            <div className="venue-s script reveal">{t("v.loc")}</div>
            <div className="venue reveal">
              <img loading="lazy" src={IMG.venue} alt="The Maidens Oberoi, New Delhi" />
              <div className="vtxt">
                <div className="script gold">{t("offd.venueS")}</div>
                <h3>
                  {"The Maidens Oberoi"}
                </h3>
                <svg className="vflourish" viewBox="0 0 240 22" aria-hidden="true" focusable="false">
                  <path d="M3 14 C 38 6, 72 5, 104 12 C 113 14, 119 13, 121 9 C 123 4, 117 2, 114 6 C 111 10, 117 16, 128 15 C 156 12, 196 6, 237 10" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                  <circle cx="237" cy="10" r="1.8" fill="currentColor" />
                  <circle cx="3" cy="14" r="1.8" fill="currentColor" />
                </svg>
                <ul className="vlist">
                  <li>
                    <b>{t("v.addrL")}</b>
                    <span>
                      {"7, Sham Nath Marg, Civil Lines, New Delhi 110054"}
                    </span>
                  </li>
                  <li>
                    <b>{t("v.metroL")}</b>
                    <span>{t("v.metro")}</span>
                  </li>
                </ul>
              </div>
            </div>
            <div className="fees-solo reveal">
              <div className="card price-card">
                <h3>{t("offd.feeH")}</h3>
                <ul className="ticks">
                  <li>{t("offd.f1")}</li>
                  <li>{t("offd.f2")}</li>
                  <li>{t("offd.f3")}</li>
                </ul>
                <div className="pbox">
                  <div>
                    <b className="small">{t("offd.date")}</b>
                  </div>
                  <button className="btn btn-gold btn-lg" onClick={(e) => { e.preventDefault(); act.offline(); }}>{t("cta.regOffline")}</button>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="block alt" aria-labelledby="cmpH">
          <div className="wrap">
            <div className="head reveal">
              <div className="script">{t("cmp.s")}</div>
              <h2 id="cmpH">{t("cmp.h")}</h2>
            </div>
            <div className="cmp reveal" role="table">
              <div className="crow h" role="row">
                <div></div>
                <div className="ch">
                  <span className="ch-i" aria-hidden="true">
                    {"💻"}
                  </span>
                  <b>{t("cmp.on")}</b>
                </div>
                <div className="ch">
                  <span className="ch-i" aria-hidden="true">
                    {"🏛️"}
                  </span>
                  <b>{t("cmp.off")}</b>
                </div>
              </div>
              <div className="crow" role="row">
                <div>{t("cmp.r1")}</div>
                <div>{t("cmp.r1a")}</div>
                <div>{t("cmp.r1b")}</div>
              </div>
              <div className="crow" role="row">
                <div>{t("cmp.r2")}</div>
                <div>{t("cmp.r2a")}</div>
                <div>{t("cmp.r2b")}</div>
              </div>
              <div className="crow" role="row">
                <div>{t("cmp.r3")}</div>
                <div className="no">
                  <i aria-label="No">
                    {"—"}
                  </i>
                </div>
                <div className="ok">
                  <i aria-label="Yes">
                    {"✓"}
                  </i>
                </div>
              </div>
              <div className="crow" role="row">
                <div>{t("cmp.r4")}</div>
                <div className="no">
                  <i aria-label="No">
                    {"—"}
                  </i>
                </div>
                <div className="ok">
                  <i aria-label="Yes">
                    {"✓"}
                  </i>
                </div>
              </div>
              <div className="crow" role="row">
                <div>{t("cmp.r5")}</div>
                <div className="ok">
                  <i aria-label="Yes">
                    {"✓"}
                  </i>
                </div>
                <div className="ok">
                  <i aria-label="Yes">
                    {"✓"}
                  </i>
                </div>
              </div>
              <div className="crow" role="row">
                <div>{t("cmp.r6")}</div>
                <div className="ok">
                  <i aria-label="Yes">
                    {"✓"}
                  </i>
                </div>
                <div className="ok">
                  <i aria-label="Yes">
                    {"✓"}
                  </i>
                </div>
              </div>
              <div className="crow" role="row">
                <div>{t("cmp.r7")}</div>
                <div>{t("cmp.r7a")}</div>
                <div>{t("cmp.r7b")}</div>
              </div>
              <div className="crow cfoot" role="row">
                <div className="cf-l" aria-hidden="true"></div>
                <div>
                  <button className="btn btn-gold" onClick={(e) => { e.preventDefault(); act.online(); }}>{t("cmp.go1")}</button>
                </div>
                <div>
                  <button className="btn btn-gold" onClick={(e) => { e.preventDefault(); act.offline(); }}>{t("cmp.go2")}</button>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="block" id="about">
          <div className="wrap jgrid">
            <div className="jimg reveal">
              <img loading="lazy" src={portrait} alt="Meera Sakhrani" />
              <span className="sig">
                {"~ Meera"}
              </span>
            </div>
            <div className="reveal">
              <div className="script gold">{t("ab.s")}</div>
              <h2 className="h2">{t("ab.h")}</h2>
              <p className="muted">{t("ab.p")}</p>
              <blockquote>{t("ab.q")}</blockquote>
              <div className="timeline">
                <div className="tl">
                  <b>{t("ab.t1h")}</b>
                  <p>{t("ab.t1")}</p>
                </div>
                <div className="tl">
                  <b>{t("ab.t2h")}</b>
                  <p>{t("ab.t2")}</p>
                </div>
                <div className="tl">
                  <b>{t("ab.t3h")}</b>
                  <a className="tl-ig" href="https://www.instagram.com/meerasakhrani" target="_blank" rel="noopener" aria-label="Meera Sakhrani on Instagram" title="@meerasakhrani on Instagram">
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                      <circle cx="12" cy="12" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
                      <circle cx="17.6" cy="6.4" r="1.25" fill="currentColor" />
                    </svg>
                  </a>
                  <p>{t("ab.t3")}</p>
                </div>
                <div className="tl">
                  <b>{t("ab.t4h")}</b>
                  <p>{t("ab.t4")}</p>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="block alt" id="gallery">
          <div className="wrap">
            <div className="head reveal">
              <div className="script">{t("gal.s")}</div>
              <h2>{t("gal.h")}</h2>
            </div>
            <Gallery />
            <Reels />
          </div>
        </section>
        <section className="block" id="reviews">
          <div className="wrap">
            <div className="head reveal">
              <div className="script">{t("rev.s")}</div>
              <h2>{t("rev.h")}</h2>
            </div>
            <div className="tgrid">
              <figure className="t big reveal">
                <span className="q">
                  {"\""}
                </span>
                <blockquote>{t("rev.1")}</blockquote>
                <div className="stars">
                  {"★★★★★"}
                </div>
                <figcaption className="who">
                  <span className="av">
                    {"S"}
                  </span>
                  <span>
                    <b>
                      {"Sunita Mehta"}
                    </b>
                    <small>{t("rev.bride")}</small>
                  </span>
                </figcaption>
              </figure>
              <figure className="t reveal">
                <div className="stars">
                  {"★★★★★"}
                </div>
                <blockquote>{t("rev.2")}</blockquote>
                <figcaption className="who">
                  <span className="av">
                    {"H"}
                  </span>
                  <span>
                    <b>
                      {"Heena Sharma"}
                    </b>
                    <small>{t("rev.bride")}</small>
                  </span>
                </figcaption>
              </figure>
              <figure className="t reveal">
                <div className="stars">
                  {"★★★★★"}
                </div>
                <blockquote>{t("rev.3")}</blockquote>
                <figcaption className="who">
                  <span className="av">
                    {"S"}
                  </span>
                  <span>
                    <b>
                      {"Sargun"}
                    </b>
                    <small>{t("rev.bride")}</small>
                  </span>
                </figcaption>
              </figure>
              <figure className="t reveal">
                <div className="stars">
                  {"★★★★★"}
                </div>
                <blockquote>{t("rev.4")}</blockquote>
                <figcaption className="who">
                  <span className="av">
                    {"A"}
                  </span>
                  <span>
                    <b>
                      {"Adya"}
                    </b>
                    <small>{t("rev.bride")}</small>
                  </span>
                </figcaption>
              </figure>
              <figure className="t reveal">
                <div className="stars">
                  {"★★★★★"}
                </div>
                <blockquote>{t("rev.5")}</blockquote>
                <figcaption className="who">
                  <span className="av">
                    {"A"}
                  </span>
                  <span>
                    <b>
                      {"Aishwarya"}
                    </b>
                    <small>{t("rev.bride")}</small>
                  </span>
                </figcaption>
              </figure>
              <figure className="t reveal">
                <div className="stars">
                  {"★★★★★"}
                </div>
                <blockquote>{t("rev.6")}</blockquote>
                <figcaption className="who">
                  <span className="av">
                    {"S"}
                  </span>
                  <span>
                    <b>
                      {"Shafali Goutam"}
                    </b>
                    <small>{t("rev.bride")}</small>
                  </span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>
        <section className="block alt" id="bridal">
          <div className="wrap">
            <div className="bridal reveal">
              <div className="bp">
                <img loading="lazy" src={IMG.heroImage} alt="Bridal makeup by Meera Sakhrani" />
              </div>
              <div className="bt">
                <div className="script gold">{t("br.s")}</div>
                <h2 className="h2">{t("br.h")}</h2>
                <p className="muted">{t("br.p")}</p>
                <ul className="ticks">
                  <li>{t("br.l1")}</li>
                  <li>{t("br.l2")}</li>
                  <li>{t("br.l3")}</li>
                </ul>
                <div className="cta">
                  <button className="btn btn-gold btn-lg" onClick={(e) => { e.preventDefault(); act.bridal(); }}>{t("br.cta")}</button>
                  <a className="btn btn-ghost btn-lg" href={wa.bridal} target="_blank" rel="noopener">{t("br.wa")}</a>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="block" id="faq">
          <div className="wrap narrow">
            <div className="head reveal">
              <div className="script">{t("faq.s")}</div>
              <h2>{t("faq.h")}</h2>
            </div>
            <details className="reveal" open>
              <summary>{t("faq.q1")}</summary>
              <p>{t("faq.a1")}</p>
            </details>
            <details className="reveal">
              <summary>{t("faq.q2")}</summary>
              <p>{t("faq.a2")}</p>
            </details>
            <details className="reveal">
              <summary>{t("faq.q3")}</summary>
              <p>{t("faq.a3")}</p>
            </details>
            <details className="reveal">
              <summary>{t("faq.q4")}</summary>
              <p>{t("faq.a4")}</p>
            </details>
            <details className="reveal">
              <summary>{t("faq.q5")}</summary>
              <p>{t("faq.a5")}</p>
            </details>
            <details className="reveal">
              <summary>{t("faq.q6")}</summary>
              <p>{t("faq.a6")}</p>
            </details>
          </div>
        </section>
        <section className="block alt" id="contact">
          <div className="wrap">
            <div className="head reveal">
              <div className="script">{t("ct.s")}</div>
              <h2>{t("ct.h")}</h2>
              <p className="lead">{t("ct.p")}</p>
            </div>
            <div className="ccards reveal">
              <a className="cc" href={wa.school} target="_blank" rel="noopener" aria-label="WhatsApp us about classes and registration">
                <span className="ci wa-c" aria-hidden="true">
                  {"💬"}
                </span>
                <span className="cc-t">
                  <b>{t("ct.c1")}</b>
                  <span className="cc-go">
                    <span>{t("ct.wa")}</span>
                    {" "}
                    <i aria-hidden="true">
                      {"→"}
                    </i>
                  </span>
                </span>
              </a>
              <a className="cc" href={wa.bridal} target="_blank" rel="noopener" aria-label="WhatsApp us about wedding bookings">
                <span className="ci wa-c" aria-hidden="true">
                  {"💍"}
                </span>
                <span className="cc-t">
                  <b>{t("ct.c2")}</b>
                  <span className="cc-go">
                    <span>{t("ct.wa")}</span>
                    {" "}
                    <i aria-hidden="true">
                      {"→"}
                    </i>
                  </span>
                </span>
              </a>
              <a className="cc" href="mailto:Meerasakhranibeauty@gmail.com" aria-label="Email us">
                <span className="ci" aria-hidden="true">
                  {"✉"}
                </span>
                <span className="cc-t">
                  <b>{t("ct.c3")}</b>
                  <span className="cc-go">
                    <span>{t("ct.email")}</span>
                    {" "}
                    <i aria-hidden="true">
                      {"→"}
                    </i>
                  </span>
                </span>
              </a>
            </div>
            <p className="hours reveal">
              <b>{t("ct.hoursL")}</b>
              {" "}
              <span>{t("ct.hours")}</span>
            </p>
          </div>
        </section>
      </main>
      <Footer page="home" />
      <RegBar />
      <VideoModal open={video} onClose={() => setVideo(false)} />
      <BridalModal open={bridal} onClose={() => setBridal(false)} />
      {reg.dialogs}
    </div>
  );
};

/* Home page (new design). Text lives in strings.ts, styles in newsite.css. */
const NewHome = () => (
  <LangProvider>
    <NewHomeInner />
  </LangProvider>
);

export default NewHome;
