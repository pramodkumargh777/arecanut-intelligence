import { BellRing, Check, ChevronRight, Info, Target } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type CSSProperties, type FormEvent } from "react";
import gardenImage from "../assets/price-alert.webp";
import { CONTACT } from "../services/brand";
import { defineCopy, useLanguage } from "../services/language";
import { isValidWatchPrice, setPriceWatch, suggestWatchPrice, usePriceWatch, WATCH_MAX, WATCH_MIN } from "../services/priceWatch";
import { WhatsAppIcon } from "./WhatsAppIcon";

const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

const COPY = defineCopy({
  en: {
    kicker: "Price alert",
    title: ["Set your price.", "We’ll watch the market."],
    lead: (variety: string) => `See an alert here when ${variety} reaches it.`,
    best: (variety: string) => `Best ${variety} rate`,
    target: "Your price",
    unit: "/quintal",
    set: "Set your price",
    label: "Your price, ₹ per quintal",
    save: "Set price alert",
    update: "Update alert",
    cancel: "Cancel",
    invalid: `Enter a price between ${rupees(WATCH_MIN)} and ${rupees(WATCH_MAX)}.`,
    reached: "Reached",
    toGo: (gap: string) => `${gap} to go`,
    on: "Alert is on",
    onHint: (variety: string, price: string) => `Waiting for ${variety} to reach ${price}.`,
    noRate: "No cooperative rate for this variety yet.",
    hitTitle: (variety: string, price: string) => `${variety} reached your ${price}`,
    hitBody: (best: string, source: string, date: string) => `${source} paid ${best} on ${date}.`,
    change: "Change price",
    remove: "Remove alert",
    note: "Checked each time you open Adike Naadi; no message is sent. Saved only on this device.",
    channel: "Get daily rates on WhatsApp",
    adjust: "Adjust your price",
    channelAria: "Join the Adike Naadi WhatsApp channel for daily rates (opens WhatsApp)",
    saved: "Price alert saved",
    cleared: "Price alert removed",
  },
  kn: {
    kicker: "ದರ ಅಲರ್ಟ್",
    title: ["ನಿಮ್ಮ ದರ ಹಾಕಿ.", "ಮಾರುಕಟ್ಟೆ ನಾವು ಗಮನಿಸುತ್ತೇವೆ."],
    lead: (variety: string) => `${variety} ಆ ದರ ತಲುಪಿದಾಗ ಇಲ್ಲಿ ತಿಳಿಸುತ್ತೇವೆ.`,
    best: (variety: string) => `${variety} ಗರಿಷ್ಠ ದರ`,
    target: "ನಿಮ್ಮ ದರ",
    unit: "/ಕ್ವಿಂಟಾಲ್",
    set: "ನಿಮ್ಮ ದರ ಹಾಕಿ",
    label: "ನಿಮ್ಮ ದರ, ₹ ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್",
    save: "ದರ ಅಲರ್ಟ್ ಇಡಿ",
    update: "ಅಲರ್ಟ್ ಬದಲಿಸಿ",
    cancel: "ರದ್ದು",
    invalid: `${rupees(WATCH_MIN)} ಮತ್ತು ${rupees(WATCH_MAX)} ನಡುವಿನ ದರ ಹಾಕಿ.`,
    reached: "ತಲುಪಿದೆ",
    toGo: (gap: string) => `ಇನ್ನೂ ${gap}`,
    on: "ಅಲರ್ಟ್ ಆನ್ ಆಗಿದೆ",
    onHint: (variety: string, price: string) => `${variety} ${price} ತಲುಪಲು ಕಾಯುತ್ತಿದ್ದೇವೆ.`,
    noRate: "ಈ ತಳಿಗೆ ಇನ್ನೂ ಸಹಕಾರಿ ದರ ಬಂದಿಲ್ಲ.",
    hitTitle: (variety: string, price: string) => `${variety} ನಿಮ್ಮ ${price} ತಲುಪಿದೆ`,
    hitBody: (best: string, source: string, date: string) => `${date} ರಂದು ${source} ${best} ಕೊಟ್ಟಿದೆ.`,
    change: "ದರ ಬದಲಿಸಿ",
    remove: "ಅಲರ್ಟ್ ತೆಗೆಯಿರಿ",
    note: "ಅಡಿಕೆ ನಾಡಿ ತೆರೆದಾಗಲೆಲ್ಲ ಪರಿಶೀಲಿಸುತ್ತೇವೆ; ಸಂದೇಶ ಬರುವುದಿಲ್ಲ. ಈ ಸಾಧನದಲ್ಲಿ ಮಾತ್ರ ಉಳಿಯುತ್ತದೆ.",
    channel: "ಪ್ರತಿದಿನದ ದರ ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಪಡೆಯಿರಿ",
    adjust: "ನಿಮ್ಮ ದರ ಹೊಂದಿಸಿ",
    channelAria: "ಪ್ರತಿದಿನದ ದರಕ್ಕೆ ಅಡಿಕೆ ನಾಡಿ ವಾಟ್ಸಾಪ್ ಚಾನೆಲ್ ಸೇರಿ (ವಾಟ್ಸಾಪ್ ತೆರೆಯುತ್ತದೆ)",
    saved: "ದರ ಅಲರ್ಟ್ ಉಳಿಸಲಾಗಿದೆ",
    cleared: "ದರ ಅಲರ್ಟ್ ತೆಗೆಯಲಾಗಿದೆ",
  },
});

