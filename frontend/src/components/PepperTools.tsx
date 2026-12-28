import { ArrowRight, Leaf, Scale } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { checkOffer, DRY_RECOVERY, dryFromGreen, OFFER_BANDS, PEPPER_GUIDE_PATH, STANDARD_MOISTURE } from "../services/pepper";
import { defineCopy, useCopy } from "../services/language";
import { useSlidingPill } from "./useSlidingPill";

const COPY = defineCopy({
  en: {
    tools: "Calculators", offerTab: "Check an offer", greenTab: "Green or dry", guide: "Drying, moisture and grades: how to earn more",
    offerTitle: "Is this a fair price?", offerHint: "Enter what a trader offers you.",
    offer: "Price offered", quantity: "Quantity", moisture: "Moisture, if known", kgUnit: "kg",
    verdicts: { above: "Above the reference price", same: "In line with the reference price", slightly_below: "A little below the reference price", well_below: "Well below the reference price" },
    over: (price: string) => `over ${price}`, under: (price: string) => `under ${price}`,
    difference: (perKg: string, percent: string, less: boolean) => `${perKg} a kg (${percent}) ${less ? "less" : "more"}`,
    total: (total: string, kilos: string, less: boolean) => `On ${kilos} kg that is ${total} ${less ? "less" : "more"}.`,
    adjusted: (moisture: string, fair: string) => `At ${moisture}% moisture, the price to compare with is ${fair} a kg.`,
    offerNote: "Cleaner, heavier pepper earns more, and transport and commission are not counted. Ask for the moisture and litre weight before you agree.",
    compareWith: (fair: string) => `Compare with ${fair} a kg`, lotWorth: (kilos: string, total: string) => `At the reference price, ${kilos} kg is worth ${total}.`,
    offerInvalid: "Check the quantity, and a moisture between 5 and 40%.",
    greenTitle: "Sell green, or dry it first?", greenHint: "What your green berries become.",
    green: "Green berries, threshed", dry: "Dry pepper", worth: "Worth today",
    greenVerdict: (high: string) => `Above ${high} a kg, selling green pays more`, dryVerdict: (low: string) => `Below ${low}, drying brings in more, before its costs.`, greenInvalid: "Enter how many kilos of green berries you have.",
    greenNote: `${DRY_RECOVERY.low}–${DRY_RECOVERY.high} kg of dry pepper comes from 100 kg of green (ICAR-IISR). Drying costs are not counted.`,
    range: (low: string, high: string, unit: string) => `${low} – ${high}${unit}`, kg: " kg", perKg: "₹/kg",
  },
  kn: {
    tools: "ಲೆಕ್ಕಾಚಾರ", offerTab: "ಬೆಲೆ ಸರಿಯೇ?", greenTab: "ಹಸಿಯೋ, ಒಣಗಿಸಿಯೋ?", guide: "ಒಣಗಿಸುವುದು, ತೇವಾಂಶ, ದರ್ಜೆ: ಹೆಚ್ಚು ಬೆಲೆ ಪಡೆಯುವುದು ಹೇಗೆ",
    offerTitle: "ಈ ಬೆಲೆ ಸರಿಯೇ?", offerHint: "ವ್ಯಾಪಾರಿ ಹೇಳಿದ ಬೆಲೆ ಹಾಕಿ ನೋಡಿ.",
    offer: "ಹೇಳಿದ ಬೆಲೆ", quantity: "ಪ್ರಮಾಣ", moisture: "ತೇವಾಂಶ, ಗೊತ್ತಿದ್ದರೆ", kgUnit: "ಕೆ.ಜಿ.",
    verdicts: { above: "ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ ಹೆಚ್ಚು", same: "ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಹೊಂದುತ್ತದೆ", slightly_below: "ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ ಸ್ವಲ್ಪ ಕಡಿಮೆ", well_below: "ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ ತುಂಬಾ ಕಡಿಮೆ" },
    over: (price: string) => `${price} ಕ್ಕಿಂತ ಹೆಚ್ಚು`, under: (price: string) => `${price} ಕ್ಕಿಂತ ಕಡಿಮೆ`,
    difference: (perKg: string, percent: string, less: boolean) => `ಕೆ.ಜಿ.ಗೆ ${perKg} (${percent}) ${less ? "ಕಡಿಮೆ" : "ಹೆಚ್ಚು"}`,
    total: (total: string, kilos: string, less: boolean) => `${kilos} ಕೆ.ಜಿ.ಗೆ ಒಟ್ಟು ${total} ${less ? "ಕಡಿಮೆ" : "ಹೆಚ್ಚು"}.`,
    adjusted: (moisture: string, fair: string) => `${moisture}% ತೇವಾಂಶಕ್ಕೆ ಹೋಲಿಸಬೇಕಾದ ಬೆಲೆ ಕೆ.ಜಿ.ಗೆ ${fair}.`,
    offerNote: "ಶುಚಿಯಾದ, ತೂಕದ ಕಾಳಿಗೆ ಹೆಚ್ಚು ಬೆಲೆ. ಸಾಗಣೆ ಮತ್ತು ಕಮಿಷನ್ ಸೇರಿಲ್ಲ. ಒಪ್ಪುವ ಮೊದಲು ತೇವಾಂಶ ಮತ್ತು ಲೀಟರ್ ತೂಕ ಕೇಳಿ.",
    compareWith: (fair: string) => `ಕೆ.ಜಿ.ಗೆ ${fair} ರೊಂದಿಗೆ ಹೋಲಿಸಿ`, lotWorth: (kilos: string, total: string) => `ಉಲ್ಲೇಖ ದರದಲ್ಲಿ ${kilos} ಕೆ.ಜಿ.ಗೆ ${total} ಆಗುತ್ತದೆ.`,
    offerInvalid: "ಪ್ರಮಾಣ ಸರಿಯಿದೆಯೇ, ತೇವಾಂಶ 5 ರಿಂದ 40% ಒಳಗಿದೆಯೇ ನೋಡಿ.",
    greenTitle: "ಹಸಿ ಮಾರಬೇಕೇ, ಒಣಗಿಸಬೇಕೇ?", greenHint: "ನಿಮ್ಮ ಹಸಿ ಕಾಳಿನ ಲೆಕ್ಕ.",
    green: "ಬಿಡಿಸಿದ ಹಸಿ ಕಾಳು", dry: "ಒಣ ಕಾಳುಮೆಣಸು", worth: "ಇಂದಿನ ಮೌಲ್ಯ",
    greenVerdict: (high: string) => `ಕೆ.ಜಿ.ಗೆ ${high} ಕ್ಕಿಂತ ಹೆಚ್ಚು ಸಿಕ್ಕರೆ ಹಸಿ ಮಾರುವುದೇ ಲಾಭ`, dryVerdict: (low: string) => `${low} ಕ್ಕಿಂತ ಕಡಿಮೆ ಇದ್ದರೆ, ಒಣಗಿಸಿದರೆ ಹೆಚ್ಚು ಹಣ (ಒಣಗಿಸುವ ಖರ್ಚು ಸೇರಿಲ್ಲ).`, greenInvalid: "ನಿಮ್ಮ ಬಳಿ ಎಷ್ಟು ಕೆ.ಜಿ. ಹಸಿ ಕಾಳಿದೆ ಎಂದು ಹಾಕಿ.",
    greenNote: `100 ಕೆ.ಜಿ. ಹಸಿ ಕಾಳಿನಿಂದ ${DRY_RECOVERY.low}–${DRY_RECOVERY.high} ಕೆ.ಜಿ. ಒಣ ಕಾಳು (ಐಸಿಎಆರ್-ಐಐಎಸ್‌ಆರ್). ಒಣಗಿಸುವ ಖರ್ಚು ಸೇರಿಲ್ಲ.`,
    range: (low: string, high: string, unit: string) => `${low} – ${high}${unit}`, kg: " ಕೆ.ಜಿ.", perKg: "₹/ಕೆ.ಜಿ.",
  },
});

