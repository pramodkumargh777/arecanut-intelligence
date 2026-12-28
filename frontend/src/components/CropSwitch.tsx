import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import arecanutImage from "../assets/crops/arecanut.webp";
import pepperImage from "../assets/crops/black-pepper.webp";
import cardamomImage from "../assets/crops/cardamom.webp";
import arecanutTile from "../assets/crops/arecanut-tile.webp";
import pepperTile from "../assets/crops/black-pepper-tile.webp";
import cardamomTile from "../assets/crops/cardamom-tile.webp";
import { CROPS, samePageFor, type CropKey } from "../services/crops";
import { useLanguage } from "../services/language";

const IMAGES: Record<CropKey, string> = { arecanut: arecanutImage, pepper: pepperImage, cardamom: cardamomImage };
const TILES: Record<CropKey, string> = { arecanut: arecanutTile, pepper: pepperTile, cardamom: cardamomTile };
export const CROP_CHOICES = CROPS.map((crop) => ({ ...crop, image: IMAGES[crop.key] }));

/**
 * Which crop's prices the page shows. The menu holds links, not options: each crop has its own address, and they stay
 * in the page while the menu is closed so search engines can follow them. Each leads to the page the reader is on, for
 * that crop: from Compare to Compare, from Sirsi to Sirsi.
 */
export function CropSwitch({ current, pathname }: { current: CropKey; pathname: string }) {
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const label = language === "kn" ? "ಬೆಳೆ ಆಯ್ಕೆ" : "Choose a crop";
  const active = CROP_CHOICES.find((crop) => crop.key === current)!;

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
    <ul id={listId} hidden={!open}>{CROP_CHOICES.map((crop) => <li key={crop.key}>
      <Link to={samePageFor(crop, pathname)} aria-current={crop.key === current ? "true" : undefined} onClick={() => { setOpen(false); trigger.current?.focus(); }}>
        <img src={crop.image} alt="" width={40} height={40} decoding="async" />
        <span><strong>{crop.name[language]}</strong><small>{crop.hint[language]}</small></span>
        {crop.key === current && <Check size={18} aria-hidden="true" />}
      </Link></li>)}</ul>
  </nav>;
}

/** The same choice as photo cards at the top of the phone menu; the chosen crop has a lime border and a tick. */
export function DrawerCrops({ current, pathname, onChoose }: { current: CropKey; pathname: string; onChoose: () => void }) {
  const { language } = useLanguage();
  return <nav className="drawer-crops" aria-label={language === "kn" ? "ಬೆಳೆ ಆಯ್ಕೆ" : "Choose a crop"}>{CROP_CHOICES.map((crop) => <Link key={crop.key} to={samePageFor(crop, pathname)} aria-current={crop.key === current ? "true" : undefined} onClick={onChoose}>
    <img src={TILES[crop.key]} alt="" width={288} height={216} loading="lazy" decoding="async" /><span>{crop.name[language]}</span>
    {crop.key === current && <i aria-hidden="true"><Check size={14} /></i>}</Link>)}</nav>;
}
