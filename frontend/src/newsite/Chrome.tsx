import { useCallback, useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { WHATSAPP_NUMBERS, whatsappUrl } from "@/lib/contact";
import { useLang } from "./lang";
import { STORY_VIDEO, useEscape, useLockScroll } from "./helpers";

/* "site": the main site's other pages (about, contact, checkout, …) */
export type Page = "home" | "online" | "offline" | "site";

/* The full offline class page (all its details, with its own enrol and
   payment flow) inside the new header and footer. */
export const OFFLINE_CLASS_PATH = "/offline-class";
export type Actions = { online: () => void; offline: () => void; video: () => void; bridal: () => void };

/* A nav/footer link: an in-page anchor on the home page, a route elsewhere */
const NavLink = ({ page, to, className, children, onClick, current }: {
  page: Page; to: string; className?: string; children: ReactNode; onClick?: () => void; current?: boolean;
}) => {
  if (to.startsWith("#") && page === "home") {
    return <a href={to} className={className} onClick={onClick}>{children}</a>;
  }
  const path = to.startsWith("#") ? `/${to}` : to;
  return (
    <Link to={path} className={className} onClick={onClick} aria-current={current ? "page" : undefined}>
      {children}
    </Link>
  );
};

const NAV: [string, string][] = [
  ["/online-class", "nav.online"],
  [OFFLINE_CLASS_PATH, "nav.offline"],
  ["#about", "nav.about"],
  ["#gallery", "nav.gallery"],
  ["#reviews", "nav.reviews"],
  ["#bridal", "nav.bridal"],
  ["#contact", "nav.contact"],
];

/* ---------- Top strip + header with the phone drawer ---------- */
export const Header = ({ page, act }: { page: Page; act: Actions }) => {
  const { t, ui, lang, toggle } = useLang();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(
    page === "online" ? "/online-class" : page === "offline" ? OFFLINE_CLASS_PATH : "",
  );
  const linksRef = useRef<HTMLElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // While the menu is open the page behind it must not scroll
  useEffect(() => {
    document.documentElement.classList.toggle("ns-menu-open", open);
    return () => document.documentElement.classList.remove("ns-menu-open");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => {
      if (burgerRef.current && getComputedStyle(burgerRef.current).display === "none") setOpen(false);
    };
    // Tapping the dimmed page beside the open menu closes it
    const onDoc = (e: Event) => {
      const target = e.target as Node;
      if (!linksRef.current?.contains(target) && !burgerRef.current?.contains(target)) setOpen(false);
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("click", onDoc);
    return () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("click", onDoc);
    };
  }, [open]);

  useEscape(open, close);

  // Home: underline the menu item for the section on screen
  useEffect(() => {
    if (page !== "home") return;
    const obs = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          setActive(e.target.id === "online" ? "/online-class" : `#${e.target.id}`);
        }),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    document.querySelectorAll(".ns main section[id]").forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, [page]);

  const join = (e: MouseEvent) => {
    e.preventDefault();
    setOpen(false);
    act.online();
  };

  const logo = (cls: string) => (
    <NavLink page={page} to={page === "home" ? "#top" : "/"} className={cls} onClick={close}>
      <span className="script">Meera Sakhrani</span>
      <small>{t("nav.tag")}</small>
    </NavLink>
  );

  return (
    <>
      <div className="topbar">
        <p className="tb-msg">
          <span className="tb-dot" aria-hidden="true"></span>
          <span className="tb-main" dangerouslySetInnerHTML={{ __html: t("top.msg") }} />
          <span className="tb-meta">
            <span>{t("top.date")}</span>
            <i aria-hidden="true">·</i>
            <span>{t("top.seats")}</span>
          </span>
        </p>
        <a className="tb-cta" href={page === "home" ? "#classes" : "#online"} onClick={join}>{t("top.cta")}</a>
      </div>

      <header className={`nav${scrolled ? " scrolled" : ""}`} id="nav">
        <div className="wrap nav-in">
          {logo("logo")}
          <nav className={`links${open ? " open" : ""}`} id="links" aria-label="Main" ref={linksRef}>
            <div className="drawer-head">
              {logo("drawer-logo")}
              <button type="button" className="drawer-x" aria-label="Close menu" onClick={close}>×</button>
            </div>
            {NAV.map(([to, key]) => (
              <NavLink key={key} page={page} to={to} onClick={close}
                className={active === to ? "active" : undefined}
                current={(page === "online" && to === "/online-class") || (page === "offline" && to === OFFLINE_CLASS_PATH)}>
                {t(key)}
              </NavLink>
            ))}
            <button className="btn btn-gold drawer-cta" onClick={join}>{t("nav.join")}</button>
          </nav>
          <div className="nav-r">
            <button className="btn btn-gold nav-cta" onClick={join}>{t("nav.join")}</button>
            {/* Only pages that have a Hindi version offer the switch */}
            {(page === "home" || page === "online") && (
              <button className="lang" aria-label={ui("lang.aria")} onClick={toggle}>
                <span className="lang-ico" aria-hidden="true">{lang === "hi" ? "A" : "अ"}</span>
                <span>{ui("lang.btn")}</span>
              </button>
            )}
            <button
              ref={burgerRef}
              className="burger"
              aria-label="Open menu"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              <span></span><span></span><span></span>
            </button>
          </div>
        </div>
      </header>
    </>
  );
};

