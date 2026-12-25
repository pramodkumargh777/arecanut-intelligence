import { Leaf, Scale } from "lucide-react";
import { useState } from "react";
import { checkOffer, DRY_RECOVERY, dryFromGreen, STANDARD_MOISTURE } from "../services/pepper";
import { defineCopy, useCopy } from "../services/language";

const COPY = defineCopy({
  en: {
    offerTitle: "Is this a fair price?", offerHint: "Enter what a trader offers you.",
    offer: "Price offered (₹/kg)", quantity: "Quantity (kg)", moisture: "Moisture (%), if known",
    verdicts: { above: "Above the reference price", same: "In line with the reference price", slightly_below: "A little below the reference price", well_below: "Well below the reference price" },
    difference: (perKg: string, percent: string, less: boolean) => `${perKg} a kg (${percent}) ${less ? "less" : "more"}`,
    total: (total: string, kilos: string, less: boolean) => `On ${kilos} kg that is ${total} ${less ? "less" : "more"}.`,
    adjusted: (moisture: string, fair: string) => `At ${moisture}% moisture, the price to compare with is ${fair} a kg.`,
    offerNote: "Cleaner, heavier pepper earns more, and transport and commission are not counted. Ask for the moisture and litre weight before you agree.",
    compareWith: (fair: string) => `Compare with ${fair} a kg`, lotWorth: (kilos: string, total: string) => `At the reference price, ${kilos} kg is worth ${total}.`,
    offerInvalid: "Check the quantity, and a moisture between 5 and 40%.",
    greenTitle: "Sell green, or dry it first?", greenHint: "What your green berries become.",
    green: "Green berries, threshed (kg)", dry: "Dry pepper", worth: "Worth today", breakEven: "Same as selling green at",
    greenNote: `${DRY_RECOVERY.low}–${DRY_RECOVERY.high} kg of dry pepper comes from 100 kg of green (ICAR-IISR). Drying costs are not counted.`,
    range: (low: string, high: string, unit: string) => `${low} – ${high}${unit}`, kg: " kg", perKg: " a kg",
  },
  kn: {
    offerTitle: "ಈ ಬೆಲೆ ಸರಿಯೇ?", offerHint: "ವ್ಯಾಪಾರಿ ಹೇಳಿದ ಬೆಲೆ ಹಾಕಿ ನೋಡಿ.",
    offer: "ಹೇಳಿದ ಬೆಲೆ (₹/ಕೆ.ಜಿ.)", quantity: "ಪ್ರಮಾಣ (ಕೆ.ಜಿ.)", moisture: "ತೇವಾಂಶ (%), ಗೊತ್ತಿದ್ದರೆ",
    verdicts: { above: "ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ ಹೆಚ್ಚು", same: "ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಹೊಂದುತ್ತದೆ", slightly_below: "ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ ಸ್ವಲ್ಪ ಕಡಿಮೆ", well_below: "ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ ತುಂಬಾ ಕಡಿಮೆ" },
    difference: (perKg: string, percent: string, less: boolean) => `ಕೆ.ಜಿ.ಗೆ ${perKg} (${percent}) ${less ? "ಕಡಿಮೆ" : "ಹೆಚ್ಚು"}`,
    total: (total: string, kilos: string, less: boolean) => `${kilos} ಕೆ.ಜಿ.ಗೆ ಒಟ್ಟು ${total} ${less ? "ಕಡಿಮೆ" : "ಹೆಚ್ಚು"}.`,
    adjusted: (moisture: string, fair: string) => `${moisture}% ತೇವಾಂಶಕ್ಕೆ ಹೋಲಿಸಬೇಕಾದ ಬೆಲೆ ಕೆ.ಜಿ.ಗೆ ${fair}.`,
    offerNote: "ಶುಚಿಯಾದ, ತೂಕದ ಕಾಳಿಗೆ ಹೆಚ್ಚು ಬೆಲೆ. ಸಾಗಣೆ ಮತ್ತು ಕಮಿಷನ್ ಸೇರಿಲ್ಲ. ಒಪ್ಪುವ ಮೊದಲು ತೇವಾಂಶ ಮತ್ತು ಲೀಟರ್ ತೂಕ ಕೇಳಿ.",
    compareWith: (fair: string) => `ಕೆ.ಜಿ.ಗೆ ${fair} ರೊಂದಿಗೆ ಹೋಲಿಸಿ`, lotWorth: (kilos: string, total: string) => `ಉಲ್ಲೇಖ ದರದಲ್ಲಿ ${kilos} ಕೆ.ಜಿ.ಗೆ ${total} ಆಗುತ್ತದೆ.`,
    offerInvalid: "ಪ್ರಮಾಣ ಸರಿಯಿದೆಯೇ, ತೇವಾಂಶ 5 ರಿಂದ 40% ಒಳಗಿದೆಯೇ ನೋಡಿ.",
    greenTitle: "ಹಸಿ ಮಾರಬೇಕೇ, ಒಣಗಿಸಬೇಕೇ?", greenHint: "ನಿಮ್ಮ ಹಸಿ ಕಾಳಿನ ಲೆಕ್ಕ.",
    green: "ಬಿಡಿಸಿದ ಹಸಿ ಕಾಳು (ಕೆ.ಜಿ.)", dry: "ಒಣ ಕಾಳುಮೆಣಸು", worth: "ಇಂದಿನ ಮೌಲ್ಯ", breakEven: "ಹಸಿ ಮಾರಿದರೆ ಇಷ್ಟು ಸಿಗಬೇಕು",
    greenNote: `100 ಕೆ.ಜಿ. ಹಸಿ ಕಾಳಿನಿಂದ ${DRY_RECOVERY.low}–${DRY_RECOVERY.high} ಕೆ.ಜಿ. ಒಣ ಕಾಳು (ಐಸಿಎಆರ್-ಐಐಎಸ್‌ಆರ್). ಒಣಗಿಸುವ ಖರ್ಚು ಸೇರಿಲ್ಲ.`,
    range: (low: string, high: string, unit: string) => `${low} – ${high}${unit}`, kg: " ಕೆ.ಜಿ.", perKg: "/ಕೆ.ಜಿ.",
  },
});