export type WatchBest = { price: number; source: string; date: string } | null;

/** ₹500 suits arecanut's quintal prices, so a drag lands on round figures growers actually ask for. */
const STEP = 500;
/** The buttons under the price: one step down, one up, and a bigger one up. */
const NUDGES = [-500, 500, 1_000];
const roundTo = (value: number) => Math.round(value / STEP) * STEP;
const digitsOf = (text: string) => text.replace(/\D/g, "").slice(0, 6);
const grouped = (digits: string) => digits ? Number(digits).toLocaleString("en-IN") : "";

/** The price box: groups the digits as they are typed (43,500) and keeps the cursor beside the digit it was on. */
function PriceInput({ id, value, onChange, invalid, describedBy }: { id: string; value: string; onChange: (digits: string) => void; invalid: boolean; describedBy?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    const element = input.current, digits = caret.current;
    caret.current = null;
    if (!element || digits === null) return;
    let position = 0;
    for (let seen = 0; position < element.value.length && seen < digits; position += 1) if (/\d/.test(element.value[position])) seen += 1;
    element.setSelectionRange(position, position);
  });
  function change(event: ChangeEvent<HTMLInputElement>) {
    caret.current = digitsOf(event.target.value.slice(0, event.target.selectionStart ?? undefined)).length;
    onChange(digitsOf(event.target.value));
  }
  return <input ref={input} id={id} inputMode="numeric" autoComplete="off" value={grouped(value)} aria-invalid={invalid || undefined} aria-describedby={describedBy} onChange={change} />;
}

