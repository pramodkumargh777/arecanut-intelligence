import { BellRing, Check, X } from "lucide-react";
import { useEffect, useId, useState, type FormEvent } from "react";
import { CONTACT } from "../services/brand";
import { defineCopy, useLanguage } from "../services/language";
import { isValidWatchPrice, setPriceWatch, suggestWatchPrice, usePriceWatch, WATCH_MAX, WATCH_MIN } from "../services/priceWatch";
import { WhatsAppIcon } from "./WhatsAppIcon";

const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

const COPY = defineCopy({
  en: {
    kicker: "Price watch",
    title: (variety: string) => `Know the moment ${variety} crosses your price.`,
    lead: "Set the price you are waiting for. Each time you open Adike Naadi, this page checks it against the latest cooperative rates and tells you straight away.",
    label: "Your price (₹ per quintal)",
    save: "Watch this price",
    invalid: `Enter a price between ${rupees(WATCH_MIN)} and ${rupees(WATCH_MAX)}.`,
    watching: (variety: string, price: string) => `Watching ${variety} for ${price}`,
    toGo: (best: string, gap: string, source: string) => `Best today ${best} at ${source} · ${gap} to go`,
    noRate: "No cooperative rate for this variety yet today.",
    hitTitle: (variety: string, price: string) => `${variety} crossed your ${price}`,
    hitBody: (best: string, source: string, date: string) => `${source} paid ${best} on ${date}.`,
    change: "Change price",
    remove: "Stop watching",
    removeAria: "Stop watching this price",
    privacy: "Saved only on this phone. Nothing is sent anywhere.",
    channel: "Daily rates every morning on WhatsApp",
    channelAria: "Join the Adike Naadi WhatsApp channel for daily rates (opens WhatsApp)",
    saved: "Price watch saved",
    cleared: "Price watch removed",
  },
  kn: {
    kicker: "ದರದ ಕಾವಲು",
    title: (variety: string) => `${variety} ನಿಮ್ಮ ದರ ದಾಟಿದ ಕೂಡಲೇ ತಿಳಿಯಿರಿ.`,
    lead: "ನೀವು ಕಾಯುತ್ತಿರುವ ದರ ಹಾಕಿ. ಪ್ರತಿ ಬಾರಿ ಅಡಿಕೆ ನಾಡಿ ತೆರೆದಾಗ, ಇತ್ತೀಚಿನ ಸಹಕಾರಿ ದರದೊಂದಿಗೆ ಹೋಲಿಸಿ ತಕ್ಷಣ ಹೇಳುತ್ತದೆ.",
    label: "ನಿಮ್ಮ ದರ (₹ ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್)",
    save: "ಈ ದರ ಕಾಯಿರಿ",
    invalid: `${rupees(WATCH_MIN)} ಮತ್ತು ${rupees(WATCH_MAX)} ನಡುವಿನ ದರ ಹಾಕಿ.`,
    watching: (variety: string, price: string) => `${variety}: ${price} ಕಾಯಲಾಗುತ್ತಿದೆ`,
    toGo: (best: string, gap: string, source: string) => `ಇಂದಿನ ಗರಿಷ್ಠ ${best} (${source}) · ಇನ್ನೂ ${gap} ಬೇಕು`,
    noRate: "ಈ ತಳಿಗೆ ಇಂದು ಇನ್ನೂ ಸಹಕಾರಿ ದರ ಬಂದಿಲ್ಲ.",
    hitTitle: (variety: string, price: string) => `${variety} ನಿಮ್ಮ ${price} ದಾಟಿದೆ`,
    hitBody: (best: string, source: string, date: string) => `${date} ರಂದು ${source} ${best} ಕೊಟ್ಟಿದೆ.`,
    change: "ದರ ಬದಲಿಸಿ",
    remove: "ಕಾವಲು ನಿಲ್ಲಿಸಿ",
    removeAria: "ಈ ದರದ ಕಾವಲು ನಿಲ್ಲಿಸಿ",
    privacy: "ಈ ಫೋನ್‌ನಲ್ಲಿ ಮಾತ್ರ ಉಳಿಯುತ್ತದೆ. ಎಲ್ಲಿಗೂ ಕಳುಹಿಸುವುದಿಲ್ಲ.",
    channel: "ಪ್ರತಿದಿನ ಬೆಳಿಗ್ಗೆ ದರ ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ",
    channelAria: "ಪ್ರತಿದಿನದ ದರಕ್ಕೆ ಅಡಿಕೆ ನಾಡಿ ವಾಟ್ಸಾಪ್ ಚಾನೆಲ್ ಸೇರಿ (ವಾಟ್ಸಾಪ್ ತೆರೆಯುತ್ತದೆ)",
    saved: "ದರದ ಕಾವಲು ಉಳಿಸಲಾಗಿದೆ",
    cleared: "ದರದ ಕಾವಲು ತೆಗೆಯಲಾಗಿದೆ",
  },
});