const rupees = (value: number) => `₹${Math.round(Math.abs(value)).toLocaleString("en-IN")}`;
const number = (value: number) => Math.round(value).toLocaleString("en-IN");

function Field({ label, value, onChange, max, step = "1" }: { label: string; value: string; onChange: (value: string) => void; max: number; step?: string }) {
  return <label className="filter-control"><span>{label}</span>
    <input type="number" inputMode="decimal" min={0} max={max} step={step} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

/** An offer against the reference price, allowing for moisture, and what green berries are worth dried. */
export function PepperTools({ reference }: { reference: number }) {
  const t = useCopy(COPY);
  const [offer, setOffer] = useState("");
  const [quantity, setQuantity] = useState("100");
  const [moisture, setMoisture] = useState(String(STANDARD_MOISTURE));
  const [green, setGreen] = useState("100");
  const wet = Number(moisture || STANDARD_MOISTURE);
  const check = checkOffer(Number(offer), Number(quantity), wet, reference);
  // Before an offer is typed, the box already says what to compare it with: the fair price for this moisture and lot.
  const fair = checkOffer(1, Number(quantity), wet, reference)?.fair ?? null;
  const dried = dryFromGreen(Number(green), reference);
  const less = check ? check.difference < 0 : false;
  const tone = check?.verdict === "well_below" ? "bad" : check?.verdict === "slightly_below" ? "warn" : "good";
  return <div className="pepper-tools">
    <section className="panel pepper-tool" aria-labelledby="pepper-offer">
      <header><Scale size={18} aria-hidden="true" /><div><h2 id="pepper-offer">{t.offerTitle}</h2><p>{t.offerHint}</p></div></header>
      <div className="pepper-fields">
        <Field label={t.offer} value={offer} onChange={setOffer} max={5000} />
        <Field label={t.quantity} value={quantity} onChange={setQuantity} max={100000} />
        <Field label={t.moisture} value={moisture} onChange={setMoisture} max={40} step="0.1" />
      </div>
      <div className={`pepper-result${check ? ` is-${tone}` : ""}`} role="status">
        {check ? <>
          <strong>{t.verdicts[check.verdict]}</strong>
          {check.verdict !== "same" && <p>{t.difference(rupees(check.difference), `${Math.round(Math.abs(check.percent))}%`, less)}. {t.total(rupees(check.total), number(Number(quantity)), less)}</p>}
          {Number(moisture) !== STANDARD_MOISTURE && moisture !== "" && <p>{t.adjusted(moisture, rupees(check.fair))}</p>}
        </> : fair !== null ? <><strong>{t.compareWith(rupees(fair))}</strong><p>{t.lotWorth(number(Number(quantity)), rupees(fair * Number(quantity)))}</p></> : <p>{t.offerInvalid}</p>}
      </div>
      <p className="panel-note">{t.offerNote}</p>
    </section>
    <section className="panel pepper-tool" aria-labelledby="pepper-green">
      <header><Leaf size={18} aria-hidden="true" /><div><h2 id="pepper-green">{t.greenTitle}</h2><p>{t.greenHint}</p></div></header>
      <div className="pepper-fields pepper-fields-one"><Field label={t.green} value={green} onChange={setGreen} max={1000000} /></div>
      <dl className="pepper-facts" role="status">
        <div><dt>{t.dry}</dt><dd>{dried ? t.range(number(dried.low.dry), number(dried.high.dry), t.kg) : "—"}</dd></div>
        <div><dt>{t.worth}</dt><dd>{dried ? t.range(rupees(dried.low.value), rupees(dried.high.value), "") : "—"}</dd></div>
        <div><dt>{t.breakEven}</dt><dd>{dried ? t.range(rupees(dried.low.green_price), rupees(dried.high.green_price), t.perKg) : "—"}</dd></div>
      </dl>
      <p className="panel-note">{t.greenNote}</p>
    </section>
  </div>;
}