/**
 * The home page's price alert, kept on this device. It is honest about what it does: the price is checked when the page
 * is opened and nothing is sent, so the WhatsApp channel is offered beside it for daily rates. A reached price is also
 * announced at the top of the page by <PriceWatchHit>.
 *
 * A banner says what it is; the ticket below holds today's best rate beside the reader's price, one bar for the
 * distance between them (drag it to move the price), and the box to set it. A saved price moved on the bar is stored a
 * moment after the hand rests.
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
  const [preview, setPreview] = useState<number | null>(null);
  const showForm = !watch || editing;
  // A fresh suggestion whenever the variety or the day's best rate changes and nothing has been typed.
  const suggestion = suggestWatchPrice(best?.price ?? null);
  useEffect(() => { setDraft(watch && editing ? String(watch.price) : suggestion ? String(suggestion) : ""); setInvalid(0); }, [variety, suggestion, editing, watch?.price]);
  useEffect(() => { setEditing(false); }, [variety]);
  useEffect(() => { setPreview(null); }, [variety, watch?.price]);
  // A dragged target is saved once the hand rests for a moment, so a drag is one change, not dozens.
  useEffect(() => {
    if (preview === null || !watch || editing || preview === watch.price || !isValidWatchPrice(preview)) return;
    const timer = setTimeout(() => { setPriceWatch(variety, preview, today); setAnnounce(t.saved); }, 450);
    return () => clearTimeout(timer);
  }, [preview, watch, editing, variety, today, t.saved]);

  const edit = (digits: string) => { setDraft(digits); if (invalid) setInvalid(0); };
  function save(event: FormEvent) {
    event.preventDefault();
    const price = Number(draft);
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

  const target = showForm ? Number(draft) : preview ?? watch.price;
  // A half-typed price ("12") is not compared with anything yet.
  const comparable = isValidWatchPrice(target);
  const reached = Boolean(best && comparable && best.price >= target);
  const gap = best && comparable ? target - best.price : null;
  // The bar is anchored on today's best rate (−20% to +25%), so it holds still while it is dragged; it only widens when a
  // saved price sits outside that span.
  const anchor = best?.price ?? watch?.price ?? 0;
  const saved = watch?.price ?? anchor;
  const low = Math.max(WATCH_MIN, Math.min(roundTo(anchor * 0.8), roundTo(saved * 0.95)));
  const high = Math.min(WATCH_MAX, Math.max(roundTo(anchor * 1.25), roundTo(saved * 1.05)));
  const at = (value: number) => Math.max(0, Math.min(1, (value - low) / (high - low || 1)));

  return <section className="price-watch" aria-labelledby="price-watch-title" data-nosnippet=""><div className="price-watch-layout">
    <header className="price-watch-banner">
      <img src={gardenImage} alt="" width={840} height={840} loading="lazy" decoding="async" />
      <div>
        <p className="price-watch-kicker"><BellRing size={16} aria-hidden="true" />{t.kicker}</p>
        <h2 id="price-watch-title"><span>{t.title[0]}</span> <span>{t.title[1]}</span></h2>
        <p className="price-watch-lead">{t.lead(varietyLabel)}</p>
      </div>
    </header>

    <div className="price-watch-ticket">
      <dl className="price-watch-prices">
        <div><dt>{t.best(varietyLabel)}</dt><dd>{best ? <><strong>{rupees(best.price)}</strong><span>{t.unit}</span></> : <strong>—</strong>}</dd>
          <dd className="price-watch-source">{best ? `${best.source} · ${best.date}` : t.noRate}</dd></div>
        <div className="is-target"><dt>{t.target}</dt><dd><strong>{target ? rupees(target) : "—"}</strong>{target > 0 && <span>{t.unit}</span>}</dd></div>
      </dl>
      {anchor > 0 && <div className="price-watch-distance">
        <div className="price-watch-bar" style={{ "--best": best ? at(best.price) : 0, "--target": at(target) } as CSSProperties}>
          <i aria-hidden="true" />
          <input type="range" min={low} max={high} step={STEP} value={Math.max(low, Math.min(high, target))} aria-label={t.adjust} aria-valuetext={rupees(target)}
            onChange={(event) => showForm ? edit(event.target.value) : setPreview(Number(event.target.value))} />
        </div>
        {gap !== null && <span className={`price-watch-gap${reached ? " is-reached" : ""}`}>{reached ? <><Check size={16} aria-hidden="true" />{t.reached}</>
          : t.toGo(`${rupees(gap)} (${((gap / best!.price) * 100).toFixed(1)}%)`)}</span>}
      </div>}

      {showForm ? <form onSubmit={save} noValidate>
        <div className="price-watch-set">
          <label htmlFor={inputId}><Target size={18} aria-hidden="true" /><span aria-hidden="true">{t.set}</span><span className="sr-only">{t.label}</span></label>
          <div key={invalid} className={`price-watch-field${invalid ? " is-invalid" : ""}`}><span aria-hidden="true">₹</span>
            <PriceInput id={inputId} value={draft} onChange={edit} invalid={invalid > 0} describedBy={invalid ? errorId : undefined} /><span aria-hidden="true">{t.unit}</span></div>
          {invalid > 0 && <p id={errorId} className="price-watch-error" role="alert">{t.invalid}</p>}
          <div className="price-watch-nudges">{NUDGES.map((step) => <button key={step} type="button" disabled={!isValidWatchPrice(Number(draft) + step)} onClick={() => edit(String(Number(draft) + step))}>
            {step < 0 ? "−" : "+"} {rupees(Math.abs(step))}</button>)}</div>
        </div>
        <button type="submit" className="price-watch-save"><BellRing size={18} aria-hidden="true" />{watch ? t.update : t.save}<ChevronRight size={18} aria-hidden="true" /></button>
        {editing && <button type="button" className="price-watch-cancel" onClick={() => setEditing(false)}>{t.cancel}</button>}
      </form> : <div className={`price-watch-on${reached ? " is-reached" : ""}`}>
        <p><span className="price-watch-badge" aria-hidden="true">{reached ? <Check key="hit" size={18} /> : <BellRing key="bell" size={18} />}</span>
          <span><strong>{reached ? t.hitTitle(varietyLabel, rupees(target)) : t.on}</strong>
            <span>{reached ? t.hitBody(rupees(best!.price), best!.source, best!.date) : t.onHint(varietyLabel, rupees(target))}</span></span></p>
        <div><button type="button" onClick={() => setEditing(true)}>{t.change}</button><button type="button" onClick={clear}>{t.remove}</button></div>
      </div>}
    </div>

    <footer className="price-watch-foot">
      <p><Info size={16} aria-hidden="true" />{t.note}</p>
      <a href={CONTACT.whatsappChannel} target="_blank" rel="noopener noreferrer" aria-label={t.channelAria}><WhatsAppIcon />{t.channel}</a>
    </footer>
    <span className="sr-only" role="status">{announce}</span>
  </div></section>;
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
