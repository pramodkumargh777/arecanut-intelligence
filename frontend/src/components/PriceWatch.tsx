import { ArrowRight, BellRing, Check, Lock } from "lucide-react";
import { useEffect, useId, useState, type CSSProperties, type FormEvent } from "react";
import { CONTACT } from "../services/brand";
import { defineCopy, useLanguage } from "../services/language";
import { isValidWatchPrice, setPriceWatch, suggestWatchPrice, usePriceWatch, WATCH_MAX, WATCH_MIN } from "../services/priceWatch";

const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

const COPY = defineCopy({
  en: {
    kicker: "Price watch",
    title: (variety: string) => `Know the moment ${variety} crosses your price.`,
    lead: "Set the price you are waiting for. Each time you open Adike Naadi, it is checked against the latest cooperative rates.",
    label: "Your price, ₹ per quintal",
    save: "Watch price",
    cancel: "Cancel",
    invalid: `Enter a price between ${rupees(WATCH_MIN)} and ${rupees(WATCH_MAX)}.`,
    watchLabel: (variety: string) => `Watching ${variety}`,
    hitLabel: (variety: string) => `${variety} crossed your price`,
    best: "Best today",
    gap: "Still to go",
    paid: "Paid",
    noRate: "No cooperative rate for this variety yet today.",
    hitTitle: (variety: string, price: string) => `${variety} crossed your ${price}`,
    hitBody: (best: string, source: string, date: string) => `${source} paid ${best} on ${date}.`,
    change: "Change price",
    remove: "Stop watching",
    privacy: "Saved only on this device, in this browser. Nothing is sent anywhere.",
    channel: "Daily morning rates on WhatsApp",
    vault: "On this device only",
    target: "Target",
    spot: "Best today",
    delta: "Difference",
    adjust: "Adjust your target price",
    drag: "Drag to adjust",
    channelAria: "Join the Adike Naadi WhatsApp channel for daily rates (opens WhatsApp)",
    saved: "Price watch saved",
    cleared: "Price watch removed",
  },
  kn: {
    kicker: "ದರದ ಕಾವಲು",
    title: (variety: string) => `${variety} ನಿಮ್ಮ ದರ ದಾಟಿದ ಕೂಡಲೇ ತಿಳಿಯಿರಿ.`,
    lead: "ನೀವು ಕಾಯುತ್ತಿರುವ ದರ ಹಾಕಿ. ಅಡಿಕೆ ನಾಡಿ ತೆರೆದಾಗಲೆಲ್ಲ ಇತ್ತೀಚಿನ ಸಹಕಾರಿ ದರದೊಂದಿಗೆ ಹೋಲಿಸಲಾಗುತ್ತದೆ.",
    label: "ನಿಮ್ಮ ದರ, ₹ ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್",
    save: "ದರ ಕಾಯಿರಿ",
    cancel: "ರದ್ದು",
    invalid: `${rupees(WATCH_MIN)} ಮತ್ತು ${rupees(WATCH_MAX)} ನಡುವಿನ ದರ ಹಾಕಿ.`,
    watchLabel: (variety: string) => `${variety}: ಕಾಯುತ್ತಿರುವ ದರ`,
    hitLabel: (variety: string) => `${variety} ನಿಮ್ಮ ದರ ದಾಟಿದೆ`,
    best: "ಇಂದಿನ ಗರಿಷ್ಠ",
    gap: "ಇನ್ನೂ ಬೇಕು",
    paid: "ಕೊಟ್ಟ ದರ",
    noRate: "ಈ ತಳಿಗೆ ಇಂದು ಇನ್ನೂ ಸಹಕಾರಿ ದರ ಬಂದಿಲ್ಲ.",
    hitTitle: (variety: string, price: string) => `${variety} ನಿಮ್ಮ ${price} ದಾಟಿದೆ`,
    hitBody: (best: string, source: string, date: string) => `${date} ರಂದು ${source} ${best} ಕೊಟ್ಟಿದೆ.`,
    change: "ದರ ಬದಲಿಸಿ",
    remove: "ಕಾವಲು ನಿಲ್ಲಿಸಿ",
    privacy: "ಈ ಸಾಧನದ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮಾತ್ರ ಉಳಿಯುತ್ತದೆ. ಎಲ್ಲಿಗೂ ಕಳುಹಿಸುವುದಿಲ್ಲ.",
    channel: "ಪ್ರತಿದಿನ ಬೆಳಿಗ್ಗೆ ದರ, ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ",
    vault: "ಈ ಸಾಧನದಲ್ಲಿ ಮಾತ್ರ",
    target: "ನಿಮ್ಮ ದರ",
    spot: "ಇಂದಿನ ಗರಿಷ್ಠ",
    delta: "ವ್ಯತ್ಯಾಸ",
    adjust: "ನಿಮ್ಮ ದರ ಹೊಂದಿಸಿ",
    drag: "ಎಳೆದು ಹೊಂದಿಸಿ",
    channelAria: "ಪ್ರತಿದಿನದ ದರಕ್ಕೆ ಅಡಿಕೆ ನಾಡಿ ವಾಟ್ಸಾಪ್ ಚಾನೆಲ್ ಸೇರಿ (ವಾಟ್ಸಾಪ್ ತೆರೆಯುತ್ತದೆ)",
    saved: "ದರದ ಕಾವಲು ಉಳಿಸಲಾಗಿದೆ",
    cleared: "ದರದ ಕಾವಲು ತೆಗೆಯಲಾಗಿದೆ",
  },
});

