import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import arecanutImage from "../assets/crops/arecanut.webp";
import pepperImage from "../assets/crops/black-pepper.webp";
import { useLanguage } from "../services/language";
import { MARKETS_PATH } from "../services/markets";
import { PEPPER_COMMODITY_CODE, PEPPER_PATH } from "../services/pepper";

/** The crops with a page of their own, in menu order. A new crop is one more entry here, once its page exists. */
const CROPS = [
  { key: "arecanut", to: "/", towns: MARKETS_PATH, image: arecanutImage, name: { en: "Arecanut", kn: "ಅಡಿಕೆ" }, hint: { en: "Cooperative and APMC rates", kn: "ಸಹಕಾರಿ ಮತ್ತು ಎಪಿಎಂಸಿ ದರಗಳು" } },
  { key: "pepper", to: PEPPER_PATH, towns: `${MARKETS_PATH}?commodity=${PEPPER_COMMODITY_CODE}`, image: pepperImage, name: { en: "Black pepper", kn: "ಕಾಳುಮೆಣಸು" }, hint: { en: "Price by town, and an offer check", kn: "ಊರುವಾರು ದರ, ಬೆಲೆ ಸರಿಯೇ ಎಂಬ ಲೆಕ್ಕ" } },
] as const;
export type CropKey = (typeof CROPS)[number]["key"];

/**
 * Which crop's prices the page shows. The menu holds links, not options: each crop has its own address, and they stay
 * in the page while the menu is closed so search engines can follow them. `towns` keeps the reader on "Rates by town".
 */
export function CropSwitch({ current, towns = false }: { current: CropKey; towns?: boolean }) {
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const label = language === "kn" ? "ಬೆಳೆ ಆಯ್ಕೆ" : "Choose a crop";
  const active = CROPS.find((crop) => crop.key === current)!;

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return <nav ref={root} className="crop-menu" aria-label={label} data-nosnippet="">
    <button ref={trigger} type="button" aria-expanded={open} aria-controls={listId} aria-label={`${label}: ${active.name[language]}`} onClick={() => setOpen(!open)}>
      {active.name[language]}<ChevronDown size={16} aria-hidden="true" /></button>
    <ul id={listId} hidden={!open}>{CROPS.map((crop) => <li key={crop.key}>
      <Link to={towns ? crop.towns : crop.to} aria-current={crop.key === current ? "true" : undefined} onClick={() => { setOpen(false); trigger.current?.focus(); }}>
        <img src={crop.image} alt="" width={40} height={40} decoding="async" />
        <span><strong>{crop.name[language]}</strong><small>{crop.hint[language]}</small></span>
        {crop.key === current && <Check size={18} aria-hidden="true" />}
      </Link></li>)}</ul>
  </nav>;
}