const rupees = (value: number) => `₹${Math.round(Math.abs(value)).toLocaleString("en-IN")}`;
const number = (value: number) => Math.round(value).toLocaleString("en-IN");

/** A number with its unit written inside the box, so what to type is never in doubt. */
export function UnitField({ label, unit, value, onChange, max, step = "1" }: { label: string; unit: string; value: string; onChange: (value: string) => void; max: number; step?: string }) {
  return <label className="filter-control"><span>{label}</span>
    <div className="pepper-input"><input type="number" inputMode="decimal" min={0} max={max} step={step} value={value} onChange={(event) => onChange(event.target.value)} /><em>{unit}</em></div></label>;
}

/** How far from the fair price the meter reaches on either side, in percent. */
const METER_REACH = 25;

/** Where the offer falls around the fair price for this moisture, which is the middle of the bar. */
export function OfferMeter({ percent, fair }: { percent: number; fair: string }) {
  const at = 50 + (Math.max(-METER_REACH, Math.min(METER_REACH, percent)) / METER_REACH) * 50;
  return <div className="pepper-meter" aria-hidden="true"><div><i style={{ left: `${at}%` }} /></div><p><span>−{METER_REACH}%</span><span>{fair}</span><span>+{METER_REACH}%</span></p></div>;
}