/* ---------- Footer ---------- */
export const Footer = ({ page }: { page: Page }) => {
  const { t } = useLang();
  const L = (to: string, key: string) => <NavLink page={page} to={to}>{t(key)}</NavLink>;
  return (
    <footer className="foot">
      <div className="wrap fgrid">
        <div>
          <span className="script flogo">Meera Sakhrani</span>
          <p className="muted">{t("ft.p")}</p>
        </div>
        <div>
          <h4>{t("ft.classes")}</h4>
          {L("/online-class", "nav.online")}
          {L(OFFLINE_CLASS_PATH, "nav.offline")}
          {L("#faq", "ft.faq")}
        </div>
        <div>
          <h4>{t("ft.explore")}</h4>
          {L("#about", "nav.about")}
          {L("#gallery", "nav.gallery")}
          {L("#reviews", "nav.reviews")}
          {L("#bridal", "nav.bridal")}
        </div>
        <div>
          <h4>{t("ft.policy")}</h4>
          <Link to="/terms-and-conditions">{t("ft.terms")}</Link>
          <Link to="/privacy-policy">{t("ft.privacy")}</Link>
          <Link to="/refund-and-cancellation-policy">{t("ft.refund")}</Link>
        </div>
      </div>
      <p className="copy">© {new Date().getFullYear()} Meera Sakhrani. <span>{t("ft.rights")}</span></p>
    </footer>
  );
};