/**
 * The watch's own mark, drawn for this card: a ringing bell with a rising-arrow badge ("tell me when the price goes up
 * to mine"). Strokes follow currentColor, so it takes the brand colour in both themes; the tile behind it is CSS.
 */
function WatchEmblem() {
  return <span className="price-watch-emblem" aria-hidden="true">
    <svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6.5 22.5h15" strokeWidth="2" />
      <path d="M8.5 22.5V15a5.5 5.5 0 0 1 11 0v7.5" strokeWidth="2" />
      <path d="M12.2 26a1.9 1.9 0 0 0 3.6 0" strokeWidth="2" />
      <path d="M14 9.5V7.6" strokeWidth="2" />
      <path d="M4.2 13.6a9 9 0 0 1 2.2-4.4" strokeWidth="1.6" opacity=".6" />
      <circle cx="23.6" cy="9.4" r="5.9" fill="currentColor" stroke="none" />
      <path d="M23.6 12.2V6.8M21.4 9l2.2-2.2L25.8 9" strokeWidth="1.7" style={{ stroke: "var(--surface)" }} />
    </svg>
  </span>;
}

export type WatchBest = { price: number; source: string; date: string } | null;

/** Scrub steps: ₹500 suits arecanut's quintal prices, so a drag lands on round figures growers actually ask for. */
const STEP = 500;
const roundTo = (value: number) => Math.round(value / STEP) * STEP;

/**
 * The home page's closing invitation: a price watch kept on this device, and the WhatsApp channel for daily rates.
 * It never claims to message anyone; the check happens when the page is opened. A crossed watch is also announced at the
 * top of the page by <PriceWatchHit>.
 *
 * Set up like a price-trigger ticket: TARGET · SPOT · DELTA in one hairline ledger, and a scrub bar inside the ticket to
 * move the target by drag, tap or arrow keys (saved a moment after it settles). Privacy is a pill beside the mark; the
 * channel is a quiet text action under the pitch.
 */