export type WatchBest = { price: number; source: string; date: string } | null;

/**
 * The home page's closing invitation: a price watch kept on this device, and the WhatsApp channel for daily rates.
 * It never claims to message anyone; the check happens when the page is opened. A crossed watch is also announced at the
 * top of the page by <PriceWatchHit>.
 */
export function PriceWatchCard({ variety, varietyLabel, best, today }: { variety: string; varietyLabel: string; best: WatchBest; today: string }) {
  const { language } = useLanguage();
  const t = COPY[language];
  const watch = usePriceWatch(variety);
  const inputId = useId();
  const errorId = useId();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [invalid, setInvalid] = useState(0);
  const [announce, setAnnounce] = useState("");
  const [justSaved, setJustSaved] = useState(0);
  const showForm = !watch || editing;
  // A fresh suggestion whenever the variety or the day's best rate changes and nothing has been typed.
  const suggestion = suggestWatchPrice(best?.price ?? null);
  useEffect(() => { setDraft(watch && editing ? String(watch.price) : suggestion ? String(suggestion) : ""); setInvalid(0); }, [variety, suggestion, editing, watch?.price]);

  function save(event: FormEvent) {
    event.preventDefault();
    const price = Number(draft.replace(/[^\d]/g, ""));
    if (!isValidWatchPrice(price)) { setInvalid((count) => count + 1); return; }
    setPriceWatch(variety, price, today);
    setEditing(false);
    setInvalid(0);
    setJustSaved((count) => count + 1);
    setAnnounce(t.saved);
  }
  function clear() {
    setPriceWatch(variety, null, today);
    setEditing(false);
    setAnnounce(t.cleared);
  }

  const hit = watch && best && best.price >= watch.price;
  return <section className={`price-watch${hit ? " is-hit" : ""}`} aria-labelledby="price-watch-title" data-nosnippet="">
    <div className="price-watch-copy">
      <p className="price-watch-kicker"><BellRing size={14} aria-hidden="true" />{t.kicker}</p>
      <h2 id="price-watch-title" className="price-watch-title">{t.title(varietyLabel)}</h2>
      <p className="price-watch-lead">{t.lead}</p>
    </div>
    <div className="price-watch-panel">
      {showForm ? <form className="price-watch-form" onSubmit={save} noValidate>
        <label htmlFor={inputId}>{t.label}</label>
        <div key={invalid} className={`price-watch-field${invalid ? " is-invalid" : ""}`}>
          <span aria-hidden="true">₹</span>
          <input id={inputId} inputMode="numeric" autoComplete="off" value={draft} aria-invalid={invalid > 0 || undefined} aria-describedby={invalid ? errorId : undefined}
            onChange={(event) => { setDraft(event.target.value.replace(/[^\d,]/g, "")); if (invalid) setInvalid(0); }} />
        </div>
        {invalid > 0 && <p id={errorId} className="price-watch-error" role="alert">{t.invalid}</p>}
        <div className="price-watch-actions">
          <button type="submit" className="button-primary">{t.save}</button>
          {editing && <button type="button" className="button-secondary" onClick={() => setEditing(false)}><X size={16} aria-hidden="true" /></button>}
        </div>
      </form> : <div className="price-watch-status">
        <p className="price-watch-target">
          {hit ? <Check key={`hit-${justSaved}`} size={18} aria-hidden="true" /> : <BellRing key={`bell-${justSaved}`} size={18} aria-hidden="true" />}
          <strong>{hit ? t.hitTitle(varietyLabel, rupees(watch.price)) : t.watching(varietyLabel, rupees(watch.price))}</strong>
        </p>
        <p className="price-watch-detail">{hit ? t.hitBody(rupees(best.price), best.source, best.date)
          : best ? t.toGo(rupees(best.price), rupees(watch.price - best.price), best.source) : t.noRate}</p>
        {best && !hit && <div className="price-watch-meter" aria-hidden="true"><span style={{ width: `${Math.max(4, Math.min(100, (best.price / watch.price) * 100))}%` }} /></div>}
        <div className="price-watch-actions">
          <button type="button" className="button-secondary" onClick={() => setEditing(true)}>{t.change}</button>
          <button type="button" className="text-button" aria-label={t.removeAria} onClick={clear}>{t.remove}</button>
        </div>
      </div>}
      <p className="price-watch-privacy">{t.privacy}</p>
      <a className="price-watch-channel" href={CONTACT.whatsappChannel} target="_blank" rel="noopener noreferrer" aria-label={t.channelAria}>
        <WhatsAppIcon size={16} /><span>{t.channel}</span></a>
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