/** An offer against the reference price, allowing for moisture, and what green berries are worth dried. */
export function PepperTools({ reference }: { reference: number }) {
  const t = useCopy(COPY);
  const [offer, setOffer] = useState("");
  const [quantity, setQuantity] = useState("100");
  const [moisture, setMoisture] = useState(String(STANDARD_MOISTURE));
  const [green, setGreen] = useState("100");
  const [tab, setTab] = useState<"offer" | "green">("offer");
  const pill = useSlidingPill<HTMLDivElement>(`${tab}|${t.offerTab}`);
  const wet = Number(moisture || STANDARD_MOISTURE);
  const check = checkOffer(Number(offer), Number(quantity), wet, reference);
  // Before an offer is typed, the box already says what to compare it with: the fair price for this moisture and lot.
  const fair = checkOffer(1, Number(quantity), wet, reference)?.fair ?? null;
  const bandAt = (band: keyof typeof OFFER_BANDS) => rupees((fair ?? 0) * (1 + OFFER_BANDS[band] / 100));
  const dried = dryFromGreen(Number(green), reference);
  const less = check ? check.difference < 0 : false;
  const tone = check?.verdict === "well_below" ? "bad" : check?.verdict === "slightly_below" ? "warn" : "good";
  return <div className="pepper-tools" data-tab={tab}>
    {/* Narrow pages show one calculator at a time (pepper.css); wider ones show both and hide this switch. */}
    <div ref={pill} className="fx-segmented pepper-tabs" role="group" aria-label={t.tools}>
      <button type="button" aria-pressed={tab === "offer"} onClick={() => setTab("offer")}>{t.offerTab}</button>
      <button type="button" aria-pressed={tab === "green"} onClick={() => setTab("green")}>{t.greenTab}</button></div>
    <section className="panel pepper-tool" data-tool="offer" aria-labelledby="pepper-offer">
      <header><Scale size={18} aria-hidden="true" /><div><h2 id="pepper-offer">{t.offerTitle}</h2><p>{t.offerHint}</p></div></header>
      <div className="pepper-fields">
        <UnitField label={t.offer} unit={t.perKg} value={offer} onChange={setOffer} max={5000} />
        <UnitField label={t.quantity} unit={t.kgUnit} value={quantity} onChange={setQuantity} max={100000} />
        <UnitField label={t.moisture} unit="%" value={moisture} onChange={setMoisture} max={40} step="0.1" />
      </div>
      <div className={`pepper-result${check ? ` is-${tone}` : ""}`} role="status">
        {check ? <>
          <strong>{t.verdicts[check.verdict]}</strong>
          <OfferMeter percent={check.percent} fair={rupees(check.fair)} />
          {check.verdict !== "same" && <p>{t.difference(rupees(check.difference), `${Math.round(Math.abs(check.percent))}%`, less)}. {t.total(rupees(check.total), number(Number(quantity)), less)}</p>}
          {Number(moisture) !== STANDARD_MOISTURE && moisture !== "" && <p>{t.adjusted(moisture, rupees(check.fair))}</p>}
        </> : fair !== null ? <><strong>{t.compareWith(rupees(fair))}</strong><p>{t.lotWorth(number(Number(quantity)), rupees(fair * Number(quantity)))}</p></> : <p>{t.offerInvalid}</p>}
      </div>
      {/* Before an offer is typed there is room, on a wide page, to show where each verdict begins (pepper.css). */}
      {!check && fair !== null && <dl className="pepper-facts pepper-bands">
        <div><dt>{t.verdicts.above}</dt><dd>{t.over(bandAt("above"))}</dd></div>
        <div><dt>{t.verdicts.same}</dt><dd>{t.range(bandAt("same"), bandAt("above"), "")}</dd></div>
        <div><dt>{t.verdicts.slightly_below}</dt><dd>{t.range(bandAt("slightly_below"), bandAt("same"), "")}</dd></div>
        <div><dt>{t.verdicts.well_below}</dt><dd>{t.under(bandAt("slightly_below"))}</dd></div>
      </dl>}
      <p className="panel-note">{t.offerNote}</p>
    </section>
    <section className="panel pepper-tool" data-tool="green" aria-labelledby="pepper-green">
      <header><Leaf size={18} aria-hidden="true" /><div><h2 id="pepper-green">{t.greenTitle}</h2><p>{t.greenHint}</p></div></header>
      <div className="pepper-fields pepper-fields-one"><UnitField label={t.green} unit={t.kgUnit} value={green} onChange={setGreen} max={1000000} /></div>
      <dl className="pepper-facts">
        <div><dt>{t.dry}</dt><dd>{dried ? t.range(number(dried.low.dry), number(dried.high.dry), t.kg) : "—"}</dd></div>
        <div><dt>{t.worth}</dt><dd>{dried ? t.range(rupees(dried.low.value), rupees(dried.high.value), "") : "—"}</dd></div>
      </dl>
      <div className={`pepper-result${dried ? " is-good" : ""}`} role="status">{dried
        ? <><strong>{t.greenVerdict(rupees(dried.high.green_price))}</strong><p>{t.dryVerdict(rupees(dried.low.green_price))}</p></> : <p>{t.greenInvalid}</p>}</div>
      <p className="panel-note">{t.greenNote}</p>
      <Link className="pepper-guide-link" to={PEPPER_GUIDE_PATH}>{t.guide}<ArrowRight size={16} aria-hidden="true" /></Link>
    </section>
  </div>;
}