export function PriceWatchCard({ variety, varietyLabel, best, today }: { variety: string; varietyLabel: string; best: WatchBest; today: string }) {
  const { language } = useLanguage();
  const t = COPY[language];
  const watch = usePriceWatch(variety);
  const inputId = useId();
  const errorId = useId();
  const scrubId = useId();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [invalid, setInvalid] = useState(0);
  const [announce, setAnnounce] = useState("");
  const [preview, setPreview] = useState<number | null>(null);
  const showForm = !watch || editing;
  // A fresh suggestion whenever the variety or the day's best rate changes and nothing has been typed.
  const suggestion = suggestWatchPrice(best?.price ?? null);
  useEffect(() => { setDraft(watch && editing ? String(watch.price) : suggestion ? String(suggestion) : ""); setInvalid(0); }, [variety, suggestion, editing, watch?.price]);
  useEffect(() => { setPreview(null); }, [variety, watch?.price]);
  // A scrubbed target is saved once the hand rests for a moment, so a drag is one change, not dozens.
  useEffect(() => {
    if (preview === null || !watch || preview === watch.price || !isValidWatchPrice(preview)) return;
    const timer = setTimeout(() => { setPriceWatch(variety, preview, today); setAnnounce(t.saved); }, 450);
    return () => clearTimeout(timer);
  }, [preview, watch, variety, today, t.saved]);

  function save(event: FormEvent) {
    event.preventDefault();
    const price = Number(draft.replace(/[^\d]/g, ""));
    if (!isValidWatchPrice(price)) { setInvalid((count) => count + 1); return; }
    setPriceWatch(variety, price, today);
    setEditing(false);
    setInvalid(0);
    setAnnounce(t.saved);
  }
  function clear() {
    setPriceWatch(variety, null, today);
    setEditing(false);
    setAnnounce(t.cleared);
  }

  const target = preview ?? watch?.price ?? 0;
  const hit = Boolean(watch && best && best.price >= target);
  const delta = best ? best.price - target : null;
  // The scrub is anchored on today's best rate (−20% to +25%), so it holds still while you drag; it only widens when a
  // saved target sits outside that span.
  const anchor = best?.price ?? watch?.price ?? 0;
  const saved = watch?.price ?? anchor;
  const low = Math.max(WATCH_MIN, Math.min(roundTo(anchor * 0.8), roundTo(saved * 0.95)));
  const high = Math.min(WATCH_MAX, Math.max(roundTo(anchor * 1.25), roundTo(saved * 1.05)));
  const at = (value: number) => `${Math.max(0, Math.min(100, ((value - low) / (high - low || 1)) * 100))}%`;

  return <section className={`price-watch${hit ? " is-hit" : ""}`} aria-labelledby="price-watch-title" data-nosnippet="">
    <div className="price-watch-copy">
      <div className="price-watch-brand">
        <WatchEmblem /><p className="price-watch-kicker">{t.kicker}</p>
        <span className="price-watch-vault" title={t.privacy}><Lock size={14} aria-hidden="true" />{t.vault}<span className="sr-only">. {t.privacy}</span></span>
      </div>
      <h2 id="price-watch-title" className="price-watch-title">{t.title(varietyLabel)}</h2>
      <p className="price-watch-lead">{t.lead}</p>
      <a className="price-watch-channel" href={CONTACT.whatsappChannel} target="_blank" rel="noopener noreferrer" aria-label={t.channelAria}>{t.channel}<ArrowRight size={16} aria-hidden="true" /></a>
    </div>

    <div className="price-watch-control">
      {showForm ? <form className="price-watch-form" onSubmit={save} noValidate>
        <label htmlFor={inputId}>{t.label}</label>
        <div className="price-watch-entry">
          <div key={invalid} className={`price-watch-field${invalid ? " is-invalid" : ""}`}>
            <span aria-hidden="true">₹</span>
            <input id={inputId} inputMode="numeric" autoComplete="off" value={draft} aria-invalid={invalid > 0 || undefined} aria-describedby={invalid ? errorId : undefined}
              onChange={(event) => { setDraft(event.target.value.replace(/[^\d,]/g, "")); if (invalid) setInvalid(0); }} />
          </div>
          <button type="submit" className="pw-button pw-button-primary">{t.save}</button>
        </div>
        {invalid > 0 && <p id={errorId} className="price-watch-error" role="alert">{t.invalid}</p>}
        {editing && <div className="price-watch-actions"><button type="button" className="pw-button pw-button-quiet" onClick={() => setEditing(false)}>{t.cancel}</button></div>}
      </form> : watch && <div className="price-watch-ticket">
        <p className="price-watch-label">
          {hit ? <Check key="hit" size={16} aria-hidden="true" /> : <BellRing key="bell" size={16} aria-hidden="true" />}
          {hit ? t.hitLabel(varietyLabel) : t.watchLabel(varietyLabel)}
          {best && <time className="price-watch-when">{best.date}</time>}
        </p>
        <dl className="price-watch-ledger">
          <div><dt>{t.target}</dt><dd>{rupees(target)}</dd></div>
          <div><dt>{t.spot}</dt><dd>{best ? <>{rupees(best.price)}<span className="price-watch-tag">{best.source}</span></> : "—"}</dd></div>
          <div><dt>{t.delta}</dt><dd className={delta === null ? undefined : delta >= 0 ? "price-watch-up" : "price-watch-down"}>
            {delta === null ? "—" : `${delta >= 0 ? "+" : "\u2212"}${rupees(Math.abs(delta))}`}</dd></div>
        </dl>
        {!best && <p className="price-watch-note">{t.noRate}</p>}
        <div className="price-watch-scrub" style={{ "--fill": at(target), "--spot-n": best ? String(Math.max(0, Math.min(1, (best.price - low) / (high - low || 1)))) : "0" } as CSSProperties}>
          <label htmlFor={scrubId} className="sr-only">{t.adjust}</label>
          <input id={scrubId} type="range" min={low} max={high} step={STEP} value={target} aria-valuetext={rupees(target)}
            onChange={(event) => setPreview(Number(event.target.value))} />
          {best && <i className="price-watch-spot" aria-hidden="true" />}
          <div className="price-watch-scale" aria-hidden="true"><span>{rupees(low)}</span><span>{t.drag}</span><span>{rupees(high)}</span></div>
        </div>
        <div className="price-watch-actions">
          <button type="button" className="pw-button pw-button-soft" onClick={() => setEditing(true)}>{t.change}</button>
          <button type="button" className="pw-button pw-button-quiet" onClick={clear}>{t.remove}</button>
        </div>
      </div>}
    </div>
    <span className="sr-only" role="status">{announce}</span>
  </section>;
}

/** A one-line notice at the top of the home page when today's rates have crossed the watched price. */
export function PriceWatchHit({ variety, varietyLabel, best }: { variety: string; varietyLabel: string; best: WatchBest }) {
  const { language } = useLanguage();
  const t = COPY[language];
  const watch = usePriceWatch(variety);
  if (!watch || !best || best.price < watch.price) return null;
  return <a className="price-watch-hit" href="#price-watch-title">
    <span className="price-watch-hit-dot" aria-hidden="true" />
    <strong>{t.hitTitle(varietyLabel, rupees(watch.price))}</strong>
    <span>{t.hitBody(rupees(best.price), best.source, best.date)}</span>
  </a>;
}
