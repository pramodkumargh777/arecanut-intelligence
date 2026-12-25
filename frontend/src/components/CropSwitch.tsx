import { Link } from "react-router-dom";
import arecanutImage from "../assets/crops/arecanut.webp";
import pepperImage from "../assets/crops/black-pepper.webp";
import { useLanguage } from "../services/language";
import { PEPPER_PATH } from "../services/pepper";

const CROPS = [
  { key: "arecanut", to: "/", image: arecanutImage, en: "Arecanut", kn: "ಅಡಿಕೆ" },
  { key: "pepper", to: PEPPER_PATH, image: pepperImage, en: "Black pepper", kn: "ಕಾಳುಮೆಣಸು" },
] as const;

/** Which crop's prices the page shows. Links rather than buttons: each crop has its own address, and search engines follow them. */
export function CropSwitch({ current }: { current: (typeof CROPS)[number]["key"] }) {
  const { language } = useLanguage();
  return <nav className="crop-switch" aria-label={language === "kn" ? "ಬೆಳೆ ಆಯ್ಕೆ" : "Choose a crop"} data-nosnippet="">
    {CROPS.map((crop) => <Link key={crop.key} to={crop.to} aria-current={crop.key === current ? "true" : undefined}>
      <img src={crop.image} alt="" width={32} height={32} decoding="async" /><span>{crop[language]}</span>
    </Link>)}
  </nav>;
}