/* ---------- Modal shell (backdrop click, ×, Escape close it) ---------- */
const Modal = ({ open, onClose, label, labelledBy, boxClass = "mbox", children }: {
  open: boolean; onClose: () => void; label?: string; labelledBy?: string; boxClass?: string; children: ReactNode;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  useLockScroll(open);
  useEscape(open, onClose);
  useEffect(() => {
    if (!open) return;
    const last = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => {
      ref.current?.querySelector<HTMLElement>("input:not([type=radio]), button.mx")?.focus();
    }, 50);
    return () => {
      window.clearTimeout(timer);
      last?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={label} aria-labelledby={labelledBy} ref={ref}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={boxClass}>
        <button className="mx" aria-label="Close" onClick={onClose}>×</button>
        {children}
      </div>
    </div>
  );
};

export const VideoModal = ({ open, onClose }: { open: boolean; onClose: () => void }) => (
  <Modal open={open} onClose={onClose} label="Meera's story" boxClass="mbox vbox">
    <div className="vframe">
      <iframe src={STORY_VIDEO} allow="autoplay; encrypted-media" allowFullScreen title="Meera's story" />
    </div>
  </Modal>
);

/* ---------- Wedding makeup: date check → WhatsApp ---------- */
const cleanPhone = (v: string) => v.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");

export const BridalModal = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const { t, ui } = useLang();
  const empty = { name: "", phone: "", date: "", event: "Wedding (bride)", venue: "", msg: "" };
  const [form, setForm] = useState(empty);
  const [err, setErr] = useState<{ field: string; msg: string } | null>(null);
  const [sentLink, setSentLink] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSentLink(null);
      setErr(null);
    }
  }, [open]);

  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => {
    const v = k === "phone" ? e.target.value.replace(/[^\d ]/g, "") : e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
    if (err?.field === k) setErr(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return setErr({ field: "name", msg: ui("err.name") });
    if (!/^[6-9]\d{9}$/.test(cleanPhone(form.phone))) return setErr({ field: "phone", msg: ui("err.phone") });
    if (!form.date) return setErr({ field: "date", msg: ui("err.date") });
    const date = new Date(`${form.date}T00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    const msg = `Hi! I'd like to check Meera's availability for makeup.\n\nName: ${form.name.trim()}\nWhatsApp: +91 ${cleanPhone(form.phone)}\nDate: ${date}\nOccasion: ${form.event}\nCity / venue: ${form.venue.trim() || "-"}\nNote: ${form.msg.trim() || "-"}`;
    const link = whatsappUrl(WHATSAPP_NUMBERS.booking, msg);
    setSentLink(link);
    setForm(empty);
    window.open(link, "_blank", "noopener");
  };

  const bad = (k: string) => (err?.field === k ? "invalid" : undefined);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Modal open={open} onClose={onClose} labelledBy="brTitle">
      {!sentLink ? (
        <div className="mform">
          <div className="script gold">{t("bk.s")}</div>
          <h3 id="brTitle">{t("bk.h")}</h3>
          <p className="muted small">{t("bk.p")}</p>
          <form noValidate onSubmit={submit}>
            <label className="f"><span>{t("f.name")}</span>
              <input name="name" autoComplete="name" placeholder={t("ph:f.nameP")} value={form.name} onChange={set("name")} className={bad("name")} required />
            </label>
            <label className="f"><span>{t("f.wa")}</span>
              <div className="phone"><span>+91</span>
                <input name="phone" type="tel" inputMode="numeric" maxLength={10} placeholder="98765 43210" value={form.phone} onChange={set("phone")} className={bad("phone")} required />
              </div>
            </label>
            <div className="f2">
              <label className="f"><span>{t("f.date")}</span>
                <input name="date" type="date" min={today} value={form.date} onChange={set("date")} className={bad("date")} required />
              </label>
              <label className="f"><span>{t("f.event")}</span>
                <select name="event" value={form.event} onChange={set("event")}>
                  {["Wedding (bride)", "Engagement / Roka", "Sangeet / Cocktail", "Reception", "Party / Family"].map((v, i) => (
                    <option key={v} value={v}>{t(`f.e${i + 1}`)}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="f"><span>{t("f.venue")}</span>
              <input name="venue" placeholder={t("ph:f.venueP")} value={form.venue} onChange={set("venue")} />
            </label>
            <label className="f"><span>{t("f.msg")}</span>
              <textarea name="msg" rows={2} value={form.msg} onChange={set("msg")} />
            </label>
            <p className="err" role="alert">{err?.msg ?? ""}</p>
            <button className="btn btn-gold btn-lg full" type="submit">{t("bk.submit")}</button>
          </form>
        </div>
      ) : (
        <div className="msuccess">
          <div className="tick">✓</div>
          <h3>{t("okb.h")}</h3>
          <p className="muted">{t("okb.p")}</p>
          <a className="btn btn-gold btn-lg" href={sentLink} target="_blank" rel="noopener noreferrer">{t("ok.wa")}</a>
        </div>
      )}
    </Modal>
  );
};

/* ---------- Home: register bar that slides up after the first sections ---------- */
export const RegBar = () => {
  const { t } = useLang();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const from = document.getElementById("classes");
    if (!from) return;
    const sync = () => setShow(window.scrollY > from.offsetTop + from.offsetHeight - window.innerHeight * 0.5);
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);
  return (
    <Link className={`regbar${show ? " show" : ""}`} to="/online-class" aria-hidden={!show} tabIndex={show ? 0 : -1}>
      <span className="live" aria-hidden="true"></span>
      <span className="rb-t">{t("rb.t")}</span>
      <span className="rb-btn"><span>{t("rb.btn")}</span> <i aria-hidden="true">→</i></span>
    </Link>
  );
};
